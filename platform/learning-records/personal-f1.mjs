// R4-2A: exact personal F1 adapters and bounded progress reconstruction.
// No live entry point, hosted client, account adoption or spreadsheet engine
// replacement. The review host supplies the released F1 evaluator.
import { canonicalRecordJSON, validateScope, scopeKey } from "./record-contracts.mjs";
import { createFormulaEvent, sealTypedEvent, verifyTypedEvent, readingParents } from "./typed-events.mjs";

export const F1_PLAN_VERSION=1;
export const F1_LESSONS=Object.freeze(["sum","average","count","min","max"]);
export const F1_CONTEXTS=Object.freeze(["general-office","jp-ph-trade","ph-customer-quote","mechanical-engineering","monthly-expenses"]);
const ref=(id,version=1)=>({id,version});
const same=(a,b)=>canonicalRecordJSON(a)===canonicalRecordJSON(b);
const fail=message=>{throw Error(message);};
const RUNTIME=ref("personal-formulas"),RUBRIC=ref("formula-foundations");
const QUIZZES=Object.freeze({
  sum:["Which formula adds all three numeric cells?",["=SUM(B2:B4)","=COUNT(B2:B4)","=SUM(A2:A4)"],0],
  average:["B2 contains 12, B3 is blank and B4 contains 6. What does AVERAGE(B2:B4) return?",["6","9","18"],1],
  count:["B2 contains 0, B3 is blank and B4 contains 5. What does COUNT(B2:B4) return?",["5","1","2"],2],
  min:["Which formula finds the smallest numeric value in B2:B4?",["=MIN(B2:B4)","=MAX(B2:B4)","=AVERAGE(B2:B4)"],0],
  max:["The three recorded values are -7, -2 and -5. Which is MAX?",["-7","-2","0"],1]
});
function local(input){
  const s=validateScope(input);
  if(s.kind!=="personal"&&s.kind!=="sample")fail("A local personal or review scope is required.");
  return s;
}
export function f1Target(lesson,scenario){
  if(!F1_LESSONS.includes(lesson)||!F1_CONTEXTS.includes(scenario))fail("Unsupported exact F1 target.");
  return {lesson_ref:ref(lesson),scenario_ref:ref(scenario),dataset_ref:ref(scenario)};
}
function targetKey(t){return canonicalRecordJSON(t);}
function questionSet(lesson){return ref("f1-"+lesson+"-concept-quiz");}
// Read the immutable released question identity without invoking an evaluator.
export function f1QuizPin(lesson){
  if(!F1_LESSONS.includes(lesson))fail("Unsupported exact F1 quiz.");
  const [question,choices,answer]=QUIZZES[lesson];
  return {ref:questionSet(lesson),questions:[{id:"concept",question,choices:[...choices],answer}]};
}
function base(scope,eventId,kind,source_type,target,payload){
  return {schema_version:1,canonicalization_version:1,adapter_version:1,section_id:"office.excel",
    scope,event_id:eventId,kind,source_type,target,payload};
}
function question(ex){
  const l=ex.lesson,definition=QUIZZES[l.id];
  if(!definition||l.version!==1||!same([l.question,l.choices,l.answer],definition))
    fail("Released quiz definition changed; review a new question-set version.");
  return {question_set_ref:questionSet(l.id),question_id:"concept",question:l.question,
    choices:[...l.choices],answer:l.answer,explanation:l.explanation};
}
export function createF1Adapter({scope:input,engine,scenarios,newId=()=>crypto.randomUUID(),now=()=>new Date().toISOString()}){
  const scope=local(input);
  if(!engine||!scenarios||typeof engine.exercise!=="function"||typeof engine.grade!=="function"||
      typeof engine.evaluate!=="function")fail("Released F1 evaluator required.");
  const lessons=engine.list(),contexts=scenarios.list();
  if(!same(lessons.map(l=>[l.id,l.version]).sort(),F1_LESSONS.map(id=>[id,1]).sort())||
      !same(contexts.map(l=>[l.id,l.version]).sort(),F1_CONTEXTS.map(id=>[id,1]).sort()))
    fail("Released F1 inventory changed; review a new plan version.");
  function exercise(lesson,scenario,mode){
    const t=f1Target(lesson,scenario);
    if(!["guided","independent"].includes(mode))fail("Unsupported practice mode.");
    const ex=engine.exercise(lesson,scenario,1,mode);
    if(!same(ref(ex.lesson.id,ex.lesson.version),t.lesson_ref)||
        !same(ref(ex.scenario.id,ex.scenario.version),t.scenario_ref)||
        !same(ex.lesson.runtime,RUNTIME)||!same(ex.lesson.rubric,RUBRIC)||ex.mode!==mode)
      fail("F1 evaluator identity mismatch.");
    question(ex);return ex;
  }
  async function formula({lesson,scenario,mode,values,formula}){
    // Freeze inputs synchronously before hashing or storage work.
    const ex=exercise(lesson,scenario,mode),target=f1Target(lesson,scenario);
    const evidence={values:structuredClone(values),formula,tool_state:null};
    if(!Array.isArray(evidence.values)||evidence.values.length!==3||
        evidence.values.some(v=>typeof v!=="string"||v.length>512)||
        typeof formula!=="string"||formula.length>512)fail("Worksheet evidence is too large or invalid.");
    const grade=engine.grade(ex,evidence.formula,evidence.values);
    const r=grade.evaluated;
    const calculation=r?{accepted:r.error===null,result:r.result,error:r.error}:"not_recorded";
    return createFormulaEvent(scope,{eventId:newId(),target,activity:mode,runtimeRef:RUNTIME,rubricRef:RUBRIC,
      submittedAt:now(),evidence,calculation,grade});
  }
  async function quiz({lesson,scenario,selectedChoice}){
    const ex=exercise(lesson,scenario,"guided"),q=question(ex);
    if(!Number.isSafeInteger(selectedChoice)||selectedChoice<0||selectedChoice>=q.choices.length)
      fail("Choose an answer before submitting.");
    const passed=selectedChoice===q.answer;
    return sealTypedEvent(base(scope,newId(),"attempt","native-quiz",f1Target(lesson,scenario),{
      activity:"quiz",question_set_ref:q.question_set_ref,started_at:null,submitted_at:now(),
      responses:[{question_id:q.question_id,choice_count:q.choices.length,selected_choice:selectedChoice}],
      recorded_outcome:{grading:"client-self-assessment",score:passed?1:0,max_score:1,passed,
        results:[{question_id:q.question_id,passed}]}
    }),scope);
  }
  async function reading({lesson,scenario,marked,heads,resolve=false}){
    if(typeof marked!=="boolean"||!Array.isArray(heads)||heads.length>32)
      fail("Reading state requires explicit, bounded parent references.");
    return sealTypedEvent(base(scope,newId(),resolve?"progress-resolution":"reading-change","native-progress-fact",
      f1Target(lesson,scenario),{marked,parents:structuredClone(heads),occurred_at:now()}),scope);
  }
  return Object.freeze({scope,lessons:structuredClone(lessons),contexts:structuredClone(contexts),exercise,formula,quiz,reading,
    question:(lesson,scenario)=>question(exercise(lesson,scenario,"guided"))});
}
function freshTargets(){
  const map=new Map();
  for(const scenario of F1_CONTEXTS)for(const lesson of F1_LESSONS){
    const target=f1Target(lesson,scenario);
    map.set(targetKey(target),{lesson,scenario,independentPassed:false,guided:0,independent:0,quiz:0,
      latestIndependent:null,latestQuiz:null,heads:new Map(),readingBlocked:false});
  }
  return map;
}
function readingKey(eventId,digest){return eventId.toLowerCase()+":"+digest;}
function quizOutcome(r,adapter){
  const p=r.payload,t=r.target,q=adapter.question(t.lesson_ref.id,t.scenario_ref.id);
  if(!same(p.question_set_ref,q.question_set_ref)||p.responses.length!==1||
      p.responses[0].question_id!==q.question_id||p.responses[0].choice_count!==q.choices.length||
      p.responses[0].selected_choice===null||p.recorded_outcome==="not_recorded")return null;
  // Exact released question mapping, not a substitute for an original grade.
  const expected=p.responses[0].selected_choice===q.answer;
  if(p.recorded_outcome.passed!==expected)return null;
  return {score:p.recorded_outcome.score,maxScore:p.recorded_outcome.max_score,passed:p.recorded_outcome.passed};
}
function formulaOutcome(r){
  const p=r.payload,g=p.recorded_outcome.grade;
  if(!same(p.runtime_ref,RUNTIME)||!same(p.rubric_ref,RUBRIC)||g==="not_recorded")return null;
  return {score:g.score,maxScore:g.max_score,passed:g.passed};
}
async function scan(journal,adapter,check){
  const targets=freshTargets(),recent=[];
  let after=0,upper,complete=false,guided=0,independent=0,quiz=0,unsupported=0,collisions=0,other=0,readingOverflow=false;
  do{
    check();const page=await journal.readVerifiedPage({after,...(upper===undefined?{}:{upper})});
    check();upper=page.upper;
    for(let i=0;i<page.rows.length;i++){
      const {sealed,sequence}=page.rows[i],r=sealed?.record;
      if(page.verification[i]!=="supported"){unsupported++;continue;}
      const t=targets.get(targetKey(r.target));
      if(!t){other++;continue;}
      const identity=await journal.readIdentity(r.event_id);check();
      if(!identity)fail("Learning journal identity missing.");
      if(identity.collision){collisions++;if(["reading-change","progress-resolution"].includes(r.kind))t.readingBlocked=true;continue;}
      if(r.source_type==="native-formula"&&r.kind==="attempt"){
        const outcome=formulaOutcome(r);
        if(!outcome){unsupported++;continue;}
        const mode=r.payload.activity;
        if(mode==="guided"){guided++;t.guided++;}
        else if(mode==="independent"){independent++;t.independent++;t.latestIndependent=outcome;t.independentPassed||=outcome.passed;}
        else{other++;continue;}
        recent.push({sequence,lesson:t.lesson,scenario:t.scenario,mode,...outcome});
      }else if(r.source_type==="native-quiz"&&r.kind==="attempt"){
        const outcome=quizOutcome(r,adapter);
        if(!outcome){unsupported++;continue;}
        quiz++;t.quiz++;t.latestQuiz=outcome;
        recent.push({sequence,lesson:t.lesson,scenario:t.scenario,mode:"quiz",...outcome});
      }else if(["reading-change","progress-resolution"].includes(r.kind)){
        if(t.readingBlocked)continue;
        for(const p of readingParents(r))t.heads.delete(readingKey(p.event_id,p.digest));
        t.heads.set(readingKey(r.event_id,sealed.digest),{event_id:r.event_id,digest:sealed.digest,marked:r.payload.marked});
        // Never drop a subset of heads and then manufacture a resolution.
        if(t.heads.size>32){t.readingBlocked=true;t.heads.clear();readingOverflow=true;}
      }else other++;
      if(recent.length>10)recent.shift();
    }
    if(!page.complete&&page.next<=after)fail("Learning journal page did not advance.");
    after=page.next;complete=page.complete;
  }while(!complete);
  // Identity counts are mutable. If any append occurred during the scan,
  // retry rather than mix a newer collision index into an older projection.
  const latest=await journal.readPage({after:upper,limit:1});check();
  if(latest.upper!==upper)return null;
  const summaries=[...targets.values()].map(t=>{
    const heads=[...t.heads.values()],states=new Set(heads.map(h=>h.marked));
    const reading=t.readingBlocked||unsupported?"review-required":states.size>1?"conflict":
      heads.length?(heads[0].marked?"marked":"unmarked"):"not-marked";
    return {...t,heads:heads.map(({event_id,digest})=>({event_id,digest})),reading};
  });
  return {policyVersion:F1_PLAN_VERSION,upper,coverage:"retained-local-f1-records",guided,independent,quiz,
    unsupported,collisionVariants:collisions,other,readingOverflow,targets:summaries,recent:recent.reverse()};
}
export async function readF1Progress(journal,adapter,{check=()=>{}}={}){
  for(let n=0;n<3;n++){
    const result=await scan(journal,adapter,check);
    if(result)return result;
  }
  fail("Learning history changed during review; refresh again.");
}

// A failed or ambiguously acknowledged save retains one frozen event in
// memory. Retry reuses that event and its UUID; editing cannot replace it.
// A saved receipt and a later failed refresh are separate UI states.
export function createF1SaveController({scope:input,journal,check=()=>{}}){
  const scope=local(input);
  let pending=null,busy=false;
  async function submit(make,expectedUpper){
    if(busy||pending)fail("Finish or retry the pending submission first.");
    busy=true;
    try{
      check();
      const event=await verifyTypedEvent(await make(),scope);check();
      pending={event,expectedUpper};
      return await commit();
    }finally{busy=false;}
  }
  async function commit(){
    check();
    const {event,expectedUpper}=pending;
    try{
      const receipt=await journal.retainTypedEvent(event,
        expectedUpper===undefined?undefined:{expectedUpper});
      check();
      if(receipt.digest!==event.digest||receipt.event_id!==event.record.event_id||
          !["new","duplicate","collision"].includes(receipt.outcome))
        fail("Learning save receipt mismatch.");
      pending=null;
      return {status:receipt.outcome==="collision"?"saved-conflict":"saved-local",receipt,event};
    }catch(error){
      return {status:"save-unconfirmed",error:String(error?.message??error),event};
    }
  }
  async function retry(){
    if(busy||!pending)fail("No pending submission to retry.");
    busy=true;
    try{return await commit();}finally{busy=false;}
  }
  function discardAfterExport(digest){
    if(busy||!pending||digest!==pending.event.digest)fail("Pending submission identity changed.");
    pending=null;
  }
  return Object.freeze({submit,retry,get pending(){return pending?.event??null;},get busy(){return busy;},discardAfterExport});
}
