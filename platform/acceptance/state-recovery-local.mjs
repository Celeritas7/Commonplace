import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {assertSharedEvidenceUnchanged} from './acceptance-evidence.mjs';

// Synthetic compatibility checks in the SAME disposable stack as N1–N7.
// No hosted archive, credentials, snapshot job or application data is used.
export async function stateRecoveryAcceptance({actors,sql,check,denied,client,withBlockedWriter}){
 const [a,b]=actors;
 const doc='n8_uncoordinated_fixture',path='records',day='2026-11-30';
 const lit=x=>"'"+String(typeof x==='object'?JSON.stringify(x):x).replaceAll("'","''")+"'";
 const target={owner:a.id,day,doc,path};
 const args=t=>[lit(t.owner)+'::uuid',lit(t.day)+'::date',lit(t.doc),lit(t.path)].join(',');
 const preview=(t=target)=>sql("select ga_private.state_recovery_preview("+args(t)+")").then(JSON.parse);
 const apply=(s,req,t=target)=>"select ga_private.state_recovery_apply("+args(t)+","+lit(s.revision)+","+lit(req)+"::uuid)";
 const write=(s,req,t=target)=>sql(apply(s,req,t)).then(JSON.parse);
 const approval=on=>sql("insert into ga_private.state_recovery_access(auth_user_id,doc,path,enabled,review_ref) values("+[lit(a.id),lit(doc),lit(path),on,lit('Disposable independently reviewed path')].join(',')+") on conflict(auth_user_id,doc,path) do update set enabled=excluded.enabled");
 const pause=on=>sql("update ga_private.roadmap_control set paused="+on+" where id");
 const row=(actor,key,value,deleted=false)=>sql("insert into akatsuki_state(user_id,doc,path,item_key,owner_app,value,updated_by,deleted_at) values("+[lit(actor.id),lit(doc),lit(path),lit(key),lit('fixture'),lit(value)+'::jsonb',lit('fixture'),deleted?"now()":"null"].join(',')+")");
 const legacyLedgers=[
  'roadmap_shared_receipts','roadmap_publication_receipts','calendar_shared_receipts','calendar_shared_rejections','wf_purchase_plan_outcomes','place_visit_outcomes'
 ];
 const evidence=(clock=true,recovery=true)=>sql("select jsonb_build_object('state',(select coalesce(jsonb_agg(to_jsonb(s) order by user_id,doc,path,item_key),'[]') from akatsuki_state s),'backups',(select coalesce(jsonb_agg(to_jsonb(b) order by user_id,day,tbl),'[]') from akatsuki_backup b),"+
  legacyLedgers.map(name=>lit(name)+",(select coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),'[]') from ga_private."+name+" r)").join(',')+
  (clock?",'clock',(select jsonb_build_object('last_value',last_value,'is_called',is_called) from akatsuki_seq)":"")+
  (recovery?",'recovery_receipts',(select coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),'[]') from ga_private.state_recovery_receipts r)":"")+")");
 let sample;
 await check('N8 real R025 incompatibility reproduced; guarded installation preserves backups, state, clocks, existing ledgers and legacy ACL',async()=>{
  await sql(await readFile(new URL('../tests/state-recovery-fixture.sql',import.meta.url),'utf8'));
  await row(a,'kept',{note:'keep'});
  await row(a,'lost',{name:'静かな café',nested:[1,2]});
  await row(a,'lost-tombstone',{history:true},true);
  await row(b,'lost',{foreign:true});
  for(const actor of actors)await sql("insert into akatsuki_backup(user_id,day,tbl,n,rows) select "+lit(actor.id)+","+lit(day)+"::date,'akatsuki_state',count(*)::int,coalesce(jsonb_agg(to_jsonb(s) order by doc,path,item_key),'[]') from akatsuki_state s where user_id="+lit(actor.id));
  await sql("delete from akatsuki_state where user_id="+lit(a.id)+" and doc="+lit(doc)+" and path="+lit(path)+" and item_key in ('lost','lost-tombstone')");
  await row(a,'newer',{newer:true});
  const beforeLegacy=await evidence(false,false);
  await assert.rejects(()=>sql("select akatsuki_restore_state("+args(target)+")"),/document writer must match owner/);
  assertSharedEvidenceUnchanged(beforeLegacy,await evidence(false,false),'legacy R025 failure rolls back data');
  const before=await evidence(true,false);
  const namespaceAuthority=()=>sql("select jsonb_build_object('schema',(select nspacl::text from pg_namespace where nspname='ga_private'),'roles',(select jsonb_agg(jsonb_build_array(r,has_schema_privilege(r,'ga_private','USAGE'),has_schema_privilege(r,'ga_private','CREATE'),has_schema_privilege(r,'ga_private','USAGE WITH GRANT OPTION')) order by r) from unnest(array['anon','authenticated','service_role']) roles(r)),'helpers',jsonb_build_array(has_function_privilege('authenticated','ga_private.owns_legacy(text,text)','execute'),has_function_privilege('authenticated','ga_private.linked_legacy_role()','execute')))");
  const authority=await namespaceAuthority();
  assert.deepEqual(JSON.parse(authority).roles,[['anon',false,false,false],['authenticated',true,false,false],['service_role',false,false,false]]);
  assert.deepEqual(JSON.parse(authority).helpers,[true,true]);
  const acl=await sql("select proacl::text from pg_proc where oid='public.akatsuki_restore_state(uuid,date,text,text)'::regprocedure");
  await sql(await readFile(new URL('../operations/general-apps/34_state_recovery.sql',import.meta.url),'utf8'));
  assertSharedEvidenceUnchanged(before,await evidence(true,false),'N8 installation');
  assert.equal(await namespaceAuthority(),authority,'N8 installation changed established identity helper privileges');
  assert.equal(await sql("select proacl::text from pg_proc where oid='public.akatsuki_restore_state(uuid,date,text,text)'::regprocedure"),acl);
  assert.equal(await sql('select count(*) from ga_private.state_recovery_access'),'0');
  assert.equal(await sql('select count(*) from ga_private.state_recovery_receipts'),'0');
 });
 await check('N8 real operator-only exact owner and path approval, explicit pause, protected documents and old RPC denial',async()=>{
  const before=await evidence(),r=await preview();assert.equal(r.availability,'review_required');
  await assert.rejects(()=>write(r,randomUUID()),/not explicitly approved and paused/);
  for(const role of ['anon','authenticated','service_role']){
   await assert.rejects(()=>sql("set role "+role+";select ga_private.state_recovery_preview("+args(target)+")"),/permission denied/);
   await assert.rejects(()=>sql("set role "+role+";"+apply(r,randomUUID())),/permission denied/);
   for(const table of ['roadmap_control','state_recovery_access','state_recovery_receipts'])
    await assert.rejects(()=>sql("set role "+role+";select * from ga_private."+table),/permission denied/);
  }
  await assert.rejects(()=>sql("set role service_role;select akatsuki_restore_state("+args(target)+")"),/R025 blind restore unavailable/);
  await assert.rejects(()=>sql("select akatsuki_restore_state("+args(target).split(',').slice(0,3).join(',')+")"),/R025 blind restore unavailable/);
  for(const name of ['task_tags','roadmap_now','calapp_sukkiri','purchase_plan']){
   const t={...target,doc:name},s=await preview(t);
   assert.equal(s.availability,'coordinated');
   await assert.rejects(()=>write(s,randomUUID(),t),/not explicitly approved and paused/);
   await assert.rejects(()=>sql("insert into ga_private.state_recovery_access values("+[lit(a.id),lit(name),lit(path),'true',lit('invalid protected scope')].join(',')+")"),/check constraint/);
  }
  assertSharedEvidenceUnchanged(before,await evidence(),'N8 refusal and preview');
  await approval(true);
  const active=await preview();assert.equal(active.availability,'pause_required');await assert.rejects(()=>write(active,randomUUID()),/not explicitly approved and paused/);
  assertSharedEvidenceUnchanged(before,await evidence(),'N8 approval alone never mutates state');
  await pause(true);
  assert.equal((await preview()).availability,'ready');
  assert.equal((await preview({...target,owner:b.id})).availability,'review_required');
  assert.equal(await sql("select has_function_privilege('authenticated','ga_private.state_recovery_apply(uuid,date,text,text,text,uuid)','execute')"),'f');
  assert.equal(await sql("select has_function_privilege('service_role','ga_private.state_recovery_apply(uuid,date,text,text,text,uuid)','execute')"),'f');
 });
 try{
  await check('N8 real stale archive waits for committed legacy writer; no blind restore, receipt or sequence change',async()=>{
   const s=await preview(),req=randomUUID(),before=JSON.parse(await evidence());
   const holding="update akatsuki_backup set at=at+interval '1 second' where user_id="+lit(a.id)+" and day="+lit(day);
   const waiting="begin;do $$declare r jsonb;begin r:=ga_private.state_recovery_apply("+args(target)+","+lit(s.revision)+","+lit(req)+"::uuid);if r->>'status'='conflict' then raise exception 'observed exact recovery conflict';end if;end$$;commit;";
   await withBlockedWriter(98,holding,waiting,/observed exact recovery conflict/);
   const after=JSON.parse(await evidence());
   for(const key of Object.keys(before).filter(x=>x!=='backups'))assert.deepEqual(after[key],before[key],'archive race changed '+key);
   const current=await preview();assert.notEqual(current.revision,s.revision);
   const prior=await evidence();const result=await write(s,req);assert.equal(result.status,'conflict');
   assertSharedEvidenceUnchanged(prior,await evidence(),'N8 stale exact replay');
  });
  await check('N8 real receipt failure rolls all inserted rows back; exact missing-only recovery preserves all existing records and ledgers',async()=>{
   const reviewed=await preview(),req=randomUUID(),before=await evidence(false);
   assert.deepEqual(reviewed.missing_keys,['lost','lost-tombstone']);
   await sql("create function public.n8_fixture_suppress() returns trigger language plpgsql as $$begin return null;end$$;create trigger n8_fixture_suppress before insert on ga_private.state_recovery_receipts for each row execute function public.n8_fixture_suppress()");
   try{
    await assert.rejects(()=>write(reviewed,req),/recovery receipt or rows not retained exactly/);
    assertSharedEvidenceUnchanged(before,await evidence(false),'N8 failed receipt rolls back all rows');
   }finally{await sql("drop trigger n8_fixture_suppress on ga_private.state_recovery_receipts;drop function public.n8_fixture_suppress()");}
   const saved=await write(reviewed,req);assert.equal(saved.status,'saved');assert.equal(saved.replayed,false);assert.equal(saved.applied_revision,saved.current.revision);
   assert.equal(saved.source_revision,reviewed.source_revision);
   assert.deepEqual(saved.inserted.map(x=>x.item_key),['lost','lost-tombstone']);
   const old=JSON.parse(before),after=JSON.parse(await evidence(false));
   for(const key of Object.keys(old).filter(x=>!['state','recovery_receipts'].includes(x)))assert.deepEqual(after[key],old[key]);
   for(const r of old.state)assert.deepEqual(after.state.find(x=>x.user_id===r.user_id&&x.doc===r.doc&&x.path===r.path&&x.item_key===r.item_key),r);
   assert.equal(after.state.length,old.state.length+2);
   for(const row of saved.inserted){
    const old=reviewed.source_rows.find(x=>x.item_key===row.item_key),now=saved.current.current_rows.find(x=>x.item_key===row.item_key);
    assert.equal(now.user_id,a.id);assert.deepEqual(now.value,old.value);assert.equal(now.deleted_at,old.deleted_at);assert.equal(now.owner_app,old.owner_app);assert.equal(now.updated_by,old.owner_app);assert.equal(now.seq,row.seq);assert(now.seq>old.seq);
   }
   assert.equal(after.recovery_receipts.length,1);sample={reviewed,req,saved,target};
  });
  await check('N8 real saved receipt replay never restores a subsequent tombstone or missing row; approval and pause rechecked',async()=>{
   const {reviewed,req,saved}=sample;
   await sql("update akatsuki_state set deleted_at=now(),updated_by='fixture' where user_id="+lit(a.id)+" and doc="+lit(doc)+" and path="+lit(path)+" and item_key='lost'");
   await sql("delete from akatsuki_state where user_id="+lit(a.id)+" and doc="+lit(doc)+" and path="+lit(path)+" and item_key='lost-tombstone'");
   const before=await evidence(),r=await write(reviewed,req);
   assert.equal(r.replayed,true);assert.equal(r.applied_revision,saved.applied_revision);assert.deepEqual(r.inserted,saved.inserted);assert.equal(r.current.availability,'reconcile');
   await assert.rejects(()=>write({...reviewed,revision:'f'.repeat(32)},req),/request UUID reused/);
   await approval(false);await assert.rejects(()=>write(reviewed,req),/not explicitly approved and paused/);
   await approval(true);await pause(false);await assert.rejects(()=>write(reviewed,req),/not explicitly approved and paused/);
   assertSharedEvidenceUnchanged(before,await evidence(),'N8 replay and revocation retain evidence');
  });
 }finally{
  // The disposable approval is left enabled solely to prove the existing
  // incident containment step closes it, without deleting recovery history.
  await pause(false);
 }
 return {target:sample.target,revision:sample.reviewed.revision,req:sample.req};
}
