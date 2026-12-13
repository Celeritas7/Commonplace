// Additional identity races on the merged C3C graph, after its original ten
// concurrency groups and cleanup. Real PostgreSQL connections only; never hosted.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';

const lit=value=>"'"+String(value).replaceAll("'","''")+"'";
const argument=value=>value===null?'null':typeof value==='object'?lit(JSON.stringify(value))+'::jsonb':
 typeof value==='boolean'||typeof value==='number'?String(value):lit(value);
const callSql=(name,args)=>{
 assert.match(name,/^[a-z][a-z0-9_]+$/);
 return "select 'C3C_IDENTITY_RESULT '||to_jsonb(public."+name+'('+Object.entries(args).map(([key,value])=>{
  assert.match(key,/^[a-z_]+$/);return key+'=>'+argument(value);
 }).join(',')+'))::text;';
};
const resultValue=result=>{
 const lines=result.value.split('\n').filter(line=>line.startsWith('C3C_IDENTITY_RESULT '));
 assert.equal(lines.length,1,'Exactly one concurrent identity RPC result is required');
 return JSON.parse(lines[0].slice('C3C_IDENTITY_RESULT '.length));
};
const nativeArgs=id=>({p_source_app:'rm',p_source_task_id:'task:'+id,p_task_type:'task',p_source_url:null,
 p_title:'C3C identity concurrency',p_body:'Synthetic reminder identity rehearsal',
 p_due_at:new Date(Date.now()+86400000).toISOString(),p_category:'general',p_repeat_days:0,p_timezone:'Asia/Tokyo',
 p_request_id:randomUUID(),p_conditions:null,p_expected_id:null});
const replayArgs=args=>({p_title:args.p_title,p_body:args.p_body,p_due_at:args.p_due_at,p_category:args.p_category,
 p_repeat_days:args.p_repeat_days,p_timezone:args.p_timezone,p_app:args.p_source_app,p_request_id:args.p_request_id});

export async function c3cIdentityConcurrencyAcceptance(context){
 const {actors,revocationActor,sql,check,data,client,pause,evidence,foundation,audioEvidence,folderEvidence,folderBefore}=context;
 const [other]=actors,actor=revocationActor;
 assert.ok(actor?.id&&actor.client,'A distinct signed local identity actor is required');
 assert.ok(actors.every(owner=>owner.id!==actor.id),'Identity revocation must not alter original C3C actors');
 const prefix='rm-c3c-identity-'+randomUUID().slice(0,8),jobs=[],observations=[];
 const ids={retained:randomUUID(),fresh:randomUUID(),other:randomUUID()};
 const args=nativeArgs(ids.retained),newArgs=nativeArgs(ids.fresh),otherArgs=nativeArgs(ids.other);
 const good=result=>assert.equal(result?.ok,true,result?.error?.message);
 const denied=result=>{
  assert.equal(result?.ok,false,'A stale verified identity was accepted');
  assert.match(result.error.message,/\b42501:\s+RM_HOLD_REPLAY_READ_DENIED(?:\r?\n|$)/);
 };
 const deniedApi=(result,label,expectedMessage)=>{
  assert.equal(result.error?.code,'42501',label+' '+JSON.stringify(result.error));assert.equal(result.data,null,label);
  if(expectedMessage)assert.equal(result.error.message,expectedMessage,label);
 };
 const rpc=async(owner,name,params)=>data(await owner.client.rpc(name,params),name);
 const claims=owner=>'set local request.jwt.claim.sub='+lit(owner.id)+';set local request.jwt.claims='+
  lit(JSON.stringify({sub:owner.id,role:'authenticated',is_anonymous:false}))+';set local role authenticated;';
 const launch=(suffix,body)=>{
  const job={name:prefix+'-'+suffix,finished:false,result:null};jobs.push(job);
  job.promise=sql("\\set VERBOSITY verbose\nset application_name="+lit(job.name)+";set lock_timeout='25s';set statement_timeout='35s';\n"+body)
   .then(value=>({ok:true,value}),error=>({ok:false,error})).then(result=>{job.finished=true;job.result=result;return result});
  return job;
 };
 const replay=suffix=>launch(suffix,'begin;'+claims(actor)+callSql('akatsuki_broadcast_create',replayArgs(args))+'commit;');
 const observe=async job=>JSON.parse(await sql("select coalesce(jsonb_agg(jsonb_build_object('pid',pid,'wait_type',wait_event_type,"+
  "'wait_event',wait_event,'blockers',pg_blocking_pids(pid)) order by pid),'[]') from pg_stat_activity where application_name="+lit(job.name)+';'));
 const waitFor=async(job,predicate,label)=>{
  const deadline=Date.now()+10000;
  while(Date.now()<deadline){
   const rows=await observe(job);assert.ok(rows.length<=1,'Identity worker name is not unique');
   if(rows.length&&predicate(rows[0]))return rows[0];
   if(job.finished)assert.fail(label+' ended before the required observation: '+(job.result.error?.message||job.result.value));
   await pause(50);
  }
  assert.fail(label+' was not observed');
 };
 const waiting=job=>waitFor(job,row=>row.wait_event==='PgSleep','Identity observer barrier');
 const blocked=(job,blocker)=>waitFor(job,row=>row.wait_type==='Lock'&&row.blockers.includes(blocker.pid),'Exact identity blocker PID');
 const ownerLock=pid=>sql("select exists(select from pg_locks where pid="+pid+" and locktype='advisory' and granted and objsubid=1"+
  " and classid=((hashtextextended("+lit(actor.id)+"::text,15015)>>32)&4294967295)::oid and objid=(hashtextextended("+lit(actor.id)+"::text,15015)&4294967295)::oid);");
 const authRow=async()=>JSON.parse(await sql("select jsonb_build_object('id',id,'email_confirmed_at',email_confirmed_at,'is_anonymous',is_anonymous) from auth.users where id="+lit(actor.id)+';'));
 const createGate=name=>sql('insert into ga_private.rm_hold_c3c_identity_gate(name) values('+lit(name)+');');
 const gate=name=>'select ga_private.rm_hold_c3c_identity_wait('+lit(name)+');';
 const release=name=>sql('update ga_private.rm_hold_c3c_identity_gate set released=true where name='+lit(name)+';');
 const finish=async(name,active,primary)=>{
  let releaseError;try{await release(name)}catch(error){releaseError=error}
  const results=await Promise.all(active.filter(Boolean).map(job=>job.promise));
  if(releaseError){if(primary)primary.message+='\nIdentity barrier release also failed: '+releaseError.message;else throw releaseError}
  return results;
 };
 const revoke='update auth.users set email_confirmed_at=null where id='+lit(actor.id)+';';
 let originalAuth,occurrence,otherOccurrence,primaryFailure;
 try{
  await check('C3C identity races start after the merged concurrency cleanup with real owned reminder receipts',async()=>{
   assert.equal(await sql("select current_setting('server_version_num')::int/10000;"),'17');
   assert.equal(await sql("select to_regclass('ga_private.rm_hold_c3c_gate') is null;"),'t','Merged C3C barriers must already be removed');
   const catalog=JSON.parse(await sql('select ga_private.rm_hold_c3b3_catalog();'));
   assert.equal(catalog.routine_count,24);assert.equal(catalog.preserved,true);assert.equal(catalog.intact,true);
   originalAuth=await authRow();assert.equal(originalAuth.id,actor.id);assert.ok(originalAuth.email_confirmed_at);assert.equal(originalAuth.is_anonymous,false);
   await sql(`begin;
    create table ga_private.rm_hold_c3c_identity_gate(name text primary key,released boolean not null default false);
    alter table ga_private.rm_hold_c3c_identity_gate enable row level security;
    revoke all on ga_private.rm_hold_c3c_identity_gate from public,anon,authenticated,service_role;
    create function ga_private.rm_hold_c3c_identity_wait(p_name text) returns void language plpgsql volatile set search_path='' as $$
    begin for i in 1..600 loop
     if exists(select from ga_private.rm_hold_c3c_identity_gate where name=p_name and released) then return;end if;
     perform pg_sleep(0.05);
    end loop;raise exception 'C3C identity observer barrier timed out';end $$;
    revoke all on function ga_private.rm_hold_c3c_identity_wait(text) from public,anon,authenticated,service_role;
    commit;`);
   for(const [name,id] of Object.entries(ids))await sql('insert into public.roadmap_tasks(id,user_id,title,tags) values('+
    [lit(id),lit(name==='other'?other.id:actor.id),lit('C3C identity '+name),"'{}'"].join(',')+');');
   occurrence=await rpc(actor,'akatsuki_app_task_save',args);
   otherOccurrence=await rpc(other,'akatsuki_app_task_save',otherArgs);
   const before=await evidence();
   assert.equal(await rpc(actor,'akatsuki_broadcast_create',replayArgs(args)),occurrence);
   deniedApi(await client().rpc('akatsuki_broadcast_create',replayArgs(args)),'Anonymous reminder replay');
   deniedApi(await other.client.rpc('akatsuki_app_task_save',args),'Foreign native reminder target');
   assert.equal(await evidence(),before,'Identity probes changed retained sources, receipts, holds, access or clocks');
  });

  const authFirst=async commit=>{
   const name=prefix+(commit?'-auth-commit':'-auth-rollback');await createGate(name);
   const before=await evidence(),operator=launch(commit?'auth-first-commit':'auth-first-rollback','begin;'+revoke+gate(name)+(commit?'commit;':'rollback;'));
   let operatorAt,worker,workerAt,operatorResult,workerResult,failure;
   try{
    operatorAt=await waiting(operator);worker=replay(commit?'replay-after-commit':'replay-after-rollback');
    workerAt=await blocked(worker,operatorAt);
    assert.equal(await ownerLock(workerAt.pid),'f','A preflight waiting for current identity must not own the owner lock');
    assert.deepEqual(await authRow(),originalAuth,'Uncommitted identity revocation leaked');
    assert.equal(await rpc(other,'akatsuki_broadcast_create',replayArgs(otherArgs)),otherOccurrence,'Another owner must remain independent');
   }catch(error){failure=error;throw error}finally{[operatorResult,workerResult]=await finish(name,[operator,worker],failure)}
   good(operatorResult);
   if(commit){denied(workerResult);assert.equal((await authRow()).email_confirmed_at,null)}
   else{good(workerResult);assert.equal(resultValue(workerResult),occurrence);assert.deepEqual(await authRow(),originalAuth)}
   assert.equal(await evidence(),before,'Auth-first race changed application, receipt, hold, access or clock evidence');
   observations.push({case:commit?'revocation-first-commit':'revocation-first-rollback',blocker_pid:operatorAt.pid,
    waiter_pid:workerAt.pid,wait_event:workerAt.wait_event,blockers:workerAt.blockers,
    owner_lock_before_identity:false,result:commit?'42501':'exact retained occurrence'});
  };
  await check('C3C reminder replay waits for an earlier identity update and succeeds only after its rollback',()=>authFirst(false));

  await check('C3C admitted reminder replay retains its verified identity row until a competing revocation can commit',async()=>{
   const name=prefix+'-request-key';await createGate(name);const before=await evidence();
   const requestLock=launch('request-key-holder','begin;select pg_advisory_xact_lock(hashtextextended('+lit(actor.id+args.p_request_id)+',0));'+gate(name)+'commit;');
   let holderAt,worker,workerAt,revoker,revokerAt=null,holderResult,workerResult,revokerResult,revokerFinishedFirst=false,failure;
   try{
    holderAt=await waiting(requestLock);worker=replay('admitted-replay');workerAt=await blocked(worker,holderAt);
    assert.equal(await ownerLock(workerAt.pid),'t','Admitted replay must retain its checked owner lock');
    assert.equal(await sql("select exists(select from pg_locks where pid="+workerAt.pid+" and locktype='relation' and relation='auth.users'::regclass and mode='RowShareLock' and granted);"),'t','Verified identity FOR SHARE relation lock missing');
    revoker=launch('revoker-after-admission','begin;'+revoke+'commit;');
    const deadline=Date.now()+10000;
    while(Date.now()<deadline){
     const rows=await observe(revoker);
     if(rows.length===1&&rows[0].wait_type==='Lock'&&rows[0].blockers.includes(workerAt.pid)){revokerAt=rows[0];break}
     if(revoker.finished){good(revoker.result);revokerFinishedFirst=true;break}
     await pause(50);
    }
    assert.ok(revokerAt||revokerFinishedFirst,'Revocation reached neither a verified wait nor completion');
    assert.equal(await rpc(other,'akatsuki_broadcast_create',replayArgs(otherArgs)),otherOccurrence);
   }catch(error){failure=error;throw error}finally{[holderResult,workerResult,revokerResult]=await finish(name,[requestLock,worker,revoker],failure)}
   good(holderResult);good(revokerResult);
   const observation={case:'admission-first-commit',request_blocker_pid:holderAt.pid,replay_pid:workerAt.pid,
    request_wait_event:workerAt.wait_event,request_blockers:workerAt.blockers,revocation_wait:revokerAt,
    revocation_committed_first:revokerFinishedFirst,replay_result:workerResult.ok?'returned occurrence':workerResult.error.message};
   observations.push(observation);
   assert.ok(revokerAt&&!revokerFinishedFirst,'Revocation did not wait for the admitted verified replay: '+JSON.stringify(observation));
   good(workerResult);assert.equal(resultValue(workerResult),occurrence);assert.equal((await authRow()).email_confirmed_at,null);
   deniedApi(await actor.client.rpc('akatsuki_broadcast_create',replayArgs(args)),'Committed revocation must deny the next signed retry','RM_HOLD_REPLAY_READ_DENIED');
   assert.equal(await evidence(),before,'Admission-first race changed retained application or authority evidence');
   // Restore this one synthetic field exactly between the two commit-order
   // experiments. The final auth-first commit below leaves it revoked.
   await sql('update auth.users set email_confirmed_at='+lit(originalAuth.email_confirmed_at)+'::timestamptz where id='+lit(actor.id)+';');
   assert.deepEqual(await authRow(),originalAuth);
  });

  await check('C3C reminder replay already waiting behind committed identity revocation rechecks and refuses',()=>authFirst(true));
  await check('C3C revoked R074 exact and new saves refuse before metadata, occurrence or receipt changes',async()=>{
   const before=await evidence();
   for(const [name,params] of [['akatsuki_broadcast_create',replayArgs(args)],['akatsuki_app_task_save',args],
    ['akatsuki_app_task_save',newArgs],['ga_roadmap_recovery_hold_projection',{}]])
    deniedApi(await actor.client.rpc(name,params),'Revoked '+name,
     name==='ga_roadmap_recovery_hold_projection'?undefined:'RM_HOLD_REPLAY_READ_DENIED');
   assert.equal(await sql("select count(*) from public.akatsuki_tasks where user_id="+lit(actor.id)+" and source_app='rm' and source_task_id="+lit('task:'+ids.fresh)+';'),'0');
   assert.equal(await evidence(),before,'Revoked R074 changed metadata, created an occurrence, or advanced evidence');
   assert.equal((await authRow()).email_confirmed_at,null);
  });
 }catch(error){primaryFailure=error;throw error}finally{
  const failures=[];
  try{
   if(await sql("select to_regclass('ga_private.rm_hold_c3c_identity_gate') is not null;")==='t')
    await sql('update ga_private.rm_hold_c3c_identity_gate set released=true where not released;');
  }catch(error){failures.push(error)}
  try{await Promise.all(jobs.map(job=>job.promise))}catch(error){failures.push(error)}
  try{assert.equal(await sql('select count(*) from pg_stat_activity where application_name like '+lit(prefix+'%')+';'),'0','Identity worker connection leaked')}
  catch(error){failures.push(error)}
  try{await sql("set lock_timeout='2s';drop function if exists ga_private.rm_hold_c3c_identity_wait(text);drop table if exists ga_private.rm_hold_c3c_identity_gate;")}
  catch(error){failures.push(error)}
  if(failures.length){
   const detail=failures.map(error=>error.message).join('\n');
   if(primaryFailure)primaryFailure.message+='\nIdentity concurrency cleanup also failed: '+detail;
   else throw new Error('Identity concurrency cleanup failed: '+detail);
  }
 }
 assert.equal(await folderEvidence(),folderBefore);assert.equal(await audioEvidence(),foundation.audioEvidence);
 const catalog=JSON.parse(await sql('select ga_private.rm_hold_c3b3_catalog();'));
 assert.equal(catalog.routine_count,24);assert.equal(catalog.preserved,true);assert.equal(catalog.intact,true);
 assert.equal(await sql('select ga_private.rm_hold_c2_unknown_fk();'),'f');
 for(const owner of actors)assert.equal((await rpc(owner,'ga_roadmap_recovery_hold_projection',{})).qualified,false);
 return {mode:'independent-postgresql-connections',status:'passed',signedApiControls:true,
  concurrentWorkerIdentity:'authenticated SQL role with explicit local JWT claims',races:observations,
  workers:jobs.length,workersClosed:true,cleanup:'passed',productionQualified:false};
}
