// Fresh local PostgreSQL only; original production SQL remains unchanged.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {legacyFixture} from '../tests/shared-access-fixture.mjs';
import {pinnedCandidate,pinnedAudio,checkedBlob,disposableSuccessor,successors} from './rm-a4d2c3b1-stream-compatibility.mjs';
const read=p=>readFile(new URL(p,import.meta.url),'utf8');
const lit=x=>"'"+String(x).replaceAll("'","''")+"'";
const json=x=>lit(JSON.stringify(x))+'::jsonb';
export async function rmA4d2c3b1Acceptance({actors,sql,check,client,data,pause}){
 const [a,b]=actors;
 const ids={ordinary:randomUUID(),held:randomUUID(),pending:randomUUID()};
 const day='2026-12-01';
 const mirror=await pinnedCandidate('21b_roadmap_mirror_audio_compatibility.sql'),audio=await pinnedAudio();
 const guarded=source=>sql("set rm_a4d2c.fixture='synthetic-only';\n"+source);
 const deny=(r,code)=>{assert.equal(r.error?.code,code,JSON.stringify(r.error));assert.equal(r.data,null)};
 const audioEvidence=()=>sql("select jsonb_build_object('binding',pg_get_triggerdef(t.oid),'enabled',t.tgenabled,'routine',pg_get_functiondef(p.oid),'acl',p.proacl,'oid',p.oid) from pg_trigger t join pg_proc p on p.oid=t.tgfoid where t.tgrelid='public.akatsuki_requests'::regclass and t.tgname='akatsuki_audio_enqueue';");
 const row=id=>sql("select to_jsonb(t) from public.roadmap_tasks t where id="+lit(id)+";");
 const tables=['public.roadmap_tasks','public.roadmap_study_sessions','public.roadmap_suggestions','public.roadmap_suggestion_answers','public.akatsuki_requests','public.akatsuki_links','public.akatsuki_cursors','public.akatsuki_audio','ga_private.roadmap_mirror_pairs','ga_private.roadmap_mirror_receipts','ga_private.roadmap_hub_received','ga_private.roadmap_hub_acknowledged','ga_private.roadmap_answer_receipts','ga_private.roadmap_study_report_receipts','ga_private.roadmap_study_report_pairs'];
 const evidence=()=>sql("select jsonb_build_object("+tables.map(t=>lit(t)+",(select coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text),'[]') from "+t+" x)").join(',')+",'clock',(select jsonb_build_object('last_value',last_value,'is_called',is_called) from public.akatsuki_seq));");
 const triggerEvidence=()=>sql("select jsonb_agg(jsonb_build_array(t.oid,t.tgenabled,pg_get_triggerdef(t.oid),p.oid,pg_get_functiondef(p.oid),p.proacl) order by t.oid) from pg_trigger t join pg_proc p on p.oid=t.tgfoid where not t.tgisinternal and t.tgrelid in ('public.roadmap_tasks'::regclass,'public.akatsuki_requests'::regclass,'public.akatsuki_links'::regclass,'public.akatsuki_cursors'::regclass);");
 const put=async(owner,n,id)=>{
  const src_addr={task_id:id,day_key:day},payload={...src_addr,duration:12,mode:'srs',source:'japanese-study-app-advanced'};
  const expected={from_app:'jlpt',to_app:'rm',kind:'session.completed',src_addr,src_clock:null,payload,idempotency_key:'jlpt:session:'+randomUUID()};
  await sql("insert into public.akatsuki_requests(seq,user_id,from_app,to_app,kind,src_addr,payload,idempotency_key) values("+[n,lit(owner),lit(expected.from_app),lit(expected.to_app),lit(expected.kind),json(src_addr),json(payload),lit(expected.idempotency_key)].join(',')+");");
  return expected;
 };
 let binding,triggers,initial,ordinaryEvent;
 await check('C3B1 exact 01/03/09/15/17/18/19/20 + alternative 21B, R019 preserved',async()=>{
  assert.equal(await sql("select current_setting('server_version_num')::int/10000;"),'17');
  await sql(legacyFixture);
  for(const f of ['roadmap-session-fixture.sql','roadmap-records-fixture.sql','roadmap-hub-fixture.sql','roadmap-hub-protocol-fixture.sql'])await sql(await read('../tests/'+f));
  await sql(audio);binding=await audioEvidence();
  for(const f of ['01_access_foundation.sql','03_roadmap_session_owner.sql','09_roadmap_record_ownership.sql','15_roadmap_task_creation.sql','17_roadmap_suggestion_delivery.sql','18_roadmap_mirror_delivery.sql','19_roadmap_completion_replies.sql','20_roadmap_study_reports.sql'])await sql(await pinnedCandidate(f));
  for(const [id,tags] of [[ids.ordinary,[]],[ids.held,['wf']],[ids.pending,['wf']]])
   await sql("insert into public.roadmap_tasks(id,user_id,title,tags) values("+[lit(id),lit(a.id),"'Fixture'",'array['+tags.map(lit).join(',')+']::text[]'].join(',')+");");
  await sql(mirror);assert.equal(await audioEvidence(),binding);triggers=await triggerEvidence();initial=await evidence();
 });
 await check('C3B1 original 22 rejects 21B; successor rejects disabled/extra triggers and changed fence ACL or R019 configuration',async()=>{
  const name=successors[0],original=await pinnedCandidate(name),adapted=disposableSuccessor(name,original,mirror,audio);
  await assert.rejects(()=>sql(original),/review hub protocol baseline: akatsuki_requests/);
  await assert.rejects(()=>sql(adapted),/RM C3B1 disposable catalog required/);
  const cases=[
   ["alter table public.akatsuki_requests disable trigger rm_a3b_legacy_event_fence","alter table public.akatsuki_requests enable trigger rm_a3b_legacy_event_fence",/exact trigger missing or changed/],
   ["create trigger synthetic_unreviewed before update on public.akatsuki_links for each row execute function ga_private.rm_a3b_legacy_fence()","drop trigger synthetic_unreviewed on public.akatsuki_links",/unexpected trigger/],
   ["grant execute on function ga_private.rm_a3b_legacy_fence() to authenticated","revoke execute on function ga_private.rm_a3b_legacy_fence() from authenticated",/exact 21B fence routine or ACL/],
   ["alter function public.akatsuki_audio_enqueue() set timezone='UTC'","alter function public.akatsuki_audio_enqueue() reset timezone",/exact R019 routine/]
  ];
  for(const [setup,undo,reason] of cases){
   await sql(setup+';');try{
    await assert.rejects(()=>guarded(adapted),reason);
    assert.equal(await sql("select to_regclass('ga_private.roadmap_consumer_received') is null;"),'t');
   }finally{await sql(undo+';')}
   assert.equal(await evidence(),initial);
  }
  assert.equal(await triggerEvidence(),triggers);assert.equal(await audioEvidence(),binding);
 });
 await check('C3B1 full 22/37/38/41 routines install in sequence with exact stream catalog and all original non-stream checks',async()=>{
  for(const name of successors){
   const original=await pinnedCandidate(name),adapted=disposableSuccessor(name,original,mirror,audio);
   await assert.rejects(()=>sql(original),/review hub protocol baseline: akatsuki_requests|review hub stream authority: catalog or column ACL changed on akatsuki_requests/);
   assert.equal(await evidence(),initial);
   await guarded(adapted);
   assert.equal(await evidence(),initial);
   assert.equal(await triggerEvidence(),triggers);
   assert.equal(await audioEvidence(),binding);
  }
  for(const role of ['anon','authenticated']){
   assert.equal(await sql("select has_sequence_privilege("+lit(role)+",'public.akatsuki_seq','UPDATE');"),'f');
   for(const t of ['akatsuki_requests','akatsuki_links','akatsuki_cursors'])
    assert.equal(await sql("select has_table_privilege("+lit(role)+","+lit('public.'+t)+",'TRUNCATE,REFERENCES,TRIGGER,MAINTAIN');"),'f');
  }
  assert.equal(await sql("select has_sequence_privilege('authenticated','public.akatsuki_seq','USAGE');"),'t');
  await sql("notify pgrst,'reload schema';");
  let r;for(let i=0;i<50;i++){r=await a.client.rpc('ga_roadmap_study_status',{p_seq:570001,p_expected:{}});if(r.error?.code==='42501')break;await pause(100)}
  deny(r,'42501');
 });
 await check('C3B1 real checked study receipt and exact no-reply ACK/status, source admission and owner boundary',async()=>{
  const q=lit(a.id);
  await sql("insert into ga_private.roadmap_study_sources values("+q+",'jlpt','japanese-study-app-advanced',true,'request','synthetic review');insert into ga_private.roadmap_consumer_access values("+q+",'jlpt','session.completed',true,'synthetic review');");
  for(const [ns,key,shape] of [['kind','session.completed',{required:['task_id','day_key','duration','mode'],optional:['words','level','correct','test_type','source']}],['enum','jlpt_mode',{values:['goi','kanji','self_study','srs']}],['enum','tts_voice',{values:{burmese:{default:'fixture-voice'}}}]])
   await sql("insert into public.akatsuki_vocab(user_id,ns,id,schema) values("+[q,lit(ns),lit(key),json(shape)].join(',')+");");
  ordinaryEvent=await put(a.id,570001,ids.ordinary);
  const receive=(actor,n)=>actor.client.rpc('ga_roadmap_receive_study_event',{p_seq:n});
  const ack=(actor,n)=>actor.client.rpc('ga_roadmap_ack_consumer_event',{p_seq:n});
  const status=(actor,n,expected)=>actor.client.rpc('ga_roadmap_study_status',{p_seq:n,p_expected:expected});
  assert.equal(data(await status(a,570001,ordinaryEvent),'Pending status').status,'pending');
  deny(await receive(b,570001),'42501');deny(await status(b,570001,ordinaryEvent),'42501');
  const r=await receive(a,570001);assert.equal(data(r,'Checked report').task_id,ids.ordinary);
  const accepted=data(await ack(a,570001),'Checked no-reply ACK');assert.equal(accepted.outcome,'reported');assert.equal(accepted.replayed,false);
  assert.deepEqual(data(await status(a,570001,ordinaryEvent),'Exact status replay'),{...accepted,replayed:true});
  deny(await status(a,570001,{...ordinaryEvent,payload:{...ordinaryEvent.payload,duration:13}}),'40001');
  assert.equal(await sql("select (status='delivered' and reply is null and reply_seq is null) from public.akatsuki_requests where seq=570001;"),'t');
  assert.equal(await sql("select count(*) from public.roadmap_study_sessions where task_id="+lit(ids.ordinary)+";"),'1');
  await put(a.id,570002,ids.pending); // unresolved historical event before guard installation
 });
 await check('C3B1 install C1/C2 after full consumer chain, preserve existing receipts, block unresolved and held effects',async()=>{
  // Actual 37 receipt shape includes normalized. No excerpt replacement.
  // Publication receipt table remains absent and explicitly unqualified.
  await sql(checkedBlob(await read('../tests/rm-a3c-reminder-fixture.sql'),'33752527e6d487361245b8c96c5a128f6e625f68','reminder fixture'));
  const before=await evidence(),heldBefore=await row(ids.held);
  await guarded(checkedBlob(await read('./rm-a4d2c1-hold-prototype.sql'),'83064b758bd81eb1c73e1b21a8efcca279d8d3e9','C1'));
  await guarded(checkedBlob(await read('./rm-a4d2c2-indirect-prototype.sql'),'a8a55943ba8eaea6fb9df2ff1183de7a90985473','C2'));
  assert.equal(await evidence(),before);
  const catalog=JSON.parse(await sql("select ga_private.rm_hold_c2_catalog();"));
  assert.equal(catalog.length,19);assert.deepEqual(catalog.filter(r=>!r.present).map(r=>r.relation),['ga_private.roadmap_publication_receipts']);
  assert.ok(catalog.filter(r=>r.present).every(r=>r.row_guard&&r.truncate_guard));
  const hash=await sql("select ga_private.rm_hold_digest(t) from public.roadmap_tasks t where id="+lit(ids.held)+";");
  await sql("select ga_private.rm_hold_preserve("+[a.id,ids.held,randomUUID(),hash,'synthetic preservation only'].map(lit).join(',')+");");
  await assert.rejects(()=>put(a.id,570003,ids.held),/RM_HOLD_TARGET_PROTECTED/);
  deny(await a.client.rpc('ga_roadmap_receive_study_event',{p_seq:570002}),'42501');
  assert.equal(await sql("select status from public.akatsuki_requests where seq=570002;"),'pending');
  assert.equal(await sql("select count(*) from ga_private.roadmap_consumer_received where seq=570002;"),'0');
  assert.equal(await row(ids.held),heldBefore);assert.equal(await evidence(),before);
  const accepted=data(await a.client.rpc('ga_roadmap_study_status',{p_seq:570001,p_expected:ordinaryEvent}),'Retained exact study receipt');assert.equal(accepted.replayed,true);assert.equal(accepted.status,'delivered');
  await sql("insert into public.akatsuki_requests(seq,user_id,from_app,to_app,kind,src_addr,payload,idempotency_key) values("+[570004,lit(a.id),"'scriptura'","'tts'","'audio.wanted'",json({id:'audio-fixture'}),json({lang:'burmese',pack:'fixture',rev:'1',items:[{key:'fixture-key',text:'Synthetic clip',kind:'word'}]}),"'c3b1-audio'"].join(',')+");");
  assert.equal(await sql("select status from public.akatsuki_audio where key='fixture-key';"),'wanted');
  assert.equal(await sql("select status from public.akatsuki_requests where seq=570004;"),'delivered');
  assert.equal(await audioEvidence(),binding);
  await sql("update ga_private.roadmap_consumer_access set enabled=false;update ga_private.roadmap_study_sources set enabled=false;");
  deny(await a.client.rpc('ga_roadmap_study_status',{p_seq:570001,p_expected:ordinaryEvent}),'42501');
 });
}
