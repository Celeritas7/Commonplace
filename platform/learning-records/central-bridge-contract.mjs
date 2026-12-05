// R4-3: immutable, recoverable U8 draft intent. These checks bind local evidence;
// only the host's verified account/material context can authorize its use.
import {scopeKey,validateScope,canonicalRecordJSON} from "./record-contracts.mjs";
import {verifyTypedEvent} from "./typed-events.mjs";
import {validateAttempt} from "../learn/progress.mjs";
import {ownedKey} from "../offline/database.mjs";
import {prepareLegacyRows,captureTime} from "./recovery-capture.mjs";
import {canonicalCentralSource,centralSourceDigest,verifyCentralComparisonToken} from "./central-comparison-token.mjs";

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DIGEST=/^lr1:sha256:[0-9a-f]{64}$/;
const DRAFT_DIGEST=/^central-draft-v1:sha256:[0-9a-f]{64}$/;
const statuses=new Set(["pending","complete","retained"]);
const fail=message=>{throw Error(message);};
const plain=v=>v!==null&&typeof v==="object"&&Object.getPrototypeOf(v)===Object.prototype;
const same=(a,b)=>canonicalRecordJSON(a)===canonicalRecordJSON(b);
function exact(value,fields){
  if(!plain(value)||Object.keys(value).length!==fields.length||!fields.every(k=>Object.hasOwn(value,k)))
    fail("Unexpected central bridge fields.");
}
function freeze(value){
  if(value&&typeof value==="object"){
    Object.values(value).forEach(freeze);Object.freeze(value);
  }
  return value;
}
function centralScope(input){
  const scope=validateScope(input);
  if(scope.kind!=="central")fail("A verified central scope is required for a draft bridge.");
  return scope;
}
export function centralBridgeIdentity(input){
  exact(input,["event_id","digest"]);
  if(typeof input.event_id!=="string"||!UUID.test(input.event_id)||
      typeof input.digest!=="string"||!DIGEST.test(input.digest))
    fail("Invalid central bridge event identity.");
  return {event_id:input.event_id.toLowerCase(),digest:input.digest};
}
export function validateCentralBridgeSourceKey(inputScope,sourceKey){
  const scope=centralScope(inputScope);
  if(typeof sourceKey!=="string"||sourceKey.length>1024)fail("Invalid central bridge source key.");
  let parts;try{parts=JSON.parse(sourceKey);}catch{fail("Invalid central bridge source key.");}
  if(!Array.isArray(parts)||parts.length!==4||typeof parts[3]!=="string"||!parts[3].length||parts[3].length>160||
      sourceKey!==ownedKey(scope.owner_id,"office.excel","progress",parts[3]))
    fail("Central bridge source key must belong to this owner's Excel progress.");
  return sourceKey;
}
export async function centralDraftDigest(candidate){
  return (await centralSourceDigest(canonicalCentralSource(candidate)))
    .replace("central-u8-v1:","central-draft-v1:");
}
const sumMaterial={payload:{content:{format:"bundle",bundle:{lesson:{
  required_capabilities:["excel.sum.b2-b4.v1"]}}}}};

async function boundIntent(scope,event,input){
  exact(input,["version","source_key","expected","candidate"]);
  if(input.version!==1||typeof input.source_key!=="string")fail("Unsupported central bridge intent.");
  const sealed=await verifyTypedEvent(event,scope),record=sealed.record;
  if(record.kind!=="attempt"||record.source_type!=="native-formula")
    fail("A submitted assigned formula attempt is required for a draft bridge.");
  const expected=await verifyCentralComparisonToken(input.expected);
  const target=record.target,sourceKey=ownedKey(scope.owner_id,"office.excel","progress",target.progress_identity);
  if(input.source_key!==sourceKey||expected.source_key!==sourceKey)
    fail("Central bridge source identity mismatch.");
  const source=JSON.parse(expected.canonical);
  prepareLegacyRows([source],scope);
  if(source.data.material!==target.material_id||
      !same(source.data.identity,{section:"office.excel",kind:"progress",id:target.progress_identity}))
    fail("Central bridge source material mismatch.");
  const candidate=validateAttempt(input.candidate,sumMaterial),previous=validateAttempt(source.data.value,sumMaterial);
  // Submission updates only its worksheet. Studied state and question answers
  // require their own explicit path; an attempt may not quietly alter them.
  if(candidate.completed!==previous?.completed||!same(candidate.responses,previous?.responses))
    fail("A submission cannot change unrelated study progress.");
  const w=candidate.worksheet,old=previous?.worksheet,e=record.payload.evidence;
  if(!plain(old)||Object.hasOwn(w,"attempts")!==Object.hasOwn(old,"attempts")||
      Object.hasOwn(w,"attempts")&&!same(w.attempts,old.attempts))
    fail("A journal submission must preserve the existing legacy attempt array.");
  if(!same(w.values,e.values)||w.formula!==e.formula||
      (w.practice_mode??"free")!==record.payload.activity||
      e.tool_state!==null&&!same(w.tool_state,e.tool_state))
    fail("Central bridge draft differs from the frozen submission evidence.");
  return {sealed,source_key:sourceKey,expected,candidate,
    candidate_digest:await centralDraftDigest(candidate)};
}

export async function prepareCentralBridgeSubmission({scope:inputScope,event,bridge,retainedAt=new Date().toISOString()}){
  const scope=centralScope(inputScope);
  // Snapshot every caller-owned object before the first asynchronous check.
  const captured=JSON.parse(canonicalCentralSource({event,bridge}));
  captureTime(retainedAt);
  const bound=await boundIntent(scope,captured.event,captured.bridge);
  const {sealed,source_key,expected,candidate,candidate_digest}=bound;
  const event_id=sealed.record.event_id.toLowerCase(),digest=sealed.digest;
  const row={key:[scopeKey(scope),event_id,digest],version:1,scope,event_id,digest,
    target:sealed.record.target,source_key,expected,candidate,candidate_digest,
    status:"pending",retained_at:retainedAt,settled_at:null};
  // A recoverable bridge, including its large source token, fits one recovery
  // record. Refusal keeps the original draft/history; no pruning is permitted.
  canonicalCentralSource(row);
  return {sealed,row:freeze(row)};
}

export async function verifyCentralBridgeRow(inputScope,input,{event}={}){
  const scope=centralScope(inputScope),row=JSON.parse(canonicalCentralSource(input));
  exact(row,["key","version","scope","event_id","digest","target","source_key","expected",
    "candidate","candidate_digest","status","retained_at","settled_at"]);
  const identity=centralBridgeIdentity({event_id:row.event_id,digest:row.digest});
  if(row.event_id!==identity.event_id||scopeKey(row.scope)!==scopeKey(scope)||
      !same(row.key,[scopeKey(scope),identity.event_id,identity.digest])||
      !statuses.has(row.status)||!DRAFT_DIGEST.test(row.candidate_digest))
    fail("Invalid retained central bridge identity or status.");
  captureTime(row.retained_at);
  if(row.status==="pending"){
    if(row.settled_at!==null)fail("A pending bridge cannot have a settlement time.");
  }else captureTime(row.settled_at);
  const bound=await boundIntent(scope,event,{version:row.version,source_key:row.source_key,
    expected:row.expected,candidate:row.candidate});
  if(bound.sealed.record.event_id.toLowerCase()!==identity.event_id||bound.sealed.digest!==identity.digest||
      !same(row.target,bound.sealed.record.target)||bound.candidate_digest!==row.candidate_digest)
    fail("Retained central bridge evidence or digest mismatch.");
  return freeze({...row,scope,expected:bound.expected,candidate:bound.candidate});
}

export function sameCentralBridgeIntent(a,b){
  const immutable=row=>Object.fromEntries(["version","scope","event_id","digest","target","source_key",
    "expected","candidate","candidate_digest"].map(k=>[k,row[k]]));
  return canonicalCentralSource(immutable(a))===canonicalCentralSource(immutable(b));
}
export function centralBridgeSummary(row){
  return {event_id:row.event_id,digest:row.digest,target:row.target,source_key:row.source_key,
    status:row.status,retained_at:row.retained_at,settled_at:row.settled_at};
}
