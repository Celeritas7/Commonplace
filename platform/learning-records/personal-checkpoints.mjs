// R4-2D: exact, bounded, inert personal draft/resume snapshots.
// Drafts do not create attempts, convey mastery, execute code or adopt authority.
import {canonicalRecordJSON,recordDigest,scopeKey,validateScope} from "./record-contracts.mjs";
import {personalStudySelection} from "./personal-progress.mjs";
import {validateReferenceInputs} from "./reference-evidence.mjs";

const fail=m=>{throw Error(m);};
const same=(a,b)=>canonicalRecordJSON(a)===canonicalRecordJSON(b);
const clone=v=>JSON.parse(canonicalRecordJSON(v));
const plain=v=>v!==null&&typeof v==="object"&&Object.getPrototypeOf(v)===Object.prototype;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const DIGEST=/^lr1:sha256:[0-9a-f]{64}$/;
const fields=Object.freeze({
  section1:["worksheet","guide","assessment","quizChoices"],
  table:["worksheet","quizChoice"],decision:["cells","formulas","quizChoice"],conditional:["cells","ruleDraft","activeRule","quizChoice"],
  lookup:["cells","formula","quizChoice"],summary:["cells","formula","quizChoice"],
  pivot:["current","layoutDraft","layout","snapshot","quizChoice"],
  chart:["current","configDraft","config","snapshot","insight","quizChoice"],
  import:["sourceKind","source","settings","preview","quizChoice"],
  transform:["source","settings","config","captured","result","quizChoice"],
  combine:["sources","config","captured","result","quizChoice"],
  query:["text","draft","state","comparison","observedFailures","quizChoices","answer"],
  output:["text","draft","state","comparison","observedFailures","quizChoices","answer"]
});
function keys(v,k){if(!plain(v)||Object.keys(v).length!==k.length||!k.every(x=>Object.hasOwn(v,x)))fail("Unexpected personal checkpoint fields.");}
function local(input){const scope=validateScope(input);if(scope.kind==="central")fail("Local personal or sample study state required.");return scope;}
function text(v,max=512){if(typeof v!=="string"||v.length>max)fail("Invalid or oversized study draft text.");}
function choice(v){if(v!==null&&(!Number.isSafeInteger(v)||v<0||v>2))fail("Invalid unsubmitted quiz selection.");}
function choices(v,n){if(!Array.isArray(v)||v.length!==n)fail("Invalid draft quiz selection list.");v.forEach(choice);}
function optionalObject(v){if(v!==null&&!plain(v))fail("Expected a bounded inert draft object or null.");}
function draftState(selection,state){
  const f=selection.family;
  if(f==="f1"){
    keys(state,["values","formula","quizChoice"]);
    if(!Array.isArray(state.values)||state.values.length!==3)fail("F1 draft requires three input values.");
    state.values.forEach(x=>text(x));text(state.formula);choice(state.quizChoice);return;
  }
  if(f==="f2"){
    keys(state,["values","formulas","quizChoice"]);validateReferenceInputs(selection.lesson,state.values,state.formulas);choice(state.quizChoice);return;
  }
  const expected=fields[f];if(!expected)fail("Unknown draft controller family.");keys(state,expected);
  // The complete controller data is retained losslessly as inert JSON. These
  // advanced/Section 1 envelopes are not permission to apply a recovered
  // simulator state. Each controller must separately validate/reconstruct it
  // through its own exact engine before enabling live restore.
  for(const k of expected){
    const v=state[k];
    if(k==="quizChoice"){choice(v);continue;}
    if(k==="quizChoices"){choices(v,f==="section1"?2:3);continue;}
    if(["source","text"].includes(k)){text(v,65536);continue;}
    if(["formula","insight","comparison","answer"].includes(k)){text(v,4096);continue;}
    if(k==="sourceKind"){if(v!=="sample")fail("Local file previews are not persisted as learning drafts.");continue;}
    if(k==="observedFailures"){if(!Array.isArray(v)||v.length>2)fail("Invalid draft query failure list.");continue;}
    if(["worksheet","cells","formulas","current","settings","sources","configDraft","layoutDraft","draft"].includes(k)){
      if(!plain(v))fail("Invalid required controller draft data.");continue;
    }
    optionalObject(v);
  }
}
export function createStudyCheckpoint({kind,lesson,scenario,mode,view,state=null}){
  const selection=personalStudySelection(lesson,scenario,mode,view);
  return validateStudyCheckpoint({schema_version:1,kind,selection,state});
}
export function validateStudyCheckpoint(input){
  const v=clone(input);keys(v,["schema_version","kind","selection","state"]);
  if(v.schema_version!==1||!["resume","draft"].includes(v.kind))fail("Unsupported study checkpoint version or kind.");
  const s=v.selection;
  if(!plain(s)||!same(s,personalStudySelection(s.lesson,s.scenario,s.mode,s.view)))fail("Study checkpoint selection changed.");
  if(v.kind==="resume"){if(v.state!==null)fail("Resume selection must not contain worksheet data.");}
  else draftState(s,v.state);
  return v;
}
export function studyCheckpointSlot(kind,lesson,scenario,mode){
  if(kind==="resume"){
    if(lesson!==undefined||scenario!==undefined||mode!==undefined)fail("Resume uses its own slot.");
    return "resume";
  }
  if(kind!=="draft")fail("Unsupported checkpoint slot.");
  personalStudySelection(lesson,scenario,mode,"practice");
  return JSON.stringify(["draft",lesson,scenario,mode]);
}
export function checkpointSlot(input){
  const c=validateStudyCheckpoint(input),s=c.selection;
  return c.kind==="resume"?"resume":studyCheckpointSlot("draft",s.lesson,s.scenario,s.mode);
}
export function validateCheckpointSlot(slot){
  if(slot==="resume")return slot;
  if(typeof slot!=="string"||slot.length>512)fail("Invalid checkpoint slot.");
  const p=JSON.parse(slot);
  if(!Array.isArray(p)||p.length!==4||p[0]!=="draft"||studyCheckpointSlot(...p)!==slot)fail("Invalid checkpoint slot.");
  return slot;
}
function token(input){
  if(input===null)return null;
  keys(input,["revision","digest"]);
  if(!Number.isSafeInteger(input.revision)||input.revision<1||typeof input.digest!=="string"||!DIGEST.test(input.digest))fail("Invalid expected draft revision.");
  return {revision:input.revision,digest:input.digest};
}
function date(v){if(typeof v!=="string"||v.length!==24||!Number.isFinite(Date.parse(v))||new Date(v).toISOString()!==v)fail("Invalid checkpoint save time.");}
function uuid(v){if(typeof v!=="string"||!UUID.test(v))fail("Invalid checkpoint write identity.");}
function digestInput(row){const {digest:ignored,...body}=row;return body;}
export function inspectStudyCheckpointRow(scopeInput,input){
  const scope=local(scopeInput),row=clone(input),sk=scopeKey(scope);
  keys(row,["key","scope","revision","previous_digest","write_id","saved_at","checkpoint","digest"]);
  const slot=checkpointSlot(row.checkpoint);
  if(row.scope!==sk||!same(row.key,[sk,slot]))fail("Study checkpoint scope or slot mismatch.");
  const current=token({revision:row.revision,digest:row.digest});
  if(current.revision===1?row.previous_digest!==null:typeof row.previous_digest!=="string"||!DIGEST.test(row.previous_digest))fail("Invalid checkpoint predecessor.");
  uuid(row.write_id);date(row.saved_at);
  return row;
}
export async function verifyStudyCheckpointRow(scopeInput,input){
  const row=inspectStudyCheckpointRow(scopeInput,input);
  if(await recordDigest(digestInput(row))!==row.digest)fail("Study checkpoint digest mismatch.");
  return row;
}
export async function prepareStudyCheckpoint(scopeInput,{checkpoint,expected,writeId,savedAt}){
  const scope=local(scopeInput),sk=scopeKey(scope),previous=token(expected),c=validateStudyCheckpoint(checkpoint);
  uuid(writeId);date(savedAt);
  const revision=(previous?.revision??0)+1;if(!Number.isSafeInteger(revision))fail("Study checkpoint revision exhausted.");
  const row={key:[sk,checkpointSlot(c)],scope:sk,revision,previous_digest:previous?.digest??null,write_id:writeId,saved_at:savedAt,checkpoint:c};
  row.digest=await recordDigest(row);
  // Enforce the bound on the actual stored envelope as well.
  return {expected:previous,row:await verifyStudyCheckpointRow(scope,row)};
}
export function checkpointToken(row){return row===null?null:{revision:row.revision,digest:row.digest};}
export function compareCheckpointCandidate(scopeInput,current,candidate){
  const previous=candidate.expected,row=candidate.row;
  if(current===undefined||current===null)return previous===null?"new":"stale";
  const old=inspectStudyCheckpointRow(scopeInput,current);
  if(old.write_id===row.write_id){
    if(same(old,row))return "duplicate";
    fail("Checkpoint write identity was reused with different data.");
  }
  return previous!==null&&same(previous,checkpointToken(old))?"new":"stale";
}
