// Called only by the guarded disposable full-stack runner after N9.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {assertSharedEvidenceUnchanged} from './acceptance-evidence.mjs';
const lit=x=>"'"+String(typeof x==='object'?JSON.stringify(x):x).replaceAll("'","''")+"'";
const expected=(seq,kind,outcome,replayed=false)=>({seq,kind,status:'delivered',outcome,replayed});
export async function exactConsumerAcceptance({actors,legacyActor,sql,check,data,client,withBlockedWriter}){
 const [a,b]=actors,day='2026-11-30',task=randomUUID(),sid='c4r-'+randomUUID();
 const answer=(actor,seq,req=randomUUID(),d=day)=>actor.client.rpc('ga_roadmap_receive_suggestion_event',{p_seq:seq,p_request_id:req,p_day_key:d});
 const study=(actor,seq)=>actor.client.rpc('ga_roadmap_receive_study_event',{p_seq:seq});
 const ack=(actor,seq)=>actor.client.rpc('ga_roadmap_ack_consumer_event',{p_seq:seq});
 const status=(actor,seq)=>actor.client.rpc('ga_roadmap_consumer_status',{p_seq:seq});
 const deny=(r,code='40001')=>{assert.equal(r.error?.code,code);assert.equal(r.data,null);};
 const clock=()=>sql("select jsonb_build_object('last_value',last_value,'is_called',is_called) from akatsuki_seq");
 const evidence=(legacy=false)=>sql("select jsonb_build_object("+
  [['akatsuki_requests','seq'],['akatsuki_links','id'],['akatsuki_cursors','user_id,app'],['roadmap_suggestions','id'],['roadmap_suggestion_answers','id'],['roadmap_study_sessions','id'],
   ['ga_private.roadmap_consumer_access','auth_user_id,from_app,kind'],['ga_private.roadmap_consumer_received','auth_user_id,seq'],['ga_private.roadmap_consumer_acknowledged','auth_user_id,seq'],
   ['ga_private.roadmap_answer_receipts','auth_user_id,request_id'],['ga_private.roadmap_study_report_receipts','auth_user_id,seq']].map(([t,order])=>lit(t)+",(select coalesce(jsonb_agg(to_jsonb(r)"+(legacy&&t.endsWith('consumer_received')?"-'normalized'":"")+" order by "+order+"),'[]') from "+t+" r)").join(',')+
  ",'clock',(select jsonb_build_object('last_value',last_value,'is_called',is_called) from akatsuki_seq))");
 const insert=async(owner,from,kind,address,payload,key,to='rm',srcClock=null)=>{
  const n=await sql("with i as (insert into akatsuki_requests(user_id,from_app,to_app,kind,src_addr,src_clock,payload,idempotency_key) values("+
   [lit(owner.id),lit(from),lit(to),lit(kind),lit(address),srcClock===null?'null':lit(srcClock),lit(payload),lit(key)].join(',')+") returning seq) select seq from i");
  assert.match(n,/^[1-9][0-9]*$/);return Number(n);
 };
 const row=async seq=>JSON.parse(await sql("select to_jsonb(r) from akatsuki_requests r where seq="+seq));
 const putStudy=(d,duration)=>insert(a,'jlpt','session.completed',{task_id:task,day_key:d},{task_id:task,day_key:d,duration,mode:'goi',source:'japanese-study-app-advanced'},'jlpt:session:'+randomUUID());
 let seq,receive,req,high;
 await check('C4-R-A exact installation preserves candidate-22 receipt and public reply history; no retroactive conversion',async()=>{
  const old=JSON.parse(await sql("select to_jsonb(r) from ga_private.roadmap_consumer_acknowledged r where auth_user_id="+lit(legacyActor.id)+" and seq=22000010"));
  assert.ok(old.result.reply_seq>0);assert.equal((await row(22000010)).reply.request_seq,22000010);
  const before=await evidence(true);
  await sql(await readFile(new URL('../operations/general-apps/37_roadmap_exact_no_reply.sql',import.meta.url),'utf8'));
  assertSharedEvidenceUnchanged(before,await evidence(true),'C4-R preserves historical evidence');
  deny(await ack(legacyActor,22000010));deny(await status(legacyActor,22000010));
  assertSharedEvidenceUnchanged(before,await evidence(true),'C4-R holds historical reply-bearing proof');
 });
 await check('C4-R-A real original suggestion event returns first committed logical day and exact no-reply acknowledgement',async()=>{
  await sql("insert into roadmap_tasks(id,user_id,title) values("+lit(task)+","+lit(a.id)+",'C4-R study');"+
   "insert into roadmap_suggestions(id,user_id,rm_task_id,task,title,say,until) values("+[lit(sid),lit(a.id),lit(task),lit({board_id:'wf',item_key:'study:日本語',sub_id:'one',opaque:{keep:'exact'}}),lit('C4-R task'),lit('Study'),'now()+interval \'1 day\''].join(',')+");"+
   "insert into akatsuki_vocab(user_id,ns,id,schema) values "+[
    ['kind','suggestion.answered',{required:['suggestion_id','action','at','app'],optional:['reason']}],
    ['enum','answer_action',{values:['start','skip','dismiss']}],
    ['kind','session.completed',{required:['task_id','day_key','duration','mode'],optional:['words','level','correct','test_type','source']}],
    ['enum','jlpt_mode',{values:['goi','kanji','self_study','srs']}]
   ].map(([ns,id,s])=>"("+[lit(a.id),lit(ns),lit(id),lit(s)].join(',')+")").join(',')+";"+
   "insert into ga_private.roadmap_study_sources values("+lit(a.id)+",'jlpt','japanese-study-app-advanced',true,'request','Disposable C4-R')");
  const payload={suggestion_id:sid,action:'skip',reason:'Keep 日本語',at:'2026-11-30T01:00:00Z',app:'wf'},address={suggestion_id:sid,opaque:{retain:true}};
  seq=await insert(a,'wf','suggestion.answered',address,payload,'wf:ans:'+sid);req=randomUUID();
  deny(await answer(a,seq,req),'42501');
  await sql("insert into ga_private.roadmap_consumer_access values("+lit(a.id)+",'wf','suggestion.answered',true,'Disposable C4-R'),("+lit(a.id)+",'jlpt','session.completed',true,'Disposable C4-R'),("+lit(b.id)+",'wf','suggestion.answered',true,'Disposable C4-R')");
  deny(await answer(b,seq,req),'42501');deny(await ack({client:client()},seq),'42501');
  receive=data(await answer(a,seq,req),'C4-R receive');
  assert.equal(receive.outcome,'applied');assert.equal(receive.normalized.day_key,day);assert.equal(receive.normalized.reason,payload.reason);
  const retry=data(await answer(a,seq,randomUUID(),'2026-12-01'),'C4-R another device');
  assert.equal(retry.receipt_id,receive.receipt_id);assert.deepEqual(retry.normalized,receive.normalized);assert.equal(retry.replayed,true);
  deny(await ack(a,seq));assert.deepEqual(data(await status(a,seq),'Pending private status'),{seq,kind:'suggestion.answered',status:'pending'});
  const e=receive.effect;assert.equal(e.kind,'task.skipped');
  const out=await insert(a,e.from_app,e.kind,e.src_addr,e.payload,e.idempotency_key,e.to_app,e.src_clock);
  await sql("update akatsuki_requests set status='rejected' where seq="+out);
  deny(await ack(a,seq));await sql("update akatsuki_requests set status='pending' where seq="+out);
  const later=await insert(a,'wf','suggestion.answered',address,payload,'later:'+randomUUID()),laterBefore=await row(later);
  const beforeClock=await clock(),before=await row(seq);
  const results=await Promise.all([ack(a,seq),ack(a,seq)]);
  const proofs=results.map(x=>data(x,'Concurrent no-reply ack')).sort((x,y)=>Number(x.replayed)-Number(y.replayed));
  assert.deepEqual(proofs,[expected(seq,'suggestion.answered','applied'),expected(seq,'suggestion.answered','applied',true)]);
  const after=await row(seq);assert.equal(after.reply,null);assert.equal(after.reply_seq,null);
  assert.deepEqual(after,{...before,status:'delivered',delivered_at:after.delivered_at,next_try_at:null});
  assert.deepEqual(await row(later),laterBefore);assert.equal(await clock(),beforeClock);
  const saved=await evidence();
  assert.deepEqual(data(await status(a,seq),'Exact sender status'),proofs[1]);assert.deepEqual(data(await ack(a,seq),'Exact replay'),proofs[1]);
  deny(await status(b,seq),'42501');assertSharedEvidenceUnchanged(saved,await evidence(),'C4-R immutable replay');
 });
 await check('C4-R-A real study receipts retain original outcome, no reply or sequence consumption, and monotonic cursor',async()=>{
  const older=await putStudy(day,12);high=await putStudy(day,20);
  const fresh=data(await study(a,high),'New study');assert.equal(fresh.outcome,'reported');assert.equal(fresh.receipt_outcome,'reported');
  const beforeClock=await clock();assert.deepEqual(data(await ack(a,high),'New study ack'),expected(high,'session.completed','reported'));
  assert.equal(await clock(),beforeClock);
  const stale=data(await study(a,older),'Older study');assert.equal(stale.receipt_outcome,'superseded');
  const priorClock=await clock();assert.deepEqual(data(await ack(a,older),'Older study ack'),expected(older,'session.completed','superseded'));
  assert.equal(await clock(),priorClock);assert.equal((await row(older)).reply,null);assert.equal((await row(high)).reply_seq,null);
  assert.equal(await sql("select last_seq from akatsuki_cursors where user_id="+lit(a.id)+" and app='rm'"),String(high));
  await sql("update roadmap_study_sessions set feedback=feedback||'{\"notes\":\"Keep newer work\"}' where user_id="+lit(a.id)+" and task_id="+lit(task));
  const current=data(await study(a,high),'Study replay');assert.equal(current.outcome,'superseded');assert.equal(current.receipt_outcome,'reported');assert.equal(current.session.feedback.notes,'Keep newer work');
  assert.deepEqual(data(await status(a,high),'Original study status'),expected(high,'session.completed','reported',true));
 });
 await check('C4-R-A real ack rollback and committed source revocation retain original no-reply state and private receipts',async()=>{
  const n=await putStudy('2026-12-01',15);data(await study(a,n),'Receive rollback fixture');
  await sql("create function fixture_c4r_ack_fail() returns trigger language plpgsql as $$begin new.result=new.result||'{\"extra\":true}';return new;end$$;create trigger fixture_c4r_ack_fail before insert on ga_private.roadmap_consumer_acknowledged for each row execute function fixture_c4r_ack_fail()");
  const prior=await evidence();deny(await ack(a,n));assertSharedEvidenceUnchanged(prior,await evidence(),'C4-R rollback including clock');
  await sql("drop trigger fixture_c4r_ack_fail on ga_private.roadmap_consumer_acknowledged;drop function fixture_c4r_ack_fail()");
  const claim="set local role authenticated;select set_config('request.jwt.claim.sub',"+lit(a.id)+",true);select set_config('request.jwt.claims',"+lit({sub:a.id,role:'authenticated',is_anonymous:false})+",true);";
  await withBlockedWriter(121,"update ga_private.roadmap_consumer_access set enabled=false where auth_user_id="+lit(a.id)+" and kind='session.completed'",
   "begin;"+claim+"select ga_roadmap_ack_consumer_event("+n+");commit;",/consumer source review required/);
  await sql("update ga_private.roadmap_consumer_access set enabled=true where auth_user_id="+lit(a.id)+" and kind='session.completed'");
  assertSharedEvidenceUnchanged(prior,await evidence(),'C4-R committed source revocation');
  assert.deepEqual(data(await ack(a,n),'Ack after restored fixture review'),expected(n,'session.completed','reported'));
  const original=await evidence(),bad=await row(n);
  await sql("update akatsuki_requests set reply='{}'::jsonb where seq="+n);
  const changed=await evidence();deny(await status(a,n));deny(await ack(a,n));assertSharedEvidenceUnchanged(changed,await evidence(),'C4-R tampered public reply hold');
  await sql("update akatsuki_requests set reply=null where seq="+n);assertSharedEvidenceUnchanged(original,await evidence(),'C4-R restore test-only tampered field');
  assert.equal(bad.reply,null);
 });
 return {actor:a,seq:high,evidence};
}
