// Existing disposable full-stack runner only. All fixtures are synthetic.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {assertSharedEvidenceUnchanged} from './acceptance-evidence.mjs';
const lit=x=>"'"+String(typeof x==='object'?JSON.stringify(x):x).replaceAll("'","''")+"'";
const tables=['akatsuki_state','akatsuki_places','calendar_app_sukkiri','akatsuki_visits'];
const legacy=["public.akatsuki_place_add(text,text,text)","public.akatsuki_place_edit(text,jsonb,text)","public.akatsuki_place_retire(text,text)","public.akatsuki_place_here(text,timestamptz,text,text,text,boolean,text)","public.akatsuki_place_restore(text,text)"];
const put=value=>({op:'put',value});
export async function legacyWriterClosureAcceptance({actors,sql,check,data,client,pause,withBlockedWriter}){
 const [a,b]=actors;
 const tag={kind:'document',doc:'task_tags',path:'rm',key:'n9-legacy-boundary'};
 const place={kind:'place',id:'n9-reviewed-place'};
 const away={doc:'calapp_sukkiri',app:'cal',path:'away',key:''};
 const cycle={doc:'calapp_sukkiri',app:'sukkiri',path:'cycles',key:'sk_n9-home'};
 const home={id:'sk_n9-home',name:'N9 home 日本語',kind:'home',every:7,anchor:'2026-12-01'};
 const ledgers=['ga_private.roadmap_shared_receipts','ga_private.roadmap_publication_receipts','ga_private.calendar_shared_receipts','ga_private.calendar_shared_rejections','ga_private.wf_purchase_plan_outcomes','ga_private.place_visit_outcomes','ga_private.state_recovery_receipts'];
 const sources=[['public.akatsuki_state','user_id,doc,path,item_key'],['public.akatsuki_places','user_id,id'],['public.calendar_app_sukkiri','user_id'],['public.akatsuki_visits','user_id,device,since'],['public.akatsuki_backup','user_id,day,tbl'],['public.akatsuki_requests','seq'],['public.roadmap_suggestions','id'],...ledgers.map(x=>[x,'auth_user_id,request_id'])];
 // Complete JSONB fingerprints, counts and nontransactional clock. Avoid
 // printing the large earlier capacity fixtures in failure diagnostics.
 const evidence=()=>sql("select jsonb_build_object("+sources.map(([t,ord])=>lit(t)+",(select jsonb_build_array(count(*),md5(coalesce(jsonb_agg(to_jsonb(r) order by "+ord+"),'[]')::text)) from "+t+" r)").join(',')+",'clock',(select jsonb_build_object('last_value',last_value,'is_called',is_called) from akatsuki_seq))");
 const unchanged=async(before,label)=>assertSharedEvidenceUnchanged(before,await evidence(),label);
 const invoke=(actor,name,args)=>actor.client.rpc(name,args);
 const read=async(actor,name,args={})=>data(await invoke(actor,name,args),name);
 const writeArgs=(t,rev,c,id=randomUUID())=>({p_target:t,p_expected_revision:rev,p_change:c,p_request_id:id});
 const reviewed=async(actor,name,args)=>{
  const result=await read(actor,name,args);
  // Report only bounded protocol/status diagnostics, never user data or tokens.
  const describe=r=>JSON.stringify({rpc:name,status:r?.status,rejection:r?.rejection_code??null,availability:r?.current?.availability??null,replayed:r?.replayed});
  assert.equal(result.status,'saved',describe(result));assert.equal(result.replayed,false,describe(result));
  const before=await evidence(),again=await read(actor,name,args);
  assert.equal(again.status,'saved',describe(again));assert.equal(again.replayed,true,describe(again));assert.equal(again.applied_revision,result.applied_revision);
  await unchanged(before,'N9 exact successor replay '+name);return result;
 };
 let previous,previousArgs,since,purchase,visitTarget;
 await check('N9 prepares exact legacy signatures and authentic pre-closure baseline without replacing earlier evidence',async()=>{
  await sql(await readFile(new URL('../tests/legacy-writer-closure-fixture.sql',import.meta.url),'utf8'));
  await sql(await readFile(new URL('../tests/visit-sweep-source-fixture.sql',import.meta.url),'utf8'));
  // Synthetic stop settings shield every earlier fixture owner from the global
  // scheduled sweep. These rows exist only in the disposable acceptance stack.
  await sql("insert into public.akatsuki_stop_settings(user_id,readopt_s) select distinct user_id,2147483647 from public.akatsuki_visits");
  for(const actor of actors){
   await sql("insert into ga_private.roadmap_shared_access values("+lit(actor.id)+",'document','task_tags','rm',true,'Disposable N9'),("+lit(actor.id)+",'place','','',true,'Disposable N9'),("+lit(actor.id)+",'document','roadmap_now','suggestion',true,'Disposable N9');"+
    "insert into ga_private.roadmap_publication_access values("+lit(actor.id)+",true,'Disposable N9');"+
    "insert into ga_private.calendar_shared_access values("+lit(actor.id)+",'cal','away',true,'Disposable N9'),("+lit(actor.id)+",'sukkiri','cycles',true,'Disposable N9');"+
    "insert into ga_private.calendar_collection_access values("+lit(actor.id)+",'cal','cycles',true,'Disposable N9'),("+lit(actor.id)+",'sukkiri','away',true,'Disposable N9');"+
    "insert into ga_private.wf_purchase_plan_access values("+lit(actor.id)+",true,'Disposable N9');"+
    "insert into ga_private.place_visit_access values("+lit(actor.id)+",true,'Disposable N9');"+
    "insert into akatsuki_vocab(user_id,ns,id,schema) values("+lit(actor.id)+",'enum','place_class','{\"values\":[\"home\",\"cafe\",\"out\"]}');");
   // Authenticated direct state insert is a real positive control, not
   // a hypothetical grant check; preserve the row through retirement.
   const row=data(await actor.client.from('akatsuki_state').insert({doc:'n9-uncoordinated',path:'legacy',owner_app:'fixture',updated_by:'fixture',value:{keep:'日本語'}}).select('user_id'),'pre-closure direct state');
   assert.deepEqual(row,[{user_id:actor.id}]);
   data(await actor.client.from('calendar_app_sukkiri').insert({user_id:actor.id,payload:{keep:'Legacy whole payload'}}),'pre-closure scalar mirror');
  }
  previousArgs=writeArgs(tag,null,put({old:'Retained receipt'}));previous=await read(a,'ga_roadmap_shared_write',previousArgs);assert.equal(previous.status,'saved');
  since=await sql("select to_char((now()-interval '3 minutes') at time zone 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"')");
  for(const actor of actors)await sql("insert into akatsuki_visits(user_id,device,since,last_seen_at,lat,lng,source_app) values("+[lit(actor.id),lit('n9-device'),lit(since)+"::timestamptz",lit(since)+"::timestamptz",35,139,lit('akatsuki')].join(',')+")");
  visitTarget={device:'n9-device',since,place_id:'n9-visit-place'};
  await sql("insert into public.akatsuki_stop_settings(user_id,readopt_s) values "+actors.map(x=>"("+lit(x.id)+",2147483647)").join(',')+" on conflict(user_id) do nothing");
  const key='sukkiri:n9-buy';
  const seq=await sql("with i as (insert into akatsuki_requests(user_id,from_app,to_app,kind,src_addr,payload,idempotency_key) values("+[lit(a.id),lit('sukkiri'),lit('cost'),lit('purchase_request'),lit({id:'n9-buy'}),lit({id:'n9-buy',items:[{name:'Paper',qty:1,price:100}]}),lit('n9:'+randomUUID())].join(',')+") returning seq) select seq from i");
  purchase={seq:Number(seq),key};
  await sql("insert into cost_management_shops(user_id,name) values("+lit(a.id)+",'N9 Shop')");
  // Wait for the real exposed old RPC to enter PostgREST's schema cache.
  let ready=false;
  for(let i=0;i<30;i++){const r=await invoke(a,'akatsuki_place_add',{p_label:'N9 Legacy Cafe',p_class:'cafe',p_app:'rm'});if(!r.error){ready=true;assert.equal(r.data[0].status,'created');break;}await pause(100);}
  assert.ok(ready,'Legacy place RPC positive control missing');
 });
 await check('N9 guarded installation atomically preserves full state, ledgers, clocks and existing reads',async()=>{
  const before=await evidence();
  const job=()=>sql("select jsonb_build_object('oid',oid,'acl',proacl,'body',md5(replace(prosrc,chr(13),''))) from pg_proc where oid='public.akatsuki_visit_sweep()'::regprocedure").then(JSON.parse);
  const originalJob=await job();assert.equal(originalJob.body,'ca334f56018e231ca297314d668796df');
  await sql(await readFile(new URL('../operations/general-apps/36_legacy_writer_closure.sql',import.meta.url),'utf8'));
  await unchanged(before,'N9 install');
  const correctedJob=await job();assert.equal(correctedJob.body,'6076c90b669188310837bfb9b668df37');assert.equal(correctedJob.oid,originalJob.oid);assert.deepEqual(correctedJob.acl,originalJob.acl);
  for(const t of tables)for(const role of ['anon','authenticated']){
   assert.equal(await sql("select has_table_privilege("+lit(role)+","+lit('public.'+t)+",'INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES,MAINTAIN') or has_any_column_privilege("+lit(role)+","+lit('public.'+t)+",'INSERT,UPDATE,REFERENCES')"),'f');
  }
  for(const f of legacy)for(const role of ['anon','authenticated','service_role'])assert.equal(await sql("select has_function_privilege("+lit(role)+","+lit(f)+",'execute')"),'f');
  for(const actor of actors){
   const own=data(await actor.client.from('akatsuki_state').select('user_id').eq('doc','n9-uncoordinated'),'N9 preserved read');
   assert.deepEqual(own,[{user_id:actor.id}]);
   assert.deepEqual(data(await actor.client.from('calendar_app_sukkiri').select('user_id'),'N9 mirror read'),[{user_id:actor.id}]);
   assert.deepEqual(data(await actor.client.from('akatsuki_visits').select('user_id').eq('device','n9-device'),'N9 visit read'),[{user_id:actor.id}]);
  }
  await unchanged(before,'N9 read controls');
 });
 await check('N9 stale SDK direct CRUD, forged app headers, old whole-payload and all five legacy place RPCs fail explicitly',async()=>{
  const before=await evidence();
  const bodies={
   akatsuki_state:{user_id:a.id,doc:'task_tags',path:'rm',item_key:'n9-bypass',owner_app:'rm',updated_by:'rm',value:{blind:true}},
   akatsuki_places:{user_id:a.id,id:'n9-bypass',label:'Bypass',class:'cafe',added_by:'rm'},
   calendar_app_sukkiri:{user_id:a.id,payload:{away:['2026-12-03']}},
   akatsuki_visits:{user_id:a.id,device:'n9-bypass',since,last_seen_at:since,lat:35,lng:139,source_app:'akatsuki'}
  };
  for(const actor of actors)for(const t of tables){
   const forged=client(actor.token,'cal');
   for(const request of [()=>forged.from(t).insert({...bodies[t],user_id:actor.id}),()=>forged.from(t).upsert({...bodies[t],user_id:actor.id}),()=>forged.from(t).update(t==='akatsuki_state'?{value:{blind:true}}:t==='akatsuki_places'?{label:'Changed'}:t==='calendar_app_sukkiri'?{payload:{blind:true}}:{place_id:'blind'}).eq('user_id',actor.id),()=>forged.from(t).delete().eq('user_id',actor.id)]){
    const r=await request();assert.equal(r.error?.code,'42501','Direct old mutation was not explicitly denied: '+t);
   }
  }
  const args={
   akatsuki_place_add:{p_label:'Bypass',p_class:'cafe',p_app:'rm'},akatsuki_place_edit:{p_id:'n9-legacy-cafe',p:{label:'Changed'},p_app:'rm'},
   akatsuki_place_retire:{p_id:'n9-legacy-cafe',p_app:'rm'},akatsuki_place_restore:{p_id:'n9-legacy-cafe',p_app:'rm'},
   akatsuki_place_here:{p_device:'n9-device',p_since:since,p_place_id:'n9-legacy-cafe',p_move:true,p_app:'akatsuki'}
  };
  for(const actor of [a,b,{client:client()}])for(const [name,params] of Object.entries(args)){
   const r=await invoke(actor,name,params);assert.ok(r.error&&['42501','PGRST202'].includes(r.error.code),'Legacy place RPC not denied '+name);
  }
  // Even an owner-powered wrapper that calls the retired signature must
  // fail, not bypass the revocation via function ownership.
  await assert.rejects(()=>sql("select public.akatsuki_place_add('Bypass','cafe','rm')"),/Legacy place writer retired/);
  await assert.rejects(()=>sql("select public.akatsuki_place_here('n9-device',"+lit(since)+",'n9-legacy-cafe')"),/Legacy place writer retired/);
  await unchanged(before,'all stale and retired writes denied');
 });
 await check('N9 reviewed Roadmap metadata/tag, Calendar and Sukkiri contracts continue saving and replaying under closed direct DML',async()=>{
  const before=await evidence(),old=await read(a,'ga_roadmap_shared_write',previousArgs);assert.equal(old.replayed,true);assert.equal(old.applied_revision,previous.applied_revision);
  await unchanged(before,'pre-closure exact receipt');
  await reviewed(a,'ga_roadmap_shared_write',writeArgs(tag,old.current.revision,put({updated:'N9'})));
  await reviewed(a,'ga_roadmap_shared_write',writeArgs(place,null,{op:'create',label:'N9 Reviewed Cafe',class:'cafe',aliases:[],ord:1}));
  await reviewed(a,'ga_calendar_shared_write',writeArgs(away,null,put(['2026-12-01'])));
  await reviewed(a,'ga_calendar_shared_write',writeArgs(cycle,null,put(home)));
  const h=await read(a,'ga_calendar_collection_read',{p_consumer:'cal',p_path:'cycles'});
  assert.deepEqual(h.records.map(x=>x.record.value),[home]);
  const days=await read(a,'ga_calendar_collection_read',{p_consumer:'sukkiri',p_path:'away'});
  assert.deepEqual(days.records[0].record.value,['2026-12-01']);
  assert.equal((await read(b,'ga_calendar_collection_read',{p_consumer:'cal',p_path:'cycles'})).status,'absent');
  assert.equal((await read(b,'ga_roadmap_shared_read',{p_target:tag})).record,null);
 });
 await check('N9 purchase-plan, coupled suggestion and reviewed place/visit mutations still work; owned detector heartbeat survives',async()=>{
  const snap=await read(a,'ga_wf_purchase_plan_read',{p_target:purchase});
  assert.equal(snap.availability,'open','N9 purchase fixture must be open');
  // Candidate 32 requires exact millisecond ISO UTC, not merely a valid date.
  const at='2026-11-30T00:00:00.000Z';
  assert.equal(new Date(at).toISOString(),at);
  await reviewed(a,'ga_wf_purchase_plan_write',writeArgs(purchase,snap.revision,put({shop:'N9 Shop',at})));
  const board=data(await a.client.from('akatsuki_purchases').select('plan_key,plan_shop').eq('plan_key',purchase.key),'N9 purchase view');
  assert.deepEqual(board,[{plan_key:purchase.key,plan_shop:'N9 Shop'}]);
  const task=randomUUID();await sql("insert into roadmap_tasks(id,user_id,title,tags) values("+lit(task)+","+lit(a.id)+",'N9 task','{}')");
  const t=JSON.parse(await sql("select jsonb_build_object('stamp',updated_at,'expiry',clock_timestamp()+interval '30 minutes') from roadmap_tasks where id="+lit(task)));
  const pub=await read(a,'ga_roadmap_publication_read'),change={op:'publish',replace_reason:null,suggestion:{id:'n9-'+randomUUID(),task:{board_id:'rm',item_key:'lang:root',sub_id:task},rm_task_id:task,task_updated_at:t.stamp,title:'N9 task',level:'attacker',ctx:{},tone_step:1,say:'Study',until:t.expiry}};
  await reviewed(a,'ga_roadmap_publication_write',{p_expected_revision:pub.revision,p_change:change,p_request_id:randomUUID()});
  const visit=await read(a,'ga_place_visit_read',{p_target:visitTarget});
  const named=await reviewed(a,'ga_place_visit_write',writeArgs(visitTarget,visit.revision,{op:'create',label:'N9 Visit Cafe',class:'cafe'}));
  assert.equal(named.current.place.id,visitTarget.place_id);
  const foreign=await read(b,'ga_place_visit_read',{p_target:visitTarget});assert.equal(foreign.place,null);
  const before=foreign.visit;
  const heartbeat=await sql("select to_char(("+lit(since)+"::timestamptz+interval '1 minute') at time zone 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"')");
  let ready=false;
  for(let i=0;i<30;i++){const r=await invoke(a,'akatsuki_visit_seen',{p_device:'n9-device',p_since:since,p_last_seen:heartbeat,p_acc_m:20});if(!r.error){ready=true;break;}await pause(100);}
  assert.ok(ready,'Source-derived detector heartbeat failed after ACL closure');
  const newer=await read(a,'ga_place_visit_read',{p_target:visitTarget});assert.equal(newer.visit.place_id,visitTarget.place_id);assert.equal(newer.visit.acc_m,20);
  assert.deepEqual((await read(b,'ga_place_visit_read',{p_target:visitTarget})).visit,before);
 });

 await check('Review 3 real scheduled visit sweep preserves privileged authority, rechecks committed heartbeat and retains unrelated visits and ledgers',async()=>{
  const jobSig='public.akatsuki_visit_sweep()';
  for(const role of ['anon','authenticated'])assert.equal(await sql("select has_function_privilege("+lit(role)+","+lit(jobSig)+",'execute')"),'f');
  // Keep the original N9 actors' other visits out of this time-based fixture.
  // Use separate synthetic owner UUIDs; no hosted accounts or schedules.
  const freshOwner=randomUUID(),staleOwner=randomUUID();
  const fixtures=[freshOwner,staleOwner];
  await sql("insert into public.akatsuki_stop_settings(user_id,readopt_s) values("+lit(freshOwner)+",600),("+lit(staleOwner)+",600)");
  for(const owner of fixtures)await sql("insert into public.akatsuki_visits(user_id,device,since,last_seen_at,lat,lng,source_app) values("+lit(owner)+",'review3-sweep',now()-interval '1 hour',now()-interval '20 minutes',35,139,'fixture')");
  const others=()=>sql("select jsonb_build_array(count(*),md5(coalesce(jsonb_agg(to_jsonb(v) order by user_id,device,since),'[]')::text)) from public.akatsuki_visits v where user_id not in ("+fixtures.map(lit).join(',')+")");
  const row=owner=>sql("select to_jsonb(v) from public.akatsuki_visits v where user_id="+lit(owner)+" and device='review3-sweep'").then(JSON.parse);
  const beforeBytes=await evidence(),allBefore=JSON.parse(beforeBytes),otherBefore=await others();
  const settings=()=>sql("select coalesce(jsonb_agg(to_jsonb(s) order by user_id),'[]') from public.akatsuki_stop_settings s");
  const settingsBefore=await settings(),freshBefore=await row(freshOwner);
  const preserveNonVisit=async(before,label)=>{
   const after=JSON.parse(await evidence());
   for(const key of Object.keys(before))if(!['public.akatsuki_visits','clock'].includes(key))assert.deepEqual(after[key],before[key],label+': '+key);
   assert.equal(await others(),otherBefore,label+' changed unrelated visits');
  };
  // Direct browser execution and an owner-powered wrapper both fail.
  const claim="set local role authenticated;select set_config('request.jwt.claim.sub',"+lit(a.id)+",true);";
  await assert.rejects(()=>sql('begin;'+claim+'select public.akatsuki_visit_sweep();commit;'),/permission denied/);
  await sql("create function public.fixture_sweep_wrapper() returns int language sql security definer set search_path='' as $wrapper$select public.akatsuki_visit_sweep()$wrapper$;grant execute on function public.fixture_sweep_wrapper() to authenticated");
  try{await assert.rejects(()=>sql('begin;'+claim+'select public.fixture_sweep_wrapper();commit;'),/Privileged visit sweep required/);}
  finally{await sql('drop function public.fixture_sweep_wrapper()');}
  await unchanged(beforeBytes,'Review 3 sweep caller denials');
  // Holder renews the previously stale visit; the real job waits on that
  // transaction. The original row must be rechecked after the commit.
  const renewClaim="set local role authenticated;select set_config('request.jwt.claim.sub',"+lit(freshOwner)+",true);select set_config('request.jwt.claims',"+lit({sub:freshOwner,role:'authenticated',is_anonymous:false})+",true);";
  await withBlockedWriter(191,renewClaim+"select public.akatsuki_visit_seen('review3-sweep',"+lit(freshBefore.since)+"::timestamptz,now(),20);reset role",
   "select public.akatsuki_visit_sweep();",null);
  const refreshed=await row(freshOwner),closed=await row(staleOwner);
  assert.equal(refreshed.until,null);assert.equal(refreshed.end_reason,null);
  assert.notEqual(refreshed.updated_seq,freshBefore.updated_seq);assert.equal(refreshed.acc_m,20);
  assert.equal(closed.until,closed.last_seen_at);assert.equal(closed.end_reason,'gap');
  await preserveNonVisit(allBefore,'Review 3 locked sweep');
  const after=await evidence();assert.equal(await sql("select public.akatsuki_visit_sweep()"),'0');
  if(await sql("select has_function_privilege('service_role',"+lit(jobSig)+",'execute')")==='t'){
   // psql emits command tags for SET and RESET alongside the scalar result.
   // Require all three lines exactly, including the no-op count and role reset.
   assert.deepEqual((await sql("set role service_role;select public.akatsuki_visit_sweep();reset role;")).split(/\r?\n/),['SET','0','RESET']);
  }
  await unchanged(after,'Review 3 no-op repeat sweep');
  assert.equal(await settings(),settingsBefore,'Review 3 sweep changed stop settings');
  // Retain the fixture rows and their history. No live scheduler is installed.
 });
 await check('N9 reviewed capability revocation retains all receipts; candidate 34 recovery remains private and blind restore stays disabled',async()=>{
  await sql("update ga_private.roadmap_shared_access set enabled=false where auth_user_id in ("+[a,b].map(x=>lit(x.id)).join(',')+")");
  const before=await evidence(),r=await invoke(a,'ga_roadmap_shared_write',previousArgs);assert.equal(r.error?.code,'42501');
  assert.equal(await sql("select has_function_privilege('authenticated','ga_private.state_recovery_apply(uuid,date,text,text,text,uuid)','execute')"),'f');
  await assert.rejects(()=>sql("select public.akatsuki_restore_state("+lit(a.id)+",'2026-11-30','task_tags','rm')"),/blind restore unavailable/);
  await unchanged(before,'N9 revoked exact replay');
 });
 const ids=[a,b].map(x=>lit(x.id)).join(',');
 for(const table of ['roadmap_publication_access','calendar_shared_access','calendar_collection_access','wf_purchase_plan_access','place_visit_access'])await sql("update ga_private."+table+" set enabled=false where auth_user_id in ("+ids+")");
}
