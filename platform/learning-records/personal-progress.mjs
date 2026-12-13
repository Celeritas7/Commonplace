// R4-2D: bounded, rebuildable personal progress across the released curriculum.
// Only exact supported typed events confer credit. No account adoption or
// retrospective grading; source archives and unowned checklists are not attempts.
import {canonicalRecordJSON,validateScope,scopeKey} from "./record-contracts.mjs";
import {F1_LESSONS,F1_CONTEXTS,f1Target,f1QuizPin} from "./personal-f1.mjs";
import {F2_LESSONS,referenceTarget,referenceQuizPin} from "./reference-evidence.mjs";
import {ADVANCED_PINS} from "./advanced-curriculum-pins.mjs";
import {advancedTarget,advancedQuestionSet} from "./advanced-evidence.mjs";

export const PERSONAL_PLAN_VERSION=1;
const same=(a,b)=>canonicalRecordJSON(a)===canonicalRecordJSON(b);
const fail=m=>{throw Error(m);};
const ref=(id,version=1)=>({id,version});
const modes=["guided","independent"];
export const SECTION1_ASSESSMENTS=Object.freeze(["stock-revision","stock-heading","stock-copy"]);
export const SECTION1_GUIDES=Object.freeze(["sum-basics","format-header"]);
export const SECTION1_READING=Object.freeze(["section1-cells","section1-sum"]);
const pages=Object.freeze({
  section1:"Section_1_Study.html",f1:"Section_2_Study.html",f2:"Section_3_Study.html",table:"Section_4_Study.html",
  decision:"Section_5_Study.html",conditional:"Section_5_Conditional_Formatting.html",lookup:"Section_5_Lookups.html",
  summary:"Section_6_Study.html",pivot:"Section_6_PivotTables.html",chart:"Section_6_Charts.html",
  import:"Section_7_Study.html",transform:"Section_7_Transform.html",combine:"Section_7_Combine.html",
  query:"Section_7_Refresh.html",output:"Section_7_Refresh.html"
});
const ctx=id=>{if(!F1_CONTEXTS.includes(id))fail("Unsupported professional context.");return ref(id);};
const lessonTarget=(id,scenario)=>({lesson_ref:ref(id),scenario_ref:scenario===null?null:ctx(scenario),dataset_ref:scenario===null?null:ctx(scenario)});
export function section1GuideTarget(id,scenario){
  if(!SECTION1_GUIDES.includes(id))fail("Unsupported Section 1 guide.");
  return lessonTarget("section1-guide-"+id,scenario);
}
export function section1ReadingTarget(id){
  if(!SECTION1_READING.includes(id))fail("Unsupported Section 1 reading topic.");
  return lessonTarget(id,null);
}
export function section1AssessmentTarget(id,scenario){
  if(!SECTION1_ASSESSMENTS.includes(id))fail("Unsupported Section 1 assessment.");
  return {assessment_ref:ref(id),scenario_ref:ctx(scenario)};
}
export function section1QuizTarget(scenario){return lessonTarget("section1-basics",scenario);}
function section1QuizPin(scenario){
  ctx(scenario);
  // Q1 is the fixed range question. Q2 is the pinned v1 scenario answer
  // order in excel-scenarios.js and the Section 1 native quiz adapter.
  return {ref:ref("section1-basics-quiz"),questions:[{id:"q1",choices:[0,1,2],answer:1},{id:"q2",choices:[0,1,2],answer:F1_CONTEXTS.indexOf(scenario)%3}]};
}
function familyFor(lesson){
  if(lesson==="section1-basics")return "section1";
  if(F1_LESSONS.includes(lesson))return "f1";
  if(F2_LESSONS.includes(lesson))return "f2";
  if(Object.hasOwn(ADVANCED_PINS,lesson))return ADVANCED_PINS[lesson].family;
  fail("Unsupported exact study lesson.");
}
export function personalStudySelection(lesson,scenario,mode,view){
  ctx(scenario);if(!modes.includes(mode))fail("Unsupported study mode.");
  const family=familyFor(lesson);
  const fileView=["import","transform","combine","query","output"].includes(family)?"files":"workbooks";
  if(!["study","practice","quiz",fileView].includes(view))fail("Unsupported study view.");
  const target=family==="section1"?section1QuizTarget(scenario):family==="f1"?f1Target(lesson,scenario):
    family==="f2"?referenceTarget(lesson,scenario,mode):advancedTarget(lesson,scenario,mode);
  return {lesson,scenario,mode,view,page:pages[family],family,target};
}
function newSummary({family,lesson,scenario,kind,version=1}){
  return {family,lesson,scenario,kind,version,guided:0,independent:0,quiz:0,guidedCompleted:0,
    independentPassed:false,guidedPassed:false,latestIndependent:null,bestIndependent:null,
    latestGuided:null,bestGuided:null,latestQuiz:null,bestQuiz:null,
    readingHeads:new Map(),readingBlocked:false,readingEligible:kind==="reading"||kind==="practice"};
}
function buildPlan(){
  const summaries=[],targets=new Map();
  function add(info,exact){
    const summary=newSummary(info);summaries.push(summary);
    for(const entry of exact){
      const key=canonicalRecordJSON(entry.target);
      const old=targets.get(key);
      if(old&&old.summary!==summary)fail("Ambiguous personal curriculum target.");
      if(old){old.modes.add(entry.mode);old.reading||=!!entry.reading;}
      else targets.set(key,{summary,modes:new Set([entry.mode]),reading:!!entry.reading,source:entry.source,quizPin:entry.quizPin??null,guide:entry.guide??null});
    }
  }
  for(const id of SECTION1_READING)add({family:"section1",lesson:id,scenario:null,kind:"reading"},[{target:section1ReadingTarget(id),reading:true}]);
  for(const scenario of F1_CONTEXTS){
    for(const id of SECTION1_GUIDES)add({family:"section1",lesson:id,scenario,kind:"guide"},[{target:section1GuideTarget(id,scenario),guide:ref(id)}]);
    for(const id of SECTION1_ASSESSMENTS)add({family:"section1",lesson:id,scenario,kind:"assessment"},[{target:section1AssessmentTarget(id,scenario),mode:"independent",source:"native-section1-assessment"}]);
    add({family:"section1",lesson:"section1-basics",scenario,kind:"quiz"},[{target:section1QuizTarget(scenario),quizPin:section1QuizPin(scenario)}]);
    for(const lesson of F1_LESSONS)add({family:"f1",lesson,scenario,kind:"practice"},modes.map(mode=>({target:f1Target(lesson,scenario),mode,source:"native-formula",reading:mode==="guided",quizPin:f1QuizPin(lesson)})));
    for(const lesson of F2_LESSONS)add({family:"f2",lesson,scenario,kind:"practice"},modes.map(mode=>({target:referenceTarget(lesson,scenario,mode),mode,source:"native-reference",reading:mode==="guided",quizPin:referenceQuizPin(lesson)})));
    for(const pin of Object.values(ADVANCED_PINS)){
      const lesson=pin.lesson.id,quizPin=pin.quiz?{ref:advancedQuestionSet(lesson),questions:pin.quiz.map((q,i)=>({...q,id:"q"+(i+1)}))}:null;
      add({family:pin.family,lesson,scenario,kind:"practice",version:pin.lesson.version},modes.map(mode=>({target:advancedTarget(lesson,scenario,mode),mode,source:"native-curriculum",reading:mode==="guided",quizPin})));
    }
  }
  return {summaries,targets};
}
function score(g,maxKey){
  if(!g||g==="not_recorded"||!Number.isSafeInteger(g.score)||!Number.isSafeInteger(g[maxKey])||g[maxKey]<1||g.score<0||g.score>g[maxKey]||g.passed!==(g.score===g[maxKey]))return null;
  return {score:g.score,maxScore:g[maxKey],passed:g.passed};
}
function outcome(r,entry){
  const p=r.payload;
  if(r.source_type==="native-quiz"){
    const q=entry.quizPin;
    if(!q||!same(p.question_set_ref,q.ref)||p.responses.length!==q.questions.length||p.recorded_outcome==="not_recorded")return null;
    for(let i=0;i<q.questions.length;i++){
      const expected=q.questions[i],response=p.responses[i],result=p.recorded_outcome.results[i];
      if(response.question_id!==expected.id||response.choice_count!==expected.choices.length||
        response.selected_choice===null&&entry.summary.family!=="query"||result.question_id!==expected.id||
        result.passed!==(response.selected_choice===expected.answer))return null;
    }
    return {mode:"quiz",grade:score(p.recorded_outcome,"max_score")};
  }
  if(r.source_type!==entry.source)return null;
  const mode=r.source_type==="native-section1-assessment"?"independent":p.activity;
  if(!entry.modes.has(mode))return null;
  const g=r.source_type==="native-section1-assessment"?p.original:p.recorded_outcome.grade;
  return {mode,grade:score(g,r.source_type==="native-curriculum"?"maxScore":"max_score")};
}
function readingKey(event_id,digest){return event_id.toLowerCase()+":"+digest;}
function updateReading(t,r,digest){
  if(t.readingBlocked)return;
  for(const p of r.payload.parents)t.readingHeads.delete(readingKey(p.event_id,p.digest));
  t.readingHeads.set(readingKey(r.event_id,digest),{event_id:r.event_id,digest,marked:r.payload.marked});
  if(t.readingHeads.size>32){t.readingBlocked=true;t.readingHeads.clear();}
}
function updateGrade(t,mode,grade){
  const name=mode[0].toUpperCase()+mode.slice(1),latest="latest"+name,best="best"+name;
  t[mode]++;t[latest]=grade;
  const old=t[best];
  if(!old||grade.score*old.maxScore>old.score*grade.maxScore)t[best]=grade;
  if(mode!=="quiz")t[mode+"Passed"]||=grade.passed;
}
async function scan(journal,scope,check){
  const {summaries,targets}=buildPlan(),recent=[],counts={guided:0,independent:0,quiz:0,guidedCompleted:0,readingChanges:0,historical:0,unsupported:0,collisionVariants:0,other:0};
  let upper,after=0;
  do{
    check();const page=await journal.readVerifiedPage({after,...(upper===undefined?{}:{upper})});check();
    if(upper!==undefined&&page.upper!==upper||page.verification.length!==page.rows.length)fail("Inconsistent learning journal page.");
    upper=page.upper;
    let sequence=after;
    for(let i=0;i<page.rows.length;i++){
      const row=page.rows[i],r=row.sealed?.record;
      if(row.sequence!==++sequence||row.sequence>upper)fail("Learning journal sequence is incomplete.");
      if(page.verification[i]!=="supported"){counts.unsupported++;continue;}
      if(scopeKey(r.scope)!==scopeKey(scope))fail("Learning projection scope mismatch.");
      const entry=targets.get(canonicalRecordJSON(r.target));
      const identity=await journal.readIdentity(r.event_id);check();
      if(!identity||identity.variantCount<1)fail("Learning journal identity missing.");
      if(identity.collision){counts.collisionVariants++;if(entry?.reading&&["reading-change","progress-resolution"].includes(r.kind))entry.summary.readingBlocked=true;continue;}
      if(r.source_type==="legacy-personal-assessment"){counts.historical++;continue;}
      if(!entry){counts.other++;continue;}
      const t=entry.summary;
      if(r.kind==="attempt"){
        const v=outcome(r,entry);
        if(!v?.grade){counts.unsupported++;continue;}
        const grade={...v.grade,eventId:r.event_id,digest:row.sealed.digest,sequence:row.sequence};
        updateGrade(t,v.mode,grade);counts[v.mode]++;
        recent.push({lesson:t.lesson,scenario:t.scenario,family:t.family,mode:v.mode,...grade,target:r.target});
        if(recent.length>30)recent.shift();
      }else if(["reading-change","progress-resolution"].includes(r.kind)&&entry.reading){
        updateReading(t,r,row.sealed.digest);counts.readingChanges++;
      }else if(r.kind==="guided-completion"&&entry.guide&&same(r.payload.guide_ref,entry.guide)){
        t.guidedCompleted++;counts.guidedCompleted++;
      }else counts.other++;
    }
    if(page.next!==sequence||page.complete&&sequence!==upper||!page.complete&&page.next<=after)fail("Learning journal page did not advance completely.");
    after=page.next;
    if(page.complete)break;
  }while(true);
  // Collision indexes can change during a paged scan; retry on any append.
  const latest=await journal.readPage({after:upper,limit:1});check();
  if(latest.upper!==upper)return null;
  return {policyVersion:PERSONAL_PLAN_VERSION,coverage:"retained-local-personal-records",upper,counts,recent:recent.reverse(),
    targets:summaries.map(({readingHeads,readingBlocked,readingEligible,...t})=>{
      const heads=[...readingHeads.values()],states=new Set(heads.map(h=>h.marked));
      return {...t,reading:!readingEligible?"not-applicable":readingBlocked||counts.unsupported?"review-required":states.size>1?"conflict":heads.length?heads[0].marked?"marked":"unmarked":"not-marked",
        heads:heads.map(({event_id,digest})=>({event_id,digest}))};
    })};
}
export async function readPersonalProgress(journal,scopeInput,{check=()=>{}}={}){
  const scope=validateScope(scopeInput);if(scope.kind==="central")fail("Local personal progress only.");
  for(let i=0;i<3;i++){const result=await scan(journal,scope,check);if(result)return result;}
  fail("Learning history changed during review; refresh again.");
}
