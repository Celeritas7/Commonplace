import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {BACKUP_FORMAT,BACKUP_VERSION,STREAMS,PART_BYTES,FRAGMENT_BYTES,RECORD_BYTES,MAX_FRAMES,
  buildBackupSet,parseBackupManifest,verifyBackupSet} from "../learning-records/backup-format.mjs";
import {adaptLegacyAssignedAttempt} from "../learning-records/record-contracts.mjs";
import {sealTypedEvent} from "../learning-records/typed-events.mjs";
import {fixture,scope,other} from "./fixtures/excel-learning-source.mjs";
import {personal,otherPersonal,quizRecord} from "./fixtures/excel-learning-typed.mjs";

const exportSetId="80000000-0000-4000-8000-000000000001";
const captureId="80000000-0000-4000-8000-000000000002";
const createdAt="2026-12-04T12:15:00.000Z";
const sha=text=>createHash("sha256").update(text,"utf8").digest("hex");
const guard=()=>({signal:new AbortController().signal,assertActive:()=>true});
const range=(after,through,upper=through)=>({after,through,upper,count:through-after});
const coverage=overrides=>({...Object.fromEntries(STREAMS.map(s=>[s,null])),...overrides});
const row=(stream,ordinal,key,text)=>({stream,ordinal,key,text});
async function build(ranges,records,options={}){
  const parts=new Map();
  const result=await buildBackupSet({scope:personal,exportSetId,captureId,createdAt,
    coverage:ranges,records,...guard(),writePart:async(p,raw)=>parts.set(p.index,raw),...options});
  return {...result,parts};
}
async function verify(set,options={}){
  return verifyBackupSet({manifestText:set.manifestText,expectedScope:personal,
    readPart:p=>set.parts.get(p.index),...guard(),...options});
}
// Attacker/test can rewrite a manifest's part hash. The codec must still
// check inner record framing, but no hash is treated as authentication.
function rewritePart(set,index,mutate){
  const manifest=structuredClone(set.manifest),parts=new Map(set.parts);
  const part=JSON.parse(parts.get(index));
  mutate(part);
  const raw=JSON.stringify(part);
  parts.set(index,raw);
  manifest.parts[index]={index,bytes:Buffer.byteLength(raw),sha256:sha(raw),frames:part.frames.length};
  return {manifest,manifestText:JSON.stringify(manifest),parts};
}

test("R4-1C1 exact typed records, provenance, unknown raw text and explicit capture ranges round trip",async()=>{
  const event=await sealTypedEvent(quizRecord(),personal);
  const raw=String.fromCharCode(0xfeff)+'原始資料 • halaga ₱\r\n'+String.fromCharCode(0)+'\n{"schema_version":99}';
  const records=[
    row("journal-variants",41,"event:41",JSON.stringify({sequence:41,sealed:event,retained_at:createdAt})),
    row("identity-index",1,"identity:1",'{"variantCount":2,"collision":true}'),
    row("source-metadata",1,"source:1",'{"status":"complete-with-quarantine","count":2}'),
    row("source-text",1,"source:1",raw),
    row("source-links",1,"link:1",'{"ordinal":0,"outcome":"quarantined","path":"/2"}'),
    row("legacy-study",5,"legacy:5",'{"kind":"note","value":"原本\\r\\n","history":[{"value":"prior"}]}'),
    row("legacy-study",6,"legacy:6",'{"kind":"bookmark","value":true,"pending":{"revision":"9"}}')
  ];
  const ranges=coverage({"journal-variants":range(40,41,100),"identity-index":range(0,1),
    "source-metadata":range(0,1),"source-text":range(0,1),"source-links":range(0,1),
    "journal-checkpoints":range(0,0),"legacy-study":range(4,6,8)});
  const set=await build(ranges,records);
  assert.equal(set.manifest.format,BACKUP_FORMAT);assert.equal(set.manifest.version,BACKUP_VERSION);
  assert.deepEqual(parseBackupManifest(set.manifestText,personal),set.manifest);
  assert.equal(set.manifest.coverage["progress-checkpoints"],null);
  assert.deepEqual(set.manifest.coverage["journal-checkpoints"],range(0,0));
  assert.equal(sha(set.manifestText),set.manifest_sha256);
  const staged=[];
  const result=await verify(set,{stageRecord:r=>staged.push(r)});
  assert.equal(result.status,"integrity-verified");
  assert.equal(result.completeHistory,false);assert.equal(result.verifiedRecords,records.length);
  assert.deepEqual(staged.map(({stream,ordinal,key,text})=>({stream,ordinal,key,text})),records);
  for(const item of staged){
    assert.equal(item.sha256,sha(item.text));assert.equal(item.bytes,Buffer.byteLength(item.text));
    assert.deepEqual(item.source_scope,personal);assert.equal(item.manifest_sha256,set.manifest_sha256);
  }
  for(const p of set.manifest.parts){
    assert.equal(p.bytes,Buffer.byteLength(set.parts.get(p.index)));assert.equal(p.sha256,sha(set.parts.get(p.index)));
    assert.ok(p.bytes<=PART_BYTES&&p.frames<=MAX_FRAMES);
  }
  const replay=await build(ranges,records);
  assert.equal(replay.manifestText,set.manifestText);
  assert.deepEqual(replay.parts,set.parts);
});

test("R4-1C1 legacy central original scope and exact material identity remain intact; no device/account adoption",async()=>{
  const f=await fixture(),a=f.row.data.value.worksheet.attempts[0];
  const sealed=await adaptLegacyAssignedAttempt({scope,...f.binding,originalProgressIdentity:f.row.data.identity.id,attempt:a});
  const records=[row("journal-variants",1,"variant:1",JSON.stringify({sequence:1,sealed})),
    row("legacy-study",1,f.binding.sourceKey,JSON.stringify(f.row))];
  const set=await build(coverage({"journal-variants":range(0,1),"legacy-study":range(0,1)}),records,{scope});
  let calls=0;
  for(const expectedScope of [other,personal]){
    const result=await verify(set,{expectedScope,readPart:()=>{calls++;throw Error("should not read");}});
    assert.equal(result.status,"incomplete");assert.equal(result.reason,"manifest-or-scope-invalid");
  }
  assert.equal(calls,0);
  const staged=[];
  assert.equal((await verify(set,{expectedScope:scope,stageRecord:r=>staged.push(r)})).status,"integrity-verified");
  assert.deepEqual(staged.map(r=>JSON.parse(r.text)),records.map(r=>JSON.parse(r.text)));
  assert.deepEqual(staged[0].source_scope,scope);
  const p=await build(coverage({}),[]);
  assert.equal((await verify(p,{expectedScope:otherPersonal})).status,"incomplete");
  assert.equal((await verify(p)).completeHistory,false);
});

test("R4-1C1 a source larger than 8 MiB spans bounded independently hashed fragments, including split Unicode",async()=>{
  // Three-byte characters straddle the 4 MiB raw fragment boundary.
  const raw="日".repeat(Math.floor(PART_BYTES/3)+5)+"\r\nhalaga ₱";
  assert.ok(Buffer.byteLength(raw)>PART_BYTES);
  const ranges=coverage({"source-text":range(0,1)});
  const set=await build(ranges,[row("source-text",1,"large:source",raw)]);
  assert.equal(set.manifest.parts.length,2);
  let staged=0;
  const result=await verify(set,{stageRecord:item=>{
    staged++;assert.equal(item.text,raw);assert.equal(item.sha256,sha(raw));
    assert.equal(item.bytes,Buffer.byteLength(raw));
  }});
  assert.equal(result.status,"integrity-verified");assert.equal(staged,1);
  const frames=set.manifest.parts.flatMap(p=>JSON.parse(set.parts.get(p.index)).frames);
  assert.deepEqual(frames.map(f=>f.fragment_index),[0,1,2]);
  assert.deepEqual(frames.map(f=>f.fragment_bytes),[FRAGMENT_BYTES,FRAGMENT_BYTES,Buffer.byteLength(raw)-2*FRAGMENT_BYTES]);
  assert.ok(frames.every(f=>f.record_sha256===sha(raw)));
  let count=0;
  const missing=await verify(set,{readPart:p=>p.index===1?null:set.parts.get(p.index),stageRecord:()=>count++});
  assert.equal(missing.reason,"missing-part");assert.equal(missing.verifiedParts,1);
  assert.equal(count,0);assert.equal(missing.completeHistory,false);
  const truncated=await verify(rewritePart(set,1,p=>p.frames.pop()),{stageRecord:()=>count++});
  assert.equal(truncated.status,"incomplete");assert.equal(truncated.reason,"coverage-incomplete");
  assert.equal(count,0);
});

test("R4-1C1 changed outer bytes, inner hashes, record digest, set identity and ordinal order never verify",async()=>{
  const ranges=coverage({"source-text":range(0,2)});
  const records=[row("source-text",1,"a","original"),row("source-text",2,"b","第二")];
  const set=await build(ranges,records);
  const outer=await verify(set,{readPart:p=>set.parts.get(p.index)+" "});
  assert.equal(outer.reason,"part-integrity-mismatch");
  const cases=[
    [p=>p.frames[0].fragment_sha256="0".repeat(64),"fragment-integrity-mismatch"],
    [p=>p.frames[0].record_sha256="0".repeat(64),"record-integrity-mismatch"],
    [p=>p.export_set_id=captureId,"part-or-scope-invalid"],
    [p=>p.frames.reverse(),"record-or-scope-invalid"],
    [p=>p.frames[0].fragment_count=2,"record-or-scope-invalid"],
    [p=>p.frames[0].data=" ".repeat(p.frames[0].data.length),"record-or-scope-invalid"]
  ];
  for(const [mutate,reason] of cases){
    const result=await verify(rewritePart(set,0,mutate));
    assert.equal(result.status,"incomplete");assert.equal(result.reason,reason);
    assert.equal(result.completeHistory,false);
  }
});

test("R4-1C1 manifest and builder reject false coverage, duplicates, unsupported versions and over-bound text",async()=>{
  const ranges=coverage({"legacy-study":range(0,2)});
  const one=row("legacy-study",1,"a","first"),two=row("legacy-study",2,"b","second");
  await assert.rejects(()=>build(ranges,[one]),/coverage incomplete/);
  await assert.rejects(()=>build(ranges,[one,one]),/coverage gap/);
  await assert.rejects(()=>build(ranges,[two,one]),/coverage gap/);
  await assert.rejects(()=>build(coverage({"legacy-study":{after:1,through:2,upper:2,count:2}}),[two]),/stream range/);
  await assert.rejects(()=>build(coverage({"legacy-study":range(0,1)}),[row("legacy-study",1,"a","\ud800")]),/lossless/);
  await assert.rejects(()=>build(coverage({"legacy-study":range(0,1)}),[row("legacy-study",1,"a","x".repeat(RECORD_BYTES+1))]),/byte limit/);
  const set=await build(ranges,[one,two]);
  for(const mutate of [
    m=>m.version=1,m=>m.format="commonplace-u8-study",m=>m.parts[0].index=2,
    m=>m.parts[0].bytes=PART_BYTES+1,m=>m.parts[0].frames=1,
    m=>m.coverage["legacy-study"].count=999,m=>delete m.coverage["source-text"],
    m=>m.completeHistory=true
  ]){
    const manifest=structuredClone(set.manifest);mutate(manifest);
    assert.throws(()=>parseBackupManifest(JSON.stringify(manifest),personal));
  }
  // A self-consistent manifest declaring more records than its verified
  // frames can cover cannot be accepted. Missing inventory is not empty data.
  const noParts={...set.manifest,parts:[]};
  assert.throws(()=>parseBackupManifest(JSON.stringify(noParts),personal));
  assert.throws(()=>parseBackupManifest(JSON.stringify(set.manifest,null,2),personal),/noncompact/);
  assert.throws(()=>parseBackupManifest(set.manifestText.replace('"version":2','"version":1,"version":2'),personal),/duplicate-field/);
});

test("R4-1C1 interrupted part writing and inert stage replay preserve failure semantics and active scope",async()=>{
  const ranges=coverage({"legacy-study":range(0,2)}),records=[
    row("legacy-study",1,"a","before"),row("legacy-study",2,"b","after")
  ];
  await assert.rejects(()=>build(ranges,records,{writePart:()=>{throw Error("synthetic storage failure");}}),/storage failure/);
  const set=await build(ranges,records);
  const staged=new Map();
  const stage=item=>staged.set(item.manifest_sha256+":"+item.stream+":"+item.ordinal,item);
  const interrupted=await verify(set,{stageRecord:item=>{
    if(item.ordinal===2)throw Error("synthetic quota interruption");stage(item);
  }});
  assert.equal(interrupted.reason,"staging-or-scope-failed");
  assert.equal(interrupted.verifiedRecords,1);assert.equal(staged.size,1);
  const resumed=await verify(set,{stageRecord:stage});
  assert.equal(resumed.status,"integrity-verified");assert.equal(staged.size,2);
  assert.equal((await verify(set,{stageRecord:stage})).verifiedRecords,2);assert.equal(staged.size,2);
  const controller=new AbortController();
  let reads=0,writes=0;
  const revoked=await verify(set,{signal:controller.signal,readPart:p=>{
    reads++;controller.abort();return set.parts.get(p.index);
  },stageRecord:()=>writes++});
  assert.equal(revoked.status,"incomplete");assert.equal(reads,1);assert.equal(writes,0);
  const duringStage=new AbortController();
  const stale=await verify(set,{signal:duringStage.signal,stageRecord:()=>duringStage.abort()});
  assert.equal(stale.status,"incomplete");assert.equal(stale.verifiedRecords,0);
});

test("R4-1C1 10,001 framing records use bounded pages and can be partitioned into additional captured sets",async()=>{
  // This is framing stress only, not 10,001 live journal writes/restores.
  function* rows(after,through){
    for(let n=after+1;n<=through;n++)yield row("journal-variants",n,"fixture:"+n,JSON.stringify({sequence:n}));
  }
  const upper=10001,cut=10000;
  const first=await build(coverage({"journal-variants":range(0,cut,upper)}),rows(0,cut));
  const last=await build(coverage({"journal-variants":range(cut,upper,upper)}),rows(cut,upper),
    {exportSetId:"80000000-0000-4000-8000-000000000003"});
  assert.equal(first.manifest.parts.length,Math.ceil(cut/MAX_FRAMES));
  assert.equal(first.manifest.capture_id,last.manifest.capture_id);
  let next=1;
  for(const set of [first,last]){
    const result=await verify(set,{stageRecord:item=>{
      assert.equal(item.ordinal,next++);assert.equal(JSON.parse(item.text).sequence,item.ordinal);
    }});
    assert.equal(result.status,"integrity-verified");assert.equal(result.completeHistory,false);
    assert.ok(set.manifest.parts.every(p=>p.bytes<=PART_BYTES&&p.frames<=MAX_FRAMES));
  }
  assert.equal(next,upper+1);
});
