import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createF2Adapter,createSection1Adapter} from "../learning-records/personal-study-adapters.mjs";
import {createF1SaveController} from "../learning-records/personal-f1.mjs";
import {verifyTypedEvent,sealTypedEvent} from "../learning-records/typed-events.mjs";
import {F2_CONTEXTS,F2_LESSONS} from "../learning-records/reference-evidence.mjs";
import {personal,otherPersonal,eventId,time} from "./fixtures/excel-learning-typed.mjs";
function released(){
  const win={};
  for(const name of ["formula-syntax.js","excel-curriculum.js","excel-scenarios.js","excel-reference-foundations.js","excel-assessment-lessons.js","excel-assessment.js"]){
    const code=readFileSync(new URL("../../Office_work/Excel_study/"+name,import.meta.url),"utf8");
    new Function("window","TextEncoder",code)(win,TextEncoder);
  }
  let n=1000;
  return {scope:personal,newId:()=>eventId(n++),now:()=>time,
    engine:win.CommonplaceExcelReferenceFoundations,scenarios:win.CommonplaceExcelScenarios,
    assessmentEngine:win.CommonplaceExcelAssessment,assessmentLessons:win.CommonplaceExcelAssessments};
}
function correctFormulas(engine,ex){
  const w=ex.lesson.worksheet;
  return Object.fromEntries([w.sourceCell,...w.targetCells].map(a=>[a,engine.copy(w.formula,w.sourceCell,a)]));
}
test("R4-2B exact F2 worksheet and quiz submissions retain all five contexts and both modes",async()=>{
  const source=released(),a=createF2Adapter(source);
  for(const scenario of F2_CONTEXTS)for(const lesson of F2_LESSONS)for(const mode of ["guided","independent"]){
    const ex=a.exercise(lesson,scenario,mode),formulas=correctFormulas(source.engine,ex),values=ex.values;
    const event=await a.assessment({lesson,scenario,mode,values,formulas}),p=event.record.payload;
    assert.deepEqual(event.record.target.dataset_ref,ex.dataset);
    assert.deepEqual(p.evidence,{values,formulas});
    assert.equal(p.recorded_outcome.grade.passed,true);
    assert.deepEqual(p.recorded_outcome.calculations,source.engine.grade(ex,formulas,{...ex.cells,...values,...formulas}).evaluated);
    assert.deepEqual(await verifyTypedEvent(event,personal),event);
    const wrong={...formulas,[ex.lesson.worksheet.sourceCell]:"=WRONG()"};
    const failed=await a.assessment({lesson,scenario,mode,values,formulas:wrong});
    assert.equal(failed.record.payload.recorded_outcome.grade.passed,false);
    assert.equal(failed.record.payload.evidence.formulas[ex.lesson.worksheet.sourceCell],"=WRONG()");
    const quiz=await a.quiz({lesson,scenario,mode,selectedChoice:ex.lesson.answer});
    assert.equal(quiz.record.payload.recorded_outcome.passed,true);
    assert.notEqual(quiz.record.event_id,event.record.event_id);
    assert.deepEqual(await verifyTypedEvent(quiz,personal),quiz);
    await assert.rejects(()=>verifyTypedEvent(event,otherPersonal),/scope/i);
  }
});
test("R4-2B F2 drift, wrong dataset, missing evidence and changed grades fail closed",async()=>{
  const source=released(),a=createF2Adapter(source),lesson="mixed-quotation",scenario="jp-ph-trade",mode="independent";
  const ex=a.exercise(lesson,scenario,mode),formulas=correctFormulas(source.engine,ex),values=ex.values;
  const event=await a.assessment({lesson,scenario,mode,values,formulas});
  const change=fn=>{const r=structuredClone(event.record);fn(r);return sealTypedEvent(r,personal);};
  await assert.rejects(()=>change(r=>r.target.dataset_ref.id="f2-jp-ph-trade-mixed-quotation-guided"));
  await assert.rejects(()=>change(r=>delete r.payload.evidence.values.B3));
  await assert.rejects(()=>change(r=>r.payload.recorded_outcome.grade.criteria[0].criterion_id="other"));
  await assert.rejects(()=>change(r=>r.payload.recorded_outcome.calculations.C3={result:null,error:"#VALUE!"}));
  await assert.rejects(()=>a.quiz({lesson,scenario,mode,selectedChoice:null}));
  const drift={...source,engine:{...source.engine,exercise(...args){
    const ex=source.engine.exercise(...args);ex.lesson={...ex.lesson,question:"Changed"};return ex;
  }}};
  assert.throws(()=>createF2Adapter(drift).exercise(lesson,scenario,mode),/definition changed/);
  const stored=[];
  const saver=createF1SaveController({scope:personal,journal:{async retainTypedEvent(e){
    stored.push(e);if(stored.length===1)throw Error("Lost acknowledgement");
    return {event_id:e.record.event_id,digest:e.digest,outcome:"duplicate"};
  }}});
  const submission=await saver.submit(()=>a.assessment({lesson,scenario,mode,values,formulas}));
  assert.equal(submission.status,"save-unconfirmed");
  formulas.C3="=WRONG()";values.B3="999";
  assert.equal((await saver.retry()).status,"saved-local");
  assert.deepEqual(stored[0],stored[1]);
  assert.notEqual(stored[1].record.payload.evidence.formulas.C3,formulas.C3);
});
test("R4-2B Section 1 contemporaneous assessment and exact two-question quiz in all contexts",async()=>{
  const source=released(),a=createSection1Adapter(source);
  let n=500;
  for(const s of source.scenarios.list()){
    for(const id of ["stock-revision","stock-heading","stock-copy"]){
      const [x,y,z]=s.values,v=id==="stock-revision"?s.revised:id==="stock-copy"?x:y;
      const cell=(value,bold=false,fill=false,border=false)=>({value:String(value),bold,fill,border});
      const state={cells:Object.assign(Object.create(null),{
        A1:cell(s.heading,true,true,true),B2:cell(x),B3:cell(v),B4:cell(z),B5:cell(x+v+z)
      }),formula:"=SUM(B2:B4)"};
      const attemptId=eventId(n++);
      const event=await a.assessment({lesson:id,scenario:s.id,state,attemptId,startedAt:time,submittedAt:time});
      assert.equal(event.record.event_id,attemptId);
      assert.equal(event.record.payload.original.passed,true);
      assert.equal(event.record.payload.worksheet_evidence.cells.length,5);
      assert.deepEqual(await verifyTypedEvent(event,personal),event);
      const corrupt=structuredClone(event.record);corrupt.payload.worksheet_evidence.cells.find(c=>c.cell==="A1").value="other";
      if(id==="stock-heading")await assert.rejects(()=>sealTypedEvent(corrupt,personal),/response differs/);
    }
    const questions=a.question(s.id),displayedQuestions=questions.map(({question,choices})=>({question,choices}));
    const good=await a.quiz({scenario:s.id,selectedChoices:questions.map(q=>q.answer),displayedQuestions});
    assert.equal(good.record.payload.recorded_outcome.score,2);
    const failed=await a.quiz({scenario:s.id,selectedChoices:[0,(questions[1].answer+1)%3],displayedQuestions});
    assert.equal(failed.record.payload.recorded_outcome.score,0);
    await assert.rejects(()=>a.quiz({scenario:s.id,selectedChoices:[1,null],displayedQuestions}));
    await assert.rejects(()=>a.quiz({scenario:s.id,selectedChoices:[1,0],displayedQuestions:[]}),/displayed quiz version/);
  }
});
