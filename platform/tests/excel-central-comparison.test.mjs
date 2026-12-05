import {test} from "node:test";
import assert from "node:assert/strict";
import {prepareCentralComparisonToken,verifyCentralComparisonToken,assertCentralComparisonCurrent,
  canonicalCentralSource} from "../learning-records/central-comparison-token.mjs";
import {prepareCentralComparison} from "../learning-records/central-comparison.mjs";
import {fixture,scope,other,attempt,state,id} from "./fixtures/excel-learning-source.mjs";
import {appendCalculation} from "../../Office_work/Excel_study/calculation-history.mjs";

test("R4-3 comparison tokens cover source-sized envelopes and mutations without local revision changes",async()=>{
  const f=await fixture(),row=structuredClone(f.row);
  row.data.history.push(...Array.from({length:100},()=>({value:state([attempt(7)]),conflicts:[]})));
  const token=await prepareCentralComparisonToken(row);
  assert.ok(token.canonical.length>32768);
  assert.equal(assertCentralComparisonCurrent(row,token),true);
  const reordered={data:Object.fromEntries(Object.entries(row.data).reverse()),key:row.key};
  assert.equal(assertCentralComparisonCurrent(reordered,token),true);
  const verified=await verifyCentralComparisonToken(JSON.parse(JSON.stringify(token)));
  assert.equal(assertCentralComparisonCurrent(row,verified),true);
  for(const mutate of [
    r=>{r.data.local_version++;},r=>{r.data.base_revision="2";},
    r=>{r.data.pending.id=id(899);},r=>{r.data.pending.revision="3";},
    r=>{r.data.pending.value.worksheet.formula=" =SUM(B2:B4)";},
    r=>{r.data.base_value.worksheet.values[0]="13";},
    r=>{r.data.conflicts[0].value.worksheet.tool_state={bold:true,fill:true,border:false,copy_used:false};},
    r=>{r.data.history[0].conflicts[0].value.worksheet.attempts.push(attempt(8));},
  ]){
    const changed=structuredClone(row);mutate(changed);
    assert.throws(()=>assertCentralComparisonCurrent(changed,token),e=>e.code==="STALE_CENTRAL_COMPARISON");
  }
  assert.throws(()=>assertCentralComparisonCurrent(row,{...token}),/Verify/);
  await assert.rejects(()=>verifyCentralComparisonToken({...token,row_digest:token.row_digest.replace(/.$/,token.row_digest.endsWith("a")?"b":"a")}),/integrity/);
  await assert.rejects(()=>verifyCentralComparisonToken({...token,local_version:token.local_version+1}),/integrity/);
  await assert.rejects(()=>verifyCentralComparisonToken({...token,canonical:token.canonical+" "}),/integrity/);
});

test("R4-3 source snapshots refuse lossy JSON and do not execute data accessors",()=>{
  let accessed=false;
  const array=[];Object.defineProperty(array,"0",{get(){accessed=true;return 1;},enumerable:true});
  for(const v of [array,{x:undefined},{x:Infinity},{x:-0},{x:new Date()},[,,1],{[Symbol("s")]:1}])
    assert.throws(()=>canonicalCentralSource(v));
  assert.equal(accessed,false);
  const cycle={};cycle.self=cycle;assert.throws(()=>canonicalCentralSource(cycle),/Non-JSON/);
  assert.equal(canonicalCentralSource({z:"\ud800",a:["a",1]}),'{"a":["a",1],"z":"\\ud800"}');
});

function practice(n,activity,values=["12","12","5"],toolState){
  return appendCalculation([],values,"=SUM(B2:B4)",{id:id(n),submittedAt:"2026-12-01T12:00:00.000Z",activity,
    ...(toolState===undefined?{}:{toolState})})[0];
}

test("LR-11 identical cell/formula drafts still show mode/style/copy and distinct attempt evidence",async()=>{
  const common=attempt(1),leftOnly=practice(2,"independent-match-v1"),rightOnly=practice(3,"independent-copy-v1",["12","12","5"],
    {bold:false,fill:false,border:false,copy_used:false});
  const left=state([common,leftOnly]),right=state([common,rightOnly]);
  for(const v of [left,right])v.worksheet.values=["12","12","5"];
  left.worksheet.practice_mode="independent-match-v1";
  left.worksheet.tool_state={bold:true,fill:true,border:false,copy_used:false};
  right.worksheet.practice_mode="independent-copy-v1";
  right.worksheet.tool_state={bold:false,fill:false,border:false,copy_used:true};
  right.completed=false;
  const f=await fixture(scope,{entry:{value:left,conflicts:[{id:id(101),source:"cloud",revision:"2",value:right}]}});
  const comparison=await prepareCentralComparison({scope,binding:f.binding,row:f.row}),diff=await comparison.compare("local",id(101));
  assert.equal(diff.fields.find(x=>x.id==="formula").changed,false);
  assert.equal(diff.fields.find(x=>x.id==="cell-b3").changed,false);
  assert.deepEqual(diff.fields.filter(x=>x.changed).map(x=>x.id),["practice-mode","heading-bold","heading-fill","copy-used","studied"]);
  assert.deepEqual(diff.membership,{shared:1,leftOnly:1,rightOnly:1,collisionIdentities:0,collisionVariants:0,unsupportedLeft:0,unsupportedRight:0});
  const page=await comparison.attemptPage("local",id(101),{limit:2}),tail=await comparison.attemptPage("local",id(101),{after:page.next,limit:2});
  assert.equal(page.complete,false);assert.equal(tail.complete,true);
  const rows=[...page.rows,...tail.rows];
  assert.equal(rows.length,3);assert.equal(rows[1].currentReview.grade.score,4);assert.equal(rows[1].currentReview.grade.max_score,4);
  assert.equal(rows[2].currentReview.grade.score,4);assert.equal(rows[2].currentReview.grade.max_score,5);
  assert.equal(rows[2].currentReview.criteria.at(-1).criterionId,"observed-copy-paste");
  assert.equal(rows[2].currentReview.criteria.at(-1).passed,false);
  assert.ok(rows.every(x=>x.recorded.practiceGrade==="not_recorded"));
  assert.match(comparison.summary.retentionLabel,/all attempts/);
  assert.equal(comparison.alternatives[1].target.material_id,f.binding.material.id);
  assert.equal(comparison.alternatives[1].clientTime,null);
  assert.ok(Object.isFrozen(comparison.alternatives[0].draft.values));
});

test("R4-3 same-ID evidence collisions survive with both variants and are distinct from deliberate resubmission",async()=>{
  const a=attempt(1),b=attempt(1,["13","8","5"]),deliberate=attempt(2);
  const f=await fixture(scope,{entry:{value:state([a,deliberate]),conflicts:[{id:id(101),source:"tab",value:state([b])}]}});
  const c=await prepareCentralComparison({scope,binding:f.binding,row:f.row}),diff=await c.compare("local",id(101)),p=await c.attemptPage("local",id(101));
  assert.deepEqual(diff.membership,{shared:0,leftOnly:2,rightOnly:1,collisionIdentities:1,collisionVariants:2,unsupportedLeft:0,unsupportedRight:0});
  const collision=p.rows.filter(x=>x.collision);
  assert.equal(collision.length,2);assert.equal(new Set(collision.map(x=>x.digest)).size,2);
  assert.ok(collision.every(x=>x.eventId===id(1)&&x.eligibleForRecordedPass===false));
  assert.equal(p.rows.find(x=>x.eventId===id(2)).collision,false);
});

test("R4-3 legacy recorded acceptance is never rewritten by the current evaluator",async()=>{
  const old={...attempt(1),formula:"=S UM(B2:B4)"};delete old.evaluation_version;
  const f=await fixture(scope,{entry:{value:state([old]),conflicts:[{id:id(101),source:"backup",value:state([old])}]}});
  const c=await prepareCentralComparison({scope,binding:f.binding,row:f.row}),p=await c.attemptPage("local",id(101));
  assert.equal(p.rows.length,1);
  assert.equal(p.rows[0].recorded.calculation.accepted,true);assert.equal(p.rows[0].recorded.calculation.result,25);
  assert.equal(p.rows[0].recorded.evaluatorVersion,"legacy-unversioned");
  assert.equal(p.rows[0].currentReview.calculation.accepted,false);assert.equal(p.rows[0].currentReview.calculation.changed,true);
  assert.equal(p.rows[0].evidence.formula,"=S UM(B2:B4)");
});

test("R4-3 unsupported sibling evidence remains visible and does not become a failed attempt",async()=>{
  const f=await fixture(),c=await prepareCentralComparison({scope,binding:f.binding,row:f.row}),p=await c.attemptPage("local",id(101));
  assert.equal(c.alternatives[0].available,false);assert.ok(c.alternatives[0].draft);
  const unsupported=p.rows.filter(x=>x.status==="unsupported");
  assert.equal(unsupported.length,1);assert.match(unsupported[0].retentionLabel,/not counted as a failed/);
  assert.equal(unsupported[0].currentReview.status,"not-comparable");
  assert.equal(p.rows.filter(x=>x.status==="supported").length,3);
  await assert.rejects(()=>c.attemptPage("local",id(101),{limit:26}),/bounds/);
  await assert.rejects(()=>c.attemptPage("local",id(101),{after:999}),/continuation/);
});

test("R4-3 comparison checks exact owner/material/source binding and owner loss across async work",async()=>{
  const f=await fixture();
  await assert.rejects(()=>prepareCentralComparison({scope:other,binding:f.binding,row:f.row}),/key/i);
  const changed=structuredClone(f.row);changed.data.material=id(999);
  await assert.rejects(()=>prepareCentralComparison({scope,binding:f.binding,row:changed}),/identity/);
  let active=true;
  const c=await prepareCentralComparison({scope,binding:f.binding,row:f.row,assertActive:()=>active});
  active=false;await assert.rejects(()=>c.compare("local",id(101)),/inactive/);
  await assert.rejects(()=>c.attemptPage("local",id(101)),/inactive/);
});

test("R4-3 comparison includes owner-wide journal collisions and retries a changing append checkpoint",async()=>{
  const f=await fixture(scope,{entry:{value:state([attempt(1)]),conflicts:[{id:id(101),source:"tab",value:state([attempt(1)])}]}});
  let reads=0;
  const journal={scope,readPage:async()=>({upper:++reads===1?1:2}),readIdentity:async()=>({collision:true,variantCount:2})};
  const c=await prepareCentralComparison({scope,binding:f.binding,row:f.row,journal}),d=await c.compare("local",id(101));
  assert.equal(d.journalUpper,2);assert.equal(reads,4);assert.equal(d.membership.shared,1);assert.equal(d.membership.collisionIdentities,1);
  assert.match(d.collisionCoverage,/Retained journal/);
});
