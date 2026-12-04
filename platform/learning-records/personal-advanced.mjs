// Explicit F3-F6 submissions through the existing released engines.
// Local personal/sample records only. No live controller, network or account adoption.
import { canonicalRecordJSON, recordDigest, validateScope } from "./record-contracts.mjs";
import { sealTypedEvent } from "./typed-events.mjs";
import { ADVANCED_CONTEXTS, ADVANCED_PINS } from "./advanced-curriculum-pins.mjs";
import {QUERY_RECOVERY_OPERATIONS,validateQueryDraft,nativeQueryRecipe} from "./query-drafts.mjs";
import { advancedPin, advancedTarget, advancedQuestionSet, validateAdvancedEvidence, validateAdvancedGrade } from "./advanced-evidence.mjs";
const fail=m=>{throw Error(m);};
const same=(a,b)=>canonicalRecordJSON(a)===canonicalRecordJSON(b);
// Preserve the evaluator's original insertion order until grading; seal
// canonical JSON only afterward. Never regrade an existing attempt.
function capture(v){canonicalRecordJSON(v);return JSON.parse(JSON.stringify(v));}
function host(input){const scope=validateScope(input);if(scope.kind==="central")fail("Local personal or sample scope required.");return scope;}
function contexts(s){if(!same(s.list().map(x=>[x.id,x.version]).sort(),ADVANCED_CONTEXTS.map(id=>[id,1]).sort()))fail("Professional context inventory changed.");}
function envelope(scope,event_id,source_type,target,payload){return {schema_version:1,canonicalization_version:1,adapter_version:1,section_id:"office.excel",scope,event_id,kind:"attempt",source_type,target,payload};}
function exerciseFor(f,E,id,c,m){
  const p=advancedPin(id);if(p.family!==f)fail("Wrong advanced lesson family.");
  const x=["decision","conditional","query"].includes(f)?E.exercise(c,1,m):E.exercise(id,c,1,m),t=advancedTarget(id,c,m),l=x.lesson;
  if(!same(x.dataset,t.dataset_ref)||x.scenario?.id!==c||x.scenario?.version!==1||x.mode!==m||!same({id:l.id,version:l.version},p.lesson)||!same(l.runtime,p.runtime)||!same(l.rubric,p.rubric))fail("Advanced exercise identity mismatch.");
  if(p.quiz&&f!=="query"&&!same([{question:l.question,choices:l.choices,answer:l.answer}],p.quiz))fail("Advanced quiz definition changed.");
  return x;
}
async function verifyDataset(p,x,c,m){if(await recordDigest(x)!==p.datasets[c+"|"+m].digest)fail("Released advanced exercise changed; review a new exact version.");}
function gradeEvidence(f,E,x,v){
 switch(f){
 case "table":return E.grade(x,v.state);
 case "decision":return E.grade(x,v.formulas,v.cells);
 case "conditional":return E.grade(x,v.rule,v.cells);
 case "lookup":case "summary":return E.grade(x,v.formula,v.cells);
 case "pivot":return E.grade(x,v.layout,v.snapshot,v.current);
 case "chart":return E.grade(x,v.config,v.snapshot,v.current,v.insight);
 case "import":return E.grade(x,v.preview,v.source,v.settings);
 case "transform":return E.grade(x,v.result,v.source,v.settings,v.config);
 case "combine":return E.grade(x,v.result,v.sources,v.config);
 }
}
async function attempt(scope,id,c,m,x,evidence,g,eventId,submittedAt){
  const p=advancedPin(id);validateAdvancedEvidence(p.family,evidence);validateAdvancedGrade(p,m,g);await verifyDataset(p,x,c,m);
  return sealTypedEvent(envelope(scope,eventId,"native-curriculum",advancedTarget(id,c,m),{activity:m,runtime_ref:p.runtime,rubric_ref:p.rubric,started_at:null,submitted_at:submittedAt,evidence,recorded_outcome:{grading:"client-self-assessment",grade:g}}),scope);
}
async function quizEvent(scope,id,c,m,x,selectedChoices,displayedQuestions,eventId,submittedAt){
  const p=advancedPin(id),questions=p.quiz;
  if(!questions||!same(displayedQuestions,questions.map(({question,choices})=>({question,choices}))))fail("Displayed advanced quiz definition changed.");
  const selected=capture(selectedChoices);
  if(!Array.isArray(selected)||selected.length!==questions.length||selected.some((choice,i)=>!(choice===null&&p.family==="query")&&(!Number.isSafeInteger(choice)||choice<0||choice>=questions[i].choices.length)))fail("Choose supported quiz answers before submitting.");
  const results=questions.map((q,i)=>({question_id:"q"+(i+1),passed:selected[i]===q.answer})),score=results.filter(r=>r.passed).length;
  await verifyDataset(p,x,c,m);
  return sealTypedEvent(envelope(scope,eventId,"native-quiz",advancedTarget(id,c,m),{activity:"quiz",question_set_ref:advancedQuestionSet(id),started_at:null,submitted_at:submittedAt,responses:questions.map((q,i)=>({question_id:"q"+(i+1),choice_count:q.choices.length,selected_choice:selected[i]})),recorded_outcome:{grading:"client-self-assessment",score,max_score:questions.length,passed:score===questions.length,results}}),scope);
}
export function createAdvancedAdapter({scope:input,family,engine:E,scenarios,newId=()=>crypto.randomUUID(),now=()=>new Date().toISOString()}){
  const scope=host(input);contexts(scenarios);
  const expected=Object.values(ADVANCED_PINS).filter(p=>p.family===family);
  if(!expected.length||["query","output"].includes(family)||typeof E?.grade!=="function"||typeof E?.exercise!=="function"||!same(E.list().map(l=>({id:l.id,version:l.version})).sort((a,b)=>a.id.localeCompare(b.id)),expected.map(p=>p.lesson).sort((a,b)=>a.id.localeCompare(b.id))))fail("Advanced engine inventory mismatch.");
  function exercise(id,c,m){return exerciseFor(family,E,id,c,m);}
  async function assessment({lesson,scenario,mode,evidence}){
    const x=exercise(lesson,scenario,mode),v=capture(evidence),eventId=newId(),submittedAt=now();
    validateAdvancedEvidence(family,v);const pinned=capture(x),g=capture(gradeEvidence(family,E,x,v));
    return attempt(scope,lesson,scenario,mode,pinned,v,g,eventId,submittedAt);
  }
  async function quiz({lesson,scenario,mode,selectedChoices,displayedQuestions}){
    const x=capture(exercise(lesson,scenario,mode));return quizEvent(scope,lesson,scenario,mode,x,selectedChoices,displayedQuestions,newId(),now());
  }
  return Object.freeze({scope,exercise,assessment,quiz});
}
// F6D's private closure records successful/failed refreshes. Observe
// those real operations rather than accepting caller-supplied past flags.
export function createQueryStudyAdapter({scope:input,query:Q,output:O,scenarios,scenario,mode,newId=()=>crypto.randomUUID(),now=()=>new Date().toISOString(),recovery=null}){
  const scope=host(input);contexts(scenarios);
  const id="repeatable-query-refresh",outId="export-query-output",x=exerciseFor("query",Q,id,scenario,mode),s=Q.createSession(scenario,1,mode),out=advancedPin(outId);
  if(!same(s.exercise,x)||!same({id:O.lesson.id,version:O.lesson.version},out.lesson)||!same(O.lesson.runtime,out.runtime)||!same(O.lesson.rubric,out.rubric))fail("Query session or output version mismatch.");
  const baseline=capture(x),observed=new Map();let exported=null,operations=[],recoveryUnavailable=false;
  function remember(operation,reset=false){
    if(reset){operations=[];recoveryUnavailable=false;}
    if(recoveryUnavailable)return;
    try{
      if(operations.length>=QUERY_RECOVERY_OPERATIONS)throw Error("Query recovery operation limit exceeded.");
      operations=capture([...operations,operation]);
    }catch{
      // Practice remains usable after the bounded recovery transcript fills.
      // Refuse saving the draft rather than trimming or inventing its history.
      operations=[];recoveryUnavailable=true;
    }
  }
  function state(text,draft){const st=s.state(text,draft);if(!O.readiness(st).ready||st.last!==exported)exported=null;return st;}
  function save(draft,text){const r=s.save(draft,text);exported=null;if(r.ok)observed.clear();remember({kind:"save",draft,text},r.ok);return r;}
  function refresh(text){
    const before=s.state(text,x.expected),r=s.refresh(text),after=s.state(text,x.expected);exported=null;
    if(!r.ok&&before.saved&&same(before.saved,x.expected)&&before.last?.input.source===x.updated&&after.last===before.last){
      const kind=text===x.missing?"missing":text===x.invalid?"invalid":null;if(kind)observed.set(kind,{kind,source:text,error:r.error});
    }
    remember({kind:"refresh",text});return r;
  }
  function requestExport({text,draft,offer}){
    exported=null;if(typeof offer!=="function")fail("An explicit workbook export request is required.");
    const st=s.state(text,draft),file=O.createWorkbook(st,text,draft,scenario,1,mode);
    // A synchronously offered file is a request, not proof of a download
    // or of native Excel compatibility. Errors leave export credit absent.
    const result=offer(file);if(result&&typeof result.then==="function")fail("Export offer must be synchronous.");
    exported=st.last;return file;
  }
  async function assessment({text,draft,comparison}){
    const st=state(text,draft),v=capture({text,draft,state:st,comparison,observedFailures:[...observed.values()]}),g=capture(s.grade(text,draft,comparison));
    return attempt(scope,id,scenario,mode,baseline,v,g,newId(),now());
  }
  async function outputAssessment({text,draft,answer}){
    const st=state(text,draft),v=capture({text,draft,state:st,answer,exportRequested:exported!==null&&exported===st.last}),g=capture(O.grade(st,text,draft,scenario,1,mode,exported,answer));
    return attempt(scope,outId,scenario,mode,baseline,v,g,newId(),now());
  }
  async function quiz({selectedChoices,displayedQuestions}){return quizEvent(scope,id,scenario,mode,baseline,selectedChoices,displayedQuestions,newId(),now());}
  function checkpoint({text,draft}){
    if(recoveryUnavailable)fail("Query recovery history exceeds its limit. Create a new query before saving this worksheet; current practice remains available.");
    return capture({state:{snapshot:state(text,draft),operations},observedFailures:[...observed.values()]});
  }
  if(recovery!==null){
    const v=capture(recovery);validateQueryDraft(v);
    for(const op of v.state.operations){
      if(op.kind==="save")save(nativeQueryRecipe(Q,op.draft),op.text);
      else refresh(op.text);
    }
    const actual=checkpoint({text:v.text,draft:nativeQueryRecipe(Q,v.draft)});
    if(!same(actual.state,v.state)||!same(actual.observedFailures,v.observedFailures))
      fail("Saved query session cannot be reproduced. Current worksheet retained.");
    // Replaying worksheet operations never offers a file or grants download credit.
    exported=null;
  }
  // The candidate worksheet uses this same session for its displayed grade and its sealed evidence.
  return Object.freeze({scope,exercise:()=>capture(baseline),save,refresh,state,grade:s.grade,checkpoint,requestExport,assessment,outputAssessment,quiz});
}
