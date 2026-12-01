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

test('Review 3 optional exact scheduled sweep is guarded, retains privileged ACL, and remains callable only as a privileged job',()=>fixture(async db=>{
 await db.exec(await read('visit-sweep-source-fixture.sql'));
 const sig='public.akatsuki_visit_sweep()';
 const routine=async()=> (await db.query("select jsonb_build_object('body',md5(replace(prosrc,chr(13),'')),'acl',proacl,'oid',oid) r from pg_proc where oid=$1::regprocedure",[sig])).rows[0].r;
 const prior=await routine();assert.equal(prior.body,'ca334f56018e231ca297314d668796df');
 const before=await evidence(db);
 for(const [setup,cleanup,reason] of [
  ['grant execute on function public.akatsuki_visit_sweep() to authenticated','revoke execute on function public.akatsuki_visit_sweep() from authenticated',/exact visit sweep definition or ACL/],
  ["alter function public.akatsuki_visit_sweep() set search_path=''","alter function public.akatsuki_visit_sweep() set search_path=public",/exact visit sweep definition or ACL/],
  ["create function public.akatsuki_visit_sweep(integer) returns integer language sql as 'select 0'","drop function public.akatsuki_visit_sweep(integer)",/visit sweep overload/],
  ["alter function public.akatsuki_distance_m(double precision,double precision,double precision,double precision) stable","alter function public.akatsuki_distance_m(double precision,double precision,double precision,double precision) immutable",/visit sweep distance dependency/],
  ['alter table public.akatsuki_stop_settings add column unexpected text','alter table public.akatsuki_stop_settings drop column unexpected',/visit sweep settings catalog/]
 ]){
  await db.exec(setup);const authority=await routine();
  await assert.rejects(()=>db.exec(candidate),reason);await db.exec('rollback');
  assert.deepEqual(await routine(),authority);assert.deepEqual(await evidence(db),before);await db.exec(cleanup);
 }
 await db.exec(candidate);const installed=await routine();
 assert.equal(installed.body,'6076c90b669188310837bfb9b668df37');assert.equal(installed.oid,prior.oid);assert.deepEqual(installed.acl,prior.acl);
 assert.deepEqual(await evidence(db),before);
 await db.query("insert into public.akatsuki_visits(user_id,device,since,last_seen_at,lat,lng,source_app) values($1,'stale',now()-interval '1 hour',now()-interval '20 minutes',35,139,'fixture'),($2,'fresh',now()-interval '1 hour',now(),35,139,'fixture')",[users.a,users.b]);
 await db.query("insert into public.akatsuki_visits(user_id,device,since,until,last_seen_at,lat,lng,source_app) values($1,'overlap',now()-interval '2 hours',now()-interval '30 minutes',now()-interval '30 minutes',35,139,'fixture'),($2,'foreign-overlap',now()-interval '3 hours',now()-interval '30 minutes',now()-interval '30 minutes',35,139,'fixture')",[users.a,users.b]);
 const pending=await evidence(db),{as}=access(db);
 await deny(()=>as(users.a,'select public.akatsuki_visit_sweep()'));
 await db.exec('reset role');
 await db.exec("create function public.fixture_sweep_wrapper() returns int language sql security definer set search_path='' as $wrapper$select public.akatsuki_visit_sweep()$wrapper$;grant execute on function public.fixture_sweep_wrapper() to authenticated");
 await deny(()=>as(users.a,'select public.fixture_sweep_wrapper()'));
 await db.exec('reset role');await db.exec('drop function public.fixture_sweep_wrapper()');
 assert.deepEqual(await evidence(db),pending);
 assert.equal((await db.query('select public.akatsuki_visit_sweep() n')).rows[0].n,1);
 const closed=await evidence(db),row=closed.visits.find(x=>x.device==='stale');
 assert.equal(row.until,row.last_seen_at);assert.equal(row.end_reason,'gap');
 assert.equal(row.merged_into,pending.visits.find(x=>x.device==='overlap').seq);
 for(const device of ['overlap','foreign-overlap'])assert.deepEqual(closed.visits.find(x=>x.device===device),pending.visits.find(x=>x.device===device));
 assert.deepEqual(closed.visits.find(x=>x.device==='fresh'),pending.visits.find(x=>x.device==='fresh'));
 assert.equal((await db.query('select public.akatsuki_visit_sweep() n')).rows[0].n,0);
 const granted=(await db.query("select has_function_privilege('service_role',$1,'execute') ok",[sig])).rows[0].ok;
 if(granted){await db.exec('set role service_role');assert.equal((await db.query('select public.akatsuki_visit_sweep() n')).rows[0].n,0);await db.exec('reset role');}
 assert.deepEqual(await evidence(db),closed);
}));
