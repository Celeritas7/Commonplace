// R4-4: detached wire/storage validation. A receipt or a valid hash is not an
// access grant. Hosts must revalidate current owner and material authorization.
import {canonicalRecordJSON,scopeKey,validateScope,verifyCentralTarget,EVENT_BYTES} from "./record-contracts.mjs";
import {verifyLearningEvent} from "./typed-events.mjs";
import {canonicalCentralSource} from "./central-comparison-token.mjs";

export const CENTRAL_APPEND_ROWS=16;
export const CENTRAL_READ_ROWS=64;
export const CENTRAL_TRANSPORT_BYTES=512*1024;
export const CENTRAL_READ_MIN_BYTES=2*EVENT_BYTES;
const encoder=new TextEncoder();
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HASH=/^lr1:sha256:[0-9a-f]{64}$/;
const AUTH=/^lr4:sha256:[0-9a-f]{64}$/;
const PAGE_HASH=/^central-page-v1:sha256:[0-9a-f]{64}$/;
const fail=message=>{throw Error(message);};
const same=(a,b)=>canonicalCentralSource(a)===canonicalCentralSource(b);
const copy=v=>JSON.parse(canonicalCentralSource(v));
const plain=v=>v!==null&&typeof v==="object"&&Object.getPrototypeOf(v)===Object.prototype;
function exact(v,fields){
  if(!plain(v)||Object.keys(v).length!==fields.length||fields.some(k=>!Object.hasOwn(v,k)))
    fail("Unexpected central transport fields.");
}
function pattern(v,re,message){if(typeof v!=="string"||!re.test(v))fail(message);return v;}
function freeze(v){if(v&&typeof v==="object"){Object.values(v).forEach(freeze);Object.freeze(v);}return v;}
function central(input){const scope=validateScope(input);if(scope.kind!=="central")fail("Central transport requires a central scope.");return scope;}
function time(v){if(typeof v!=="string"||v.length!==24||!Number.isFinite(Date.parse(v))||new Date(v).toISOString()!==v)fail("Invalid central transport time.");return v;}
export function centralCursor(value){
  if(typeof value!=="string"||!/^(0|[1-9][0-9]{0,18})$/.test(value)||BigInt(value)>9223372036854775807n)
    fail("Invalid central stream cursor.");
  return value;
}
export function centralTransportBytes(value){return encoder.encode(JSON.stringify(value)).byteLength;}
export function centralTransportIdentity(input){
  const v=copy(input);exact(v,["event_id","digest"]);
  pattern(v.event_id,UUID,"Invalid central event identity.");pattern(v.digest,HASH,"Invalid central event digest.");
  return freeze({event_id:v.event_id.toLowerCase(),digest:v.digest});
}
export async function verifyCentralTransportEvent(inputScope,input){
  const scope=central(inputScope),sealed=await verifyLearningEvent(input,scope),r=sealed.record;
  if(r.kind!=="attempt"||!["native-formula","legacy-assigned-calculation"].includes(r.source_type))
    fail("Unsupported central append event contract.");
  return freeze({sealed,canonical_record:canonicalRecordJSON(r)});
}
export function verifyCentralAuthorization(inputScope,input,{materialId}={}){
  const scope=central(inputScope),v=copy(input);
  exact(v,["version","namespace","owner_id","material_id","revision"]);
  if(v.version!==1||v.namespace!==scope.namespace||v.owner_id!==scope.owner_id||
      (materialId!==undefined&&v.material_id!==materialId))fail("Central authorization context mismatch.");
  pattern(v.material_id,UUID,"Invalid central authorization material.");pattern(v.revision,AUTH,"Invalid central authorization revision.");
  return freeze(v);
}
export async function verifyCentralReceipt(inputScope,input,{event}={}){
  const scope=central(inputScope),v=copy(input);
  exact(v,["version","owner_id","namespace","material_id","event_id","kind","source_type","target","digest","cursor","accepted_at"]);
  if(v.version!==1||v.owner_id!==scope.owner_id||v.namespace!==scope.namespace||v.kind!=="attempt"||
      !["native-formula","legacy-assigned-calculation"].includes(v.source_type))fail("Central receipt scope or contract mismatch.");
  const identity=centralTransportIdentity({event_id:v.event_id,digest:v.digest});
  if(v.event_id!==identity.event_id)fail("Central receipt event identity must be normalized.");
  v.target=await verifyCentralTarget(v.target);
  if(v.material_id!==v.target.material_id||centralCursor(v.cursor)==="0")fail("Central receipt target or cursor mismatch.");
  time(v.accepted_at);
  if(event!==undefined){
    const {sealed}=await verifyCentralTransportEvent(scope,event),r=sealed.record;
    if(r.event_id.toLowerCase()!==v.event_id||sealed.digest!==v.digest||r.source_type!==v.source_type||!same(r.target,v.target))
      fail("Central receipt does not match the frozen event.");
  }
  return freeze(v);
}
export async function verifyCentralAppendResponse(inputScope,{event,response}){
  const scope=central(inputScope),v=copy(response),{sealed}=await verifyCentralTransportEvent(scope,event);
  exact(v,["event_id","request_digest","status","receipt","existing","reason"]);
  if(v.event_id!==sealed.record.event_id.toLowerCase()||v.request_digest!==sealed.digest)
    fail("Central append response does not match the frozen intent.");
  if(["accepted","replay"].includes(v.status)){
    if(v.existing!==null||v.reason!==null)fail("Invalid central append acceptance.");
    v.receipt=await verifyCentralReceipt(scope,v.receipt,{event:sealed});
  }else if(v.status==="collision"){
    if(v.receipt!==null||v.reason!=="identity_collision")fail("Invalid central append collision.");
    v.existing=centralTransportIdentity(v.existing);
    if(v.existing.event_id!==v.event_id||v.existing.digest===v.request_digest)
      fail("Invalid original collision reference.");
  }else if(v.status==="rejected"){
    if(v.receipt!==null||v.existing!==null)fail("Invalid central append rejection.");
    pattern(v.reason,/^[a-z][a-z0-9_]{0,63}$/, "Invalid central append denial reason.");
  }else fail("Unsupported central append response.");
  return freeze(v);
}
// The service's PostgreSQL JSON encoding may contain different whitespace.
// The gateway measures its final browser payload, including this bytes field.
export function finalizeCentralReadPage(input){
  const page=copy(input);page.bytes=0;
  for(let i=0;i<8;i++){
    const n=centralTransportBytes(page);if(n===page.bytes)return freeze(page);page.bytes=n;
  }
  fail("Central page byte count did not converge.");
}
export function boundCentralRead(limit,maxBytes){
  if(!Number.isSafeInteger(limit)||limit<1||limit>CENTRAL_READ_ROWS||
      !Number.isSafeInteger(maxBytes)||maxBytes<CENTRAL_READ_MIN_BYTES||maxBytes>CENTRAL_TRANSPORT_BYTES)
    fail("Invalid central read bounds.");
}
export async function centralPageDigest(page){
  const digest=await globalThis.crypto.subtle.digest("SHA-256",encoder.encode(canonicalCentralSource(page)));
  return "central-page-v1:sha256:"+Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,"0")).join("");
}
export async function verifyCentralReadPage(inputScope,{target,authorization,expected=null,page:input,
    limit=CENTRAL_READ_ROWS,maxBytes=CENTRAL_TRANSPORT_BYTES}){
  const scope=central(inputScope),before=expected===null?null:await verifyCentralStreamRow(scope,expected);
  if(before&&(!same(before.target,target)||!same(before.authorization,authorization)))fail("Central page checkpoint context mismatch.");
  return verifyCentralReadResponse(scope,{target,authorization,after:before?.after??"0",
    upper:before&&!before.complete?before.upper:null,page:input,limit,maxBytes});
}
export async function verifyCentralReadResponse(inputScope,{target,authorization,after="0",upper=null,page:input,
    limit=CENTRAL_READ_ROWS,maxBytes=CENTRAL_TRANSPORT_BYTES}){
  const scope=central(inputScope),page=copy(input);boundCentralRead(limit,maxBytes);
  exact(page,["version","owner_id","namespace","material_id","status","authorization","after","upper","next","complete","rows","bytes"]);
  centralCursor(after);if(upper!==null)centralCursor(upper);
  if(authorization===null&&(after!=="0"||upper!==null))fail("A new central authorization context must start at zero.");
  const exactTarget=await verifyCentralTarget(target),auth=authorization===null?null:
    verifyCentralAuthorization(scope,authorization,{materialId:exactTarget.material_id});
  if(page.version!==1||page.owner_id!==scope.owner_id||page.namespace!==scope.namespace||page.material_id!==exactTarget.material_id)
    fail("Central page owner or material mismatch.");
  const pageAuthorization=verifyCentralAuthorization(scope,page.authorization,{materialId:exactTarget.material_id});
  if(!Array.isArray(page.rows)||page.rows.length>limit||!Number.isSafeInteger(page.bytes)||
      page.bytes!==centralTransportBytes(page)||page.bytes>maxBytes)fail("Central page exceeds its encoded row or byte bound.");
  centralCursor(page.after);centralCursor(page.next);
  if(page.after!==after)fail("Central read request cursor mismatch.");
  if(page.status==="authorization_changed"){
    if(page.rows.length||page.next!==page.after||page.upper!==null||page.complete!==false)
      fail("Invalid changed-authorization page.");
    const error=Error("Central authorization changed; retain the previous stream checkpoint.");
    error.code="CENTRAL_AUTHORIZATION_CHANGED";error.authorization=pageAuthorization;error.page=freeze(page);throw error;
  }
  if(page.status!=="page"||(auth!==null&&!same(auth,pageAuthorization)))fail("Central page authorization context mismatch.");
  centralCursor(page.upper);
  if(page.after!==after||(upper!==null&&page.upper!==upper)||BigInt(page.upper)<BigInt(after)||
      BigInt(page.next)>BigInt(page.upper)||typeof page.complete!=="boolean"||page.complete!==(page.next===page.upper))
    fail("Central read checkpoint or captured upper mismatch.");
  const rows=[],identities=new Set();let cursor=BigInt(after);
  for(const inputRow of page.rows){
    exact(inputRow,["canonical_record","receipt"]);
    if(typeof inputRow.canonical_record!=="string"||encoder.encode(inputRow.canonical_record).byteLength>EVENT_BYTES)
      fail("Invalid server canonical event bytes.");
    let record;try{record=JSON.parse(inputRow.canonical_record);}catch{fail("Invalid server canonical event JSON.");}
    if(canonicalRecordJSON(record)!==inputRow.canonical_record)fail("Server record is not canonical learning-event JSON.");
    const sealed={record,digest:inputRow.receipt?.digest},verified=await verifyCentralTransportEvent(scope,sealed);
    const receipt=await verifyCentralReceipt(scope,inputRow.receipt,{event:verified.sealed});
    if(!same(receipt.target,exactTarget)||BigInt(receipt.cursor)!==++cursor||identities.has(receipt.event_id))
      fail("Central page has a missing, reordered or wrong-target event.");
    identities.add(receipt.event_id);
    rows.push(freeze({canonical_record:inputRow.canonical_record,sealed:verified.sealed,receipt}));
  }
  if(page.next!==String(cursor)||(!page.rows.length&&page.after!==page.upper))
    fail("Central page made incomplete progress; checkpoint retained.");
  return freeze({page,rows,page_digest:await centralPageDigest(page)});
}
export async function prepareCentralAppend({scope:inputScope,event,retainedAt=new Date().toISOString(),origin="local",receipt=null}){
  const scope=central(inputScope),{sealed,canonical_record}=await verifyCentralTransportEvent(scope,event),r=sealed.record;
  time(retainedAt);if(!["local","download"].includes(origin))fail("Invalid central append origin.");
  if(origin==="local"&&receipt!==null)fail("A local append starts pending.");
  const response=origin==="download"?await verifyCentralAppendResponse(scope,{event:sealed,response:{
    event_id:r.event_id.toLowerCase(),request_digest:sealed.digest,status:"accepted",receipt,existing:null,reason:null}}):null;
  const row={key:[scopeKey(scope),"append",r.event_id.toLowerCase(),sealed.digest],type:"central-append",version:1,scope,scope_key:scopeKey(scope),
    event_id:r.event_id.toLowerCase(),digest:sealed.digest,target:r.target,target_key:canonicalRecordJSON(r.target),source_type:r.source_type,
    canonical_record,origin,status:response?"accepted":"pending",accepted_event_id:response?r.event_id.toLowerCase():null,
    response,denials:[],retained_at:retainedAt,settled_at:response?retainedAt:null};
  return freeze({sealed,row});
}
export async function verifyCentralAppendRow(inputScope,input,{event}={}){
  const scope=central(inputScope),row=copy(input);
  exact(row,["key","type","version","scope","scope_key","event_id","digest","target","target_key","source_type","canonical_record","origin","status","accepted_event_id","response","denials","retained_at","settled_at"]);
  if(row.type!=="central-append"||row.version!==1||scopeKey(row.scope)!==scopeKey(scope)||row.scope_key!==scopeKey(scope)||
      !["local","download"].includes(row.origin))fail("Invalid central append row scope or version.");
  const identity=centralTransportIdentity({event_id:row.event_id,digest:row.digest});
  if(row.event_id!==identity.event_id||!same(row.key,[scopeKey(scope),"append",identity.event_id,identity.digest]))
    fail("Invalid central append row identity.");
  if(typeof row.canonical_record!=="string")fail("Missing frozen central event bytes.");
  const record=JSON.parse(row.canonical_record),{sealed,canonical_record}=await verifyCentralTransportEvent(scope,{record,digest:row.digest});
  if(canonical_record!==row.canonical_record||sealed.record.event_id.toLowerCase()!==row.event_id||
      !same(sealed.record.target,row.target)||canonicalRecordJSON(row.target)!==row.target_key||sealed.record.source_type!==row.source_type)
    fail("Central append intent integrity mismatch.");
  if(event!==undefined){
    const other=await verifyCentralTransportEvent(scope,event);
    if(other.canonical_record!==row.canonical_record||other.sealed.digest!==row.digest)fail("Central append is missing its exact journal variant.");
  }
  time(row.retained_at);
  if(!Array.isArray(row.denials)||row.denials.length>64)fail("Invalid retained central denial inventory.");
  const reasons=new Set();
  for(const denial of row.denials){
    const checked=await verifyCentralAppendResponse(scope,{event:sealed,response:denial});
    if(checked.status!=="rejected"||reasons.has(checked.reason))fail("Invalid retained central denial evidence.");
    reasons.add(checked.reason);
  }
  if(row.status==="pending"){
    if(row.response!==null||row.settled_at!==null||row.origin!=="local")fail("Invalid pending central append row.");
  }else{
    time(row.settled_at);row.response=await verifyCentralAppendResponse(scope,{event:sealed,response:row.response});
    const status={accepted:"accepted",replay:"accepted",collision:"collision",rejected:"denied"}[row.response.status];
    if(row.status!==status||(row.origin==="download"&&status!=="accepted")||
        (status==="denied"&&!reasons.has(row.response.reason)))fail("Central append settlement metadata mismatch.");
  }
  if(row.accepted_event_id!==(row.status==="accepted"?row.event_id:null))fail("Central accepted identity index mismatch.");
  return freeze(row);
}
export function sameCentralAppendIntent(a,b){
  return ["key","type","version","scope","scope_key","event_id","digest","target","target_key","source_type","canonical_record"]
    .every(name=>same(a[name],b[name]));
}
export function centralAppendSummary(row){
  return freeze({event_id:row.event_id,digest:row.digest,target:copy(row.target),origin:row.origin,status:row.status,
    retained_at:row.retained_at,settled_at:row.settled_at});
}
export async function prepareCentralStream({scope:inputScope,target,authorization,page,pageDigest,updatedAt=new Date().toISOString()}){
  const scope=central(inputScope),exactTarget=await verifyCentralTarget(target),targetKey=canonicalRecordJSON(exactTarget),
    auth=verifyCentralAuthorization(scope,authorization,{materialId:exactTarget.material_id});
  return verifyCentralStreamRow(scope,{key:[scopeKey(scope),"stream",targetKey,auth.revision],type:"central-stream",version:1,scope,
    target:exactTarget,target_key:targetKey,authorization:auth,after:page.next,upper:page.upper,complete:page.complete,
    last_page_digest:pageDigest,updated_at:updatedAt});
}
export async function verifyCentralStreamRow(inputScope,input){
  const scope=central(inputScope),row=copy(input);
  exact(row,["key","type","version","scope","target","target_key","authorization","after","upper","complete","last_page_digest","updated_at"]);
  if(row.type!=="central-stream"||row.version!==1||scopeKey(row.scope)!==scopeKey(scope))fail("Invalid central stream scope or version.");
  row.target=await verifyCentralTarget(row.target);
  row.authorization=verifyCentralAuthorization(scope,row.authorization,{materialId:row.target.material_id});
  if(row.target_key!==canonicalRecordJSON(row.target)||
      !same(row.key,[scopeKey(scope),"stream",row.target_key,row.authorization.revision]))fail("Invalid central stream identity.");
  centralCursor(row.after);centralCursor(row.upper);
  if(BigInt(row.after)>BigInt(row.upper)||typeof row.complete!=="boolean"||row.complete!==(row.after===row.upper))
    fail("Invalid central stream checkpoint.");
  pattern(row.last_page_digest,PAGE_HASH,"Invalid central page integrity reference.");time(row.updated_at);
  return freeze(row);
}
export async function verifyCentralDiscoveryRow(inputScope,input){
  const scope=central(inputScope),row=copy(input);
  exact(row,["key","type","version","scope","target","target_key","after","upper","complete","pending","updated_at"]);
  if(row.type!=="central-discovery"||row.version!==1||scopeKey(row.scope)!==scopeKey(scope))
    fail("Invalid central discovery scope or version.");
  row.target=await verifyCentralTarget(row.target);
  if(row.target_key!==canonicalRecordJSON(row.target)||!same(row.key,[scopeKey(scope),"discovery",row.target_key])||
      !Number.isSafeInteger(row.after)||row.after<0||!Number.isSafeInteger(row.upper)||row.upper<row.after||
      typeof row.complete!=="boolean"||row.complete!==(row.after===row.upper))fail("Invalid central discovery checkpoint.");
  if(row.pending!==null){
    exact(row.pending,["sequence","event_id","digest","after"]);
    const identity=centralTransportIdentity({event_id:row.pending.event_id,digest:row.pending.digest});
    if(row.pending.event_id!==identity.event_id||row.pending.sequence!==row.after+1||row.pending.sequence>row.upper)
      fail("Invalid central discovery pending event.");
    if(row.pending.after!==null){
      exact(row.pending.after,["source_id","ordinal"]);
      pattern(row.pending.after.source_id,HASH,"Invalid central discovery source continuation.");
      if(!Number.isSafeInteger(row.pending.after.ordinal)||row.pending.after.ordinal<0)fail("Invalid central source ordinal.");
    }
  }
  time(row.updated_at);return freeze(row);
}
export async function verifyCentralRetryRow(inputScope,input){
  const scope=central(inputScope),row=copy(input);
  exact(row,["key","type","version","scope","target","target_key","after","updated_at"]);
  if(row.type!=="central-retry"||row.version!==1||scopeKey(row.scope)!==scopeKey(scope))
    fail("Invalid central retry scope or version.");
  row.target=await verifyCentralTarget(row.target);
  if(row.target_key!==canonicalRecordJSON(row.target)||!same(row.key,[scopeKey(scope),"retry",row.target_key]))
    fail("Invalid central retry identity.");
  if(row.after!==null)row.after=centralTransportIdentity(row.after);
  time(row.updated_at);return freeze(row);
}
