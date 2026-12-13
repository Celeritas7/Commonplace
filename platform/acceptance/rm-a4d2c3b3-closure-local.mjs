// Fresh local PostgreSQL 17 only. C3B3 is a rehearsal, never production approval.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {checkedBlob} from './rm-a4d2c3b1-stream-compatibility.mjs';
import {installC3b3Foundation} from './rm-a4d2c3b3-foundation.mjs';
import {reminderFixture,reminderPlacePrerequisites,installC3b3ReminderGuards,
 seedC3b3ReminderHistory,c3b3ReminderAcceptance} from './rm-a4d2c3b3-reminders.mjs';
import {installC3b3Replay} from './rm-a4d2c3b3-replay.mjs';
import {c3b3SharedAcceptance} from './rm-a4d2c3b3-shared-local.mjs';
import {c3b3CompletionAcceptance} from './rm-a4d2c3b3-completion-local.mjs';

const read=path=>readFile(new URL(path,import.meta.url),'utf8');
const lit=value=>"'"+String(value).replaceAll("'","''")+"'";
const json=value=>lit(JSON.stringify(value))+'::jsonb';
const native=id=>({board_id:'rm',item_key:'lang:root',sub_id:id});
const tag=id=>({kind:'document',doc:'task_tags',path:'rm',key:'rm/lang:root/'+id});
const sourceTag=address=>({kind:'document',doc:'task_tags',path:'rm',key:[address.board_id,address.item_key,address.sub_id].join('/')});
const history=['roadmap_daily_receipts','roadmap_comparison_receipts','roadmap_import_receipts','roadmap_reset_receipts',
 'roadmap_task_edit_receipts','roadmap_log_receipts','roadmap_creation_receipts','roadmap_creation_ids','roadmap_structure_receipts',
 'roadmap_shared_receipts','roadmap_publication_receipts','roadmap_mirror_pairs','roadmap_mirror_receipts',
 'roadmap_hub_received','roadmap_hub_acknowledged','roadmap_answer_receipts','roadmap_done_requests','roadmap_done_aliases',
 'roadmap_done_receipts','roadmap_study_report_receipts','roadmap_study_report_pairs','roadmap_consumer_received',
 'roadmap_consumer_acknowledged','calendar_shared_receipts','calendar_shared_rejections','wf_purchase_plan_outcomes',
 'place_visit_outcomes','state_recovery_receipts'];
const tables=['roadmap_tasks','roadmap_study_sessions','roadmap_daily_logs','roadmap_comparisons','roadmap_comparison_items',
 'roadmap_suggestions','roadmap_suggestion_answers','roadmap_task_resources','akatsuki_requests','akatsuki_links',
 'akatsuki_cursors','akatsuki_audio','akatsuki_state','akatsuki_places','akatsuki_visits','akatsuki_areas','akatsuki_anchors',
 'calendar_app_sukkiri','akatsuki_backup','akatsuki_tasks','akatsuki_broadcasts','akatsuki_broadcast_rules',
 'akatsuki_task_conditions','akatsuki_task_events'];

export async function rmA4d2c3b3Acceptance({actors,sql,check,client,data,pause,afterClosure}){
 const [a,b]=actors;
 const ids=Object.fromEntries(['held','history','tagHistory','publication','ordinary','deleted','foreign'].map(name=>[name,randomUUID()]));
 const nativeIds={ordinary:ids.ordinary,held:ids.held,unresolved:ids.history,foreign:ids.foreign};
 const folders=actors.flatMap(actor=>['lang','dx'].map(project=>({id:randomUUID(),owner:actor.id,project})));
 const guarded=source=>sql("set rm_a4d2c.fixture='synthetic-only';\n"+source);
 const deny=(result,code='42501',label='')=>{assert.equal(result.error?.code,code,label+' '+JSON.stringify(result.error));assert.equal(result.data,null)};
 const invoke=(actor,name,args={})=>actor.client.rpc(name,args);
 const rpc=async(actor,name,args={})=>data(await invoke(actor,name,args),name);
 const stamp=async id=>JSON.parse(await sql("select jsonb_build_object('id',id,'expected_updated_at',updated_at) from public.roadmap_tasks where id="+lit(id)+";"));
 const editArgs=async(id,patch={expanded:false})=>({p_tasks:[{...await stamp(id),patch}],p_request_id:randomUUID()});
 const writeArgs=(target,value={ctx:['@home']})=>({p_target:target,p_expected_revision:null,p_change:{op:'put',value},p_request_id:randomUUID()});
 const source={board_id:'c3b3-board',item_key:'study:exact/日本語',sub_id:'source-one',opaque:{retained:true}};
 const unmapped={board_id:'c3b3-unmapped',item_key:'study:unknown',sub_id:'source-only'};
 const ambiguous={board_id:'c3b3-ambiguous',item_key:'study:exact',sub_id:'same-key'};
 const audioEvidence=()=>sql("select jsonb_build_object('binding',pg_get_triggerdef(t.oid),'enabled',t.tgenabled,'routine',pg_get_functiondef(p.oid),'acl',p.proacl,'oid',p.oid) from pg_trigger t join pg_proc p on p.oid=t.tgfoid where t.tgrelid='public.akatsuki_requests'::regclass and t.tgname='akatsuki_audio_enqueue';");
 const evidence=()=>sql("select jsonb_object_agg(name,value) from (values "+[...tables.map(t=>'public.'+t),...history.map(t=>'ga_private.'+t)].map(t=>
  '('+lit(t)+",(select jsonb_build_array(count(*),md5(coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]')::text)) from "+t+" r))"
 ).join(',')+",('clock',(select jsonb_build_object('last_value',last_value,'is_called',is_called) from public.akatsuki_seq))) e(name,value);");
 const folderEvidence=()=>sql("select jsonb_agg(to_jsonb(t) order by id) from public.roadmap_tasks t where id in ("+folders.map(f=>lit(f.id)).join(',')+");");
 const refresh=async(name,args={})=>{
  await sql("notify pgrst,'reload schema';");
  let result;
  for(let i=0;i<50;i++){result=await invoke(a,name,args);if(result.error?.code!=='PGRST202')return result;await pause(100)}
  assert.fail('PostgREST did not expose '+name+': '+JSON.stringify(result.error));
 };
 const putEvent=async(seq,owner,from,kind,address,payload,to='rm')=>{
  const keyPrefix=from==='jlpt'&&kind==='session.completed'?'jlpt:session:':'c3b3:';
  const expected={from_app:from,to_app:to,kind,src_addr:address,src_clock:null,payload,idempotency_key:keyPrefix+randomUUID()};
  await sql("insert into public.akatsuki_requests(seq,user_id,from_app,to_app,kind,src_addr,payload,idempotency_key) values("+
   [seq,lit(owner),lit(from),lit(to),lit(kind),json(address),json(payload),lit(expected.idempotency_key)].join(',')+");");
  return expected;
 };
 let foundation,folderBefore,oldEdit,oldOrdinaryEdit,oldDeletedEdit,oldTag,oldSourceTag,oldUnmappedTag,oldAmbiguousTag,oldPublication,
  studyHistory,studyOrdinary,mirrorB,gateInventory,reminderHistory;

 await check('C3B3 full pinned foundation installs original 36 before hold guards and preserves four synthetic folders',async()=>{
  foundation=await installC3b3Foundation({sql,beforeClosure:async()=>{
   for(const f of folders)await sql("insert into public.roadmap_tasks(id,user_id,title,kind,tags) values("+
    [lit(f.id),lit(f.owner),lit(f.project==='lang'?'Languages':'DX Engineer'),"'group'",'array['+lit(f.project)+']'].join(',')+");");
   for(const [name,id] of Object.entries(ids))await sql("insert into public.roadmap_tasks(id,user_id,title,tags) values("+
    [lit(id),lit(name==='foreign'?b.id:a.id),lit('C3B3 '+name),"'{}'"].join(',')+");");
   folderBefore=await folderEvidence();
  }});
  assert.equal(foundation.installed.length,33);
  assert.equal(await folderEvidence(),folderBefore);
  await guarded(await reminderPlacePrerequisites());
  await guarded(await reminderFixture());
 });

 await check('C3B3 creates real historical native, shared, publication and consumer receipts before protection',async()=>{
  for(const actor of actors)await sql(
   "insert into ga_private.roadmap_shared_access values("+lit(actor.id)+",'document','task_tags','rm',true,'synthetic C3B3'),("+lit(actor.id)+",'document','roadmap_now','suggestion',true,'synthetic C3B3'),("+lit(actor.id)+",'place','','',true,'synthetic C3B3');"+
   "insert into ga_private.roadmap_publication_access values("+lit(actor.id)+",true,'synthetic C3B3');"+
   "insert into ga_private.roadmap_mirror_access values("+lit(actor.id)+",true,'synthetic C3B3');"+
   "insert into ga_private.roadmap_hub_access values("+lit(actor.id)+",true,'synthetic C3B3');"+
   "insert into ga_private.roadmap_study_sources values("+lit(actor.id)+",'jlpt','japanese-study-app-advanced',true,'request','synthetic C3B3');"+
   "insert into ga_private.roadmap_consumer_access values("+lit(actor.id)+",'jlpt','session.completed',true,'synthetic C3B3');");
  for(const actor of actors)for(const [ns,key,shape] of [
   ['kind','session.completed',{required:['task_id','day_key','duration','mode'],optional:['words','level','correct','test_type','source']}],
   ['enum','jlpt_mode',{values:['goi','kanji','self_study','srs']}],['enum','tts_voice',{values:{burmese:{default:'fixture-voice'}}}]
  ])await sql("insert into public.akatsuki_vocab(user_id,ns,id,schema) values("+[lit(actor.id),lit(ns),lit(key),json(shape)].join(',')+");");
  data(await refresh('ga_roadmap_shared_read',{p_target:tag(ids.ordinary)}),'Fresh shared schema');
  // Authoritative source pairs are produced by the real checked receiver, before
  // unresolved fixture tags are introduced. Nothing is paired by a title.
  await putEvent(630001,a.id,'wf','task.upsert',source,{title:'Exact source A',done:false});
  const mirrorA=await rpc(a,'ga_roadmap_receive_task_event',{p_seq:630001});
  assert.equal((await rpc(a,'ga_roadmap_ack_task_event',{p_seq:630001})).outcome,'paired');
  assert.ok(mirrorA.task_id);
  await putEvent(630002,b.id,'wf','task.upsert',source,{title:'Exact source B',done:false});
  mirrorB=await rpc(b,'ga_roadmap_receive_task_event',{p_seq:630002});
  assert.equal((await rpc(b,'ga_roadmap_ack_task_event',{p_seq:630002})).outcome,'paired');
  assert.notEqual(mirrorA.task_id,mirrorB.task_id,'Source addresses are owner scoped');
  for(const [seq,variant] of [[630003,'first'],[630004,'second']]){
   await putEvent(seq,a.id,'wf','task.upsert',{...ambiguous,opaque:variant},{title:'Same display title',done:false});
   assert.ok((await rpc(a,'ga_roadmap_receive_task_event',{p_seq:seq})).task_id);
   assert.equal((await rpc(a,'ga_roadmap_ack_task_event',{p_seq:seq})).outcome,'paired');
  }
  oldEdit=await editArgs(ids.history);assert.equal((await rpc(a,'ga_roadmap_edit_tasks',oldEdit)).replayed,false);
  oldOrdinaryEdit=await editArgs(ids.ordinary);assert.equal((await rpc(a,'ga_roadmap_edit_tasks',oldOrdinaryEdit)).replayed,false);
  oldDeletedEdit=await editArgs(ids.deleted);assert.equal((await rpc(a,'ga_roadmap_edit_tasks',oldDeletedEdit)).replayed,false);
  await sql('delete from public.roadmap_tasks where id='+lit(ids.deleted)+';');
  // Candidate 13 requires a current owned row even when its receipt survives.
  const deletedBefore=await invoke(a,'ga_roadmap_edit_tasks',oldDeletedEdit);
  deny(deletedBefore);assert.equal(deletedBefore.error.message,'task edit access denied');
  oldTag=writeArgs(tag(ids.tagHistory));assert.equal((await rpc(a,'ga_roadmap_shared_write',oldTag)).status,'saved');
  oldSourceTag=writeArgs(sourceTag(source));assert.equal((await rpc(a,'ga_roadmap_shared_write',oldSourceTag)).status,'saved');
  oldUnmappedTag=writeArgs(sourceTag(unmapped));assert.equal((await rpc(a,'ga_roadmap_shared_write',oldUnmappedTag)).status,'saved');
  oldAmbiguousTag=writeArgs(sourceTag(ambiguous));assert.equal((await rpc(a,'ga_roadmap_shared_write',oldAmbiguousTag)).status,'saved');
  const task=JSON.parse(await sql("select jsonb_build_object('title',title,'stamp',updated_at,'expiry',clock_timestamp()+interval '30 minutes') from public.roadmap_tasks where id="+lit(ids.publication)+";"));
  oldPublication={p_expected_revision:(await rpc(a,'ga_roadmap_publication_read')).revision,p_change:{op:'publish',replace_reason:null,
   suggestion:{id:'c3b3-'+randomUUID(),task:native(ids.publication),rm_task_id:ids.publication,task_updated_at:task.stamp,title:task.title,level:null,ctx:{},tone_step:1,say:'Synthetic',until:task.expiry}},p_request_id:randomUUID()};
  assert.equal((await rpc(a,'ga_roadmap_publication_write',oldPublication)).status,'saved');
  for(const [seq,id] of [[630010,ids.history],[630011,ids.ordinary]]){
   const address={task_id:id,day_key:'2026-12-03'},payload={...address,duration:12,mode:'srs',source:'japanese-study-app-advanced'};
   const expected=await putEvent(seq,a.id,'jlpt','session.completed',address,payload);
   assert.equal((await rpc(a,'ga_roadmap_receive_study_event',{p_seq:seq})).task_id,id);
   assert.equal((await rpc(a,'ga_roadmap_ack_consumer_event',{p_seq:seq})).outcome,'reported');
   if(id===ids.history)studyHistory=expected;else studyOrdinary=expected;
  }
  reminderHistory=await seedC3b3ReminderHistory({actors,sql,data,nativeIds});
  // Synthetic historical classification; after guards this transition is denied.
  await sql("update public.roadmap_tasks set tags=array['wf'] where id in ("+[ids.held,ids.history,ids.tagHistory,ids.publication].map(lit).join(',')+");");
  assert.equal(await folderEvidence(),folderBefore);
 });

 await check('C3B3 hold, reminder and replay installations preserve retained rows and exact authority',async()=>{
  const before=await evidence();
  await guarded(checkedBlob(await read('./rm-a4d2c1-hold-prototype.sql'),'83064b758bd81eb1c73e1b21a8efcca279d8d3e9','C1'));
  await guarded(checkedBlob(await read('./rm-a4d2c2-indirect-prototype.sql'),'a8a55943ba8eaea6fb9df2ff1183de7a90985473','C2'));
  await guarded(checkedBlob(await read('./rm-a4d2c3b2-history-prototype.sql'),'71d3c6e0e1ad6f1bef0d1da7e4b86c5e702617d7','Merged C3B2 history guard'));
  assert.equal(await sql('select ga_private.rm_hold_c2_unknown_fk();'),'f');
  const digest=await sql('select ga_private.rm_hold_digest(t) from public.roadmap_tasks t where id='+lit(ids.held)+';');
  await sql('select ga_private.rm_hold_preserve('+[a.id,ids.held,randomUUID(),digest,'Synthetic C3B3 preservation'].map(lit).join(',')+');');
  await installC3b3ReminderGuards({sql});
  gateInventory=await installC3b3Replay({sql});
  assert.equal(gateInventory.routine_count,24,'Complete reviewed replay inventory required');
  assert.equal(gateInventory.preserved,true);assert.equal(gateInventory.intact,true);
  assert.equal(await evidence(),before,'Guard installation changed retained data');
  const catalog=JSON.parse(await sql('select ga_private.rm_hold_c2_catalog();'));
  assert.equal(catalog.length,19);assert.ok(catalog.every(r=>r.present&&r.row_guard&&r.truncate_guard));
  assert.equal(await sql('select ga_private.rm_hold_c2_unknown_fk();'),'f');
  assert.equal(await audioEvidence(),foundation.audioEvidence);
  const projection=data(await refresh('ga_roadmap_recovery_hold_projection'),'Hold schema refresh');
  assert.equal(projection.owner_id,a.id);assert.equal(projection.qualified,false);
  assert.ok(Array.isArray(projection.records));assert.equal(projection.records.find(r=>r.task_id===ids.held)?.state,'held');
 });

 await check('C3B3 no-DML native/shared/publication and study replays refuse unresolved identities atomically',async()=>{
  const before=await evidence();
  for(const [name,args] of [
   ['ga_roadmap_edit_tasks',oldEdit],['ga_roadmap_shared_write',oldTag],
   ['ga_roadmap_shared_read',{p_target:oldTag.p_target}],['ga_roadmap_shared_write',oldUnmappedTag],
   ['ga_roadmap_shared_read',{p_target:oldUnmappedTag.p_target}],['ga_roadmap_shared_write',oldAmbiguousTag],
   ['ga_roadmap_shared_read',{p_target:oldAmbiguousTag.p_target}],['ga_roadmap_publication_write',oldPublication],
   ['ga_roadmap_publication_read',{}],['ga_roadmap_receive_study_event',{p_seq:630010}],
   ['ga_roadmap_ack_consumer_event',{p_seq:630010}],['ga_roadmap_study_status',{p_seq:630010,p_expected:studyHistory}]
  ])deny(await invoke(a,name,args),'42501',name);
  for(const actor of [a,b])deny(await invoke(actor,'ga_roadmap_shared_read',{p_target:tag(ids.held)}));
  deny(await invoke(a,'ga_roadmap_shared_read',{p_target:tag(ids.foreign)}));
  deny(await invoke(b,'ga_roadmap_receive_study_event',{p_seq:630010}));
  deny(await invoke(b,'ga_roadmap_study_status',{p_seq:630010,p_expected:studyHistory}));
  deny(await invoke(a,'ga_roadmap_edit_tasks',await editArgs(ids.held)));
  const mixed={p_tasks:[{...await stamp(ids.ordinary),patch:{title:'Must roll back'}},{...await stamp(ids.held),patch:{expanded:false}}],p_request_id:randomUUID()};
  deny(await invoke(a,'ga_roadmap_edit_tasks',mixed));
  assert.equal(await evidence(),before,'Denied replay or identity operation changed rows or clocks');
 });

 await check('C3B3 ordinary retained replays and exact mapped source tags preserve original contracts',async()=>{
  const before=await evidence();
  assert.equal((await rpc(a,'ga_roadmap_edit_tasks',oldOrdinaryEdit)).replayed,true);
  const deletedAfter=await invoke(a,'ga_roadmap_edit_tasks',oldDeletedEdit);
  deny(deletedAfter);assert.equal(deletedAfter.error.message,'task edit access denied');
  assert.equal((await rpc(a,'ga_roadmap_shared_write',oldSourceTag)).replayed,true);
  assert.equal((await rpc(a,'ga_roadmap_study_status',{p_seq:630011,p_expected:studyOrdinary})).replayed,true);
  assert.equal((await rpc(b,'ga_roadmap_ack_task_event',{p_seq:630002})).replayed,true);
  assert.equal((await rpc(b,'ga_roadmap_receive_task_event',{p_seq:630002})).task_id,mirrorB.task_id);
  assert.equal(await evidence(),before,'Exact ordinary replay wrote retained data');
  const change=await editArgs(ids.ordinary,{title:'C3B3 ordinary checked edit'});
  assert.equal((await rpc(a,'ga_roadmap_edit_tasks',change)).replayed,false);
  assert.equal((await rpc(a,'ga_roadmap_edit_tasks',change)).replayed,true);
  const nativeArgs=writeArgs(tag(ids.ordinary));
  assert.equal((await rpc(a,'ga_roadmap_shared_write',nativeArgs)).status,'saved');
  assert.equal((await rpc(a,'ga_roadmap_shared_write',nativeArgs)).replayed,true);
  deny(await invoke(a,'ga_roadmap_shared_write',{...nativeArgs,p_change:{op:'put',value:{changed:true}}}),'22023');
  const sameTitleDifferentAddress={...source,sub_id:'source-two'};
  deny(await invoke(a,'ga_roadmap_shared_write',writeArgs(sourceTag(sameTitleDifferentAddress))));
  // Different opaque JSON is a different address even when its displayed parts match.
  const alteredSource={...source,opaque:{retained:false}};
  await assert.rejects(()=>sql('select ga_private.rm_hold_c3b3_address('+lit(a.id)+','+json(alteredSource)+');'),/RM_HOLD_REPLAY_IDENTITY_UNRESOLVED/);
 });

 await check('C3B3 ordinary coupled publication still saves, reads and replays with exact owned identity',async()=>{
  const task=JSON.parse(await sql("select jsonb_build_object('title',title,'stamp',updated_at,'expiry',clock_timestamp()+interval '30 minutes') from public.roadmap_tasks where id="+lit(ids.foreign)+";"));
  const args={p_expected_revision:(await rpc(b,'ga_roadmap_publication_read')).revision,p_change:{op:'publish',replace_reason:null,
   suggestion:{id:'c3b3-positive-'+randomUUID(),task:native(ids.foreign),rm_task_id:ids.foreign,task_updated_at:task.stamp,title:task.title,
    level:null,ctx:{},tone_step:1,say:'Synthetic ordinary publication',until:task.expiry}},p_request_id:randomUUID()};
  const saved=await rpc(b,'ga_roadmap_publication_write',args);assert.equal(saved.status,'saved');assert.equal(saved.replayed,false);
  const before=await evidence(),retry=await rpc(b,'ga_roadmap_publication_write',args);
  assert.equal(retry.replayed,true);assert.equal(retry.current.suggestion.rm_task_id,ids.foreign);
  assert.equal((await rpc(b,'ga_roadmap_publication_read')).suggestion.rm_task_id,ids.foreign);
  assert.equal(await evidence(),before,'Ordinary publication reads/retries changed rows');
 });

 await check('C3B3 checked new mirrors and retained orphan/deleted-first outcomes keep their original semantics',async()=>{
  const address={board_id:'c3b3-after-guards',item_key:'study:checked',sub_id:'new'};
  await putEvent(630020,b.id,'wf','task.upsert',address,{title:'New checked source',done:false});
  const created=await rpc(b,'ga_roadmap_receive_task_event',{p_seq:630020});assert.ok(created.task_id);
  assert.equal((await rpc(b,'ga_roadmap_ack_task_event',{p_seq:630020})).outcome,'paired');
  await putEvent(630021,b.id,'wf','task.upsert',address,{del:true});
  assert.equal((await rpc(b,'ga_roadmap_receive_task_event',{p_seq:630021})).task_id,created.task_id);
  assert.equal((await rpc(b,'ga_roadmap_ack_task_event',{p_seq:630021})).outcome,'orphaned');
  const before=await evidence();
  assert.equal((await rpc(b,'ga_roadmap_ack_task_event',{p_seq:630021})).replayed,true);
  assert.equal((await rpc(b,'ga_roadmap_receive_task_event',{p_seq:630021})).task_id,created.task_id);
  assert.equal(await evidence(),before,'Retained orphan retry changed history');
  await putEvent(630022,b.id,'wf','task.upsert',{...address,sub_id:'deleted-first'},{del:true});
  assert.equal((await rpc(b,'ga_roadmap_receive_task_event',{p_seq:630022})).task_id,null);
  assert.equal((await rpc(b,'ga_roadmap_ack_task_event',{p_seq:630022})).outcome,'unpaired');
  const unpaired=await evidence();
  assert.equal((await rpc(b,'ga_roadmap_ack_task_event',{p_seq:630022})).replayed,true);
  assert.equal(await evidence(),unpaired,'Deleted-first retry invented a task or changed history');
 });

 await c3b3SharedAcceptance({actors,sql,check,client,data,pause,evidence});
 await c3b3ReminderAcceptance({actors,sql,check,data,evidence,nativeIds,reminderHistory});
 await c3b3CompletionAcceptance({actors,sql,check,data,evidence,pairedTaskId:mirrorB.task_id});

 await check('C3B3 final owner projection, private ACLs, legacy fences and revocation remain fail closed',async()=>{
  const before=await evidence();
  for(const name of ['ga_roadmap_recovery_hold_projection','ga_roadmap_publication_read'])deny(await client().rpc(name));
  const projection=await rpc(a,'ga_roadmap_recovery_hold_projection');
  assert.equal(projection.owner_id,a.id);assert.equal(projection.qualified,false);
  assert.equal(projection.records.find(r=>r.task_id===ids.held)?.state,'held');
  assert.ok(!projection.records.some(r=>r.task_id===ids.foreign));
  const other=await rpc(b,'ga_roadmap_recovery_hold_projection');
  assert.equal(other.owner_id,b.id);assert.equal(other.qualified,false);
  assert.ok(!other.records.some(r=>r.task_id===ids.held));
  for(const role of ['anon','authenticated','service_role'])assert.equal(await sql("select exists(select from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='ga_private' and p.proname like 'rm_hold_c3b3_%' and has_function_privilege("+lit(role)+",p.oid,'EXECUTE'));"),'f');
  const finalCatalog=JSON.parse(await sql('select ga_private.rm_hold_c3b3_catalog();'));
  assert.equal(finalCatalog.routine_count,24);assert.equal(finalCatalog.preserved,true);assert.equal(finalCatalog.intact,true);
  assert.equal(await audioEvidence(),foundation.audioEvidence);
  assert.equal(await folderEvidence(),folderBefore);
  assert.equal(await evidence(),before);
  await sql('update ga_private.roadmap_shared_access set enabled=false;update ga_private.roadmap_hub_access set enabled=false;update ga_private.roadmap_consumer_access set enabled=false;update ga_private.roadmap_study_sources set enabled=false;update ga_private.roadmap_publication_access set enabled=false;');
  deny(await invoke(a,'ga_roadmap_shared_write',oldSourceTag));
  deny(await invoke(a,'ga_roadmap_study_status',{p_seq:630011,p_expected:studyOrdinary}));
  deny(await invoke(b,'ga_roadmap_ack_task_event',{p_seq:630002}));
  assert.equal(await evidence(),before,'Revoked retries changed retained data');
 });
 // C3C continues on this exact fully exercised installation. Existing C3B3
 // callers retain the same result and all original revocation checks.
 if(afterClosure)await afterClosure({actors,sql,check,client,data,pause,evidence,
  folderEvidence,folderBefore,audioEvidence,foundation,ids,oldOrdinaryEdit,
  oldSourceTag,studyOrdinary,mirrorB});
 return {groups:'C3B3',routines:gateInventory.routine_count,productionQualified:false};
}
