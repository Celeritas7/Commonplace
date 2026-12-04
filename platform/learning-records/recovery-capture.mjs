// R4-1C2 — detached recovery snapshot helpers. No live host integration.
import { scopeKey, validateScope } from "./record-contracts.mjs";
import { STREAMS, RECORD_BYTES } from "./backup-format.mjs";
import { ownedKey } from "../offline/database.mjs";

export const CAPTURE_MAX_ROWS=100000;
export const CAPTURE_MAX_BYTES=512*1024*1024;
export const LEGACY_CAPTURE_ROWS=10000;
export const LEGACY_CAPTURE_BYTES=32*1024*1024;
const encoder=new TextEncoder(), decoder=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true});
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const fail=message=>{throw Error(message);};
const plain=v=>v!==null&&typeof v==="object"&&Object.getPrototypeOf(v)===Object.prototype;
const natural=v=>Number.isSafeInteger(v)&&v>=0&&!Object.is(v,-0);
export function captureIdFor(id){
  if(typeof id!=="string"||!UUID.test(id)||id!==id.toLowerCase())fail("Invalid recovery capture identity.");
  return id;
}
export function captureTime(v){
  if(typeof v!=="string"||v.length!==24||!Number.isFinite(Date.parse(v))||new Date(v).toISOString()!==v)
    fail("Invalid recovery capture time.");
  return v;
}
export function recoveryGuard(input,{signal,assertActive}){
  const scope=validateScope(input);
  if(!signal||typeof signal.addEventListener!=="function"||typeof assertActive!=="function")
    fail("An explicit active-scope guard and signal are required.");
  return ()=>{
    if(signal.aborted||assertActive(scope)!==true)fail("Recovery scope is inactive.");
  };
}
export function exactTextBytes(text,max=RECORD_BYTES){
  if(typeof text!=="string"||text.length>max)fail("Recovery record exceeds its capture bound; original retained.");
  const bytes=encoder.encode(text);
  if(bytes.length>max||decoder.decode(bytes)!==text)fail("Recovery record exceeds byte bound or is not lossless.");
  return bytes;
}
// Do not silently lose non-JSON values through stringify. Unknown JSON
// records remain evidence, not automatically supported assessment records.
export function snapshotJSON(value){
  let nodes=0,units=0;
  const stack=new Set();
  function walk(v,depth){
    if(++nodes>2000000||depth>48)fail("Recovery record exceeds structure bound.");
    if(v===null||typeof v==="boolean")return;
    if(typeof v==="number"){
      if(!Number.isFinite(v)||Object.is(v,-0))fail("Non-lossless JSON number.");
      return;
    }
    if(typeof v==="string"){
      units+=v.length;if(units>RECORD_BYTES)fail("Recovery record exceeds capture bound.");
      return;
    }
    if(typeof v!=="object"||stack.has(v))fail("Non-JSON recovery evidence.");
    stack.add(v);
    if(Array.isArray(v)){
      if(Object.getPrototypeOf(v)!==Array.prototype||Object.keys(v).length!==v.length)
        fail("Sparse or extended recovery array.");
      for(let i=0;i<v.length;i++){
        if(!Object.hasOwn(v,i))fail("Sparse recovery array.");
        walk(v[i],depth+1);
      }
    }else{
      if(!plain(v)||Reflect.ownKeys(v).length!==Object.keys(v).length)fail("Non-JSON recovery object.");
      for(const k of Object.keys(v)){
        if(["__proto__","prototype","constructor"].includes(k))fail("Unsafe recovery field.");
        const d=Object.getOwnPropertyDescriptor(v,k);
        if(!d||!Object.hasOwn(d,"value"))fail("Non-data recovery field.");
        units+=k.length;if(units>RECORD_BYTES)fail("Recovery record exceeds capture bound.");
        walk(d.value,depth+1);
      }
    }
    stack.delete(v);
  }
  walk(value,0);
  const raw=JSON.stringify(value);
  exactTextBytes(raw);
  return raw;
}
export const companionStreams=Object.freeze([
  ["journal-variants","variants"],["identity-index","identities"],["source-metadata","sources"],
  ["source-text","rawSources"],["source-links","links"],["journal-checkpoints","counters"]
].map(Object.freeze));
export function blankCoverage(){
  return Object.fromEntries(STREAMS.map(s=>[s,null]));
}
export function fullRange(count){return {after:0,through:count,upper:count,count};}
export function captureRow(stream,ordinal,row,primaryKey,sk){
  if(!natural(ordinal)||ordinal<1||!plain(row)||snapshotJSON(row.key)!==snapshotJSON(primaryKey))
    fail("Invalid companion recovery row identity.");
  if(stream==="journal-checkpoints"){
    if(primaryKey!==sk||!natural(row.sequence))fail("Invalid recovery journal counter.");
  }else if(!Array.isArray(primaryKey)||primaryKey[0]!==sk){
    fail("Companion recovery row scope mismatch.");
  }
  if(stream==="journal-variants"&&(row.scope!==sk||row.sequence!==ordinal))
    fail("Companion journal sequence gap.");
  const key=snapshotJSON(primaryKey);
  if(key.length>2048)fail("Recovery row key exceeds bound.");
  // Raw sources are exact text, not JSON reserialization. Other streams
  // retain the whole detached store row, including its original key.
  if(stream==="source-text"&&Object.keys(row).sort().join(",")!=="key,raw")
    fail("Unsupported raw source envelope; original retained.");
  const text=stream==="source-text"?row.raw:snapshotJSON(row);
  const bytes=exactTextBytes(text).length;
  return {stream,ordinal,key,text,bytes};
}
function validateStudyRow(row,scope){
  if(!plain(row)||Object.keys(row).sort().join(",")!=="data,key"||!plain(row.data))
    fail("Invalid owned legacy study row.");
  const d=row.data,i=d.identity;
  if(d.owner!==scope.owner_id||!plain(i)||i.section!=="office.excel"||
      !["progress","note","bookmark"].includes(i.kind)||typeof i.id!=="string"||!i.id.length||i.id.length>160||
      row.key!==ownedKey(scope.owner_id,"office.excel",i.kind,i.id)||
      typeof d.material!=="string"||!UUID.test(d.material))
    fail("Legacy study scope or identity mismatch.");
  // Known U8 envelope fields only. Preserve all original alternatives and
  // inert revision metadata. No pack, document, session or account stores.
  const allowed=["owner","identity","material","value","local_version","base_revision","base_value","dirty","pending","conflicts","history","imports"];
  if(Object.keys(d).some(k=>!allowed.includes(k)))fail("Unsupported legacy study envelope; original retained.");
  return row;
}
export function prepareLegacyRows(input,scopeInput){
  const scope=validateScope(scopeInput);
  if(scope.kind!=="central"||!Array.isArray(input)||input.length>LEGACY_CAPTURE_ROWS)
    fail("Unsupported or over-bound owned study capture.");
  let total=0,previous=null;
  return input.map((row,i)=>{
    validateStudyRow(row,scope);
    if(previous!==null&&row.key<=previous)
      fail("Legacy study inventory is not unique and ordered.");
    previous=row.key;
    const text=snapshotJSON(row),bytes=exactTextBytes(text).length;
    total+=bytes;
    if(total>LEGACY_CAPTURE_BYTES)fail("Legacy study capture exceeds 32 MiB; original retained.");
    return {stream:"legacy-study",ordinal:i+1,key:row.key,text,bytes};
  });
}
// Explicit, bounded read-only U8 reader. It refuses a missing database instead
// of creating one. A single readonly cursor transaction gives a consistent
// owned Excel study snapshot. No access to any other section or pack.
export async function readOwnedExcelStudy(scopeInput,options){
  const scope=validateScope(scopeInput),check=recoveryGuard(scope,options);
  if(scope.kind!=="central")fail("Central owned study scope required.");
  check();
  const db=await new Promise((resolve,reject)=>{
    const req=indexedDB.open("commonplace-u8:"+scope.namespace,1);
    let blocked=false;
    req.onupgradeneeded=()=>req.transaction.abort();
    req.onblocked=()=>{blocked=true;reject(Error("Legacy study database is blocked."));};
    req.onerror=()=>reject(req.error||Error("Legacy study database unavailable."));
    req.onsuccess=()=>{if(blocked)req.result.close();else resolve(req.result);};
  });
  try{
    check();
    return await new Promise((resolve,reject)=>{
      let tx,error,total=0;
      const rows=[];
      try{tx=db.transaction("study","readonly");}catch(e){reject(e);return;}
      const stop=e=>{error=e;try{tx.abort();}catch{}};
      const aborted=()=>stop(Error("Recovery scope is inactive."));
      options.signal.addEventListener("abort",aborted,{once:true});
      const detach=()=>options.signal.removeEventListener("abort",aborted);
      tx.onabort=()=>{detach();reject(error||tx.error||Error("Legacy snapshot aborted."));};
      tx.oncomplete=()=>{detach();try{check();resolve(rows);}catch(e){reject(e);}};
      try{
        const prefix=JSON.stringify([scope.owner_id,"office.excel"]).slice(0,-1)+",";
        const req=tx.objectStore("study").openCursor(IDBKeyRange.bound(prefix,prefix+"\uffff"));
        req.onsuccess=()=>{
          try{
            check();
            const c=req.result;if(!c)return;
            if(rows.length>=LEGACY_CAPTURE_ROWS)fail("Legacy study inventory exceeds capture bound.");
            validateStudyRow(c.value,scope);
            if(c.primaryKey!==c.value.key)fail("Legacy study key mismatch.");
            total+=exactTextBytes(snapshotJSON(c.value)).length;
            if(total>LEGACY_CAPTURE_BYTES)fail("Legacy study capture exceeds 32 MiB; original retained.");
            rows.push(c.value);c.continue();
          }catch(e){stop(e);}
        };
      }catch(e){stop(e);}
    });
  }finally{db.close();}
}
export function requireUnchangedLegacy(before,after){
  if(before.length!==after.length||before.some((r,i)=>r.key!==after[i].key||r.text!==after[i].text))
    fail("Legacy study inventory or values changed during capture; start a new capture.");
}
export function capturedRanges(coverage,ranges){
  if(ranges===undefined)return structuredClone(coverage);
  if(!plain(ranges)||Object.keys(ranges).some(s=>!STREAMS.includes(s)))
    fail("Invalid captured range selection.");
  const out=blankCoverage();
  for(const stream of STREAMS){
    if(!Object.hasOwn(ranges,stream))continue;
    const r=ranges[stream],c=coverage[stream];
    if(!c||!plain(r)||Object.keys(r).sort().join(",")!=="after,through"||
        !natural(r.after)||!natural(r.through)||r.after>r.through||r.through>c.upper)
      fail("Selected backup range is outside the captured stream.");
    out[stream]={after:r.after,through:r.through,upper:c.upper,count:r.through-r.after};
  }
  return out;
}
