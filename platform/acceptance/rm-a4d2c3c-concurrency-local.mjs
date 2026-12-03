// Real concurrent PostgreSQL connections, after the complete C3B3 rehearsal.
// This file is intentionally not a PGlite concurrency test or a hosted probe.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';

const lit=value=>"'"+String(value).replaceAll("'","''")+"'";
const json=value=>lit(JSON.stringify(value))+'::jsonb';
const tag=id=>({kind:'document',doc:'task_tags',path:'rm',key:'rm/lang:root/'+id});
const gateDDL=`
begin;
set local rm_a4d2c.fixture='synthetic-only';
do $$ begin
 if current_user<>'postgres' or current_setting('server_version_num')::int/10000<>17
 or to_regprocedure('ga_private.rm_hold_c3b3_catalog()') is null
 then raise exception 'C3C concurrency requires the disposable integrated PostgreSQL 17 fixture';end if;
end $$;
create table ga_private.rm_hold_c3c_gate(name text primary key,released boolean not null default false);
alter table ga_private.rm_hold_c3c_gate enable row level security;
revoke all on ga_private.rm_hold_c3c_gate from public,anon,authenticated,service_role;
create function ga_private.rm_hold_c3c_wait(p_name text) returns void
language plpgsql volatile set search_path='' as $$
begin
 for i in 1..600 loop
  if exists(select from ga_private.rm_hold_c3c_gate where name=p_name and released) then return;end if;
  perform pg_sleep(0.05);
 end loop;
 raise exception 'C3C synthetic barrier timed out';
end $$;
revoke all on function ga_private.rm_hold_c3c_wait(text) from public,anon,authenticated,service_role;
commit;
`;

export async function c3cConcurrencyAcceptance({actors,sql,check,data,pause,evidence,applicationEvidence=evidence}){
 const [a,b]=actors;
 const ids=Object.fromEntries(['ordinary','independent','commit','abort','rowRace','controlRace','accessRace'].map(name=>[name,randomUUID()]));
 const prefix='rm-c3c-'+randomUUID().slice(0,8);
 const accessWhere='auth_user_id='+lit(a.id)+" and kind='document' and doc='task_tags' and path='rm'";
 const accessRow=()=>sql('select to_jsonb(g) from ga_private.roadmap_shared_access g where '+accessWhere+';');
 const controlRow=()=>sql('select to_jsonb(c) from ga_private.roadmap_control c where id;');
 const row=id=>sql('select to_jsonb(t) from public.roadmap_tasks t where id='+lit(id)+';');
 const digest=id=>sql('select ga_private.rm_hold_digest(t) from public.roadmap_tasks t where id='+lit(id)+';');
 const ledger=id=>sql('select count(*) from ga_private.rm_recovery_hold_decisions where task_id='+lit(id)+' and release_id is null;');
 const projection=async actor=>data(await actor.client.rpc('ga_roadmap_recovery_hold_projection'),'C3C owner projection');
 const state=(p,id)=>p.records.find(r=>r.task_id===id)?.state;
 const snapshot=async()=>({
  retained:await evidence(),
  ledger:await sql("select coalesce(jsonb_agg(to_jsonb(h) order by decision_id),'[]') from ga_private.rm_recovery_hold_decisions h;"),
  access:await accessRow(),control:await controlRow()
 });
 const unchanged=async(before,label)=>assert.deepEqual(await snapshot(),before,label);
 const rpc=async(actor,name,args={})=>data(await actor.client.rpc(name,args),name);
 const deniedApi=(result,code,message)=>{
  assert.equal(result.error?.code,code,JSON.stringify(result.error));assert.equal(result.data,null);
  if(message)assert.equal(result.error.message,message);
 };
 const raw=body=>sql("\\set VERBOSITY verbose\nset lock_timeout='5s';set statement_timeout='12s';\n"+body);
 const deniedSql=(run,code,message)=>assert.rejects(run,error=>error.message.includes(code+':')&&error.message.includes(message));
 const start=(name,body)=>sql("\\set VERBOSITY verbose\nset application_name="+lit(name)+";set lock_timeout='25s';set statement_timeout='35s';\n"+body)
  .then(value=>({ok:true,value}),error=>({ok:false,error}));
 const good=result=>assert.equal(result?.ok,true,result?.error?.message);
 const bad=(result,code,message)=>{
  assert.equal(result?.ok,false,'Expected a bounded transaction refusal');
  assert.ok(result.error.message.includes(code+':')&&result.error.message.includes(message),result.error.message);
 };
 const createGate=name=>sql('insert into ga_private.rm_hold_c3c_gate(name) values('+lit(name)+');');
 const releaseGate=name=>sql('update ga_private.rm_hold_c3c_gate set released=true where name='+lit(name)+';');
 const gate=name=>'select ga_private.rm_hold_c3c_wait('+lit(name)+');';
 const waitFor=async(query,message)=>{
  for(let attempt=0;attempt<100;attempt++){
   if(await sql(query)==='t')return;
   await pause(75);
  }
  throw Error(message);
 };
 const waiting=name=>waitFor('select exists(select from pg_stat_activity where application_name='+lit(name)+
  " and state='active' and wait_event='PgSleep');",'C3C barrier was not observed: '+name);
 const blocked=(waiter,blocker)=>waitFor('select exists(select from pg_stat_activity w join pg_stat_activity b on b.pid=any(pg_blocking_pids(w.pid)) where w.application_name='+
  lit(waiter)+' and b.application_name='+lit(blocker)+" and w.wait_event_type='Lock');",'C3C exact blocking relationship was not observed: '+waiter+' / '+blocker);
 const signedBlocked=(routine,blocker)=>waitFor('select exists(select from pg_stat_activity w join pg_stat_activity b on b.pid=any(pg_blocking_pids(w.pid)) where b.application_name='+
  lit(blocker)+" and w.wait_event_type='Lock' and position("+lit(routine)+" in w.query)>0);",'C3C signed RPC was not observed waiting for '+blocker);
 const ownsAdvisory=async name=>assert.equal(await sql('select exists(select from pg_locks l join pg_stat_activity a on a.pid=l.pid where a.application_name='+
  lit(name)+" and l.locktype='advisory' and l.granted);"),'t','Waiting preflight did not retain the owner advisory lock');
 const preserve=(id,decision,hash)=>'select ga_private.rm_hold_preserve('+[a.id,id,decision,hash,'C3C synthetic concurrency review'].map(lit).join(',')+');';
 const claims=actor=>'set local request.jwt.claim.sub='+lit(actor.id)+';set local request.jwt.claims='+
  lit(JSON.stringify({sub:actor.id,role:'authenticated',is_anonymous:false}))+';set local role authenticated;';
 const callSql=(name,args)=>'public.'+name+'('+Object.entries(args).map(([key,value])=>{
  assert.match(key,/^[a-z_]+$/);
  return key+'=>'+(value===null?'null':typeof value==='object'?json(value):lit(value));
 }).join(',')+')';
 const checkedReplay=(name,args)=>"do $replay$ declare result jsonb;begin result:="+callSql(name,args)+
  ";if result->>'replayed' is distinct from 'true' then raise exception 'C3C expected an exact retained replay';end if;end $replay$;";
 const editArgs=async(id,title)=>({p_tasks:[{...JSON.parse(await sql("select jsonb_build_object('id',id,'expected_updated_at',updated_at) from public.roadmap_tasks where id="+lit(id)+';')),patch:{title}}],p_request_id:randomUUID()});
 const reminderArgs=id=>({p_source_app:'rm',p_source_task_id:'task:'+id,p_task_type:'task',p_source_url:null,
  p_title:'C3C concurrent reminder',p_body:'Synthetic acceptance',p_due_at:new Date(Date.now()+86400000).toISOString(),
  p_category:'general',p_repeat_days:0,p_timezone:'Asia/Tokyo',p_request_id:randomUUID(),p_conditions:null,p_expected_id:null});
 let originalAccess,originalControl,ordinaryEdit,ordinaryTag,ordinaryReminder,reminderRetry;

 await check('C3C concurrency uses the integrated 24-routine catalog, exact private access and synthetic barriers',async()=>{
  assert.equal(await sql("select current_setting('server_version_num')::int/10000;"),'17');
  const catalog=JSON.parse(await sql('select ga_private.rm_hold_c3b3_catalog();'));
  assert.equal(catalog.routine_count,24);assert.equal(catalog.intact,true);assert.equal(catalog.preserved,true);
  assert.equal(await sql('select ga_private.rm_hold_c2_unknown_fk();'),'f');
  originalAccess=JSON.parse(await accessRow());originalControl=JSON.parse(await controlRow());
  assert.equal(originalAccess.enabled,false,'B3 revocation must remain the starting boundary');
  assert.equal(originalControl.paused,false);
  await sql(gateDDL);
  for(const [name,id] of Object.entries(ids))await sql('insert into public.roadmap_tasks(id,user_id,title,tags) values('+
   [lit(id),lit(name==='independent'?b.id:a.id),lit('C3C '+name),['ordinary','independent'].includes(name)?"'{}'":"array['wf']"].join(',')+');');
 });
 try{
  // Only this existing synthetic scope is reopened; its exact original row is
  // restored in finally. No grant, role or production access is changed.
  await sql('update ga_private.roadmap_shared_access set enabled=true where '+accessWhere+';');
  ordinaryEdit=await editArgs(ids.ordinary,'C3C retained native edit');
  assert.equal((await rpc(a,'ga_roadmap_edit_tasks',ordinaryEdit)).replayed,false);
  ordinaryTag={p_target:tag(ids.ordinary),p_expected_revision:null,p_change:{op:'put',value:{c3c:'retained'}},p_request_id:randomUUID()};
  assert.equal((await rpc(a,'ga_roadmap_shared_write',ordinaryTag)).replayed,false);
  ordinaryReminder=reminderArgs(ids.ordinary);
  const occurrence=await rpc(a,'akatsuki_app_task_save',ordinaryReminder);
  reminderRetry={p_title:ordinaryReminder.p_title,p_body:ordinaryReminder.p_body,p_due_at:ordinaryReminder.p_due_at,
   p_category:ordinaryReminder.p_category,p_repeat_days:0,p_timezone:'Asia/Tokyo',p_app:'rm',p_request_id:ordinaryReminder.p_request_id};
  assert.equal(await rpc(a,'akatsuki_broadcast_create',reminderRetry),occurrence);

  await check('C3C an uncommitted hold refuses new native/shared/reminder work and retained retries while another owner proceeds',async()=>{
   const name=prefix+'-hold',decision=randomUUID(),hash=await digest(ids.commit),before=await snapshot(),p=await projection(a);
   const newEdit=await editArgs(ids.ordinary,'Must not commit under a hold lock');
   const sharedCurrent=await rpc(a,'ga_roadmap_shared_read',{p_target:ordinaryTag.p_target});
   const newShared={...ordinaryTag,p_expected_revision:sharedCurrent.revision,p_request_id:randomUUID(),p_change:{op:'put',value:{c3c:'blocked'}}};
   const independent=await editArgs(ids.independent,'C3C independent owner');
   await createGate(name);
   const running=start(name,'begin;'+preserve(ids.commit,decision,hash)+gate(name)+'commit;');
   let outcome,retainedAfterIndependent;
   try{
    await waiting(name);assert.equal(await ledger(ids.commit),'0');
    const during=await projection(a);assert.equal(during.revision,p.revision);assert.equal(state(during,ids.commit),'unresolved');
    for(const [routine,args] of [['ga_roadmap_edit_tasks',newEdit],['ga_roadmap_edit_tasks',ordinaryEdit],
     ['ga_roadmap_shared_write',newShared],['ga_roadmap_shared_write',ordinaryTag],
     ['akatsuki_app_task_save',{...reminderArgs(ids.ordinary),p_expected_id:occurrence}],['akatsuki_broadcast_create',reminderRetry]])
     deniedApi(await a.client.rpc(routine,args),'40001','RM_HOLD_RETRY_CURRENT_OWNER');
    await unchanged(before,'Contended writer/replay changed rows, receipts, ledger or sequence');
    assert.equal((await rpc(b,'ga_roadmap_edit_tasks',independent)).replayed,false);
    retainedAfterIndependent=await applicationEvidence();
   }finally{await releaseGate(name);outcome=await running;}
   good(outcome);assert.equal(await ledger(ids.commit),'1');
   assert.equal(await applicationEvidence(),retainedAfterIndependent,'Committing the hold changed application rows, receipts or sequence');
   assert.equal(state(await projection(a),ids.commit),'held');
   assert.notEqual((await projection(a)).revision,p.revision);
   assert.equal((await projection(b)).qualified,false);
   assert.equal(await sql('select ga_private.rm_hold_digest(t) from public.roadmap_tasks t where id='+lit(ids.commit)+';'),hash);
  });

  await check('C3C full-graph retained native RPC and preserve refuse repeatable-read snapshots without evidence changes',async()=>{
   const before=await snapshot(),hash=await digest(ids.abort);
   await deniedSql(()=>raw('begin isolation level repeatable read;'+claims(a)+'select '+callSql('ga_roadmap_edit_tasks',ordinaryEdit)+';commit;'),
    '40001','RM_HOLD_RETRY_CURRENT_OWNER');
   await deniedSql(()=>raw('begin isolation level repeatable read;'+preserve(ids.abort,randomUUID(),hash)+'commit;'),
    '40001','RM_HOLD_RETRY_CURRENT_OWNER');
   await unchanged(before,'Repeatable-read refusal changed retained data, ledger or sequence');
  });

  await check('C3C hold and checked-native transaction rollback leave retained data, receipt evidence and sequence unchanged',async()=>{
   const name=prefix+'-hold-abort',hash=await digest(ids.abort),before=await snapshot();await createGate(name);
   const running=start(name,'begin;'+preserve(ids.abort,randomUUID(),hash)+gate(name)+'rollback;');
   let outcome;
   try{
    await waiting(name);assert.equal(await ledger(ids.abort),'0');
    deniedApi(await a.client.rpc('ga_roadmap_edit_tasks',ordinaryEdit),'40001','RM_HOLD_RETRY_CURRENT_OWNER');
    await unchanged(before,'Uncommitted hold became visible');
   }finally{await releaseGate(name);outcome=await running;}
   good(outcome);await unchanged(before,'Hold rollback changed retained evidence');
   const writer=prefix+'-native-abort',newEdit=await editArgs(ids.ordinary,'Uncommitted C3C edit');await createGate(writer);
   const native=start(writer,'begin;'+claims(a)+'select '+callSql('ga_roadmap_edit_tasks',newEdit)+';reset role;'+gate(writer)+'rollback;');
   let result;
   try{
    await waiting(writer);
    await unchanged(before,'Uncommitted native rows or receipts leaked');
    await deniedSql(()=>raw(preserve(ids.abort,randomUUID(),hash)),'40001','RM_HOLD_RETRY_CURRENT_OWNER');
   }finally{await releaseGate(writer);result=await native;}
   good(result);await unchanged(before,'Native writer rollback retained a row, receipt or sequence change');
   assert.equal((await rpc(a,'ga_roadmap_edit_tasks',ordinaryEdit)).replayed,true);
   await unchanged(before,'Successful post-rollback exact replay changed evidence');
  });

  await check('C3C integrated row-first inversion is observed and the stale writer retries without deadlock',async()=>{
   const writer=prefix+'-row-first',holder=prefix+'-owner-first',hash=await digest(ids.rowRace),before=await row(ids.rowRace),retained=await applicationEvidence();
   await createGate(writer);
   const pending=start(writer,'begin;select id from public.roadmap_tasks where id='+lit(ids.rowRace)+' for update;'+gate(writer)+
    "update public.roadmap_tasks set title='Must not replace preserved row' where id="+lit(ids.rowRace)+';commit;');
   let hold,writerResult,holdResult;
   try{
    await waiting(writer);hold=start(holder,'begin;'+preserve(ids.rowRace,randomUUID(),hash)+'commit;');
    await blocked(holder,writer);await ownsAdvisory(holder);
   }finally{await releaseGate(writer);writerResult=await pending;if(hold)holdResult=await hold;}
   bad(writerResult,'40001','RM_HOLD_RETRY_CURRENT_OWNER');good(holdResult);
   assert.equal(await row(ids.rowRace),before);assert.equal(await ledger(ids.rowRace),'1');
   assert.equal(await applicationEvidence(),retained,'Row-first refusal or hold changed application rows, receipts or sequence');
  });

  for(const [surface,target,writerName,args] of [
   ['control',ids.controlRace,'ga_roadmap_edit_tasks',ordinaryEdit],
   ['access',ids.accessRace,'ga_roadmap_shared_write',ordinaryTag]
  ])await check('C3C '+surface+'-first inversion with the integrated replay preflight resolves by exact retry, never deadlock or timeout',async()=>{
   const first=prefix+'-'+surface+'-first',writer=prefix+'-'+surface+'-writer',hash=await digest(target),before=await snapshot();
   await createGate(first);
   const lock=surface==='control'?'update ga_private.roadmap_control set paused=paused where id;':
    'update ga_private.roadmap_shared_access set enabled=enabled where '+accessWhere+';';
   const operator=start(first,'begin;'+lock+gate(first)+preserve(target,randomUUID(),hash)+'commit;');
   let replay,operatorResult,replayResult;
   try{
    await waiting(first);replay=start(writer,'begin;'+claims(a)+checkedReplay(writerName,args)+'commit;');
    await blocked(writer,first);await ownsAdvisory(writer);
   }finally{await releaseGate(first);operatorResult=await operator;if(replay)replayResult=await replay;}
   bad(operatorResult,'40001','RM_HOLD_RETRY_CURRENT_OWNER');good(replayResult);
   assert.equal(await ledger(target),'0');await unchanged(before,surface+' inversion changed retained data or access');
  });

  for(const [surface,routine,args,message] of [
   ['pause','ga_roadmap_edit_tasks',ordinaryEdit,'task edit access denied'],
   ['access','ga_roadmap_shared_write',ordinaryTag,'shared writer review required']
  ])await check('C3C committed '+surface+' revocation refuses an already waiting signed retained retry without data changes',async()=>{
   const name=prefix+'-'+surface+'-revoke',before=await snapshot();await createGate(name);
   const revoke=surface==='pause'?'update ga_private.roadmap_control set paused=true where id;':
    'update ga_private.roadmap_shared_access set enabled=false where '+accessWhere+';';
   const restore=surface==='pause'?'update ga_private.roadmap_control set paused=false where id;':
    'update ga_private.roadmap_shared_access set enabled=true where '+accessWhere+';';
   const operator=start(name,'begin;'+revoke+gate(name)+'commit;');
   let pending,result,operatorResult;
   try{
    await waiting(name);pending=a.client.rpc(routine,args).then(value=>({ok:true,value}),error=>({ok:false,error}));
    await signedBlocked(routine,name);
   }finally{
    await releaseGate(name);operatorResult=await operator;
    if(pending)result=await pending;
    await sql(restore);
   }
   good(operatorResult);good(result);deniedApi(result.value,'42501',message);
   await unchanged(before,'Committed '+surface+' revocation admitted a stale replay or changed retained evidence');
   assert.equal((await rpc(a,routine,args)).replayed,true);
   await unchanged(before,'Re-enabled exact replay changed retained evidence');
  });
 }finally{
  if(originalAccess)await sql('update ga_private.roadmap_shared_access set enabled='+(originalAccess.enabled?'true':'false')+' where '+accessWhere+';');
  if(originalControl)await sql('update ga_private.roadmap_control set paused='+(originalControl.paused?'true':'false')+' where id;');
 }
 await check('C3C concurrent proof restores exact synthetic gates and keeps production qualification false',async()=>{
  assert.deepEqual(JSON.parse(await accessRow()),originalAccess);assert.deepEqual(JSON.parse(await controlRow()),originalControl);
  const before=await snapshot();deniedApi(await a.client.rpc('ga_roadmap_shared_write',ordinaryTag),'42501','shared writer review required');
  await unchanged(before,'Final revoked replay changed evidence');
  for(const actor of actors)assert.equal((await projection(actor)).qualified,false);
  const catalog=JSON.parse(await sql('select ga_private.rm_hold_c3b3_catalog();'));
  assert.equal(catalog.routine_count,24);assert.equal(catalog.intact,true);assert.equal(catalog.preserved,true);
  assert.equal(await sql('select ga_private.rm_hold_c2_unknown_fk();'),'f');
  assert.equal(await sql('select count(*) from ga_private.rm_hold_c3c_gate where not released;'),'0','An unreleased test barrier remains');
  assert.equal(await sql('select exists(select from pg_stat_activity where application_name like '+lit(prefix+'%')+
   " and (state<>'idle' or xact_start is not null));"),'f','A C3C transaction is still active');
  // Only this harness's private observer objects are removed. Existing routines,
  // grants, guards and retained fixture evidence remain available to C3C's final
  // independent catalog/folder/audio checks.
  await sql('begin;drop function ga_private.rm_hold_c3c_wait(text);drop table ga_private.rm_hold_c3c_gate;commit;');
 });
 return {mode:'independent-postgresql-connections',productionQualified:false};
}
