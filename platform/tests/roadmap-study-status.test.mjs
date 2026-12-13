import {test} from 'node:test';
import assert from 'node:assert/strict';
import {consumerFixture,enableConsumers,putConsumer,consumerApi,consumerSnapshot,id,users,readCandidate,studyPayload} from './roadmap-consumer-support.mjs';
const c37=await readCandidate('37_roadmap_exact_no_reply.sql'),c38=await readCandidate('38_roadmap_study_status.sql');
const effect=seq=>({from_app:'jlpt',to_app:'rm',kind:'session.completed',src_addr:{task_id:studyPayload.task_id,day_key:studyPayload.day_key},src_clock:null,payload:studyPayload,idempotency_key:'jlpt:session:'+id(seq)});
const status=(a,seq,expected,owner=users.a)=>a.as(owner,'select ga_roadmap_study_status($1,$2::jsonb) r',[seq,expected]).then(r=>r.rows[0].r);
const deny=(fn,code='40001')=>assert.rejects(fn,e=>e.code===code);
async function fixture(fn){const db=await consumerFixture();try{await enableConsumers(db);await db.exec(c37);await fn(db,consumerApi(db));}finally{await db.close()}}
async function evidence(db){
 const e=await consumerSnapshot(db);
 for(const t of ['ga_private.roadmap_study_report_receipts','ga_private.roadmap_study_report_pairs','ga_private.roadmap_consumer_access'])
  e[t]=(await db.query("select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]') r from "+t+" r")).rows[0].r;
 e.clock=(await db.query("select jsonb_build_object('last_value',last_value,'is_called',is_called) r from akatsuki_seq")).rows[0].r;
 return e;
}
test('Review 3 atomic study status rejects a changed event even with a valid sequence-only delivered receipt',()=>fixture(async(db,a)=>{
 await db.exec(c38);await putConsumer(db,300,{kind:'session.completed'});const original=effect(300);
 assert.deepEqual(await status(a,300,original),{seq:300,kind:'session.completed',status:'pending'});
 await db.exec("reset role;update akatsuki_requests set payload=jsonb_set(payload,'{duration}','13') where seq=300");
 await a.study(300);await a.ack(300);
 const proof={seq:300,kind:'session.completed',status:'delivered',outcome:'reported',replayed:true};
 assert.deepEqual(await a.status(300),proof);
 const before=await evidence(db);
 await deny(()=>status(a,300,original));
 const committed={...original,payload:{...original.payload,duration:13}};
 assert.deepEqual(await status(a,300,committed),proof);
 for(const bad of [{...committed,extra:true},{...committed,src_clock:'different'},{...committed,payload:{...committed.payload,words:1}}])await deny(()=>status(a,300,bad));
 for(const bad of [null,[],{huge:'x'.repeat(24577)}])await deny(()=>status(a,300,bad),'22023');
 await deny(()=>status(a,300,committed,users.b),'42501');await deny(()=>status(a,300,committed,null),'42501');
 assert.deepEqual(await evidence(db),before);
 await db.exec('update ga_private.roadmap_consumer_access set enabled=false');
 const revoked=await evidence(db);await deny(()=>status(a,300,committed),'42501');assert.deepEqual(await evidence(db),revoked);
}));
test('Review 3 requires exact candidate-37 catalog, adds one narrow grant and cannot replay installation',()=>fixture(async(db,a)=>{
 const original=await evidence(db);
 for(const [setup,undo,reason] of [
  ["alter function public.ga_roadmap_consumer_status(bigint) set timezone='Asia/Tokyo'","alter function public.ga_roadmap_consumer_status(bigint) set timezone='UTC'",/exact candidate 37 routine/],
  ['grant select(evidence) on ga_private.roadmap_consumer_received to authenticated','revoke select(evidence) on ga_private.roadmap_consumer_received from authenticated',/private consumer catalog/]
 ]){
  await db.exec(setup);await assert.rejects(()=>db.exec(c38),reason);await db.exec('rollback;'+undo);
  assert.equal((await db.query("select to_regprocedure('public.ga_roadmap_study_status(bigint,jsonb)') is null absent")).rows[0].absent,true);
  assert.deepEqual(await evidence(db),original);
 }
 await db.exec(c38);assert.deepEqual(await evidence(db),original);
 for(const [role,expected] of [['authenticated',true],['anon',false],['service_role',false]])assert.equal((await db.query("select has_function_privilege($1,'public.ga_roadmap_study_status(bigint,jsonb)','execute') granted",[role])).rows[0].granted,expected);
 await assert.rejects(()=>db.exec(c38),/already exists or unexpected overload/);await db.exec('rollback');
 assert.deepEqual(await evidence(db),original);
 await putConsumer(db,301);
 await deny(()=>status(a,301,effect(301)),'22023');
}));
