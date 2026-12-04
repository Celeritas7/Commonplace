// R4-1C1 — detached, versioned recovery-file framing and integrity checks.
// Neither a capture/authorization adapter nor a restore/promote API. Treat
// every verified record as inert until the later staged recovery gate passes.
import { scopeKey, validateScope } from "./record-contracts.mjs";

export const BACKUP_FORMAT="commonplace-learning-records";
export const BACKUP_VERSION=2;
export const PART_BYTES=8*1024*1024;
export const FRAGMENT_BYTES=4*1024*1024;
export const RECORD_BYTES=32*1024*1024;
export const MANIFEST_BYTES=1024*1024;
export const MAX_PARTS=1024;
export const MAX_FRAMES=2000;
export const STREAMS=Object.freeze([
  "journal-variants","identity-index","source-metadata","source-text","source-links",
  "journal-checkpoints","legacy-study","progress-checkpoints","delivery-metadata","collision-annotations"
]);
const PART_FORMAT="commonplace-learning-records-part";
const encoder=new TextEncoder();
const decoder=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true});
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const HASH=/^[0-9a-f]{64}$/;
const fail=message=>{throw Error(message);};
const plain=v=>v!==null&&typeof v==="object"&&Object.getPrototypeOf(v)===Object.prototype;
const natural=n=>Number.isSafeInteger(n)&&n>=0&&!Object.is(n,-0);
function keys(v,expected){
  if(!plain(v)||Object.keys(v).length!==expected.length||!expected.every(k=>Object.hasOwn(v,k)))
    fail("Unexpected backup fields.");
}
function pattern(v,re,message){if(typeof v!=="string"||!re.test(v))fail(message);}
function text(v,max,nonempty=false){
  if(typeof v!=="string"||v.length>max||(nonempty&&!v.trim()))fail("Invalid backup text.");
}
function timestamp(v){
  if(typeof v!=="string"||v.length!==24||!Number.isFinite(Date.parse(v))||new Date(v).toISOString()!==v)
    fail("Invalid backup time.");
}
function integer(v,min,max){if(!Number.isSafeInteger(v)||v<min||v>max)fail("Invalid backup integer.");}
function utf8(value,max){
  if(typeof value!=="string"||value.length>max)fail("Backup byte limit exceeded.");
  const bytes=encoder.encode(value);
  if(bytes.length>max||decoder.decode(bytes)!==value)fail("Backup byte limit or lossless UTF-8 check failed.");
  return bytes;
}
async function sha(bytes){
  const d=await globalThis.crypto.subtle.digest("SHA-256",bytes);
  return Array.from(new Uint8Array(d),n=>n.toString(16).padStart(2,"0")).join("");
}
function encode64(bytes){
  let s="";
  for(let i=0;i<bytes.length;i+=32768)s+=String.fromCharCode(...bytes.subarray(i,i+32768));
  return btoa(s);
}
function decode64(s,expected){
  const size=4*Math.ceil(expected/3);
  if(typeof s!=="string"||s.length!==size)fail("Fragment base64 length mismatch.");
  // atob accepts whitespace and noncanonical padding. Re-encode to reject it.
  const binary=atob(s);
  if(binary.length!==expected||btoa(binary)!==s)fail("Noncanonical fragment bytes.");
  const out=new Uint8Array(expected);
  for(let i=0;i<expected;i++)out[i]=binary.charCodeAt(i);
  return out;
}
function scopeMatch(actual,expected){
  if(scopeKey(actual)!==scopeKey(expected))fail("Backup source scope mismatch.");
}
function guardFor(scope,{signal,assertActive}){
  if(!signal||typeof signal.addEventListener!=="function"||typeof assertActive!=="function")
    fail("An explicit active-scope guard and abort signal are required.");
  return ()=>{
    if(signal.aborted||assertActive(scope)!==true)fail("Backup scope is inactive.");
  };
}
function coverageShape(input){
  keys(input,STREAMS);
  const out={};
  for(const stream of STREAMS){
    const range=input[stream];
    if(range===null){out[stream]=null;continue;}
    keys(range,["after","through","upper","count"]);
    if(![range.after,range.through,range.upper,range.count].every(natural)||
        range.after>range.through||range.through>range.upper||
        range.count!==range.through-range.after)
      fail("Invalid backup stream range.");
    // Distinguish an explicitly captured empty interval from not captured.
    out[stream]={after:range.after,through:range.through,upper:range.upper,count:range.count};
  }
  return out;
}
function header(input,expectedScope){
  keys(input,["format","version","export_set_id","capture_id","created_at","scope","coverage","parts"]);
  if(input.format!==BACKUP_FORMAT||input.version!==BACKUP_VERSION)fail("Unsupported backup format.");
  pattern(input.export_set_id,UUID,"Invalid export-set identity.");
  pattern(input.capture_id,UUID,"Invalid capture identity.");
  timestamp(input.created_at);
  const scope=validateScope(input.scope);
  scopeMatch(scope,expectedScope);
  const coverage=coverageShape(input.coverage);
  if(!Array.isArray(input.parts)||input.parts.length>MAX_PARTS)fail("Backup part inventory exceeds bound.");
  const parts=input.parts.map((p,i)=>{
    keys(p,["index","bytes","sha256","frames"]);
    if(p.index!==i)fail("Backup part inventory is not contiguous.");
    integer(p.bytes,1,PART_BYTES);integer(p.frames,1,MAX_FRAMES);
    pattern(p.sha256,HASH,"Invalid backup part digest.");
    return {index:p.index,bytes:p.bytes,sha256:p.sha256,frames:p.frames};
  });
  const records=STREAMS.reduce((sum,s)=>sum+(coverage[s]?.count??0),0);
  const frames=parts.reduce((sum,p)=>sum+p.frames,0);
  if(!Number.isSafeInteger(records)||records>frames||(records===0)!==(parts.length===0))
    fail("Backup inventory cannot cover the declared records.");
  return {format:BACKUP_FORMAT,version:BACKUP_VERSION,export_set_id:input.export_set_id,
    capture_id:input.capture_id,created_at:input.created_at,scope,coverage,parts};
}
export function parseBackupManifest(raw,expectedScope){
  utf8(raw,MANIFEST_BYTES);
  const parsed=JSON.parse(raw);
  if(JSON.stringify(parsed)!==raw)fail("Unsupported noncompact or duplicate-field backup manifest.");
  return header(parsed,validateScope(expectedScope));
}
function manifestText(m){
  const raw=JSON.stringify(m);
  utf8(raw,MANIFEST_BYTES);
  return raw;
}
// Ordinals are one-based within each stable captured stream (journal variants
// use their actual insertion sequence). Range after is exclusive. The future
// capture adapter must establish snapshot consistency; this codec checks only
// declared ranges and never equates an unlisted stream with zero history.
function rangeCursor(coverage){
  let streamIndex=0,ordinal=null;
  function advance(){
    while(streamIndex<STREAMS.length){
      const r=coverage[STREAMS[streamIndex]];
      if(r&&r.count>0){ordinal=r.after+1;return;}
      streamIndex++;
    }
    ordinal=null;
  }
  advance();
  return {
    check(stream,n){
      if(ordinal===null||STREAMS[streamIndex]!==stream||ordinal!==n)
        fail("Backup coverage gap, duplicate or out-of-order record.");
    },
    finishRecord(){
      const r=coverage[STREAMS[streamIndex]];
      if(ordinal===r.through){streamIndex++;advance();}
      else ordinal++;
    },
    done(){return ordinal===null;}
  };
}
function recordHeader(r){
  keys(r,["stream","ordinal","key","text"]);
  if(!STREAMS.includes(r.stream))fail("Unsupported backup stream.");
  integer(r.ordinal,1,Number.MAX_SAFE_INTEGER);
  text(r.key,2048,true);
}
function partPrefix(setId,index){
  // Stable field order and exactly the same framing used by the reader.
  return JSON.stringify({format:PART_FORMAT,version:BACKUP_VERSION,export_set_id:setId,index}).slice(0,-1)+',"frames":[';
}
const suffix="]}";
function frameCount(bytes){return Math.max(1,Math.ceil(bytes/FRAGMENT_BYTES));}
function makeHeader({scope,exportSetId,captureId,createdAt,coverage}){
  const s=validateScope(scope);
  pattern(exportSetId,UUID,"Invalid export-set identity.");
  pattern(captureId,UUID,"Invalid capture identity.");
  timestamp(createdAt);
  return {format:BACKUP_FORMAT,version:BACKUP_VERSION,export_set_id:exportSetId,
    capture_id:captureId,created_at:createdAt,scope:s,coverage:coverageShape(coverage),parts:[]};
}
// Write parts incrementally to the caller's disposable/staged output sink.
// The caller must not publish a completion declaration until this returns.
// An interrupted call leaves no returned manifest; deterministic replay with
// the same captured inputs/set ID can reuse identical part bytes.
export async function buildBackupSet(options){
  const m=makeHeader(options),check=guardFor(m.scope,options);
  const {records,writePart}=options;
  if(typeof writePart!=="function"||!records||
      !(typeof records[Symbol.iterator]==="function"||typeof records[Symbol.asyncIterator]==="function"))
    fail("Backup record stream and part sink required.");
  const cursor=rangeCursor(m.coverage);
  let frames=[],frameSize=0;
  const prefix=()=>partPrefix(m.export_set_id,m.parts.length);
  async function flush(){
    if(!frames.length)return;
    if(m.parts.length>=MAX_PARTS)fail("Backup set part bound reached; split the captured ranges into additional sets.");
    check();
    const raw=prefix()+frames.join(",")+suffix;
    const bytes=utf8(raw,PART_BYTES);
    const descriptor={index:m.parts.length,bytes:bytes.length,sha256:await sha(bytes),frames:frames.length};
    check();
    await writePart(Object.freeze({...descriptor}),raw);
    check();
    m.parts.push(descriptor);frames=[];frameSize=0;
  }
  check();
  for await(const r of records){
    check();recordHeader(r);cursor.check(r.stream,r.ordinal);
    // Snapshot all fields used after hashing. No mutable caller object is held
    // across the asynchronous part sink.
    const stream=r.stream,ordinal=r.ordinal,key=r.key;
    const bytes=utf8(r.text,RECORD_BYTES);
    const digest=await sha(bytes);
    check();
    const count=frameCount(bytes.length);
    for(let i=0;i<count;i++){
      const segment=bytes.subarray(i*FRAGMENT_BYTES,Math.min(bytes.length,(i+1)*FRAGMENT_BYTES));
      const f={stream,ordinal,key,record_bytes:bytes.length,record_sha256:digest,
        fragment_index:i,fragment_count:count,fragment_bytes:segment.length,fragment_sha256:await sha(segment),data:encode64(segment)};
      check();
      const encoded=JSON.stringify(f),size=encoder.encode(encoded).length;
      if(frames.length&&(frames.length>=MAX_FRAMES||
          encoder.encode(prefix()).length+frameSize+1+size+suffix.length>PART_BYTES))await flush();
      const added=size+(frames.length?1:0);
      if(encoder.encode(prefix()).length+frameSize+added+suffix.length>PART_BYTES)
        fail("Fragment cannot fit within a backup part.");
      frames.push(encoded);frameSize+=added;
    }
    cursor.finishRecord();
  }
  check();
  if(!cursor.done())fail("Backup coverage incomplete; no manifest created.");
  await flush();
  // Validate the final inventory against all declared stream counts.
  const manifest=header(m,m.scope),raw=manifestText(manifest);
  const manifest_sha256=await sha(utf8(raw,MANIFEST_BYTES));
  check();
  return {manifest,manifestText:raw,manifest_sha256};
}

function frameShape(f){
  keys(f,["stream","ordinal","key","record_bytes","record_sha256","fragment_index","fragment_count","fragment_bytes","fragment_sha256","data"]);
  if(!STREAMS.includes(f.stream))fail("Unsupported backup stream.");
  integer(f.ordinal,1,Number.MAX_SAFE_INTEGER);
  text(f.key,2048,true);integer(f.record_bytes,0,RECORD_BYTES);
  pattern(f.record_sha256,HASH,"Invalid source digest.");
  const count=frameCount(f.record_bytes);
  if(f.fragment_count!==count)fail("Invalid fragment count.");
  integer(f.fragment_index,0,count-1);
  const expected=Math.min(FRAGMENT_BYTES,Math.max(0,f.record_bytes-f.fragment_index*FRAGMENT_BYTES));
  if(f.fragment_bytes!==expected)fail("Invalid fragment byte count.");
  pattern(f.fragment_sha256,HASH,"Invalid fragment digest.");
  return decode64(f.data,expected);
}
function readFrames(raw,manifest,descriptor){
  const p=JSON.parse(raw);
  if(JSON.stringify(p)!==raw)fail("Unsupported noncompact or duplicate-field backup part.");
  keys(p,["format","version","export_set_id","index","frames"]);
  if(p.format!==PART_FORMAT||p.version!==BACKUP_VERSION||p.export_set_id!==manifest.export_set_id||
      p.index!==descriptor.index||!Array.isArray(p.frames)||p.frames.length!==descriptor.frames)
    fail("Backup part envelope mismatch.");
  return p.frames;
}
// Verifies exact bytes, ordered parts, fragment and whole-record digests,
// source scope and declared coverage. Reassembles at most one 32 MiB logical
// record at a time, with one bounded part and bounded manifest. The optional
// stageRecord sink is exclusively for inert staging. It must enforce scope
// and idempotence in its own transactions; it must never update live state.
// Integrity-verified means only this set's bytes/ranges are intact. It does
// NOT mean complete history, authorized material, valid event schemas,
// capture consistency, or a completed restore.
export async function verifyBackupSet({manifestText:rawManifest,expectedScope,readPart,stageRecord,signal,assertActive}){
  let manifest,manifest_sha256,check;
  let verifiedParts=0,verifiedRecords=0;
  const incomplete=reason=>({status:"incomplete",reason,verifiedParts,verifiedRecords,
    ...(manifest_sha256?{manifest_sha256}:{}),completeHistory:false});
  try{
    const scope=validateScope(expectedScope);
    check=guardFor(scope,{signal,assertActive});check();
    manifest=parseBackupManifest(rawManifest,scope);
    manifest_sha256=await sha(utf8(rawManifest,MANIFEST_BYTES));check();
  }catch{return incomplete("manifest-or-scope-invalid");}
  if(typeof readPart!=="function"||(stageRecord!==undefined&&typeof stageRecord!=="function"))
    return incomplete("invalid-staging-interface");
  const cursor=rangeCursor(manifest.coverage);
  let current=null;
  for(const descriptor of manifest.parts){
    let raw,frames;
    try{
      check();raw=await readPart(Object.freeze({...descriptor}));check();
      if(raw==null)return incomplete("missing-part");
      const bytes=utf8(raw,PART_BYTES);
      if(bytes.length!==descriptor.bytes||await sha(bytes)!==descriptor.sha256)
        return incomplete("part-integrity-mismatch");
      check();frames=readFrames(raw,manifest,descriptor);
    }catch{return incomplete("part-or-scope-invalid");}
    for(const f of frames){
      let item;
      try{
        check();cursor.check(f?.stream,f?.ordinal);
        const fragment=frameShape(f);
        if(await sha(fragment)!==f.fragment_sha256)return incomplete("fragment-integrity-mismatch");
        check();
        if(!current){
          if(f.fragment_index!==0)return incomplete("fragment-order-mismatch");
          current={stream:f.stream,ordinal:f.ordinal,key:f.key,record_bytes:f.record_bytes,
            record_sha256:f.record_sha256,fragment_count:f.fragment_count,next:0,offset:0,
            bytes:new Uint8Array(f.record_bytes)};
        }
        if(current.stream!==f.stream||current.ordinal!==f.ordinal||current.key!==f.key||
            current.record_bytes!==f.record_bytes||current.record_sha256!==f.record_sha256||
            current.fragment_count!==f.fragment_count||current.next!==f.fragment_index)
          return incomplete("fragment-order-mismatch");
        current.bytes.set(fragment,current.offset);current.offset+=fragment.length;current.next++;
        if(current.next===current.fragment_count){
          if(current.offset!==current.record_bytes||await sha(current.bytes)!==current.record_sha256)
            return incomplete("record-integrity-mismatch");
          check();
          const exactText=decoder.decode(current.bytes);
          item={stream:current.stream,ordinal:current.ordinal,key:current.key,
            text:exactText,bytes:current.record_bytes,sha256:current.record_sha256};
          current=null;
        }
      }catch{return incomplete("record-or-scope-invalid");}
      if(item){
        try{
          check();
          if(stageRecord)await stageRecord(Object.freeze({manifest_sha256,export_set_id:manifest.export_set_id,
            capture_id:manifest.capture_id,source_scope:manifest.scope,...item}));
          check();
          cursor.finishRecord();verifiedRecords++;
        }catch{return incomplete("staging-or-scope-failed");}
      }
    }
    verifiedParts++;
  }
  if(current||!cursor.done())return incomplete("coverage-incomplete");
  try{check();}catch{return incomplete("scope-inactive");}
  return {status:"integrity-verified",verifiedParts,verifiedRecords,manifest_sha256,
    export_set_id:manifest.export_set_id,capture_id:manifest.capture_id,
    completeHistory:false};
}
