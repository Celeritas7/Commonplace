// Fresh local PostgreSQL 17 only. No production SQL or hosted calls.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {legacyFixture} from '../tests/shared-access-fixture.mjs';
import {pinnedCandidate,pinnedAudio,checkedBlob,disposableSuccessor,successors} from './rm-a4d2c3b1-stream-compatibility.mjs';
const read=p=>readFile(new URL(p,import.meta.url),'utf8');
const lit=x=>"'"+String(x).replaceAll("'","''")+"'";
const ident=x=>'"'+String(x).replaceAll('"','""')+'"';
const json=x=>lit(JSON.stringify(x))+'::jsonb';
const extraPins={
 '08_roadmap_daily_actions.sql':'4372a14e9614a604c1bb96191bba89416bcb16e5',
 '10_roadmap_comparison_edits.sql':'2c44c7fe26b4ceb9e81368eed1217fe7859cb532',
 '11_roadmap_comparison_imports.sql':'09dc2311a3f00e087fa43b922f9303493543a821',
 '12_roadmap_daily_reset.sql':'648eb5a5cefc0ec2b8a3ca1cb5c36d48e8ae3faa',
 '13_roadmap_task_edits.sql':'5e82fe9ca8b5c194c1ffadd7f498e6ac907bf6d9',
 '14_roadmap_log_entries.sql':'5691d1a365cfdfef798d4bb3991dac654357d5df',
 '16_roadmap_structure.sql':'e86aec021c78deb89b2169ac91a6ed4f710605a1',
 '23_roadmap_shared_writers.sql':'54a5f7f71dca6f3537f04c09cbbd00401f11619e',
 '26_roadmap_suggestion_publication.sql':'d1e0a9bcb2529ae4b713a512e4da412239205473'
};
const chain=['01_access_foundation.sql','03_roadmap_session_owner.sql','08_roadmap_daily_actions.sql',
 '09_roadmap_record_ownership.sql','10_roadmap_comparison_edits.sql','11_roadmap_comparison_imports.sql',
 '12_roadmap_daily_reset.sql','13_roadmap_task_edits.sql','14_roadmap_log_entries.sql',
 '15_roadmap_task_creation.sql','16_roadmap_structure.sql','17_roadmap_suggestion_delivery.sql',
 '18_roadmap_mirror_delivery.sql','19_roadmap_completion_replies.sql','20_roadmap_study_reports.sql',
 '23_roadmap_shared_writers.sql','26_roadmap_suggestion_publication.sql'];
const load=async name=>Object.hasOwn(extraPins,name)?checkedBlob(await read('../operations/general-apps/'+name),extraPins[name],name):pinnedCandidate(name);
const history=['roadmap_daily_receipts','roadmap_comparison_receipts','roadmap_import_receipts','roadmap_reset_receipts','roadmap_task_edit_receipts','roadmap_log_receipts','roadmap_creation_receipts','roadmap_creation_ids','roadmap_structure_receipts','roadmap_shared_receipts'];
export async function rmA4d2c3b2Acceptance({actors,sql,check,client,data,pause}){
 const [a,b]=actors;
 const ids={held:randomUUID(),history:randomUUID(),tagHistory:randomUUID(),ordinary:randomUUID(),other:randomUUID()};
 const mirror=await pinnedCandidate('21b_roadmap_mirror_audio_compatibility.sql'),audio=await pinnedAudio();
 const guarded=s=>sql("set rm_a4d2c.fixture='synthetic-only';\n"+s);
 const deny=(r,code)=>{assert.equal(r.error?.code,code,JSON.stringify(r.error));assert.equal(r.data,null)};
 const native=id=>({board_id:'rm',item_key:'lang:root',sub_id:id});
 const tag=id=>({kind:'document',doc:'task_tags',path:'rm',key:'rm/lang:root/'+id});
 const stamp=async id=>JSON.parse(await sql("select jsonb_build_object('id',id,'expected_updated_at',updated_at) from public.roadmap_tasks where id="+lit(id)+";"));
 const row=id=>sql("select to_jsonb(t) from public.roadmap_tasks t where id="+lit(id)+";");
 const digest=id=>sql("select ga_private.rm_hold_digest(t) from public.roadmap_tasks t where id="+lit(id)+";");
 const edit=(actor,targets,request=randomUUID())=>actor.client.rpc('ga_roadmap_edit_tasks',{p_tasks:targets,p_request_id:request});
 const tagWrite=(actor,target,request=randomUUID())=>actor.client.rpc('ga_roadmap_shared_write',{p_target:target,p_expected_revision:null,p_change:{op:'put',value:{ctx:['@home']}},p_request_id:request});
 const audioEvidence=()=>sql("select jsonb_build_object('binding',pg_get_triggerdef(t.oid),'enabled',t.tgenabled,'routine',pg_get_functiondef(p.oid),'acl',p.proacl,'oid',p.oid) from pg_trigger t join pg_proc p on p.oid=t.tgfoid where t.tgrelid='public.akatsuki_requests'::regclass and t.tgname='akatsuki_audio_enqueue';");
 const tables=['public.roadmap_tasks','public.roadmap_study_sessions','public.roadmap_daily_logs','public.roadmap_comparisons','public.roadmap_comparison_items','public.roadmap_suggestions','public.roadmap_suggestion_answers','public.roadmap_task_resources','public.akatsuki_requests','public.akatsuki_links','public.akatsuki_cursors','public.akatsuki_audio','public.akatsuki_state','public.akatsuki_tasks','ga_private.roadmap_mirror_pairs','ga_private.roadmap_mirror_receipts','ga_private.roadmap_consumer_received','ga_private.roadmap_consumer_acknowledged','ga_private.roadmap_publication_receipts',...history.map(n=>'ga_private.'+n)];
 const evidence=()=>sql("select jsonb_build_object("+tables.map(t=>lit(t)+",(select coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text),'[]') from "+t+" x)").join(',')+");");
 const preserve=async id=>sql("select ga_private.rm_hold_preserve("+[a.id,id,randomUUID(),await digest(id),'synthetic review'].map(lit).join(',')+");");
 let binding,historicalArgs,historicalRequest;
 await check('C3B2 full native/consumer/publication chain installs in reviewed order without disabling 21B fences',async()=>{
  assert.equal(await sql("select current_setting('server_version_num')::int/10000;"),'17');
  await sql(legacyFixture);
  for(const f of ['roadmap-session-fixture.sql','roadmap-records-fixture.sql','roadmap-hub-fixture.sql','roadmap-hub-protocol-fixture.sql'])await sql(await read('../tests/'+f));
  await sql(checkedBlob(await read('../tests/roadmap-shared-writer-fixture.sql'),'60df2a930fbc33534db1d0e7eebdb64360298da7','shared writer fixture'));
  await sql(audio);binding=await audioEvidence();
  for(const f of chain)await sql(await load(f));
  for(const [name,id] of Object.entries(ids)){
   const owner=name==='other'?b.id:a.id,tags=['held','history','tagHistory'].includes(name)?['wf']:[];
   await sql("insert into public.roadmap_tasks(id,user_id,title,tags) values("+[lit(id),lit(owner),lit('Fixture '+name),'array['+tags.map(lit).join(',')+']::text[]'].join(',')+");");
  }
  await sql(mirror);
  for(const f of successors)await guarded(disposableSuccessor(f,await pinnedCandidate(f),mirror,audio));
  assert.equal(await audioEvidence(),binding);
  assert.equal(await sql("select count(*) from pg_constraint where confrelid='public.roadmap_tasks'::regclass and contype='f';"),'9');
  await sql("notify pgrst,'reload schema';");
  let result;for(let i=0;i<50;i++){result=await a.client.rpc('ga_roadmap_publication_read');if(result.error?.code!=='PGRST202')break;await pause(100)}
  deny(result,'42501');
  for(const actor of [a,b]){
   await sql("insert into ga_private.roadmap_publication_access values("+lit(actor.id)+",true,'synthetic');insert into ga_private.roadmap_shared_access(auth_user_id,kind,doc,path,enabled,review_ref) values("+lit(actor.id)+",'document','roadmap_now','suggestion',true,'synthetic'),("+lit(actor.id)+",'document','task_tags','rm',true,'synthetic');");
  }
  // Actual old checked RPC produced a history-only dependency on a tagged row.
  historicalArgs=[{...await stamp(ids.history),patch:{expanded:false}}];historicalRequest=randomUUID();
  assert.equal(data(await edit(a,historicalArgs,historicalRequest),'Legacy checked edit').replayed,false);
  assert.equal(data(await tagWrite(a,tag(ids.tagHistory)),'Legacy native tag').status,'saved');
  await sql(checkedBlob(await read('../tests/rm-a3c-reminder-fixture.sql'),'33752527e6d487361245b8c96c5a128f6e625f68','reminder fixture'));
 });
 await check('C3B2 C1/C2 and native history extension preserve rows and require exact full FK and receipt graph',async()=>{
  const before=await evidence();
  await guarded(checkedBlob(await read('./rm-a4d2c1-hold-prototype.sql'),'83064b758bd81eb1c73e1b21a8efcca279d8d3e9','C1'));
  await guarded(checkedBlob(await read('./rm-a4d2c2-indirect-prototype.sql'),'a8a55943ba8eaea6fb9df2ff1183de7a90985473','C2'));
  assert.equal(await sql("select ga_private.rm_hold_c2_unknown_fk();"),'t','08/10 receipt FKs were not previously qualified');
  const extension=await read('./rm-a4d2c3b2-history-prototype.sql');
  await assert.rejects(()=>sql(extension),/requires disposable C2 fixture/);
  await guarded(extension);
  assert.equal(await evidence(),before);
  assert.equal(await sql("select ga_private.rm_hold_c2_unknown_fk();"),'f');
  const catalog=JSON.parse(await sql("select ga_private.rm_hold_c2_catalog();"));
  assert.equal(catalog.length,19);assert.ok(catalog.every(r=>r.present&&r.row_guard&&r.truncate_guard));
  assert.equal(await sql("select count(*) from pg_trigger t join pg_proc p on p.oid=t.tgfoid where p.oid='ga_private.rm_hold_c3b2_history_guard()'::regprocedure and not t.tgisinternal and t.tgenabled='O';"),'21');
  const comparisonFKs=JSON.parse(await sql("select jsonb_agg(jsonb_build_object('name',conname,'definition',pg_get_constraintdef(oid))) from pg_constraint where contype='f' and conrelid='ga_private.roadmap_comparison_receipts'::regclass and confrelid='public.roadmap_comparisons'::regclass;"));
  assert.equal(comparisonFKs.length,1,'candidate 10 installs exactly one comparison receipt FK');
  const comparisonFK=comparisonFKs[0],receiptTable='ga_private.roadmap_comparison_receipts';
  assert.equal(comparisonFK.definition.replace('REFERENCES public.','REFERENCES '),'FOREIGN KEY (comparison_id, auth_user_id) REFERENCES roadmap_comparisons(id, user_id) ON DELETE CASCADE');
  const restoreComparisonFK='alter table '+receiptTable+' add constraint '+ident(comparisonFK.name)+' '+comparisonFK.definition+';';
  const dropComparisonFK='alter table '+receiptTable+' drop constraint '+ident(comparisonFK.name)+';';
  const rejectCatalog=async(label,change,restore)=>{
   await sql(change);
   try{
    assert.equal(await sql("select ga_private.rm_hold_c2_unknown_fk();"),'t',label);
    await assert.rejects(()=>preserve(ids.held),/RM_HOLD_REVIEW_STALE_OR_CONFLICT/,label);
   }finally{await sql(restore)}
   assert.equal(await sql("select ga_private.rm_hold_c2_unknown_fk();"),'f',label+' restored');
   assert.equal(await evidence(),before,label+' preserves rows');
  };
  await rejectCatalog('unexpected task FK',
   'alter table public.roadmap_daily_logs add constraint fixture_unreviewed_task_ref foreign key(id) references public.roadmap_tasks(id) not valid;',
   'alter table public.roadmap_daily_logs drop constraint fixture_unreviewed_task_ref;');
  await rejectCatalog('duplicate candidate 10 FK',
   'alter table '+receiptTable+' add constraint fixture_duplicate_comparison_ref '+comparisonFK.definition+';',
   'alter table '+receiptTable+' drop constraint fixture_duplicate_comparison_ref;');
  await rejectCatalog('missing candidate 10 FK',dropComparisonFK,restoreComparisonFK);
  await rejectCatalog('changed candidate 10 delete action',
   dropComparisonFK+restoreComparisonFK.replace('ON DELETE CASCADE','ON DELETE RESTRICT'),
   dropComparisonFK+restoreComparisonFK);
  await assert.rejects(()=>preserve(ids.history),/RM_HOLD_REVIEW_STALE_OR_CONFLICT/);
  await assert.rejects(()=>preserve(ids.tagHistory),/RM_HOLD_REVIEW_STALE_OR_CONFLICT/);
  await preserve(ids.held);
  assert.equal(await evidence(),before);
  assert.equal(await sql("select count(*) from ga_private.rm_recovery_hold_decisions where release_id is null;"),'1');
  for(const role of ['anon','authenticated','service_role'])
   assert.equal(await sql("select has_function_privilege("+lit(role)+",'ga_private.rm_hold_c3b2_history_guard()','EXECUTE');"),'f');
  // C1 created this RPC after the earlier publication schema refresh.
  await sql("notify pgrst,'reload schema';");
  let result;for(let i=0;i<50;i++){result=await a.client.rpc('ga_roadmap_recovery_hold_projection');if(result.error?.code!=='PGRST202')break;await pause(100)}
  const projection=data(result,'Fresh hold projection');
  assert.equal(projection.owner_id,a.id);assert.equal(projection.qualified,false);
  assert.ok(Array.isArray(projection.records));
  assert.equal(projection.records.find(r=>r.task_id===ids.held)?.state,'held');
 });
 await check('C3B2 actual native RPC denial, atomic mixed edits, foreign denial and unprotected task retries',async()=>{
  const before=await evidence();
  const heldTarget={...await stamp(ids.held),patch:{expanded:false}},ordinaryTarget={...await stamp(ids.ordinary),patch:{title:'Native edit'}};
  deny(await edit(a,[heldTarget]),'42501');
  deny(await edit(a,[ordinaryTarget,heldTarget]),'42501');
  deny(await edit(b,[heldTarget]),'42501');
  const log={task_id:ids.held,log_date:'2026-12-01',context:null,duration_minutes:10,notes:'Synthetic'};
  deny(await a.client.rpc('ga_roadmap_add_log',{p_entry_id:randomUUID(),p_entry:log,p_request_id:randomUUID()}),'42501');
  deny(await tagWrite(a,tag(ids.held)),'42501');
  await assert.rejects(()=>sql("insert into ga_private.roadmap_task_edit_receipts(auth_user_id,request_id,payload,before_tasks,after_tasks) values("+[lit(a.id),lit(randomUUID()),json([{id:ids.held.toUpperCase()}]),"'[]'","'[]'"].join(',')+");"),/RM_HOLD_TARGET_PROTECTED/);
  assert.equal(await evidence(),before);
  // Historical receipt still replays on an unresolved row: it is NOT a held
  // task and cannot qualify for a hold. Do not claim all read-only replay closed.
  assert.equal(data(await edit(a,historicalArgs,historicalRequest),'Retained original history').replayed,true);
  const req=randomUUID();
  assert.equal(data(await edit(a,[ordinaryTarget],req),'Ordinary native edit').replayed,false);
  assert.equal(data(await edit(a,[ordinaryTarget],req),'Ordinary retry').replayed,true);
  assert.equal(data(await tagWrite(a,tag(ids.ordinary)),'Ordinary tag').status,'saved');
  assert.equal(data(await tagWrite(a,{...tag(ids.ordinary),key:'wf-board/study:synthetic/source'}),'Independent source tag').status,'saved');
 });
 await check('C3B2 actual coupled publication and private replay; held native target and foreign account remain denied',async()=>{
  const read=actor=>actor.client.rpc('ga_roadmap_publication_read');
  const proposal=async(id)=>{const t=JSON.parse(await sql("select jsonb_build_object('title',title,'stamp',updated_at,'expiry',clock_timestamp()+interval '30 minutes') from public.roadmap_tasks where id="+lit(id)+";"));
   return {op:'publish',replace_reason:null,suggestion:{id:'fixture-'+randomUUID(),task:native(id),rm_task_id:id,task_updated_at:t.stamp,title:t.title,level:null,ctx:{},tone_step:1,say:'Synthetic',until:t.expiry}}};
  const write=(actor,revision,change,id=randomUUID())=>actor.client.rpc('ga_roadmap_publication_write',{p_expected_revision:revision,p_change:change,p_request_id:id});
  const before=data(await read(a),'Publication snapshot'),savedRows=await evidence();
  deny(await write(a,before.revision,await proposal(ids.held)),'40001');
  assert.equal(await evidence(),savedRows);
  const original=await proposal(ids.ordinary),request=randomUUID();
  const accepted=data(await write(a,before.revision,original,request),'Native publication');
  assert.equal(accepted.status,'saved');assert.equal(accepted.replayed,false);
  const replay=data(await write(a,before.revision,original,request),'Native publication retry');
  assert.equal(replay.replayed,true);assert.equal(replay.current.suggestion.rm_task_id,ids.ordinary);
  assert.equal(data(await read(b),'Other owner publication').suggestion,null);
  deny(await client().rpc('ga_roadmap_publication_read'),'42501');
  deny(await client().rpc('ga_roadmap_recovery_hold_projection'),'42501');
  const projection=data(await a.client.rpc('ga_roadmap_recovery_hold_projection'),'Hold projection');
  assert.equal(projection.qualified,false);
  assert.equal(projection.owner_id,a.id);assert.ok(Array.isArray(projection.records));
  assert.equal(projection.records.find(r=>r.task_id===ids.held).state,'held');
  assert.ok(!projection.records.some(r=>r.task_id===ids.other));
  assert.equal(await audioEvidence(),binding);
  await sql("update ga_private.roadmap_publication_access set enabled=false;update ga_private.roadmap_shared_access set enabled=false;");
  deny(await read(a),'42501');
 });
}
