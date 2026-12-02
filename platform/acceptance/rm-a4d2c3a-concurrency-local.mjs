// Real PostgreSQL 17, fresh local Supabase only. No hosted target or paid calls.
// Uses full-stack.mjs's unique-container SQL transport and real signed local users.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash,randomUUID} from 'node:crypto';
import {legacyFixture} from '../tests/shared-access-fixture.mjs';
const read=p=>readFile(new URL(p,import.meta.url),'utf8');
const blob=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
const lit=x=>"'"+String(x).replaceAll("'","''")+"'";
const json=x=>lit(JSON.stringify(x))+'::jsonb';
const candidatePins=[
 ['01_access_foundation.sql','5513c65af05f1b4d236bdb8f2fc87ca0ccd28ca2'],
 ['03_roadmap_session_owner.sql','a3263d6eb17a67a23b573f6dc1cf60c6d59498a8'],
 ['09_roadmap_record_ownership.sql','ae41cc64e45382dd1e95bcdcb385ae66d06ed08d'],
 ['15_roadmap_task_creation.sql','0410dae39d445b983bb13440570047fc54a4cd46'],
 ['18_roadmap_mirror_delivery.sql','ec834d1ced81136630c3f268ccde63b9c870ce3b'],
 ['19_roadmap_completion_replies.sql','aa67457e2234a95e636bca466d5ac7eba9ade116'],
 ['21b_roadmap_mirror_audio_compatibility.sql','7db520fbf97629ae2981243d2924e752517d8ab2']
];
const receiptPins=[
 ['17_roadmap_suggestion_delivery.sql','9a6362112b9d000fe7b7aa940d6372a5c3999042',['roadmap_answer_receipts']],
 ['20_roadmap_study_reports.sql','10aecbca5944d5049ed82dd6fa9295194698f969',['roadmap_study_report_receipts','roadmap_study_report_pairs']],
 ['22_roadmap_consumer_acknowledgements.sql','6078d5916603f34d5ca6c0903a339982e17447d9',['roadmap_consumer_received','roadmap_consumer_acknowledged']],
 ['26_roadmap_suggestion_publication.sql','d1e0a9bcb2529ae4b713a512e4da412239205473',['roadmap_publication_receipts']]
];
const fixturePins=[
 ['rm-a3b-audio-fixture.sql','7fa4477d9740ada271306e00ca8086f794da436d'],
 ['rm-a3c-reminder-fixture.sql','33752527e6d487361245b8c96c5a128f6e625f68']
];
const prototypePins=[
 ['rm-a4d2c1-hold-prototype.sql','83064b758bd81eb1c73e1b21a8efcca279d8d3e9'],
 ['rm-a4d2c2-indirect-prototype.sql','a8a55943ba8eaea6fb9df2ff1183de7a90985473']
];
async function pinned(prefix,name,hash){const s=await read(prefix+name);assert.equal(blob(s),hash,name+' source drift');return s}
async function loadReceiptShapes(sql){
 for(const [name,hash,tables] of receiptPins){
  const s=await pinned('../operations/general-apps/',name,hash);
  for(const t of tables){
   const matches=[...s.matchAll(new RegExp('^create table ga_private\\.'+t+'\\s*\\(','gm'))];
   assert.equal(matches.length,1,t+' pinned DDL');
   const start=matches[0].index,end=s.indexOf(';',start);assert.ok(end>start,t+' complete DDL');
   await sql(s.slice(start,end+1)+'\nalter table ga_private.'+t+' enable row level security; revoke all on ga_private.'+t+' from public,anon,authenticated,service_role;');
  }
 }
}
// Barrier flags are committed by a separate observer connection. A VOLATILE
// function reads a fresh snapshot in READ COMMITTED, never holds a flag row lock.
// pg_stat_activity/pg_blocking_pids prove the other transaction actually arrived.
// Every barrier and blocked SQL statement is bounded; no timing-only sleeps.
const gateDDL=
 "create table ga_private.rm_hold_c3a_gate(name text primary key,released boolean not null default false);\n"+
 "alter table ga_private.rm_hold_c3a_gate enable row level security;\n"+
 "revoke all on ga_private.rm_hold_c3a_gate from public,anon,authenticated,service_role;\n"+
 "create function ga_private.rm_hold_c3a_wait(p_name text) returns void language plpgsql volatile set search_path='' as $$\n"+
 "begin for i in 1..600 loop\n"+
 " if exists(select from ga_private.rm_hold_c3a_gate where name=p_name and released) then return;end if;\n"+
 " perform pg_sleep(0.05);end loop;\n"+
 " raise exception 'synthetic barrier timed out';end $$;\n"+
 "revoke all on function ga_private.rm_hold_c3a_wait(text) from public,anon,authenticated,service_role;";
export async function rmA4d2c3aAcceptance({actors,sql,check,client,data,pause}){
 const [a,b]=actors;
 const ids={root:randomUUID(),held:randomUUID(),abort:randomUUID(),race:randomUUID(),ordinaryA:randomUUID(),ordinaryB:randomUUID()};
 const decisions={held:randomUUID(),abort:randomUUID(),race:randomUUID()};
 const audioBinding=()=>sql("select jsonb_build_object('binding',pg_get_triggerdef(t.oid),'enabled',t.tgenabled,'routine',pg_get_functiondef(p.oid),'acl',p.proacl,'oid',p.oid) from pg_trigger t join pg_proc p on p.oid=t.tgfoid where t.tgrelid='public.akatsuki_requests'::regclass and t.tgname='akatsuki_audio_enqueue';");
 const row=id=>sql("select to_jsonb(t) from public.roadmap_tasks t where id="+lit(id)+";");
 const digest=id=>sql("select ga_private.rm_hold_digest(t) from public.roadmap_tasks t where id="+lit(id)+";");
 const ledger=id=>sql("select count(*) from ga_private.rm_recovery_hold_decisions where task_id="+lit(id)+" and release_id is null;");
 const state=(projection,id)=>projection.records.find(r=>r.task_id===id)?.state;
 const project=async actor=>data(await actor.client.rpc('ga_roadmap_recovery_hold_projection'),'Owner hold projection');
 const denyApi=(r,code)=>{assert.equal(r.error?.code,code,JSON.stringify(r.error));assert.equal(r.data,null)};
 const raw=q=>sql("\\set VERBOSITY verbose\nset lock_timeout='5s';set statement_timeout='12s';\n"+q);
 const denied=(fn,code,message)=>assert.rejects(fn,e=>e.message.includes(code+':')&&(!message||e.message.includes(message)));
 const preserve=(id,decision,hash)=>"select ga_private.rm_hold_preserve("+[a.id,id,decision,hash,'synthetic reviewed disposition'].map(lit).join(',')+");";
 const wait=async name=>{
  for(let n=0;n<100;n++){
   if(await sql("select exists(select from pg_stat_activity where application_name="+lit(name)+" and wait_event='PgSleep');")==='t')return;
   await pause(100);
  }
  throw Error('Synthetic barrier was not reached: '+name);
 };
 const waitBlocked=async name=>{
  for(let n=0;n<100;n++){
   if(await sql("select exists(select from pg_stat_activity where application_name="+lit(name)+" and cardinality(pg_blocking_pids(pid))>0);")==='t')return;
   await pause(100);
  }
  throw Error('Expected row-lock wait not observed: '+name);
 };
 const start=(name,body)=>sql("\\set VERBOSITY verbose\nset application_name="+lit(name)+";set lock_timeout='25s';set statement_timeout='35s';\n"+body)
  .then(value=>({ok:true,value}),error=>({ok:false,error}));
 const good=result=>assert.equal(result.ok,true,result.error?.message);
 const bad=(result,code,message)=>{assert.equal(result.ok,false,'Expected transaction refusal');assert.ok(result.error.message.includes(code+':')&&result.error.message.includes(message),result.error.message)};
 const createGate=name=>sql("insert into ga_private.rm_hold_c3a_gate(name) values("+lit(name)+");");
 const releaseGate=name=>sql("update ga_private.rm_hold_c3a_gate set released=true where name="+lit(name)+";");
 const gate=name=>"select ga_private.rm_hold_c3a_wait("+lit(name)+");";
 const prefix='rm-c3a-'+randomUUID().slice(0,8);
 let initial={},binding;
 await check('C3A PostgreSQL 17 guarded fixture, exact 21B and prototypes, all 19 indirect guards',async()=>{
  assert.equal(await sql("select current_setting('server_version_num')::int/10000;"),'17');
  await sql(legacyFixture);
  for(const f of ['roadmap-session-fixture.sql','roadmap-records-fixture.sql','roadmap-hub-fixture.sql','roadmap-hub-protocol-fixture.sql'])await sql(await read('../tests/'+f));
  for(const [f,h] of fixturePins)await sql(await pinned('../tests/',f,h));
  for(const [f,h] of candidatePins)await sql(await pinned('../operations/general-apps/',f,h));
  await loadReceiptShapes(sql);
  const values=[
   [ids.root,a.id,null,'Fixture root','group',[]],
   [ids.held,a.id,ids.root,'Hold commit','task',['wf','dx']],
   [ids.abort,a.id,ids.root,'Hold abort','task',['wf','dx']],
   [ids.race,a.id,ids.root,'Lock inversion','task',['wf','dx']],
   [ids.ordinaryA,a.id,null,'Ordinary A','task',[]],
   [ids.ordinaryB,b.id,null,'Ordinary B','task',[]]
  ].map(([id,owner,parent,title,kind,tags])=>'('+[lit(id),lit(owner),parent?lit(parent):'null',lit(title),lit(kind),"array["+tags.map(lit).join(',')+"]::text[]"].join(',')+')');
  await sql("insert into public.roadmap_tasks(id,user_id,parent_id,title,kind,tags) values "+values.join(',')+";");
  for(const id of Object.values(ids))initial[id]=await row(id);
  binding=await audioBinding();
  for(const [f,h] of prototypePins)await sql("set rm_a4d2c.fixture='synthetic-only';\n"+await pinned('./',f,h));
  await sql(gateDDL);
  const catalog=JSON.parse(await sql("select ga_private.rm_hold_c2_catalog();"));
  assert.equal(catalog.length,19);assert.ok(catalog.every(r=>r.present&&r.row_guard&&r.truncate_guard));
  assert.equal(await sql("select ga_private.rm_hold_c2_unknown_fk();"),'f');
  for(const id of Object.values(ids))assert.equal(await row(id),initial[id]);
  assert.equal(await audioBinding(),binding);
  await sql("notify pgrst,'reload schema';");
  let r;for(let i=0;i<50;i++){r=await a.client.rpc('ga_roadmap_recovery_hold_projection');if(!r.error)break;await pause(100)}
  const p=data(r,'Reloaded owner projection');assert.equal(p.owner_id,a.id);assert.equal(p.qualified,false);assert.equal(state(p,ids.held),'unresolved');
  assert.ok(!p.records.some(x=>x.task_id===ids.ordinaryB));assert.equal((await project(b)).records.length,0);
  assert.ok((await client().rpc('ga_roadmap_recovery_hold_projection')).error);
  assert.equal(await sql("select has_function_privilege('authenticated','ga_private.rm_hold_preserve(uuid,uuid,uuid,text,text)','EXECUTE');"),'f');
 });
 await check('C3A uncommitted hold is invisible, same-owner writes retry, separate owner proceeds, exact commit',async()=>{
  const name=prefix+'-commit',hash=await digest(ids.held);await createGate(name);
  const pending=start(name,"begin;"+preserve(ids.held,decisions.held,hash)+gate(name)+"commit;");
  let outcome;try{
   await wait(name);
   assert.equal(await ledger(ids.held),'0');assert.equal(state(await project(a),ids.held),'unresolved');
   await denied(()=>raw("update public.roadmap_tasks set title='Contended edit' where id="+lit(ids.ordinaryA)+";"),'40001','RM_HOLD_RETRY_CURRENT_OWNER');
   denyApi(await a.client.from('roadmap_tasks').update({title:'Contended signed edit'}).eq('id',ids.ordinaryA).select('id'),'40001');
   const independent=data(await b.client.from('roadmap_tasks').update({title:'Independent owner'}).eq('id',ids.ordinaryB).select('id,title').single(),'Independent owner edit');
   assert.equal(independent.title,'Independent owner');
   await denied(()=>raw(preserve(ids.held,randomUUID(),hash)),'40001','RM_HOLD_RETRY_CURRENT_OWNER');
  }finally{await releaseGate(name);outcome=await pending}
  good(outcome);assert.equal(await ledger(ids.held),'1');assert.equal(await row(ids.held),initial[ids.held]);
  assert.equal(await row(ids.ordinaryA),initial[ids.ordinaryA]);
  assert.equal(state(await project(a),ids.held),'held');assert.equal((await project(b)).records.length,0);
  await denied(()=>raw(preserve(ids.held,randomUUID(),hash)),'40001','RM_HOLD_REVIEW_STALE_OR_CONFLICT');
 });
 await check('C3A real rollback, retry, and separate release preserve rows and audit evidence',async()=>{
  const name=prefix+'-abort',hash=await digest(ids.abort);await createGate(name);
  const pending=start(name,"begin;"+preserve(ids.abort,decisions.abort,hash)+gate(name)+"rollback;");
  let outcome;try{await wait(name);assert.equal(await ledger(ids.abort),'0');assert.equal(state(await project(a),ids.abort),'unresolved');
   await denied(()=>raw(preserve(ids.abort,randomUUID(),hash)),'40001','RM_HOLD_RETRY_CURRENT_OWNER');
  }finally{await releaseGate(name);outcome=await pending}
  good(outcome);assert.equal(await ledger(ids.abort),'0');
  await raw(preserve(ids.abort,decisions.abort,hash));assert.equal(await ledger(ids.abort),'1');
  const heldProjection=await project(a),release=randomUUID();
  await raw("select ga_private.rm_hold_release("+[a.id,ids.abort,decisions.abort,release,hash,'synthetic reviewed release'].map(lit).join(',')+");");
  const after=await project(a);assert.equal(state(after,ids.abort),'unresolved');assert.notEqual(after.revision,heldProjection.revision);
  assert.equal(await ledger(ids.abort),'0');assert.equal(await row(ids.abort),initial[ids.abort]);
  assert.equal(await sql("select release_id::text from ga_private.rm_recovery_hold_decisions where decision_id="+lit(decisions.abort)+";"),release);
  const writer=prefix+'-writer';await createGate(writer);
  const running=start(writer,"begin;update public.roadmap_tasks set title='Uncommitted ordinary edit' where id="+lit(ids.ordinaryA)+";"+gate(writer)+"rollback;");
  let result;try{await wait(writer);await denied(()=>raw(preserve(ids.race,decisions.race,'0'.repeat(64))),'40001','RM_HOLD_RETRY_CURRENT_OWNER');
   assert.equal(await row(ids.ordinaryA),initial[ids.ordinaryA]);
  }finally{await releaseGate(writer);result=await running}
  good(result);assert.equal(await row(ids.ordinaryA),initial[ids.ordinaryA]);
 });
 await check('C3A row-lock inversion is observed; nonblocking owner guard refuses stale writer instead of deadlocking',async()=>{
  const writer=prefix+'-row-first',operator=prefix+'-owner-first',hash=await digest(ids.race);
  await createGate(writer);
  const running=start(writer,"begin;select id from public.roadmap_tasks where id="+lit(ids.race)+" for update;"+gate(writer)+"update public.roadmap_tasks set title='Stale row writer' where id="+lit(ids.race)+";commit;");
  let recovery,writerResult,operatorResult;
  try{
   await wait(writer);
   recovery=start(operator,"begin;"+preserve(ids.race,decisions.race,hash)+"commit;");
   await waitBlocked(operator);
   // At this point recovery holds the owner lock and is waiting for the row.
   assert.equal(await sql("select exists(select from pg_locks l join pg_stat_activity a on a.pid=l.pid where a.application_name="+lit(operator)+" and l.locktype='advisory' and l.granted);"),'t');
  }finally{
   await releaseGate(writer);writerResult=await running;if(recovery)operatorResult=await recovery;
  }
  bad(writerResult,'40001','RM_HOLD_RETRY_CURRENT_OWNER');good(operatorResult);
  assert.equal(await ledger(ids.race),'1');assert.equal(await row(ids.race),initial[ids.race]);
  assert.equal(state(await project(a),ids.race),'held');
 });
 await check('C3A stale isolation, direct and indirect protection, no ordinary fallback or folder cascade',async()=>{
  const hash=await digest(ids.abort);
  await denied(()=>raw("begin isolation level repeatable read;"+preserve(ids.abort,randomUUID(),hash)+"commit;"),'40001','RM_HOLD_RETRY_CURRENT_OWNER');
  await denied(()=>raw("begin isolation level repeatable read;update public.roadmap_tasks set title='Snapshot edit' where id="+lit(ids.ordinaryA)+";commit;"),'40001','RM_HOLD_RETRY_CURRENT_OWNER');
  await denied(()=>raw("delete from public.roadmap_tasks where id="+lit(ids.root)+";"),'42501','RM_HOLD_TARGET_PROTECTED');
  await denied(()=>raw("update public.roadmap_tasks set tags='{}' where id="+lit(ids.held)+";"),'42501','RM_HOLD_TARGET_PROTECTED');
  await denied(()=>raw("insert into public.roadmap_task_resources(user_id,task_id,label,url) values("+[a.id,ids.held,'Blocked','https://example.invalid'].map(lit).join(',')+");"),'42501','RM_HOLD_TARGET_PROTECTED');
  await denied(()=>raw("insert into public.akatsuki_tasks(user_id,source_app,source_task_id,title) values("+[a.id,'rm','task:'+ids.held,'Blocked'].map(lit).join(',')+");"),'42501','RM_HOLD_TARGET_PROTECTED');
  await denied(()=>raw("insert into public.akatsuki_tasks(user_id,source_app,source_task_id,title) values("+[b.id,'rm','task:'+ids.held,'Foreign'].map(lit).join(',')+");"),'42501','RM_HOLD_INDIRECT_TARGET_UNAVAILABLE');
  for(const id of [ids.root,ids.held,ids.abort,ids.race,ids.ordinaryA])assert.equal(await row(id),initial[id]);
  assert.equal(await sql("select count(*) from public.roadmap_task_resources;"),'0');
  assert.equal(await sql("select count(*) from public.akatsuki_tasks;"),'0');
 });
 await check('C3A existing mirror gate blocks held owner; clean synthetic owner exact concurrent receive/ACK and R019 unaffected',async()=>{
  const addr={board_id:'fixture',item_key:'study:synthetic',sub_id:'one',opaque:{keep:'exact'}};
  const put=(owner,n)=>sql("insert into public.akatsuki_requests(seq,user_id,from_app,to_app,kind,src_addr,payload,idempotency_key) values("+[n,lit(owner),'\'wf\'','\'rm\'','\'task.upsert\'',json(addr),json({title:'Synthetic mirror',done:false}),lit('c3a-'+n)].join(',')+");");
  for(const owner of [a.id,b.id]){
   await sql("insert into ga_private.roadmap_mirror_access values("+lit(owner)+",true,'synthetic review');insert into ga_private.roadmap_hub_access values("+lit(owner)+",true,'synthetic review');");
  }
  await put(a.id,560001);await put(b.id,560002);
  const receive=(actor,n)=>actor.client.rpc('ga_roadmap_receive_task_event',{p_seq:n});
  const ack=(actor,n)=>actor.client.rpc('ga_roadmap_ack_task_event',{p_seq:n});
  denyApi(await receive(a,560001),'40001');
  assert.equal(await sql("select status from public.akatsuki_requests where seq=560001;"),'pending');
  assert.equal(await sql("select count(*) from ga_private.roadmap_mirror_pairs where auth_user_id="+lit(a.id)+";"),'0');
  const got=(await Promise.all([receive(b,560002),receive(b,560002)])).map(r=>data(r,'Exact checked receive'));
  assert.ok(got[0].task_id);assert.equal(got[0].task_id,got[1].task_id);
  const acks=(await Promise.all([ack(b,560002),ack(b,560002)])).map(r=>data(r,'Exact checked ACK'));
  assert.deepEqual(acks.map(r=>r.replayed).sort(),[false,true]);
  assert.equal(await sql("select count(*) from public.roadmap_tasks where user_id="+lit(b.id)+" and 'wf'=any(tags);"),'1');
  assert.equal(await sql("select count(*) from public.akatsuki_links where user_id="+lit(b.id)+" and a_app='wf' and b_app='rm';"),'1');
  await sql("insert into public.akatsuki_vocab(user_id,ns,id,schema) values("+[lit(a.id),"'enum'","'tts_voice'",json({values:{burmese:{default:'fixture-voice'}}})].join(',')+");");
  await sql("insert into public.akatsuki_requests(seq,user_id,from_app,to_app,kind,src_addr,payload,idempotency_key) values("+[560003,lit(a.id),"'scriptura'","'tts'","'audio.wanted'",json({id:'audio-fixture'}),json({lang:'burmese',pack:'fixture',rev:'1',items:[{key:'fixture-key',text:'Synthetic clip',kind:'word'}]}),"'c3a-audio'"].join(',')+");");
  assert.equal(await sql("select status from public.akatsuki_requests where seq=560003;"),'delivered');
  assert.equal(await sql("select status from public.akatsuki_audio where key='fixture-key';"),'wanted');assert.equal(await audioBinding(),binding);
  await sql("update ga_private.roadmap_hub_access set enabled=false;update ga_private.roadmap_mirror_access set enabled=false;");
  denyApi(await receive(b,560002),'42501');
  for(const id of [ids.root,ids.held,ids.abort,ids.race,ids.ordinaryA])assert.equal(await row(id),initial[id]);
  assert.equal((await project(a)).qualified,false);
 });
}
