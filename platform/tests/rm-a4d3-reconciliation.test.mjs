import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {validateD3Input,renderD3Report,parseD3Output} from '../acceptance/render-rm-a4d3-reconciliation.mjs';

const id=n=>'d3000000-0000-4000-8000-'+String(n).padStart(12,'0');
const owner=id(9000),foreign=id(9001);
const ids=(n,off)=>Array.from({length:n},(_,i)=>id(off+i));
const input={owner_id:owner,mode:'legacy',link_ids:ids(241,1000),candidate_ids:ids(69,2000),folder_ids:ids(4,3000)};
const address=i=>({board_id:'synthetic-board',item_key:'study:item-'+i,sub_id:'one',opaque:{keep:['x',i]}});
const file=path=>readFile(new URL(path,import.meta.url),'utf8');
async function fixture(){
 const db=new PGlite();
 try{
  await db.exec("create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key,email_confirmed_at timestamptz,is_anonymous boolean not null default false);create function auth.uid() returns uuid language sql stable as $$select null::uuid$$;create table public.roadmap_tasks(id uuid);create table public.roadmap_study_sessions(id uuid);");
  await db.exec(await file('./roadmap-session-fixture.sql'));
  await db.exec(await file('./roadmap-hub-fixture.sql'));
  await db.exec(await file('./roadmap-hub-protocol-fixture.sql'));
  await db.query("insert into auth.users(id,email_confirmed_at) values($1,now()),($2,now())",[owner,foreign]);
  await db.query("insert into public.roadmap_tasks(id,user_id,title,kind) select i,$1,'Synthetic root','group' from unnest($2::uuid[]) i",[owner,input.folder_ids]);
  await db.query("insert into public.roadmap_tasks(id,user_id,parent_id,title,tags) select i,$1,$2,'Synthetic retained candidate',array['wf'] from unnest($3::uuid[]) i",[owner,input.folder_ids[0],input.candidate_ids]);
  for(let i=0;i<241;i++){
   await db.query("insert into public.roadmap_tasks(id,user_id,parent_id,title,tags) values($1,$2,$3,'Private fixture title',array['wf','lang'])",[id(4000+i),owner,input.folder_ids[0]]);
   await db.query("insert into public.akatsuki_requests(seq,user_id,from_app,to_app,kind,src_addr,src_clock,payload,idempotency_key,status,delivered_at) values($1,$2,'wf','rm','task.upsert',$3,'clock',$4,$5,'delivered',now())",[100+i,owner,address(i),{title:'Private source title',done:false},'upsert-'+i]);
   await db.query("insert into public.akatsuki_links(id,user_id,a_app,a_addr,a_clock,b_app,b_addr,kind,seq,source) values($1,$2,'wf',$3,'clock','rm',$4,'task.upsert',$5,'wf')",[input.link_ids[i],owner,address(i),{id:id(4000+i)},100+i]);
  }
  return db;
 }catch(e){await db.close();throw e}
}
async function review(db,value=input){
 try{
  const result=await db.exec(renderD3Report(value));
  const output=result.flatMap(x=>x.rows).map(row=>Object.values(row)[0]).filter(x=>typeof x==='string'&&x.startsWith('RM_D3_REPORT:')).join('\n');
  return parseD3Output(output);
 }finally{await db.exec('rollback')}
}
const snapshot=async db=>(await db.query("select md5(jsonb_build_object('tasks',(select jsonb_agg(to_jsonb(t) order by id) from public.roadmap_tasks t),'links',(select jsonb_agg(to_jsonb(l) order by id) from public.akatsuki_links l),'events',(select jsonb_agg(to_jsonb(e) order by seq) from public.akatsuki_requests e),'clock',(select jsonb_build_object('last_value',last_value::text,'is_called',is_called) from public.akatsuki_seq))::text) as digest")).rows[0].digest;
function find(r,i){return r.links.find(l=>l.link_id===input.link_ids[i])}
test('D3 exact-scope renderer rejects missing, duplicate, malformed and cross-set identities',()=>{
 assert.equal(validateD3Input(input).link_ids.length,241);
 for(const patch of [{owner_id:"bad'--"},{mode:'admit'},{link_ids:input.link_ids.slice(1)},{candidate_ids:[input.candidate_ids[0],...input.candidate_ids.slice(0,-1)]},{folder_ids:[input.candidate_ids[0],...input.folder_ids.slice(1)]},{extra:true}])assert.throws(()=>renderD3Report({...input,...patch}),/RM_D3_INVALID_SCOPE/);
 const sql=renderD3Report(input);assert.match(sql,/^begin isolation level repeatable read read only;/);assert.match(sql,/\nrollback;\n$/);
 assert.doesNotMatch(sql,/from ga_private\.roadmap_mirror_pairs/);
 const checked=renderD3Report({...input,mode:'checked'});assert.match(checked,/from ga_private\.roadmap_mirror_pairs/);
 assert.throws(()=>parseD3Output('RM_D3_REPORT:{"protocol":"rm.a4d3.reconciliation.v1","status":"GO"}'));
});
test('D3 241 legacy links are reviewed without admitting pairs; exact set, owner, candidate and root drift refuse',async()=>{
 const db=await fixture();try{
  const before=await snapshot(db),r=await review(db);
  assert.equal(r.status,'HOLD_REVIEW_ONLY');assert.deepEqual(r.counts,{links:241,unlinked:69,reviewed_roots:4});
  assert.ok(r.links.every(x=>x.label==='LEGACY_LINK_ONLY_REVIEW'&&x.pair_count===null&&x.effect_seq===null&&x.source_shape&&x.exact_event&&x.owned_target));
  assert.equal(r.unmatched_private_pairs,null);assert.doesNotMatch(JSON.stringify(r),/Private fixture title|Private source title|synthetic-board/);
  assert.equal(await snapshot(db),before);
  for(const patch of [{owner_id:foreign},{link_ids:[id(9999),...input.link_ids.slice(1)]},{candidate_ids:[id(9999),...input.candidate_ids.slice(1)]},{folder_ids:[id(9999),...input.folder_ids.slice(1)]}]){
   const denied=await review(db,{...input,...patch});assert.equal(denied.status,'HOLD_SCOPE_OR_COVERAGE');assert.equal(Object.hasOwn(denied,'links'),false);
  }
  assert.equal(await snapshot(db),before);
  await db.query("update public.akatsuki_requests set src_clock='changed' where seq=100");
  await db.query("insert into public.akatsuki_requests(seq,user_id,from_app,to_app,kind,src_addr,payload,idempotency_key) values(700,$1,'wf','rm','task.upsert',$2,'{}','pending')",[owner,address(1)]);
  await db.query("insert into public.akatsuki_requests(seq,user_id,from_app,to_app,kind,src_addr,payload,idempotency_key,status,reply,reply_seq) values(701,$1,'rm','wf','task.done',$2,$2,'completion','delivered','{\"status\":\"applied\"}',702)",[owner,address(2)]);
  const drift=await snapshot(db),changed=await review(db);
  assert.equal(find(changed,0).label,'IDENTITY_CONFLICT_REVIEW');
  assert.equal(find(changed,1).label,'SOURCE_HISTORY_REVIEW');
  assert.equal(find(changed,2).label,'COMPLETION_HISTORY_REVIEW');assert.equal(find(changed,2).observed_max_reply_seq,'702');
  assert.equal(find(changed,2).effect_seq,null);assert.equal(await snapshot(db),drift);
  await db.exec('create schema if not exists ga_private;create table ga_private.roadmap_mirror_pairs(marker int);');
  const partial=await review(db);assert.equal(partial.status,'HOLD_SCOPE_OR_COVERAGE');
  await assert.rejects(()=>review(db,{...input,mode:'checked'}));
 }finally{await db.close()}
});
async function installLedgerShapes(db){
 // Exact table definitions from checked candidates, without installing functions,
 // permissions, migration or admission. This tests the report, not real writers.
 const a=await file('../operations/general-apps/18_roadmap_mirror_delivery.sql'),
 b=await file('../operations/general-apps/19_roadmap_completion_replies.sql'),
 c=await file('../operations/general-apps/21b_roadmap_mirror_audio_compatibility.sql'),
 d=await file('../acceptance/rm-a4d2c1-hold-prototype.sql');
 await db.exec('create schema if not exists ga_private;');
 for(const [source,name] of [[a,'roadmap_mirror_pairs'],[a,'roadmap_mirror_receipts'],[b,'roadmap_done_requests'],[b,'roadmap_done_aliases'],[b,'roadmap_done_receipts'],[c,'roadmap_hub_received'],[c,'roadmap_hub_acknowledged'],[d,'rm_recovery_hold_decisions']]){
  const ddl=source.match(new RegExp('create table ga_private\\.'+name+'\\s*\\([\\s\\S]*?\\n\\);','i'));
  assert.ok(ddl,'Missing pinned table definition: '+name);await db.exec(ddl[0]);
 }
 await db.exec('alter table ga_private.roadmap_mirror_pairs add column effect_seq bigint not null default 0;');
}
test('D3 checked ledger evidence distinguishes true retained receipts from absent history and completion ordering',async()=>{
 const db=await fixture();try{
  await installLedgerShapes(db);
  const addr=address(0),payload={title:'Private source title',done:false};
  await db.query("insert into ga_private.roadmap_mirror_pairs(auth_user_id,address_hash,address,task_id,project,last_seq,last_payload,effect_seq) values($1,md5($2::jsonb::text),$2,$3,'lang',100,$4,100)",[owner,addr,id(4000),payload]);
  await db.query("insert into ga_private.roadmap_mirror_receipts(auth_user_id,seq,address,payload) values($1,100,$2,$3)",[owner,addr,payload]);
  await db.query("insert into ga_private.roadmap_hub_received(auth_user_id,seq,evidence) values($1,100,$2)",[owner,{from_app:'wf',to_app:'rm',kind:'task.upsert',src_addr:addr,src_clock:'clock',payload,idempotency_key:'upsert-0'}]);
  await db.query("insert into ga_private.roadmap_hub_acknowledged(auth_user_id,seq,result) values($1,100,$2)",[owner,{seq:100,address:addr,status:'delivered',outcome:'paired',replayed:false}]);
  const checked={...input,mode:'checked'},before=await snapshot(db),r=await review(db,checked);
  assert.equal(find(r,0).label,'EXACT_CHECKED_HISTORY_REVIEW');assert.equal(find(r,0).effect_evidence,true);
  assert.equal(find(r,1).label,'MISSING_CHECKED_PAIR_REVIEW');assert.equal(r.unmatched_private_pairs,0);
  assert.equal(await snapshot(db),before);assert.equal((await review(db,input)).status,'HOLD_SCOPE_OR_COVERAGE');
  await db.query("update ga_private.roadmap_mirror_pairs set effect_seq=702 where auth_user_id=$1",[owner]);
  const missing=await review(db,checked);assert.equal(find(missing,0).effect_evidence,false);assert.equal(find(missing,0).label,'CHECKED_EVIDENCE_CONFLICT_REVIEW');
  await db.query("insert into public.akatsuki_requests(seq,user_id,from_app,to_app,kind,src_addr,payload,idempotency_key,status,reply,reply_seq) values(701,$1,'rm','wf','task.done',$2,$2,'completion','delivered','{\"status\":\"applied\"}',702)",[owner,addr]);
  const history=await review(db,checked);assert.equal(find(history,0).label,'COMPLETION_HISTORY_REVIEW');assert.equal(find(history,0).unverified_completion_events,1);assert.equal(find(history,0).effect_evidence,false);
  const d=id(9990),reply={status:'applied'};
  await db.query("insert into ga_private.roadmap_done_requests(auth_user_id,request_id,task_id,effect,last_reply_seq,last_reply,outcome,closed) values($1,$2,$3,$4,702,$5,'applied',true)",[owner,d,id(4000),{idempotency_key:'completion',src_addr:addr,payload:addr},reply]);
  await db.query("insert into ga_private.roadmap_done_aliases(auth_user_id,request_id,canonical_id,task_id) values($1,$2,$2,$3)",[owner,d,id(4000)]);
  await db.query("insert into ga_private.roadmap_done_receipts(auth_user_id,reply_seq,request_id,hub_seq,reply,outcome) values($1,702,$2,701,$3,'applied')",[owner,d,reply]);
  const retained=await review(db,checked);assert.equal(find(retained,0).effect_evidence,true);assert.equal(find(retained,0).unverified_completion_events,0);assert.equal(find(retained,0).label,'COMPLETION_HISTORY_REVIEW');
  assert.equal(retained.pairAdmissionAuthorized,false);assert.equal(retained.receiptCreationAuthorized,false);
 }finally{await db.close()}
});
