import {test} from "node:test";
import assert from "node:assert/strict";
import {canonicalRecordJSON,recordDigest,adaptLegacyAssignedAttempt,scopeKey} from "../learning-records/record-contracts.mjs";
import {sealTypedEvent} from "../learning-records/typed-events.mjs";
import {verifyCentralTransportEvent,verifyCentralReceipt,verifyCentralAppendResponse,verifyCentralAuthorization,
  finalizeCentralReadPage,verifyCentralReadResponse,verifyCentralReadPage,prepareCentralAppend,verifyCentralAppendRow,
  prepareCentralStream,verifyCentralStreamRow,verifyCentralDiscoveryRow,centralCursor,centralTransportBytes} from "../learning-records/central-transport-contract.mjs";
import {centralSubmissionFixture,bridgeTime} from "./fixtures/excel-central-bridge.mjs";
import {transportAuthorization,transportReceipt,transportResult,transportPage,transportTime} from "./fixtures/excel-central-transport.mjs";
import {other,attempt,id} from "./fixtures/excel-learning-source.mjs";
import {buildBackupSet,verifyBackupSet,STREAMS} from "../learning-records/backup-format.mjs";
import {blankCoverage,fullRange} from "../learning-records/recovery-capture.mjs";
import {planRecoveryCoverage,validateRecoveryInventory} from "../learning-records/recovery-validation.mjs";

test("R4-4 transport accepts only exact current central native/legacy contracts and preserves canonical bytes",async()=>{
  const f=await centralSubmissionFixture();
  const native=await verifyCentralTransportEvent(f.scope,f.event);
  assert.equal(native.canonical_record,canonicalRecordJSON(f.event.record));
  assert.ok(Object.isFrozen(native.sealed.record.payload.evidence.values));
  const legacy=await adaptLegacyAssignedAttempt({...f.binding,scope:f.scope,originalProgressIdentity:f.row.data.identity.id,attempt:attempt(77)});
  assert.equal((await verifyCentralTransportEvent(f.scope,legacy)).sealed.digest,legacy.digest);
  await assert.rejects(()=>verifyCentralTransportEvent(other,f.event),/scope/);
  const edited=structuredClone(f.event);edited.record.payload.evidence.values[0]="99";
  await assert.rejects(()=>verifyCentralTransportEvent(f.scope,edited),/digest/);
  for(const bad of ["-1","01",1,"9223372036854775808","0.1"])assert.throws(()=>centralCursor(bad));
  assert.equal(centralCursor("9223372036854775807"),"9223372036854775807");
});

test("R4-4 receipts and responses bind owner, namespace, exact target, event bytes and durable cursor",async()=>{
  const f=await centralSubmissionFixture(),receipt=transportReceipt(f.event);
  assert.deepEqual(await verifyCentralReceipt(f.scope,receipt,{event:f.event}),receipt);
  const response=transportResult(f.event);
  assert.deepEqual(await verifyCentralAppendResponse(f.scope,{event:f.event,response}),response);
  for(const modify of [r=>{r.owner_id=other.owner_id;},r=>{r.namespace="foreign";},r=>{r.event_id=id(888);},
    r=>{r.digest="lr1:sha256:"+"0".repeat(64);},r=>{r.cursor="0";},r=>{r.target.material_version++;},r=>{r.accepted_at="today";}]){
    const bad=structuredClone(receipt);modify(bad);await assert.rejects(()=>verifyCentralReceipt(f.scope,bad,{event:f.event}));
  }
  const collision=transportResult(f.event,{status:"collision",reason:"identity_collision",existing:{event_id:f.event.record.event_id,digest:"lr1:sha256:"+"f".repeat(64)}});
  assert.deepEqual(await verifyCentralAppendResponse(f.scope,{event:f.event,response:collision}),collision);
  const leak=structuredClone(collision);leak.existing.target=receipt.target;
  await assert.rejects(()=>verifyCentralAppendResponse(f.scope,{event:f.event,response:leak}),/fields/);
  const wrong=structuredClone(response);wrong.request_digest="lr1:sha256:"+"0".repeat(64);
  await assert.rejects(()=>verifyCentralAppendResponse(f.scope,{event:f.event,response:wrong}),/frozen intent/);
});

test("R4-4 successful read pages verify exact bytes, contiguous cursors and explicit captured upper",async()=>{
  const f=await centralSubmissionFixture(),g=await centralSubmissionFixture({eventNumber:502}),auth=transportAuthorization(f.event);
  const page=transportPage([f.event],{upper:"2",complete:false});
  const first=await verifyCentralReadResponse(f.scope,{target:f.event.record.target,authorization:null,page});
  assert.equal(page.bytes,centralTransportBytes(page));
  assert.equal(first.rows[0].canonical_record,canonicalRecordJSON(f.event.record));
  const checkpoint=await prepareCentralStream({scope:f.scope,target:f.event.record.target,authorization:auth,page,
    pageDigest:first.page_digest,updatedAt:transportTime});
  const last=transportPage([g.event],{after:"1",upper:"2"});
  assert.equal((await verifyCentralReadPage(f.scope,{target:f.event.record.target,authorization:auth,expected:checkpoint,page:last})).rows.length,1);
  for(const modify of [p=>{p.next="2";},p=>{p.upper="3";p.complete=true;},p=>{p.rows=[];},
    p=>{p.rows[0].receipt.cursor="2";},p=>{p.complete=true;},p=>{p.rows[0].canonical_record=" "+p.rows[0].canonical_record;}]){
    const bad=structuredClone(page);modify(bad);
    await assert.rejects(()=>verifyCentralReadPage(f.scope,{target:f.event.record.target,authorization:auth,page:finalizeCentralReadPage(bad)}));
  }
  const byteLie=structuredClone(page);byteLie.bytes--;
  await assert.rejects(()=>verifyCentralReadPage(f.scope,{target:f.event.record.target,authorization:auth,page:byteLie}),/byte bound/);
  const empty=transportPage([],{event:f.event,after:"1",upper:"2",complete:false});
  await assert.rejects(()=>verifyCentralReadResponse(f.scope,{target:f.event.record.target,authorization:auth,after:"1",upper:"2",page:empty}),/incomplete progress/);
  const variant=await centralSubmissionFixture({values:["99","8","5"]}),duplicateIdentity=transportPage([f.event,variant.event]);
  await assert.rejects(()=>verifyCentralReadResponse(f.scope,{target:f.event.record.target,authorization:auth,page:duplicateIdentity}),/missing, reordered/);
});

test("R4-4 changed authorization is explicit and old-context pages never advance a new checkpoint",async()=>{
  const f=await centralSubmissionFixture(),auth=transportAuthorization(f.event),renewed=transportAuthorization(f.event,"b".repeat(64));
  const changed=transportPage([],{event:f.event,authorization:renewed,status:"authorization_changed",upper:null,complete:false});
  await assert.rejects(()=>verifyCentralReadResponse(f.scope,{target:f.event.record.target,authorization:auth,page:changed}),error=>
    error.code==="CENTRAL_AUTHORIZATION_CHANGED"&&error.authorization.revision===renewed.revision&&error.page.bytes===changed.bytes);
  await assert.rejects(()=>verifyCentralReadResponse(f.scope,{target:f.event.record.target,authorization:null,after:"1",page:changed}),/start at zero/);
  assert.throws(()=>verifyCentralAuthorization(other,auth),/mismatch/);
  const page=transportPage([f.event],{authorization:renewed});
  await assert.rejects(()=>verifyCentralReadResponse(f.scope,{target:f.event.record.target,authorization:auth,page}),/context mismatch/);
});

test("R4-4 frozen append rows validate exact event linkage, origins, retained denials and immutable receipt bodies",async()=>{
  const f=await centralSubmissionFixture(),pending=await prepareCentralAppend({scope:f.scope,event:f.event,retainedAt:bridgeTime});
  const denial=transportResult(f.event,{status:"rejected",reason:"material_revoked"});
  const denied={...pending.row,status:"denied",response:denial,denials:[denial],settled_at:transportTime};
  assert.equal((await verifyCentralAppendRow(f.scope,denied,{event:f.event})).denials[0].reason,"material_revoked");
  const retry={...denied,status:"pending",response:null,settled_at:null};
  assert.equal((await verifyCentralAppendRow(f.scope,retry,{event:f.event})).denials.length,1);
  const downloaded=await prepareCentralAppend({scope:f.scope,event:f.event,origin:"download",receipt:transportReceipt(f.event)});
  assert.equal(downloaded.row.status,"accepted");
  for(const change of [r=>{r.origin="download";},r=>{r.canonical_record+=" ";},r=>{r.key[2]=id(999);},
    r=>{r.target.material_version++;},r=>{r.scope_key="foreign";}]){
    const bad=structuredClone(pending.row);change(bad);await assert.rejects(()=>verifyCentralAppendRow(f.scope,bad,{event:f.event}));
  }
  await assert.rejects(()=>verifyCentralAppendRow(f.scope,{...denied,denials:[]}),/settlement/);
  await assert.rejects(()=>verifyCentralAppendRow(f.scope,{...denied,denials:[denial,denial]}),/denial evidence/);
});

async function recoveredFixture(){
  const f=await centralSubmissionFixture(),event=await adaptLegacyAssignedAttempt({...f.binding,scope:f.scope,
    originalProgressIdentity:f.row.data.identity.id,attempt:attempt(73)}),sk=scopeKey(f.scope),eid=event.record.event_id,
    append=(await prepareCentralAppend({scope:f.scope,event,origin:"download",receipt:transportReceipt(event),retainedAt:transportTime})).row,
    page=transportPage([event]),verified=await verifyCentralReadResponse(f.scope,{target:event.record.target,authorization:null,page}),
    stream=await prepareCentralStream({scope:f.scope,target:event.record.target,authorization:page.authorization,page,pageDigest:verified.page_digest,updatedAt:transportTime});
  const raw=(stream,ordinal,key,row)=>({stream,ordinal,key:JSON.stringify(key),text:JSON.stringify(row)});
  const records=[raw("journal-variants",1,[sk,eid,event.digest],{key:[sk,eid,event.digest],scope:sk,sequence:1,sealed:event,retained_at:transportTime}),
    raw("identity-index",1,[sk,eid],{key:[sk,eid],eventId:eid,variantCount:1}),
    raw("journal-checkpoints",1,sk,{key:sk,sequence:1,central_append_count:1,central_stream_count:1}),
    raw("delivery-metadata",1,append.key,append),raw("delivery-metadata",2,stream.key,stream)];
  const coverage=blankCoverage();
  for(const name of ["journal-variants","identity-index","source-metadata","source-text","source-links","journal-checkpoints","legacy-study","delivery-metadata"])
    coverage[name]=fullRange(records.filter(r=>r.stream===name).length);
  return {scope:f.scope,event,records,coverage};
}
async function qualify(f){
  const guard={signal:new AbortController().signal,assertActive:()=>true},parts=new Map(),items=new Map();
  const set=await buildBackupSet({scope:f.scope,captureId:id(700),exportSetId:id(701),createdAt:transportTime,coverage:f.coverage,
    records:STREAMS.flatMap(s=>f.records.filter(r=>r.stream===s)),writePart:(p,raw)=>parts.set(p.index,raw),...guard});
  await verifyBackupSet({manifestText:set.manifestText,expectedScope:f.scope,readPart:p=>parts.get(p.index),
    stageRecord:item=>items.set(JSON.stringify([item.stream,item.ordinal]),item),...guard});
  const plan=await planRecoveryCoverage(f.scope,[{id:set.manifest_sha256,raw:set.manifestText}]);
  return validateRecoveryInventory(plan,{read:loc=>items.get(JSON.stringify([loc.stream,loc.ordinal])),authorize:()=>true,check:()=>{}});
}
test("R4-4 recovery retains downloaded legacy evidence with exact receipt provenance and inert transport rows",async()=>{
  const f=await recoveredFixture(),valid=await qualify(f);
  assert.deepEqual(valid.receipts.filter(r=>r.stream==="delivery-metadata").map(r=>r.classification),["central-append-alternative","central-stream-alternative"]);
  assert.equal(valid.totals.attemptVariants,1);
  for(const mutate of [r=>{r.response.receipt.digest="lr1:sha256:"+"f".repeat(64);},r=>{r.response.receipt.target.material_version++;}]){
    const bad=structuredClone(f),row=JSON.parse(bad.records[3].text);mutate(row);bad.records[3].text=JSON.stringify(row);
    await assert.rejects(()=>qualify(bad));
  }
  const missing=structuredClone(f);missing.records.pop();missing.coverage["delivery-metadata"]=fullRange(1);
  await assert.rejects(()=>qualify(missing),/delivery count/);
  const gap=structuredClone(f),app=JSON.parse(gap.records[3].text);app.response.receipt.cursor="2";gap.records[3].text=JSON.stringify(app);
  await assert.rejects(()=>qualify(gap),/gap/);
  const pending=structuredClone(f),row=JSON.parse(pending.records[3].text);
  Object.assign(row,{origin:"local",status:"pending",accepted_event_id:null,response:null,settled_at:null});pending.records[3].text=JSON.stringify(row);
  pending.records.pop();pending.coverage["delivery-metadata"]=fullRange(1);
  const counter=JSON.parse(pending.records[2].text);delete counter.central_stream_count;pending.records[2].text=JSON.stringify(counter);
  await assert.rejects(()=>qualify(pending),/source provenance/);
});

test("R4-4 recovery binds retry and unfinished discovery cursors to retained exact variants and source links",async()=>{
  const f=await recoveredFixture(),sk=scopeKey(f.scope),target=f.event.record.target,targetKey=canonicalRecordJSON(target),
    pointer={event_id:f.event.record.event_id,digest:f.event.digest};
  const replace=row=>{
    const changed=structuredClone(f);
    changed.records[4]={...changed.records[4],key:JSON.stringify(row.key),text:JSON.stringify(row)};
    return changed;
  };
  const retry={key:[sk,"retry",targetKey],type:"central-retry",version:1,scope:f.scope,target,target_key:targetKey,
    after:pointer,updated_at:transportTime};
  assert.equal((await qualify(replace(retry))).receipts.at(-1).classification,"central-stream-alternative");
  await assert.rejects(()=>qualify(replace({...retry,after:{...pointer,event_id:id(999)}})),/retry cursor.*frozen intent/);
  const discovery={key:[sk,"discovery",targetKey],type:"central-discovery",version:1,scope:f.scope,target,target_key:targetKey,
    after:0,upper:1,complete:false,pending:{sequence:1,...pointer,after:null},updated_at:transportTime};
  assert.equal((await qualify(replace(discovery))).receipts.at(-1).classification,"central-stream-alternative");
  await assert.rejects(()=>qualify(replace({...discovery,pending:{...discovery.pending,
    after:{source_id:"lr1:sha256:"+"0".repeat(64),ordinal:0}}})),/source evidence/);
});
