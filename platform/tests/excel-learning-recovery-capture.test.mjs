import {test} from "node:test";
import assert from "node:assert/strict";
import {snapshotJSON,exactTextBytes,captureRow,blankCoverage,fullRange,prepareLegacyRows,
  requireUnchangedLegacy,capturedRanges,LEGACY_CAPTURE_BYTES} from "../learning-records/recovery-capture.mjs";
import {scopeKey} from "../learning-records/record-contracts.mjs";
import {fixture,scope,other} from "./fixtures/excel-learning-source.mjs";
import {personal} from "./fixtures/excel-learning-typed.mjs";

test("R4-1C2 exact captured JSON preserves unknown evidence and rejects silent losses",()=>{
  const value={version:99,text:"日・halaga ₱\r\n",data:[null,0,false,""],nested:{future:true}};
  assert.deepEqual(JSON.parse(snapshotJSON(value)),value);
  for(const invalid of [{x:undefined},{x:Infinity},{x:-0},[,,],new Date(),new Map(),{x:1n},JSON.parse('{"__proto__":{}}')]){
    assert.throws(()=>snapshotJSON(invalid));
  }
  const cycle={};cycle.x=cycle;assert.throws(()=>snapshotJSON(cycle));
  assert.throws(()=>exactTextBytes("\ud800"),/lossless/);
});
test("R4-1C2 companion scope keys and sequence gaps fail closed; raw sources remain exact",()=>{
  const sk=scopeKey(scope),pk=[sk,"source"];
  const raw="\ufeff原文\r\n{\"schema_version\":99}";
  const item=captureRow("source-text",1,{key:pk,raw},pk,sk);
  assert.equal(item.text,raw);assert.equal(item.key,JSON.stringify(pk));assert.equal(item.bytes,Buffer.byteLength(raw));
  assert.throws(()=>captureRow("source-text",1,{key:pk,raw,extra:true},pk,sk),/envelope/);
  assert.throws(()=>captureRow("source-text",1,{key:pk,raw},pk,scopeKey(other)),/scope/);
  assert.throws(()=>captureRow("journal-variants",2,{key:pk,scope:sk,sequence:1,sealed:{}},pk,sk),/sequence/);
});
test("R4-1C2 legacy recheck includes exact current/pending/base/conflict/history values and refuses changed scope or inventory",async()=>{
  const f=await fixture(),a=prepareLegacyRows([f.row],scope);
  assert.deepEqual(JSON.parse(a[0].text),f.row);
  assert.equal(a[0].bytes,Buffer.byteLength(a[0].text));
  requireUnchangedLegacy(a,prepareLegacyRows([structuredClone(f.row)],scope));
  for(const mutate of [r=>r.data.local_version++,r=>r.data.pending.revision="9",
    r=>r.data.history[0].conflicts[1].value.unknown="changed",r=>r.data.value.worksheet.formula="=COUNT(B2:B4)"]){
    const changed=structuredClone(f.row);mutate(changed);
    assert.throws(()=>requireUnchangedLegacy(a,prepareLegacyRows([changed],scope)),/changed/);
  }
  assert.throws(()=>requireUnchangedLegacy(a,[]),/changed/);
  assert.throws(()=>prepareLegacyRows([f.row,f.row],scope),/inventory/);
  assert.throws(()=>prepareLegacyRows([f.row],other),/scope/);
  assert.throws(()=>prepareLegacyRows([f.row],personal),/scope|capture/);
  const extra=structuredClone(f.row);extra.data.token="invalid envelope";
  assert.throws(()=>prepareLegacyRows([extra],scope),/envelope/);
  const tooLarge=structuredClone(f.row);tooLarge.data.value="x".repeat(LEGACY_CAPTURE_BYTES+1);
  assert.throws(()=>prepareLegacyRows([tooLarge],scope),/bound/);
});
test("R4-1C2 export ranges retain captured upper checkpoints and do not invent coverage",()=>{
  const c=blankCoverage();c["journal-variants"]=fullRange(10001);c["legacy-study"]=fullRange(0);
  const r=capturedRanges(c,{"journal-variants":{after:10000,through:10001}});
  assert.deepEqual(r["journal-variants"],{after:10000,through:10001,upper:10001,count:1});
  assert.equal(r["legacy-study"],null);assert.deepEqual(capturedRanges(c),c);
  assert.throws(()=>capturedRanges(c,{"journal-variants":{after:0,through:10002}}),/outside/);
  assert.throws(()=>capturedRanges(c,{"delivery-metadata":{after:0,through:0}}),/outside/);
  assert.throws(()=>capturedRanges(c,{unknown:{after:0,through:0}}),/selection/);
});
