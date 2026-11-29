import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import {readFile} from 'node:fs/promises';
// Called only by the guarded disposable local Auth/Postgres runner.
export async function roadmapPublicationAcceptance({a,b,sql,check,data,denied,pause}){
 const actor=b,task=randomUUID(),mirrorTask=randomUUID(),sid='synthetic-n4-'+randomUUID();
 const address={board_id:'wf-board',item_key:'study:日本語/Elite',sub_id:'one',opaque:{keep:'exact'}};
 const native={board_id:'rm',item_key:'lang:root',sub_id:task},target={kind:'document',doc:'roadmap_now',path:'suggestion',key:''};
 const lit=x=>"'"+String(typeof x==='object'?JSON.stringify(x):x).replaceAll("'","''")+"'";
 const read=(owner=actor)=>owner.client.rpc('ga_roadmap_publication_read');
 const write=(revision,change,id=randomUUID())=>actor.client.rpc('ga_roadmap_publication_write',{p_expected_revision:revision,p_change:change,p_request_id:id});
 const evidence=()=>sql("select jsonb_build_object('suggestions',(select coalesce(jsonb_agg(to_jsonb(s) order by id),'[]') from roadmap_suggestions s where user_id='"+actor.id+"'),'state',(select to_jsonb(r) from akatsuki_state r where user_id='"+actor.id+"' and doc='roadmap_now' and path='suggestion' and item_key=''),'receipts',(select coalesce(jsonb_agg(to_jsonb(r) order by request_id),'[]') from ga_private.roadmap_publication_receipts r where auth_user_id='"+actor.id+"'),'shared_receipts',(select coalesce(jsonb_agg(to_jsonb(r) order by request_id),'[]') from ga_private.roadmap_shared_receipts r where auth_user_id='"+actor.id+"'))");
 async function proposed(id,taskId,addr){
  const t=JSON.parse(await sql("select jsonb_build_object('title',title,'stamp',updated_at,'expiry',clock_timestamp()+interval '30 minutes') from roadmap_tasks where id='"+taskId+"'"));
  return {op:'publish',replace_reason:null,suggestion:{id,task:addr,rm_task_id:taskId,task_updated_at:t.stamp,title:t.title,level:'attacker',ctx:{note:'Keep 日本語'},tone_step:1,say:'Synthetic suggestion',until:t.expiry}};
 }
 let first,saved,change,request=randomUUID();
 await check('Coupled suggestion publication denies by default and commits one private row and exact banner under concurrent retries',async()=>{
  await sql(await readFile(new URL('../operations/general-apps/26_roadmap_suggestion_publication.sql',import.meta.url),'utf8'));
  let ready=false;for(let n=0;n<30;n++){if((await read()).error?.code==='42501'){ready=true;break}await pause(100)}assert.ok(ready);
  await sql("insert into ga_private.roadmap_publication_access values('"+actor.id+"',true,'Synthetic publication review');insert into ga_private.roadmap_shared_access values('"+actor.id+"','document','roadmap_now','suggestion',true,'Synthetic publication review') on conflict(auth_user_id,kind,doc,path) do update set enabled=true;"+
   "insert into ga_private.roadmap_mirror_access values('"+actor.id+"',true,'Synthetic mirror review') on conflict(auth_user_id) do update set enabled=true;"+
   "insert into roadmap_tasks(id,user_id,title,tags) values('"+task+"','"+actor.id+"','Synthetic native','{}'),('"+mirrorTask+"','"+actor.id+"','Synthetic mirror',array['wf','lang']);"+
   "insert into roadmap_suggestions(id,user_id,task,title,say,until,missed) values("+lit(sid+'-baseline')+",'"+actor.id+"','{}','Synthetic historical baseline','Keep',clock_timestamp()-interval '1 minute',true);"+
   "insert into ga_private.roadmap_mirror_pairs(auth_user_id,address_hash,address,task_id,project,last_seq,last_payload) values('"+actor.id+"',md5("+lit(address)+"::jsonb::text),"+lit(address)+",'"+mirrorTask+"','lang',1,'{}')");
  denied(await read(a),'Foreign owner without publication gate');
  first=data(await read(),'Reviewed publication');change=await proposed(sid,mirrorTask,address);
  // The fresh synthetic baseline leaves earlier acceptance history untouched.
  assert.equal(first.suggestion.id,sid+'-baseline');assert.equal(first.suggestion.missed,true);
  const both=await Promise.all([write(first.revision,change,request),write(first.revision,change,request)]);
  assert.deepEqual(both.map(x=>data(x,'Coupled retry').replayed).sort(),[false,true]);saved=data(both[0],'Coupled publication');
  assert.equal(saved.current.suggestion.id,sid);assert.deepEqual(saved.current.banner.record.value.task,address);
  assert.equal(saved.current.banner.record.value.made_at,saved.current.suggestion.made_at);
  assert.equal(await sql("select count(*) from roadmap_suggestions where id="+lit(sid)),'1');
  denied(await actor.client.rpc('ga_roadmap_shared_write',{p_target:target,p_expected_revision:saved.current.banner.revision,p_change:{op:'remove'},p_request_id:randomUUID()}),'Generic banner write denied');
 });
 await check('Coupled publication preserves original row and banner when receipt fails; native replacement tombstones banner atomically',async()=>{
  const next=await proposed(sid+'-native',task,native);next.replace_reason='not enough time';
  const id=randomUUID(),before=await evidence();
  await sql('create function fixture_publication_receipt_fail() returns trigger language plpgsql as $$begin return null;end$$;create trigger fixture_publication_receipt_fail before insert on ga_private.roadmap_publication_receipts for each row execute function fixture_publication_receipt_fail()');
  denied(await write(saved.current.revision,next,id),'Publication rollback','40001');assert.equal(await evidence(),before);
  await sql('drop trigger fixture_publication_receipt_fail on ga_private.roadmap_publication_receipts;drop function fixture_publication_receipt_fail()');
  const n=data(await write(saved.current.revision,next,id),'Native replacement');
  assert.equal(n.current.suggestion.id,sid+'-native');assert.ok(n.current.banner.record.deleted_at);
  assert.equal(await sql("select answer from roadmap_suggestions where id="+lit(sid)),'skip');
  const replay=data(await write(first.revision,change,request),'Original exact publication replay');assert.equal(replay.replayed,true);assert.deepEqual(replay.current,n.current);
  const stale=data(await write(saved.current.revision,{op:'clear',replace_reason:null}),'Old clear');assert.equal(stale.status,'conflict');
  assert.deepEqual(stale.current,n.current);
  await sql("update ga_private.roadmap_publication_access set enabled=false where auth_user_id='"+actor.id+"'");
  denied(await write(first.revision,change,request),'Revoked replay');
 });
 await check('Competing coupled publications save one suggestion and return the winning state to the stale request',async()=>{
  await sql("update ga_private.roadmap_publication_access set enabled=true where auth_user_id='"+actor.id+"'");
  const current=data(await read(),'Current publication');
  const left=await proposed(sid+'-race-left',task,native),right=await proposed(sid+'-race-right',task,native);
  left.replace_reason=right.replace_reason='not enough time';
  const requests=[randomUUID(),randomUUID()],changes=[left,right];
  const results=await Promise.all(changes.map((c,i)=>write(current.revision,c,requests[i])));
  const outcomes=results.map(r=>data(r,'Competing publication'));
  assert.deepEqual(outcomes.map(r=>r.status).sort(),['conflict','saved']);
  const winner=outcomes.findIndex(r=>r.status==='saved'),loser=1-winner;
  assert.deepEqual(outcomes[loser].current,outcomes[winner].current);
  assert.equal(outcomes[winner].current.suggestion.id,changes[winner].suggestion.id);
  assert.equal(await sql("select count(*) from roadmap_suggestions where id in ("+lit(left.suggestion.id)+","+lit(right.suggestion.id)+")"),'1');
  assert.equal(await sql("select count(*) from ga_private.roadmap_publication_receipts where auth_user_id='"+actor.id+"' and request_id='"+requests[loser]+"'"),'0');
  assert.deepEqual(data(await read(),'Winning publication'),outcomes[winner].current);
  await sql("update ga_private.roadmap_publication_access set enabled=false where auth_user_id='"+actor.id+"'");
 });
}
