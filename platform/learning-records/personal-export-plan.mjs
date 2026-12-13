// R4-2E: reproducible, bounded export sets from one immutable local capture.
// The plan holds ranges/estimates only, not history text or download bytes.
import {recordDigest,validateScope} from "./record-contracts.mjs";
import {STREAMS,FRAGMENT_BYTES,RECORD_BYTES} from "./backup-format.mjs";
import {captureIdFor,captureTime,CAPTURE_MAX_ROWS,CAPTURE_MAX_BYTES} from "./recovery-capture.mjs";
import {MAX_RECOVERY_SETS} from "./recovery-validation.mjs";
export const PERSONAL_EXPORT_PLAN_VERSION=1;
export const EXPORT_SET_BYTES=32*1024*1024;
export const EXPORT_LINK_BYTES=56*1024*1024;
export const EXPORT_SET_ROWS=2000;
const encoder=new TextEncoder(),fail=m=>{throw Error(m);};
const nat=n=>Number.isSafeInteger(n)&&n>=0;
function cost(row){
  if(!nat(row.bytes)||row.bytes>RECORD_BYTES||typeof row.key!=="string"||row.key.length>2048)fail("Invalid captured export descriptor.");
  const frames=Math.max(1,Math.ceil(row.bytes/FRAGMENT_BYTES));
  // Base64 expansion, per-fragment padding, escaped key, frame headers
  // and part envelope allowance. A maximal record can occupy its own set.
  return 4*Math.ceil(row.bytes/3)+frames*(1024+encoder.encode(JSON.stringify(row.key)).length);
}
async function setIdentity(meta,scope,index,ranges){
  const hex=(await recordDigest({version:PERSONAL_EXPORT_PLAN_VERSION,scope,captureId:meta.captureId,index,ranges})).slice(-64);
  return hex.slice(0,8)+"-"+hex.slice(8,12)+"-4"+hex.slice(13,16)+"-8"+hex.slice(17,20)+"-"+hex.slice(20,32);
}
export async function planPersonalExportSets(meta,descriptors,{maxRowsPerSet=EXPORT_SET_ROWS,check=()=>{}}={}){
  const scope=validateScope(meta.scope);
  if(scope.kind==="central"||meta.status!=="capture-ready")fail("Complete local capture required.");
  captureIdFor(meta.captureId);captureTime(meta.createdAt);
  if(!nat(meta.rows)||meta.rows>CAPTURE_MAX_ROWS||!nat(meta.bytes)||meta.bytes>CAPTURE_MAX_BYTES||
      !Number.isSafeInteger(maxRowsPerSet)||maxRowsPerSet<1||maxRowsPerSet>EXPORT_SET_ROWS)
    fail("Invalid captured export bounds.");
  if(!meta.coverage||Object.keys(meta.coverage).length!==STREAMS.length||!STREAMS.every(s=>Object.hasOwn(meta.coverage,s)))fail("Captured stream inventory missing.");
  for(const s of STREAMS){
    const c=meta.coverage[s];
    if(c!==null&&(!nat(c.upper)||c.after!==0||c.through!==c.upper||c.count!==c.upper))fail("Complete captured stream range required.");
  }
  const sets=[];let ranges={},estimate=0,rows=0,totalRows=0,totalBytes=0;
  const next=Object.fromEntries(STREAMS.map(s=>[s,0]));
  function flush(){
    if(!Object.keys(ranges).length)return;
    if(sets.length>=MAX_RECOVERY_SETS)fail("Capture needs too many export sets; original capture retained.");
    sets.push({index:sets.length,ranges,estimatedBytes:estimate,rows});
    ranges={};estimate=0;rows=0;
  }
  let previous=-1;
  for await(const row of descriptors){
    check();
    const index=STREAMS.indexOf(row.stream),c=meta.coverage[row.stream];
    if(index<previous||index<0||!c||row.ordinal!==next[row.stream]+1||row.ordinal>c.upper)fail("Captured export descriptors have a sequence gap or overlap.");
    previous=index;
    const size=cost(row);
    if(size>EXPORT_LINK_BYTES)fail("A captured record exceeds the export link bound; original retained.");
    if(rows&&(rows>=maxRowsPerSet||estimate+size>EXPORT_SET_BYTES))flush();
    const old=ranges[row.stream];
    ranges[row.stream]={after:old?old.after:row.ordinal-1,through:row.ordinal};
    estimate+=size;rows++;totalRows++;totalBytes+=row.bytes;next[row.stream]++;
    if(totalRows>meta.rows||totalBytes>meta.bytes)fail("Captured export descriptors exceed declared inventory.");
  }
  for(const stream of STREAMS){
    const c=meta.coverage[stream];
    if(next[stream]!== (c?.upper??0))fail("Captured export stream is incomplete.");
    if(c&&c.upper===0)ranges[stream]={after:0,through:0}; // include empty streams once
  }
  flush();
  if(!sets.length||totalRows!==meta.rows||totalBytes!==meta.bytes)fail("Capture inventory does not match its descriptors.");
  for(const set of sets){check();set.exportSetId=await setIdentity(meta,scope,set.index,set.ranges);}
  check();
  return {version:PERSONAL_EXPORT_PLAN_VERSION,captureId:meta.captureId,createdAt:meta.createdAt,scope,journalUpper:meta.journalUpper,
    rows:totalRows,bytes:totalBytes,maxRowsPerSet,sets};
}
