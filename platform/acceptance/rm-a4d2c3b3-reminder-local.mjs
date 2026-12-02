// Real pinned Akatsuki reminder RPCs on the disposable C3B3 database only.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
const lit=value=>"'"+String(value).replaceAll("'","''")+"'";
const nativeArgs=(id,patch={})=>({p_source_app:'rm',p_source_task_id:'task:'+id,p_task_type:'task',p_source_url:null,
 p_title:'C3B3 native reminder',p_body:'Synthetic reminder acceptance',p_due_at:new Date(Date.now()+86400000).toISOString(),
 p_category:'general',p_repeat_days:0,p_timezone:'Asia/Tokyo',p_request_id:randomUUID(),p_conditions:null,p_expected_id:null,...patch});
const createArgs=a=>({p_title:a.p_title,p_body:a.p_body,p_due_at:a.p_due_at,p_category:a.p_category,
 p_repeat_days:a.p_repeat_days,p_timezone:a.p_timezone,p_app:a.p_source_app,p_request_id:a.p_request_id});
const conditionArgs=a=>({p_id:null,p_arrival_id:null,...createArgs(a),p_conditions:a.p_conditions});
const convertArgs=(rule,a)=>({p_id:rule,p_title:a.p_title,p_body:a.p_body,p_due_at:a.p_due_at,
 p_repeat_days:a.p_repeat_days,p_timezone:a.p_timezone,p_app:a.p_source_app});
const rootSql=id=>"select task_id from public.akatsuki_broadcasts where id="+lit(id)+";";
const rowSql=id=>"select to_jsonb(b) from public.akatsuki_broadcasts b where id="+lit(id)+";";
const deny=(result,code='42501')=>{assert.equal(result.error?.code,code,JSON.stringify(result.error));assert.equal(result.data,null)};

export async function seedC3b3ReminderHistory({actors,sql,data,nativeIds}){
 const [a,b]=actors;
 const places={a:'c3b3-reminder-a-'+randomUUID(),b:'c3b3-reminder-b-'+randomUUID()};
 for(const [actor,key] of [[a,'a'],[b,'b']])await sql("insert into public.akatsuki_places(user_id,id,label,class,added_by,lat,lng) values("+
  [lit(actor.id),lit(places[key]),lit('Synthetic reminder place '+key),"'home'","'c3b3-fixture'",'35','139'].join(',')+");");
 // Probe a newly introduced RPC, not an old cache entry. Only the documented
 // missing-schema result is retried, with the same request arguments.
 await sql("notify pgrst,'reload schema';");
 const ruleArgs={p_place_id:places.a,p_title:'C3B3 retained rule',p_body:'Synthetic',p_mode:'once',p_app:'wf',p_area_id:null};
 let response;
 for(let attempt=0;attempt<50;attempt++){
  response=await a.client.rpc('akatsuki_broadcast_rule_add',ruleArgs);
  if(response.error?.code!=='PGRST202')break;
  await new Promise(resolve=>setTimeout(resolve,100));
 }
 const rule=data(response,'C3B3 reminder schema and historical rule');
 const root=await sql("select task_id from public.akatsuki_broadcast_rules where id="+lit(rule)+" and user_id="+lit(a.id)+";");
 const args=nativeArgs(nativeIds.unresolved,{p_request_id:rule});
 assert.equal(data(await a.client.rpc('akatsuki_task_register',{p_source_app:'rm',p_source_task_id:args.p_source_task_id,
  p_title:args.p_title,p_task_type:'task',p_source_url:null,p_task_id:root}),'Historical native reminder identity'),root);
 const conversion=convertArgs(rule,args);
 const id=data(await a.client.rpc('akatsuki_broadcast_rule_to_time',conversion),'Historical native reminder conversion');
 assert.equal(await sql(rootSql(id)),root);
 assert.equal(data(await a.client.rpc('akatsuki_app_task_save',args),'Historical native reminder exact request'),id);
 // The held native task is deliberately dependency-free: preservation must
 // continue to reject an attempted hold with retained reminder dependencies.
 assert.equal(await sql("select count(*) from public.akatsuki_tasks where user_id="+lit(a.id)+
  " and source_app='rm' and source_task_id="+lit('task:'+nativeIds.held)+";"),'0');
 return {places,unresolved:{id,root,rule,args,conversion,create:createArgs(args),conditioned:conditionArgs(args)}};
}

export async function c3b3ReminderAcceptance({actors,sql,check,data,evidence,nativeIds,reminderHistory}){
 const [a,b]=actors,retained=reminderHistory.unresolved;
 const rpc=async(actor,name,args={})=>data(await actor.client.rpc(name,args),name);
 const row=async id=>JSON.parse(await sql(rowSql(id)));
 const source=async root=>JSON.parse(await sql("select jsonb_build_object('user_id',user_id,'app',source_app,'source',source_task_id) from public.akatsuki_tasks where id="+lit(root)+";"));
 const condition={mode:'time',window_start:'09:00',window_end:'17:00',weekdays:[1,2,3,4,5]};
 let ordinary,ordinaryRoot,ordinaryArgs,foreignRule,foreignOccurrence,foreignRoot;

 await check('C3B3 actual native reminders schedule at the final owner root and retain source conditions',async()=>{
  ordinaryArgs=nativeArgs(nativeIds.ordinary,{p_conditions:condition});
  ordinary=await rpc(a,'akatsuki_app_task_save',ordinaryArgs);ordinaryRoot=await sql(rootSql(ordinary));
  assert.deepEqual(await source(ordinaryRoot),{user_id:a.id,app:'rm',source:'task:'+nativeIds.ordinary});
  assert.equal((await row(ordinary)).request_id,ordinaryArgs.p_request_id);
  assert.equal((await row(ordinary)).state,'scheduled');
  assert.equal(await sql("select count(*) from public.akatsuki_tasks where user_id="+lit(a.id)+" and source_app='rm' and source_task_id like 'legacy-%';"),'0');
  const saved=JSON.parse(await sql("select jsonb_build_object('mode',mode,'timezone',timezone,'weekdays',weekdays) from public.akatsuki_task_conditions where task_id="+lit(ordinaryRoot)+";"));
  assert.deepEqual(saved,{mode:'time',timezone:'Asia/Tokyo',weekdays:[1,2,3,4,5]});
  assert.equal(await rpc(a,'akatsuki_app_task_save',ordinaryArgs),ordinary);
  assert.equal(await sql("select count(*) from public.akatsuki_broadcasts where task_id="+lit(ordinaryRoot)+";"),'1');
  const before=await evidence();
  assert.equal(await rpc(a,'akatsuki_broadcast_create',createArgs(ordinaryArgs)),ordinary);
  assert.equal(await rpc(a,'akatsuki_conditioned_save',conditionArgs(ordinaryArgs)),ordinary);
  assert.equal(await evidence(),before,'Ordinary no-DML reminder retries changed history');
 });

 await check('C3B3 retained reminder retries, old/new roots and protected actions reject atomically',async()=>{
  const before=await evidence();
  for(const id of [nativeIds.held,nativeIds.unresolved,nativeIds.foreign])
   deny(await a.client.rpc('akatsuki_app_task_save',nativeArgs(id)));
  for(const [name,args] of [
   ['akatsuki_app_task_save',retained.args],['akatsuki_broadcast_create',retained.create],
   ['akatsuki_conditioned_save',retained.conditioned],['akatsuki_broadcast_rule_to_time',retained.conversion],
   ['akatsuki_broadcast_manage',{p_id:retained.id,p_action:'pause'}],
   ['akatsuki_broadcast_manage',{p_id:retained.id,p_action:'delete'}],
   ['akatsuki_broadcast_snooze',{p_id:retained.id,p_minutes:15}],
   ['akatsuki_broadcast_done',{p_id:retained.id,p_app:'rm'}],
   ['akatsuki_task_register',{p_source_app:'wf',p_source_task_id:'cannot-reclassify',p_title:'Denied',p_task_id:retained.root}]
  ])deny(await a.client.rpc(name,args));
  // R068 resolves request_id to its owner rule before the relocated hold guard.
  // Both directions must check the old and newly resolved native identities.
  for(const statement of [
   'update public.akatsuki_broadcasts set task_id='+lit(ordinaryRoot)+' where id='+lit(retained.id)+';',
   'update public.akatsuki_broadcasts set task_id='+lit(retained.root)+' where id='+lit(ordinary)+';',
   'update public.akatsuki_broadcasts set request_id='+lit(retained.rule)+' where id='+lit(ordinary)+';',
   'delete from public.akatsuki_broadcast_rules where id='+lit(retained.rule)+';'
  ])await assert.rejects(()=>sql(statement),/RM_HOLD_/);
  assert.equal(await evidence(),before,'Denied reminder mutation changed retained rows or clocks');
  // psql emits BEGIN/SET/ROLLBACK command tags. Assert inside the authenticated
  // transaction so both the signed stack and SQL adapter check the actual RLS
  // result, with a positive owner control against a falsely empty view.
  for(const [viewer,expected,message] of [[b,0,'Cross-owner reminder status leaked'],[a,1,'Owner reminder status unavailable']])
   await sql("begin;set local role authenticated;set local request.jwt.claim.sub="+lit(viewer.id)+
    ";do $visibility$ begin if (select count(*) from public.akatsuki_task_status where id="+lit(retained.root)+")<>"+expected+
    " then raise exception "+lit(message)+";end if;end $visibility$;rollback;");
 });

 await check('C3B3 native reminder edit, pause, snooze, recurrence and cancellation keep one owner identity',async()=>{
  const edit={...ordinaryArgs,p_title:'C3B3 reviewed edit',p_repeat_days:1,p_request_id:randomUUID(),p_expected_id:ordinary};
  assert.equal(await rpc(a,'akatsuki_app_task_save',edit),ordinary);
  await rpc(a,'akatsuki_broadcast_manage',{p_id:ordinary,p_action:'pause'});assert.equal((await row(ordinary)).state,'paused');
  await rpc(a,'akatsuki_broadcast_manage',{p_id:ordinary,p_action:'resume'});assert.equal((await row(ordinary)).state,'scheduled');
  await rpc(a,'akatsuki_broadcast_snooze',{p_id:ordinary,p_minutes:15});assert.equal((await row(ordinary)).snoozes,1);
  await rpc(a,'akatsuki_broadcast_done',{p_id:ordinary,p_app:'rm'});assert.equal((await row(ordinary)).state,'done');
  const next=await sql("select id from public.akatsuki_broadcasts where task_id="+lit(ordinaryRoot)+" and state='scheduled';");
  assert.ok(next);assert.notEqual(next,ordinary);assert.equal(await sql(rootSql(next)),ordinaryRoot);
  await rpc(a,'akatsuki_broadcast_manage',{p_id:next,p_action:'delete'});assert.equal((await row(next)).state,'cancelled');
  const fresh=await rpc(a,'akatsuki_app_task_save',nativeArgs(nativeIds.ordinary));
  assert.notEqual(fresh,ordinary);assert.equal(await sql(rootSql(fresh)),ordinaryRoot);
  assert.equal(await sql("select count(*) from public.akatsuki_task_conditions where task_id="+lit(ordinaryRoot)+";"),'0');
  await rpc(a,'akatsuki_broadcast_manage',{p_id:fresh,p_action:'delete'});
  const events=JSON.parse(await sql("select jsonb_agg(distinct event_type) from public.akatsuki_task_events where task_id="+lit(ordinaryRoot)+";"));
  for(const kind of ['scheduled','edited','paused','resumed','snoozed','done','cancelled'])assert.ok(events.includes(kind),kind+' history missing');
 });

 await check('C3B3 actual native rule conversion and independent WF sources retain owner-scoped identity',async()=>{
  foreignRule=await rpc(b,'akatsuki_broadcast_rule_add',{p_place_id:reminderHistory.places.b,p_title:'C3B3 owner B rule',p_mode:'once',p_app:'wf'});
  foreignRoot=await sql("select task_id from public.akatsuki_broadcast_rules where id="+lit(foreignRule)+";");
  await rpc(b,'akatsuki_task_register',{p_source_app:'rm',p_source_task_id:'task:'+nativeIds.foreign,p_title:'C3B3 owner B rule',p_task_type:'task',p_task_id:foreignRoot});
  await rpc(b,'akatsuki_broadcast_rule_edit',{p_id:foreignRule,p_place_id:reminderHistory.places.b,p_title:'C3B3 edited rule',p_mode:'once'});
  const conversion=convertArgs(foreignRule,nativeArgs(nativeIds.foreign));
  foreignOccurrence=await rpc(b,'akatsuki_broadcast_rule_to_time',conversion);
  assert.equal(await sql(rootSql(foreignOccurrence)),foreignRoot);
  assert.deepEqual(await source(foreignRoot),{user_id:b.id,app:'rm',source:'task:'+nativeIds.foreign});
  const before=await evidence();
  assert.equal(await rpc(b,'akatsuki_broadcast_rule_to_time',conversion),foreignOccurrence);
  deny(await a.client.rpc('akatsuki_broadcast_rule_to_time',conversion));
  deny(await a.client.rpc('akatsuki_broadcast_rule_edit',{p_id:foreignRule,p_place_id:reminderHistory.places.a,p_title:'Must not change'}),'P0001');
  deny(await a.client.rpc('akatsuki_broadcast_manage',{p_id:foreignOccurrence,p_action:'delete'}),'P0001');
  // The source done/cancel RPCs deliberately return no rows for another owner.
  await rpc(a,'akatsuki_broadcast_done',{p_id:foreignOccurrence,p_app:'rm'});
  await rpc(a,'akatsuki_broadcast_rule_cancel',{p_id:foreignRule});
  assert.equal(await evidence(),before,'Cross-owner reminder calls changed rows');
  const wf=nativeArgs(nativeIds.held,{p_source_app:'wf',p_title:'Independent WF source'});
  const wfOccurrence=await rpc(a,'akatsuki_app_task_save',wf),wfRoot=await sql(rootSql(wfOccurrence));
  assert.deepEqual(await source(wfRoot),{user_id:a.id,app:'wf',source:'task:'+nativeIds.held});
  assert.notEqual(wfRoot,ordinaryRoot);
  assert.equal(await rpc(a,'akatsuki_app_task_save',wf),wfOccurrence);
  await rpc(a,'akatsuki_broadcast_manage',{p_id:wfOccurrence,p_action:'delete'});
  for(const table of ['akatsuki_tasks','akatsuki_broadcasts','akatsuki_broadcast_rules','akatsuki_task_events','akatsuki_task_conditions'])
   for(const role of ['anon','authenticated'])assert.equal(await sql("select has_table_privilege("+lit(role)+","+lit('public.'+table)+",'INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES,MAINTAIN');"),'f');
 });
 return {ordinary,ordinaryRoot,retained,foreignRule,foreignRoot,foreignOccurrence};
}
