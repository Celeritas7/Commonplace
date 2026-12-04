import {test} from "node:test";
import assert from "node:assert/strict";
import {buildBackupSet,verifyBackupSet} from "../learning-records/backup-format.mjs";
import {blankCoverage,fullRange} from "../learning-records/recovery-capture.mjs";
import {planRecoveryCoverage,validateRecoveryInventory} from "../learning-records/recovery-validation.mjs";
import {scopeKey} from "../learning-records/record-contracts.mjs";
import {sealTypedEvent,adaptLegacyPersonalAssessment} from "../learning-records/typed-events.mjs";
import {preparePersonalCapture} from "../learning-records/personal-source.mjs";
import {personal,otherPersonal,quizRecord,fact,parent,time,legacy} from "./fixtures/excel-learning-typed.mjs";

const captureId="82000000-0000-4000-8000-000000000001";
const setId=n=>"82000000-0000-4000-8000-"+String(n+1).padStart(12,"0");
const guard={signal:new AbortController().signal,assertActive:()=>true};
const check=()=>{};
const sk=scopeKey(personal);
function row(stream,ordinal,key,value){
  return {stream,ordinal,key:JSON.stringify(key),text:JSON.stringify(value)};
}
function capturedCoverage(records){
  const c=blankCoverage();
  for(const stream of ["journal-variants","identity-index","source-metadata","source-text","source-links","journal-checkpoints"])
    c[stream]=fullRange(records.filter(r=>r.stream===stream).length);
  return c;
}
async function fixture(){
  const q=await sealTypedEvent(quizRecord(),personal);
  const q2=await sealTypedEvent({...q.record,payload:{...q.record.payload,
    responses:[{...q.record.payload.responses[0],selected_choice:0},q.record.payload.responses[1]]}},personal);
  const root=await fact(2,"reading-change",true);
  const child=await fact(3,"reading-change",false,[parent(root)]);
  const events=[q,q2,root,child];
  const records=events.map((sealed,i)=>{
    const key=[sk,sealed.record.event_id.toLowerCase(),sealed.digest];
    return row("journal-variants",i+1,key,{key,scope:sk,sequence:i+1,sealed});
  });
  const counts=new Map();
  for(const sealed of events){
    const id=sealed.record.event_id.toLowerCase();
    counts.set(id,(counts.get(id)??0)+1);
  }
  let n=0;
  for(const [eventId,variantCount] of [...counts].sort(([a],[b])=>a.localeCompare(b))){
    const key=[sk,eventId];
    records.push(row("identity-index",++n,key,{key,eventId,variantCount}));
  }
  records.push(row("journal-checkpoints",1,sk,{key:sk,sequence:events.length}));
  return records;
}
async function stage(records,coverage=capturedCoverage(records),n=1){
  const parts=new Map(),items=new Map();
  const set=await buildBackupSet({scope:personal,captureId,exportSetId:setId(n),createdAt:time,
    coverage,records,writePart:(p,raw)=>parts.set(p.index,raw),...guard});
  const verified=await verifyBackupSet({manifestText:set.manifestText,expectedScope:personal,
    readPart:p=>parts.get(p.index),stageRecord:item=>items.set(JSON.stringify([item.manifest_sha256,item.stream,item.ordinal]),item),...guard});
  assert.equal(verified.status,"integrity-verified");
  return {entry:{id:set.manifest_sha256,raw:set.manifestText},items};
}
const reader=items=>locator=>items.get(JSON.stringify([locator.manifestId,locator.stream,locator.ordinal]));
async function qualify(records){
  const s=await stage(records),plan=await planRecoveryCoverage(personal,[s.entry]);
  return validateRecoveryInventory(plan,{read:reader(s.items),check});
}
test("R4-1C3 exact disjoint captured ranges are required; scope, gaps and overlap are refused",async()=>{
  const records=await fixture(),full=capturedCoverage(records),a=blankCoverage();
  a["journal-variants"]={after:0,through:2,upper:4,count:2};
  const b={...full,"journal-variants":{after:2,through:4,upper:4,count:2}};
  const first=await stage(records.slice(0,2),a,1),last=await stage(records.slice(2),b,2);
  await assert.rejects(()=>planRecoveryCoverage(personal,[first.entry]),/coverage|missing/);
  await assert.rejects(()=>planRecoveryCoverage(personal,[last.entry]),/gap|coverage/);
  await assert.rejects(()=>planRecoveryCoverage(otherPersonal,[first.entry,last.entry]),/scope/);
  await assert.rejects(()=>planRecoveryCoverage(personal,[first.entry,first.entry,last.entry]),/Duplicate/);
  const both=await planRecoveryCoverage(personal,[last.entry,first.entry]);
  const combined=new Map([...first.items,...last.items]);
  const v=await validateRecoveryInventory(both,{read:reader(combined),check});
  assert.equal(v.receipts.length,records.length);
  assert.equal(v.totals.collidedIdentities,1);
  assert.equal(v.totals.attemptVariants,2);
  assert.equal(v.totals.factVariants,2);
  assert.equal(v.receipts.filter(r=>r.classification==="collided-variant").length,2);
  assert.equal(v.receipts.filter(r=>r.classification==="learning-fact").length,2);
  assert.equal((await planRecoveryCoverage(personal,[first.entry,last.entry])).selection,both.selection);
  const complete=await stage(records,full,3);
  await assert.rejects(()=>planRecoveryCoverage(personal,[complete.entry,first.entry]),/overlap|gap/);
});

test("R4-1C3 semantic identity/counter/parent mismatches fail even when every outer backup hash is valid",async()=>{
  const original=await fixture();
  const replace=(records,stream,ordinal,change)=>records.map(r=>{
    if(r.stream!==stream||r.ordinal!==ordinal)return r;
    const value=JSON.parse(r.text);change(value);
    return {...r,key:JSON.stringify(value.key),text:JSON.stringify(value)};
  });
  await assert.rejects(()=>qualify(replace(original,"identity-index",1,r=>r.variantCount++)),/identity count/);
  await assert.rejects(()=>qualify(replace(original,"journal-checkpoints",1,r=>r.sequence=99)),/checkpoint/);
  await assert.rejects(()=>qualify(replace(original,"journal-variants",4,r=>r.sequence=5)),/sequence/);
  const orphan=await fact(3,"reading-change",false,[{event_id:"70000000-0000-4000-8000-000000000099",digest:"lr1:sha256:"+"0".repeat(64)}]);
  await assert.rejects(()=>qualify(replace(original,"journal-variants",4,r=>{
    r.sealed=orphan;r.key=[sk,orphan.record.event_id,orphan.digest];
  })),/parent/);
  const stageResult=await stage(original),plan=await planRecoveryCoverage(personal,[stageResult.entry]);
  const altered=new Map(stageResult.items);
  const first=[...altered.keys()][0];
  altered.set(first,{...altered.get(first),text:altered.get(first).text+" "});
  await assert.rejects(()=>validateRecoveryInventory(plan,{read:reader(altered),check}),/digest/);
});

test("R4-1C3 unsupported personal variants are archived without inventing grades or adopting another scope",async()=>{
  const original=await fixture();
  const rows=original.map(r=>{
    if(r.stream!=="journal-variants"||r.ordinal!==1)return r;
    const value=JSON.parse(r.text);
    value.sealed.record.schema_version=99;
    return {...r,text:JSON.stringify(value)};
  });
  const v=await qualify(rows);
  assert.equal(v.totals.unsupportedVariants,1);
  assert.equal(v.totals.attemptVariants,1);
  assert.equal(v.receipts[0].classification,"unsupported-variant-archive");
  const foreign=original.map(r=>{
    if(r.stream!=="journal-variants"||r.ordinal!==1)return r;
    const value=JSON.parse(r.text);value.sealed.record.scope=otherPersonal;
    return {...r,text:JSON.stringify(value)};
  });
  await assert.rejects(()=>qualify(foreign),/scope/);
});

test("R4-1C3 retained legacy provenance verifies the original location and exactly one creation receipt",async()=>{
  const original=legacy(41),raw=JSON.stringify([original,original]);
  const captured=await preparePersonalCapture(personal,{origin:"personal-section1-session",locator:"fixture/legacy",raw});
  const sealed=await adaptLegacyPersonalAssessment(personal,original),eventId=sealed.record.event_id.toLowerCase();
  const variantKey=[sk,eventId,sealed.digest],identityKey=[sk,eventId],sourceKey=[sk,captured.id];
  const {raw:ignored,status:prior,...fields}=captured;
  const meta={key:sourceKey,...fields,status:"complete",cursor:{state:2,attempt:0,ordinal:2},
    counts:{new:1,duplicate:1,collision:0,quarantined:0,empty:0}};
  const link=(ordinal,outcome)=>{
    const key=[sk,captured.id,ordinal];
    return row("source-links",ordinal+1,key,{key,sourceId:captured.id,ordinal,path:"/"+ordinal,outcome,eventId,digest:sealed.digest});
  };
  const rows=[
    row("journal-variants",1,variantKey,{key:variantKey,scope:sk,sequence:1,sealed}),
    row("identity-index",1,identityKey,{key:identityKey,eventId,variantCount:1}),
    row("source-metadata",1,sourceKey,meta),
    {stream:"source-text",ordinal:1,key:JSON.stringify(sourceKey),text:raw},
    link(0,"new"),link(1,"duplicate"),
    row("journal-checkpoints",1,sk,{key:sk,sequence:1})
  ];
  assert.equal((await qualify(rows)).totals.attemptVariants,1);
  const alter=(stream,ordinal,change)=>rows.map(r=>{
    if(r.stream!==stream||r.ordinal!==ordinal)return r;
    const v=JSON.parse(r.text);change(v);return {...r,text:JSON.stringify(v)};
  });
  await assert.rejects(()=>qualify(alter("source-links",1,r=>r.path="/9")),/does not exist/);
  await assert.rejects(()=>qualify(alter("source-links",2,r=>r.path="/0")),/Duplicate recovered source/);
  await assert.rejects(()=>qualify(alter("source-links",2,r=>r.outcome="new")),/creation provenance/);
  await assert.rejects(()=>qualify(rows.map(r=>r.stream==="source-text"?{...r,text:r.text+" "}:r)),/source integrity/);
});
