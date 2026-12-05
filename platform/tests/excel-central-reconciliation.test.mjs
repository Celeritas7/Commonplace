import {test} from "node:test";
import assert from "node:assert/strict";
import {createCentralReconciler} from "../learning-records/central-reconciliation.mjs";
import {prepareLegacyCapture,bindLegacySource,planLegacyChunk,firstCursor} from "../learning-records/legacy-source.mjs";
import {fixture,scope,other,attempt,state,id} from "./fixtures/excel-learning-source.mjs";

// Pure test double for orchestration only. Real IndexedDB atomic chunk/cursor
// behavior is exercised by the companion and central browser suites.
function journalDouble(){
  const sources=new Map(),variants=new Map(),links=new Map();let failNext=false;
  const journal={scope,
    async captureLegacySource(input){
      const p=await prepareLegacyCapture(scope,input);
      if(!sources.has(p.id))sources.set(p.id,{...p,status:"pending",cursor:firstCursor(),counts:{new:0,duplicate:0,collision:0,quarantined:0,empty:0}});
      return structuredClone(sources.get(p.id));
    },
    async importNext(sourceId,binding,options){
      if(failNext){failNext=false;throw Error("synthetic interrupted transaction");}
      const source=sources.get(sourceId),bound=await bindLegacySource(scope,binding);
      const chunk=await planLegacyChunk(source.raw,source,bound,options);
      for(const item of chunk.items){
        let outcome=item.outcome;
        if(item.sealed){
          const eventId=item.sealed.record.event_id,digest=item.sealed.digest,key=eventId+":"+digest;
          outcome=variants.has(key)?"duplicate":[...variants.values()].some(s=>s.record.event_id===eventId)?"collision":"new";
          variants.set(key,item.sealed);
        }
        source.counts[outcome]++;links.set(sourceId+":"+item.ordinal,item);
      }
      source.cursor=chunk.cursor;source.status=chunk.done?(source.counts.quarantined?"complete-with-quarantine":"complete"):"pending";
      return {status:chunk.done?"complete":"pending",source:structuredClone(source)};
    }
  };
  return {journal,sources,variants,links,interrupt:()=>{failNext=true;}};
}

test("LR-05 central reconciliation resumes interrupted current/pending/base/conflict/history capture and later old-shell writes",async()=>{
  const f=await fixture(),original=JSON.stringify(f.row),j=journalDouble();let row=f.row;
  const open=()=>createCentralReconciler({journal:j.journal,scope,binding:f.binding,readRow:async()=>row,assertActive:()=>true});
  const first=await open().reconcile({maxChunks:1,limit:2});
  assert.equal(first.complete,false);assert.equal(first.cursor.ordinal,2);assert.equal(j.variants.size,2);
  j.interrupt();await assert.rejects(()=>open().reconcile({maxChunks:1,limit:2}),/interrupted/);
  assert.equal(j.sources.get(first.sourceId).cursor.ordinal,2);assert.equal(j.variants.size,2);
  const done=await open().reconcile({limit:2});
  assert.equal(done.complete,true);assert.equal(done.status,"complete-with-quarantine");
  assert.deepEqual(done.counts,{new:5,duplicate:2,collision:1,quarantined:2,empty:0});
  assert.equal(j.variants.size,6);assert.equal(j.links.size,10);assert.equal(JSON.stringify(f.row),original);
  assert.deepEqual([...j.links.values()].map(x=>x.path),[
    "/value/worksheet/attempts/0","/value/worksheet/attempts/1","/value/worksheet/attempts/2",
    "/pending/value/worksheet/attempts/0","/pending/value/worksheet/attempts/1","/base_value/worksheet/attempts/0",
    "/conflicts/0/value/worksheet/attempts/0","/history/0/value/worksheet/attempts/0",
    "/history/0/conflicts/0/value/worksheet/attempts/0","/history/0/conflicts/1/value"]);
  const repeated=await open().reconcile();assert.equal(repeated.sourceId,done.sourceId);assert.equal(repeated.chunks,0);
  row=structuredClone(f.row);row.data.local_version++;row.data.value=state([attempt(1),attempt(2),attempt(6)]);
  const later=await open().reconcile();assert.notEqual(later.sourceId,done.sourceId);assert.notEqual(later.rowFingerprint,done.rowFingerprint);
  assert.equal(j.variants.size,7);assert.equal(j.sources.size,2);assert.equal(j.sources.get(done.sourceId).raw.includes('"evaluation_version":99'),true);
});

test("R4-3 canonical source reordering does not inflate capture or attempt counts",async()=>{
  const f=await fixture(),j=journalDouble(),r=createCentralReconciler({journal:j.journal,scope,binding:f.binding,readRow:async()=>f.row,assertActive:()=>true});
  const a=await r.reconcileRow(f.row),b=await r.reconcileRow({data:Object.fromEntries(Object.entries(f.row.data).reverse()),key:f.row.key});
  assert.equal(a.sourceId,b.sourceId);assert.equal(b.chunks,0);assert.equal(j.sources.size,1);assert.equal(j.variants.size,6);
});

test("R4-3 source archive failure, owner loss and mismatched rows never advance reconciliation",async()=>{
  const f=await fixture(),j=journalDouble();let active=true;
  const r=createCentralReconciler({journal:j.journal,scope,binding:f.binding,readRow:async()=>{active=false;return f.row;},assertActive:()=>active});
  await assert.rejects(()=>r.reconcile(),/inactive/);assert.equal(j.sources.size,0);
  active=true;const wrong=structuredClone(f.row);wrong.data.owner=other.owner_id;
  await assert.rejects(()=>r.reconcileRow(wrong),/owner or key/);assert.equal(j.sources.size,0);
  const bad=createCentralReconciler({journal:{...j.journal,captureLegacySource:async()=>{throw Error("synthetic quota");}},scope,binding:f.binding,readRow:async()=>f.row,assertActive:()=>true});
  await assert.rejects(()=>bad.reconcile(),/quota/);assert.equal(j.variants.size,0);
  await assert.rejects(()=>r.reconcileRow(f.row,{maxChunks:0}),/bounds/);
  assert.throws(()=>createCentralReconciler({journal:j.journal,scope:other,binding:f.binding,readRow:async()=>f.row,assertActive:()=>true}));
});

test("R4-3 displayed reconciliation is bound to its snapshot while later sources remain independently recoverable",async()=>{
  const f=await fixture(),j=journalDouble(),r=createCentralReconciler({journal:j.journal,scope,binding:f.binding,readRow:async()=>f.row,assertActive:()=>true});
  const promise=r.reconcileRow(f.row,{maxChunks:1,limit:1});
  f.row.data.pending.id=id(900);f.row.data.pending.revision="9";
  const old=await promise,newer=await r.reconcile();
  assert.notEqual(old.sourceId,newer.sourceId);
  assert.equal(JSON.parse(j.sources.get(old.sourceId).raw).data.pending.id,id(100));
  assert.equal(JSON.parse(j.sources.get(newer.sourceId).raw).data.pending.id,id(900));
});
