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

const jobCandidate=await readCandidate('40_health_report_processing.sql');
const drain=()=> 'select ga_private.health_report_drain() r';
const retainedJobAcl=db=>scalar(db,"select jsonb_agg(jsonb_build_array(p.oid,p.proowner,p.proacl,pg_get_function_arguments(p.oid),p.proargnames) order by p.oid) r from pg_proc p where p.oid in ('public.akatsuki_health_check()'::regprocedure,'public.akatsuki_health_flag(uuid,text,text,text,text,jsonb,jsonb,interval)'::regprocedure)");
const eventRows=db=>scalar(db,"select coalesce(jsonb_agg(to_jsonb(q) order by seq),'[]') r from public.akatsuki_requests q");
const findings=db=>scalar(db,"select coalesce(jsonb_agg(to_jsonb(v) order by seq),'[]') r from public.akatsuki_violations v");
async function installJob(db){
 await db.exec('alter table public.akatsuki_violations add column if not exists code text');
 await db.exec(candidate);
 const before=await evidence(db),acl=await retainedJobAcl(db),events=await eventRows(db),logs=await findings(db);
 await db.exec(jobCandidate);
 assert.deepEqual(await evidence(db),before);assert.deepEqual(await retainedJobAcl(db),acl);
 assert.deepEqual(await eventRows(db),events);assert.deepEqual(await findings(db),logs);
}
async function report(db,key,owner,payload,options={}){
 const r=await db.query("insert into public.akatsuki_requests(user_id,from_app,to_app,kind,src_addr,payload,idempotency_key,status,reply,reply_seq,next_try_at,delivered_at) values($1,'wf',$2,'health.report','{\"fixture\":true}',$3,$4,$5,$6,$7,case when $8 then now()+interval '1 day' else null end,case when $5<>'pending' then now() else null end) returning seq",
 [owner,options.to||'hub',payload,key,options.status||'pending',options.reply??null,options.replySeq??null,!!options.future]);
 return r.rows[0].seq;
}
const good={build:'synthetic',device:'browser',checks:[{id:'shrink',ok:false,n:1,prev:9},{id:'healthy',ok:true}]};
const quiet={checks:[{id:'healthy',ok:true}]};
const getEvent=(db,key)=>scalar(db,"select to_jsonb(q) r from public.akatsuki_requests q where idempotency_key=$1",[key]);

test('Review 3 exact locked health drain retains malformed, deferred, inconsistent and terminal reports without blocking valid work',()=>fixture(async db=>{
 await db.exec('alter table public.akatsuki_violations add column if not exists code text');
 const before=await evidence(db);
 await assert.rejects(()=>db.exec(jobCandidate),/candidate 39 required/);await db.exec('rollback');assert.deepEqual(await evidence(db),before);
 await installJob(db);
 for(const role of ['anon','authenticated','service_role'])
  assert.equal(await scalar(db,"select has_function_privilege($1,'ga_private.health_report_drain()','execute') r",[role]),false);
 const a=await report(db,'health40-a',users.a,good);
 const b=await report(db,'health40-b',users.b,quiet);
 await report(db,'health40-empty',users.a,{checks:[]});
 for(const [key,payload,options] of [
  ['bad-array',{checks:'not-an-array'},{}],['bad-boolean',{checks:[{id:'bad',ok:'false'}]},{}],
  ['bad-id',{checks:[{ok:false}]},{}],['deferred',good,{future:true}],
  ['reply',good,{reply:{legacy:true},replySeq:77}],['rejected',good,{status:'rejected'}],
  ['wrong-target',good,{to:'rm'}]
 ])await report(db,'health40-'+key,users.a,payload,options);
 const saved=await eventRows(db),logs=await findings(db);
 assert.equal(await scalar(db,drain()),1);
 const after=await eventRows(db),newLogs=await findings(db);
 const completed=new Set(['health40-a','health40-b','health40-empty']);
 for(const original of saved){
  const actual=after.find(r=>r.seq===original.seq);
  if(completed.has(original.idempotency_key)){
   assert.equal(actual.status,'delivered');assert.ok(actual.delivered_at);
   assert.deepEqual(actual,{...original,status:'delivered',delivered_at:actual.delivered_at,next_try_at:null});
  }else assert.deepEqual(actual,original);
 }
 const additions=newLogs.filter(v=>!logs.some(old=>old.seq===v.seq));
 assert.equal(additions.length,1);assert.equal(additions[0].user_id,users.a);
 assert.equal(additions[0].path,'shrink');assert.equal(String(additions[0].after_val.seq),String(a));
 assert.equal((await getEvent(db,'health40-b')).seq,b);
 const noOp={events:after,logs:newLogs,registry:await evidence(db)};
 assert.equal(await scalar(db,drain()),0);
 assert.deepEqual({events:await eventRows(db),logs:await findings(db),registry:await evidence(db)},noOp);
}));

test('Review 3 privileged wrappers cannot invoke health jobs, and suppressed writes cannot acknowledge a report',()=>fixture(async db=>{
 await installJob(db);
 await report(db,'health40-fault',users.a,good);
 const {as}=access(db),before=await eventRows(db),logs=await findings(db);
 const calls=['public.akatsuki_health_check()',"public.akatsuki_health_flag('"+users.b+"'::uuid,'AK404','wf','health.report','wrapper',null,null,null)",'ga_private.health_report_drain()'];
 for(let i=0;i<calls.length;i++){
  await db.exec('reset role');
  await db.exec('create function public.fixture_health_wrapper_'+i+"() returns int language sql security definer set search_path='' as $wrapper$select "+calls[i]+"$wrapper$;grant execute on function public.fixture_health_wrapper_"+i+'() to authenticated');
  await deny(()=>as(users.a,'select public.fixture_health_wrapper_'+i+'()'));
  await db.exec('reset role');await db.exec('drop function public.fixture_health_wrapper_'+i+'()');
 }
 assert.deepEqual(await eventRows(db),before);assert.deepEqual(await findings(db),logs);
 for(const [table,action,diagnostic] of [
  ['akatsuki_requests','update',/acknowledgement did not retain exact event/],
  ['akatsuki_violations','insert',/finding did not retain exact evidence/]
 ]){
  await db.exec("create function fixture_health_suppress() returns trigger language plpgsql as $fault$begin return null;end$fault$;create trigger fixture_health_suppress before "+action+" on public."+table+" for each row execute function fixture_health_suppress()");
  try{await assert.rejects(()=>scalar(db,drain()),diagnostic);}
  finally{await db.exec('rollback;drop trigger fixture_health_suppress on public.'+table+';drop function fixture_health_suppress()');}
  assert.deepEqual(await eventRows(db),before);assert.deepEqual(await findings(db),logs);
 }
 // Nontransactional sequence gaps after an attempted finding are allowed;
 // never reset the clock. The original pending request is still retryable.
 assert.equal(await scalar(db,drain()),1);
 assert.equal((await getEvent(db,'health40-fault')).status,'delivered');
}));

test('Review 3 actual revised health check uses its locked drain and preserves prior monitoring behavior',()=>fixture(async db=>{
 for(const name of ['apps.sql','routes.sql'])await db.exec(await read('../acceptance/roadmap-exact-callers/publisher/'+name));
 await db.exec("alter table akatsuki_apps add column if not exists health text;alter table akatsuki_apps add column if not exists backup text;");
 await db.exec(await read('health-registry-backup-catalog-fixture.sql'));
 await db.exec("create view public.akatsuki_fixture_health_view with (security_invoker=true) as select user_id,item_key from public.akatsuki_state where doc='review3-health'");
 await db.exec("update public.akatsuki_health_targets set group_cols=array['item_key']");
 for(const owner of [users.a,users.b]){
  await db.query("insert into akatsuki_apps(user_id,id,name,pattern) values($1,'wf','Synthetic app','document')",[owner]);
  await db.query("insert into akatsuki_state(user_id,doc,path,item_key,owner_app,updated_by,value) values($1,'review3-health','records','one','fixture','fixture','{\"keep\":true}')",[owner]);
  await db.query("insert into akatsuki_routes(user_id,from_app,to_app,kind,state) values($1,'wf','hub','health.report','proposed')",[owner]);
 }
 await installJob(db);
 await report(db,'health40-job-good',users.a,good);
 await report(db,'health40-job-bad',users.b,{checks:null});
 await report(db,'health40-job-other',users.b,quiet,{to:'rm',status:'delivered'});
 const rows=await eventRows(db),bad=await getEvent(db,'health40-job-bad');
 // A pre-existing scratch object must not be truncated or reused.
 await db.exec("create temp table _ak_now(keep text);insert into _ak_now values('keep')");
 await assert.rejects(()=>scalar(db,'select public.akatsuki_health_check() r'),/already exists/);
 await db.exec('rollback');
 assert.equal(await scalar(db,'select keep r from pg_temp._ak_now'),'keep');
 assert.deepEqual(await eventRows(db),rows);
 await db.exec('drop table pg_temp._ak_now');
 const n=await scalar(db,'select public.akatsuki_health_check() r');assert.ok(Number.isInteger(n)&&n>=1);
 assert.deepEqual(await getEvent(db,'health40-job-bad'),bad);
 assert.equal((await getEvent(db,'health40-job-good')).status,'delivered');
 for(const [actor,state] of [[users.a,'live'],[users.b,'proposed']]){
  const own=(await access(db).as(actor,"select user_id,target,grp,n from public.akatsuki_health_counts where target='fixture' or (target='akatsuki_state' and grp='review3-health/records') order by target,grp")).rows;
  assert.deepEqual(own,[{user_id:actor,target:'akatsuki_state',grp:'review3-health/records',n:1},{user_id:actor,target:'fixture',grp:'one',n:1}]);
  await db.exec('reset role');
  assert.equal(await scalar(db,"select state r from akatsuki_routes where user_id=$1 and to_app='hub'",[actor]),state);
 }
 const retained=await eventRows(db);
 // Repeat the original scheduler entry in the retained service role when
 // explicitly granted. All global monitoring counts may refresh as before.
 if(await scalar(db,"select has_function_privilege('service_role','public.akatsuki_health_check()','execute') r")){
  await db.exec('set role service_role');await scalar(db,'select public.akatsuki_health_check() r');await db.exec('reset role');
 }
 assert.deepEqual(await eventRows(db),retained);
}));
