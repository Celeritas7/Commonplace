// R4-1B2: detached immutable event codecs. Never infer an attempt from
// a selection, draft, navigation, or historical summary. Hashes are not
// authentication or proof that a reported self-assessment was performed.
import { canonicalRecordJSON, recordDigest, validateScope, scopeKey,
  verifyCentralTarget, verifyLegacyAssignedAttempt } from "./record-contracts.mjs";
import { validateMappedCriteria, mapRecordedCriteria } from "./criterion-map.mjs";
import { validateReferenceAttempt } from "./reference-evidence.mjs";
import { validateAdvancedAttempt, isAdvancedQuiz, validateAdvancedQuiz } from "./advanced-evidence.mjs";

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ID=/^[a-z][a-z0-9.-]{0,99}$/;
const HASH=/^lr1:sha256:[0-9a-f]{64}$/;
const CELL=/^[A-Z]{1,3}[1-9][0-9]{0,3}$/;
const CONTEXTS=["general-office","jp-ph-trade","ph-customer-quote","mechanical-engineering","monthly-expenses"];
const FORMULAS=["sum","average","count","min","max"];
const ASSIGNED=["free","guided-sum-v1","independent-match-v1","independent-format-v1","independent-copy-v1"];
const SECTION1={
  "stock-revision":[["quantity","cell-editing",[["B3","value"]]],["unchanged","data-accuracy",[["B2","value"],["B4","value"]]],["formula","sum-formula",[[null,"formula"]]],["total","calculation",[["B5","value"]]]],
  "stock-heading":[["bold","font-bold",[["A1","bold"]]],["fill","fill-color",[["A1","fill"]]],["border","cell-borders",[["A1","border"]]],["text","data-accuracy",[["A1","value"]]]],
  "stock-copy":[["destination","cell-editing",[["B3","value"]]],["source","data-accuracy",[["B2","value"],["B4","value"]]],["formula","sum-formula",[[null,"formula"]]],["total","calculation",[["B5","value"]]]]
};
const fail=message=>{throw Error(message);};
const plain=v=>v!==null&&typeof v==="object"&&Object.getPrototypeOf(v)===Object.prototype;
function keys(v,expected){
  if(!plain(v)||Object.keys(v).length!==expected.length||!expected.every(k=>Object.hasOwn(v,k)))
    fail("Unexpected typed event fields.");
}
function pattern(v,re,message){if(typeof v!=="string"||!re.test(v))fail(message);}
function text(v,max,nonempty=false){if(typeof v!=="string"||v.length>max||(nonempty&&!v.trim()))fail("Invalid or oversized evidence string.");}
function integer(v,min,max){if(!Number.isSafeInteger(v)||v<min||v>max)fail("Invalid evidence count.");}
function bool(v){if(typeof v!=="boolean")fail("Expected recorded boolean.");}
function ref(v){keys(v,["id","version"]);pattern(v.id,ID,"Invalid versioned reference.");integer(v.version,1,Number.MAX_SAFE_INTEGER);}
function exactRef(v,id,version=1){ref(v);if(v.id!==id||v.version!==version)fail("Unsupported exact reference.");}
function time(v,optional=false){if(optional&&v===null)return;if(typeof v!=="string"||v.length!==24||!Number.isFinite(Date.parse(v))||new Date(v).toISOString()!==v)fail("Invalid recorded time.");}
function snapshot(v){return JSON.parse(canonicalRecordJSON(v));}
function same(a,b){return canonicalRecordJSON(a)===canonicalRecordJSON(b);}
function freeze(v){if(v&&typeof v==="object"){Object.values(v).forEach(freeze);Object.freeze(v);}return v;}
function list(v,min,max){if(!Array.isArray(v)||v.length<min||v.length>max)fail("Invalid evidence list.");}
function unique(values){if(new Set(values).size!==values.length)fail("Duplicate evidence identity.");}
function localScope(s){if(s.kind==="central")fail("Personal or synthetic scope required.");}
function contextRef(v){ref(v);if(v.version!==1||!CONTEXTS.includes(v.id))fail("Unsupported personal scenario version.");}
function personalTarget(t,{formula=false}={}){
  keys(t,["lesson_ref","scenario_ref","dataset_ref"]);
  ref(t.lesson_ref);
  if((t.scenario_ref===null)!==(t.dataset_ref===null))fail("Incomplete personal target.");
  if(t.scenario_ref!==null){ref(t.scenario_ref);ref(t.dataset_ref);}
  if(formula){
    if(t.lesson_ref.version!==1||!FORMULAS.includes(t.lesson_ref.id))fail("Unsupported F1 lesson.");
    contextRef(t.scenario_ref);
    // F1 embeds its input dataset in the exact scenario release. There is
    // no independent dataset version to invent; both references are equal.
    if(!same(t.dataset_ref,t.scenario_ref))fail("F1 embedded dataset identity mismatch.");
  }
}
function times(p){time(p.started_at,true);time(p.submitted_at);}
function calculation(v){
  if(v==="not_recorded")return;
  keys(v,["accepted","result","error"]);bool(v.accepted);
  if(v.accepted){
    if(typeof v.result!=="number"||!Number.isFinite(v.result)||v.error!==null)fail("Invalid recorded calculation.");
  }else{
    if(v.result!==null)fail("Invalid recorded calculation.");
    if(v.error!==null)text(v.error,256,true);
  }
}
function formulaPayload(p,central){
  keys(p,["activity","runtime_ref","rubric_ref","started_at","submitted_at","evidence","recorded_outcome"]);
  times(p);
  if(central){
    exactRef(p.runtime_ref,"assigned-sum");
    if(!ASSIGNED.includes(p.activity))fail("Unsupported assigned practice activity.");
    if(p.activity==="free"){if(p.rubric_ref!==null)fail("Free calculation has no practice rubric.");}
    else exactRef(p.rubric_ref,"assigned-practice");
  }else{
    exactRef(p.runtime_ref,"personal-formulas");
    exactRef(p.rubric_ref,"formula-foundations");
    if(!["guided","independent"].includes(p.activity))fail("Unsupported F1 activity.");
  }
  const e=p.evidence;
  keys(e,["values","formula","tool_state"]);list(e.values,3,3);
  e.values.forEach(v=>text(v,central?40:512));text(e.formula,central?80:512);
  if(central&&["independent-format-v1","independent-copy-v1"].includes(p.activity)){
    keys(e.tool_state,["bold","fill","border","copy_used"]);Object.values(e.tool_state).forEach(bool);
  }else if(e.tool_state!==null)fail("Unexpected worksheet tools.");
  const out=p.recorded_outcome;
  keys(out,["grading","calculation","grade"]);
  if(out.grading!=="client-self-assessment")fail("Unsupported assessment provenance.");
  calculation(out.calculation);
  if(central&&p.activity==="free"){
    if(out.grade!=="not_recorded"||out.calculation==="not_recorded")fail("Free calculation outcome required.");
  }else validateMappedCriteria(out.grade,p.rubric_ref,p.activity);
}
function responseLeaf(v,cell,property){
  keys(v,["cell","property","value"]);
  if(v.cell!==cell||v.property!==property)fail("Historical response address mismatch.");
  if(v.value===null)return;
  if(["bold","fill","border"].includes(property))bool(v.value);
  else text(v.value,512);
}
function assessmentOriginal(v,target,eventId){
  const hasScenario=plain(v)&&Object.hasOwn(v,"scenario_id");
  keys(v,["schema_version","section","assessment_id","assessment_version","attempt_id","started_at","submitted_at",
    "grading","score","max_score","passed","results",...(hasScenario?["scenario_id","scenario_version","scenario_title"]:[])]);
  if(v.schema_version!==1||v.section!=="office.excel"||v.grading!=="client-self-assessment")
    fail("Unsupported historical assessment.");
  pattern(v.attempt_id,UUID,"Invalid original attempt UUID.");
  if(v.attempt_id!==eventId||!Object.hasOwn(SECTION1,v.assessment_id)||v.assessment_version!==1)
    fail("Historical assessment identity mismatch.");
  keys(target,["assessment_ref","scenario_ref"]);exactRef(target.assessment_ref,v.assessment_id);
  if(hasScenario){
    contextRef(target.scenario_ref);
    if(v.scenario_id!==target.scenario_ref.id||v.scenario_version!==target.scenario_ref.version)
      fail("Historical scenario identity mismatch.");
    text(v.scenario_title,512,true);
  }else if(target.scenario_ref!==null)fail("Do not infer a missing historical scenario.");
  time(v.started_at);time(v.submitted_at);
  const expected=SECTION1[v.assessment_id];
  list(v.results,expected.length,expected.length);
  v.results.forEach((item,i)=>{
    keys(item,["criterion_id","skill_id","label","passed","response"]);
    const [id,skill,leaves]=expected[i];
    if(item.criterion_id!==id||item.skill_id!==skill)fail("Historical criterion identity mismatch.");
    text(item.label,512,true);bool(item.passed);
    if(leaves.length===1)responseLeaf(item.response,...leaves[0]);
    else {list(item.response,leaves.length,leaves.length);leaves.forEach((leaf,j)=>responseLeaf(item.response[j],...leaf));}
  });
  const score=v.results.filter(r=>r.passed).length;
  if(v.max_score!==expected.length||v.score!==score||v.passed!==(score===expected.length))
    fail("Inconsistent recorded historical score.");
}
function section1Snapshot(v,original){
  keys(v,["cells","formula"]);text(v.formula,512);list(v.cells,1,128);
  const cells=[];
  for(const c of v.cells){
    keys(c,["cell","value","bold","fill","border"]);
    pattern(c.cell,CELL,"Invalid worksheet address.");cells.push(c.cell);
    if(c.value!==null)text(c.value,512);
    for(const k of ["bold","fill","border"])bool(c[k]);
  }
  unique(cells);
  const byCell=new Map(v.cells.map(c=>[c.cell,c]));
  for(const item of original.results){
    const responses=Array.isArray(item.response)?item.response:[item.response];
    for(const r of responses){
      const actual=r.cell===null?v.formula:(byCell.get(r.cell)?.[r.property]??null);
      if(actual!==r.value)fail("Recorded assessment response differs from captured worksheet.");
    }
  }
}
function quizPayload(p){
  keys(p,["activity","question_set_ref","started_at","submitted_at","responses","recorded_outcome"]);
  if(p.activity!=="quiz")fail("Explicit quiz submission required.");
  ref(p.question_set_ref);times(p);list(p.responses,1,64);
  for(const r of p.responses){
    keys(r,["question_id","choice_count","selected_choice"]);pattern(r.question_id,ID,"Invalid question identity.");
    integer(r.choice_count,2,20);
    if(r.selected_choice!==null)integer(r.selected_choice,0,r.choice_count-1);
  }
  unique(p.responses.map(r=>r.question_id));
  const g=p.recorded_outcome;
  if(g==="not_recorded")return;
  keys(g,["grading","score","max_score","passed","results"]);
  if(g.grading!=="client-self-assessment")fail("Unsupported quiz grade provenance.");
  list(g.results,p.responses.length,p.responses.length);
  g.results.forEach((r,i)=>{
    keys(r,["question_id","passed"]);bool(r.passed);
    if(r.question_id!==p.responses[i].question_id||(p.responses[i].selected_choice===null&&r.passed))
      fail("Quiz outcome does not match submitted responses.");
  });
  const score=g.results.filter(r=>r.passed).length;
  if(g.score!==score||g.max_score!==p.responses.length||g.passed!==(score===p.responses.length))
    fail("Inconsistent recorded quiz score.");
}
function readingPayload(p,eventId,resolution){
  keys(p,["marked","parents","occurred_at"]);bool(p.marked);time(p.occurred_at);
  list(p.parents,resolution?2:0,32);
  p.parents.forEach(r=>{
    keys(r,["event_id","digest"]);pattern(r.event_id,UUID,"Invalid parent identity.");
    pattern(r.digest,HASH,"Invalid parent digest.");
    if(r.event_id.toLowerCase()===eventId.toLowerCase())fail("A reading fact cannot parent itself.");
  });
  unique(p.parents.map(r=>r.event_id.toLowerCase()));
}
export function readingParents(record){
  return ["reading-change","progress-resolution"].includes(record.kind)?record.payload.parents:[];
}

async function validateTyped(input,expectedScope){
  const r=snapshot(input);
  keys(r,["schema_version","canonicalization_version","adapter_version","section_id","scope","event_id","kind","source_type","target","payload"]);
  if(r.schema_version!==1||r.canonicalization_version!==1||r.adapter_version!==1||r.section_id!=="office.excel")
    fail("Unsupported typed learning-event version.");
  const scope=validateScope(r.scope);
  if(scopeKey(scope)!==scopeKey(expectedScope))fail("Learning-record scope mismatch.");
  pattern(r.event_id,UUID,"Invalid event UUID.");
  const p=r.payload;
  if(r.kind==="attempt"){
    switch(r.source_type){
      case "native-formula":
        if(scope.kind==="central")await verifyCentralTarget(r.target);
        else personalTarget(r.target,{formula:true});
        formulaPayload(p,scope.kind==="central");break;
      case "native-reference":
        localScope(scope);validateReferenceAttempt(r.target,p);break;
      case "native-curriculum":
        localScope(scope);validateAdvancedAttempt(r.target,p);break;
      case "native-quiz":
        localScope(scope);personalTarget(r.target);quizPayload(p);
        if(isAdvancedQuiz(r.target,p))validateAdvancedQuiz(r.target,p);break;
      case "legacy-personal-assessment":
        localScope(scope);keys(p,["original","rubric_provenance","worksheet_evidence"]);
        if(p.rubric_provenance!=="legacy-unknown"||p.worksheet_evidence!=="not_recorded")fail("Do not invent historical evidence.");
        assessmentOriginal(p.original,r.target,r.event_id);break;
      case "native-section1-assessment":
        localScope(scope);keys(p,["original","rubric_ref","worksheet_evidence"]);
        exactRef(p.rubric_ref,"worksheet-criteria");assessmentOriginal(p.original,r.target,r.event_id);
        section1Snapshot(p.worksheet_evidence,p.original);break;
      default: fail("Unsupported attempt evidence.");
    }
  }else{
    if(r.source_type!=="native-progress-fact")fail("Unsupported learning fact.");
    if(scope.kind==="central")await verifyCentralTarget(r.target);
    else personalTarget(r.target);
    if(r.kind==="reading-change"||r.kind==="progress-resolution")readingPayload(p,r.event_id,r.kind==="progress-resolution");
    else if(r.kind==="guided-completion"){
      keys(p,["guide_ref","occurred_at","completion"]);ref(p.guide_ref);time(p.occurred_at);
      if(p.completion!=="completed")fail("Explicit guided completion required.");
    }else fail("Unsupported learning fact kind.");
  }
  return freeze(r);
}

export async function sealTypedEvent(input,expectedScope){
  const scope=validateScope(expectedScope);
  const record=await validateTyped(input,scope);
  const sealed={record,digest:await recordDigest(record)};
  canonicalRecordJSON(sealed); // enforce the same bound when sealing and reading
  return freeze(sealed);
}
export async function verifyTypedEvent(input,expectedScope){
  // Snapshot the bounded wrapper as data; never use a stored digest alone.
  const sealed=snapshot(input);keys(sealed,["record","digest"]);pattern(sealed.digest,HASH,"Invalid record digest.");
  const verified=await sealTypedEvent(sealed.record,expectedScope);
  if(verified.digest!==sealed.digest)fail("Learning-record digest mismatch.");
  return verified;
}
export async function verifyLearningEvent(input,expectedScope){
  const sealed=snapshot(input);
  if(sealed?.record?.source_type==="legacy-assigned-calculation")
    return verifyLegacyAssignedAttempt(sealed,expectedScope);
  return verifyTypedEvent(sealed,expectedScope);
}
function base(scope,eventId,kind,sourceType,target,payload){
  return {schema_version:1,canonicalization_version:1,adapter_version:1,section_id:"office.excel",
    scope,event_id:eventId,kind,source_type:sourceType,target,payload};
}
export async function adaptLegacyPersonalAssessment(scopeInput,originalInput){
  const scope=validateScope(scopeInput);localScope(scope);
  const original=snapshot(originalInput);
  if(!plain(original))fail("Unsupported historical assessment.");
  const target={assessment_ref:{id:original.assessment_id,version:original.assessment_version},
    scenario_ref:Object.hasOwn(original,"scenario_id")?{id:original.scenario_id,version:original.scenario_version}:null};
  return sealTypedEvent(base(scope,original.attempt_id,"attempt","legacy-personal-assessment",target,{
    original,rubric_provenance:"legacy-unknown",worksheet_evidence:"not_recorded"}),scope);
}
// Only contemporaneous results from a reviewed exact evaluator belong here.
// The caller captures the UUID and evidence at explicit submission, not autosave.
export async function createFormulaEvent(scopeInput,{eventId,target,activity,runtimeRef,rubricRef,startedAt=null,submittedAt,evidence,calculation="not_recorded",grade}){
  const scope=validateScope(scopeInput);
  const mapped=activity==="free"?"not_recorded":mapRecordedCriteria(rubricRef,activity,grade);
  return sealTypedEvent(base(scope,eventId,"attempt","native-formula",target,{
    activity,runtime_ref:runtimeRef,rubric_ref:rubricRef,started_at:startedAt,submitted_at:submittedAt,
    evidence,recorded_outcome:{grading:"client-self-assessment",calculation,grade:mapped}}),scope);
}
