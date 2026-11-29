import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {assertSharedEvidenceUnchanged} from './acceptance-evidence.mjs';

// Called only through the existing guarded disposable real Supabase runner.
export async function calendarSharedWritersAcceptance({a,b,sql,check,data,denied,withBlockedWriter,pause}){
 const t=(app,path,key='')=>({doc:'calapp_sukkiri',app,path,key});
 const away=t('cal','away'),digital=t('cal','cycles','sk_n5-digital'),home=t('sukkiri','cycles','sk_n5-home'),
 scalar=t('sukkiri','garbage'),garbage=t('sukkiri','garbage','n5-g1');
 const d={id:'n5-digital',kind:'digital',name:'Keep 日本語',every:14,anchor:'2026-11-29',color:'#123456'};
 const h={id:'sk_n5-home',kind:'home',name:'Clean',every:7,anchor:'2026-11-30',wk:true,color:null};
 const rule={id:'n5-g1',label:'燃えるごみ',short:'燃',icon:'flame',days:[1,4],weeks:[2,4],color:'#c0392b'};
 const put=value=>({op:'put',value}),remove={op:'remove'},migrate={op:'migrate_garbage'};
 const lit=x=>"'"+String(typeof x==='object'?JSON.stringify(x):x).replaceAll("'","''")+"'";
 const read=(target,owner=a)=>owner.client.rpc('ga_calendar_shared_read',{p_target:target});
 const list=(app,path,owner=a)=>owner.client.rpc('ga_calendar_shared_list',{p_app:app,p_path:path});
 const write=(target,rev,change,id=randomUUID(),owner=a)=>owner.client.rpc('ga_calendar_shared_write',{p_target:target,p_expected_revision:rev,p_change:change,p_request_id:id});
 const evidence=(clock=true)=>sql("select jsonb_build_object('state',(select coalesce(jsonb_agg(to_jsonb(s) order by user_id,doc,path,item_key),'[]') from akatsuki_state s),'legacy',(select coalesce(jsonb_agg(to_jsonb(s) order by user_id),'[]') from calendar_app_sukkiri s),'receipts',(select coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),'[]') from ga_private.calendar_shared_receipts r),'roadmap_receipts',(select coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),'[]') from ga_private.roadmap_shared_receipts r)"+(clock?",'clock',(select jsonb_build_object('last_value',last_value,'is_called',is_called) from akatsuki_seq)":"")+")");
 const legacy=(target,value,owner=a)=>sql("insert into akatsuki_state(user_id,doc,path,item_key,owner_app,updated_by,value) values("+lit(owner.id)+","+lit(target.doc)+","+lit(target.path)+","+lit(target.key)+","+lit(target.app)+","+lit(target.app)+","+lit(value)+"::jsonb)");
 let first,newer,house,request=randomUUID(),migrationRequest=randomUUID(),scalarBefore,migrated;
 await check('N5A real Auth defaults deny, exact concurrent retries and independent account/path gates',async()=>{
  // The previous C2 legacy tests deliberately keep their A/B Calendar rows. Use the two other verified synthetic identities, not a destructive reset.
  assert.equal(await sql("select count(*) from akatsuki_state where doc='calapp_sukkiri' and user_id in ("+lit(a.id)+","+lit(b.id)+")"),'0');
  const preserved=await sql("select jsonb_build_object('state',(select jsonb_agg(to_jsonb(s) order by user_id,doc,path,item_key) from akatsuki_state s),'legacy',(select jsonb_agg(to_jsonb(s) order by user_id) from calendar_app_sukkiri s),'clock',(select jsonb_build_object('last_value',last_value,'is_called',is_called) from akatsuki_seq))");
  await sql(await readFile(new URL('../operations/general-apps/27_calendar_shared_writers.sql',import.meta.url),'utf8'));
  assertSharedEvidenceUnchanged(preserved,await sql("select jsonb_build_object('state',(select jsonb_agg(to_jsonb(s) order by user_id,doc,path,item_key) from akatsuki_state s),'legacy',(select jsonb_agg(to_jsonb(s) order by user_id) from calendar_app_sukkiri s),'clock',(select jsonb_build_object('last_value',last_value,'is_called',is_called) from akatsuki_seq))"),'N5A installation');
  let ready=false;for(let i=0;i<30;i++){if((await read(away)).error?.code==='42501'){ready=true;break}await pause(100)}assert.ok(ready);
  denied(await list('cal','away'),'Default list denied');
  await sql("insert into ga_private.calendar_shared_access values("+lit(a.id)+",'cal','away',true,'Synthetic N5A'),("+lit(a.id)+",'cal','cycles',true,'Synthetic N5A'),("+lit(a.id)+",'sukkiri','cycles',true,'Synthetic N5A'),("+lit(a.id)+",'sukkiri','garbage',true,'Synthetic N5A')");
  const replies=await Promise.all([write(digital,null,put(d),request),write(digital,null,put(d),request)]);
  const saved=replies.map(r=>data(r,'Concurrent calendar write'));
  assert.deepEqual(saved.map(r=>r.replayed).sort(),[false,true]);first=saved[0];
  assert.equal(await sql("select count(*) from ga_private.calendar_shared_receipts where auth_user_id="+lit(a.id)),'1');
  denied(await read(digital,b),'Foreign calendar read');
  await sql("insert into ga_private.calendar_shared_access values("+lit(b.id)+",'cal','cycles',true,'Synthetic N5A B')");
  assert.equal(data(await read(digital,b),'Separate owner').record,null);
  assert.equal(data(await list('cal','cycles',b),'Separate owner inventory').records.length,0);
  const bs=data(await write(digital,null,put({...d,name:'B only'}),request,b),'B independent request');
  assert.equal(bs.current.record.user_id,b.id);assert.equal(bs.replayed,false);
  denied(await write(t('cal','show'),null,put(true)),'Unapproved path');
  const privateRead=await a.client.from('calendar_shared_receipts').select('*');assert.ok(privateRead.error);assert.equal(privateRead.data,null);
  assert.equal(await sql("select has_table_privilege('authenticated','ga_private.calendar_shared_receipts','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')"),'f');
 });
 await check('N5A real Auth competing revisions, kind and target validation, legacy edits and explicit tombstones',async()=>{
  const replies=await Promise.all([write(digital,first.current.revision,put({...d,name:'Left'})),write(digital,first.current.revision,put({...d,name:'Right'}))]);
  const outcomes=replies.map(r=>data(r,'Competing cycle'));
  assert.deepEqual(outcomes.map(r=>r.status).sort(),['conflict','saved']);
  newer=data(await read(digital),'Winning cycle');
  // A read returns the snapshot directly; a write returns an envelope containing current.
  assert.equal(newer.protocol,'calendar.shared.v1');assert.equal(newer.owner,a.id);assert.deepEqual(newer.target,digital);
  assert.match(newer.revision,/^[0-9a-f]{32}$/);assert.equal(Object.hasOwn(newer,'current'),false);
  assert.deepEqual(outcomes.find(r=>r.status==='saved').current,newer);
  assert.deepEqual(outcomes.find(r=>r.status==='conflict').current,newer);
  house=data(await write(home,null,put(h)),'Home cycle');assert.equal(house.current.record.owner_app,'sukkiri');
  const before=await evidence();
  denied(await write({...home,app:'cal'},house.current.revision,remove),'Other writer collision');
  denied(await write(home,house.current.revision,put({...h,kind:'digital'})),'Wrong home kind','22023');
  denied(await write(t('sukkiri','cycles','sk_absent'),null,remove),'Absent removal','22023');
  denied(await write(home,house.current.revision,put({...h,name:'日'.repeat(11000)})),'Oversize cycle','22023');
  const replay=data(await write(digital,null,put(d),request),'Exact lost reply');assert.equal(replay.replayed,true);assert.deepEqual(replay.current,newer);
  assertSharedEvidenceUnchanged(before,await evidence(),'N5A invalid input and replay');
  await sql("update akatsuki_state set value=value||'{\"name\":\"Legacy edit\"}',updated_by='cal' where user_id="+lit(a.id)+" and doc='calapp_sukkiri' and path='cycles' and item_key="+lit(digital.key));
  const current=data(await read(digital),'Legacy edit version');
  assert.match(current.revision,/^[0-9a-f]{32}$/);assert.notEqual(current.revision,newer.revision);
  assert.equal(current.record.value.name,'Legacy edit');
  const legacyEvidence=await evidence(),staleId=randomUUID();
  const stale=data(await write(digital,newer.revision,remove,staleId),'Stale removal');
  assert.equal(stale.status,'conflict');assert.equal(stale.replayed,false);assert.equal(stale.request_id,staleId);
  assert.equal(stale.expected_revision,newer.revision);assert.deepEqual(stale.current,current);
  assertSharedEvidenceUnchanged(legacyEvidence,await evidence(),'N5A stale removal after legacy edit');
  const removed=data(await write(digital,current.revision,remove),'Explicit deletion');assert.ok(removed.current.record.deleted_at);assert.deepEqual(removed.current.record.value,current.record.value);
  assert.equal(data(await write(digital,null,put(d)),'Stale creation').status,'conflict');
  assert.ok(data(await list('cal','cycles'),'Reviewed inventory').records.find(r=>r.target.key===digital.key).record.deleted_at);
 });
 await check('N5A real Auth legacy scalar conversion is atomic, mixed data is held, original receipt replays after item edit',async()=>{
  await legacy(scalar,[rule,{...rule,id:'n5-g2',days:[]}]);scalarBefore=data(await read(scalar),'Legacy scalar');
  let before=await evidence();denied(await write(garbage,null,put(rule)),'Live scalar hold','22023');assertSharedEvidenceUnchanged(before,await evidence(),'Live scalar hold');
  await sql("create function fixture_n5_receipt_fail() returns trigger language plpgsql as $$begin return null;end$$;create trigger fixture_n5_receipt_fail before insert on ga_private.calendar_shared_receipts for each row execute function fixture_n5_receipt_fail()");
  before=await evidence(false);denied(await write(scalar,scalarBefore.revision,migrate,migrationRequest),'Migration receipt failure','40001');assertSharedEvidenceUnchanged(before,await evidence(false),'Atomic migration rollback');
  await sql('drop trigger fixture_n5_receipt_fail on ga_private.calendar_shared_receipts;drop function fixture_n5_receipt_fail()');
  migrated=data(await write(scalar,scalarBefore.revision,migrate,migrationRequest),'Migrated scalar');
  assert.ok(migrated.current.record.deleted_at);assert.deepEqual(migrated.current.record.value,scalarBefore.record.value);assert.equal(migrated.applied_items.length,2);
  const old=data(await read(garbage),'Converted item'),next=data(await write(garbage,old.revision,put({...rule,days:[2]})),'New garbage rule');
  const again=data(await write(scalar,scalarBefore.revision,migrate,migrationRequest),'Migration replay');
  assert.equal(again.replayed,true);assert.deepEqual(again.applied_items,migrated.applied_items);assert.deepEqual(data(await read(garbage),'Retained latest rule'),next.current);
  await sql("update akatsuki_state set deleted_at=null,updated_by='sukkiri' where user_id="+lit(a.id)+" and doc='calapp_sukkiri' and path='garbage' and item_key=''");
  const mixed=data(await read(scalar),'Mixed scalar'),mixedBefore=await evidence();
  denied(await write(scalar,mixed.revision,migrate),'Mixed legacy representation','22023');assertSharedEvidenceUnchanged(mixedBefore,await evidence(),'Mixed legacy preservation');
 });
 await check('N5A real Auth waits for committed legacy writes, capability revocation, identity revocation and shared pause',async()=>{
  const a0=data(await write(away,null,put(['2026-11-29'])),'Away review');
  const claim="set local role authenticated;select set_config('request.jwt.claim.sub',"+lit(a.id)+",true);select set_config('request.jwt.claims',"+lit({sub:a.id,role:'authenticated',is_anonymous:false})+",true);";
  const call=(target,rev,change,id)=>"public.ga_calendar_shared_write("+lit(target)+"::jsonb,"+(rev===null?'null':lit(rev))+","+lit(change)+"::jsonb,"+lit(id)+"::uuid)";
  const wait="begin;"+claim+"do $$begin if "+call(away,a0.current.revision,put([]),randomUUID())+"->>'status'='conflict' then raise exception 'observed calendar conflict';end if;end$$;commit;";
  await withBlockedWriter(81,"update akatsuki_state set value='[\"2026-12-01\"]',updated_by='cal' where user_id="+lit(a.id)+" and doc='calapp_sukkiri' and path='away'",wait,/observed calendar conflict/);
  const replay='begin;'+claim+'select '+call(digital,null,put(d),request)+';commit;';
  await withBlockedWriter(82,"update ga_private.calendar_shared_access set enabled=false where auth_user_id="+lit(a.id)+" and owner_app='cal' and path='cycles'",replay,/calendar shared review required/);
  await sql("update ga_private.calendar_shared_access set enabled=true where auth_user_id="+lit(a.id)+" and owner_app='cal' and path='cycles'");
  await withBlockedWriter(83,'update auth.users set email_confirmed_at=null where id='+lit(a.id),replay,/calendar shared access denied/);
  await sql('update auth.users set email_confirmed_at=now() where id='+lit(a.id));
  await withBlockedWriter(84,'update ga_private.roadmap_control set paused=true',replay,/calendar shared access denied/);
  await sql('update ga_private.roadmap_control set paused=false');
  assert.equal(data(await write(digital,null,put(d),request),'Allowed exact retry').replayed,true);
  assert.deepEqual(data(await read(away),'Retained legacy away').record.value,['2026-12-01']);
  await sql("update ga_private.calendar_shared_access set enabled=false");
 });
}
