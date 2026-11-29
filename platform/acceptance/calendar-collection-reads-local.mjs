import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {assertSharedEvidenceUnchanged} from './acceptance-evidence.mjs';

// Only the guarded disposable runner, after the synthetic N5A records.
export async function calendarCollectionReadsAcceptance({a,b,sql,check,data,denied,withBlockedWriter,pause,client}){
 const t=(app,path,key='')=>({doc:'calapp_sukkiri',app,path,key});
 const home=t('sukkiri','cycles','sk_n5-home'),scalar=t('sukkiri','garbage');
 const rule={id:'n5r-b-g1',label:'燃えるごみ',days:[1,4],weeks:[],color:'#123456',extra:{keep:'exact'}};
 const original=[rule,{...rule,id:'n5r-b-g2',days:[]}];
 const lit=v=>"'"+String(typeof v==='object'?JSON.stringify(v):v).replaceAll("'","''")+"'";
 const remote=(consumer,path,owner=a)=>owner.client.rpc('ga_calendar_collection_read',{p_consumer:consumer,p_path:path});
 const row=(target,owner=a)=>owner.client.rpc('ga_calendar_shared_read',{p_target:target});
 const write=(target,rev,change,id=randomUUID(),owner=a)=>owner.client.rpc('ga_calendar_shared_write',{p_target:target,p_expected_revision:rev,p_change:change,p_request_id:id});
 const grant=(owner,consumer,path)=>sql("insert into ga_private.calendar_collection_access values("+lit(owner.id)+","+lit(consumer)+","+lit(path)+",true,'Synthetic N5R-B review')");
 const writerGate=(owner,app,path,on)=>sql("insert into ga_private.calendar_shared_access values("+lit(owner.id)+","+lit(app)+","+lit(path)+","+on+",'Synthetic N5R-B writer review') on conflict(auth_user_id,owner_app,path) do update set enabled=excluded.enabled");
 const legacy=(target,value,owner=a)=>sql("insert into akatsuki_state(user_id,doc,path,item_key,owner_app,updated_by,value) values("+lit(owner.id)+","+lit(target.doc)+","+lit(target.path)+","+lit(target.key)+","+lit(target.app)+","+lit(target.app)+","+lit(value)+"::jsonb)");
 const evidence=(registry=true)=>sql("select jsonb_build_object('state',(select coalesce(jsonb_agg(to_jsonb(s) order by user_id,doc,path,item_key),'[]') from akatsuki_state s),'legacy',(select coalesce(jsonb_agg(to_jsonb(s) order by user_id),'[]') from calendar_app_sukkiri s),'clock',(select jsonb_build_object('last_value',last_value,'is_called',is_called) from akatsuki_seq),'writer_grants',(select coalesce(jsonb_agg(to_jsonb(g) order by auth_user_id,owner_app,path),'[]') from ga_private.calendar_shared_access g),'receipts',(select coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),'[]') from ga_private.calendar_shared_receipts r),'roadmap_receipts',(select coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),'[]') from ga_private.roadmap_shared_receipts r)"+(registry?",'read_grants',(select coalesce(jsonb_agg(to_jsonb(g) order by auth_user_id,consumer_app,path),'[]') from ga_private.calendar_collection_access g)":"")+")");
 function confirmed(result,owner,consumer,path,status){
  const v=data(result,'Collection '+consumer+'/'+path+' '+status);
  assert.equal(v.protocol,'calendar.shared.collection.v1');assert.equal(v.owner,owner.id);assert.equal(v.consumer,consumer);
  assert.equal(v.source_app,consumer==='cal'?'sukkiri':'cal');assert.equal(v.doc,'calapp_sukkiri');assert.equal(v.path,path);
  assert.equal(v.status,status);assert.ok(Array.isArray(v.records));
  if(status==='absent'){assert.deepEqual(v.records,[]);assert.equal(v.max_seq,null);assert.equal(v.revision,null);}
  else{
   assert.match(v.revision,/^[0-9a-f]{32}$/);assert.ok(v.records.length);assert.equal(v.max_seq,Math.max(...v.records.map(x=>x.record.seq)));
   for(const x of v.records){assert.equal(x.protocol,'calendar.shared.v1');assert.equal(x.owner,owner.id);assert.deepEqual(x.target,t(v.source_app,path,x.record.item_key));assert.equal(x.record.user_id,owner.id);assert.equal(x.record.owner_app,v.source_app);assert.match(x.revision,/^[0-9a-f]{32}$/);}
  }
  return v;
 }
 let beforeHome,afterHome;
 await check('N5R-B real Auth read registry denies by default and does not confer writer or cross-account authority',async()=>{
  const before=await evidence(false),fn=await sql("select pg_get_functiondef('public.ga_calendar_shared_write(jsonb,text,jsonb,uuid)'::regprocedure)");
  await sql(await readFile(new URL('../operations/general-apps/28_calendar_collection_reads.sql',import.meta.url),'utf8'));
  assertSharedEvidenceUnchanged(before,await evidence(false),'N5R-B installation preserves rows, receipts, sequence and writer gates');
  assert.equal(await sql("select pg_get_functiondef('public.ga_calendar_shared_write(jsonb,text,jsonb,uuid)'::regprocedure)"),fn);
  let ready=false;for(let i=0;i<30;i++){if((await remote('cal','cycles')).error?.code==='42501'){ready=true;break}await pause(100)}assert.ok(ready);
  denied(await remote('cal','cycles',b),'Default B collection');
  const anon=await client().rpc('ga_calendar_collection_read',{p_consumer:'cal',p_path:'cycles'});assert.ok(anon.error);assert.equal(anon.data,null);
  await grant(a,'cal','cycles');
  beforeHome=confirmed(await remote('cal','cycles'),a,'cal','cycles','items');assert.equal(beforeHome.records.length,1);assert.deepEqual(beforeHome.records[0].target,home);
  denied(await remote('cal','garbage'),'Separate read path');denied(await remote('cal','away'),'Wrong source path','22023');
  denied(await row(home),'Read gate does not enable writer read');denied(await write(home,beforeHome.records[0].revision,{op:'remove'}),'Read gate does not enable write');
  denied(await remote('cal','cycles',b),'Separate owner gate');
  await grant(b,'cal','cycles');confirmed(await remote('cal','cycles',b),b,'cal','cycles','absent');
  assert.equal(await sql("select has_table_privilege('authenticated','ga_private.calendar_collection_access','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN')"),'f');
  assert.equal(await sql("select has_function_privilege('anon','public.ga_calendar_collection_read(text,text)','EXECUTE')"),'f');
  assert.equal(await sql("select has_function_privilege('service_role','public.ga_calendar_collection_read(text,text)','EXECUTE')"),'f');
  const preserved=await evidence();assert.deepEqual(confirmed(await remote('cal','cycles'),a,'cal','cycles','items'),beforeHome);
  assertSharedEvidenceUnchanged(preserved,await evidence(),'N5R-B read and gate refusal');
 });
 await check('N5R-B real PostgreSQL final home deletion, live empty and false scalars, and independent garbage reads are explicit',async()=>{
  await grant(a,'cal','garbage');await grant(a,'sukkiri','away');await grant(b,'sukkiri','show');await grant(b,'sukkiri','away');await grant(b,'sukkiri','garbage');
  const mixed=confirmed(await remote('cal','garbage'),a,'cal','garbage','mixed');
  await writerGate(a,'sukkiri','cycles',true);
  const removed=data(await write(home,beforeHome.records[0].revision,{op:'remove'}),'Retire exact N5A home cycle');
  await writerGate(a,'sukkiri','cycles',false);
  afterHome=confirmed(await remote('cal','cycles'),a,'cal','cycles','deleted');
  assert.deepEqual(afterHome.records,[removed.current]);assert.deepEqual(removed.current.record.value,beforeHome.records[0].record.value);
  assert.ok(afterHome.max_seq>beforeHome.max_seq);
  assert.deepEqual(confirmed(await remote('cal','garbage'),a,'cal','garbage','mixed'),mixed);
  confirmed(await remote('sukkiri','away',b),b,'sukkiri','away','absent');
  await legacy(t('cal','away'),[],b);await legacy(t('cal','show'),false,b);
  const empty=confirmed(await remote('sukkiri','away',b),b,'sukkiri','away','scalar');
  assert.deepEqual(empty.records[0].record.value,[]);assert.equal(confirmed(await remote('sukkiri','show',b),b,'sukkiri','show','scalar').records[0].record.value,false);
  await sql("update akatsuki_state set deleted_at=now(),updated_by='cal' where user_id="+lit(b.id)+" and doc='calapp_sukkiri' and path='away'");
  const retired=confirmed(await remote('sukkiri','away',b),b,'sukkiri','away','deleted');
  assert.deepEqual(retired.records[0].record.value,[]);assert.notEqual(retired.revision,empty.revision);
  confirmed(await remote('sukkiri','garbage',b),b,'sukkiri','garbage','absent');
  denied(await write(t('cal','garbage'),null,{op:'put',value:[rule]},randomUUID(),b),'Legacy fallback read is not writer scope','22023');
 });
 await check('N5R-B collection read waits for atomic scalar conversion and returns only committed full representation',async()=>{
  await grant(b,'cal','garbage');await writerGate(b,'sukkiri','garbage',true);
  await legacy(scalar,original,b);
  const legacyRead=confirmed(await remote('cal','garbage',b),b,'cal','garbage','scalar');
  const snapshot=data(await row(scalar,b),'Exact reviewed legacy scalar');assert.deepEqual(legacyRead.records,[snapshot]);
  const req=randomUUID(),claim="set local role authenticated;select set_config('request.jwt.claim.sub',"+lit(b.id)+",true);select set_config('request.jwt.claims',"+lit({sub:b.id,role:'authenticated',is_anonymous:false})+",true);";
  const invocation="public.ga_calendar_shared_write("+lit(scalar)+"::jsonb,"+lit(snapshot.revision)+","+lit({op:'migrate_garbage'})+"::jsonb,"+lit(req)+"::uuid)";
  // Hold the original writer transaction until PostgreSQL confirms the
  // counterpart reader is blocked. No mock is used for the conversion.
  const holding=claim+"select "+invocation+";reset role";
  const waiting="begin;"+claim+"do $$declare r jsonb;begin r:=public.ga_calendar_collection_read('cal','garbage');if r->>'status'='items' and jsonb_array_length(r->'records')=3 and r->'records'->0->'record'->>'deleted_at' is not null then raise exception 'observed complete converted collection';end if;end$$;commit;";
  await withBlockedWriter(85,holding,waiting,/observed complete converted collection/);
  const converted=confirmed(await remote('cal','garbage',b),b,'cal','garbage','items');
  const replay=data(await write(scalar,snapshot.revision,{op:'migrate_garbage'},req,b),'Conversion exact retry');
  assert.equal(replay.replayed,true);assert.deepEqual(converted.records,[replay.current,...replay.applied_items]);
  assert.deepEqual(converted.records[0].record.value,original);
  confirmed(await remote('sukkiri','garbage',b),b,'sukkiri','garbage','absent');
  // A live legacy scalar alongside only item tombstones still needs review.
  await sql("update akatsuki_state set deleted_at=now(),updated_by='sukkiri' where user_id="+lit(b.id)+" and doc='calapp_sukkiri' and path='garbage' and item_key<>'';update akatsuki_state set deleted_at=null,updated_by='sukkiri' where user_id="+lit(b.id)+" and doc='calapp_sukkiri' and path='garbage' and item_key=''");
  const mixed=confirmed(await remote('cal','garbage',b),b,'cal','garbage','mixed');
  assert.ok(mixed.records.slice(1).every(x=>x.record.deleted_at));
  await writerGate(b,'sukkiri','garbage',false);
 });
 await check('N5R-B collection access rechecks committed review revocation, verification and pause; reads preserve complete evidence',async()=>{
  const claim="set local role authenticated;select set_config('request.jwt.claim.sub',"+lit(a.id)+",true);select set_config('request.jwt.claims',"+lit({sub:a.id,role:'authenticated',is_anonymous:false})+",true);";
  const call="begin;"+claim+"select public.ga_calendar_collection_read('cal','cycles');commit;";
  const where=" where auth_user_id="+lit(a.id)+" and consumer_app='cal' and path='cycles'";
  await withBlockedWriter(86,"update ga_private.calendar_collection_access set enabled=false"+where,call,/calendar collection review required/);
  assert.equal(await sql('select enabled from ga_private.calendar_collection_access'+where),'f');
  await sql("update ga_private.calendar_collection_access set enabled=true"+where);
  await withBlockedWriter(87,"update auth.users set email_confirmed_at=null where id="+lit(a.id),call,/calendar collection access denied/);
  await sql("update auth.users set email_confirmed_at=now() where id="+lit(a.id));
  await withBlockedWriter(88,"update ga_private.roadmap_control set paused=true",call,/calendar collection access denied/);
  await sql("update ga_private.roadmap_control set paused=false");
  const before=await evidence();assert.deepEqual(confirmed(await remote('cal','cycles'),a,'cal','cycles','deleted'),afterHome);
  assertSharedEvidenceUnchanged(before,await evidence(),'N5R-B unchanged tombstone collection read');
  await sql('update ga_private.calendar_collection_access set enabled=false');
 });
}
