// R4-2B: native Section 1 and F2 adapter entry points for the existing
// study controllers. No live writer, identity adoption or preview page.
import { canonicalRecordJSON, validateScope } from "./record-contracts.mjs";
import { sealTypedEvent } from "./typed-events.mjs";
import { F2_CONTEXTS, F2_LESSONS, referenceDefinition, validateReferenceInputs, mapReferenceGrade } from "./reference-evidence.mjs";
const same=(a,b)=>canonicalRecordJSON(a)===canonicalRecordJSON(b);
const clone=v=>JSON.parse(canonicalRecordJSON(v));
const ref=id=>({id,version:1});
const fail=m=>{throw Error(m);};
function local(input){
  const scope=validateScope(input);
  if(scope.kind==="central")fail("Local personal or sample scope required.");
  return scope;
}
function base(scope,event_id,source_type,target,payload,kind="attempt"){
  return {schema_version:1,canonicalization_version:1,adapter_version:1,section_id:"office.excel",
    scope,event_id,kind,source_type,target,payload};
}
function inventory(items,ids){
  if(!same(items.map(x=>[x.id,x.version]).sort(),ids.map(x=>[x,1]).sort()))fail("Released lesson/context inventory changed.");
}
function quizPayload(questionSet,selected,answers,submittedAt){
  if(!Array.isArray(selected)||selected.length!==answers.length||
      selected.some(x=>!Number.isSafeInteger(x)||x<0||x>=3))fail("Choose every answer before submitting.");
  const results=answers.map((answer,i)=>({question_id:"q"+(i+1),passed:selected[i]===answer}));
  const score=results.filter(x=>x.passed).length;
  return {activity:"quiz",question_set_ref:questionSet,started_at:null,submitted_at:submittedAt,
    responses:selected.map((selected_choice,i)=>({question_id:"q"+(i+1),choice_count:3,selected_choice})),
    recorded_outcome:{grading:"client-self-assessment",score,max_score:answers.length,passed:score===answers.length,results}};
}
export function createF2Adapter({scope:input,engine,scenarios,newId=()=>crypto.randomUUID(),now=()=>new Date().toISOString()}){
  const scope=local(input);
  if(typeof engine?.exercise!=="function"||typeof engine.grade!=="function")fail("Released F2 evaluator required.");
  inventory(engine.list(),F2_LESSONS);inventory(scenarios.list(),F2_CONTEXTS);
  function exercise(lesson,scenario,mode){
    const ex=engine.exercise(lesson,scenario,1,mode);
    referenceDefinition(ex,lesson,scenario,mode);
    return ex;
  }
  async function assessment({lesson,scenario,mode,values,formulas}){
    const ex=exercise(lesson,scenario,mode),definition=referenceDefinition(ex,lesson,scenario,mode);
    // Freeze exact entered text and exercise identity before any async step.
    const evidence=clone({values,formulas});
    validateReferenceInputs(lesson,evidence.values,evidence.formulas);
    const eventId=newId(),submittedAt=now();
    const cells={...ex.cells,...evidence.values,...evidence.formulas};
    const grade=engine.grade(ex,evidence.formulas,cells);
    return sealTypedEvent(base(scope,eventId,"native-reference",definition.target,{
      activity:mode,runtime_ref:definition.runtime_ref,rubric_ref:definition.rubric_ref,
      started_at:null,submitted_at:submittedAt,evidence,
      recorded_outcome:{grading:"client-self-assessment",calculations:clone(grade.evaluated),
        grade:mapReferenceGrade(lesson,mode,grade)}
    }),scope);
  }
  async function quiz({lesson,scenario,mode,selectedChoice}){
    const ex=exercise(lesson,scenario,mode),d=referenceDefinition(ex,lesson,scenario,mode);
    return sealTypedEvent(base(scope,newId(),"native-quiz",d.target,
      quizPayload(d.question_set_ref,[selectedChoice],[ex.lesson.answer],now())),scope);
  }
  return Object.freeze({scope,exercise,assessment,quiz});
}

// Section 1 scenarios are pinned to the released v1 practice datasets.
// The original assessment UUID, times, recorded criterion results and
// full supported worksheet snapshot are retained, not a retrospective grade.
const SECTION1_IDS=Object.freeze(["stock-revision","stock-heading","stock-copy"]);
const datasets={
  "general-office":{heading:"Item",values:[12,8,5],revised:10},
  "jp-ph-trade":{heading:"Product",values:[6,4,9],revised:7},
  "ph-customer-quote":{heading:"Product",values:[1800,3200,950],revised:3500},
  "mechanical-engineering":{heading:"Component",values:[24,4,14],revised:8},
  "monthly-expenses":{heading:"Expense",values:[50000,8000,12000],revised:10000}
};
export function createSection1Adapter({scope:input,assessmentEngine,scenarios,assessmentLessons,
    newId=()=>crypto.randomUUID(),now=()=>new Date().toISOString()}){
  const scope=local(input);
  inventory(scenarios.list(),F2_CONTEXTS);inventory(assessmentLessons,SECTION1_IDS);
  if(typeof assessmentEngine?.makeRecord!=="function")fail("Released Section 1 assessment evaluator required.");
  function scenarioFor(id){
    const s=scenarios.list().find(x=>x.id===id),d=Object.hasOwn(datasets,id)?datasets[id]:null;
    if(!s||!d||s.version!==1||!same({heading:s.heading,values:s.values,revised:s.revised},d))fail("Section 1 dataset version mismatch.");
    return s;
  }
  function lessonFor(id,scenario){
    const s=scenarioFor(scenario),lesson=scenarios.assessments(s,assessmentLessons).find(l=>l.id===id);
    if(!lesson||!SECTION1_IDS.includes(id)||lesson.version!==1||lesson.scenario_id!==s.id||
      lesson.scenario_version!==1||lesson.scenario_title!==s.title)fail("Section 1 assessment version mismatch.");
    const [a,b,c]=s.values;
    const leaf=(cell,property,expected)=>({cell,property,expected});
    const formula={property:"formula",expected:"=SUM(B2:B4)"};
    const unchanged={all:[leaf("B2","value",String(a)),leaf("B4","value",String(c))]};
    const expected=id==="stock-heading"?[
      ["bold","font-bold",leaf("A1","bold",true)],["fill","fill-color",leaf("A1","fill",true)],
      ["border","cell-borders",leaf("A1","border",true)],["text","data-accuracy",leaf("A1","value",s.heading)]
    ]:[
      [id==="stock-revision"?"quantity":"destination","cell-editing",leaf("B3","value",String(id==="stock-revision"?s.revised:a))],
      [id==="stock-revision"?"unchanged":"source","data-accuracy",unchanged],
      ["formula","sum-formula",formula],
      ["total","calculation",leaf("B5","value",String(id==="stock-revision"?a+s.revised+c:a*2+c))]
    ];
    const actual=lesson.criteria.map(({id,skill,label,...rule})=>[id,skill,rule]);
    if(!same(actual,expected))fail("Section 1 criterion definition changed; review a new rubric version.");
    return lesson;
  }
  async function assessment({lesson,scenario,state,attemptId,startedAt,submittedAt}){
    const l=lessonFor(lesson,scenario);
    // The existing snapshot() returns a null-prototype cell map. Rebuild
    // it explicitly as data, preserving every supported field and text.
    if(!state||!state.cells||typeof state.formula!=="string")fail("Section 1 worksheet snapshot required.");
    const cells=Object.entries(state.cells).map(([cell,v])=>{
      if(!v||Object.keys(v).sort().join(",")!=="bold,border,fill,value")fail("Invalid Section 1 cell snapshot.");
      return {cell,value:v.value,bold:v.bold,fill:v.fill,border:v.border};
    });
    const worksheet=clone({cells,formula:state.formula});
    const original=assessmentEngine.makeRecord(l,{cells:Object.fromEntries(worksheet.cells.map(({cell,...v})=>[cell,v])),
      formula:worksheet.formula},{attemptId,startedAt,submittedAt});
    const target={assessment_ref:ref(lesson),scenario_ref:ref(scenario)};
    return sealTypedEvent(base(scope,attemptId,"native-section1-assessment",target,{
      original,rubric_ref:ref("worksheet-criteria"),worksheet_evidence:worksheet
    }),scope);
  }
  function question(scenario){
    const s=scenarioFor(scenario),[a,b,c]=s.values,t=a+b+c;
    const answer=F2_CONTEXTS.indexOf(s.id)%3,values=[t,t-c,t+c];
    const q=scenarios.quiz(s);
    const expected={question:"Q2. What is the sum of "+a+", "+b+" and "+c+"?",
      choices:values.map((_,i)=>values[(i-answer+3)%3]),answer:["a","b","c"][answer]};
    if(!same({question:q.question,choices:q.choices,answer:q.answer},expected))fail("Section 1 quiz definition changed.");
    return [
      {question:"Q1. Which range includes B2, B3 and B4?",choices:["A2:A4","B2:B4","B2:D2"],answer:1},
      {question:q.question,choices:q.choices.map(String),answer}
    ];
  }
  async function quiz({scenario,selectedChoices,displayedQuestions}){
    const questions=question(scenario);
    // The first question currently lives in HTML. Require the real
    // controller's displayed prompt and choices to match the pin.
    if(!same(displayedQuestions,questions.map(({question,choices})=>({question,choices}))))fail("Section 1 displayed quiz version mismatch.");
    return sealTypedEvent(base(scope,newId(),"native-quiz",
      {lesson_ref:ref("section1-basics"),scenario_ref:ref(scenario),dataset_ref:ref(scenario)},
      quizPayload(ref("section1-basics-quiz"),selectedChoices,questions.map(q=>q.answer),now())),scope);
  }
  return Object.freeze({scope,lessonFor,assessment,question,quiz});
}
