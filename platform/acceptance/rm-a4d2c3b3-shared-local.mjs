// Disposable signed-RPC controls after the complete C3B3 foundation and guards.
// Synthetic scopes, places, calendars, purchases and recovery archives only.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';

const lit=value=>"'"+String(value).replaceAll("'","''")+"'";
const json=value=>lit(JSON.stringify(value))+'::jsonb';
const tables=[
 'public.roadmap_tasks','public.akatsuki_state','public.akatsuki_places','public.calendar_app_sukkiri',
 'public.akatsuki_visits','public.akatsuki_backup','public.akatsuki_requests','public.cost_management_shops',
 'ga_private.roadmap_shared_receipts','ga_private.roadmap_publication_receipts',
 'ga_private.calendar_shared_receipts','ga_private.calendar_shared_rejections',
 'ga_private.wf_purchase_plan_outcomes','ga_private.place_visit_outcomes','ga_private.state_recovery_receipts'
];
const fingerprint=names=>"select jsonb_build_object("+names.map(table=>lit(table)+
 ",(select jsonb_build_array(count(*),md5(coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]')::text)) from "+table+" r)"
).join(',')+",'clock',(select jsonb_build_object('last_value',last_value,'is_called',is_called) from public.akatsuki_seq));";

export async function c3b3SharedAcceptance({actors,sql,check,client,data,pause,evidence}){
 const [a,b]=actors;
 const prefix='c3b3-shared';
 const place={kind:'place',id:prefix+'-cafe'};
 const away={doc:'calapp_sukkiri',app:'cal',path:'away',key:''};
 const cycle={doc:'calapp_sukkiri',app:'sukkiri',path:'cycles',key:'sk_'+prefix+'-home'};
 const home={id:cycle.key,name:'C3B3 Shared Home',kind:'home',every:7,anchor:'2026-12-03'};
 const call=(actor,name,args={})=>actor.client.rpc(name,args);
 const read=async(actor,name,args={})=>data(await call(actor,name,args),name);
 const args=(target,revision,change,id=randomUUID())=>({p_target:target,p_expected_revision:revision,p_change:change,p_request_id:id});
 const snapshot=async()=>({shared:await sql(fingerprint(tables)),integrated:evidence?await evidence():null});
 const unchanged=async(before,label)=>assert.deepEqual(await snapshot(),before,label);
 const publicSnapshot=()=>sql(fingerprint(tables.filter(table=>table.startsWith('public.'))));
 const saved=async(name,envelope)=>{
  const first=await read(a,name,envelope);
  assert.equal(first.status,'saved',name+' '+JSON.stringify({status:first.status,rejection:first.rejection_code,availability:first.current?.availability}));
  assert.equal(first.replayed,false,name+' first execution');
  assert.match(first.applied_revision,/^[0-9a-f]{32}$/);
  const before=await snapshot(),again=await read(a,name,envelope);
  assert.equal(again.status,'saved');assert.equal(again.replayed,true);
  assert.equal(again.applied_revision,first.applied_revision);
  await unchanged(before,name+' exact replay changed rows, receipts or shared sequence');
  return first;
 };
 let since,purchase,visitTarget,placeArgs,purchaseArgs;
 await check('C3B3 exact shared place, Calendar, Sukkiri, purchase and visit writers save and replay after candidate 36',async()=>{
  assert.equal(await sql("select to_regprocedure('ga_private.rm_hold_c3b3_preflight(text,jsonb,uuid,uuid)') is not null;"),'t','C3B3 shared controls require the installed identity/replay gates');
  for(const actor of [a,b]){
   await sql("insert into ga_private.roadmap_shared_access(auth_user_id,kind,doc,path,enabled,review_ref) values("+lit(actor.id)+",'place','','',true,'C3B3 shared synthetic') on conflict do nothing;"+
    "insert into ga_private.calendar_shared_access values("+lit(actor.id)+",'cal','away',true,'C3B3 shared synthetic'),("+lit(actor.id)+",'sukkiri','cycles',true,'C3B3 shared synthetic');"+
    "insert into ga_private.calendar_collection_access values("+lit(actor.id)+",'cal','cycles',true,'C3B3 shared synthetic'),("+lit(actor.id)+",'sukkiri','away',true,'C3B3 shared synthetic');"+
    "insert into ga_private.wf_purchase_plan_access values("+lit(actor.id)+",true,'C3B3 shared synthetic');"+
    "insert into ga_private.place_visit_access values("+lit(actor.id)+",true,'C3B3 shared synthetic');");
  }
  await sql("insert into public.akatsuki_vocab(user_id,ns,id,schema) values("+lit(a.id)+",'enum','place_class','{\"values\":[\"home\",\"cafe\",\"out\"]}') on conflict(user_id,ns,id) do nothing;");
  await sql("notify pgrst,'reload schema';");
  let readiness;
  for(let attempt=0;attempt<40;attempt++){
   readiness=await call(a,'ga_calendar_shared_read',{p_target:away});
   if(readiness.error?.code!=='PGRST202')break;
   await pause(100);
  }
  const awayBefore=data(readiness,'C3B3 calendar API readiness');
  placeArgs=args(place,null,{op:'create',label:'C3B3 Shared Cafe',class:'cafe',aliases:[],ord:1});
  const placeSaved=await saved('ga_roadmap_shared_write',placeArgs);
  assert.equal(placeSaved.current.record.id,place.id);
  const days=['2026-12-03'];
  const awaySaved=await saved('ga_calendar_shared_write',args(away,awayBefore.revision,{op:'put',value:days}));
  assert.deepEqual(awaySaved.current.record.value,days);
  const cycleBefore=await read(a,'ga_calendar_shared_read',{p_target:cycle});
  await saved('ga_calendar_shared_write',args(cycle,cycleBefore.revision,{op:'put',value:home}));
  const collection=await read(a,'ga_calendar_collection_read',{p_consumer:'cal',p_path:'cycles'});
  assert.deepEqual(collection.records.find(row=>row.target.key===cycle.key)?.record.value,home);
  const calendarDays=await read(a,'ga_calendar_collection_read',{p_consumer:'sukkiri',p_path:'away'});
  assert.deepEqual(calendarDays.records.find(row=>row.target.key==='')?.record.value,days);
  const seq=await sql("with inserted as (insert into public.akatsuki_requests(user_id,from_app,to_app,kind,src_addr,payload,idempotency_key) values("+
   [lit(a.id),lit('sukkiri'),lit('cost'),lit('purchase_request'),json({id:prefix+'-buy'}),json({id:prefix+'-buy',items:[{name:'Paper',qty:1,price:100}]}),lit(prefix+':'+randomUUID())].join(',')+
   ") returning seq) select seq from inserted;");
  assert.ok(Number.isSafeInteger(Number(seq))&&Number(seq)>0);
  purchase={seq:Number(seq),key:'sukkiri:'+prefix+'-buy'};
  await sql("insert into public.cost_management_shops(user_id,name) values("+lit(a.id)+",'C3B3 Shared Shop');");
  const planBefore=await read(a,'ga_wf_purchase_plan_read',{p_target:purchase});
  assert.equal(planBefore.availability,'open');
  purchaseArgs=args(purchase,planBefore.revision,{op:'put',value:{shop:'C3B3 Shared Shop',at:'2026-12-03T00:00:00.000Z'}});
  const plan=await saved('ga_wf_purchase_plan_write',purchaseArgs);
  assert.equal(plan.current.plan.value.shop,'C3B3 Shared Shop');
  since=await sql("select to_char((now()-interval '3 minutes') at time zone 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"');");
  await sql("insert into public.akatsuki_visits(user_id,device,since,last_seen_at,lat,lng,source_app) values("+
   [lit(a.id),lit(prefix+'-device'),lit(since)+'::timestamptz',lit(since)+'::timestamptz',35,139,lit('akatsuki')].join(',')+");");
  visitTarget={device:prefix+'-device',since,place_id:prefix+'-visit'};
  const visitBefore=await read(a,'ga_place_visit_read',{p_target:visitTarget});
  assert.equal(visitBefore.availability,'open');
  const visit=await saved('ga_place_visit_write',args(visitTarget,visitBefore.revision,{op:'create',label:'C3B3 Shared Visit',class:'cafe'}));
  assert.equal(visit.current.place.id,visitTarget.place_id);
  assert.equal(visit.current.visit.place_id,visitTarget.place_id);
 });
 await check('C3B3 shared foreign identities reveal no owner records; rejected writes and revoked exact retries do not mutate sources',async()=>{
  assert.equal((await read(b,'ga_roadmap_shared_read',{p_target:place})).record,null);
  assert.ok(!(await read(b,'ga_calendar_collection_read',{p_consumer:'cal',p_path:'cycles'})).records.some(row=>row.target.key===cycle.key));
  for(const [reader,writer,target,change,rejection] of [
   ['ga_wf_purchase_plan_read','ga_wf_purchase_plan_write',purchase,purchaseArgs.p_change,'purchase_missing'],
   ['ga_place_visit_read','ga_place_visit_write',visitTarget,{op:'create',label:'C3B3 Foreign',class:'cafe'},'visit_missing']
  ]){
   const foreign=await read(b,reader,{p_target:target});
   assert.equal(foreign.availability,'missing');
   const before=await publicSnapshot(),envelope=args(target,foreign.revision,change);
   const rejected=await read(b,writer,envelope);
   assert.equal(rejected.status,'rejected');assert.equal(rejected.rejection_code,rejection);assert.equal(rejected.replayed,false);
   assert.equal(await publicSnapshot(),before,writer+' foreign rejection changed source rows or sequence');
   const retained=await snapshot(),again=await read(b,writer,envelope);
   assert.equal(again.status,'rejected');assert.equal(again.replayed,true);assert.equal(again.rejection_code,rejection);
   await unchanged(retained,writer+' foreign rejection replay changed retained evidence');
  }
  const before=await snapshot();
  const changed=await call(a,'ga_roadmap_shared_write',{...placeArgs,p_change:{...placeArgs.p_change,label:'Changed original request'}});
  assert.equal(changed.error?.code,'22023');assert.equal(changed.data,null);
  await unchanged(before,'Altered shared request UUID changed evidence');
  await sql("update ga_private.wf_purchase_plan_access set enabled=false where auth_user_id="+lit(a.id)+";");
  try{
   const retained=await snapshot(),denied=await call(a,'ga_wf_purchase_plan_write',purchaseArgs);
   assert.equal(denied.error?.code,'42501');assert.equal(denied.data,null);
   await unchanged(retained,'Revoked purchase exact replay changed evidence');
  }finally{await sql("update ga_private.wf_purchase_plan_access set enabled=true where auth_user_id="+lit(a.id)+";")}
  const anonymous=await client().rpc('ga_calendar_shared_read',{p_target:away});
  assert.equal(anonymous.error?.code,'42501');assert.equal(anonymous.data,null);
 });
 await check('C3B3 candidate 36 denies direct browser CRUD and truncate; retired place and blind restore bodies reject owner-powered calls',async()=>{
  const before=await snapshot();
  const changes={
   akatsuki_state:{insert:"(user_id,doc,path,item_key,owner_app,value,updated_by) values("+lit(a.id)+",'task_tags','rm','c3b3-shared-direct','rm','{}','rm')",update:"value='{}'::jsonb"},
   akatsuki_places:{insert:"(user_id,id,label,class,added_by) values("+lit(a.id)+",'c3b3-shared-direct','Blocked','cafe','rm')",update:"label='Blocked'"},
   calendar_app_sukkiri:{insert:"(user_id,payload) values("+lit(a.id)+",'{}')",update:"payload='{}'::jsonb"},
   akatsuki_visits:{insert:"(user_id,device,since,last_seen_at,lat,lng,source_app) values("+lit(a.id)+",'c3b3-shared-direct',now(),now(),35,139,'akatsuki')",update:"place_id='c3b3-shared-direct'"}
  };
  for(const role of ['anon','authenticated'])for(const [table,change] of Object.entries(changes)){
   const claim="begin;set local role "+role+";select set_config('request.jwt.claim.sub',"+lit(a.id)+",true);select set_config('request.jwt.claims',"+lit(JSON.stringify({sub:a.id,role,is_anonymous:false}))+",true);";
   for(const command of ['insert into public.'+table+change.insert,'update public.'+table+' set '+change.update+' where user_id='+lit(a.id),'delete from public.'+table+' where user_id='+lit(a.id),'truncate public.'+table])
    await assert.rejects(()=>sql(claim+command+';commit;'),/permission denied for (table|relation)/);
  }
  for(const command of [
   "select public.akatsuki_place_add('Blocked','cafe','rm');",
   "select public.akatsuki_place_edit("+lit(place.id)+",'{\"label\":\"Blocked\"}','rm');",
   "select public.akatsuki_place_retire("+lit(place.id)+",'rm');",
   "select public.akatsuki_place_here("+lit(visitTarget.device)+','+lit(since)+'::timestamptz,'+lit(visitTarget.place_id)+');',
   "select public.akatsuki_place_restore("+lit(place.id)+",'rm');"
  ])await assert.rejects(()=>sql(command),/Legacy place writer retired/);
  await assert.rejects(()=>sql("select public.akatsuki_restore_state("+lit(a.id)+",'2000-01-03','task_tags','rm');"),/blind restore unavailable/);
  for(const routine of ['ga_private.state_recovery_snapshot(uuid,date,text,text,boolean)','ga_private.state_recovery_preview(uuid,date,text,text)','ga_private.state_recovery_apply(uuid,date,text,text,text,uuid)'])
   for(const role of ['anon','authenticated','service_role'])
    assert.equal(await sql('select has_function_privilege('+lit(role)+','+lit(routine)+",'EXECUTE');"),'f');
  await unchanged(before,'Direct and retired writer denial changed retained evidence');
 });
 await check('C3B3 private reviewed recovery preserves exact ordinary archive rows and retries while coordinated restore remains denied',async()=>{
  const doc='c3b3_shared_restore',path='records',day='2000-01-03';
  const originalPaused=await sql('select paused from ga_private.roadmap_control where id;');
  assert.ok(['t','f'].includes(originalPaused));
  const archived={user_id:a.id,doc,path,item_key:'c3b3-shared-retained',owner_app:'c3b3-shared',value:{keep:'Synthetic exact archive'},seq:1,updated_by:'c3b3-shared',deleted_at:null,updated_at:'2000-01-03T00:00:00.000Z'};
  await sql("insert into public.akatsuki_backup(user_id,day,tbl,n,rows) values("+lit(a.id)+','+lit(day)+",'akatsuki_state',1,"+json([archived])+");"+
   "insert into ga_private.state_recovery_access(auth_user_id,doc,path,enabled,review_ref) values("+[lit(a.id),lit(doc),lit(path),'true',lit('C3B3 shared synthetic recovery')].join(',')+");"+
   'update ga_private.roadmap_control set paused=true where id;');
  try{
   const target=[lit(a.id),lit(day),lit(doc),lit(path)].join(',');
   const preview=JSON.parse(await sql('select ga_private.state_recovery_preview('+target+');'));
   assert.equal(preview.availability,'ready');assert.deepEqual(preview.missing_keys,[archived.item_key]);
   const request=randomUUID(),apply='select ga_private.state_recovery_apply('+target+','+lit(preview.revision)+','+lit(request)+');';
   const result=JSON.parse(await sql(apply));
   assert.equal(result.status,'saved');assert.equal(result.replayed,false);assert.equal(result.current.availability,'nothing_to_restore');
   assert.equal(result.inserted.length,1);assert.equal(result.inserted[0].item_key,archived.item_key);
   const restored=result.current.current_rows.find(row=>row.item_key===archived.item_key);
   assert.deepEqual(restored.value,archived.value);assert.equal(restored.owner_app,archived.owner_app);
   assert.ok(restored.seq>archived.seq);
   const retained=await snapshot(),again=JSON.parse(await sql(apply));
   assert.equal(again.status,'saved');assert.equal(again.replayed,true);assert.equal(again.applied_revision,result.applied_revision);
   await unchanged(retained,'Ordinary private recovery replay changed data or sequence');
   const before=await snapshot();
   for(const coordinated of ['task_tags','roadmap_now','calapp_sukkiri','purchase_plan'])
    await assert.rejects(()=>sql('select ga_private.state_recovery_apply('+[lit(a.id),lit(day),lit(coordinated),lit('c3b3-shared-unwritten'),lit('0'.repeat(32)),lit(randomUUID())].join(',')+');'),/recovery path not explicitly approved and paused/);
   await unchanged(before,'Coordinated recovery denial changed data or sequence');
  }finally{await sql('update ga_private.roadmap_control set paused='+(originalPaused==='t'?'true':'false')+' where id;')}
 });
}
