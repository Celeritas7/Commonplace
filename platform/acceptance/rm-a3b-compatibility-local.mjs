// Fresh guarded runner-local Supabase only. No hosted credentials or TTS calls.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {legacyFixture} from '../tests/shared-access-fixture.mjs';
const candidate=name=>readFile(new URL('../operations/general-apps/'+name,import.meta.url),'utf8');
const fixture=name=>readFile(new URL('../tests/'+name,import.meta.url),'utf8');
const lit=x=>"'"+String(x).replaceAll("'","''")+"'";
const json=x=>lit(JSON.stringify(x))+'::jsonb';
export async function rmA3bCompatibilityAcceptance({actors,sql,check,client,data,pause}){
 const [a,b]=actors;
 const addr={board_id:'synthetic-board',item_key:'study:日本語',sub_id:'mirror',opaque:{keep:'exact'}};
 const legacyAddr={...addr,sub_id:'unreviewed'};
 const receive=(actor,n)=>actor.client.rpc('ga_roadmap_receive_task_event',{p_seq:n});
 const ack=(actor,n)=>actor.client.rpc('ga_roadmap_ack_task_event',{p_seq:n});
 const deny=(r,code='42501')=>{assert.equal(r.error?.code,code,JSON.stringify(r.error));assert.equal(r.data,null)};
 const rows=()=>sql("select jsonb_build_object('tasks',(select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]') from roadmap_tasks t),'links',(select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]') from akatsuki_links t),'requests',(select coalesce(jsonb_agg(to_jsonb(t) order by seq),'[]') from akatsuki_requests t),'cursors',(select coalesce(jsonb_agg(to_jsonb(t) order by user_id,app),'[]') from akatsuki_cursors t),'audio',(select coalesce(jsonb_agg(to_jsonb(t) order by lang,key),'[]') from akatsuki_audio t),'pairs',(select coalesce(jsonb_agg(to_jsonb(t) order by auth_user_id,address_hash),'[]') from ga_private.roadmap_mirror_pairs t),'receipts',(select coalesce(jsonb_agg(to_jsonb(t) order by auth_user_id,seq),'[]') from ga_private.roadmap_mirror_receipts t))");
 const evidence=()=>sql("select jsonb_build_object('binding',pg_get_triggerdef(t.oid),'enabled',t.tgenabled,'function',pg_get_functiondef(p.oid),'acl',p.proacl,'oid',p.oid) from pg_trigger t join pg_proc p on p.oid=t.tgfoid where t.tgrelid='public.akatsuki_requests'::regclass and t.tgname='akatsuki_audio_enqueue'");
 const put=(owner,n,address,payload={title:'Checked mirror',done:false})=>sql("insert into akatsuki_requests(seq,user_id,from_app,to_app,kind,src_addr,payload,idempotency_key) values("+[n,lit(owner.id),"'wf'","'rm'","'task.upsert'",json(address),json(payload),lit('rm-a3b-'+n)].join(',')+")");
 const oldTask=randomUUID(),ordinary=randomUUID(),n=340001,other=340002,legacy=340003;
 let saved,trigger;
 const oldInsert=()=>a.client.from('roadmap_tasks').insert({title:'Stale legacy mirror',kind:'task',done:false,tags:['wf','lang']}).select('id').single();
 await check('RM-A3B real disposable preflight and alternative preserve R019, rows and ACLs',async()=>{
  await sql(legacyFixture);
  for(const name of ['roadmap-session-fixture.sql','roadmap-records-fixture.sql','roadmap-hub-fixture.sql','roadmap-hub-protocol-fixture.sql','rm-a3b-audio-fixture.sql'])await sql(await fixture(name));
  for(const name of ['01_access_foundation.sql','03_roadmap_session_owner.sql','09_roadmap_record_ownership.sql','15_roadmap_task_creation.sql','18_roadmap_mirror_delivery.sql','19_roadmap_completion_replies.sql'])await sql(await candidate(name));
  await sql("insert into roadmap_tasks(id,user_id,title,tags) values("+[lit(ordinary),lit(a.id),"'Personal task'","array['dx']"].join(',')+"),("+[lit(oldTask),lit(b.id),"'Existing unreviewed target'","array['lang']"].join(',')+");");
  await put(a,n,addr);await put(b,other,addr);await put(b,legacy,legacyAddr);
  await sql("insert into akatsuki_links(user_id,a_app,a_addr,b_app,b_addr,kind,seq) values("+[lit(b.id),"'wf'",json(legacyAddr),"'rm'",json({id:oldTask}),"'task.upsert'",legacy-1].join(',')+")");
  await sql("insert into akatsuki_vocab(user_id,ns,id,schema) values("+[lit(a.id),"'enum'","'tts_voice'",json({values:{burmese:{default:'fixture-voice'}}})].join(',')+")");
  const before=await rows();trigger=await evidence();
  const acl=()=>sql("select coalesce(jsonb_agg(jsonb_build_array(c.oid,c.relacl) order by c.oid),'[]') from pg_class c where c.oid in ('roadmap_tasks'::regclass,'akatsuki_requests'::regclass,'akatsuki_links'::regclass,'akatsuki_cursors'::regclass)");
  const beforeAcl=await acl();
  await assert.rejects(async()=>sql(await candidate('21_roadmap_hub_acknowledgements.sql')),/review hub protocol baseline: akatsuki_requests/);
  await sql(await candidate('21b_roadmap_mirror_audio_compatibility.sql'));
  assert.equal(await rows(),before);assert.equal(await acl(),beforeAcl);assert.equal(await evidence(),trigger);
  await sql("notify pgrst,'reload schema'");
  let gate;for(let i=0;i<30;i++){gate=await receive(a,n);if(gate.error?.code==='42501')break;await pause(100)}
  deny(gate);const unsigned=await client().rpc('ga_roadmap_receive_task_event',{p_seq:n});assert.ok(unsigned.error&&unsigned.data===null);
  await sql("insert into ga_private.roadmap_mirror_access values("+lit(a.id)+",true,'Synthetic review'),("+lit(b.id)+",true,'Synthetic review');insert into ga_private.roadmap_hub_access values("+lit(a.id)+",true,'Synthetic review'),("+lit(b.id)+",true,'Synthetic review')");
 });
 await check('RM-A3B real signed mixed generation: concurrent receives, old insertion/ack, direct links and immutable replay',async()=>{
  deny(await receive(b,n));const before=await rows();deny(await oldInsert());assert.equal(await rows(),before);
  const [one,two,old]=await Promise.all([receive(a,n),receive(a,n),oldInsert()]);
  deny(old);const first=data(one,'Checked receive A'),second=data(two,'Checked receive B');assert.equal(first.task_id,second.task_id);assert.ok(first.task_id);
  assert.equal(await sql("select count(*) from roadmap_tasks where user_id="+lit(a.id)+" and 'wf'=any(tags)"),'1');
  const pending=await rows();
  deny(await a.client.rpc('akatsuki_ack',{p_app:'rm',p_seq:n,p_b_addr:{id:ordinary}}));
  deny(await a.client.from('akatsuki_links').insert({a_app:'wf',a_addr:addr,b_app:'rm',b_addr:{id:ordinary},kind:'task.upsert',seq:n}));
  deny(await a.client.from('akatsuki_requests').update({status:'delivered'}).eq('seq',n));
  assert.equal(await rows(),pending);
  const results=(await Promise.all([ack(a,n),ack(a,n)])).map(r=>data(r,'Checked acknowledgement'));
  assert.deepEqual(results.map(x=>x.replayed).sort(),[false,true]);saved=results.find(x=>!x.replayed);assert.equal(saved.outcome,'paired');
  const retained=await rows();
  deny(await oldInsert());deny(await a.client.rpc('akatsuki_ack',{p_app:'rm',p_seq:n,p_b_addr:{id:ordinary}}));
  deny(await a.client.from('akatsuki_links').update({b_addr:{id:ordinary}}).eq('a_app','wf').eq('b_app','rm'));
  deny(await a.client.from('akatsuki_links').delete().eq('a_app','wf').eq('b_app','rm'));
  deny(await a.client.rpc('akatsuki_orphan',{p_a_app:'wf',p_a_addr:addr}));
  deny(await a.client.from('roadmap_tasks').update({tags:['wf']}).eq('id',ordinary));
  assert.deepEqual(data(await ack(a,n),'Original checked receipt'),{...saved,replayed:true});assert.equal(await rows(),retained);
  assert.equal(await sql("select b_addr->>'id' from akatsuki_links where user_id="+lit(a.id)+" and a_app='wf' and b_app='rm'"),first.task_id);
  assert.equal(await sql("select status from akatsuki_requests where seq="+other),'pending');
  const beforeHold=await rows();deny(await receive(b,legacy),'40001');assert.equal(await rows(),beforeHold);
 });
 await check('RM-A3B real source publication, audio enqueue, ordinary tasks and unrelated legacy consumer remain compatible',async()=>{
  const edit=data(await a.client.from('roadmap_tasks').update({title:'Edited personal'}).eq('id',ordinary).select('id,title').single(),'Ordinary edit');assert.equal(edit.title,'Edited personal');
  const newer=data(await a.client.from('akatsuki_requests').insert({seq:340004,from_app:'wf',to_app:'rm',kind:'task.upsert',src_addr:addr,payload:{title:'Newer mirror'},idempotency_key:'rm-a3b-newer'}).select('seq').single(),'Pristine WF publication');
  const next=data(await receive(a,newer.seq),'New exact event');assert.equal(await sql("select b_addr->>'id' from akatsuki_links where user_id="+lit(a.id)+" and a_app='wf' and b_app='rm'"),next.task_id);
  assert.equal(data(await ack(a,newer.seq),'New checked acknowledgement').outcome,'paired');
  deny(await a.client.from('akatsuki_requests').insert({seq:340005,from_app:'wf',to_app:'rm',kind:'task.upsert',src_addr:addr,payload:{title:'Wrong'},status:'delivered',idempotency_key:'rm-a3b-pre-ack'}));
  const o=data(await a.client.from('akatsuki_requests').insert({seq:340006,from_app:'wf',to_app:'other',kind:'task.upsert',src_addr:{id:'other'},payload:{title:'Other'},idempotency_key:'rm-a3b-other'}).select('seq').single(),'Other publication');
  assert.equal((await a.client.rpc('akatsuki_ack',{p_app:'other',p_seq:o.seq,p_b_addr:{id:'other-target'}})).error,null);
  assert.equal(await sql('select status from akatsuki_requests where seq=340006'),'delivered');
  const audio=seq=>a.client.from('akatsuki_requests').insert({seq,from_app:'scriptura',to_app:'tts',kind:'audio.wanted',src_addr:{id:'audio-'+seq},payload:{lang:'burmese',pack:'fixture',rev:'1',items:[{key:'fixture-key',text:'Synthetic clip',kind:'word'}]},idempotency_key:'rm-a3b-audio-'+seq});
  assert.equal((await audio(340007)).error,null);assert.equal(await sql('select status from akatsuki_requests where seq=340007'),'delivered');
  assert.equal(await sql("select status from akatsuki_audio where lang='burmese' and key='fixture-key'"),'wanted');
  await sql("update akatsuki_audio set status='ready',v=1 where lang='burmese' and key='fixture-key'");
  const ready=await sql("select to_jsonb(t) from akatsuki_audio t where key='fixture-key'");
  assert.equal((await audio(340008)).error,null);assert.equal(await sql('select status from akatsuki_requests where seq=340008'),'delivered');
  assert.equal(await sql("select to_jsonb(t) from akatsuki_audio t where key='fixture-key'"),ready);assert.equal(await evidence(),trigger);
  for(const table of ['roadmap_tasks','akatsuki_requests','akatsuki_links','akatsuki_cursors'])
   if(await sql("select has_table_privilege('authenticated',"+lit('public.'+table)+",'TRUNCATE')")==='t')
    await assert.rejects(()=>sql("begin;set local role authenticated;truncate public."+table+(table==='roadmap_tasks'?' cascade':'')+";rollback;"),/RM-A3B protected table cannot be truncated/);
  await sql("update ga_private.roadmap_hub_access set enabled=false where auth_user_id="+lit(a.id));
  const retained=await rows();deny(await receive(a,n));deny(await oldInsert());assert.equal(await rows(),retained);
 });
}
