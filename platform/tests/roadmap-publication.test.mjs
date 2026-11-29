import {test} from 'node:test';import assert from 'node:assert/strict';
import {writerFixture,enableWriters,writerApi,documentTarget,placeTarget,placeChange,id,access,users,readCandidate} from './roadmap-shared-writer-support.mjs';
const candidate=await readCandidate('26_roadmap_suggestion_publication.sql');
const banner={kind:'document',doc:'roadmap_now',path:'suggestion',key:''};
const native={board_id:'rm',item_key:'lang:root',sub_id:id(600)};
const mirror={board_id:'wf-board',item_key:'study:日本語/Elite',sub_id:'one',opaque:{keep:'exact'}};
const denied=(f,code='42501')=>assert.rejects(f,e=>e.code===code);
const api=(db,owner=users.a)=>{const {as}=access(db);return {
 read:()=>as(owner,'select ga_roadmap_publication_read() r').then(r=>r.rows[0].r),
 write:(rev,change,request=id(610))=>as(owner,'select ga_roadmap_publication_write($1,$2,$3) r',[rev,change,request]).then(r=>r.rows[0].r)
}};
async function fixture(work){
 const db=await writerFixture();try{
  await enableWriters(db);await db.exec(candidate);
  await db.exec("reset role");
  await db.query("insert into roadmap_tasks(id,user_id,title,tags) values($1,$2,'Native task','{}'),($3,$2,'Mirror 日本語',array['wf','lang']),($4,$5,'Foreign task','{}')",[id(600),users.a,id(601),id(602),users.b]);
  await db.query("insert into ga_private.roadmap_mirror_access values($1,true,'Synthetic mirror review') on conflict(auth_user_id) do update set enabled=true",[users.a]);
  await db.query("insert into ga_private.roadmap_mirror_pairs(auth_user_id,address_hash,address,task_id,project,last_seq,last_payload) values($1,md5($2::jsonb::text),$2,$3,'lang',1,'{}')",[users.a,mirror,id(601)]);
  await work(db,api(db));
 }finally{await db.close()}
}
async function enable(db,owner=users.a){await db.exec('reset role');await db.query("insert into ga_private.roadmap_publication_access values($1,true,'Synthetic publication review')",[owner])}
async function proposal(db,sid,taskId=id(601),address=mirror){
 await db.exec('reset role');
 const r=(await db.query("select title,updated_at::text stamp,(clock_timestamp()+interval '30 minutes')::text expiry from roadmap_tasks where id=$1",[taskId])).rows[0];
 return {op:'publish',replace_reason:null,suggestion:{id:sid,task:address,rm_task_id:taskId,task_updated_at:r.stamp,title:r.title,level:'attacker',ctx:{nested:{note:'Keep 日本語'}},tone_step:1,say:'Study now',until:r.expiry}};
}
async function evidence(db){
 await db.exec('reset role');
 const out={};
 for(const [table,order] of [['roadmap_tasks','id'],['roadmap_suggestions','id'],['roadmap_suggestion_answers','id'],['roadmap_study_sessions','id'],['akatsuki_state','user_id,doc,path,item_key'],['ga_private.roadmap_shared_receipts','auth_user_id,request_id'],['ga_private.roadmap_publication_receipts','auth_user_id,request_id']])
  out[table]=(await db.query("select coalesce(jsonb_agg(to_jsonb(t) order by "+order+"),'[]') r from "+table+" t")).rows[0].r;
 return out;
}
test('N4A default deny, exact external publication, native clear, and exact replay preserve history',async()=>fixture(async(db,a)=>{
 await denied(a.read);await denied(api(db,null).read);await enable(db);
 const first=await a.read(),change=await proposal(db,'external');
 const saved=await a.write(first.revision,change);assert.equal(saved.status,'saved');
 assert.equal(saved.current.suggestion.id,'external');assert.deepEqual(saved.current.banner.record.value.task,mirror);
 assert.equal(saved.current.banner.record.value.made_at,saved.current.suggestion.made_at);
 const before=await evidence(db);
 await denied(()=>a.write(saved.current.revision,{op:'clear',replace_reason:null},id(609)),'40001');
 await denied(()=>a.write(first.revision,{...change,suggestion:{...change.suggestion,say:'Changed'}},id(610)),'22023');
 assert.deepEqual(await evidence(db),before);
 await denied(()=>writerApi(db).write(banner,saved.current.banner.revision,{op:'remove'},id(611)));
 await denied(()=>access(db).as(users.a,'select ga_private.ga_roadmap_shared_write($1,$2,$3,$4)',[banner,saved.current.banner.revision,{op:'remove'},id(611)]));
 const next=await proposal(db,'native',id(600),native);next.replace_reason='not doable here';
 const n=await a.write(saved.current.revision,next,id(612));
 assert.equal(n.current.suggestion.id,'native');assert.ok(n.current.banner.record.deleted_at);
 assert.equal(n.current.banner.record.value.id,'external');
 const rows=(await evidence(db)).roadmap_suggestions;
 assert.equal(rows.find(r=>r.id==='external').answer,'skip');assert.equal(rows.find(r=>r.id==='external').missed,false);
 const old=await a.write(first.revision,change);
 assert.equal(old.replayed,true);assert.equal(old.applied_revision,saved.applied_revision);assert.deepEqual(old.current,n.current);
 assert.equal((await evidence(db)).roadmap_suggestions.length,2);
 const c=await a.write(n.current.revision,{op:'clear',replace_reason:null},id(613));assert.deepEqual(c.current,n.current);
 await denied(()=>api(db,users.b).read());
 await denied(()=>access(db).as(users.a,'select * from ga_private.roadmap_publication_receipts'));
}));
test('N4A coupled revision catches changed private row and changed banner, and exact task version/owner/pair checks fail closed',async()=>fixture(async(db,a)=>{
 await enable(db);const first=await a.read(),change=await proposal(db,'external');
 for(const bad of [
  {...change,suggestion:{...change.suggestion,task:{...mirror,opaque:{keep:'different'}}}},
  {...change,suggestion:{...change.suggestion,task_updated_at:'2020-01-01T00:00:00Z'}}
 ])
  await denied(()=>a.write(first.revision,bad),'40001');
 const foreign=await proposal(db,'foreign',id(602),{...native,sub_id:id(602)});await denied(()=>a.write(first.revision,foreign));
 const s=await a.write(first.revision,change);
 await db.exec("reset role;update roadmap_suggestions set done_at=now() where id='external'");
 const stale=await a.write(s.current.revision,{op:'clear',replace_reason:null},id(620));assert.equal(stale.status,'conflict');assert.ok(stale.current.suggestion.done_at);
 await db.exec("reset role;update akatsuki_state set value=value||'{\"legacy\":true}',updated_by='rm' where doc='roadmap_now'");
 const second=await a.write(stale.current.revision,{op:'clear',replace_reason:null},id(621));assert.equal(second.status,'conflict');
 const cleared=await a.write(second.current.revision,{op:'clear',replace_reason:null},id(622));assert.ok(cleared.current.banner.record.deleted_at);
 assert.ok(cleared.current.suggestion.done_at);
}));
test('N4A atomic receipt and banner failures roll back private row, original banner and receipts',async()=>fixture(async(db,a)=>{
 await enable(db);const first=await a.read(),change=await proposal(db,'external');
 for(const table of ['roadmap_suggestions','akatsuki_state','ga_private.roadmap_shared_receipts','ga_private.roadmap_publication_receipts']){
  await db.exec("reset role;create function fixture_publication_fail() returns trigger language plpgsql as $$begin return null;end$$;create trigger fixture_publication_fail before insert on "+table+" for each row execute function fixture_publication_fail()");
  const before=await evidence(db);await denied(()=>a.write(first.revision,change),'40001');assert.deepEqual(await evidence(db),before);
  await db.exec("reset role;drop trigger fixture_publication_fail on "+table+";drop function fixture_publication_fail()");
 }
 assert.equal((await a.write(first.revision,change)).status,'saved');
}));
test('N4A existing unknown banner cannot be silently replaced and revocation prevents original receipt replay',async()=>fixture(async(db,a)=>{
 await enable(db);const first=await a.read(),change=await proposal(db,'external');
 await db.exec("reset role;insert into akatsuki_state(user_id,doc,path,item_key,owner_app,updated_by,value) values('"+users.a+"','roadmap_now','suggestion','','rm','rm','{\"id\":\"unknown\"}')");
 const unknown=await a.read(),before=await evidence(db);await denied(()=>a.write(unknown.revision,change),'40001');assert.deepEqual(await evidence(db),before);
 await db.exec("reset role;delete from akatsuki_state where doc='roadmap_now'");
 const saved=await a.write(first.revision,change);
 await db.exec("reset role;update ga_private.roadmap_publication_access set enabled=false");
 await denied(()=>a.write(first.revision,change));
 await db.exec("reset role;update ga_private.roadmap_publication_access set enabled=true");
 assert.deepEqual((await a.write(first.revision,change)).current,saved.current);
}));
test('N4A installation drift refuses the candidate without moving the old shared writer',async()=>{
 const db=await writerFixture();try{
  await db.exec("alter function public.ga_roadmap_shared_write(jsonb,text,jsonb,uuid) set timezone='Asia/Tokyo'");
  await assert.rejects(()=>db.exec(candidate),/review candidate 23 shared writer/);await db.exec('rollback');
  assert.equal((await db.query("select to_regclass('ga_private.roadmap_publication_receipts')::text r")).rows[0].r,null);
  assert.ok((await db.query("select to_regprocedure('public.ga_roadmap_shared_write(jsonb,text,jsonb,uuid)')::text r")).rows[0].r);
 }finally{await db.close()}
});

test('N4A sync preserves private row and clocks; expired miss and exact known orphan banner can clear without resurrecting history',async()=>fixture(async(db,a)=>{
 await enable(db);
 const first=await a.read(),change=await proposal(db,'external');
 const saved=await a.write(first.revision,change);
 const sync=await a.write(saved.current.revision,{op:'sync'},id(630));
 assert.deepEqual(sync.current,saved.current);
 assert.equal((await evidence(db))['ga_private.roadmap_shared_receipts'].length,1);
 await db.exec("reset role;update roadmap_suggestions set until=now()-interval '1 minute' where id='external'");
 const expired=await a.read(),cleared=await a.write(expired.revision,{op:'clear',replace_reason:null},id(631));
 assert.equal(cleared.current.suggestion.missed,true);assert.ok(cleared.current.banner.record.deleted_at);
 const next=await proposal(db,'orphan-banner');
 const published=await a.write(cleared.current.revision,next,id(632));
 await db.exec("reset role;delete from roadmap_suggestions where id='orphan-banner'");
 const deleted=await a.read(),closed=await a.write(deleted.revision,{op:'clear',replace_reason:null},id(633));
 assert.ok(closed.current.banner.record.deleted_at);
 assert.equal(closed.current.banner.record.value.id,'orphan-banner');
 assert.equal((await evidence(db)).roadmap_suggestions.some(x=>x.id==='orphan-banner'),false);
 assert.deepEqual((await a.write(cleared.current.revision,next,id(632))).current,closed.current);
 assert.equal(published.current.suggestion.id,'orphan-banner');
 const tag=await writerApi(db).write({kind:'document',doc:'task_tags',path:'rm',key:'unrelated'},null,{op:'put',value:{keep:true}},id(634));
 assert.equal(tag.status,'saved');
}));
test('N4A a live started suggestion cannot be replaced or marked missed, and private gate/receipt state survives invalid input',async()=>fixture(async(db,a)=>{
 await enable(db);
 const first=await a.read(),saved=await a.write(first.revision,await proposal(db,'external'));
 await db.exec("reset role;update roadmap_suggestions set answer='start',answered_at=now(),answer_app='rm' where id='external'");
 const started=await a.read(),before=await evidence(db);
 const next=await proposal(db,'native',id(600),native);next.replace_reason='not enough time';
 await denied(()=>a.write(started.revision,next,id(640)),'40001');
 await denied(()=>a.write(started.revision,{op:'clear',replace_reason:'not doable here'},id(641)),'40001');
 await denied(()=>a.write(started.revision,{op:'clear',replace_reason:'invented'},id(642)),'22023');
 assert.deepEqual(await evidence(db),before);assert.equal(saved.current.suggestion.id,'external');
}));

test('N4A suggestion IDs share the answer contract UTF-8 byte limit without changing state on rejection',async()=>fixture(async(db,a)=>{
 await enable(db);
 const first=await a.read(),change=await proposal(db,'valid'),before=await evidence(db);
 for(const sid of ['', 'a'.repeat(201), '日'.repeat(67)]){
  await denied(()=>a.write(first.revision,{...change,suggestion:{...change.suggestion,id:sid}}),'22023');
  assert.deepEqual(await evidence(db),before);
 }
 const sid='日'.repeat(66)+'ab';assert.equal(Buffer.byteLength(sid,'utf8'),200);
 const saved=await a.write(first.revision,{...change,suggestion:{...change.suggestion,id:sid}});
 assert.equal(saved.current.suggestion.id,sid);assert.equal(saved.current.banner.record.value.id,sid);
}));

test('N4A first native publication creates a retained banner tombstone and replays without churn',async()=>fixture(async(db,a)=>{
 await enable(db);
 const first=await a.read();assert.equal(first.suggestion,null);assert.equal(first.banner.record,null);
 const change=await proposal(db,'native-first',id(600),native),saved=await a.write(first.revision,change);
 assert.equal(saved.current.suggestion.id,'native-first');assert.ok(saved.current.banner.record.deleted_at);
 const before=await evidence(db),replay=await a.write(first.revision,change);
 assert.equal(replay.replayed,true);assert.deepEqual(replay.current,saved.current);
 assert.deepEqual(await evidence(db),before);
}));

test('N4A shared writer relocation preserves task-tag and place edits and original receipt replay',async()=>{
 const db=await writerFixture();try{
  await enableWriters(db);
  const shared=writerApi(db),change={op:'put',value:{nested:{keep:'original'}}};
  const tag=await shared.write(documentTarget,null,change,id(650));
  const place=await shared.write(placeTarget,null,placeChange,id(651));
  await db.exec('reset role');await db.exec(candidate);
  const newerTag=await shared.write(documentTarget,tag.current.revision,{op:'put',value:{nested:{keep:'newer'}}},id(652));
  const newerPlace=await shared.write(placeTarget,place.current.revision,{op:'edit',patch:{label:'Reviewed cafe',aliases:['Cafe'],ord:3}},id(653));
  for(const [target,originalChange,request,original,current] of [
   [documentTarget,change,id(650),tag,newerTag.current],
   [placeTarget,placeChange,id(651),place,newerPlace.current]
  ]){
   const replay=await shared.write(target,null,originalChange,request);
   assert.equal(replay.replayed,true);assert.equal(replay.applied_revision,original.applied_revision);
   assert.deepEqual(replay.current,current);assert.deepEqual(await shared.read(target),current);
  }
 }finally{await db.close()}
});
