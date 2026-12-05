import {test} from "node:test";
import assert from "node:assert/strict";
import {prepareCentralBridgeSubmission,verifyCentralBridgeRow,centralDraftDigest,
  sameCentralBridgeIntent,centralBridgeSummary,validateCentralBridgeSourceKey} from "../learning-records/central-bridge-contract.mjs";
import {assertCentralComparisonCurrent,prepareCentralComparisonToken} from "../learning-records/central-comparison-token.mjs";
import {centralSubmissionFixture,bridgeTime} from "./fixtures/excel-central-bridge.mjs";
import {other,id} from "./fixtures/excel-learning-source.mjs";
import {personal} from "./fixtures/excel-learning-typed.mjs";
import {buildBackupSet,verifyBackupSet,STREAMS} from "../learning-records/backup-format.mjs";
import {blankCoverage,fullRange} from "../learning-records/recovery-capture.mjs";
import {planRecoveryCoverage,validateRecoveryInventory} from "../learning-records/recovery-validation.mjs";
import {scopeKey} from "../learning-records/record-contracts.mjs";

async function prepared(options){
  const f=await centralSubmissionFixture(options);
  return {...f,...await prepareCentralBridgeSubmission({scope:f.scope,event:f.event,bridge:f.bridge,retainedAt:bridgeTime})};
}
test("R4-3 a bridge freezes the exact event, original U8 source and v1 draft; its verified token remains usable in CAS",async()=>{
  const f=await centralSubmissionFixture();
  const ready=await prepareCentralBridgeSubmission({...f,retainedAt:bridgeTime});
  f.bridge.candidate.worksheet.values[0]="999";
  assert.deepEqual(ready.row.candidate.worksheet.values,["12","8","5"]);
  assert.equal(ready.row.candidate_digest,await centralDraftDigest(ready.row.candidate));
  assert.equal(assertCentralComparisonCurrent(f.row,ready.row.expected),true);
  const verified=await verifyCentralBridgeRow(f.scope,JSON.parse(JSON.stringify(ready.row)),{event:f.event});
  assert.equal(assertCentralComparisonCurrent(f.row,verified.expected),true);
  assert.ok(sameCentralBridgeIntent(ready.row,{...verified,status:"retained",settled_at:bridgeTime}));
  assert.equal(centralBridgeSummary(verified).status,"pending");
  assert.equal(Object.hasOwn(centralBridgeSummary(verified),"expected"),false);
  assert.ok(Object.isFrozen(verified.candidate.worksheet.values));
  assert.equal(validateCentralBridgeSourceKey(f.scope,f.bridge.source_key),f.bridge.source_key);
  assert.throws(()=>validateCentralBridgeSourceKey(other,f.bridge.source_key),/owner/);
  assert.throws(()=>validateCentralBridgeSourceKey(f.scope,f.bridge.source_key.replace("progress","note")),/progress/);
  assert.throws(()=>validateCentralBridgeSourceKey(f.scope,{}),/source key/);
});

test("R4-3 bridge validation refuses foreign scope, source/material mismatches and mutations outside the submitted worksheet",async()=>{
  const f=await centralSubmissionFixture();
  const changes=[
    b=>{b.source_key+="foreign";},
    b=>{b.candidate.completed=!b.candidate.completed;},
    b=>{b.candidate.responses=[0];},
    b=>{b.candidate.worksheet.values[0]="99";},
    b=>{b.candidate.worksheet.formula=" =SUM(B2:B4)";},
    b=>{b.candidate.worksheet.practice_mode="guided-sum-v1";},
    b=>{b.candidate.worksheet.attempts=[];},
    b=>{delete b.candidate.worksheet.attempts;}
  ];
  for(const change of changes){
    const bridge=structuredClone(f.bridge);change(bridge);
    await assert.rejects(()=>prepareCentralBridgeSubmission({scope:f.scope,event:f.event,bridge}));
  }
  await assert.rejects(()=>prepareCentralBridgeSubmission({scope:other,event:f.event,bridge:f.bridge}),/scope/);
  await assert.rejects(()=>prepareCentralBridgeSubmission({scope:personal,event:f.event,bridge:f.bridge}),/central/);
  const foreign=structuredClone(f.row);foreign.data.material=id(999);
  const foreignExpected=await prepareCentralComparisonToken(foreign);
  await assert.rejects(()=>prepareCentralBridgeSubmission({scope:f.scope,event:f.event,
    bridge:{...f.bridge,expected:foreignExpected}}),/material/);
});

test("R4-3 absent legacy history is preserved distinctly from an empty list and tool evidence is bound",async()=>{
  const f=await centralSubmissionFixture();
  delete f.row.data.value.worksheet.attempts;delete f.bridge.candidate.worksheet.attempts;
  f.bridge.expected=await prepareCentralComparisonToken(f.row);
  await prepareCentralBridgeSubmission(f);
  f.bridge.candidate.worksheet.attempts=[];
  await assert.rejects(()=>prepareCentralBridgeSubmission(f),/legacy attempt/);
  const tools=await centralSubmissionFixture({activity:"independent-copy-v1",
    values:["12","12","5"],toolState:{bold:false,fill:false,border:false,copy_used:true}});
  const valid=await prepareCentralBridgeSubmission(tools);
  const altered=structuredClone(valid.row);altered.candidate.worksheet.tool_state.copy_used=false;
  await assert.rejects(()=>verifyCentralBridgeRow(tools.scope,altered,{event:tools.event}),/evidence/);
});

test("R4-3 retained bridge digests, event linkage and settlement metadata are verified before reuse",async()=>{
  const f=await prepared();
  for(const change of [r=>{r.candidate_digest="central-draft-v1:sha256:"+"0".repeat(64);},
    r=>{r.event_id=id(999);},r=>{r.expected.row_digest="central-u8-v1:sha256:"+"0".repeat(64);},
    r=>{r.status="synced";},r=>{r.settled_at=bridgeTime;},r=>{r.status="complete";}]){
    const row=structuredClone(f.row);change(row);
    await assert.rejects(()=>verifyCentralBridgeRow(f.scope,row,{event:f.event}));
  }
  const settled=await verifyCentralBridgeRow(f.scope,{...f.row,status:"retained",settled_at:bridgeTime},{event:f.event});
  assert.equal(settled.status,"retained");
});

const guard={signal:new AbortController().signal,assertActive:()=>true};
async function recoveryFixture(){
  const f=await prepared(),sk=scopeKey(f.scope),eventId=f.event.record.event_id.toLowerCase();
  const raw=(stream,ordinal,key,value)=>({stream,ordinal,key:JSON.stringify(key),text:JSON.stringify(value)});
  const records=[
    raw("journal-variants",1,[sk,eventId,f.event.digest],{key:[sk,eventId,f.event.digest],scope:sk,sequence:1,sealed:f.event,retained_at:bridgeTime}),
    raw("identity-index",1,[sk,eventId],{key:[sk,eventId],eventId,variantCount:1}),
    raw("journal-checkpoints",1,sk,{key:sk,sequence:1,central_bridge_count:1}),
    raw("delivery-metadata",1,f.row.key,f.row)
  ];
  const coverage=blankCoverage();
  for(const stream of ["journal-variants","identity-index","source-metadata","source-text","source-links","journal-checkpoints","legacy-study","delivery-metadata"])
    coverage[stream]=fullRange(records.filter(r=>r.stream===stream).length);
  return {...f,records:STREAMS.flatMap(s=>records.filter(r=>r.stream===s)),coverage};
}
async function qualify(f,{records=f.records,coverage=f.coverage,authorize=()=>true}={}){
  const parts=new Map(),items=new Map();
  const set=await buildBackupSet({scope:f.scope,captureId:"83000000-0000-4000-8000-000000000001",
    exportSetId:"83000000-0000-4000-8000-000000000002",createdAt:bridgeTime,coverage,records,
    writePart:(p,raw)=>parts.set(p.index,raw),...guard});
  await verifyBackupSet({manifestText:set.manifestText,expectedScope:f.scope,readPart:p=>parts.get(p.index),
    stageRecord:item=>items.set(JSON.stringify([item.stream,item.ordinal]),item),...guard});
  const plan=await planRecoveryCoverage(f.scope,[{id:set.manifest_sha256,raw:set.manifestText}]);
  return validateRecoveryInventory(plan,{read:loc=>items.get(JSON.stringify([loc.stream,loc.ordinal])),authorize,check:()=>{}});
}
test("R4-3 complete recovery retains draft bridges as inert evidence and requires their captured count and event",async()=>{
  const f=await recoveryFixture(),result=await qualify(f);
  assert.equal(result.receipts.find(r=>r.stream==="delivery-metadata").classification,"central-draft-alternative");
  assert.equal(result.receipts.find(r=>r.stream==="delivery-metadata").access.material_id,f.event.record.target.material_id);
  await assert.rejects(()=>qualify(f,{authorize:()=>false}),/authorized/);
  await assert.rejects(()=>qualify(f,{records:f.records.filter(r=>r.stream!=="delivery-metadata"),
    coverage:{...f.coverage,"delivery-metadata":null}}),/bridge backup coverage/);
  const missingMarker=f.records.map(r=>{
    if(r.stream!=="journal-checkpoints")return r;
    const value=JSON.parse(r.text);delete value.central_bridge_count;
    return {...r,text:JSON.stringify(value)};
  });
  await assert.rejects(()=>qualify(f,{records:missingMarker}),/bridge count/);
  const corrupt=f.records.map(r=>{
    if(r.stream!=="delivery-metadata")return r;
    const value=JSON.parse(r.text);value.candidate.worksheet.values[0]="999";
    return {...r,text:JSON.stringify(value)};
  });
  await assert.rejects(()=>qualify(f,{records:corrupt}),/evidence/);
  const wrongEvent=f.records.map(r=>{
    if(r.stream!=="delivery-metadata")return r;
    const value=JSON.parse(r.text);value.event_id=id(888);value.key[1]=id(888);
    return {...r,key:JSON.stringify(value.key),text:JSON.stringify(value)};
  });
  await assert.rejects(()=>qualify(f,{records:wrongEvent}),/missing its submitted attempt/);
});
