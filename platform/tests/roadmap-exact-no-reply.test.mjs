import {test} from 'node:test';
import assert from 'node:assert/strict';
import {consumerFixture,enableConsumers,putConsumer,publishEffect,consumerApi,consumerSnapshot,id,users,readCandidate,suggestionPayload,studyPayload} from './roadmap-consumer-support.mjs';
const candidate=await readCandidate('37_roadmap_exact_no_reply.sql');
const fail=(fn,code='40001')=>assert.rejects(fn,e=>e.code===code);
async function fixture(fn){
 const db=await consumerFixture();
 try{await enableConsumers(db);await fn(db,consumerApi(db));}finally{await db.close();}
}
async function install(db){await db.exec('reset role');await db.exec(candidate);}
async function evidence(db,legacy=false){
 const e=await consumerSnapshot(db);
 if(legacy)e['ga_private.roadmap_consumer_received']=e['ga_private.roadmap_consumer_received'].map(({normalized,...row})=>row);
 for(const table of ['ga_private.roadmap_answer_receipts','ga_private.roadmap_study_report_receipts','ga_private.roadmap_study_report_pairs','ga_private.roadmap_consumer_access'])
  e[table]=(await db.query('select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),\'[]\') r from '+table+' t')).rows[0].r;
 e.clock=(await db.query("select jsonb_build_object('last_value',last_value,'is_called',is_called) r from akatsuki_seq")).rows[0].r;
 return e;
}
const expected=(seq,kind,outcome,replayed=false)=>({seq,kind,status:'delivered',outcome,replayed});
const row=(e,seq)=>e.akatsuki_requests.find(r=>r.seq===seq);
test('C4-R-A upgrade preserves reply-bearing history and holds unnormalized legacy suggestions, never backfills evidence',()=>fixture(async(db,a)=>{
 await putConsumer(db,100);const r=await a.answer(100);await publishEffect(db,r,150);
 const old=await a.ack(100);assert.equal(old.reply.status,'applied');assert.ok(old.reply_seq>0);
 await putConsumer(db,200,{payload:{...suggestionPayload,suggestion_id:'old-pending',action:'dismiss'},addr:{suggestion_id:'old-pending'}});
 await a.answer(200);
 await putConsumer(db,300,{kind:'session.completed'});await a.study(300);await a.ack(300);
 const before=await evidence(db,true);
 await install(db);assert.deepEqual(await evidence(db,true),before);
 for(const seq of [100,200,300]){
  await fail(()=>a.ack(seq));await fail(()=>a.status(seq));
  if(seq===300)await fail(()=>a.study(seq));else await fail(()=>a.answer(seq));
 }
 assert.deepEqual(await evidence(db,true),before);
}));
test('C4-R-A exact no-reply receipt binds first committed normalized day, checked skip follow-up and immutable sequence',()=>fixture(async(db,a)=>{
 await install(db);
 await putConsumer(db,100);
 const r=await a.answer(100,id(100),'2026-11-28');assert.equal(r.normalized.day_key,'2026-11-28');assert.equal(r.normalized.reason,suggestionPayload.reason);
 const retry=await a.answer(100,id(101),'2026-11-29');assert.deepEqual(retry.normalized,r.normalized);
 assert.equal(retry.receipt_id,r.receipt_id);assert.equal(retry.replayed,true);
 await fail(()=>a.ack(100));await publishEffect(db,r,150);
 await db.exec("reset role;update akatsuki_requests set status='pending',reply='{\"status\":\"applied\"}' where seq=150");
 await fail(()=>a.ack(100));await db.exec("reset role;update akatsuki_requests set reply=null,status='rejected' where seq=150");
 await fail(()=>a.ack(100));await db.exec("reset role;update akatsuki_requests set status='pending' where seq=150");
 await putConsumer(db,200,{key:'later-original-request'});
 const before=await evidence(db),ack=await a.ack(100);
 assert.deepEqual(ack,expected(100,'suggestion.answered','applied'));
 const after=await evidence(db);
 assert.deepEqual(after.clock,before.clock);assert.deepEqual(row(after,200),row(before,200));
 assert.equal(row(after,100).reply,null);assert.equal(row(after,100).reply_seq,null);
 assert.deepEqual(row(after,100),{...row(before,100),status:'delivered',delivered_at:row(after,100).delivered_at,next_try_at:null});
 assert.deepEqual(after.akatsuki_links,before.akatsuki_links);
 assert.deepEqual(await a.ack(100),expected(100,'suggestion.answered','applied',true));
 assert.deepEqual(await a.status(100),expected(100,'suggestion.answered','applied',true));
 assert.deepEqual(await evidence(db),after);
 // Both status and replay check the exact original application payload.
 await db.exec("reset role;update ga_private.roadmap_answer_receipts set payload=jsonb_set(payload,'{day_key}','\"2026-12-01\"') where seq=100");
 const changed=await evidence(db);await fail(()=>a.ack(100));await fail(()=>a.status(100));await fail(()=>a.answer(100,id(102),'2026-11-29'));
 assert.deepEqual(await evidence(db),changed);
}));
test('C4-R-A raw reason byte bound and reviewed seven-source allowlist refuse unreviewed events before application',()=>fixture(async(db,a)=>{
 await install(db);
 await db.exec("insert into ga_private.roadmap_consumer_access values ('"+users.a+"','other','suggestion.answered',true,'Synthetic')");
 await putConsumer(db,210,{from:'other',payload:{...suggestionPayload,app:'other'}});
 let before=await evidence(db);await fail(()=>a.answer(210));assert.deepEqual(await evidence(db),before);
 await putConsumer(db,211,{payload:{...suggestionPayload,suggestion_id:'oversize',reason:' '.repeat(4097)},addr:{suggestion_id:'oversize'}});
 before=await evidence(db);await fail(()=>a.answer(211),'22023');assert.deepEqual(await evidence(db),before);
 await putConsumer(db,212,{payload:{...suggestionPayload,suggestion_id:'valid-bound',action:'dismiss',reason:'日'.repeat(1365)+'x'},addr:{suggestion_id:'valid-bound'}});
 const r=await a.answer(212);assert.equal(r.outcome,'unknown');assert.equal(new TextEncoder().encode(r.normalized.reason).length,4096);
 assert.deepEqual(await a.ack(212),expected(212,'suggestion.answered','unknown'));
}));
test('C4-R-A study original receipt outcome is distinct from current view, with monotonic cursor and no reply clock',()=>fixture(async(db,a)=>{
 await install(db);await putConsumer(db,300,{kind:'session.completed'});
 await putConsumer(db,320,{kind:'session.completed',payload:{...studyPayload,duration:18}});
 await a.study(320);const newer=await a.ack(320);assert.deepEqual(newer,expected(320,'session.completed','reported'));
 const old=await a.study(300);assert.equal(old.outcome,'superseded');assert.equal(old.receipt_outcome,'superseded');
 const before=await evidence(db);
 assert.deepEqual(await a.ack(300),expected(300,'session.completed','superseded'));
 const after=await evidence(db);assert.deepEqual(after.clock,before.clock);assert.deepEqual(after.roadmap_study_sessions,before.roadmap_study_sessions);
 assert.equal(after.akatsuki_cursors[0].last_seq,320);assert.equal(row(after,300).reply,null);assert.equal(row(after,300).reply_seq,null);
 await db.exec("reset role;update roadmap_study_sessions set feedback=feedback||'{\"notes\":\"Keep later edit\"}'");
 const r=await a.study(320);assert.equal(r.outcome,'superseded');assert.equal(r.receipt_outcome,'reported');assert.equal(r.session.feedback.notes,'Keep later edit');
 assert.deepEqual(await a.status(320),expected(320,'session.completed','reported',true));
 await db.exec("reset role;update ga_private.roadmap_study_report_receipts set event=event||'{\"clock\":\"tampered\"}' where seq=320");
 const changed=await evidence(db);await fail(()=>a.ack(320));await fail(()=>a.status(320));assert.deepEqual(await evidence(db),changed);
}));
test('C4-R-A ack rollback on missing or altered receipt consumes no reply sequence and leaves exact evidence',()=>fixture(async(db,a)=>{
 await install(db);await putConsumer(db,300,{kind:'session.completed'});await a.study(300);
 for(const body of ['return null;', "new.result=new.result||'{\"unexpected\":true}';return new;"]){
  await db.exec("reset role;create function fixture_c4_fail() returns trigger language plpgsql as $$begin "+body+"end$$;create trigger fixture_c4_fail before insert on ga_private.roadmap_consumer_acknowledged for each row execute function fixture_c4_fail()");
  const before=await evidence(db);await fail(()=>a.ack(300));assert.deepEqual(await evidence(db),before);
  await db.exec('drop trigger fixture_c4_fail on ga_private.roadmap_consumer_acknowledged;drop function fixture_c4_fail()');
 }
 assert.deepEqual(await a.ack(300),expected(300,'session.completed','reported'));
 await fail(()=>a.status(300,users.b),'42501');await fail(()=>a.ack(300,null),'42501');
 await db.exec("reset role;update ga_private.roadmap_consumer_access set enabled=false");
 const before=await evidence(db);await fail(()=>a.status(300),'42501');await fail(()=>a.ack(300),'42501');assert.deepEqual(await evidence(db),before);
}));
test('C4-R-A private catalog and candidate-22 routine drift reject installation atomically',()=>fixture(async(db,a)=>{
 const before=await evidence(db);
 for(const [setup,undo,reason] of [
  ['grant select(evidence) on ga_private.roadmap_consumer_received to authenticated','revoke select(evidence) on ga_private.roadmap_consumer_received from authenticated',/private consumer catalog/],
  ["alter function public.ga_roadmap_ack_consumer_event(bigint) set timezone='Asia/Tokyo'","alter function public.ga_roadmap_ack_consumer_event(bigint) set timezone='UTC'",/exact candidate 22 routine/]
 ]){
  await db.exec(setup);await assert.rejects(()=>db.exec(candidate),reason);await db.exec('rollback;'+undo);
  assert.equal((await db.query("select count(*)::int n from pg_attribute where attrelid='ga_private.roadmap_consumer_received'::regclass and attname='normalized' and not attisdropped")).rows[0].n,0);
  assert.deepEqual(await evidence(db),before);
 }
 await install(db);
}));
