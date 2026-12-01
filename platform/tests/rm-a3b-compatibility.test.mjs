import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash,randomUUID} from 'node:crypto';
import {protocolFixture,readCandidate,putEvent,address,access,users} from './roadmap-hub-protocol-support.mjs';

const original=await readCandidate('21_roadmap_hub_acknowledgements.sql');
const candidate=await readCandidate('21b_roadmap_mirror_audio_compatibility.sql');
const audio=await readFile(new URL('./rm-a3b-audio-fixture.sql',import.meta.url),'utf8');
const blob=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
const denied=work=>assert.rejects(work,e=>e.code==='42501');
const hold=work=>assert.rejects(work,e=>e.code==='40001');
const as=(db,owner,q,args=[])=>access(db).as(owner,q,args);
const scalar=async(db,owner,q,args=[])=>Object.values((await as(db,owner,q,args)).rows[0])[0];
const root=async(db,q,args=[])=>{await db.exec('reset role');return Object.values((await db.query(q,args)).rows[0])[0]};
const receive=(db,n,owner=users.a)=>scalar(db,owner,'select ga_roadmap_receive_task_event($1) r',[n]);
const ack=(db,n,owner=users.a)=>scalar(db,owner,'select ga_roadmap_ack_task_event($1) r',[n]);
const audioEvidence=db=>root(db,"select jsonb_build_object('trigger',pg_get_triggerdef(t.oid),'enabled',t.tgenabled,'routine',pg_get_functiondef(p.oid),'acl',p.proacl,'oid',p.oid) from pg_trigger t join pg_proc p on p.oid=t.tgfoid where t.tgrelid='public.akatsuki_requests'::regclass and t.tgname='akatsuki_audio_enqueue'");
const rows=async db=>{
 const out={};for(const table of ['roadmap_tasks','roadmap_study_sessions','roadmap_daily_logs','akatsuki_requests','akatsuki_links','akatsuki_cursors','akatsuki_audio','ga_private.roadmap_mirror_pairs','ga_private.roadmap_mirror_receipts'])
 out[table]=await root(db,"select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') from "+table+" t");
 return out;
};
async function fixture(){
 const db=await protocolFixture();
 try{await db.exec(audio);return db}catch(e){await db.close();throw e}
}
async function enroll(db){
 await db.exec('reset role');
 for(const owner of [users.a,users.b]){
  await db.query("insert into ga_private.roadmap_mirror_access values($1,true,'synthetic review')",[owner]);
  await db.query("insert into ga_private.roadmap_hub_access values($1,true,'synthetic review')",[owner]);
 }
}
async function enqueue(db,n,kind='audio.wanted'){
 await as(db,users.a,"insert into akatsuki_requests(seq,from_app,to_app,kind,src_addr,payload,idempotency_key) values($1,'scriptura','tts',$2,$3,$4,$5)",
 [n,kind,{id:'audio-'+n},{lang:'burmese',pack:'fixture',rev:'1',items:[{key:'fixture-key',text:'Synthetic clip',kind:'word'}]},'audio-'+n]);
}
test('RM-A3B retains candidate 21 and exact R019 source, audio enqueue and ready-clip reuse',async()=>{
 assert.equal(blob(original),'bf55b37caa914928981e80ad927397743f032012');
 // Prevent replacement-string dollar escaping from corrupting the helper.
 assert.match(candidate,/as \$existing_pair\$\n[\s\S]*?end \$existing_pair\$;/);
 assert.doesNotMatch(candidate,/\bas \$\s*\n|\bend \$;/);
 assert.equal(blob(audio),'7fa4477d9740ada271306e00ca8086f794da436d');
 const body=audio.split('create or replace function akatsuki_audio_enqueue() returns trigger\nlanguage plpgsql security definer set search_path = public, pg_temp as $$')[1].split('$$;')[0];
 assert.ok(candidate.includes('$r019body$'+body+'$r019body$'));
 const db=await fixture();try{
  await db.query("insert into akatsuki_vocab(user_id,ns,id,schema) values($1,'enum','tts_voice',$2)",[users.a,{values:{burmese:{default:'fixture-voice'}}}]);
  await enqueue(db,310001);
  const first=await root(db,"select to_jsonb(a) from akatsuki_audio a where key='fixture-key'");
  assert.equal(first.status,'wanted');assert.equal(first.user_id,users.a);assert.equal(first.req_seq,310001);
  assert.equal(await root(db,'select status from akatsuki_requests where seq=310001'),'delivered');
  const before=await rows(db),trigger=await audioEvidence(db);
  await assert.rejects(()=>db.exec(original),/review hub protocol baseline: akatsuki_requests/);await db.exec('rollback');
  assert.deepEqual(await rows(db),before);
  await db.exec(candidate);assert.deepEqual(await rows(db),before);assert.deepEqual(await audioEvidence(db),trigger);
  await db.exec("reset role;update akatsuki_audio set status='ready',v=1 where key='fixture-key'");
  const ready=await root(db,"select to_jsonb(a) from akatsuki_audio a where key='fixture-key'");
  await enqueue(db,310002);assert.equal(await root(db,'select status from akatsuki_requests where seq=310002'),'delivered');
  assert.deepEqual(await root(db,"select to_jsonb(a) from akatsuki_audio a where key='fixture-key'"),ready);
  await enqueue(db,310003,'fixture.other');assert.equal(await root(db,'select status from akatsuki_requests where seq=310003'),'pending');
  assert.deepEqual(await audioEvidence(db),trigger);
 }finally{await db.close()}
});
test('RM-A3B fences old mirror insertion and exact authoritative link before/after checked acknowledgement',async()=>{
 const db=await fixture();try{
  await putEvent(db,320001);await putEvent(db,320002,{title:'Other owner'},address,users.b);
  const ordinary=randomUUID();
  await as(db,users.a,"insert into roadmap_tasks(id,title,tags) values($1,'Ordinary task',array['dx'])",[ordinary]);
  const before=await rows(db);await db.exec(candidate);assert.deepEqual(await rows(db),before);
  await denied(()=>receive(db,320001));await enroll(db);await denied(()=>receive(db,320001,users.b));
  const oldInsert=()=>as(db,users.a,"insert into roadmap_tasks(title,kind,done,tags) values('Legacy mirror','task',false,array['wf','lang'])");
  await denied(oldInsert);
  const first=await receive(db,320001),second=await receive(db,320001);assert.equal(first.task_id,second.task_id);assert.equal(second.replayed,true);
  await denied(oldInsert);
  const pending=await rows(db);
  await denied(()=>as(db,users.a,"select akatsuki_ack('rm',320001,$1)",[{id:ordinary}]));
  await denied(()=>as(db,users.a,"insert into akatsuki_links(a_app,a_addr,b_app,b_addr,kind,seq) values('wf',$1,'rm',$2,'task.upsert',320001)",[address,{id:ordinary}]));
  await denied(()=>as(db,users.a,"update akatsuki_requests set status='delivered' where seq=320001"));
  assert.deepEqual(await rows(db),pending);
  const accepted=await ack(db,320001);assert.equal(accepted.outcome,'paired');
  const settled=await rows(db);
  assert.deepEqual(await ack(db,320001),{...accepted,replayed:true});
  await denied(()=>as(db,users.a,"select akatsuki_ack('rm',320001,$1)",[{id:ordinary}]));
  await denied(()=>as(db,users.a,"update akatsuki_links set b_addr=$1 where a_app='wf' and b_app='rm'",[{id:ordinary}]));
  await denied(()=>as(db,users.a,"delete from akatsuki_links where a_app='wf' and b_app='rm'"));
  await denied(()=>as(db,users.a,"select akatsuki_orphan('wf',$1)",[address]));
  await denied(()=>as(db,users.a,"update roadmap_tasks set tags=array['wf'] where id=$1",[ordinary]));
  await denied(()=>as(db,users.a,"update roadmap_tasks set title='Old callback' where id=$1",[first.task_id]));
  assert.deepEqual(await rows(db),settled);
  assert.equal(await root(db,"select count(*)::int from roadmap_tasks where user_id=$1 and 'wf'=any(tags)",[users.a]),1);
  assert.equal((await root(db,"select b_addr from akatsuki_links where user_id=$1 and a_app='wf' and b_app='rm'",[users.a])).id,first.task_id);
  assert.equal(await root(db,'select status from akatsuki_requests where seq=320002'),'pending');
  await as(db,users.a,"update roadmap_tasks set title='Edited ordinary' where id=$1",[ordinary]);
  assert.equal(await root(db,'select title from roadmap_tasks where id=$1',[ordinary]),'Edited ordinary');
  await as(db,users.a,"insert into akatsuki_requests(seq,from_app,to_app,kind,src_addr,payload,idempotency_key) values(320003,'wf','other','task.upsert','{}','{}','other-route')");
  await as(db,users.a,"select akatsuki_ack('other',320003,'{\"id\":\"other\"}')");
  assert.equal(await root(db,'select status from akatsuki_requests where seq=320003'),'delivered');
  await as(db,users.a,"insert into akatsuki_requests(seq,from_app,to_app,kind,src_addr,payload,idempotency_key) values(320004,'wf','rm','task.upsert',$1,$2,'fresh-source')",[address,{title:'New source'}]);
  await denied(()=>as(db,users.a,"insert into akatsuki_requests(seq,from_app,to_app,kind,src_addr,payload,idempotency_key,status) values(320005,'wf','rm','task.upsert',$1,$2,'pre-ack','delivered')",[address,{title:'Bad'}]));
  assert.equal((await receive(db,320004)).task_id,first.task_id);assert.equal((await ack(db,320004)).outcome,'paired');
  await db.exec('reset role');await db.query('update ga_private.roadmap_hub_access set enabled=false where auth_user_id=$1',[users.a]);
  await denied(()=>receive(db,320004));await denied(oldInsert);
 }finally{await db.close()}
});
test('RM-A3B existing link without reviewed pair holds before any task insertion',async()=>{
 const db=await fixture();try{
  const existing=randomUUID();await as(db,users.a,"insert into roadmap_tasks(id,title,tags) values($1,'Existing target',array['lang'])",[existing]);
  await putEvent(db,330001);await as(db,users.a,"insert into akatsuki_links(a_app,a_addr,b_app,b_addr,kind,seq) values('wf',$1,'rm',$2,'task.upsert',330000)",[address,{id:existing}]);
  const before=await rows(db);await db.exec(candidate);await enroll(db);
  await hold(()=>receive(db,330001));assert.deepEqual(await rows(db),before);
  assert.equal(await root(db,'select count(*)::int from ga_private.roadmap_hub_received'),0);
 }finally{await db.close()}
});
test('RM-A3B refuses disabled, modified, missing or extra audio trigger state atomically',async()=>{
 const db=await fixture();try{
  for(const [change,undo] of [
   ['alter table akatsuki_requests disable trigger akatsuki_audio_enqueue','alter table akatsuki_requests enable trigger akatsuki_audio_enqueue'],
   ["alter function public.akatsuki_audio_enqueue() set search_path=''","alter function public.akatsuki_audio_enqueue() set search_path=public,pg_temp"],
   ['create trigger extra_audio after insert on akatsuki_requests for each row execute function akatsuki_audio_enqueue()','drop trigger extra_audio on akatsuki_requests'],
   ['drop trigger akatsuki_audio_enqueue on akatsuki_requests',"create trigger akatsuki_audio_enqueue after insert on akatsuki_requests for each row when (new.kind = 'audio.wanted') execute function akatsuki_audio_enqueue()"]
  ]){
   await db.exec('reset role');await db.exec(change);const before=await rows(db);
   await assert.rejects(()=>db.exec(candidate),/review RM-A3B exact R019 audio trigger/);await db.exec('rollback');
   assert.deepEqual(await rows(db),before);
   assert.equal(await root(db,"select to_regclass('ga_private.roadmap_hub_access') is null"),true);await db.exec(undo);
  }
  await db.exec(candidate);
  assert.equal(await root(db,"select count(*)::int from pg_trigger where tgrelid='public.akatsuki_requests'::regclass and tgname='akatsuki_audio_enqueue'"),1);
 }finally{await db.close()}
});
