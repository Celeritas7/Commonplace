// Disposable candidate 19 completion/recovery controls after C3B3 replay gates.
// Hub publication and replies below are exact synthetic server fixtures only.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';

const lit=value=>"'"+String(value).replaceAll("'","''")+"'";
const json=value=>lit(JSON.stringify(value))+'::jsonb';
const relations=['public.roadmap_tasks','public.roadmap_suggestions','public.akatsuki_requests',
 'public.akatsuki_links','public.akatsuki_cursors','ga_private.roadmap_mirror_pairs',
 'ga_private.roadmap_mirror_receipts','ga_private.roadmap_hub_received','ga_private.roadmap_hub_acknowledged',
 'ga_private.roadmap_done_requests','ga_private.roadmap_done_aliases','ga_private.roadmap_done_receipts'];
const snapshotSql="select jsonb_build_object("+relations.map(name=>lit(name)+
 ",(select jsonb_build_array(count(*),md5(coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]')::text)) from "+name+' r)'
).join(',')+",'clock',(select jsonb_build_object('last_value',last_value,'is_called',is_called) from public.akatsuki_seq));";

export async function c3b3CompletionAcceptance({actors,sql,check,data,evidence,pairedTaskId}){
 const [foreign,owner]=actors;
 assert.ok(pairedTaskId,'Completion controls need an owned authoritative pair');
 const call=(actor,name,args={})=>actor.client.rpc(name,args);
 const rpc=async(name,args={})=>data(await call(owner,name,args),name);
 const snapshot=async()=>({completion:await sql(snapshotSql),integrated:evidence?await evidence():null});
 const unchanged=async(before,label)=>assert.deepEqual(await snapshot(),before,label);
 const prepareArgs=(task,request=randomUUID())=>({p_task_id:task,p_request_id:request,p_suggestion_id:null});
 const nextSeq=async()=>{
  const seq=Number(await sql("select greatest((select last_value from public.akatsuki_seq),"+
   "coalesce((select max(seq) from public.akatsuki_requests),0),coalesce((select max(reply_seq) from public.akatsuki_requests),0),"+
   "coalesce((select max(greatest(last_seq,effect_seq)) from ga_private.roadmap_mirror_pairs),0))+1;"));
  assert.ok(Number.isSafeInteger(seq)&&seq>0);return seq;
 };
 const publish=async prepared=>{
  const effect=prepared.effect,seq=await nextSeq();
  assert.equal(effect.from_app,'rm');assert.equal(effect.to_app,'wf');assert.equal(effect.kind,'task.done');
  await sql('insert into public.akatsuki_requests(seq,user_id,from_app,to_app,kind,src_addr,src_clock,payload,idempotency_key) values('+
   [seq,lit(owner.id),lit(effect.from_app),lit(effect.to_app),lit(effect.kind),json(effect.src_addr),effect.src_clock===null?'null':lit(effect.src_clock),json(effect.payload),lit(effect.idempotency_key)].join(',')+');');
  return seq;
 };
 const reply=async(seq,status='applied')=>{
  const replySeq=await nextSeq();
  await sql('update public.akatsuki_requests set reply='+json({status})+',reply_seq='+replySeq+",status='delivered' where user_id="+lit(owner.id)+' and seq='+seq+';');
  return replySeq;
 };
 const exactPrepare=async(args,expected)=>{
  const before=await snapshot(),again=await rpc('ga_roadmap_prepare_done',args);
  assert.deepEqual(again,expected);await unchanged(before,'Completion prepare retry changed retained rows or sequence');
 };
 const exactReconcile=async(request,expected)=>{
  const before=await snapshot(),again=await rpc('ga_roadmap_reconcile_done',{p_request_id:request});
  assert.deepEqual(again,expected);await unchanged(before,'Completion reconcile retry changed retained rows or sequence');
 };
 let ordinaryArgs,ordinary,deletedArgs,deletedRequest;
 await check('C3B3 ordinary completion prepares, discovers, reconciles actual server evidence and replays without writes',async()=>{
  assert.equal(await sql('select exists(select from ga_private.roadmap_mirror_pairs where auth_user_id='+lit(owner.id)+' and task_id='+lit(pairedTaskId)+' and not suppressed and not source_deleted);'),'t');
  await sql('insert into ga_private.roadmap_completion_access values('+lit(owner.id)+",true,'Synthetic C3B3 completion') on conflict do nothing;"+
   'insert into public.akatsuki_vocab(user_id,ns,id,schema) values('+lit(owner.id)+",'enum','wf_apply_status','{\"values\":[\"applied\",\"already\",\"unknown\",\"stale\"]}') on conflict(user_id,ns,id) do nothing;");
  ordinaryArgs=prepareArgs(pairedTaskId);
  ordinary=await rpc('ga_roadmap_prepare_done',ordinaryArgs);
  assert.equal(ordinary.task_id,pairedTaskId);assert.equal(ordinary.request_id,ordinaryArgs.p_request_id);
  assert.equal(ordinary.closed,false);assert.equal(ordinary.publishable,true);
  assert.equal(ordinary.effect.idempotency_key,'rm:done:'+ordinaryArgs.p_request_id);
  const exactAddress=JSON.parse(await sql('select address from ga_private.roadmap_mirror_pairs where auth_user_id='+lit(owner.id)+' and task_id='+lit(pairedTaskId)+';'));
  assert.deepEqual(ordinary.effect.src_addr,exactAddress);
  assert.deepEqual(ordinary.effect.payload,{...exactAddress,at:ordinary.effect.payload.at,suggestion_id:null});
  await exactPrepare(ordinaryArgs,ordinary);
  const aliasArgs=prepareArgs(pairedTaskId),alias=await rpc('ga_roadmap_prepare_done',aliasArgs);
  assert.equal(alias.request_id,ordinary.request_id);assert.equal(alias.requested_id,aliasArgs.p_request_id);
  assert.deepEqual(alias.effect,ordinary.effect);await exactPrepare(aliasArgs,alias);
  const before=await snapshot();
  assert.ok((await rpc('ga_roadmap_done_recovery')).some(row=>row.request_id===ordinary.request_id&&row.task_id===pairedTaskId));
  const unpublished=await rpc('ga_roadmap_reconcile_done',{p_request_id:ordinary.request_id});
  assert.equal(unpublished.state,'unpublished');assert.deepEqual(unpublished.tasks,[]);
  await unchanged(before,'Read-only completion discovery or unpublished reconciliation changed data');
  const seq=await publish(ordinary);
  const pendingBefore=await snapshot(),pending=await rpc('ga_roadmap_reconcile_done',{p_request_id:ordinary.request_id});
  assert.equal(pending.state,'pending');assert.equal(pending.reply_seq,0);await unchanged(pendingBefore,'Pending reconciliation changed evidence');
  const replySeq=await reply(seq);
  const applied=await rpc('ga_roadmap_reconcile_done',{p_request_id:ordinary.request_id});
  assert.equal(applied.state,'applied');assert.equal(applied.reply_seq,replySeq);
  assert.equal(applied.tasks.find(task=>task.id===pairedTaskId)?.done,true);
  await exactReconcile(ordinary.request_id,applied);
  const settledBefore=await snapshot(),settled=await rpc('ga_roadmap_prepare_done',ordinaryArgs);
  assert.equal(settled.closed,true);assert.equal(settled.publishable,true);assert.deepEqual(settled.effect,ordinary.effect);
  assert.ok(!(await rpc('ga_roadmap_done_recovery')).some(row=>row.request_id===ordinary.request_id));
  await unchanged(settledBefore,'Settled completion replay/discovery changed evidence');
 });
 await check('C3B3 exact completion recovery retains deleted ordinary mirror history without recreating its task',async()=>{
  const address={board_id:'c3b3-completion',item_key:'study:retained/source',sub_id:'deleted',opaque:{exact:true}};
  const seq=await nextSeq();
  await sql('insert into public.akatsuki_requests(seq,user_id,from_app,to_app,kind,src_addr,payload,idempotency_key) values('+
   [seq,lit(owner.id),"'wf'","'rm'","'task.upsert'",json(address),json({title:'C3B3 deleted completion source',done:false}),lit('c3b3-completion-source:'+randomUUID())].join(',')+');');
  const received=await rpc('ga_roadmap_receive_task_event',{p_seq:seq});
  const deletedId=received.task_id;assert.ok(deletedId&&deletedId!==pairedTaskId);
  assert.equal((await rpc('ga_roadmap_ack_task_event',{p_seq:seq})).outcome,'paired');
  deletedArgs=prepareArgs(deletedId);deletedRequest=await rpc('ga_roadmap_prepare_done',deletedArgs);
  assert.deepEqual(deletedRequest.effect.src_addr,address);await exactPrepare(deletedArgs,deletedRequest);
  const completionSeq=await publish(deletedRequest);await reply(completionSeq);
  assert.equal((await rpc('ga_roadmap_reconcile_done',{p_request_id:deletedRequest.request_id})).state,'applied');
  // Only this helper's disposable ordinary task is removed. Original pair,
  // link, request and receipt evidence are retained throughout recovery.
  await sql('delete from public.roadmap_tasks where id='+lit(deletedId)+' and user_id='+lit(owner.id)+';');
  const before=await snapshot();
  const retained=await rpc('ga_roadmap_prepare_done',deletedArgs);
  assert.equal(retained.publishable,false);assert.equal(retained.closed,true);assert.deepEqual(retained.effect,deletedRequest.effect);
  const removed=await rpc('ga_roadmap_reconcile_done',{p_request_id:deletedRequest.request_id});
  assert.equal(removed.state,'removed');assert.deepEqual(removed.tasks,[]);
  assert.ok(!(await rpc('ga_roadmap_done_recovery')).some(row=>row.request_id===deletedRequest.request_id));
  await unchanged(before,'Deleted completion recovery changed retained evidence');
  await exactPrepare(deletedArgs,retained);await exactReconcile(deletedRequest.request_id,removed);
  const sourceReplay=await rpc('ga_roadmap_receive_task_event',{p_seq:seq});
  assert.equal(sourceReplay.suppressed,true);
  assert.equal(await sql('select exists(select from public.roadmap_tasks where id='+lit(deletedId)+');'),'f','Deleted mirror was resurrected');
 });
 await check('C3B3 first completion reply after deletion retains the original conservative C2 denial without writes',async()=>{
  const address={board_id:'c3b3-completion',item_key:'study:retained/source',sub_id:'first-reply-deleted',opaque:{exact:true}};
  const seq=await nextSeq();
  await sql('insert into public.akatsuki_requests(seq,user_id,from_app,to_app,kind,src_addr,payload,idempotency_key) values('+
   [seq,lit(owner.id),"'wf'","'rm'","'task.upsert'",json(address),json({title:'C3B3 first-reply deletion boundary',done:false}),lit('c3b3-completion-boundary:'+randomUUID())].join(',')+');');
  const task=(await rpc('ga_roadmap_receive_task_event',{p_seq:seq})).task_id;
  assert.ok(task&&task!==pairedTaskId);
  assert.equal((await rpc('ga_roadmap_ack_task_event',{p_seq:seq})).outcome,'paired');
  const args=prepareArgs(task),prepared=await rpc('ga_roadmap_prepare_done',args);
  const completionSeq=await publish(prepared);
  await sql('delete from public.roadmap_tasks where id='+lit(task)+' and user_id='+lit(owner.id)+';');
  let before=await snapshot();
  const retained=await rpc('ga_roadmap_prepare_done',args);
  assert.equal(retained.publishable,false);assert.equal(retained.closed,false);assert.deepEqual(retained.effect,prepared.effect);
  const pending=await rpc('ga_roadmap_reconcile_done',{p_request_id:prepared.request_id});
  assert.equal(pending.state,'pending');assert.deepEqual(pending.tasks,[]);
  assert.ok((await rpc('ga_roadmap_done_recovery')).some(row=>row.request_id===prepared.request_id&&row.task_id===task));
  await unchanged(before,'Deleted open-request recovery changed retained evidence');
  await reply(completionSeq);
  // C2 deliberately requires a current task before new receipt DML. Preserve
  // this boundary for integrated C3C review; a read-only historical replay above
  // does not authorize inserting the first receipt after its task disappears.
  before=await snapshot();
  const denied=await call(owner,'ga_roadmap_reconcile_done',{p_request_id:prepared.request_id});
  assert.equal(denied.error?.code,'42501');assert.match(denied.error?.message||'',/RM_HOLD_INDIRECT_TARGET_UNAVAILABLE/);
  assert.equal(denied.data,null);
  await unchanged(before,'First reply after deletion changed data despite C2 denial');
  assert.equal(await sql('select count(*) from ga_private.roadmap_done_receipts where auth_user_id='+lit(owner.id)+' and request_id='+lit(prepared.request_id)+';'),'0');
  assert.equal(await sql('select closed from ga_private.roadmap_done_requests where auth_user_id='+lit(owner.id)+' and request_id='+lit(prepared.request_id)+';'),'f');
 });
 await check('C3B3 completion foreign identities and revoked exact requests remain denied',async()=>{
  let before=await snapshot();
  const foreignResult=await call(foreign,'ga_roadmap_reconcile_done',{p_request_id:ordinary.request_id});
  assert.equal(foreignResult.error?.code,'42501');assert.equal(foreignResult.data,null);
  await unchanged(before,'Foreign completion request changed evidence');
  await sql('update ga_private.roadmap_completion_access set enabled=false where auth_user_id='+lit(owner.id)+';');
  try{
   before=await snapshot();
   for(const [name,args] of [['ga_roadmap_prepare_done',ordinaryArgs],['ga_roadmap_reconcile_done',{p_request_id:deletedRequest.request_id}],['ga_roadmap_done_recovery',{}]]){
    const denied=await call(owner,name,args);assert.equal(denied.error?.code,'42501');assert.equal(denied.data,null);
   }
   await unchanged(before,'Revoked completion retry changed evidence');
  }finally{await sql('update ga_private.roadmap_completion_access set enabled=true where auth_user_id='+lit(owner.id)+';')}
 });
}
