// Confirmed-identity regression on the complete disposable C3B3/C3C graph.
// Every actor, task and Auth mutation below is synthetic and runner-local.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';

const lit=value=>"'"+String(value).replaceAll("'","''")+"'";
const json=value=>lit(JSON.stringify(value))+'::jsonb';
const nativeArgs=id=>({p_source_app:'rm',p_source_task_id:'task:'+id,p_task_type:'task',p_source_url:null,
 p_title:'C3C confirmed native reminder',p_body:'Synthetic identity regression',
 p_due_at:new Date(Date.now()+86400000).toISOString(),p_category:'general',p_repeat_days:0,
 p_timezone:'Asia/Tokyo',p_request_id:randomUUID(),p_conditions:{mode:'time',window_start:'09:00',window_end:'17:00',weekdays:[1,2,3,4,5]},p_expected_id:null});
const createArgs=args=>({p_title:args.p_title,p_body:args.p_body,p_due_at:args.p_due_at,p_category:args.p_category,
 p_repeat_days:args.p_repeat_days,p_timezone:args.p_timezone,p_app:args.p_source_app,p_request_id:args.p_request_id});
const callSql=(name,args)=>'public.'+name+'('+Object.entries(args).map(([key,value])=>{
 assert.match(key,/^[a-z_]+$/);
 return key+'=>'+(value===null?'null':typeof value==='object'?json(value):lit(value));
}).join(',')+')';

export async function c3cIdentityAcceptance({actors,revocationActor:actor,sql,check,client,data,evidence}){
 assert.ok(actor?.id&&actor.client,'A distinct confirmed disposable identity actor is required');
 assert.ok(actors.every(other=>other.id!==actor.id),'Identity regression must not revoke a closure owner');
 const ids={existing:randomUUID(),fresh:randomUUID()},args=nativeArgs(ids.existing);
 const auth=()=>sql('select jsonb_build_object(\'confirmed\',email_confirmed_at,\'anonymous\',is_anonymous) from auth.users where id='+lit(actor.id)+';');
 const authBefore=await auth(),original=JSON.parse(authBefore);
 assert.ok(original.confirmed);assert.equal(original.anonymous,false);
 const restore=()=>sql('update auth.users set email_confirmed_at='+lit(original.confirmed)+'::timestamptz,is_anonymous=false where id='+lit(actor.id)+';');
 const rpc=async(name,input)=>data(await actor.client.rpc(name,input),name);
 const deny=(result,label)=>{
  assert.equal(result.error?.code,'42501',label+' must reject the current identity: '+JSON.stringify(result.error));
  assert.equal(result.error.message,'RM_HOLD_REPLAY_READ_DENIED',label+' refusal reason');
  assert.equal(result.data,null,label+' returned data');
 };
 let occurrence,retained,probes;
 await check('C3C identity regression starts with successful native reminder creation, edit and exact retries',async()=>{
  for(const id of Object.values(ids))await sql('insert into public.roadmap_tasks(id,user_id,title,tags) values('+[
   lit(id),lit(actor.id),"'C3C synthetic identity task'","'{}'"].join(',')+');');
  occurrence=await rpc('akatsuki_app_task_save',args);
  assert.match(occurrence,/^[0-9a-f-]{36}$/);
  assert.equal(await rpc('akatsuki_app_task_save',args),occurrence);
  const edit={...args,p_title:'C3C confirmed edit',p_expected_id:occurrence,p_request_id:randomUUID()};
  assert.equal(await rpc('akatsuki_app_task_save',edit),occurrence);
  // Editing an existing R070 occurrence retains its original request_id.
  // Use that stored key for the R074 early-return and R064 no-DML controls.
  retained=args;
  assert.equal(await rpc('akatsuki_app_task_save',retained),occurrence);
  const before=await evidence();
  assert.equal(await rpc('akatsuki_broadcast_create',createArgs(retained)),occurrence);
  assert.equal(await evidence(),before,'Existing R064 exact retry changed retained rows');
  const root=JSON.parse(await sql('select jsonb_build_object(\'owner\',t.user_id,\'source\',t.source_task_id,\'app\',t.source_app) from public.akatsuki_tasks t join public.akatsuki_broadcasts b on b.task_id=t.id where b.id='+lit(occurrence)+';'));
  assert.deepEqual(root,{owner:actor.id,source:'task:'+ids.existing,app:'rm'});
  assert.equal(await sql('select count(*) from public.akatsuki_task_conditions c join public.akatsuki_broadcasts b on b.task_id=c.task_id where b.id='+lit(occurrence)+';'),'1');
  probes=[
   ['R074 exact retry','akatsuki_app_task_save',retained],
   ['R074 existing occurrence edit','akatsuki_app_task_save',{...retained,p_title:'Must remain unchanged',p_expected_id:occurrence,p_request_id:randomUUID()}],
   ['R074 new owned native source','akatsuki_app_task_save',nativeArgs(ids.fresh)],
   ['R064 exact retry','akatsuki_broadcast_create',createArgs(retained)],
   ['R064 new request','akatsuki_broadcast_create',{...createArgs(retained),p_request_id:randomUUID()}]
  ];
 });
 try{
  for(const [label,change] of [['unconfirmed','email_confirmed_at=null'],['anonymous record','is_anonymous=true']]){
   await check('C3C '+label+' refuses every R074 path and R064 controls before any retained mutation',async()=>{
    await sql('update auth.users set '+change+' where id='+lit(actor.id)+';');
    try{
     const before=await evidence(),authState=await auth();
     for(const [name,routine,input] of probes){
      deny(await actor.client.rpc(routine,input),label+' '+name);
      assert.equal(await evidence(),before,label+' '+name+' changed application rows, history or clocks');
      assert.equal(await auth(),authState,label+' '+name+' changed Auth identity');
     }
    }finally{await restore()}
    assert.equal(await auth(),authBefore,'Synthetic Auth restoration was not exact');
   });
  }
  await check('C3C anonymous claims and unauthenticated R074 callers refuse without mutation',async()=>{
   const before=await evidence();
   const claims=lit(JSON.stringify({sub:actor.id,role:'authenticated',is_anonymous:true}));
   for(const [name,routine,input] of probes)await sql('begin;set local request.jwt.claim.sub='+lit(actor.id)+
    ';set local request.jwt.claims='+claims+';set local role authenticated;do $identity_denied$ begin perform '+
    callSql(routine,input)+";raise exception 'C3C anonymous claim was accepted';exception when insufficient_privilege then "+
    "if sqlerrm<>'RM_HOLD_REPLAY_READ_DENIED' then raise;end if;end $identity_denied$;rollback;");
   const result=await client().rpc('akatsuki_app_task_save',retained);
   assert.equal(result.error?.code,'42501');assert.equal(result.data,null);
   assert.equal(await evidence(),before,'Anonymous identity denial changed retained evidence');
   assert.equal(await auth(),authBefore);
  });
  await check('C3C restored confirmed identity retains native source ownership and positive retry behavior',async()=>{
   assert.equal(await rpc('akatsuki_app_task_save',retained),occurrence);
   const before=await evidence();
   const foreign=await actors[0].client.rpc('akatsuki_app_task_save',{...retained,p_request_id:randomUUID(),p_expected_id:null});
   assert.equal(foreign.error?.code,'42501');assert.equal(foreign.data,null);
   assert.equal(await evidence(),before,'Foreign native source changed retained evidence');
   assert.equal(await auth(),authBefore);
  });
 }finally{await restore()}
 assert.equal(await auth(),authBefore);
 return {status:'passed',paths:probes.length,identityStates:['unconfirmed','anonymous-record','anonymous-claim'],
  productionQualified:false,authRestored:true};
}
