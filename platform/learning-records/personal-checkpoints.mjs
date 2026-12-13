// R4-2D: exact, bounded, inert personal draft/resume snapshots.
// Drafts do not create attempts, convey mastery, execute code or adopt authority.
import {canonicalRecordJSON,recordDigest,scopeKey,validateScope} from "./record-contracts.mjs";
import {personalStudySelection} from "./personal-progress.mjs";
import {validateReferenceInputs} from "./reference-evidence.mjs";
import {validateAdvancedEvidence} from "./advanced-evidence.mjs";
import {validateTableDraft} from "./table-draft.mjs";
import {validateQueryDraft} from "./query-drafts.mjs";
import {validateSection1Draft} from "./section1-drafts.mjs";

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

// R4-2I: explicit opt-in restoration contract. Generic v1 checkpoint
// validation stays backward compatible with previously inert alternatives.
// No historical attempt is regraded or replaced.
export const RESTORABLE_ADVANCED_FAMILIES=Object.freeze(["decision","conditional","lookup","summary","pivot","chart","import","transform","combine","table","query","output","section1"]);
function exactMap(v,fields){keys(v,fields);for(const x of Object.values(v))text(x,4096);}
const reportCells=Array.from({length:6},(_,i)=>Array.from("ABCD",c=>c+(i+2))).flat();
function allowed(v,list){if(!list.includes(v))fail("Unsupported saved editor option.");}
function choicesFor(v,sets){exactMap(v,Object.keys(sets));for(const [key,list] of Object.entries(sets))allowed(v[key],list);}
const statuses=["Ready","Pending","Completed"],filters=["all",...statuses];
// R4-2J: the current editor, last capture and last result are independent.
// Structurally eligible snapshots still require native reproduction before load.
function pipelineSettings(v){keys(v,["delimiter","headers"]);allowed(v.delimiter,[",",";","\t"]);if(v.headers!==true)fail("Pipeline drafts require headers.");}
function pipelineCapture(v){
  if(v===null)return;
  validateAdvancedEvidence("import",{sourceKind:"sample",source:v.source,settings:v.settings,preview:v});
  pipelineSettings(v.settings);
}
function pipelineColumns(v,columns){
  if(!Array.isArray(v)||v.length>columns.length||new Set(v).size!==v.length||v.some(x=>!columns.includes(x)))fail("Saved column choices do not match the captured table.");
  if(!same(v,columns.filter(x=>v.includes(x))))fail("Saved column choice order changed.");
}
function pipelineDraft(f,s){
  if(f==="transform"){
    pipelineSettings(s.settings);pipelineCapture(s.captured);
    keys(s.config,["recipe","filterValue"]);
    const r=s.config.recipe,cols=s.captured?.columns??[];
    keys(r,["trimColumns","removeBlankRows","types","filter","keepColumns"]);
    pipelineColumns(r.trimColumns,cols);pipelineColumns(r.keepColumns,cols);
    if(typeof r.removeBlankRows!=="boolean"||!Array.isArray(r.types)||r.types.length!==cols.length)fail("Saved transformation controls changed.");
    r.types.forEach((t,i)=>{keys(t,["column","type"]);if(t.column!==cols[i])fail("Saved column type order changed.");allowed(t.type,["text","whole","decimal"]);});
    text(s.config.filterValue,4096);
    if(r.filter!==null){keys(r.filter,["column","value"]);if(!r.types.some(t=>t.column===r.filter.column&&t.type==="text")||r.filter.value!==s.config.filterValue)fail("Invalid saved filter choice.");}
    if(s.result!==null){
      if(s.captured===null)fail("A transformed result requires a captured source.");
      pipelineCapture(s.result.input);
      validateAdvancedEvidence(f,{source:s.source,settings:s.settings,config:s.result.config,result:s.result});
    }
  }else{
    keys(s.sources,["left","right"]);keys(s.captured,["left","right"]);
    for(const side of ["left","right"]){const v=s.sources[side];keys(v,["text","settings"]);text(v.text,65536);pipelineSettings(v.settings);pipelineCapture(s.captured[side]);}
    const c=s.config;keys(c,["operation","order","join","leftKey","rightKey","expandColumns"]);
    allowed(c.operation,["","append","merge"]);allowed(c.order,["left-first","right-first"]);allowed(c.join,["left","inner"]);
    allowed(c.leftKey,["",...(s.captured.left?.columns??[])]);allowed(c.rightKey,["",...(s.captured.right?.columns??[])]);
    pipelineColumns(c.expandColumns,s.captured.right?.columns??[]);
    if(s.result!==null){
      if(!s.captured.left||!s.captured.right)fail("A combined result requires both captured sources.");
      pipelineCapture(s.result.inputs.left);pipelineCapture(s.result.inputs.right);
      validateAdvancedEvidence(f,{sources:s.sources,config:s.result.config,result:s.result});
    }
  }
}
export function validateRestorableAdvancedDraft(input){
  const c=validateStudyCheckpoint(input),s=c.state,f=c.selection.family;
  if(c.kind!=="draft"||!RESTORABLE_ADVANCED_FAMILIES.includes(f))fail("This controller has no reviewed draft restore.");
  if(f==="table"){validateTableDraft(s);return c;}
  if(["query","output"].includes(f)){validateQueryDraft(s);return c;}
  if(f==="section1"){validateSection1Draft(c.selection,s);return c;}
  if(["transform","combine"].includes(f)){pipelineDraft(f,s);return c;}
  switch(f){
    case "decision":validateAdvancedEvidence(f,{cells:s.cells,formulas:s.formulas});break;
    case "lookup":case "summary":validateAdvancedEvidence(f,{cells:s.cells,formula:s.formula});break;
    case "conditional":
      validateAdvancedEvidence(f,{cells:s.cells,rule:s.activeRule});
      exactMap(s.ruleDraft,["range","operator","threshold","style"]);
      allowed(s.ruleDraft.range,["","B2:B4","B2:B3","B3:B4","B2","B3","B4"]);allowed(s.ruleDraft.operator,["","lt","lte","gt","gte","eq"]);
      allowed(s.ruleDraft.style,["","red","green","amber"]);text(s.ruleDraft.threshold,40);
      if(s.activeRule){
        allowed(s.activeRule.range,["B2:B4","B2:B3","B3:B4","B2","B3","B4"]);allowed(s.activeRule.operator,["lt","lte","gt","gte","eq"]);allowed(s.activeRule.style,["red","green","amber"]);
        if(!Number.isFinite(Number(s.activeRule.threshold))||String(Number(s.activeRule.threshold))!==s.activeRule.threshold)fail("Applied rule threshold is not canonical.");
      }
      break;
    case "pivot":
      validateAdvancedEvidence(f,{current:s.current,layout:s.layout,snapshot:s.snapshot});
      choicesFor(s.layoutDraft,{rows:["","group","status"],columns:["none","group","status"],values:["","sum-amount","count-records"],filter:filters});
      if(s.layout){choicesFor(s.layout,{rows:["group","status"],columns:["none","group","status"],values:["sum-amount","count-records"],filter:filters});
        if(s.layout.rows===s.layout.columns||s.layout.filter!=="all"&&[s.layout.rows,s.layout.columns].includes("status"))fail("Invalid applied PivotTable layout.");}
      break;
    case "chart":
      validateAdvancedEvidence(f,{current:s.current,config:s.config,draftConfig:s.config??s.configDraft,snapshot:s.snapshot,insight:s.insight});
      choicesFor(s.configDraft,{type:["","column","bar"],category:["","group","status"],measure:["","sum-amount","count-records"],filter:filters});
      if(s.config){choicesFor(s.config,{type:["column","bar"],category:["group","status"],measure:["sum-amount","count-records"],filter:filters});
        if(s.config.category==="status"&&s.config.filter!=="all")fail("Invalid applied chart configuration.");}
      if(s.config===null&&s.insight!=="")fail("A conclusion requires a built chart.");
      if(s.insight!==""&&!/^(?:row:[0-5]|tie|none)$/.test(s.insight))fail("Unsupported saved chart conclusion.");
      break;
    case "import":
      keys(s.settings,["delimiter","headers"]);allowed(s.settings.delimiter,[",",";","\t"]);
      if(typeof s.settings.headers!=="boolean"||s.sourceKind!=="sample")fail("Invalid sample import settings.");
      if(s.preview!==null)validateAdvancedEvidence(f,{sourceKind:"sample",source:s.source,settings:s.settings,preview:s.preview});
      break;
  }
  // Match real input limits and select vocabularies before enabling a copy.
  // A later live restore must additionally reconstruct native applied state.
  const lengths={decision:{B:40,C:40,D:128},conditional:{B:40},lookup:{A:24,B:80,C:40,E:24,F:160},
    summary:{A:80,B:32,C:32,D:40,F:32,G:160},pivot:{A:80,B:32,C:32,D:40},chart:{A:80,B:32,C:32,D:40}};
  if(f!=="import"){
    const map=s.cells??s.current;
    for(const [k,v] of Object.entries({...map,...(s.formulas??{})})){
      text(v,lengths[f][k[0]]);
      if(["pivot","chart"].includes(f)&&k[0]==="B")allowed(v,statuses);
    }
    if(s.formula!==undefined)text(s.formula,f==="lookup"?160:200);
    if(s.snapshot!==undefined&&s.snapshot!==null){
      exactMap(s.snapshot,reportCells);
      for(const [k,v] of Object.entries(s.snapshot)){text(v,lengths[f][k[0]]);if(k[0]==="B")allowed(v,statuses);}
    }
  }
  return c;
}
export function canCopyPersonalCheckpoint(input){
  try{
    const c=validateStudyCheckpoint(input);
    if(c.kind==="resume"||["f1","f2"].includes(c.selection.family))return true;
    validateRestorableAdvancedDraft(c);return true;
  }catch{return false;}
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
