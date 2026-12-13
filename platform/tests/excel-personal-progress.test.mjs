import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {readPersonalProgress,personalStudySelection} from "../learning-records/personal-progress.mjs";
import {createPersonalFactAdapter,createSection1GuideSession} from "../learning-records/personal-progress-facts.mjs";
import {createStudyCheckpoint,prepareStudyCheckpoint,verifyStudyCheckpointRow,compareCheckpointCandidate,checkpointToken,studyCheckpointSlot} from "../learning-records/personal-checkpoints.mjs";
import {createF1Adapter} from "../learning-records/personal-f1.mjs";
import {createF2Adapter,createSection1Adapter} from "../learning-records/personal-study-adapters.mjs";
import {createAdvancedAdapter} from "../learning-records/personal-advanced.mjs";
import {sealTypedEvent,adaptLegacyPersonalAssessment,verifyTypedEvent} from "../learning-records/typed-events.mjs";
import {releasedAdvanced,goodEvidence} from "./fixtures/excel-advanced-evidence.mjs";
import {personal,otherPersonal,eventId,time,quizRecord,legacy,parent} from "./fixtures/excel-learning-typed.mjs";
let serial=30000;
const newId=()=>eventId(serial++),now=()=>time,scenario="general-office",mode="independent";
function released(){
  const w=releasedAdvanced();
  for(const n of ["excel-formula-foundations","excel-reference-foundations","excel-assessment-lessons","excel-assessment","excel-guided-lessons","excel-guided"])
    new Function("window","TextEncoder",readFileSync(new URL("../../Office_work/Excel_study/"+n+".js",import.meta.url),"utf8"))(w,TextEncoder);
  return w;
}
function fakeJournal(events,afterScan){
  const records=events.map((sealed,i)=>({sealed,sequence:i+1}));
  return {async readVerifiedPage({after=0,upper=records.length}={}){
      const rows=records.slice(after,Math.min(upper,after+4));return {rows,upper,next:after+rows.length,complete:after+rows.length===upper,verification:rows.map(()=>"supported")};
    },async readIdentity(id){const count=records.filter(r=>r.sealed.record.event_id===id).length;return count?{eventId:id,variantCount:count,collision:count>1}:null;},
    async readPage(){if(afterScan){const item=afterScan();if(item)records.push({sealed:item,sequence:records.length+1});}return {upper:records.length};}};
}
test("R4-2D one projection separates exact curriculum practice, quiz, reading, guide, historical and collided evidence",async()=>{
  const w=released(),host={scope:personal,scenarios:w.CommonplaceExcelScenarios,newId,now};
  const a=createF1Adapter({...host,engine:w.CommonplaceExcelFormulaFoundations}),b=createF2Adapter({...host,engine:w.CommonplaceExcelReferenceFoundations}),
    c=createAdvancedAdapter({...host,family:"lookup",engine:w.CommonplaceExcelLookupFoundations}),f=createPersonalFactAdapter(host);
  const x=a.exercise("sum",scenario,mode),input={lesson:"sum",scenario,mode,values:x.values};
  const pass=await a.formula({...input,formula:"=SUM(B2:B4)"}),failed=await a.formula({...input,formula:"=COUNT(B2:B4)"});
  const q=await a.quiz({...input,selectedChoice:0}),r1=await f.reading({lesson:"sum",scenario,marked:true,heads:[]}),
    r2=await f.reading({lesson:"sum",scenario,marked:false,heads:[parent(r1)]});
  const refExercise=b.exercise("relative-line-totals",scenario,mode),ws=refExercise.lesson.worksheet;
  const refAttempt=await b.assessment({lesson:refExercise.lesson.id,scenario,mode,values:refExercise.values,
    formulas:Object.fromEntries([ws.sourceCell,...ws.targetCells].map(cell=>[cell,w.CommonplaceExcelReferenceFoundations.copy(ws.formula,ws.sourceCell,cell)]))});
  const advExercise=c.exercise("xlookup-exact",scenario,mode);
  const adv=await c.assessment({lesson:"xlookup-exact",scenario,mode,evidence:goodEvidence("lookup",w.CommonplaceExcelLookupFoundations,advExercise)});
  const s1=createSection1Adapter({...host,assessmentEngine:w.CommonplaceExcelAssessment,assessmentLessons:w.CommonplaceExcelAssessments});
  const questions=s1.question(scenario),s1quiz=await s1.quiz({scenario,selectedChoices:questions.map(v=>v.answer),displayedQuestions:questions.map(({question,choices})=>({question,choices}))});
  const guide=createSection1GuideSession({...host,guide:"sum-basics",scenario,guidedEngine:w.CommonplaceExcelGuided,guidedLessons:w.CommonplaceExcelGuidedLessons});
  assert.throws(()=>guide.completion(),/not complete/);assert.equal(guide.accept({type:"select",cell:"A1"}),false);
  while(!guide.done)assert.equal(guide.accept(guide.step.expect),true);
  const completion=await guide.completion();assert.deepEqual(await guide.completion(),completion);assert.deepEqual(await verifyTypedEvent(completion,personal),completion);
  const sectionReading=await f.reading({lesson:"section1-cells",scenario:null,marked:true,heads:[]});
  const historical=await adaptLegacyPersonalAssessment(personal,legacy(serial++));
  const sameId=newId(),collider=createF1Adapter({...host,engine:w.CommonplaceExcelFormulaFoundations,newId:()=>sameId});
  const q1=await collider.quiz({...input,selectedChoice:0}),q2=await collider.quiz({...input,selectedChoice:1});
  const events=[pass,failed,q,r1,r2,refAttempt,adv,s1quiz,completion,sectionReading,historical,q1,q2];
  const p=await readPersonalProgress(fakeJournal(events),personal);
  const find=(lesson,context=scenario)=>p.targets.find(t=>t.lesson===lesson&&t.scenario===context);
  assert.equal(p.counts.independent,4);assert.equal(p.counts.quiz,2);assert.equal(p.counts.guided,0);assert.equal(p.counts.guidedCompleted,1);
  assert.equal(p.counts.historical,1);assert.equal(p.counts.collisionVariants,2);assert.equal(p.counts.unsupported,0);
  assert.equal(find("sum").independentPassed,true);assert.equal(find("sum").latestIndependent.passed,false);assert.equal(find("sum").bestIndependent.eventId,pass.record.event_id);
  assert.equal(find("sum").reading,"unmarked");assert.equal(find("sum").quiz,1);assert.equal(find("sum","jp-ph-trade").independentPassed,false);
  assert.equal(find("relative-line-totals").independentPassed,true);assert.equal(find("xlookup-exact").independentPassed,true);
  assert.equal(find("section1-basics").quiz,1);assert.equal(find("stock-revision").independentPassed,false);
  assert.equal(find("sum-basics").guidedCompleted,1);assert.equal(find("section1-cells",null).reading,"marked");
  assert.equal(p.targets.filter(t=>t.scenario===scenario&&["practice","assessment"].includes(t.kind)).length,39);
  assert.equal(p.recent.length,6);
  await assert.rejects(()=>readPersonalProgress(fakeJournal(events),otherPersonal),/scope/);
});
test("R4-2D projection retries after append, preserves conflicting reading heads and refuses unpinned quiz credit",async()=>{
  const f=createPersonalFactAdapter({scope:personal,newId,now}),a=await f.reading({lesson:"section1-sum",scenario:null,marked:true,heads:[]}),
    b=await f.reading({lesson:"section1-sum",scenario:null,marked:false,heads:[]});
  let pending=b;
  const p=await readPersonalProgress(fakeJournal([a],()=>{const x=pending;pending=null;return x;}),personal);
  assert.equal(p.upper,2);assert.equal(p.targets.find(t=>t.lesson==="section1-sum").reading,"conflict");
  const q=await sealTypedEvent(quizRecord(serial++),personal);
  const unsupported=await readPersonalProgress(fakeJournal([a,q]),personal);
  assert.equal(unsupported.counts.quiz,0);assert.equal(unsupported.counts.unsupported,1);
  assert.equal(unsupported.targets.find(t=>t.lesson==="section1-sum").reading,"review-required");
});
test("R4-2D exact checkpoint slots, immutable prepared content, stale decisions, and scope/digest rejection",async()=>{
  const checkpoint=createStudyCheckpoint({kind:"draft",lesson:"sum",scenario,mode,view:"practice",state:{values:["12","","5"],formula:"=SUM(B2:B4)",quizChoice:1}});
  const one=await prepareStudyCheckpoint(personal,{checkpoint,expected:null,writeId:newId(),savedAt:time});
  assert.equal(one.row.key[1],studyCheckpointSlot("draft","sum",scenario,mode));
  assert.equal(compareCheckpointCandidate(personal,null,one),"new");
  assert.equal(compareCheckpointCandidate(personal,one.row,one),"duplicate");
  const next=await prepareStudyCheckpoint(personal,{checkpoint:{...checkpoint,state:{...checkpoint.state,formula:"=COUNT(B2:B4)"}},expected:checkpointToken(one.row),writeId:newId(),savedAt:time});
  assert.equal(compareCheckpointCandidate(personal,one.row,next),"new");assert.equal(compareCheckpointCandidate(personal,next.row,one),"stale");
  const changed=structuredClone(one.row);changed.checkpoint.state.formula="changed";
  await assert.rejects(()=>verifyStudyCheckpointRow(personal,changed),/digest mismatch/);
  await assert.rejects(()=>verifyStudyCheckpointRow(otherPersonal,one.row),/scope/);
  const wrong=structuredClone(checkpoint);wrong.selection.page="../outside.html";
  await assert.rejects(()=>prepareStudyCheckpoint(personal,{checkpoint:wrong,expected:null,writeId:newId(),savedAt:time}),/selection changed/);
  assert.throws(()=>createStudyCheckpoint({kind:"draft",lesson:"sum",scenario,mode,view:"practice",state:{values:["x".repeat(513),"1","2"],formula:"",quizChoice:null}}),/oversized/);
  const resumed=createStudyCheckpoint({kind:"resume",lesson:"merge-inner-matches",scenario,mode,view:"files"});
  assert.equal(resumed.selection.page,"Section_7_Combine.html");assert.equal(resumed.state,null);
  assert.equal(personalStudySelection("number-formats",scenario,mode,"practice").target.lesson_ref.version,2);
  assert.throws(()=>createStudyCheckpoint({kind:"draft",lesson:"preview-delimited-data",scenario,mode,view:"practice",state:{sourceKind:"local",source:"private file text",settings:{},preview:null,quizChoice:null}}),/Local file/);
});
