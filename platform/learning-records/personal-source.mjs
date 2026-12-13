// R4-1B2: capture exact personal session sources without assigning them to
// a Google account. The caller must establish the actual device scope.
// Historical summaries and reading checklists are inert archives, not attempts.
import { canonicalRecordJSON, recordDigest, scopeKey, validateScope } from "./record-contracts.mjs";
import { adaptLegacyPersonalAssessment } from "./typed-events.mjs";
import { IMPORT_ITEMS, SOURCE_BYTES, SOURCE_STATES } from "./legacy-source.mjs";

const encoder=new TextEncoder();
const origins=["personal-section1-session","personal-f1-summary","personal-preview-checklist"];
const plain=v=>v!==null&&typeof v==="object"&&Object.getPrototypeOf(v)===Object.prototype;
const fail=message=>{throw Error(message);};
function bound(scopeInput,origin){
  const scope=validateScope(scopeInput);
  if(scope.kind==="central")fail("Personal sources cannot be adopted into a central account.");
  if(!origins.includes(origin))fail("Unsupported personal source origin.");
  const sourceKey=JSON.stringify(["personal-source-v1",scopeKey(scope),origin]);
  return {scope,sourceKey,format:origin};
}
function weakCoverage(raw,origin){
  let value;
  try{value=JSON.parse(raw);}catch{return {kind:"unsupported-source",reason:"invalid-source-json"};}
  if(origin==="personal-preview-checklist"){
    // Keep the old unowned value intact. The R4-2 adapter must review its
    // exact reading semantics; no completed/mastery facts are inferred here.
    return {kind:"unowned-checklist-archive",reason:"not-adopted"};
  }
  if(!Array.isArray(value)||value.length>100)return {kind:"unsupported-source",reason:"unsupported-f1-summary-list"};
  const supported=value.every(v=>plain(v)&&Object.keys(v).sort().join(",")==="lesson,maxScore,mode,scenario,score"&&
    [v.lesson,v.scenario].every(s=>typeof s==="string"&&s.trim()&&s.length<=512)&&
    ["guided","independent"].includes(v.mode)&&Number.isSafeInteger(v.score)&&
    Number.isSafeInteger(v.maxScore)&&v.maxScore>=1&&v.maxScore<=3&&v.score>=0&&v.score<=v.maxScore);
  return supported?{kind:"legacy-session-summaries",count:value.length,attempts:"not_recorded"}:
    {kind:"unsupported-source",reason:"unsupported-f1-summary"};
}
async function hash(bytes){
  const digest=await globalThis.crypto.subtle.digest("SHA-256",bytes);
  return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,"0")).join("");
}
export async function preparePersonalCapture(scopeInput,input){
  const origin=input.origin,locator=input.locator,raw=input.raw;
  const association=bound(scopeInput,origin);
  if(typeof locator!=="string"||!locator.trim()||locator.length>1024)
    fail("Bounded personal source locator required.");
  if(typeof raw!=="string"||raw.length>SOURCE_BYTES)
    fail("Source exceeds capture bound; keep the original source.");
  const bytes=encoder.encode(raw);
  if(bytes.byteLength>SOURCE_BYTES||new TextDecoder("utf-8",{ignoreBOM:true}).decode(bytes)!==raw)
    fail("Source exceeds UTF-8 capture bound or is not losslessly encodable.");
  const rawDigest="source-utf8-v1:sha256:"+await hash(bytes),sourceKey=association.sourceKey;
  const id=await recordDigest({origin,locator,sourceKey,rawDigest});
  const bindingDigest=await recordDigest(association);
  const coverage=origin==="personal-section1-session"?{kind:"legacy-assessment-source"}:weakCoverage(raw,origin);
  const status=origin==="personal-section1-session"?"pending":
    coverage.kind==="unsupported-source"?"archive-only-unsupported":"archive-only";
  return {raw,id,origin,locator,sourceKey,rawDigest,rawBytes:bytes.byteLength,bindingDigest,association,coverage,status};
}

export async function planPersonalChunk(raw,meta,scopeInput,{limit=IMPORT_ITEMS}={}){
  if(!Number.isSafeInteger(limit)||limit<1||limit>IMPORT_ITEMS)fail("Invalid import chunk limit.");
  const expected=bound(scopeInput,meta.origin);
  if(meta.origin!=="personal-section1-session"||
     meta.bindingDigest!==await recordDigest(expected)||
     meta.sourceKey!==expected.sourceKey||
     canonicalRecordJSON(meta.association)!==canonicalRecordJSON(expected))
    fail("Personal source association mismatch.");
  let source,problem;
  try{source=JSON.parse(raw);}catch{problem="invalid-source-json";}
  if(!problem&&(!Array.isArray(source)||source.length>SOURCE_STATES))problem="unsupported-assessment-source-list";
  const cursor={...meta.cursor};
  if(!Number.isSafeInteger(cursor.state)||cursor.state<0||cursor.attempt!==0||cursor.ordinal!==cursor.state)
    fail("Invalid personal source continuation.");
  if(problem){
    if(cursor.state!==0)fail("Invalid personal source continuation.");
    return {cursor:{state:1,attempt:0,ordinal:1},items:[{ordinal:0,path:"$",outcome:"quarantined",reason:problem}],done:true};
  }
  if(cursor.state>source.length)fail("Invalid personal source continuation.");
  const items=[];
  while(cursor.state<source.length&&items.length<limit){
    const n=cursor.state;
    let item;
    try{item={outcome:"attempt",sealed:await adaptLegacyPersonalAssessment(expected.scope,source[n])};}
    catch{item={outcome:"quarantined",reason:"unsupported-or-invalid-personal-assessment"};}
    items.push({...item,path:"/"+n,ordinal:cursor.ordinal++});cursor.state++;
  }
  return {cursor,items,done:cursor.state===source.length};
}
