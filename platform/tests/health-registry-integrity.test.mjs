import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {writerFixture,readCandidate,access,users} from './roadmap-shared-writer-support.mjs';
const read=name=>readFile(new URL(name,import.meta.url),'utf8');
const candidate=await readCandidate('39_health_registry_integrity.sql');
const tables=['akatsuki_health_targets','akatsuki_health_counts'];
const routines=['public.akatsuki_health_check()','public.akatsuki_health_flag(uuid,text,text,text,text,jsonb,jsonb,interval)'];
const mutation='INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN';
const deny=fn=>assert.rejects(fn,e=>e.code==='42501');
const scalar=async(db,sql,args=[])=> (await db.query(sql,args)).rows[0].r;

async function fixture(work){
 const db=await writerFixture();
 try{
  await db.exec('alter role service_role bypassrls');
  await db.exec(await read('shared-table-privileges-fixture.sql'));
  await db.exec(await read('health-registry-source-fixture.sql'));
  for(const owner of [users.a,users.b]){
   await db.query("insert into public.akatsuki_health_targets(user_id,id,app,relation,backup) values($1,'fixture','wf','akatsuki_fixture_health_view',false)",[owner]);
   await db.query("insert into public.akatsuki_health_counts(user_id,target,grp,app,n) values($1,'fixture','*','wf',1)",[owner]);
  }
  await work(db);
 }finally{await db.close();}
}
const evidence=async db=>{
 await db.exec('reset role');
 return scalar(db,"select jsonb_build_object('targets',(select coalesce(jsonb_agg(to_jsonb(t) order by user_id,id),'[]') from akatsuki_health_targets t),'counts',(select coalesce(jsonb_agg(to_jsonb(t) order by user_id,target,grp),'[]') from akatsuki_health_counts t),'clock',(select jsonb_build_object('last_value',last_value,'is_called',is_called) from akatsuki_seq)) r");
};
const authority=db=>scalar(db,"select jsonb_build_object('retained_acl',(select jsonb_agg(jsonb_build_array(c.oid,x.grantee,x.grantor,x.privilege_type,x.is_grantable) order by c.oid,x.grantee,x.privilege_type) from pg_class c cross join lateral aclexplode(c.relacl) x where c.oid in ('public.akatsuki_health_targets'::regclass,'public.akatsuki_health_counts'::regclass) and (x.grantee not in ('anon'::regrole,'authenticated'::regrole) or x.privilege_type='SELECT')),'routines',(select jsonb_agg(to_jsonb(p) order by p.oid) from pg_proc p where p.oid in ('public.akatsuki_health_check()'::regprocedure,'public.akatsuki_health_flag(uuid,text,text,text,text,jsonb,jsonb,interval)'::regprocedure)),'defaults',(select jsonb_agg(to_jsonb(d) order by oid) from pg_default_acl d),'memberships',(select jsonb_agg(to_jsonb(m) order by oid) from pg_auth_members m)) r");

test('Review 3 R025 whole-table privilege closure preserves rows, jobs and retained authority',()=>fixture(async db=>{
 const {as}=access(db),before=await evidence(db),prior=await authority(db);
 for(const role of ['anon','authenticated'])for(const table of tables){
  try{await db.exec('begin;set local role '+role+';truncate public.'+table+';rollback;');}
  finally{await db.exec('rollback;reset role');}
 }
 assert.deepEqual(await evidence(db),before);
 await db.exec(candidate);
 assert.deepEqual(await evidence(db),before);assert.deepEqual(await authority(db),prior);
 for(const actor of [users.a,users.b]){
  const other=actor===users.a?users.b:users.a;
  for(const table of tables){
   assert.deepEqual((await as(actor,'select user_id from public.'+table)).rows,[{user_id:actor}]);
   assert.equal((await as(actor,'select user_id from public.'+table+' where user_id=$1',[other])).rows.length,0);
   await deny(()=>as(actor,'delete from public.'+table));
  }
 }
 for(const role of ['anon','authenticated'])for(const table of tables){
  await db.exec('reset role');
  assert.equal(await scalar(db,"select has_table_privilege($1,$2,$3) or has_any_column_privilege($1,$2,'INSERT,UPDATE,REFERENCES') r",[role,'public.'+table,mutation]),false);
  try{await deny(()=>db.exec('begin;set local role '+role+';truncate public.'+table+';rollback;'));}
  finally{await db.exec('rollback;reset role');}
 }
 for(const fn of routines)for(const role of ['anon','authenticated'])
  assert.equal(await scalar(db,"select has_function_privilege($1,$2,'execute') r",[role,fn]),false);
 assert.deepEqual(await evidence(db),before);
 await db.exec(candidate);assert.deepEqual(await authority(db),prior);assert.deepEqual(await evidence(db),before);
 await db.exec("set role service_role;update public.akatsuki_health_counts set n=2;reset role;");
 assert.equal(await scalar(db,'select count(*)::int r from public.akatsuki_health_counts where n=2'),2);
}));

test('Review 3 health registry refuses column/ACL, writer/view and routine drift atomically',()=>fixture(async db=>{
 const before=await evidence(db),acl=()=>scalar(db,"select jsonb_agg(jsonb_build_array(relname,relacl) order by relname) r from pg_class where oid in ('public.akatsuki_health_targets'::regclass,'public.akatsuki_health_counts'::regclass)");
 for(const [setup,undo,reason] of [
  ['grant update(n) on public.akatsuki_health_counts to authenticated','revoke update(n) on public.akatsuki_health_counts from authenticated',/catalog or column ACL changed/],
  ['grant select on public.akatsuki_health_counts to public','revoke select on public.akatsuki_health_counts from public',/unexpected table ACL/],
  ['create view public.fixture_health_view as select * from public.akatsuki_health_counts;grant update on public.fixture_health_view to authenticated','drop view public.fixture_health_view',/writable dependent view/],
  ["create function public.fixture_health_writer() returns void language sql security definer as 'delete from public.akatsuki_health_counts'","drop function public.fixture_health_writer()",/unclassified direct writer/],
  ['grant execute on function public.akatsuki_health_check() to authenticated','revoke execute on function public.akatsuki_health_check() from authenticated',/exact privileged routine or ACL/],
  ["alter function public.akatsuki_health_check() set search_path=''","alter function public.akatsuki_health_check() set search_path=public",/exact privileged routine or ACL/]
 ]){
  await db.exec(setup);const changed=await acl();
  await assert.rejects(()=>db.exec(candidate),reason);await db.exec('rollback');
  assert.deepEqual(await acl(),changed);assert.deepEqual(await evidence(db),before);await db.exec(undo);
 }
 await db.exec(candidate);assert.deepEqual(await evidence(db),before);
}));

test('Review 3 original R025 job still writes isolated owner counts after closure',()=>fixture(async db=>{
 for(const name of ['apps.sql','routes.sql'])await db.exec(await read('../acceptance/roadmap-exact-callers/publisher/'+name));
 await db.exec("alter table akatsuki_apps add column if not exists health text;alter table akatsuki_apps add column if not exists backup text;alter table akatsuki_violations add column if not exists code text;");
 await db.exec(await read('health-registry-backup-catalog-fixture.sql'));
 await db.exec("create view public.akatsuki_fixture_health_view with (security_invoker=true) as select user_id,item_key from public.akatsuki_state where doc='review3-health'");
 await db.exec("update public.akatsuki_health_targets set group_cols=array['item_key']");
 for(const owner of [users.a,users.b]){
  await db.query("insert into akatsuki_apps(user_id,id,name,pattern) values($1,'wf','Synthetic app','document')",[owner]);
  await db.query("insert into akatsuki_state(user_id,doc,path,item_key,owner_app,updated_by,value) values($1,'review3-health','records','one','fixture','fixture','{\"keep\":true}')",[owner]);
 }
 const snapshot="select jsonb_build_object('state',(select jsonb_agg(to_jsonb(s) order by user_id,doc,path,item_key) from akatsuki_state s),'requests',(select jsonb_agg(to_jsonb(q) order by seq) from akatsuki_requests q),'links',(select jsonb_agg(to_jsonb(l) order by id) from akatsuki_links l),'archive',(select jsonb_agg(to_jsonb(b) order by user_id,day,tbl) from akatsuki_backup b)) r";
 const original=await scalar(db,snapshot);
 await db.exec(candidate);const routineBefore=await authority(db);
 const n=await scalar(db,'select public.akatsuki_health_check() r');assert.ok(Number.isInteger(n)&&n>=0);
 for(const actor of [users.a,users.b]){
  const rows=(await access(db).as(actor,"select user_id,target,grp,n from public.akatsuki_health_counts where target='fixture' or (target='akatsuki_state' and grp='review3-health/records') order by target,grp")).rows;
  assert.deepEqual(rows,[{user_id:actor,target:'akatsuki_state',grp:'review3-health/records',n:1},{user_id:actor,target:'fixture',grp:'one',n:1}]);
 }
 await db.exec('reset role');assert.deepEqual(await scalar(db,snapshot),original);assert.deepEqual(await authority(db),routineBefore);
}));
