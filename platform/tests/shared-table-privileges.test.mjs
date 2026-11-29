import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fixture,candidate,targets,baselineGrants,aclSnapshot,preservedSnapshot,scalar,access,users} from './shared-table-privileges-support.mjs';

const denied = work => assert.rejects(work,e=>e.code==='42501');
const stateInsert = `insert into akatsuki_state(doc,path,owner_app,updated_by,value) values('privilege-test','own','rm','rm','{"keep":"日本語"}') returning user_id,value,seq`;
async function usingFixture(t,options){const db=await fixture(options);t.after(()=>db.close());return db}
async function seed(db){
 const {as}=access(db);
 for(const user of [users.a,users.b]) {
  await as(user,stateInsert);
  await as(user,`insert into akatsuki_vocab(ns,id,schema) values('enum','place_class','{"values":["home","office","transit","cafe","out"]}')`);
  await as(user,`select * from akatsuki_place_add('Shared name','cafe','rm')`);
  await db.exec(`set akatsuki.app='cal'`);
  await as(user,`insert into calendar_app_sukkiri(user_id,payload) values($1,'{"away":["2026-11-29"],"cycles":[{"id":"one","kind":"digital"}]}')`,[user]);
 }
 await db.exec('reset role');
}

for(const modernGuard of [false,true]) test(`candidate preserves data, clocks and non-target authority; repeat is exact (${modernGuard?'candidate 23':'legacy'} guard)`,async t=>{
 const db=await usingFixture(t,{modernGuard});await seed(db);
 const before=await scalar(db,preservedSnapshot);await db.exec(candidate);
 assert.deepEqual(await scalar(db,preservedSnapshot),before);
 const after=await scalar(db,aclSnapshot);await db.exec(candidate);
 assert.deepEqual(await scalar(db,aclSnapshot),after);assert.deepEqual(await scalar(db,preservedSnapshot),before);
 for(const table of targets)for(const role of ['anon','authenticated','service_role','postgres'])for(const privilege of ['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','TRIGGER','REFERENCES','MAINTAIN']) {
  const expected=['postgres','service_role'].includes(role)||(['SELECT','INSERT','UPDATE','DELETE'].includes(privilege)&&(role==='authenticated'||table==='calendar_app_sukkiri'));
  assert.equal(await scalar(db,`select has_table_privilege('${role}','public.${table}','${privilege}') data`),expected,`${role} ${table} ${privilege}`);
 }
});

test('baseline whole-table operations bypass row ownership; candidate denies them for both browser roles',async t=>{
 const db=await usingFixture(t);await seed(db);
 await db.exec(`create schema privilege_probe;grant usage,create on schema privilege_probe to anon,authenticated;
  create function privilege_probe.trigger_fn() returns trigger language plpgsql as $$begin return new;end$$;`);
 const keys={akatsuki_state:'user_id uuid,doc text,path text,item_key text',akatsuki_places:'user_id uuid,id text',calendar_app_sukkiri:'user_id uuid'};
 const statements=table=>[
  `truncate public.${table}`,
  `create trigger privilege_probe before insert on public.${table} for each row execute function privilege_probe.trigger_fn()`,
  `create table privilege_probe.child(${keys[table]},foreign key(${keys[table].split(',').map(c=>c.split(' ')[0]).join(',')}) references public.${table})`
 ];
 const run=async(role,statement)=>{try{await db.exec(`begin;set local role ${role};${statement};rollback`)}finally{await db.exec('rollback;reset role')}};
 const before=await scalar(db,preservedSnapshot);
 for(const table of targets)for(const statement of statements(table))await run('authenticated',statement);
 for(const statement of statements('calendar_app_sukkiri'))await run('anon',statement);
 assert.deepEqual(await scalar(db,preservedSnapshot),before);
 await db.exec(candidate);
 for(const role of ['anon','authenticated'])for(const table of targets)for(const statement of statements(table))await denied(()=>run(role,statement));
 assert.deepEqual(await scalar(db,preservedSnapshot),before);
});

test('legacy owner A/B DML and place RPCs still work; foreign and anonymous writes remain denied',async t=>{
 const db=await usingFixture(t);await seed(db);await db.exec(candidate);const {as}=access(db);
 for(const [actor,other] of [[users.a,users.b],[users.b,users.a]]) {
  assert.ok((await as(actor,`update akatsuki_state set value='{"changed":true}' where doc='privilege-test' returning seq`)).rows[0].seq>0);
  assert.equal((await as(actor,`update akatsuki_state set value='null' where user_id=$1 returning user_id`,[other])).rows.length,0);
  await denied(()=>as(actor,`insert into akatsuki_state(user_id,doc,path,owner_app,updated_by) values($1,'foreign','bad','rm','rm')`,[other]));
  await as(actor,`select akatsuki_place_edit('shared-name','{"label":"Edited cafe","ord":2}','rm')`);
  await as(actor,`select akatsuki_place_retire('shared-name','rm')`);
  const places=(await as(actor,'select * from akatsuki_places')).rows;assert.equal(places.length,1);assert.equal(places[0].user_id,actor);assert.ok(places[0].retired_at);
  await denied(()=>as(actor,`insert into akatsuki_places(id,label,class,added_by) values('direct','Direct','cafe','rm')`));
  assert.equal((await as(actor,`delete from akatsuki_places returning id`)).rows.length,0);
  assert.equal((await as(actor,`delete from akatsuki_state where doc='privilege-test' returning user_id`)).rows.length,1);
 }
 await denied(()=>as(null,stateInsert));
 await denied(()=>as(null,`select * from akatsuki_place_add('Anonymous','cafe','rm')`));
 await denied(()=>as(null,`insert into calendar_app_sukkiri(user_id) values($1)`,[users.a]));
});

test('Calendar/Sukkiri legacy triggers keep owner writes, warn logs and foreign-row isolation',async t=>{
 const db=await usingFixture(t);await seed(db);await db.exec(candidate);const {as}=access(db);
 for(const [actor,other] of [[users.a,users.b],[users.b,users.a]]) {
  await db.exec(`set akatsuki.app='sukkiri'`);
  await as(actor,`update calendar_app_sukkiri set payload='{"garbage":["kept"],"cycles":[{"id":"home","kind":"home"}]}' where user_id=$1`,[actor]);
  assert.deepEqual((await as(actor,`select value from akatsuki_state where doc='calapp_sukkiri' and path='garbage'`)).rows,[{value:['kept']}]);
  assert.ok((await as(actor,`select * from akatsuki_violations`)).rows.length>0);
  assert.equal((await as(actor,`update calendar_app_sukkiri set payload='{}' where user_id=$1 returning user_id`,[other])).rows.length,0);
  assert.equal((await as(actor,`delete from calendar_app_sukkiri where user_id=$1 returning user_id`,[other])).rows.length,0);
  assert.equal((await as(actor,`delete from calendar_app_sukkiri where user_id=$1 returning user_id`,[actor])).rows.length,1);
 }
});

const driftCases=[
 ['PUBLIC grant','grant truncate on akatsuki_state to public'],
 ['unexpected direct role','create role extra_reader;grant select on akatsuki_places to extra_reader'],
 ['inherited grant','create role shared_parent;grant truncate on akatsuki_state to shared_parent;grant shared_parent to authenticated'],
 ['SET-only membership','create role shared_parent;grant shared_parent to authenticated with inherit false,set true'],
 ['membership without SET','create role shared_parent;grant shared_parent to anon with inherit false,set false'],
 ['column REFERENCES','grant references(user_id) on calendar_app_sukkiri to authenticated'],
 ['PUBLIC column grant','grant references(id) on akatsuki_places to public'],
 ['grant option','grant trigger on akatsuki_places to authenticated with grant option'],
 ['partial containment','revoke truncate on akatsuki_places from authenticated'],
 ['missing DML','revoke update on calendar_app_sukkiri from authenticated'],
 ['missing service privilege','revoke maintain on akatsuki_state from service_role'],
 ['browser bypass','alter role anon bypassrls'],
 ['browser login','alter role authenticated login'],
 ['service authority','alter role service_role nobypassrls'],
 ['changed owner','alter table calendar_app_sukkiri owner to service_role'],
 ['disabled RLS','alter table calendar_app_sukkiri disable row level security'],
 ['broader policy','create policy unexpected on calendar_app_sukkiri using(true)'],
 ['column drift','alter table calendar_app_sukkiri add column extra text'],
 ['constraint drift','alter table calendar_app_sukkiri drop constraint calendar_app_sukkiri_user_id_fkey'],
 ['disabled trigger','alter table calendar_app_sukkiri disable trigger akatsuki_sukkiri_shred'],
 ['changed trigger body',`create or replace function akatsuki_sukkiri_shred() returns trigger language plpgsql as $$begin return new;end$$`],
 ['trigger configuration','alter function akatsuki_state_guard() set search_path=public'],
];
for(const [label,drift] of driftCases)test(`candidate aborts atomically on ${label}`,async t=>{
 const db=await usingFixture(t);await seed(db);await db.exec(drift);
 const acl=await scalar(db,aclSnapshot),preserved=await scalar(db,preservedSnapshot);
 await assert.rejects(()=>db.exec(candidate),/review shared table privileges/);await db.exec('rollback');
 assert.deepEqual(await scalar(db,aclSnapshot),acl);assert.deepEqual(await scalar(db,preservedSnapshot),preserved);
});

test('default ACLs are preserved, including broad grants on newly created unrelated tables',async t=>{
 const db=await usingFixture(t);await db.exec('create role future_owner;alter default privileges for role future_owner in schema public grant references on tables to anon');
 const before=await scalar(db,preservedSnapshot);await db.exec(candidate);assert.deepEqual(await scalar(db,preservedSnapshot),before);
 await db.exec('create table public.future_unrelated(id int)');
 assert.equal(await scalar(db,`select has_table_privilege('anon','future_unrelated','TRUNCATE') data`),true);
 // A table replacement/regrant is not silently considered contained.
 await db.exec(baselineGrants);await db.exec(candidate);
 assert.equal(await scalar(db,`select has_table_privilege('authenticated','akatsuki_state','TRUNCATE') data`),false);
});


test('T1: ANALYZE changes both raw pg_class estimates without changing preservation evidence',async t=>{
 const db=await usingFixture(t);await seed(db);
 await db.exec(`create table public.fixture_g0_stats_probe(id integer not null,payload text) with (autovacuum_enabled=false);
  insert into public.fixture_g0_stats_probe select n,repeat('x',128) from generate_series(1,256) n;`);
 const stats=()=>scalar(db,`select jsonb_build_object('pages',relpages,'tuples',reltuples) data
  from pg_class where oid='public.fixture_g0_stats_probe'::regclass`);
 const rawBefore=await stats(),before=await scalar(db,preservedSnapshot),acl=await scalar(db,aclSnapshot);
 await db.exec('analyze public.fixture_g0_stats_probe');
 const rawAfter=await stats();
 // Positive control: both omitted fields really changed, not a no-op ANALYZE.
 assert.notEqual(rawAfter.pages,rawBefore.pages);
 assert.notEqual(rawAfter.tuples,rawBefore.tuples);
 assert.deepEqual(await scalar(db,preservedSnapshot),before);
 assert.deepEqual(await scalar(db,aclSnapshot),acl);
 for(const relation of before.relations){
  assert.equal(Object.hasOwn(relation,'relpages'),false);
  assert.equal(Object.hasOwn(relation,'reltuples'),false);
 }
});

test('T1: preservation still detects meaningful catalog and ACL changes',async t=>{
 const db=await usingFixture(t);await seed(db);
 await db.exec('create table public.fixture_g0_stats_probe(id integer);grant select on public.fixture_g0_stats_probe to authenticated');
 const before=await scalar(db,preservedSnapshot),acl=await scalar(db,aclSnapshot);
 for(const [label,field,statement] of [
  ['unrelated ACL','relations','revoke select on public.fixture_g0_stats_probe from authenticated'],
  ['target ownership','relations','alter table public.calendar_app_sukkiri owner to service_role'],
  ['target RLS','relations','alter table public.calendar_app_sukkiri disable row level security'],
  ['target column ACL','columns','grant references(user_id) on public.calendar_app_sukkiri to authenticated'],
  ['policy','policies','create policy fixture_g0_broader on public.calendar_app_sukkiri using(true)'],
  ['trigger','triggers','alter table public.calendar_app_sukkiri disable trigger akatsuki_sukkiri_shred'],
  ['routine grant','routines','revoke execute on function public.akatsuki_sukkiri_shred() from public']
 ]){
  await db.exec('begin;'+statement);
  try{assert.notDeepEqual((await scalar(db,preservedSnapshot))[field],before[field],label)}
  finally{await db.exec('rollback')}
  assert.deepEqual(await scalar(db,preservedSnapshot),before,label+' rollback');
 }
 // Target table ACLs are deliberately omitted here and compared separately,
 // including MAINTAIN; neither this correction nor ANALYZE weakens that check.
 await db.exec('begin;revoke maintain on public.akatsuki_state from authenticated');
 try{
  assert.notDeepEqual(await scalar(db,aclSnapshot),acl);
  assert.equal(await scalar(db,"select has_table_privilege('authenticated','public.akatsuki_state','MAINTAIN') data"),false);
 }finally{await db.exec('rollback')}
 assert.deepEqual(await scalar(db,aclSnapshot),acl);
 assert.deepEqual(await scalar(db,preservedSnapshot),before);
});
