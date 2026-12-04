import {test} from "node:test";
import assert from "node:assert/strict";
import {planPersonalExportSets,EXPORT_LINK_BYTES} from "../learning-records/personal-export-plan.mjs";
import {blankCoverage,fullRange} from "../learning-records/recovery-capture.mjs";
import {STREAMS,RECORD_BYTES} from "../learning-records/backup-format.mjs";
import {personal,time,eventId} from "./fixtures/excel-learning-typed.mjs";
function meta(rows){
  const coverage=blankCoverage();
  for(const s of ["journal-variants","identity-index","source-metadata","source-text","source-links","journal-checkpoints","progress-checkpoints"])
    coverage[s]=fullRange(rows.filter(r=>r.stream===s).length);
  return {scope:personal,status:"capture-ready",captureId:eventId(500),createdAt:time,coverage,
    journalUpper:coverage["journal-variants"].upper,rows:rows.length,bytes:rows.reduce((n,r)=>n+r.bytes,0)};
}
const descriptor=(stream,ordinal,bytes=100)=>({stream,ordinal,bytes,key:JSON.stringify(["scope",stream,ordinal])});
test("R4-2E stable disjoint sets enumerate every captured range, including empty streams",async()=>{
  const rows=[descriptor("journal-variants",1),descriptor("journal-variants",2),descriptor("journal-variants",3),descriptor("identity-index",1),descriptor("identity-index",2),descriptor("identity-index",3),descriptor("journal-checkpoints",1)];
  const m=meta(rows),a=await planPersonalExportSets(m,rows,{maxRowsPerSet:2}),b=await planPersonalExportSets(m,rows,{maxRowsPerSet:2});
  assert.deepEqual(a,b);assert.equal(a.sets.length,4);
  assert.equal(new Set(a.sets.map(s=>s.exportSetId)).size,4);
  for(const stream of STREAMS){
    const ranges=a.sets.flatMap(s=>s.ranges[stream]?[s.ranges[stream]]:[]);
    if(m.coverage[stream]===null){assert.equal(ranges.length,0);continue;}
    if(!m.coverage[stream].upper)assert.deepEqual(ranges,[{after:0,through:0}]);
    let cursor=0;
    for(const r of ranges){assert.equal(r.after,cursor);cursor=r.through;}
    assert.equal(cursor,m.coverage[stream].upper);
  }
  assert.equal(a.sets.reduce((n,s)=>n+s.rows,0),rows.length);
  await assert.rejects(()=>planPersonalExportSets(m,rows.slice(1),{maxRowsPerSet:2}),/sequence gap/);
  await assert.rejects(()=>planPersonalExportSets(m,rows.slice(0,-1),{maxRowsPerSet:2}),/incomplete/);
  await assert.rejects(()=>planPersonalExportSets({...m,bytes:m.bytes+1},rows),/inventory/);
});
test("R4-2E large preserved originals stay whole within the bounded link budget",async()=>{
  const rows=[descriptor("source-text",1,RECORD_BYTES),descriptor("source-text",2,RECORD_BYTES),descriptor("source-text",3,16)];
  const p=await planPersonalExportSets(meta(rows),rows);
  assert.equal(p.sets.length,3);
  assert.ok(p.sets.every(s=>s.estimatedBytes<=EXPORT_LINK_BYTES));
  assert.deepEqual(p.sets.map(s=>s.ranges["source-text"]),[{after:0,through:1},{after:1,through:2},{after:2,through:3}]);
  const empty=await planPersonalExportSets(meta([]),[]);
  assert.equal(empty.sets.length,1);assert.equal(empty.sets[0].rows,0);
});
