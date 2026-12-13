import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {prepareLegacyCapture,bindLegacySource,planLegacyChunk,firstCursor,
  verifyCapturedRaw, SOURCE_BYTES} from "../learning-records/legacy-source.mjs";
import {journalDatabaseName} from "../learning-records/companion-store.mjs";
import {fixture,scope,other,id,attempt,state} from "./fixtures/excel-learning-source.mjs";

test("R4-1B1 exact source capture and reformatting retain bytes and distinct provenance",async()=>{
  const f=await fixture(), a=await prepareLegacyCapture(scope,f.capture);
  assert.equal(a.raw,f.capture.raw);
  assert.equal(a.rawBytes,Buffer.byteLength(a.raw));
  assert.equal(a.rawDigest,"source-utf8-v1:sha256:"+createHash("sha256").update(a.raw).digest("hex"));
  await verifyCapturedRaw(a.raw,a);
  await assert.rejects(()=>verifyCapturedRaw(a.raw+" ",a),/integrity/);
  const pretty=await prepareLegacyCapture(scope,{...f.capture,raw:JSON.stringify(f.row,null,2)});
  assert.notEqual(a.id,pretty.id);
  assert.notEqual(a.rawDigest,pretty.rawDigest);
  assert.equal(a.bindingDigest,pretty.bindingDigest);
  const differentLocator=await prepareLegacyCapture(scope,{...f.capture,locator:"synthetic:another-location"});
  assert.notEqual(a.id,differentLocator.id);
  assert.equal(a.rawDigest,differentLocator.rawDigest);
  assert.equal((await prepareLegacyCapture(scope,f.capture)).id,a.id);
});

test("R4-1B1 refuses source, account, target and version mismatch without adopting it",async()=>{
  const f=await fixture();
  await assert.rejects(()=>prepareLegacyCapture(other,f.capture),/source key/i);
  await assert.rejects(()=>prepareLegacyCapture(scope,{...f.capture,raw:JSON.stringify({...f.row,data:{...f.row.data,owner:other.owner_id}})}),/owner/);
  await assert.rejects(()=>prepareLegacyCapture(scope,{...f.capture,raw:JSON.stringify({...f.row,key:"wrong"})}),/row key/);
  await assert.rejects(()=>prepareLegacyCapture(scope,{...f.capture,raw:JSON.stringify({...f.row,data:{...f.row.data,material:id(90)}})}),/material/);
  const a=await prepareLegacyCapture(scope,f.capture);
  const changed=await bindLegacySource(scope,{...f.binding,material:{...f.binding.material,version:2}});
  await assert.rejects(()=>planLegacyChunk(a.raw,{...a,cursor:firstCursor()},changed),/association/);
  await assert.rejects(()=>prepareLegacyCapture(scope,{...f.capture,origin:"v1-backup-record",raw:"{"}),/Unverified backup/);
  assert.notEqual(journalDatabaseName(scope),journalDatabaseName({kind:"personal",installation_id:scope.owner_id}));
  assert.notEqual(journalDatabaseName(scope),journalDatabaseName({kind:"sample",namespace:scope.namespace,workspace_id:scope.owner_id}));
  assert.equal(journalDatabaseName(scope),journalDatabaseName(other));
});

test("R4-1B1 bounded chunk scanner preserves current, pending, base, conflict and archived alternatives",async()=>{
  const f=await fixture(), capture=await prepareLegacyCapture(scope,f.capture), bound=await bindLegacySource(scope,f.binding);
  let cursor=firstCursor(), done=false, items=[];
  while(!done){
    const step=await planLegacyChunk(capture.raw,{...capture,cursor},bound,{limit:2});
    assert.ok(step.items.length<=2);
    items.push(...step.items);cursor=step.cursor;done=step.done;
  }
  assert.deepEqual(items.map(x=>x.ordinal),Array.from({length:10},(_,i)=>i));
  assert.deepEqual(items.map(x=>x.path),[
    "/value/worksheet/attempts/0","/value/worksheet/attempts/1","/value/worksheet/attempts/2",
    "/pending/value/worksheet/attempts/0","/pending/value/worksheet/attempts/1",
    "/base_value/worksheet/attempts/0","/conflicts/0/value/worksheet/attempts/0",
    "/history/0/value/worksheet/attempts/0","/history/0/conflicts/0/value/worksheet/attempts/0",
    "/history/0/conflicts/1/value"
  ]);
  assert.equal(items.filter(x=>x.outcome==="quarantined").length,2);
  assert.equal(items.filter(x=>x.outcome==="attempt").length,8);
  assert.equal(items[0].sealed.digest,items[3].sealed.digest);
  assert.equal(items[0].sealed.digest,items[5].sealed.digest);
  assert.equal(items[0].sealed.record.event_id,items[6].sealed.record.event_id);
  assert.notEqual(items[0].sealed.digest,items[6].sealed.digest);
  assert.notEqual(items[0].sealed.record.event_id,items[1].sealed.record.event_id);
  assert.equal(items[0].sealed.record.recorded_outcome.practice_grade,"not_recorded");
  assert.equal(cursor.ordinal,10);
  assert.equal(capture.raw,f.capture.raw);
});

test("R4-1B1 malformed or oversized legacy evidence is not clipped or turned into a grade",async()=>{
  const f=await fixture(),bound=await bindLegacySource(scope,f.binding);
  for(const raw of ["{",JSON.stringify({...f.row,data:{...f.row.data,value:state(Array.from({length:41},(_,i)=>attempt(i+1))),pending:null,base_value:null,conflicts:[],history:[]}})]){
    const c=await prepareLegacyCapture(scope,{...f.capture,raw});
    const step=await planLegacyChunk(raw,{...c,cursor:firstCursor()},bound);
    assert.ok(step.done);
    assert.equal(step.items.length,1);
    assert.equal(step.items[0].outcome,"quarantined");
    assert.equal(c.raw,raw);
  }
  await assert.rejects(()=>prepareLegacyCapture(scope,{...f.capture,raw:"x".repeat(SOURCE_BYTES+1)}),/capture bound/);
  await assert.rejects(()=>prepareLegacyCapture(scope,{...f.capture,raw:"\ud800"}),/losslessly/);
});

test("R4-1B1 backup-record slice is inert, keeps raw revision metadata and produces the same attempt IDs",async()=>{
  const f=await fixture(),a=await prepareLegacyCapture(scope,f.capture),b=await prepareLegacyCapture(scope,{...f.capture,origin:"v1-backup-record",locator:"fictional-backup/record/0",raw:JSON.stringify(f.row.data)});
  const bound=await bindLegacySource(scope,f.binding);
  const first=await planLegacyChunk(a.raw,{...a,cursor:firstCursor()},bound), second=await planLegacyChunk(b.raw,{...b,cursor:firstCursor()},bound);
  assert.notEqual(a.id,b.id);
  assert.deepEqual(first.items,second.items);
  assert.equal(JSON.parse(b.raw).pending.revision,"0");
  assert.equal(JSON.parse(b.raw).pending.id,id(100));
});
