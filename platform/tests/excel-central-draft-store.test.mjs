import {test} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {openCentralDraftStore} from "../learning-records/central-draft-store.mjs";
import {prepareCentralComparisonToken,canonicalCentralSource} from "../learning-records/central-comparison-token.mjs";
import {prepareCentralComparison} from "../learning-records/central-comparison.mjs";
import {bindLegacySource,SOURCE_BYTES} from "../learning-records/legacy-source.mjs";
import {memoryDatabase} from "./offline-support.mjs";
import {fixture,scope,other,attempt,state,id} from "./fixtures/excel-learning-source.mjs";
const bridgeIdentity={event_id:id(901),digest:"lr1:sha256:"+"a".repeat(64)};

async function setup(entry={}){
  const f=await fixture(scope,{entry:{value:state([attempt(1),attempt(2)]),...entry}}),db=memoryDatabase();
  await db.put("study",f.row.key,f.row.data);
  const binding=await bindLegacySource(scope,f.binding),material={...binding.material,
    payload:{section_id:"office.excel",content:{format:"bundle",bundle:binding.bundle}}};
  let active=true,hook=()=>{};
  const wrapped={...db,update:async(...args)=>{hook();return db.update(...args);}};
  const options={db:wrapped,scope,binding,material,assertActive:()=>active};
  const draft=await openCentralDraftStore(options);
  return {...f,db,draft,options,stop:()=>{active=false;},beforeUpdate:fn=>{hook=fn;}};
}

test("LR-11 draft choice refuses pending/base/history updates even when local_version stays unchanged",async()=>{
  for(const mutate of [
    d=>{d.pending.id=id(701);},d=>{d.pending.revision="7";},
    d=>{d.pending.value.worksheet.formula=" =SUM(B2:B4)";},
    d=>{d.base_value.worksheet.values[0]="99";},
    d=>{d.history.push({value:state([attempt(8)]),conflicts:[]});},
    d=>{d.conflicts[0].value.worksheet.tool_state={bold:true,fill:false,border:false,copy_used:false};}
  ]){
    const f=await setup(),token=await prepareCentralComparisonToken(await f.draft.read());
    await f.db.update("study",f.row.key,d=>{mutate(d);return d;});
    const before=await f.db.get("study",f.row.key);
    await assert.rejects(()=>f.draft.resolve("local",token),e=>e.code==="STALE_CENTRAL_COMPARISON");
    assert.deepEqual(await f.db.get("study",f.row.key),before);
  }
});

test("R4-3 choosing a cloud or local worksheet keeps the original pending operation and archives all alternatives",async()=>{
  for(const choice of ["local",id(201)]){
    const cloud=state([attempt(11)]);cloud.worksheet.values=["20","8","5"];
    const f=await setup({conflicts:[{id:id(201),source:"cloud",revision:"9",value:cloud},
      {id:id(202),source:"tab",value:state([attempt(12)])}]}),before=structuredClone(f.row.data);
    const token=await prepareCentralComparisonToken(await f.draft.read()),chosen=await f.draft.resolve(choice,token);
    assert.deepEqual(chosen.data.pending,before.pending);
    assert.equal(chosen.data.base_revision,"9");assert.deepEqual(chosen.data.base_value,cloud);
    assert.equal(chosen.data.local_version,before.local_version+1);assert.deepEqual(chosen.data.conflicts,[]);
    assert.deepEqual(chosen.data.history.at(-1),{value:before.value,conflicts:before.conflicts});
    assert.deepEqual(chosen.data.history.slice(0,-1),before.history);
    assert.deepEqual(chosen.data.value,choice==="local"?before.value:cloud);
    assert.equal(chosen.data.dirty,choice==="local");
  }
});

test("LR-02 bridge replay recognizes the exact already-applied candidate after a lost completion update",async()=>{
  const f=await setup({conflicts:[]}),before=await f.draft.read(),candidate=structuredClone(before.data.value);
  candidate.worksheet.values=["12","12","5"];
  const intent={...bridgeIdentity,scope,source_key:f.row.key,expected:await prepareCentralComparisonToken(before),candidate};
  const first=await f.draft.bridge(intent),after=await f.db.get("study",f.row.key);
  assert.equal(first.status,"complete");assert.equal(first.alreadyApplied,false);
  assert.equal(after.local_version,before.data.local_version+1);assert.deepEqual(after.pending,before.data.pending);
  const reopened=await openCentralDraftStore(f.options),retry=await reopened.bridge(intent);
  assert.equal(retry.status,"complete");assert.equal(retry.alreadyApplied,true);
  assert.deepEqual(await f.db.get("study",f.row.key),after);
});

test("LR-02 stale or conflicted bridges retain the submission alternative and never overwrite a newer draft",async()=>{
  for(const change of ["newer","pending","conflict"]){
    const f=await setup({conflicts:change==="conflict"?[{id:id(201),source:"tab",value:state([attempt(11)])}]:[]});
    const before=await f.draft.read(),candidate=structuredClone(before.data.value);candidate.worksheet.values=["12","12","5"];
    const intent={...bridgeIdentity,scope,source_key:f.row.key,expected:await prepareCentralComparisonToken(before),candidate};
    if(change!=="conflict")await f.db.update("study",f.row.key,d=>{
      if(change==="newer"){d.value.worksheet.values=["100","8","5"];d.local_version++;}
      else d.pending.id=id(909);
      return d;
    });
    const retained=await f.db.get("study",f.row.key),result=await f.draft.bridge(intent);
    assert.equal(result.status,"retained");assert.equal(result.reason,change==="conflict"?"conflict":"newer-draft");
    const after=await f.db.get("study",f.row.key);
    assert.deepEqual(after,{...retained,conflicts:[...retained.conflicts,{id:result.alternativeId,source:"journal",value:candidate}]});
    assert.equal(result.alreadyRetained,false);assert.equal(after.local_version,retained.local_version);
    assert.deepEqual(after.pending,retained.pending);assert.deepEqual(after.value,retained.value);
  }
});

test("R4-3 retained bridge is an explicit selectable worksheet, retries once, and stays archived after resolution",async()=>{
  for(const choice of ["local","journal"]){
    const f=await setup({conflicts:[]}),before=await f.draft.read(),candidate=structuredClone(before.data.value);
    candidate.worksheet.values=["12","12","5"];candidate.worksheet.applied=true;
    const intent={...bridgeIdentity,scope,source_key:f.row.key,expected:await prepareCentralComparisonToken(before),candidate};
    await f.db.update("study",f.row.key,d=>{d.value.worksheet.values[0]="99";d.local_version++;return d;});
    const current=await f.db.get("study",f.row.key),retained=await f.draft.bridge(intent),first=await f.draft.read();
    assert.equal(retained.alternativeId.length,109);assert.equal(retained.alreadyRetained,false);
    const retry=await f.draft.bridge(intent);
    assert.equal(retry.alreadyRetained,true);assert.deepEqual(await f.draft.read(),first);
    const comparison=await prepareCentralComparison({scope,binding:f.binding,row:first}),alternative=comparison.alternatives.find(x=>x.id===retained.alternativeId);
    assert.equal(alternative.label,"Retained submitted worksheet");assert.equal(alternative.available,true);
    assert.deepEqual(alternative.draft.values,["12","12","5"]);
    const chosen=choice==="local"?"local":retained.alternativeId;
    const resolved=await f.draft.resolve(chosen,comparison.token),afterChoice=await f.draft.read();
    assert.deepEqual(resolved.data.value,choice==="local"?current.value:candidate);
    assert.deepEqual(resolved.data.pending,current.pending);assert.equal(resolved.data.conflicts.length,0);
    assert.deepEqual(resolved.data.value.worksheet.attempts,before.data.value.worksheet.attempts);
    assert.deepEqual(resolved.data.history.at(-1).conflicts,[{id:retained.alternativeId,source:"journal",value:candidate}]);
    const lostMarkerRetry=await f.draft.bridge(intent);
    assert.equal(lostMarkerRetry.status,choice==="local"?"retained":"complete");
    assert.deepEqual(await f.draft.read(),afterChoice);
  }
});

test("R4-3 bridge alternatives require an exact event identity and refuse inconsistent stable-ID reuse",async()=>{
  const f=await setup({conflicts:[]}),before=await f.draft.read(),candidate=structuredClone(before.data.value);
  candidate.worksheet.values[0]="99";
  const intent={...bridgeIdentity,scope,source_key:f.row.key,expected:await prepareCentralComparisonToken(before),candidate};
  for(const invalid of [{...intent,event_id:"local"},{...intent,digest:"a"},{...intent,event_id:undefined}])
    await assert.rejects(()=>f.draft.bridge(invalid),/bridge event identity/);
  const alternativeId="journal:"+bridgeIdentity.event_id+":"+"a".repeat(64);
  await f.db.update("study",f.row.key,d=>{d.conflicts.push({id:alternativeId,source:"journal",value:state([attempt(44)])});return d;});
  const existing=await f.draft.read();
  await assert.rejects(()=>f.draft.bridge(intent),/identity conflict/);
  assert.deepEqual(await f.draft.read(),existing);
});

test("R4-3 a deliberate new UUID with identical submitted worksheet gets its own resume alternative after an earlier choice",async()=>{
  const f=await setup({conflicts:[]}),before=await f.draft.read(),candidate=structuredClone(before.data.value);
  candidate.worksheet.values=["12","12","5"];
  const firstIntent={...bridgeIdentity,scope,source_key:f.row.key,expected:await prepareCentralComparisonToken(before),candidate};
  await f.db.update("study",f.row.key,d=>{d.value.worksheet.values[0]="99";d.local_version++;return d;});
  const first=await f.draft.bridge(firstIntent),firstComparison=await prepareCentralComparison({scope,binding:f.binding,row:await f.draft.read()});
  await f.draft.resolve("local",firstComparison.token);
  const afterChoice=await f.draft.read(),secondIntent={...firstIntent,event_id:id(902),digest:"lr1:sha256:"+"b".repeat(64),
    expected:await prepareCentralComparisonToken(afterChoice)};
  await f.db.update("study",f.row.key,d=>{d.value.worksheet.values[0]="100";d.local_version++;return d;});
  const second=await f.draft.bridge(secondIntent),retained=await f.draft.read();
  assert.equal(second.status,"retained");assert.equal(second.alreadyRetained,false);
  assert.notEqual(second.alternativeId,first.alternativeId);
  assert.deepEqual(retained.data.conflicts,[{id:second.alternativeId,source:"journal",value:candidate}]);
  assert.deepEqual(retained.data.value.worksheet.values,["100","8","5"]);
  assert.deepEqual(retained.data.pending,before.data.pending);
  const comparison=await prepareCentralComparison({scope,binding:f.binding,row:retained});
  assert.equal(comparison.alternatives.find(a=>a.id===second.alternativeId).available,true);
  const replay=await f.draft.bridge(secondIntent);
  assert.equal(replay.alreadyRetained,true);assert.deepEqual(await f.draft.read(),retained);
  const firstReplay=await f.draft.bridge(firstIntent);
  assert.equal(firstReplay.alreadyRetained,true);assert.deepEqual(await f.draft.read(),retained);
});

test("R4-3 failed retention transaction never reports a durable alternative and can retry unchanged",async()=>{
  const f=await setup({conflicts:[]}),before=await f.draft.read(),candidate=structuredClone(before.data.value);
  candidate.worksheet.values[0]="99";
  const intent={...bridgeIdentity,scope,source_key:f.row.key,expected:await prepareCentralComparisonToken(before),candidate};
  await f.db.update("study",f.row.key,d=>{d.local_version++;return d;});
  const retainedBefore=await f.draft.read();let failOnce=true;
  f.beforeUpdate(()=>{if(failOnce){failOnce=false;throw new DOMException("synthetic quota failure","QuotaExceededError");}});
  await assert.rejects(()=>f.draft.bridge(intent),{name:"QuotaExceededError"});
  assert.deepEqual(await f.draft.read(),retainedBefore);
  const result=await f.draft.bridge(intent);assert.equal(result.status,"retained");assert.equal(result.alreadyRetained,false);
  assert.equal((await f.draft.read()).data.conflicts.length,1);
});

test("R4-3 an over-bound bridged source aborts before replacing the prior worksheet or pending operation",async()=>{
  const f=await setup({conflicts:[]}),row=await f.draft.read();
  row.data.history=[{value:null,conflicts:[],retained_unknown:""}];
  const room=SOURCE_BYTES-50-Buffer.byteLength(canonicalCentralSource(row));
  // Three-byte text reaches the real source byte boundary without requiring
  // 32 million UTF-16 code units. Historical unknown bytes remain untouched.
  row.data.history[0].retained_unknown="₱".repeat(Math.floor(room/3))+"x".repeat(room%3);
  await f.db.put("study",row.key,row.data);
  const expected=await prepareCentralComparisonToken(row),candidate=structuredClone(row.data.value);
  candidate.worksheet.values=["1".repeat(40),"2".repeat(40),"3".repeat(40)];
  await assert.rejects(()=>f.draft.bridge({...bridgeIdentity,scope,source_key:row.key,expected,candidate}),/capture bound/);
  const after=await f.db.get("study",row.key);
  assert.equal(after.local_version,row.data.local_version);assert.deepEqual(after.value,row.data.value);
  assert.deepEqual(after.pending,row.data.pending);
  assert.equal(after.history[0].retained_unknown,row.data.history[0].retained_unknown);
});

test("R4-3 draft save serializes independent tabs while preserving pending UUID, value and revision",async()=>{
  const f=await setup({conflicts:[]}),old=await f.draft.read(),one=structuredClone(old.data.value),two=structuredClone(one);
  one.worksheet.values[0]="21";two.worksheet.values[0]="22";
  const a=await f.draft.save(one,{expectedVersion:old.data.local_version,writer:id(301)});
  const b=await f.draft.save(two,{expectedVersion:old.data.local_version,writer:id(302)});
  assert.equal(a.applied,true);assert.equal(b.applied,false);
  assert.deepEqual(b.row.data.value,one);assert.deepEqual(b.row.data.conflicts,[{id:id(302),source:"tab",value:two}]);
  assert.deepEqual(b.row.data.pending,old.data.pending);
});

test("LR-08 owner loss inside the draft transaction blocks save, bridge and conflict choice without writes",async()=>{
  for(const action of ["save","bridge","resolve"]){
    const f=await setup({conflicts:action==="resolve"?[{id:id(201),source:"tab",value:state([attempt(11)])}]:[]}),row=await f.draft.read();
    const expected=await prepareCentralComparisonToken(row),candidate=structuredClone(row.data.value);candidate.worksheet.values[0]="18";
    f.beforeUpdate(()=>f.stop());
    const run=action==="save"?()=>f.draft.save(candidate,{expectedVersion:row.data.local_version,writer:id(301)}):
      action==="bridge"?()=>f.draft.bridge({...bridgeIdentity,scope,source_key:f.row.key,expected,candidate}):()=>f.draft.resolve("local",expected);
    await assert.rejects(run,/inactive/);
    assert.deepEqual(await f.db.get("study",f.row.key),row.data);
  }
});

test("R4-3 cross-owner rows, tokens and bridge claims cannot rewrite the authorized U8 key",async()=>{
  const f=await setup(),row=await f.draft.read(),expected=await prepareCentralComparisonToken(row);
  await assert.rejects(()=>openCentralDraftStore({...f.options,scope:other}),/authorized/);
  await assert.rejects(()=>f.draft.bridge({...bridgeIdentity,scope:other,source_key:f.row.key,expected,candidate:row.data.value}),/scope mismatch/);
  const foreign=await fixture(other),foreignToken=await prepareCentralComparisonToken(foreign.row);
  await assert.rejects(()=>f.draft.resolve("local",foreignToken),/source mismatch/);
  await f.db.update("study",f.row.key,d=>({...d,owner:other.owner_id}));
  const foreignStored=await f.db.get("study",f.row.key);
  await assert.rejects(()=>f.draft.resolve("local",expected),/identity or metadata/);
  assert.deepEqual(await f.db.get("study",f.row.key),foreignStored);
});

test("R4-3 candidate draft adapter leaves released U8 and assigned-shell source pins unchanged",async()=>{
  const manifest=await readFile(new URL("../learn/shell-manifest.js",import.meta.url),"utf8");
  const parsed=JSON.parse(manifest.slice(manifest.indexOf("=")+1).trim().replace(/;$/,""));
  for(const path of ["platform/offline/sync-store.mjs","platform/offline/database.mjs",
    "Office_work/Excel_study/assigned-lesson.mjs","Office_work/Excel_study/calculation-history.mjs"]){
    const entry=parsed.assets.find(x=>x.path===path);assert.ok(entry,path+" remains pinned");
    const bytes=await readFile(new URL("../../"+path,import.meta.url));
    assert.equal(bytes.length,entry.bytes);assert.equal(createHash("sha256").update(bytes).digest("hex"),entry.sha256);
  }
  assert.ok(parsed.assets.every(x=>!x.path.includes("/central-")));
});
