import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PassThrough} from 'node:stream';
import {finished} from 'node:stream/promises';
import {captureUtf8,assertSharedEvidenceUnchanged} from '../acceptance/acceptance-evidence.mjs';

const fixture=()=>({row:{doc:'task_tags',path:'rm',item_key:'synthetic-c3-bounds',seq:59,value:'日'.repeat(10914),owner_app:'rm',updated_by:'rm',updated_at:'2026-11-29T00:00:00Z',deleted_at:null},receipts:4,clock:59});
const json=x=>JSON.stringify(x);

test('C3: split UTF-8 output reproduces the two-character inflation; stream decoding preserves every byte',async()=>{
 const original=json(fixture()),bytes=Buffer.from(original,'utf8');
 const start=bytes.indexOf(Buffer.from('日'));
 for(const split of [1,2]){
  const offset=start+10000*3+split,extra=3-split;
  const chunks=[bytes.subarray(0,offset),bytes.subarray(offset)];
  const corrupted=chunks.reduce((text,chunk)=>text+chunk,'');
  const bad=JSON.parse(corrupted),good=JSON.parse(original);
  assert.equal(bad.row.value.length,good.row.value.length+extra);
  assert.equal([...bad.row.value].filter(c=>c==='\ufffd').length,extra+1);
  assert.equal(bad.clock,good.clock);assert.equal(bad.receipts,good.receipts);
  assert.throws(()=>assertSharedEvidenceUnchanged(original,corrupted,'UTF-8 probe'),e=>{
   const detail=JSON.parse(e.message.slice(e.message.indexOf('{')));
   assert.deepEqual(detail.fields.map(x=>x.field),['row.value']);
   assert.equal(detail.fields[0].before.chars,10914);
   assert.equal(detail.fields[0].after.chars,10914+extra);
   assert.equal(detail.fields[0].after.replacementChars,extra+1);
   assert.ok(e.message.length<700);return true;
  });
  const stream=new PassThrough(),read=captureUtf8(stream),done=finished(stream);
  stream.write(chunks[0]);stream.end(chunks[1]);await done;
  assert.equal(read(),original);
  assertSharedEvidenceUnchanged(original,read(),'decoded probe');
 }
});
test('C3: concise diagnostics still fail any real row, owner, timestamp, receipt or sequence change',()=>{
 const before=fixture();
 for(const [field,mutate] of [
  ['row.value',x=>x.row.value='different'],['row.seq',x=>x.row.seq++],
  ['row.owner_app',x=>x.row.owner_app='wf'],['row.updated_by',x=>x.row.updated_by='wf'],
  ['row.updated_at',x=>x.row.updated_at='2026-11-29T00:00:01Z'],
  ['row.deleted_at',x=>x.row.deleted_at='2026-11-29T00:00:01Z'],
  ['row',x=>x.row=null],['receipts',x=>x.receipts++],['clock',x=>x.clock++]
 ]){
  const after=structuredClone(before);mutate(after);
  assert.throws(()=>assertSharedEvidenceUnchanged(json(before),json(after),'mutation control'),e=>{
   const detail=JSON.parse(e.message.slice(e.message.indexOf('{')));
   assert.deepEqual(detail.fields.map(x=>x.field),[field]);return true;
  });
 }
 assertSharedEvidenceUnchanged(json(before),json(before),'positive control');
 // Even if JSON parsing loses precision, byte-identical evidence is required.
 assert.throws(()=>assertSharedEvidenceUnchanged('{"clock":9007199254740992}','{"clock":9007199254740993}','precision control'),/serializedSnapshot/);
 assert.throws(()=>assertSharedEvidenceUnchanged(json(before),'{"row":','truncation control'),/serializedSnapshot/);
});
