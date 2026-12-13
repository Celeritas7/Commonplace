import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createF1Adapter,createF1SaveController,readF1Progress,F1_CONTEXTS,F1_LESSONS} from "../learning-records/personal-f1.mjs";
import {verifyTypedEvent} from "../learning-records/typed-events.mjs";
import {requireLoopbackReview,manifestFilename,partFilename} from "../learning-records/personal-review-files.mjs";
import {personal,time,eventId} from "./fixtures/excel-learning-typed.mjs";

function released(){
  const win={};
  for(const name of ["formula-syntax.js","excel-curriculum.js","excel-scenarios.js","excel-formula-foundations.js"]){
    const code=readFileSync(new URL("../../Office_work/Excel_study/"+name,import.meta.url),"utf8");
    new Function("window","TextEncoder",code)(win,TextEncoder);
  }
  let n=100;
  return {engine:win.CommonplaceExcelFormulaFoundations,scenarios:win.CommonplaceExcelScenarios,
    scope:personal,now:()=>time,newId:()=>eventId(n++)};
}
function fakeJournal(){
  const rows=[];
  return {
    async retainTypedEvent(event){
      const old=rows.find(r=>r.sealed.digest===event.digest&&r.sealed.record.event_id===event.record.event_id);
      const conflict=rows.some(r=>r.sealed.record.event_id===event.record.event_id);
      if(!old)rows.push({sequence:rows.length+1,sealed:event,retained_at:time});
      return {event_id:event.record.event_id,digest:event.digest,outcome:old?"duplicate":conflict?"collision":"new",
        sequence:old?.sequence??rows.length,retained_at:time};
    },
    async readVerifiedPage({after=0,upper=rows.length}={}){
      const page=rows.slice(after,Math.min(upper,after+3));
      return {rows:page,verification:page.map(()=> "supported"),next:after+page.length,upper,complete:after+page.length===upper};
    },
    async readPage({after=0}={}){return {upper:rows.length,rows:rows.slice(after,after+1)};},
    async readIdentity(id){
      const count=rows.filter(r=>r.sealed.record.event_id.toLowerCase()===id.toLowerCase()).length;
      return count?{eventId:id,variantCount:count,collision:count>1}:null;
    }
  };
}
test("R4-2A all five released contexts and five formula/quiz lessons use exact versions and original graded evidence",async()=>{
  const source=released(),a=createF1Adapter(source);
  for(const scenario of F1_CONTEXTS)for(const lesson of F1_LESSONS){
    for(const mode of ["guided","independent"]){
      const ex=a.exercise(lesson,scenario,mode);
      const sealed=await a.formula({lesson,scenario,mode,values:ex.values,formula:ex.formula});
      const r=sealed.record;
      assert.equal(r.kind,"attempt");assert.equal(r.payload.recorded_outcome.grade.passed,true);
      assert.deepEqual(r.payload.evidence.values,ex.values);
      assert.equal(r.payload.activity,mode);
      assert.equal(r.target.scenario_ref.id,scenario);assert.equal(r.target.lesson_ref.id,lesson);
      assert.deepEqual(await verifyTypedEvent(sealed,personal),sealed);
    }
    const q=a.question(lesson,scenario);
    const correct=await a.quiz({lesson,scenario,selectedChoice:q.answer});
    const wrong=await a.quiz({lesson,scenario,selectedChoice:(q.answer+1)%q.choices.length});
    assert.equal(correct.record.payload.recorded_outcome.passed,true);
    assert.equal(wrong.record.payload.recorded_outcome.passed,false);
    assert.deepEqual(correct.record.payload.question_set_ref,{id:"f1-"+lesson+"-concept-quiz",version:1});
    assert.notEqual(correct.record.event_id,wrong.record.event_id);
  }
  await assert.rejects(()=>a.quiz({lesson:"sum",scenario:"general-office",selectedChoice:null}));
  await assert.rejects(()=>a.formula({lesson:"sum",scenario:"general-office",mode:"unknown",values:["1","2","3"],formula:"=SUM(B2:B4)"}));
  const original=source.engine.exercise;
  const drift={...source,engine:{...source.engine,exercise(...args){
    const ex=original(...args);ex.lesson={...ex.lesson,choices:["changed","b","c"]};return ex;
  }}};
  assert.throws(()=>createF1Adapter(drift).question("sum","general-office"),/quiz definition changed/);
});

test("R4-2A frozen save retry preserves original UUID and payload even when acknowledgement is lost",async()=>{
  const a=createF1Adapter(released()),stored=fakeJournal();
  const journal={...stored,async retainTypedEvent(event){
    const receipt=await stored.retainTypedEvent(event);
    if(receipt.outcome==="new")throw Error("fixture lost acknowledgement");
    return receipt;
  }};
  const saver=createF1SaveController({scope:personal,journal});
  const input={lesson:"sum",scenario:"general-office",mode:"guided",values:["12","8","5"],formula:" =sum( B2:B4 ) "};
  const result=await saver.submit(()=>a.formula(input));
  assert.equal(result.status,"save-unconfirmed");
  assert.ok(saver.pending);assert.ok(Object.isFrozen(saver.pending.record.payload.evidence));
  const original=saver.pending;
  input.values[0]="999";input.formula="=MIN(B2:B4)";
  await assert.rejects(()=>saver.submit(()=>a.formula(input)),/pending/);
  const retry=await saver.retry();
  assert.equal(retry.status,"saved-local");assert.equal(retry.receipt.outcome,"duplicate");
  assert.deepEqual(retry.event,original);assert.equal(retry.event.record.payload.evidence.values[0],"12");
  assert.equal(saver.pending,null);
  assert.equal((await readF1Progress(stored,a)).guided,1);
});

test("R4-2A pass history is retained after a failed retry; quiz, context and reading are separate",async()=>{
  const a=createF1Adapter(released()),j=fakeJournal();
  const input={lesson:"sum",scenario:"general-office",mode:"independent",values:a.exercise("sum","general-office","independent").values};
  await j.retainTypedEvent(await a.formula({...input,formula:"=SUM(B2:B4)"}));
  await j.retainTypedEvent(await a.formula({...input,formula:"=COUNT(B2:B4)"}));
  await j.retainTypedEvent(await a.quiz({...input,selectedChoice:1}));
  const root=await a.reading({...input,marked:true,heads:[]});await j.retainTypedEvent(root);
  const head={event_id:root.record.event_id,digest:root.digest};
  await j.retainTypedEvent(await a.reading({...input,marked:false,heads:[head]}));
  const p=await readF1Progress(j,a);
  const general=p.targets.find(t=>t.lesson==="sum"&&t.scenario==="general-office");
  const trade=p.targets.find(t=>t.lesson==="sum"&&t.scenario==="jp-ph-trade");
  assert.equal(p.independent,2);assert.equal(p.quiz,1);assert.equal(p.guided,0);
  assert.equal(general.independentPassed,true);assert.equal(general.latestIndependent.passed,false);
  assert.equal(general.latestQuiz.passed,false);assert.equal(general.reading,"unmarked");
  assert.equal(trade.independentPassed,false);assert.equal(trade.reading,"not-marked");
  assert.equal(p.recent.length,3);
});

test("R4-2A local review gate refuses hosted origins and backup filenames are scoped to the exact set",()=>{
  assert.doesNotThrow(()=>requireLoopbackReview({protocol:"http:",hostname:"127.0.0.1"}));
  assert.throws(()=>requireLoopbackReview({protocol:"https:",hostname:"commonplace-gamma.vercel.app"}),/loopback/);
  assert.throws(()=>requireLoopbackReview({protocol:"http:",hostname:"example.invalid"}),/loopback/);
  const id="90000000-0000-4000-8000-000000000001";
  assert.equal(manifestFilename(id),"excel-learning-"+id+".manifest.json");
  assert.equal(partFilename(id,3),"excel-learning-"+id+".part-3.json");
  assert.throws(()=>partFilename(id,-1));
});
