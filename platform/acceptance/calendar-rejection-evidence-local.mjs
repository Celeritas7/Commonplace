import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {assertSharedEvidenceUnchanged} from './acceptance-evidence.mjs';

// Only the guarded disposable runner, after N5A and N5R-B synthetic records.
export async function calendarRejectionEvidenceAcceptance({a,b,sql,check,data,denied,withBlockedWriter,pause,client}){
 const t=(app,path,key='')=>({doc:'calapp_sukkiri',app,path,key});
 const digital=t('cal','cycles','sk_n5re-digital'),home=t('sukkiri','cycles','sk_n5re-home');
 const dv={id:'n5re-digital',kind:'digital',name:'Keep 日本語',every:7,anchor:'2026-11-29',color:'#123456'};
 const hv={...dv,id:'sk_n5re-home',kind:'home'},put=value=>({op:'put',value}),remove={op:'remove'};
 const lit=v=>"'"+String(typeof v==='object'?JSON.stringify(v):v).replaceAll("'","''")+"'";
 const read=(target,owner=a)=>owner.client.rpc('ga_calendar_shared_read',{p_target:target});
 const write=(target,rev,change,id=randomUUID(),owner=a)=>owner.client.rpc('ga_calendar_shared_write',{p_target:target,p_expected_revision:rev,p_change:change,p_request_id:id});
 const gate=(owner,app,path,on)=>sql("insert into ga_private.calendar_shared_access values("+lit(owner.id)+","+lit(app)+","+lit(path)+","+on+",'Synthetic N5R-E review') on conflict(auth_user_id,owner_app,path) do update set enabled=excluded.enabled");
 const evidence=(clock=true,ledger=false)=>sql("select jsonb_build_object('state',(select coalesce(jsonb_agg(to_jsonb(s) order by user_id,doc,path,item_key),'[]') from akatsuki_state s),'legacy',(select coalesce(jsonb_agg(to_jsonb(s) order by user_id),'[]') from calendar_app_sukkiri s),'receipts',(select coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),'[]') from ga_private.calendar_shared_receipts r),'roadmap_receipts',(select coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),'[]') from ga_private.roadmap_shared_receipts r),'writer_grants',(select coalesce(jsonb_agg(to_jsonb(g) order by auth_user_id,owner_app,path),'[]') from ga_private.calendar_shared_access g),'read_grants',(select coalesce(jsonb_agg(to_jsonb(g) order by auth_user_id,consumer_app,path),'[]') from ga_private.calendar_collection_access g)"+(clock?",'clock',(select jsonb_build_object('last_value',last_value,'is_called',is_called) from akatsuki_seq)":"")+(ledger?",'rejections',(select coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),'[]') from ga_private.calendar_shared_rejections r)":"")+")");
 const ledger=()=>sql("select coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),'[]') from ga_private.calendar_shared_rejections r");
 function rejection(response,owner,target,revision,change,request,reason,replayed=false){
  const r=data(response,'Exact calendar rejection');
  assert.equal(r.protocol,'calendar.shared.v1');assert.equal(r.owner,owner.id);assert.deepEqual(r.target,target);
  assert.equal(r.request_id,request);assert.equal(r.expected_revision,revision);assert.deepEqual(r.change,change);
  assert.equal(r.status,'rejected');assert.equal(r.replayed,replayed);assert.equal(r.rejection_code,reason);assert.equal(r.rejected_revision,revision);
  assert.equal(Object.hasOwn(r,'applied_revision'),false);assert.equal(Object.hasOwn(r,'applied_items'),false);
  assert.equal(r.current.owner,owner.id);assert.deepEqual(r.current.target,target);
  if(!replayed)assert.equal(r.current.revision,revision);return r;
 }
 let rejectedId=randomUUID(),bad=put({...dv,every:1.5}),beforeSaved,priorReq=randomUUID();
 await check('N5R-E real Auth installation preserves candidate 27 receipts and denies private rejection evidence access',async()=>{
  await gate(a,'cal','cycles',true);
  beforeSaved=data(await write(digital,null,put(dv),priorReq),'Candidate 27 preinstall save');
  const before=await evidence();
  await sql(await readFile(new URL('../operations/general-apps/29_calendar_rejection_evidence.sql',import.meta.url),'utf8'));
  assertSharedEvidenceUnchanged(before,await evidence(),'N5R-E installation');
  assert.equal(await ledger(),'[]');
  let ready=false;for(let i=0;i<30;i++){const r=await write(digital,null,put(dv),priorReq);if(r.data?.replayed===true){ready=true;assert.deepEqual(r.data.current,beforeSaved.current);break;}await pause(100)}assert.ok(ready);
  assert.equal(await sql("select has_table_privilege('authenticated','ga_private.calendar_shared_rejections','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN')"),'f');
  assert.equal(await sql("select has_function_privilege('authenticated','ga_private.calendar_shared_value_checked(text,text,text,jsonb,jsonb)','execute')"),'f');
  assert.equal(await sql("select has_function_privilege('anon','public.ga_calendar_shared_write(jsonb,text,jsonb,uuid)','execute')"),'f');
  assert.equal(await sql("select has_function_privilege('service_role','public.ga_calendar_shared_write(jsonb,text,jsonb,uuid)','execute')"),'f');
  const privateResult=await a.client.from('calendar_shared_rejections').select('*');assert.ok(privateResult.error);assert.equal(privateResult.data,null);
  const anon=await client().rpc('ga_calendar_shared_write',{p_target:digital,p_expected_revision:null,p_change:bad,p_request_id:randomUUID()});assert.ok(anon.error);assert.equal(anon.data,null);
  denied(await write(digital,null,bad,rejectedId,b),'Unapproved account');
  assertSharedEvidenceUnchanged(before,await evidence(),'N5R-E prior receipt replay');
  assert.equal(await ledger(),'[]');
 });
 await check('N5R-E concurrent real Auth validation refusals are exact, durable and isolated from successful receipts and clock',async()=>{
  const rev=beforeSaved.current.revision,before=await evidence();
  const replies=await Promise.all([write(digital,rev,bad,rejectedId),write(digital,rev,bad,rejectedId)]);
  const outcomes=replies.map(x=>data(x,'Concurrent rejection'));assert.deepEqual(outcomes.map(x=>x.replayed).sort(),[false,true]);
  for(const r of replies)rejection(r,a,digital,rev,bad,rejectedId,'invalid_value',r.data.replayed);
  assertSharedEvidenceUnchanged(before,await evidence(),'N5R-E invalid value');
  const rows=JSON.parse(await ledger());assert.equal(rows.length,1);assert.equal(rows[0].auth_user_id,a.id);assert.equal(rows[0].request_id,rejectedId);
  assert.deepEqual(rows[0].target,digital);assert.deepEqual(rows[0].change,bad);assert.equal(rows[0].expected_revision,rev);assert.equal(rows[0].reason,'invalid_value');
  const unchanged=await evidence(true,true);
  denied(await write(digital,rev,put({...dv,every:8}),rejectedId),'Changed rejected payload','22023');
  denied(await write(digital,null,bad,rejectedId),'Changed rejected revision','22023');
  denied(await write(digital,rev,put({...dv,name:'日'.repeat(11000)})),'Unbounded input not a terminal ledger record','22023');
  const stale=data(await write(digital,null,bad),'Stale invalid payload');assert.equal(stale.status,'conflict');assert.deepEqual(stale.current,beforeSaved.current);
  assertSharedEvidenceUnchanged(unchanged,await evidence(true,true),'N5R-E stale and invalid exact replay preservation');
  await gate(b,'cal','cycles',true);
  const independent=data(await write(digital,null,put({...dv,name:'B independent'}),rejectedId,b),'Separate owner UUID');
  assert.equal(independent.status,'saved');assert.equal(independent.current.owner,b.id);
  const corrected=data(await write(digital,rev,put({...dv,every:8})),'New reviewed request');assert.equal(corrected.status,'saved');
  const replay=rejection(await write(digital,rev,bad,rejectedId),a,digital,rev,bad,rejectedId,'invalid_value',true);
  assert.deepEqual(replay.current,corrected.current);assert.deepEqual(JSON.parse(await ledger()),rows);
 });
 await check('N5R-E real live-item removal refuses tombstones without a sequence change and preserves exact original receipt',async()=>{
  await gate(a,'sukkiri','cycles',true);
  const original=data(await write(home,null,put(hv)),'Live home cycle'),req=randomUUID();
  const removed=data(await write(home,original.current.revision,remove,req),'Reviewed live removal');
  assert.ok(removed.current.record.deleted_at);assert.deepEqual(removed.current.record.value,hv);
  const before=await evidence(),repeat=randomUUID();
  const stale=data(await write(home,original.current.revision,remove),'Stale removal');assert.equal(stale.status,'conflict');assert.deepEqual(stale.current,removed.current);
  rejection(await write(home,removed.current.revision,remove,repeat),a,home,removed.current.revision,remove,repeat,'not_live_item');
  assertSharedEvidenceUnchanged(before,await evidence(),'N5R-E tombstone refusal');
  const savedReplay=data(await write(home,original.current.revision,remove,req),'Original removal replay');
  assert.equal(savedReplay.status,'saved');assert.equal(savedReplay.replayed,true);assert.deepEqual(savedReplay.current,removed.current);
  const restored=data(await write(home,removed.current.revision,put(hv)),'Explicit restore');
  assert.equal(restored.status,'saved');
  assert.deepEqual(rejection(await write(home,removed.current.revision,remove,repeat),a,home,removed.current.revision,remove,repeat,'not_live_item',true).current,restored.current);
  assert.deepEqual(data(await write(home,original.current.revision,remove,req),'Original replay after restore').current,restored.current);
 });
 await check('N5R-E rejection-record failure and unexpected DML failures cannot create terminal evidence; revocation rechecks exact replay',async()=>{
  const target=t('cal','cycles','sk_n5re-failure'),v={...dv,id:'n5re-failure'},badV=put({...v,every:0}),req=randomUUID();
  const create=async(table,body)=>sql("create function fixture_n5re_fail() returns trigger language plpgsql as $$begin "+body+"end$$;create trigger fixture_n5re_fail before insert on "+table+" for each row execute function fixture_n5re_fail()");
  const drop=async table=>sql('drop trigger fixture_n5re_fail on '+table+';drop function fixture_n5re_fail()');
  await create('ga_private.calendar_shared_rejections',"new.reason:='invalid_operation';return new;");
  let before=await evidence(true,true);denied(await write(target,null,badV,req),'Altered rejection record','40001');
  assertSharedEvidenceUnchanged(before,await evidence(true,true),'N5R-E rejection recording rollback');await drop('ga_private.calendar_shared_rejections');
  await create('ga_private.calendar_shared_receipts',"raise exception 'synthetic DML validation failure' using errcode='22023';");
  before=await evidence(false,true);denied(await write(target,null,put(v),req),'Unexpected DML failure','22023');
  assertSharedEvidenceUnchanged(before,await evidence(false,true),'N5R-E write rollback; sequence gaps allowed');await drop('ga_private.calendar_shared_receipts');
  const original=data(await write(target,null,put(v),req),'Retry previously uncertain write');assert.equal(original.status,'saved');
  const claim="set local role authenticated;select set_config('request.jwt.claim.sub',"+lit(a.id)+",true);select set_config('request.jwt.claims',"+lit({sub:a.id,role:'authenticated',is_anonymous:false})+",true);";
  const call="begin;"+claim+"select public.ga_calendar_shared_write("+lit(digital)+"::jsonb,"+lit(beforeSaved.current.revision)+","+lit(bad)+"::jsonb,"+lit(rejectedId)+"::uuid);commit;";
  const where=" where auth_user_id="+lit(a.id)+" and owner_app='cal' and path='cycles'";
  await withBlockedWriter(89,"update ga_private.calendar_shared_access set enabled=false"+where,call,/calendar shared review required/);
  await sql("update ga_private.calendar_shared_access set enabled=true"+where);
  await withBlockedWriter(90,"update auth.users set email_confirmed_at=null where id="+lit(a.id),call,/calendar shared access denied/);
  await sql("update auth.users set email_confirmed_at=now() where id="+lit(a.id));
  await withBlockedWriter(91,"update ga_private.roadmap_control set paused=true",call,/calendar shared access denied/);
  await sql('update ga_private.roadmap_control set paused=false');
  before=await evidence(true,true);rejection(await write(digital,beforeSaved.current.revision,bad,rejectedId),a,digital,beforeSaved.current.revision,bad,rejectedId,'invalid_value',true);
  assertSharedEvidenceUnchanged(before,await evidence(true,true),'N5R-E exact rejection replay after authorized recovery');
  await sql('update ga_private.calendar_shared_access set enabled=false');
 });
}
