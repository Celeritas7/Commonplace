import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash,randomUUID} from 'node:crypto';
import {protocolFixture,readCandidate,access,users} from './roadmap-hub-protocol-support.mjs';
const file=n=>readFile(new URL(n,import.meta.url),'utf8');
const c1=await file('../acceptance/rm-a4d2c1-hold-prototype.sql');
const c2=await file('../acceptance/rm-a4d2c2-indirect-prototype.sql');
const audio=await file('./rm-a3b-audio-fixture.sql');
const reminders=await file('./rm-a3c-reminder-fixture.sql');
const blob=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
const root=async(db,q,args=[])=>{await db.exec('reset role');return Object.values((await db.query(q,args)).rows[0]??{})[0]};
const deny=f=>assert.rejects(f,e=>e.code==='42501');
const stale=f=>assert.rejects(f,e=>e.code==='40001');
const addr=id=>({board_id:'rm',item_key:'fixture:root',sub_id:id});
const tablePins=[
 ['17_roadmap_suggestion_delivery.sql','9a6362112b9d000fe7b7aa940d6372a5c3999042',['roadmap_answer_receipts']],
 ['20_roadmap_study_reports.sql','10aecbca5944d5049ed82dd6fa9295194698f969',['roadmap_study_report_receipts','roadmap_study_report_pairs']],
 ['22_roadmap_consumer_acknowledgements.sql','6078d5916603f34d5ca6c0903a339982e17447d9',['roadmap_consumer_received','roadmap_consumer_acknowledged']],
 ['26_roadmap_suggestion_publication.sql','d1e0a9bcb2529ae4b713a512e4da412239205473',['roadmap_publication_receipts']]
];
// Exact pinned DDL excerpts, not full checked RPCs; C3 must qualify the full chain.
async function extraTables(db){
 for(const [fileName,pin,names] of tablePins){
  const source=await readCandidate(fileName);assert.equal(blob(source),pin,fileName);
  for(const name of names){
   const matches=[...source.matchAll(new RegExp('^create table ga_private\\.'+name+'\\s*\\(','gm'))];
   assert.equal(matches.length,1,name+' must have exactly one pinned DDL definition');
   const start=matches[0].index,end=source.indexOf(';',start);
   assert.ok(end>start,name+' must have a complete DDL statement');
   await db.exec(source.slice(start,end+1));
   await db.exec('alter table ga_private.'+name+' enable row level security;revoke all on ga_private.'+name+' from public,anon,authenticated,service_role');
  }
 }
}
async function fixture(){
 const db=await protocolFixture();
 try{
  const candidate=await readCandidate('21b_roadmap_mirror_audio_compatibility.sql');
  assert.equal(blob(candidate),'7db520fbf97629ae2981243d2924e752517d8ab2');
  assert.equal(blob(c1),'83064b758bd81eb1c73e1b21a8efcca279d8d3e9');
  assert.equal(blob(reminders),'33752527e6d487361245b8c96c5a128f6e625f68');
  await db.exec(audio);await db.exec(candidate);await db.exec(reminders);await extraTables(db);
  return db;
 }catch(e){await db.close();throw e}
}
const tables=['public.roadmap_tasks','public.roadmap_comparisons','public.roadmap_comparison_items',
 'public.roadmap_suggestions','public.roadmap_suggestion_answers','public.akatsuki_tasks','public.akatsuki_broadcasts',
 'public.akatsuki_broadcast_rules','public.akatsuki_task_conditions','public.akatsuki_task_events',
 'public.akatsuki_state','public.akatsuki_requests','public.akatsuki_links','ga_private.roadmap_mirror_pairs',
 'ga_private.roadmap_done_requests','ga_private.roadmap_done_aliases','ga_private.roadmap_done_receipts',
 'ga_private.roadmap_study_report_receipts','ga_private.roadmap_study_report_pairs','ga_private.roadmap_answer_receipts',
 'ga_private.roadmap_consumer_received','ga_private.roadmap_consumer_acknowledged','ga_private.roadmap_publication_receipts'];
async function snapshot(db){const data={};for(const name of tables)data[name]=await root(db,"select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') from "+name+" t");return data}
const digest=(db,id)=>root(db,'select ga_private.rm_hold_digest(t) from public.roadmap_tasks t where id=$1',[id]);
const protect=async(db,id,owner=users.a)=>root(db,'select ga_private.rm_hold_preserve($1,$2,$3,$4,$5)',[owner,id,randomUUID(),await digest(db,id),'synthetic reviewed disposition']);
test('C2 exact indirect targets, old/new guards, receipt shapes, evidence and unrelated routes',async()=>{
 const db=await fixture();
 try{
  const held=randomUUID(),pending=randomUUID(),ordinary=randomUUID(),foreign=randomUUID(),nativeOnly=randomUUID(),reminderOnly=randomUUID(),receiptOnly=randomUUID(),catalogOnly=randomUUID();
  for(const [id,owner,tags] of [[held,users.a,['wf']],[pending,users.a,['wf']],[ordinary,users.a,[]],[foreign,users.b,[]],[nativeOnly,users.a,['wf']],[reminderOnly,users.a,['wf']],[receiptOnly,users.a,['wf']],[catalogOnly,users.a,['wf']]])
   await db.query("insert into public.roadmap_tasks(id,user_id,title,tags) values($1,$2,'Synthetic row',$3)",[id,owner,tags]);
  const cmp=randomUUID(),normalCmp=randomUUID(),item=randomUUID(),sid='fixture-held-reference',normalSid='fixture-ordinary',nativeSid='fixture-native-only',rem=randomUUID(),normalRem=randomUUID(),wfRem=randomUUID(),onlyRem=randomUUID();
  await db.query("insert into public.roadmap_comparisons(id,user_id,task_id,title) values($1,$2,$3,'Dependent'),($4,$2,$5,'Ordinary')",[cmp,users.a,pending,normalCmp,ordinary]);
  await db.query("insert into public.roadmap_comparison_items(id,user_id,comparison_id,name) values($1,$2,$3,'Original')",[item,users.a,cmp]);
  for(const [name,id,ref] of [[sid,pending,pending],[normalSid,ordinary,ordinary],[nativeSid,null,nativeOnly]])
   await db.query("insert into public.roadmap_suggestions(id,user_id,rm_task_id,task,title,say,until) values($1,$2,$3,$4,'Fixture','Fixture',now()+interval '1 hour')",[name,users.a,id,addr(ref)]);
  for(const [id,app,source] of [[rem,'rm','task:'+pending],[normalRem,'rm','task:'+ordinary],[wfRem,'wf','["fixture","study:fixture","source"]'],[onlyRem,'rm','task:'+reminderOnly.toUpperCase()]])
   await db.query("insert into public.akatsuki_tasks(id,user_id,source_app,source_task_id,title) values($1,$2,$3,$4,'Fixture')",[id,users.a,app,source]);
  const occurrence=randomUUID();
  await db.query("insert into public.akatsuki_broadcasts(id,user_id,task_id,title) values($1,$2,$3,'Original')",[occurrence,users.a,rem]);
  await db.query("insert into ga_private.roadmap_study_report_pairs(auth_user_id,task_id,day_key,last_seq,managed) values($1,$2,'2026-01-01',1,false)",[users.a,receiptOnly]);
  const event=(seq,kind,src,payload)=>root(db,"insert into public.akatsuki_requests(seq,user_id,from_app,to_app,kind,src_addr,payload,idempotency_key) values($1,$2,'jlpt','rm',$3,$4,$5,$6) returning seq",[seq,users.a,kind,src,payload,'fixture-'+seq]);
  await event(550001,'session.completed',{task_id:pending},{task_id:pending});
  await event(550002,'suggestion.answered',{suggestion_id:sid},{suggestion_id:sid});
  await db.exec("set rm_a4d2c.fixture='synthetic-only'");await db.exec(c1);await db.exec("reset rm_a4d2c.fixture");
  await assert.rejects(()=>db.exec(c2),/requires disposable C1 fixture/);await db.exec('rollback');
  const before=await snapshot(db);
  await db.exec("set rm_a4d2c.fixture='synthetic-only'");await db.exec(c2);
  assert.deepEqual(await snapshot(db),before);
  const catalog=await root(db,'select ga_private.rm_hold_c2_catalog()');
  assert.equal(catalog.length,19);assert.ok(catalog.every(r=>r.present&&r.row_guard&&r.truncate_guard));
  for(const id of [pending,nativeOnly,reminderOnly,receiptOnly])await stale(()=>protect(db,id));
  await root(db,"create table public.synthetic_unknown_fk(task_id uuid references public.roadmap_tasks(id))");
  assert.equal(await root(db,'select ga_private.rm_hold_c2_unknown_fk()'),true);await stale(()=>protect(db,catalogOnly));
  await root(db,'drop table public.synthetic_unknown_fk');
  await protect(db,held);assert.deepEqual(await snapshot(db),before);
  const reject=[
   ()=>root(db,"update public.roadmap_comparison_items set comparison_id=$1 where id=$2",[normalCmp,item]),
   ()=>root(db,"insert into public.roadmap_comparison_items(user_id,comparison_id,name) values($1,$2,'New')",[users.b,normalCmp]),
   ()=>root(db,"insert into public.roadmap_suggestion_answers(user_id,suggestion_id,from_app,action) values($1,$2,'wf','start')",[users.a,sid]),
   ()=>root(db,"insert into public.roadmap_suggestions(id,user_id,task,title,say,until) values('new-held',$1,$2,'Fixture','Fixture',now())",[users.a,addr(held.toUpperCase())]),
   ()=>root(db,"insert into public.roadmap_suggestions(id,user_id,rm_task_id,task,title,say,until) values('mixed',$1,$2,$3,'Fixture','Fixture',now())",[users.a,ordinary,addr(held)]),
   ()=>root(db,"insert into public.akatsuki_state(user_id,doc,path,owner_app,updated_by,value) values($1,'roadmap_now','suggestion','rm','rm',$2)",[users.a,{id:sid,task:addr(pending)}]),
   ()=>root(db,"update public.akatsuki_requests set status='delivered' where seq=550001"),
   ()=>root(db,"update public.akatsuki_requests set status='delivered' where seq=550002"),
   ()=>event(550003,'session.completed',{task_id:held},{taskId:held.toUpperCase()}),
   ()=>event(550004,'session.completed',{task_id:held},{task_id:ordinary}),
   ()=>event(550005,'session.completed',{task_id:foreign},{task_id:foreign}),
   ()=>root(db,"insert into public.akatsuki_tasks(user_id,source_app,source_task_id,title) values($1,'rm',$2,'New')",[users.a,'task:'+held]),
   ()=>root(db,"update public.akatsuki_tasks set source_app='wf',source_task_id='unrelated' where id=$1",[rem]),
   ()=>root(db,"update public.akatsuki_broadcasts set task_id=$1 where id=$2",[normalRem,occurrence]),
   ()=>root(db,"insert into public.akatsuki_broadcast_rules(user_id,task_id,title) values($1,$2,'Rule')",[users.a,rem]),
   ()=>root(db,"insert into public.akatsuki_task_conditions(user_id,task_id,mode,window_start,window_end) values($1,$2,'time','09:00','10:00')",[users.a,rem]),
   ()=>root(db,"insert into public.akatsuki_task_events(user_id,task_id,event_type) values($1,$2,'done')",[users.a,rem]),
   ()=>root(db,"insert into ga_private.roadmap_done_requests(auth_user_id,request_id,task_id,effect) values($1,$2,$3,'{}')",[users.a,randomUUID(),held]),
   ()=>root(db,"insert into ga_private.roadmap_study_report_receipts(auth_user_id,seq,task_id,day_key,event,outcome) values($1,550001,$2,'2026-01-01','{}','reported')",[users.a,held]),
   ()=>root(db,"insert into ga_private.roadmap_answer_receipts(auth_user_id,request_id,payload,outcome) values($1,$2,$3,'applied')",[users.a,randomUUID(),{suggestion_id:sid}]),
   ()=>root(db,"insert into ga_private.roadmap_consumer_received(auth_user_id,seq,evidence,outcome) values($1,550001,'{}','reported')",[users.a]),
   ()=>root(db,"insert into ga_private.roadmap_publication_receipts(auth_user_id,request_id,expected_revision,change,applied_revision) values($1,$2,'before',$3,'after')",[users.a,randomUUID(),{suggestion:{rm_task_id:held,task:addr(held)}}]),
   ()=>root(db,"truncate public.roadmap_comparison_items, public.roadmap_comparisons"),
   ()=>root(db,"truncate public.akatsuki_broadcasts")
  ];
  // A standalone item TRUNCATE is refused by the cyclic chosen-item FK
  // before BEFORE TRUNCATE triggers execute. Check this independently.
  await assert.rejects(()=>root(db,"truncate public.roadmap_comparison_items"),e=>e.code==='0A000'&&/foreign key constraint/i.test(e.message));
  // The explicit two-table statement satisfies the FK prerequisite so the
  // original strict 42501 assertion reaches the hold protection.
  for(const [index,fn] of reject.entries())await assert.rejects(fn,e=>e.code==='42501',`protected write case ${index+1}`);
  // Independently prove the new indirect truncate trigger raises its own
  // error, rather than merely relying on the existing C1 guard.
  await assert.rejects(()=>root(db,"truncate public.akatsuki_broadcasts"),e=>e.code==='42501'&&e.message.includes('RM_HOLD_INDIRECT_TRUNCATE_DENIED'));
  assert.deepEqual(await snapshot(db),before);
  await deny(()=>access(db).as(users.a,'select ga_private.rm_hold_c2_catalog()'));
  await root(db,"insert into public.roadmap_comparison_items(user_id,comparison_id,name) values($1,$2,'Ordinary')",[users.a,normalCmp]);
  await root(db,"insert into public.roadmap_suggestion_answers(user_id,suggestion_id,from_app,action) values($1,$2,'wf','start')",[users.a,normalSid]);
  await event(550006,'session.completed',{task_id:ordinary},{task_id:ordinary});
  await root(db,"insert into public.akatsuki_broadcasts(user_id,task_id,title) values($1,$2,'Independent WF reminder'),($1,$3,'Ordinary reminder')",[users.a,wfRem,normalRem]);
  await root(db,"insert into public.akatsuki_vocab(user_id,ns,id,schema) values($1,'enum','tts_voice',$2)",[users.a,{values:{burmese:{default:'fixture-voice'}}}]);
  await root(db,"insert into public.akatsuki_requests(seq,user_id,from_app,to_app,kind,src_addr,payload,idempotency_key) values(550007,$1,'scriptura','tts','audio.wanted','{}',$2,'c2-audio')",[users.a,{lang:'burmese',pack:'fixture',rev:'1',items:[{key:'fixture-key',text:'Synthetic clip',kind:'word'}]}]);
  assert.equal(await root(db,"select status from public.akatsuki_requests where seq=550007"),'delivered');
  assert.equal(await root(db,"select status from public.akatsuki_audio where key='fixture-key'"),'wanted');
  const projection=await Object.values((await access(db).as(users.a,'select ga_roadmap_recovery_hold_projection()')).rows[0])[0];
  assert.equal(projection.qualified,false);assert.equal(projection.records.find(r=>r.task_id===held).state,'held');
 }finally{await db.close()}
});
