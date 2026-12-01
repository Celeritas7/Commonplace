import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {writerFixture,enableWriters,writerApi,documentTarget,id,access,users,readCandidate} from './roadmap-shared-writer-support.mjs';
const candidate=await readCandidate('34_state_recovery.sql');
const source=await readFile(new URL('./state-recovery-fixture.sql',import.meta.url),'utf8');
const day='2026-11-30',doc='n8_uncoordinated_fixture',path='records',target=[users.a,day,doc,path];
const query=(db,sql,args=[])=>db.query(sql,args).then(r=>r.rows[0]?.r);
const preview=(db,t=target)=>query(db,'select ga_private.state_recovery_preview($1,$2::date,$3,$4) r',t);
const apply=(db,s,req=id(1800),t=target)=>query(db,'select ga_private.state_recovery_apply($1,$2::date,$3,$4,$5,$6) r',[...t,s.revision,req]);
const deny=(fn,code='42501')=>assert.rejects(fn,e=>e.code===code);
const pause=(db,on)=>db.query('update ga_private.roadmap_control set paused=$1 where id',[on]);
async function approve(db,t=target){await db.query("insert into ga_private.state_recovery_access(auth_user_id,doc,path,enabled,review_ref) values($1,$2,$3,true,'Synthetic uncoordinated path review')",[t[0],t[2],t[3]]);}
async function row(db,owner,key,value,deleted=false,document=doc){
 await db.query("insert into public.akatsuki_state(user_id,doc,path,item_key,owner_app,value,updated_by,deleted_at) values($1,$2,$3,$4,'fixture',$5::jsonb,'fixture',case when $6 then now() else null end)",[owner,document,path,key,value,deleted]);
}
async function evidence(db,{clock=true,receipts=true}={}){
 await db.exec('reset role');
 return query(db,"select jsonb_build_object('rows',(select coalesce(jsonb_agg(to_jsonb(s) order by user_id,doc,path,item_key),'[]') from akatsuki_state s),'backups',(select coalesce(jsonb_agg(to_jsonb(b) order by user_id,day,tbl),'[]') from akatsuki_backup b),'old_receipts',(select coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),'[]') from ga_private.roadmap_shared_receipts r)"+(clock?",'clock',(select jsonb_build_object('last_value',last_value,'is_called',is_called) from akatsuki_seq)":"")+(receipts?",'recovery_receipts',(select coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),'[]') from ga_private.state_recovery_receipts r)":"")+")::text r");
}
async function namespaceAuthority(db){
 return query(db,"select jsonb_build_object('schema',(select nspacl::text from pg_namespace where nspname='ga_private'),'roles',(select jsonb_agg(jsonb_build_array(r,has_schema_privilege(r,'ga_private','USAGE'),has_schema_privilege(r,'ga_private','CREATE'),has_schema_privilege(r,'ga_private','USAGE WITH GRANT OPTION')) order by r) from unnest(array['anon','authenticated','service_role']) roles(r)),'helpers',jsonb_build_array(has_function_privilege('authenticated','ga_private.owns_legacy(text,text)','execute'),has_function_privilege('authenticated','ga_private.linked_legacy_role()','execute'))) r");
}
async function setup(install=true){
 const db=await writerFixture();
 try{
  await db.exec(source);
  await enableWriters(db);
  await writerApi(db).write(documentTarget,null,{op:'put',value:{private:'Existing reviewed tag'}},id(1790));
  await db.exec('reset role');
  await row(db,users.a,'kept',{keep:'Current'});
  await row(db,users.a,'lost',{name:'静かな café',nested:[1,2]});
  await row(db,users.a,'lost-tombstone',{history:true},true);
  await row(db,users.b,'lost',{foreign:true});
  await db.query("insert into akatsuki_backup(user_id,day,tbl,n,rows) select user_id,$1::date,'akatsuki_state',count(*)::int,jsonb_agg(to_jsonb(s) order by doc,path,item_key) from akatsuki_state s group by user_id",[day]);
  await db.query("delete from akatsuki_state where user_id=$1 and doc=$2 and path=$3 and item_key in ('lost','lost-tombstone')",[users.a,doc,path]);
  await row(db,users.a,'newer',{newer:true});
  if(install)await db.exec(candidate);
  return db;
 }catch(e){await db.close();throw e;}
}
async function run(fn,install=true){const db=await setup(install);try{await fn(db)}finally{await db.close()}}
test('N8 original R025 restore cannot pass candidate 23 guard; installation retains state, backup, ACL and previous receipts',()=>run(async db=>{
 const beforeLegacy=await evidence(db,{clock:false,receipts:false});
 await assert.rejects(()=>query(db,'select public.akatsuki_restore_state($1,$2::date,$3,$4) r',target),/document writer must match owner/);
 assert.equal(await evidence(db,{clock:false,receipts:false}),beforeLegacy);
 const acl=await query(db,"select proacl::text r from pg_proc where oid='public.akatsuki_restore_state(uuid,date,text,text)'::regprocedure");
 const before=await evidence(db,{receipts:false}),authority=await namespaceAuthority(db);
 assert.deepEqual(authority.roles,[['anon',false,false,false],['authenticated',true,false,false],['service_role',false,false,false]]);
 assert.deepEqual(authority.helpers,[true,true]);
 await db.exec(candidate);
 assert.deepEqual(await namespaceAuthority(db),authority);
 assert.equal(await evidence(db,{receipts:false}),before);
 assert.equal(await query(db,"select proacl::text r from pg_proc where oid='public.akatsuki_restore_state(uuid,date,text,text)'::regprocedure"),acl);
 assert.equal(await query(db,"select count(*)::int r from ga_private.state_recovery_access"),0);
 assert.equal(await query(db,"select count(*)::int r from ga_private.state_recovery_receipts"),0);
 const old=await evidence(db);
 await deny(()=>query(db,'select public.akatsuki_restore_state($1,$2::date,$3,$4) r',target));
 await deny(()=>query(db,'select public.akatsuki_restore_state($1,$2::date,$3) r',target.slice(0,3)));
 for(const role of ['anon','authenticated','service_role']){
  await db.exec('set role '+role);
  await deny(()=>query(db,'select ga_private.state_recovery_preview($1,$2::date,$3,$4) r',target));
  await deny(()=>query(db,'select ga_private.state_recovery_apply($1,$2::date,$3,$4,$5,$6) r',[...target,'a'.repeat(32),id(1801)]));
  for(const table of ['roadmap_control','state_recovery_access','state_recovery_receipts'])
   await deny(()=>db.query('select * from ga_private.'+table));
  await db.exec('reset role');
 }
 assert.equal(await evidence(db),old);
},false));
test('N8 exact owner and path approvals and maintenance pause; coordinated documents have no generic restore authority',()=>run(async db=>{
 const unapproved=await preview(db);assert.equal(unapproved.availability,'review_required');
 assert.deepEqual(unapproved.missing_keys,['lost','lost-tombstone']);
 const before=await evidence(db);
 await deny(()=>apply(db,unapproved));
 await deny(()=>preview(db,[users.a,day,doc,null]),'22023');
 await deny(()=>preview(db,['99999999-9999-4999-8999-999999999999',day,doc,path]));
 for(const name of ['task_tags','roadmap_now','calapp_sukkiri','purchase_plan']){
  const t=[users.a,day,name,'rm'],r=await preview(db,t);
  assert.equal(r.availability,'coordinated');await deny(()=>apply(db,r,id(1801),t));
  await deny(()=>approve(db,t),'23514');
 }
 assert.equal(await evidence(db),before);
 await approve(db);const live=await preview(db);assert.equal(live.availability,'pause_required');
 await deny(()=>apply(db,live));await pause(db,true);
 assert.equal((await preview(db)).availability,'ready');
 assert.equal((await preview(db,[users.b,day,doc,path])).availability,'review_required');
}));
test('N8 missing-only recovery preserves existing rows, foreign data and tombstones; exact replay never rewrites a later change',()=>run(async db=>{
 await approve(db);await pause(db,true);
 const reviewed=await preview(db),before=JSON.parse(await evidence(db));
 const result=await apply(db,reviewed);
 assert.equal(result.status,'saved');assert.equal(result.replayed,false);assert.equal(result.applied_revision,result.current.revision);
 assert.equal(result.source_revision,reviewed.source_revision);
 assert.deepEqual(result.inserted.map(x=>x.item_key),['lost','lost-tombstone']);
 assert.equal(result.current.availability,'nothing_to_restore');
 const after=JSON.parse(await evidence(db));
 for(const r of before.rows)assert.deepEqual(after.rows.find(x=>x.user_id===r.user_id&&x.doc===r.doc&&x.path===r.path&&x.item_key===r.item_key),r);
 assert.deepEqual(after.backups,before.backups);assert.deepEqual(after.old_receipts,before.old_receipts);
 for(const saved of result.inserted){
  const old=reviewed.source_rows.find(x=>x.item_key===saved.item_key),now=result.current.current_rows.find(x=>x.item_key===saved.item_key);
  assert.equal(now.user_id,users.a);assert.equal(now.owner_app,old.owner_app);assert.deepEqual(now.value,old.value);assert.equal(now.deleted_at,old.deleted_at);
  assert.equal(now.updated_by,old.owner_app);assert.equal(now.seq,saved.seq);assert(now.seq>old.seq);
 }
 assert.equal(after.recovery_receipts.length,1);
 await db.query("update akatsuki_state set deleted_at=now(),updated_by='fixture' where user_id=$1 and doc=$2 and item_key='lost'",[users.a,doc]);
 await db.query("delete from akatsuki_state where user_id=$1 and doc=$2 and item_key='lost-tombstone'",[users.a,doc]);
 const later=await evidence(db),replay=await apply(db,reviewed);
 assert.equal(replay.replayed,true);assert.deepEqual(replay.inserted,result.inserted);assert.equal(replay.applied_revision,result.applied_revision);
 assert.equal(replay.current.availability,'reconcile');assert.equal(await evidence(db),later);
 await deny(()=>apply(db,{revision:'b'.repeat(32)}),'22023');assert.equal(await evidence(db),later);
 await db.exec("update ga_private.state_recovery_access set enabled=false");await deny(()=>apply(db,reviewed));
 await db.exec("update ga_private.state_recovery_access set enabled=true");await pause(db,false);await deny(()=>apply(db,reviewed));
 await pause(db,true);await db.query("update auth.users set email_confirmed_at=null where id=$1",[users.a]);await deny(()=>apply(db,reviewed));
 assert.equal(await evidence(db),later);
}));
test('N8 changed current path or archive version cannot authorize an older reviewed restore; differing existing rows hold whole path',()=>run(async db=>{
 await approve(db);await pause(db,true);let s=await preview(db);
 await row(db,users.a,'after-review',{next:true});
 let prior=await evidence(db);let r=await apply(db,s,id(1810));assert.equal(r.status,'conflict');assert.equal(await evidence(db),prior);
 s=await preview(db);
 await db.query("update akatsuki_backup set at=at+interval '1 second' where user_id=$1",[users.a]);
 prior=await evidence(db);r=await apply(db,s,id(1811));assert.equal(r.status,'conflict');assert.equal(await evidence(db),prior);
 await db.query("update akatsuki_state set deleted_at=now(),updated_by='fixture' where user_id=$1 and doc=$2 and item_key='kept'",[users.a,doc]);
 s=await preview(db);assert.equal(s.availability,'reconcile');assert.deepEqual(s.changed_keys,['kept']);
 prior=await evidence(db);await deny(()=>apply(db,s,id(1812)),'22023');assert.equal(await evidence(db),prior);
}));
test('N8 malformed foreign, duplicate, count-mismatched and ambiguous backup data is never partially restored',()=>run(async db=>{
 await approve(db);await pause(db,true);
 const original=await query(db,"select to_jsonb(b) r from akatsuki_backup b where user_id=$1",[users.a]);
 const save=async rows=>db.query("update akatsuki_backup set rows=$2::jsonb,n=$3 where user_id=$1",[users.a,rows,rows.length]);
 const bad=[...original.rows,{...original.rows[0],user_id:users.b}];
 await save(bad);let before=await evidence(db);await deny(()=>preview(db),'22023');assert.equal(await evidence(db),before);
 await save([...original.rows,original.rows.find(x=>x.doc===doc&&x.item_key==='lost')]);before=await evidence(db);await deny(()=>preview(db),'22023');assert.equal(await evidence(db),before);
 await save(original.rows);await db.query('update akatsuki_backup set n=n+1 where user_id=$1',[users.a]);
 before=await evidence(db);await deny(()=>preview(db),'22023');assert.equal(await evidence(db),before);
 await save(original.rows.map(x=>x.doc===doc&&x.item_key==='lost'?{...x,value:null}:x));
 const s=await preview(db);assert.equal(s.availability,'reconcile');assert.deepEqual(s.ambiguous_keys,['lost']);
 before=await evidence(db);await deny(()=>apply(db,s,id(1820)),'22023');assert.equal(await evidence(db),before);
}));
test('N8 suppressed receipt rolls back every recovered row; unchanged original request can recover',()=>run(async db=>{
 await approve(db);await pause(db,true);const s=await preview(db),before=await evidence(db,{clock:false});
 await db.exec("create function public.n8_fixture_suppress() returns trigger language plpgsql as $$begin return null;end$$;create trigger n8_suppress before insert on ga_private.state_recovery_receipts for each row execute function public.n8_fixture_suppress()");
 await deny(()=>apply(db,s,id(1830)),'40001');assert.equal(await evidence(db,{clock:false}),before);
 await db.exec('drop trigger n8_suppress on ga_private.state_recovery_receipts');
 assert.equal((await apply(db,s,id(1830))).status,'saved');
}));
test('N8 source, ACL and backup catalog drift abort installation without adding private authority',async()=>{
 for(const drift of [
  "alter function public.akatsuki_restore_state(uuid,date,text,text) set search_path=''",
  "grant execute on function public.akatsuki_restore_state(uuid,date,text,text) to public",
  "alter table public.akatsuki_backup add column unreviewed text"
 ]){
  await run(async db=>{
   await db.exec(drift);
   const old=await query(db,"select pg_get_functiondef('public.akatsuki_restore_state(uuid,date,text,text)'::regprocedure) r");
   await assert.rejects(()=>db.exec(candidate),/review (original R025|R025 backup) catalog|review original R025 restore/);
   await db.exec('rollback');
   assert.equal(await query(db,"select to_regclass('ga_private.state_recovery_receipts') r"),null);
   assert.equal(await query(db,"select pg_get_functiondef('public.akatsuki_restore_state(uuid,date,text,text)'::regprocedure) r"),old);
  },false);
 }
});

test('N8 rejects namespace and private control privilege drift without revoking the established candidate 01 helper access',async()=>{
 for(const [drift,diagnostic] of [
  ['grant usage on schema ga_private to anon',/review recovery schema authority for role anon/],
  ['grant usage on schema ga_private to service_role',/review recovery schema authority for role service_role/],
  ['grant create on schema ga_private to authenticated',/review recovery schema authority for role authenticated/],
  ['grant usage on schema ga_private to authenticated with grant option',/review recovery schema authority for role authenticated/],
  ['revoke usage on schema ga_private from authenticated',/review recovery schema authority for role authenticated/],
  ['grant select on ga_private.roadmap_control to authenticated',/review recovery shared pause control/]
 ]){
  await run(async db=>{
   await db.exec(drift);
   const before=await evidence(db,{receipts:false}),authority=await namespaceAuthority(db);
   await assert.rejects(()=>db.exec(candidate),diagnostic);
   await db.exec('rollback');
   assert.equal(await query(db,"select to_regclass('ga_private.state_recovery_receipts') r"),null);
   assert.equal(await evidence(db,{receipts:false}),before);
   assert.deepEqual(await namespaceAuthority(db),authority);
  },false);
 }
});

const containment=await readCandidate('90_containment.sql');
const legacyStop=await readFile(new URL('./containment-recovery-legacy.sql',import.meta.url),'utf8');
const resultTable='create temporary table ga_containment_result(component text primary key,outcome text not null)';
const outcomes=db=>query(db,"select jsonb_object_agg(component,outcome) r from pg_temp.ga_containment_result");
const enabled=db=>query(db,'select count(*)::int r from ga_private.state_recovery_access where enabled');
const paused=db=>query(db,'select paused r from ga_private.roadmap_control where id');
const approvals=db=>query(db,"select coalesce(jsonb_agg(to_jsonb(r)-'enabled' order by auth_user_id,doc,path),'[]') r from ga_private.state_recovery_access r");
const browserGrant=db=>query(db,"select has_function_privilege('authenticated','public.ga_roadmap_shared_write(jsonb,text,jsonb,uuid)','execute') r");
const failApproval=async(db,body)=>db.exec("create function fixture_stop_recovery() returns trigger language plpgsql as $$begin "+body+" end$$;create trigger fixture_stop_recovery before update on ga_private.state_recovery_access for each row execute function fixture_stop_recovery()");
const dropApproval=db=>db.exec('drop trigger fixture_stop_recovery on ga_private.state_recovery_access;drop function fixture_stop_recovery()');
const incomplete=async db=>{await assert.rejects(()=>db.exec(containment),/Containment incomplete/);await db.exec('rollback')};
const signupFixture=db=>db.exec('create table cp_private.signup_control(id boolean primary key,enabled boolean);insert into cp_private.signup_control values(true,true)');
test('Review 3 historical containment can pause while an approved recovery remains enabled; corrected procedure holds pause and commits independent revocations',()=>run(async db=>{
 await approve(db);assert.equal((await preview(db)).availability,'pause_required');
 const before=await evidence(db),approvalEvidence=await approvals(db);
 await failApproval(db,"raise exception 'Synthetic approval update failure';");
 await db.exec(resultTable+';'+legacyStop);
 assert.equal(await enabled(db),1);assert.equal(await paused(db),true);
 assert.equal((await preview(db)).availability,'ready');
 assert.match((await outcomes(db))['state recovery approvals'],/^check required:/);
 assert.equal((await outcomes(db))['roadmap pause'],'stopped');
 // Restore only synthetic controls before exercising the corrected candidate.
 await pause(db,false);await signupFixture(db);
 assert.equal(await browserGrant(db),true);
 await incomplete(db);
 const failed=await outcomes(db);assert.match(failed['state recovery approvals'],/^check required:/);
 assert.equal(failed['roadmap pause'],'check required: recovery approval stop failed');
 assert.equal(await enabled(db),1);assert.equal(await paused(db),false);
 assert.equal(await browserGrant(db),false);
 assert.equal(await query(db,'select enabled r from cp_private.signup_control where id'),false);
 const held=await preview(db);assert.equal(held.availability,'pause_required');await deny(()=>apply(db,held));
 assert.equal(await evidence(db),before);assert.deepEqual(await approvals(db),approvalEvidence);
 await dropApproval(db);await db.exec(containment);
 assert.equal(await paused(db),true);assert.equal(await enabled(db),0);
 assert.equal((await preview(db)).availability,'review_required');await deny(()=>apply(db,held));
 assert.equal((await outcomes(db))['state recovery approvals'],'stopped');assert.equal((await outcomes(db))['roadmap pause'],'stopped');
 assert.equal(await browserGrant(db),false);assert.equal(await evidence(db),before);assert.deepEqual(await approvals(db),approvalEvidence);
}));
test('Review 3 detects silently suppressed approval updates and preserves previously paused state on incomplete containment',()=>run(async db=>{
 await approve(db);await signupFixture(db);const before=await evidence(db);
 await db.exec(await readFile(new URL('./containment-recovery-suppress.sql',import.meta.url),'utf8'));
 await incomplete(db);
 assert.equal(await enabled(db),1);assert.equal(await paused(db),false);
 assert.match((await outcomes(db))['state recovery approvals'],/^check required:/);
 assert.equal((await outcomes(db))['roadmap pause'],'check required: recovery approval stop failed');
 assert.equal(await browserGrant(db),false);
 // A preexisting pause is not automatically removed during an incident.
 await pause(db,true);await incomplete(db);
 assert.equal(await paused(db),true);assert.equal(await enabled(db),1);
 assert.match((await outcomes(db))['roadmap pause'],/^check required:/);
 await db.exec(await readFile(new URL('./containment-recovery-suppress-cleanup.sql',import.meta.url),'utf8'));await db.exec(containment);
 assert.equal(await enabled(db),0);assert.equal(await paused(db),true);assert.equal(await evidence(db),before);
}));
test('Review 3 rechecks inter-transaction reapproval and rolls back a pause that reenables recovery',()=>run(async db=>{
 await approve(db);const before=await evidence(db),approvalEvidence=await approvals(db);
 const start=containment.indexOf('-- Candidate 34 is optional.'),mid=containment.indexOf('-- Recheck recovery under locks'),end=containment.indexOf('begin;\ndo $$ declare signature',mid);
 assert.ok(start>=0&&mid>start&&end>mid);
 const disable=containment.slice(start,mid),hold=containment.slice(mid,end);
 await db.exec(resultTable+';'+disable);
 assert.equal(await enabled(db),0);
 await db.exec('update ga_private.state_recovery_access set enabled=true');
 await db.exec(hold);
 assert.equal(await paused(db),false);assert.equal(await enabled(db),1);
 assert.equal((await outcomes(db))['roadmap pause'],'check required: recovery approvals not stopped');
 await db.exec('truncate pg_temp.ga_containment_result;'+disable);
 // Unexpected effects of the pause UPDATE must roll back with that UPDATE.
 await db.exec("create function fixture_pause_reapproves() returns trigger language plpgsql as $$begin update ga_private.state_recovery_access set enabled=true;return new;end$$;create trigger fixture_pause_reapproves after update on ga_private.roadmap_control for each row execute function fixture_pause_reapproves()");
 await db.exec(hold);assert.equal(await paused(db),false);assert.equal(await enabled(db),0);
 assert.match((await outcomes(db))['roadmap pause'],/^check required:/);
 await db.exec('drop trigger fixture_pause_reapproves on ga_private.roadmap_control;drop function fixture_pause_reapproves()');
 await db.exec("delete from pg_temp.ga_containment_result where component='roadmap pause';"+hold);
 assert.equal(await paused(db),true);assert.equal(await enabled(db),0);
 assert.equal((await outcomes(db))['roadmap pause'],'stopped');
 assert.equal(await evidence(db),before);assert.deepEqual(await approvals(db),approvalEvidence);
}));
test('Review 3 distinguishes an absent optional recovery candidate from a missing registry in a partial installation',()=>run(async db=>{
 await signupFixture(db);const before=await evidence(db);
 await db.exec('alter table ga_private.state_recovery_access rename to fixture_missing_recovery_access');
 await incomplete(db);
 assert.equal(await paused(db),false);assert.equal(await browserGrant(db),false);
 assert.match((await outcomes(db))['state recovery approvals'],/^check required:/);
 assert.equal((await outcomes(db))['roadmap pause'],'check required: recovery approval stop failed');
 await db.exec('alter table ga_private.fixture_missing_recovery_access rename to state_recovery_access');
 await db.exec(containment);assert.equal(await paused(db),true);assert.equal(await evidence(db),before);
}));
