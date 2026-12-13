import {test} from "node:test";
import assert from "node:assert/strict";
import {releasedAdvanced} from "./fixtures/excel-advanced-evidence.mjs";
import {createQueryStudyAdapter} from "../learning-records/personal-advanced.mjs";
import {validateQueryDraft,nativeQueryRecipe,QUERY_RECOVERY_OPERATIONS} from "../learning-records/query-drafts.mjs";
import {canonicalRecordJSON} from "../learning-records/record-contracts.mjs";
import {ADVANCED_CONTEXTS} from "../learning-records/advanced-curriculum-pins.mjs";
import {personal,eventId,time} from "./fixtures/excel-learning-typed.mjs";
import {queryDraftCode} from "./fixtures/excel-query-draft-candidate.mjs";

const w=releasedAdvanced(),query=w.CommonplaceExcelQueryFoundations,output=w.CommonplaceExcelQueryOutput;
const clone=v=>JSON.parse(canonicalRecordJSON(v));
function setup(scenario=ADVANCED_CONTEXTS[0],mode="guided"){
  let events=0;
  const options={scope:personal,query,output,scenarios:w.CommonplaceExcelScenarios,scenario,mode,newId:()=>eventId(65000+events++),now:()=>time};
  const adapter=createQueryStudyAdapter(options),x=adapter.exercise(),draft=nativeQueryRecipe(query,x.expected);
  return {adapter,x,draft,options,events:()=>events};
}
function snapshot(adapter,text,draft,extra={}){
  return clone({text,draft,...adapter.checkpoint({text,draft}),comparison:"1",quizChoices:[0,null,2],answer:"new-export",...extra});
}

test("R4-2K query drafts replay native histories in every context/mode without generating attempts",()=>{
  for(const scenario of ADVANCED_CONTEXTS)for(const mode of ["guided","independent"]){
    const {adapter:a,x,draft:q,options,events}=setup(scenario,mode);
    assert.equal(a.save(q,x.original).ok,true);assert.equal(a.refresh(x.updated).ok,true);
    assert.equal(a.refresh(x.missing).ok,false);assert.equal(a.refresh(x.invalid).ok,false);
    const draft=query.recipe(q.delimiter,{...q.options,trim:false});
    const v=snapshot(a,"unfinished source",draft);validateQueryDraft(v);
    const restored=createQueryStudyAdapter({...options,recovery:v});
    assert.deepEqual(restored.checkpoint({text:v.text,draft:nativeQueryRecipe(query,v.draft)}),{state:v.state,observedFailures:v.observedFailures});
    assert.equal(restored.state(v.text,draft).unsaved,true);assert.equal(restored.state(v.text,draft).fresh,false);
    assert.equal(v.observedFailures.length,2);assert.deepEqual(restored.grade(v.text,draft,"1"),a.grade(v.text,draft,"1"));
    assert.equal(events(),0);
  }
});

test("R4-2K recovered query/output requires a new explicit export request",async()=>{
  const {adapter:a,x,draft:q,options,events}=setup();
  a.save(q,x.original);a.refresh(x.updated);a.refresh(x.missing);a.refresh(x.invalid);a.refresh(x.updated);
  let offers=0;a.requestExport({text:x.updated,draft:q,offer:()=>{offers++;}});
  const v=snapshot(a,x.updated,q),restored=createQueryStudyAdapter({...options,recovery:v});
  assert.equal(events(),0);assert.equal(offers,1);assert.equal(restored.state(v.text,q).unsaved,false);
  const attempt=await restored.assessment({text:v.text,draft:q,comparison:v.comparison});
  assert.equal(attempt.record.payload.recorded_outcome.grade.passed,true);
  const before=await restored.outputAssessment({text:v.text,draft:q,answer:v.answer});
  assert.equal(before.record.payload.evidence.exportRequested,false);assert.equal(before.record.payload.recorded_outcome.grade.passed,false);
  restored.requestExport({text:v.text,draft:q,offer:()=>{offers++;}});
  const after=await restored.outputAssessment({text:v.text,draft:q,answer:v.answer});
  assert.equal(after.record.payload.recorded_outcome.grade.passed,true);assert.equal(offers,2);
});

test("R4-2K failed creates and untouched queries reconstruct their exact stale/error state",()=>{
  const {adapter:a,x,draft:q,options}=setup();
  let v=snapshot(a,x.original,q,{comparison:"",quizChoices:[null,null,null],answer:""});
  assert.deepEqual(createQueryStudyAdapter({...options,recovery:v}).state(x.original,q),a.state(x.original,q));
  a.refresh(x.original);v=snapshot(a,x.updated,q);
  assert.deepEqual(createQueryStudyAdapter({...options,recovery:v}).state(x.updated,q),a.state(x.updated,q));
  a.save(q,x.original);a.refresh(x.updated);a.refresh(x.missing);a.save(q,x.invalid);
  v=snapshot(a,x.original,q);
  const restored=createQueryStudyAdapter({...options,recovery:v});
  assert.deepEqual(restored.state(x.original,q),a.state(x.original,q));
  assert.match(restored.state(x.original,q).error,/number/i);
  assert.equal(v.observedFailures.length,1);
  assert.equal(v.state.snapshot.original.input.source,x.original);
  assert.equal(v.state.snapshot.last.input.source,x.updated);
});

test("R4-2K forged query snapshot, failure history, recipe, or control is rejected before adoption",()=>{
  const {adapter:a,x,draft:q,options}=setup();
  a.save(q,x.original);a.refresh(x.updated);a.refresh(x.missing);
  const v=snapshot(a,"unfinished",q);
  for(const change of [
    s=>s.state.snapshot.successfulRefreshes++,
    s=>s.state.snapshot.last.rows[0][2]=9999,
    s=>s.observedFailures.splice(0),
    s=>s.state.operations[1].text=x.original,
    s=>s.state.operations[0].draft.steps.reverse(),
    s=>s.state.snapshot.error="invented error",
    s=>s.state.operations.push({kind:"export",text:x.updated}),
    s=>s.answer="claimed-download",
    s=>s.comparison="unrepresentable",
    s=>s.quizChoices[0]=5,
    s=>s.exportRequested=true
  ]){
    const bad=structuredClone(v);change(bad);
    assert.throws(()=>createQueryStudyAdapter({...options,recovery:bad}));
  }
  assert.equal(a.state("unfinished",q).successfulRefreshes,1);
  assert.equal(a.state("unfinished",q).last.input.source,x.updated);
});

test("R4-2K query transcript and payload limits fail closed without stopping practice",()=>{
  const {adapter:a,x,draft:q,options}=setup();
  a.save(q,x.original);
  for(let n=0;n<QUERY_RECOVERY_OPERATIONS;n++)assert.equal(a.refresh("").ok,false);
  assert.throws(()=>a.checkpoint({text:x.original,draft:q}),/recovery history exceeds/);
  assert.equal(a.state(x.original,q).last.input.source,x.original);
  assert.equal(a.save(q,x.original).ok,true);
  const v=snapshot(a,x.original,q);assert.equal(v.state.operations.length,1);
  assert.doesNotThrow(()=>createQueryStudyAdapter({...options,recovery:v}));
  const big={...v,text:"x".repeat(32768)};assert.throws(()=>validateQueryDraft(big),/bound/);
  const long=structuredClone(v);long.state.operations=Array.from({length:129},()=>({kind:"refresh",text:""}));
  assert.throws(()=>validateQueryDraft(long),/operation limit/);
  assert.doesNotThrow(()=>new Function(queryDraftCode()));
});
