// Real independent PostgreSQL connections plus signed API controls.
// C3C's nonwaiting owner lock is preserved: contention refuses with 40001,
// and only a deliberate repeat of the original request may proceed afterward.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';

const lit=value=>"'"+String(value).replaceAll("'","''")+"'";
const json=value=>lit(JSON.stringify(value))+'::jsonb';
const rpcName='ga_roadmap_set_native_completion';
const readName='ga_roadmap_native_completion_snapshot';
const argument=value=>value===null?'null':typeof value==='object'?json(value):typeof value==='boolean'?String(value):lit(value);
const callSql=args=>"select 'A5B1_CONCURRENT_RESULT '||public."+rpcName+'('+Object.entries(args).map(([key,value])=>{
  assert.match(key,/^[a-z_]+$/);return key+'=>'+argument(value);
}).join(',')+')::text;';
const resultValue=result=>{
  assert.equal(result.ok,true,result.error?.message);
  const lines=result.value.split('\n').filter(line=>line.startsWith('A5B1_CONCURRENT_RESULT '));
  assert.equal(lines.length,1);return JSON.parse(lines[0].slice('A5B1_CONCURRENT_RESULT '.length));
};

export async function nativeCompletionConcurrencyAcceptance(context){
  const {actors:[a,b],sql,check,data,pause,evidence}=context;
  assert.equal(context.mode,'signed-local');
  const prefix='rm-a5b1-'+randomUUID().slice(0,8),jobs=[],observations=[];
  const good=result=>assert.equal(result?.ok,true,result?.error?.message);
  const denied=(result,code)=>{assert.equal(result?.ok,false,'Concurrent operation unexpectedly succeeded');assert.match(result.error.message,new RegExp('\\b'+code+':'));};
  const deniedApi=(result,code)=>{assert.equal(result.error?.code,code,JSON.stringify(result.error));assert.equal(result.data,null);};
  const claims=owner=>'set local request.jwt.claim.sub='+lit(owner.id)+';set local request.jwt.claims='+
    lit(JSON.stringify({sub:owner.id,role:'authenticated',is_anonymous:false}))+';set local role authenticated;';
  const launch=(suffix,body)=>{
    const job={name:prefix+'-'+suffix,finished:false,result:null};jobs.push(job);
    job.promise=sql("\\set VERBOSITY verbose\nset application_name="+lit(job.name)+";set lock_timeout='25s';set statement_timeout='35s';\n"+body)
      .then(value=>({ok:true,value}),error=>({ok:false,error})).then(value=>{job.finished=true;job.result=value;return value});
    return job;
  };
  const worker=(suffix,args)=>launch(suffix,'begin;'+claims(a)+callSql(args)+'commit;');
  const observe=async job=>JSON.parse(await sql("select coalesce(jsonb_agg(jsonb_build_object('pid',pid,'wait_type',wait_event_type,'wait_event',wait_event,'blockers',pg_blocking_pids(pid))),'[]') from pg_stat_activity where application_name="+lit(job.name)+';'));
  const waitFor=async(job,predicate,label)=>{
    const until=Date.now()+10000;
    while(Date.now()<until){
      const rows=await observe(job);assert.ok(rows.length<=1,'A5B1 worker name must identify one connection');
      if(rows.length&&predicate(rows[0]))return rows[0];
      if(job.finished)assert.fail(label+' ended before observation: '+(job.result.error?.message||job.result.value));
      await pause(50);
    }
    assert.fail(label+' was not observed');
  };
  const waiting=job=>waitFor(job,row=>row.wait_event==='PgSleep','A5B1 barrier');
  const blocked=(job,holder)=>waitFor(job,row=>row.wait_type==='Lock'&&row.blockers.includes(holder.pid),'A5B1 exact blocker PID');
  const ownerLock=pid=>sql("select exists(select from pg_locks where pid="+pid+" and locktype='advisory' and granted and objsubid=1 and classid=((hashtextextended("+lit(a.id)+"::text,15015)>>32)&4294967295)::oid and objid=(hashtextextended("+lit(a.id)+"::text,15015)&4294967295)::oid);");
  const gate=name=>'select ga_private.rm_a5b1_wait('+lit(name)+');';
  const createGate=name=>sql('insert into ga_private.rm_a5b1_gate(name) values('+lit(name)+');');
  const release=name=>sql('update ga_private.rm_a5b1_gate set released=true where name='+lit(name)+';');
  const finish=async(name,active,primary)=>{
    let failed;try{await release(name)}catch(error){failed=error}
    const results=await Promise.all(active.filter(Boolean).map(job=>job.promise));
    if(failed){if(primary)primary.message+='\nBarrier release also failed: '+failed.message;else throw failed}
    return results;
  };
  const row=id=>sql('select to_jsonb(t)::text from public.roadmap_tasks t where id='+lit(id)+';');
  const receipts=id=>sql("select coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),'[]')::text from ga_private.roadmap_native_completion_receipts r where request_id="+lit(id)+';');
  const count=id=>sql('select count(*) from ga_private.roadmap_native_completion_receipts where request_id='+lit(id)+';');
  const snapshot=(id,suggestion=null,actor=a)=>actor.client.rpc(readName,{p_task_id:id,p_suggestion_id:suggestion}).then(r=>data(r,readName));
  const request=async(id,suggestion=null)=>{
    const view=await snapshot(id,suggestion);
    return {p_task_id:id,p_expected_updated_at:view.task.updated_at,p_done:true,p_request_id:randomUUID(),
      p_suggestion:suggestion===null?{mode:'none'}:{mode:'exact',id:suggestion,expected_revision:view.suggestion.revision}};
  };
  const seedTask=async(owner=a)=>{
    const id=randomUUID();await sql('insert into public.roadmap_tasks(id,user_id,title,kind,tags,done,updated_at) values('+
      [lit(id),lit(owner.id),lit('A5B1 concurrency '+id),"'task'","'{}'",'false',"clock_timestamp()-interval '2 days'"].join(',')+');');return id;
  };
  const seedSuggestion=async(id,seconds=86400)=>{
    const sid='a5b1-race-'+randomUUID();
    await sql('insert into public.roadmap_suggestions(id,user_id,rm_task_id,task,title,ctx,tone_step,say,made_at,until,answer,missed) values('+
      [lit(sid),lit(a.id),lit(id),json({board_id:'rm',sub_id:id,item_key:'task:'+id}),"'A5B1 concurrency suggestion'","'{\"keep\":null}'",'2',"'Retain suggestion history'","clock_timestamp()-interval '1 minute'",'clock_timestamp()+make_interval(secs=>'+seconds+')','null','null'].join(',')+');');
    return sid;
  };
  const authRow=()=>sql('select to_jsonb(u)::text from auth.users u where id='+lit(a.id)+';');
  const confirmation=()=>sql('select email_confirmed_at::text from auth.users where id='+lit(a.id)+';');
  const controlRow=()=>sql('select to_jsonb(c)::text from ga_private.roadmap_control c where id;');
  let originalAuth,originalConfirmation,originalControl,otherTask,primaryFailure;
  const restoreAuth=async()=>{await sql('update auth.users set email_confirmed_at='+lit(originalConfirmation)+'::timestamptz where id='+lit(a.id)+';');assert.equal(await authRow(),originalAuth);};
  const restoreControl=async()=>{await sql('update ga_private.roadmap_control set paused=false where id;');assert.equal(await controlRow(),originalControl);};
  try{
    await check('A5B1 concurrency starts with real signed owner controls and independent connection barriers',async()=>{
      assert.equal(await sql("select current_setting('server_version_num')::int/10000;"),'17');
      originalAuth=await authRow();originalConfirmation=await confirmation();assert.ok(originalConfirmation);
      originalControl=await controlRow();assert.equal(JSON.parse(originalControl).paused,false);
      await sql(`begin;
        create table ga_private.rm_a5b1_gate(name text primary key,released boolean not null default false);
        alter table ga_private.rm_a5b1_gate enable row level security;
        revoke all on ga_private.rm_a5b1_gate from public,anon,authenticated,service_role;
        create function ga_private.rm_a5b1_wait(p_name text) returns void language plpgsql volatile set search_path='' as $$
        begin for i in 1..600 loop
          if exists(select from ga_private.rm_a5b1_gate where name=p_name and released) then return;end if;
          perform pg_sleep(0.05);
        end loop;raise exception 'A5B1 observer barrier timed out';end $$;
        revoke all on function ga_private.rm_a5b1_wait(text) from public,anon,authenticated,service_role;
        commit;`);
      otherTask=await seedTask(b);assert.equal((await snapshot(otherTask,null,b)).task.done,false);
    });

    for(const commit of [true,false])await check('A5B1 overlapping exact request refuses while busy and deliberate retry follows '+(commit?'commit':'rollback'),async()=>{
      const id=await seedTask(),args=await request(id),name=prefix+'-duplicate-'+commit;await createGate(name);
      const before=await row(id),first=launch('duplicate-first-'+commit,'begin;'+claims(a)+callSql(args)+'reset role;'+gate(name)+(commit?'commit;':'rollback;'));
      let at,firstResult,failure;
      try{
        at=await waiting(first);assert.equal(await count(args.p_request_id),'0');assert.equal(await row(id),before);
        const refusal=await a.client.rpc(rpcName,args);deniedApi(refusal,'40001');assert.equal(refusal.error.message,'RM_HOLD_RETRY_CURRENT_OWNER');
        assert.equal((await snapshot(otherTask,null,b)).task.done,false,'Another owner was blocked by the native request');
      }catch(error){failure=error;throw error}finally{[firstResult]=await finish(name,[first],failure)}
      good(firstResult);assert.equal(resultValue(firstResult).replayed,false);
      if(!commit){assert.equal(await row(id),before);assert.equal(await count(args.p_request_id),'0');}
      const retry=data(await a.client.rpc(rpcName,args),'explicit original retry');assert.equal(retry.replayed,commit);assert.equal(retry.task.done,true);
      assert.equal(await count(args.p_request_id),'1');const retained=await receipts(args.p_request_id),after=await evidence();
      assert.equal(data(await a.client.rpc(rpcName,args),'retained signed retry').replayed,true);
      assert.equal(await receipts(args.p_request_id),retained);assert.equal(await evidence(),after);
      observations.push({case:commit?'duplicate-first-commit':'duplicate-first-rollback',first_pid:at.pid,contending_signed_result:'40001',deliberate_retry_replayed:commit});
    });

    for(const commit of [true,false])await check('A5B1 changed target held by another writer preserves the original version after '+(commit?'commit':'rollback'),async()=>{
      const id=await seedTask(),args=await request(id),name=prefix+'-version-'+commit;await createGate(name);
      const before=await row(id),holder=launch('version-holder-'+commit,'begin;update public.roadmap_tasks set title='+lit('A5B1 concurrent title')+' where id='+lit(id)+';'+gate(name)+(commit?'commit;':'rollback;'));
      let at,holderResult,failure;
      try{at=await waiting(holder);deniedApi(await a.client.rpc(rpcName,args),'40001');assert.equal(await count(args.p_request_id),'0');assert.equal(await row(id),before);}
      catch(error){failure=error;throw error}finally{[holderResult]=await finish(name,[holder],failure)}
      good(holderResult);
      if(commit){const current=await row(id),unchanged=await evidence();deniedApi(await a.client.rpc(rpcName,args),'40001');assert.equal(await row(id),current);assert.equal(await evidence(),unchanged);assert.equal(await count(args.p_request_id),'0');}
      else{assert.equal(await row(id),before);assert.equal(data(await a.client.rpc(rpcName,args),'retry after other writer rollback').replayed,false);assert.equal(await count(args.p_request_id),'1');}
      observations.push({case:commit?'version-commit':'version-rollback',holder_pid:at.pid,contending_result:'40001',retry:commit?'stale-version refusal':'first exact application'});
    });

    for(const commit of [false,true])await check('A5B1 current identity is checked after an earlier revocation '+(commit?'commits':'rolls back'),async()=>{
      const id=await seedTask(),args=await request(id),name=prefix+'-auth-'+commit;await createGate(name);
      const before=await evidence(),holder=launch('auth-holder-'+commit,'begin;update auth.users set email_confirmed_at=null where id='+lit(a.id)+';'+gate(name)+(commit?'commit;':'rollback;'));
      let at,waiter,waiterAt,holderResult,result,failure;
      try{at=await waiting(holder);waiter=worker('auth-waiter-'+commit,args);waiterAt=await blocked(waiter,at);assert.equal(await ownerLock(waiterAt.pid),'f');assert.equal(await authRow(),originalAuth);}
      catch(error){failure=error;throw error}finally{[holderResult,result]=await finish(name,[holder,waiter],failure)}
      good(holderResult);
      if(commit){denied(result,'42501');assert.equal(await evidence(),before);assert.equal(await count(args.p_request_id),'0');deniedApi(await a.client.rpc(rpcName,args),'42501');await restoreAuth();}
      else{good(result);assert.equal(resultValue(result).replayed,false);assert.equal(await authRow(),originalAuth);assert.equal(await count(args.p_request_id),'1');}
      observations.push({case:commit?'identity-first-commit':'identity-first-rollback',blocker_pid:at.pid,waiter_pid:waiterAt.pid,owner_lock_before_identity:false,result:commit?'42501':'first application'});
    });

    for(const commit of [false,true])await check('A5B1 global pause is checked after an earlier control update '+(commit?'commits':'rolls back'),async()=>{
      const id=await seedTask(),args=await request(id),name=prefix+'-pause-'+commit;await createGate(name);
      const before=await evidence(),holder=launch('pause-holder-'+commit,'begin;update ga_private.roadmap_control set paused=true where id;'+gate(name)+(commit?'commit;':'rollback;'));
      let at,waiter,waiterAt,holderResult,result,failure;
      try{at=await waiting(holder);waiter=worker('pause-waiter-'+commit,args);waiterAt=await blocked(waiter,at);assert.equal(await ownerLock(waiterAt.pid),'f');}
      catch(error){failure=error;throw error}finally{[holderResult,result]=await finish(name,[holder,waiter],failure)}
      good(holderResult);
      if(commit){denied(result,'42501');assert.equal(await count(args.p_request_id),'0');deniedApi(await a.client.rpc(rpcName,args),'42501');await restoreControl();assert.equal(await evidence(),before);}
      else{good(result);assert.equal(resultValue(result).replayed,false);assert.equal(await controlRow(),originalControl);}
      observations.push({case:commit?'pause-first-commit':'pause-first-rollback',blocker_pid:at.pid,waiter_pid:waiterAt.pid,result:commit?'42501':'first application'});
    });

    for(const authority of ['identity','pause'])await check('A5B1 admitted row waiter retains current '+authority+' authority until its transaction ends',async()=>{
      const id=await seedTask(),args=await request(id),name=prefix+'-admitted-'+authority;await createGate(name);
      const holder=launch('row-holder-'+authority,'begin;select id from public.roadmap_tasks where id='+lit(id)+' for update;'+gate(name)+'commit;');
      let at,waiter,waiterAt,revoker,revokerAt,holderResult,result,revoked,failure;
      try{
        at=await waiting(holder);waiter=worker('admitted-'+authority,args);waiterAt=await blocked(waiter,at);assert.equal(await ownerLock(waiterAt.pid),'t');
        const update=authority==='identity'?'update auth.users set email_confirmed_at=null where id='+lit(a.id)+';':'update ga_private.roadmap_control set paused=true where id;';
        revoker=launch('later-'+authority,'begin;'+update+'commit;');revokerAt=await blocked(revoker,waiterAt);
        if(authority==='identity')assert.equal((await snapshot(otherTask,null,b)).task.done,false);
      }catch(error){failure=error;throw error}finally{[holderResult,result,revoked]=await finish(name,[holder,waiter,revoker],failure)}
      good(holderResult);good(result);good(revoked);assert.equal(resultValue(result).replayed,false);assert.equal(await count(args.p_request_id),'1');
      const retained=await receipts(args.p_request_id);deniedApi(await a.client.rpc(rpcName,args),'42501');assert.equal(await receipts(args.p_request_id),retained);
      if(authority==='identity')await restoreAuth();else await restoreControl();
      const before=await evidence();assert.equal(data(await a.client.rpc(rpcName,args),'original retry after authority restore').replayed,true);assert.equal(await evidence(),before);
      observations.push({case:'admission-before-'+authority,row_holder_pid:at.pid,request_pid:waiterAt.pid,revoker_pid:revokerAt.pid,revocation_waited_for_request:true});
    });

    await check('A5B1 exact suggestion revision remains stale after a contending suggestion writer commits',async()=>{
      const id=await seedTask(),sid=await seedSuggestion(id),args=await request(id,sid),name=prefix+'-suggestion';await createGate(name);
      const beforeTask=await row(id),holder=launch('suggestion-holder','begin;update public.roadmap_suggestions set say='+lit('A5B1 later suggestion text')+' where id='+lit(sid)+';'+gate(name)+'commit;');
      let at,holderResult,failure;
      try{at=await waiting(holder);deniedApi(await a.client.rpc(rpcName,args),'40001');}
      catch(error){failure=error;throw error}finally{[holderResult]=await finish(name,[holder],failure)}
      good(holderResult);const before=await evidence();deniedApi(await a.client.rpc(rpcName,args),'40001');
      assert.equal(await evidence(),before);assert.equal(await row(id),beforeTask);assert.equal(await count(args.p_request_id),'0');
      observations.push({case:'suggestion-version-commit',holder_pid:at.pid,result:'40001; original task and request retained'});
    });

    await check('A5B1 exact suggestion rechecks real expiry after an observed task row wait',async()=>{
      const id=await seedTask(),sid=await seedSuggestion(id,12),args=await request(id,sid),name=prefix+'-expiry';await createGate(name);
      const before=await evidence(),holder=launch('expiry-row-holder','begin;select id from public.roadmap_tasks where id='+lit(id)+' for update;'+gate(name)+'commit;');
      let at,waiter,waiterAt,holderResult,result,failure;
      try{
        at=await waiting(holder);waiter=worker('expiry-waiter',args);waiterAt=await blocked(waiter,at);
        assert.equal(await sql('select until>clock_timestamp() from public.roadmap_suggestions where id='+lit(sid)+';'),'t','Suggestion must still be live when its row wait is observed');
        const until=Date.now()+15000;
        while(await sql('select until<=clock_timestamp() from public.roadmap_suggestions where id='+lit(sid)+';')!=='t'){
          assert.ok(Date.now()<until,'Synthetic suggestion expiry was not observed');await pause(100);
        }
      }catch(error){failure=error;throw error}finally{[holderResult,result]=await finish(name,[holder,waiter],failure)}
      good(holderResult);denied(result,'40001');assert.match(result.error.message,/RM_NATIVE_COMPLETION_SUGGESTION_NOT_LIVE/);
      assert.equal(await evidence(),before);assert.equal(await count(args.p_request_id),'0');
      observations.push({case:'suggestion-expiry-during-row-wait',holder_pid:at.pid,waiter_pid:waiterAt.pid,result:'40001; no task, suggestion or receipt change'});
    });
  }catch(error){primaryFailure=error;throw error}finally{
    const failures=[];
    try{if(await sql("select to_regclass('ga_private.rm_a5b1_gate') is not null;")==='t')await sql('update ga_private.rm_a5b1_gate set released=true where not released;');}catch(error){failures.push(error)}
    try{await Promise.all(jobs.map(job=>job.promise));assert.equal(await sql('select count(*) from pg_stat_activity where application_name like '+lit(prefix+'%')+';'),'0');}catch(error){failures.push(error)}
    try{await sql("set lock_timeout='2s';drop function if exists ga_private.rm_a5b1_wait(text);drop table if exists ga_private.rm_a5b1_gate;");}catch(error){failures.push(error)}
    try{if(originalAuth&&await authRow()!==originalAuth)await restoreAuth();if(originalControl&&await controlRow()!==originalControl)await restoreControl();}catch(error){failures.push(error)}
    if(failures.length){const detail=failures.map(e=>e.message).join('\n');if(primaryFailure)primaryFailure.message+='\nA5B1 concurrency cleanup also failed: '+detail;else throw Error('A5B1 concurrency cleanup failed: '+detail)}
  }
  return {mode:'independent-postgresql-connections',status:'passed',signedApiControls:true,
    concurrentWorkerIdentity:'authenticated SQL role with explicit local JWT claims',races:observations,
    workers:jobs.length,workersClosed:true,cleanup:'passed',productionQualified:false};
}
