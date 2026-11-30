import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {writerFixture,readCandidate,enableWriters,writerApi,documentTarget,id,access,users} from './roadmap-shared-writer-support.mjs';
import {baselineGrants} from './shared-table-privileges-support.mjs';
const candidate=await readCandidate('36_legacy_writer_closure.sql');
const legacy=["public.akatsuki_place_add(text,text,text)","public.akatsuki_place_edit(text,jsonb,text)","public.akatsuki_place_retire(text,text)","public.akatsuki_place_here(text,timestamptz,text,text,text,boolean,text)","public.akatsuki_place_restore(text,text)"];
const read=name=>readFile(new URL(name,import.meta.url),'utf8');
const paths=['26_roadmap_suggestion_publication.sql','27_calendar_shared_writers.sql','28_calendar_collection_reads.sql','29_calendar_rejection_evidence.sql','30_calendar_replacement_protection.sql','31_calendar_consumer_validation.sql'];
async function fixture(work){
 const db=await writerFixture();
 try{
  await db.exec('alter role service_role bypassrls');
  await db.exec(await read('shared-table-privileges-fixture.sql'));await db.exec(baselineGrants);
  await db.exec(await readCandidate('25_shared_table_privileges.sql'));
  for(const file of paths)await db.exec(await readCandidate(file));
  await db.exec(await read('wf-purchase-plan-fixture.sql'));await db.exec(await readCandidate('32_wf_purchase_plan.sql'));
  await db.exec(await read('place-visit-fixture.sql'));await db.exec(await readCandidate('33_place_visit.sql'));
  await db.exec(await read('state-recovery-fixture.sql'));await db.exec(await readCandidate('34_state_recovery.sql'));
  await db.exec(await readCandidate('35_calendar_collection_capacity.sql'));await db.exec(await read('legacy-writer-closure-fixture.sql'));
  await enableWriters(db);
  await work(db);
 }finally{await db.close();}
}
const deny=fn=>assert.rejects(fn,e=>e.code==='42501');
async function evidence(db){
 await db.exec('reset role');
 return (await db.query("select jsonb_build_object('state',(select coalesce(jsonb_agg(to_jsonb(s) order by user_id,doc,path,item_key),'[]') from akatsuki_state s),'places',(select coalesce(jsonb_agg(to_jsonb(s) order by user_id,id),'[]') from akatsuki_places s),'calendar',(select coalesce(jsonb_agg(to_jsonb(s) order by user_id),'[]') from calendar_app_sukkiri s),'visits',(select coalesce(jsonb_agg(to_jsonb(s) order by user_id,device,since),'[]') from akatsuki_visits s),'receipts',(select coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),'[]') from ga_private.roadmap_shared_receipts r),'clock',(select jsonb_build_object('last_value',last_value,'is_called',is_called) from akatsuki_seq)) r")).rows[0].r;
}
test('N9 atomic closure preserves rows and receipts; exact signed successor still saves and replays, owner reads remain',()=>fixture(async db=>{
 const api=writerApi(db),saved=await api.write(documentTarget,null,{op:'put',value:{keep:'日本語'}},id(3601));
 const before=await evidence(db);
 await db.exec(candidate);assert.deepEqual(await evidence(db),before);
 const replay=await api.write(documentTarget,null,{op:'put',value:{keep:'日本語'}},id(3601));
 assert.equal(replay.replayed,true);assert.equal(replay.applied_revision,saved.applied_revision);
 const {as}=access(db);
 for(const role of ['anon','authenticated','service_role']){
  await db.exec('reset role');
  for(const f of legacy)assert.equal((await db.query("select has_function_privilege($1,$2,'execute') r",[role,f])).rows[0].r,false);
 }
 assert.equal((await as(users.a,"select count(*)::int n from public.akatsuki_state where doc='task_tags'")).rows[0].n,1);
 assert.equal((await as(users.b,"select count(*)::int n from public.akatsuki_state where doc='task_tags'")).rows[0].n,0);
 for(const table of ['akatsuki_state','akatsuki_places','calendar_app_sukkiri','akatsuki_visits']){
  await deny(()=>as(users.a,"delete from public."+table));
  await db.exec('reset role');
  assert.equal((await db.query("select has_any_column_privilege('authenticated',$1,'INSERT,UPDATE,REFERENCES') r",['public.'+table])).rows[0].r,false);
 }
 await db.exec('reset role');
 await deny(()=>db.query("select public.akatsuki_place_add('Refused','cafe','rm')"));
 assert.deepEqual(await evidence(db),before);
 const fresh=await api.write(documentTarget,saved.current.revision,{op:'put',value:{next:true}},id(3602));
 assert.equal(fresh.status,'saved');
}));
test('N9 refuses unexpected column grant, writable dependent view, and new direct writer before changing authority',()=>fixture(async db=>{
 const acl=async()=>{await db.exec('reset role');return (await db.query("select jsonb_agg(jsonb_build_array(relname,relacl) order by relname) r from pg_class where oid in ('akatsuki_state'::regclass,'akatsuki_places'::regclass,'calendar_app_sukkiri'::regclass,'akatsuki_visits'::regclass)")).rows[0].r;};
 for(const [setup,cleanup,reason] of [
  ['grant update(value) on public.akatsuki_state to authenticated','revoke update(value) on public.akatsuki_state from authenticated',/catalog or column ACL changed/],
  ['create view public.n9_unreviewed_view as select * from public.akatsuki_state;grant update on public.n9_unreviewed_view to authenticated','drop view public.n9_unreviewed_view',/writable dependent view/],
  ["create function public.n9_unreviewed_writer() returns void language plpgsql security definer as $$begin delete from public.akatsuki_state;end$$",'drop function public.n9_unreviewed_writer()',/unclassified writer/]
 ]){
  await db.exec(setup);const before=await acl();
  await assert.rejects(()=>db.exec(candidate),reason);await db.exec('rollback');
  assert.deepEqual(await acl(),before);await db.exec(cleanup);
 }
 const prior=await evidence(db);await db.exec(candidate);assert.deepEqual(await evidence(db),prior);
 await assert.rejects(()=>db.exec(candidate),/unexpected table ACL|requires candidate 25/);await db.exec('rollback');assert.deepEqual(await evidence(db),prior);
}));
