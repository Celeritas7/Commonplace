import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {recordDigest,adaptLegacyAssignedAttempt,EVENT_BYTES} from "../learning-records/record-contracts.mjs";
import {createFormulaEvent,sealTypedEvent,verifyTypedEvent,verifyLearningEvent,adaptLegacyPersonalAssessment,readingParents} from "../learning-records/typed-events.mjs";
import {preparePersonalCapture,planPersonalChunk} from "../learning-records/personal-source.mjs";
import {firstCursor,verifyCapturedRaw} from "../learning-records/legacy-source.mjs";
import {practiceCriteria} from "../../Office_work/Excel_study/calculation-history.mjs";
import {fixture,scope} from "./fixtures/excel-learning-source.mjs";
import {personal,otherPersonal,sample,eventId,time,ref,target,envelope,parent,quizRecord,fact,legacy,weakSummary} from "./fixtures/excel-learning-typed.mjs";

const encoder=new TextEncoder();
function released(){
  const win={};
  for(const name of ["formula-syntax.js","excel-curriculum.js","excel-scenarios.js","excel-formula-foundations.js","excel-assessment-lessons.js","excel-assessment.js"]){
    const code=readFileSync(new URL("../../Office_work/Excel_study/"+name,import.meta.url),"utf8");
    new Function("window","TextEncoder",code)(win,TextEncoder);
  }
  return win;
}
function clone(v){return structuredClone(v);}
function change(v,fn){const c=clone(v);fn(c);return c;}
function calc(grade){
  return grade.evaluated?{accepted:grade.evaluated.error===null,result:grade.evaluated.result,error:grade.evaluated.error}:"not_recorded";
}

test("R4-1B2 real released F1 submissions preserve evidence and mapped outcomes across all contexts",async()=>{
  const win=released(),f=win.CommonplaceExcelFormulaFoundations,s=win.CommonplaceExcelScenarios;
  assert.equal(f.list().length,5);assert.equal(s.list().length,5);
  let n=100;
  for(const scenario of s.list())for(const lesson of f.list())for(const mode of ["guided","independent"]){
    const ex=f.exercise(lesson.id,scenario.id,scenario.version,mode);
    for(const formula of [ex.formula," =sum( B2:B4 ) ","=WRONG(B2:B4)"]){
      const grade=f.grade(ex,formula,ex.values);
      const v=await createFormulaEvent(personal,{eventId:eventId(n++),target:target(lesson.id,scenario.id),activity:mode,
        runtimeRef:ref("personal-formulas"),rubricRef:ref("formula-foundations"),submittedAt:time,
        evidence:{values:ex.values,formula,tool_state:null},calculation:calc(grade),grade});
      const r=v.record;
      assert.equal(r.payload.evidence.formula,formula);
      assert.deepEqual(r.payload.evidence.values,ex.values);
      assert.deepEqual(r.target.dataset_ref,r.target.scenario_ref);
      assert.equal(r.payload.recorded_outcome.grade.score,grade.score);
      assert.deepEqual(r.payload.recorded_outcome.grade.criteria.map(x=>x.passed),grade.criteria.map(x=>x.passed));
      assert.deepEqual(await verifyLearningEvent(v,personal),v);
      assert.ok(encoder.encode(JSON.stringify(v)).byteLength<EVENT_BYTES);
    }
  }
  assert.equal(n-100,150);
});

test("R4-1B2 free and assessed central submissions keep the original material identity and tool evidence",async()=>{
  const f=await fixture(),a=f.row.data.value.worksheet.attempts[0];
  const {material,assignment,bundle,activityId}=f.binding;
  const old=await adaptLegacyAssignedAttempt({scope,material,assignment,bundle,activityId,
    originalProgressIdentity:f.row.data.identity.id,attempt:a});
  assert.deepEqual(await verifyLearningEvent(old,scope),old);
  const t=old.record.target,values=["12","12","5"],formula="=SUM(B2:B4)",tools={bold:false,fill:false,border:false,copy_used:true};
  const grade=practiceCriteria("independent-copy-v1",bundle.dataset.rows,values,formula,tools);
  const event=await createFormulaEvent(scope,{eventId:eventId(1),target:t,activity:"independent-copy-v1",
    runtimeRef:ref("assigned-sum"),rubricRef:ref("assigned-practice"),submittedAt:time,
    evidence:{values,formula,tool_state:tools},calculation:{accepted:true,result:29,error:null},grade});
  assert.deepEqual(event.record.target,t);
  assert.deepEqual(event.record.payload.evidence.tool_state,tools);
  assert.equal(event.record.payload.recorded_outcome.grade.criteria.at(-1).criterion_id,"observed-copy-paste");
  const free=await createFormulaEvent(scope,{eventId:eventId(2),target:t,activity:"free",runtimeRef:ref("assigned-sum"),
    rubricRef:null,submittedAt:time,evidence:{values,formula,tool_state:null},calculation:{accepted:true,result:29,error:null}});
  assert.equal(free.record.payload.recorded_outcome.grade,"not_recorded");
  await assert.rejects(()=>verifyTypedEvent(event,personal),/scope/);
  await assert.rejects(()=>sealTypedEvent(change(event.record,r=>r.target.progress_identity="sum@1"),scope),/identity/);
  await assert.rejects(()=>sealTypedEvent(change(event.record,r=>r.payload.recorded_outcome.grade.score=999),scope));
  await assert.rejects(()=>sealTypedEvent(change(event.record,r=>r.payload.evidence.tool_state=null),scope));
});

test("R4-1B2 real Section 1 historical assessment adapter preserves every original criterion and unknown provenance",async()=>{
  const win=released(),a=win.CommonplaceExcelAssessment,s=win.CommonplaceExcelScenarios;
  const state={cells:{
    A1:{value:"Item",bold:true,fill:false,border:true},B2:{value:"12",bold:false,fill:false,border:false},
    B3:{value:"10",bold:false,fill:false,border:false},B4:{value:"5",bold:false,fill:false,border:false},
    B5:{value:"27",bold:false,fill:false,border:false}},formula:" =sum( B2:B4 ) "};
  let n=300;
  for(const lessons of [win.CommonplaceExcelAssessments,...s.list().map(sc=>s.assessments(sc,win.CommonplaceExcelAssessments))]){
    for(const lesson of lessons){
      const original=a.makeRecord(lesson,state,{attemptId:eventId(n++),startedAt:time,submittedAt:time});
      const v=await adaptLegacyPersonalAssessment(personal,original);
      assert.deepEqual(v.record.payload.original,original);
      assert.equal(v.record.payload.rubric_provenance,"legacy-unknown");
      assert.equal(v.record.payload.worksheet_evidence,"not_recorded");
      assert.equal(v.record.target.scenario_ref?.id??null,original.scenario_id??null);
      const native=await sealTypedEvent({...v.record,source_type:"native-section1-assessment",payload:{
        original,rubric_ref:ref("worksheet-criteria"),worksheet_evidence:{formula:state.formula,
          cells:Object.entries(state.cells).map(([cell,c])=>({cell,...c}))}}},personal);
      assert.deepEqual(await verifyLearningEvent(native,personal),native);
      if(lesson.id!=="stock-heading")
        await assert.rejects(()=>sealTypedEvent(change(native.record,r=>r.payload.worksheet_evidence.formula="=COUNT(B2:B4)"),personal),/response differs/);
      assert.ok(encoder.encode(JSON.stringify(v)).byteLength<EVENT_BYTES);
    }
  }
  assert.equal(n-300,18);
  const old=legacy(2,false),v=await adaptLegacyPersonalAssessment(personal,old);
  assert.equal(v.record.target.scenario_ref,null);
  for(const invalid of [change(old,x=>x.score=4),change(old,x=>x.schema_version=9),
    change(old,x=>x.results[0].criterion_id="invented"),change(old,x=>x.results[1].response[0].cell="A1")])
    await assert.rejects(()=>adaptLegacyPersonalAssessment(personal,invalid));
  await assert.rejects(()=>adaptLegacyPersonalAssessment(scope,old),/Personal/);
});

test("R4-1B2 quiz records require explicit versioned submissions; selections and future versions are not silently converted",async()=>{
  const q=quizRecord(),sealed=await sealTypedEvent(q,personal);
  assert.deepEqual(await verifyLearningEvent(sealed,personal),sealed);
  for(const invalid of [
    change(q,r=>r.payload.question_set_ref.version=0),
    change(q,r=>r.payload.responses[1].question_id="q1"),
    change(q,r=>r.payload.responses[0].selected_choice=3),
    change(q,r=>r.payload.recorded_outcome.results[1].passed=true),
    change(q,r=>r.payload.recorded_outcome.score=2),
    change(q,r=>r.payload.activity="selection"),
    change(q,r=>r.schema_version=99),
    change(q,r=>r.kind="draft"),
  ])await assert.rejects(()=>sealTypedEvent(invalid,personal));
  await assert.rejects(()=>verifyTypedEvent(sealed,otherPersonal),/scope/);
  const tampered=change(sealed,r=>r.record.payload.responses[0].selected_choice=2);
  await assert.rejects(()=>verifyTypedEvent(tampered,personal),/digest/);
  assert.equal(await recordDigest(sealed.record),sealed.digest);
  const ungraded=await sealTypedEvent(change(q,r=>r.payload.recorded_outcome="not_recorded"),personal);
  assert.equal(ungraded.record.payload.recorded_outcome,"not_recorded");
});

test("R4-1B2 reading marks, unmarks, guide completions and resolution facts are separate from attempts",async()=>{
  const first=await fact(10,"reading-change",true),left=await fact(11,"reading-change",false,[parent(first)]),
    right=await fact(12,"reading-change",true,[parent(first)]),resolution=await fact(13,"progress-resolution",false,[parent(left),parent(right)]),
    guided=await fact(14,"guided-completion",null);
  assert.equal(first.record.payload.marked,true);
  assert.equal(left.record.payload.marked,false);
  assert.deepEqual(readingParents(resolution.record),[parent(left),parent(right)]);
  assert.deepEqual(readingParents(guided.record),[]);
  for(const v of [first,left,right,resolution,guided]){
    assert.notEqual(v.record.kind,"attempt");
    assert.deepEqual(await verifyLearningEvent(v,personal),v);
  }
  await assert.rejects(()=>fact(13,"progress-resolution",false,[parent(left)]));
  await assert.rejects(()=>fact(15,"reading-change",true,[parent(first),parent(first)]));
  await assert.rejects(()=>fact(10,"reading-change",true,[parent(first)]),/parent itself/);
  await assert.rejects(()=>sealTypedEvent(change(guided.record,r=>r.payload.completion="viewed"),personal));
  assert.notEqual((await fact(10,"reading-change",true,[],sample)).digest,first.digest);
});

test("R4-1B2 personal session capture retains raw provenance; weak summaries and checklists remain archives",async()=>{
  const rows=[legacy(1),legacy(1),{...legacy(2),schema_version:99},legacy(3,false)],raw=JSON.stringify(rows,null,2);
  const input={origin:"personal-section1-session",locator:"fixture/session",raw};
  const captured=await preparePersonalCapture(personal,input);
  await verifyCapturedRaw(raw,captured);
  const first=await planPersonalChunk(raw,{...captured,cursor:firstCursor()},personal,{limit:2});
  const second=await planPersonalChunk(raw,{...captured,cursor:first.cursor},personal,{limit:2});
  assert.equal(first.done,false);assert.equal(second.done,true);
  assert.deepEqual([...first.items,...second.items].map(x=>x.outcome),["attempt","attempt","quarantined","attempt"]);
  assert.equal(first.items[0].sealed.digest,first.items[1].sealed.digest);
  assert.equal(second.items[1].sealed.record.target.scenario_ref,null);
  assert.equal(second.cursor.ordinal,4);
  await assert.rejects(()=>planPersonalChunk(raw,{...captured,cursor:firstCursor()},otherPersonal),/association/);
  await assert.rejects(()=>preparePersonalCapture(scope,input),/Personal sources/);
  const pretty=await preparePersonalCapture(personal,{...input,raw:JSON.stringify(rows)});
  assert.notEqual(pretty.id,captured.id);
  const summary=await preparePersonalCapture(personal,{origin:"personal-f1-summary",locator:"fixture/summary",raw:JSON.stringify(weakSummary)});
  assert.equal(summary.status,"archive-only");
  assert.deepEqual(summary.coverage,{kind:"legacy-session-summaries",count:1,attempts:"not_recorded"});
  assert.deepEqual(JSON.parse(summary.raw),weakSummary);
  const checklist=await preparePersonalCapture(personal,{origin:"personal-preview-checklist",locator:"fixture/preview",raw:'{"read":["x"],"open":[],"tasks":[]}'});
  assert.equal(checklist.coverage.kind,"unowned-checklist-archive");
  const unknown=await preparePersonalCapture(personal,{origin:"personal-f1-summary",locator:"fixture/unknown",raw:"{"});
  assert.equal(unknown.status,"archive-only-unsupported");
  await assert.rejects(()=>planPersonalChunk(summary.raw,{...summary,cursor:firstCursor()},personal),/association/);
});
