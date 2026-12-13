import {test} from "node:test";
import assert from "node:assert/strict";
import {releasedAdvanced,goodEvidence,gradeEvidence} from "./fixtures/excel-advanced-evidence.mjs";
import {createAdvancedAdapter,createQueryStudyAdapter} from "../learning-records/personal-advanced.mjs";
import {ADVANCED_CONTEXTS,ADVANCED_PINS} from "../learning-records/advanced-curriculum-pins.mjs";
import {sealTypedEvent,verifyTypedEvent} from "../learning-records/typed-events.mjs";
import {createF1SaveController} from "../learning-records/personal-f1.mjs";
import {personal,otherPersonal,eventId,time} from "./fixtures/excel-learning-typed.mjs";
const modes=["guided","independent"],displayed=p=>p.quiz.map(({question,choices})=>({question,choices}));
let serial=20000;
function host(w,f){return {scope:personal,family:f,engine:w["CommonplaceExcel"+f[0].toUpperCase()+f.slice(1)+"Foundations"],scenarios:w.CommonplaceExcelScenarios,newId:()=>eventId(serial++),now:()=>time};}
test("R4-2C all advanced contexts and modes retain exact task and quiz evidence",async()=>{
  const w=releasedAdvanced();
  for(const p of Object.values(ADVANCED_PINS).filter(p=>!["query","output"].includes(p.family))){
    const h=host(w,p.family),a=createAdvancedAdapter(h),lesson=p.lesson.id;
    for(const scenario of ADVANCED_CONTEXTS)for(const mode of modes){
      const x=a.exercise(lesson,scenario,mode),evidence=goodEvidence(p.family,h.engine,x),grade=gradeEvidence(p.family,h.engine,x,evidence);
      assert.equal(grade.passed,true,lesson+" "+scenario+" "+mode);
      const event=await a.assessment({lesson,scenario,mode,evidence});assert.deepEqual(event.record.payload.recorded_outcome.grade,grade);assert.deepEqual(event.record.payload.evidence,evidence);assert.deepEqual(event.record.target.dataset_ref,x.dataset);assert.deepEqual(await verifyTypedEvent(event,personal),event);
      const q=await a.quiz({lesson,scenario,mode,selectedChoices:p.quiz.map(q=>q.answer),displayedQuestions:displayed(p)});assert.equal(q.record.payload.recorded_outcome.passed,true);assert.notEqual(q.record.event_id,event.record.event_id);assert.deepEqual(await verifyTypedEvent(q,personal),q);
    }
  }
});
test("R4-2C failed attempts, frozen retries, exact quiz pins and tamper rejection",async()=>{
  const w=releasedAdvanced(),a=createAdvancedAdapter(host(w,"lookup")),lesson="xlookup-exact",scenario=ADVANCED_CONTEXTS[0],mode="independent",x=a.exercise(lesson,scenario,mode),p=ADVANCED_PINS[lesson],evidence={cells:x.values,formula:"=WRONG()"};
  const event=await a.assessment({lesson,scenario,mode,evidence});assert.equal(event.record.payload.recorded_outcome.grade.passed,false);await assert.rejects(()=>verifyTypedEvent(event,otherPersonal),/scope/i);
  for(const change of [r=>r.target.dataset_ref.version++,r=>r.payload.rubric_ref.version++,r=>r.payload.recorded_outcome.grade.criteria[0].id="other",r=>r.payload.evidence.cells.extra="not a cell"]){const r=structuredClone(event.record);change(r);await assert.rejects(()=>sealTypedEvent(r,personal));}
  const q=await a.quiz({lesson,scenario,mode,selectedChoices:[(p.quiz[0].answer+1)%3],displayedQuestions:displayed(p)});assert.equal(q.record.payload.recorded_outcome.passed,false);await assert.rejects(()=>a.quiz({lesson,scenario,mode,selectedChoices:[0],displayedQuestions:[]}),/definition changed/);
  const h=host(w,"lookup"),base=h.engine;h.engine={...base,exercise(...args){const ex=base.exercise(...args);ex.values.C2="9876";return ex;}};await assert.rejects(()=>createAdvancedAdapter(h).assessment({lesson,scenario,mode,evidence}),/exercise changed/);
  const stored=[],saver=createF1SaveController({scope:personal,journal:{async retainTypedEvent(e){stored.push(e);if(stored.length===1)throw Error("Lost acknowledgement");return {event_id:e.record.event_id,digest:e.digest,outcome:"duplicate"};}}});
  assert.equal((await saver.submit(()=>a.assessment({lesson,scenario,mode,evidence}))).status,"save-unconfirmed");evidence.formula="=NEW()";
  assert.equal((await saver.retry()).status,"saved-local");assert.deepEqual(stored[0],stored[1]);assert.equal(stored[1].record.payload.evidence.formula,"=WRONG()");
  const iHost=host(w,"import"),i=createAdvancedAdapter(iHost),ix=i.exercise("preview-delimited-data",scenario,mode),iv=goodEvidence("import",iHost.engine,ix);iv.sourceKind="local";await assert.rejects(()=>i.assessment({lesson:ix.lesson.id,scenario,mode,evidence:iv}),/Local-file/);
});
test("R4-2C query refresh and distinct output submission, all contexts/modes",async()=>{
  const w=releasedAdvanced(),query=w.CommonplaceExcelQueryFoundations,output=w.CommonplaceExcelQueryOutput,p=ADVANCED_PINS["repeatable-query-refresh"];
  for(const scenario of ADVANCED_CONTEXTS)for(const mode of modes){
    const a=createQueryStudyAdapter({scope:personal,query,output,scenarios:w.CommonplaceExcelScenarios,scenario,mode,newId:()=>eventId(serial++),now:()=>time}),x=a.exercise(),draft=query.recipe(x.expected.delimiter,x.expected.options);
    assert.equal(a.save(draft,x.original).ok,true);assert.equal(a.refresh(x.updated).ok,true);assert.equal(a.refresh(x.missing).ok,false);assert.equal(a.refresh(x.invalid).ok,false);assert.equal(a.refresh(x.updated).ok,true);
    const text=x.updated,comparison=String(a.state(text,draft).rowDelta),t=await a.assessment({text,draft,comparison});assert.equal(t.record.payload.recorded_outcome.grade.passed,true);assert.equal(t.record.payload.evidence.observedFailures.length,2);assert.deepEqual(await verifyTypedEvent(t,personal),t);
    const noExport=await a.outputAssessment({text,draft,answer:"new-export"});assert.equal(noExport.record.payload.recorded_outcome.grade.passed,false);
    let offered=0;a.requestExport({text,draft,offer:file=>{assert.ok(file.bytes.length>0);offered++;}});assert.equal(offered,1);
    const e=await a.outputAssessment({text,draft,answer:"new-export"});assert.equal(e.record.payload.recorded_outcome.grade.passed,true);assert.equal(e.record.target.lesson_ref.id,"export-query-output");assert.deepEqual(await verifyTypedEvent(e,personal),e);
    const q=await a.quiz({selectedChoices:[0,null,2],displayedQuestions:displayed(p)});assert.equal(q.record.payload.recorded_outcome.score,2);
    assert.equal(a.refresh(x.missing).ok,false);const stale=await a.outputAssessment({text:x.missing,draft,answer:"new-export"});assert.equal(stale.record.payload.evidence.exportRequested,false);assert.equal(stale.record.payload.recorded_outcome.grade.passed,false);
    const corrupt=structuredClone(t.record);corrupt.payload.evidence.observedFailures=[];await assert.rejects(()=>sealTypedEvent(corrupt,personal),/failure criteria/);
  }
});
