import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {protocolFixture,readCandidate,access,users} from './roadmap-hub-protocol-support.mjs';

const candidate=await readCandidate('42_cost_purchase_reply.sql');
const fixture=await readFile(new URL('./cost-purchase-reply-fixture.sql',import.meta.url),'utf8');
const approve={status:'approved',expense_ids:[]},reject={status:'rejected',expense_ids:[]};
const logged={status:'logged',expense_ids:[501,502],shop:'Synthetic shop',category:'Food'};
const deny=(work,code)=>assert.rejects(work,e=>e.code===code);
const scalar=async(db,q,args=[])=>Object.values((await db.query(q,args)).rows[0])[0];
const owned=async(db,owner,q,args=[])=>Object.values((await access(db).as(owner,q,args)).rows[0])[0];
const read=(db,seq,owner=users.a)=>owned(db,owner,'select public.ga_cost_purchase_reply_read($1) r',[seq]);
const apply=(db,seq,expected,change,request_id=randomUUID(),owner=users.a)=>owned(db,owner,'select public.ga_cost_purchase_reply_apply($1,$2,$3,$4) r',[seq,expected,change,request_id]);
const root=async(db,q,args=[])=>{await db.exec('reset role');return scalar(db,q,args)};
const snapshot=db=>root(db,"select jsonb_build_object('events',(select coalesce(jsonb_agg(to_jsonb(t) order by seq),'[]') from akatsuki_requests t),'expenses',(select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]') from cost_management_expenses t),'links',(select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]') from akatsuki_links t),'cursors',(select coalesce(jsonb_agg(to_jsonb(t) order by user_id,app),'[]') from akatsuki_cursors t),'clock',(select jsonb_build_object('last_value',last_value,'is_called',is_called) from akatsuki_seq))");
const receipts=db=>root(db,"select coalesce(jsonb_agg(to_jsonb(t) order by auth_user_id,request_id),'[]') from ga_private.cost_purchase_reply_receipts t");
async function put(db,owner,id,sender='sukkiri',target='cost'){
 await db.exec('reset role');
 const addr=sender==='wf'?{board_id:'board',item_key:'item',sub_id:id,opaque:{preserve:'日本語'}}:{id,opaque:{preserve:'日本語'}};
 return Number(await scalar(db,"insert into akatsuki_requests(user_id,from_app,to_app,kind,src_addr,payload,idempotency_key) values($1,$2,$3,'purchase_request',$4,$5,$6) returning seq",[owner,sender,target,addr,{id,items:[{name:'Synthetic item'}]},randomUUID()]));
}
async function setup(db){
 await db.exec("alter role service_role bypassrls;grant all on public.akatsuki_requests,public.akatsuki_links,public.akatsuki_cursors to postgres,anon,authenticated,service_role;grant all on sequence public.akatsuki_seq to postgres,anon,authenticated,service_role;");
 await db.exec(await readCandidate('21_roadmap_hub_acknowledgements.sql'));
 await db.exec(await readCandidate('41_hub_stream_privileges.sql'));
 await db.exec(fixture);
 await db.query("insert into public.cost_management_expenses(id,user_id,shop) values(501,$1,'Synthetic shop'),(502,$1,'Synthetic shop'),(503,$2,'Foreign shop')",[users.a,users.b]);
}
test('Review 3 Cost exact replies preserve historical rows, owner gates, approval/log transitions and original receipts',async()=>{
 const db=await protocolFixture();try{
  await setup(db);const n=await put(db,users.a,'reviewed','wf'),other=await put(db,users.b,'reviewed','wf'),wrong=await put(db,users.a,'reviewed','wf','other');
  const before=await snapshot(db);
  await db.exec(candidate);assert.deepEqual(await snapshot(db),before);
  await deny(()=>read(db,n),'42501');await deny(()=>read(db,n,null),'42501');
  await db.exec('reset role');
  await db.query("insert into ga_private.cost_purchase_reply_access values($1,true,'Synthetic review'),($2,true,'Synthetic review')",[users.a,users.b]);
  await deny(()=>read(db,n,users.b),'42501');await deny(()=>read(db,wrong),'42501');
  await deny(()=>owned(db,users.a,'select count(*) from ga_private.cost_purchase_reply_receipts'),'42501');
  const original=await read(db,n),op=randomUUID(),a=await apply(db,n,original,approve,op);
  assert.equal(a.seq,n);assert.equal(a.owner,users.a);assert.equal(a.request_id,op);assert.equal(a.reply.status,'approved');assert.equal(a.replayed,false);
  assert.ok(a.reply_seq>n);assert.deepEqual(a.reply.expense_ids,[]);
  const approved=await read(db,n);assert.deepEqual(approved,{...original,reply:a.reply,reply_seq:a.reply_seq});
  const approvedState=await snapshot(db),approvedReceipts=await receipts(db);
  assert.deepEqual(await apply(db,n,original,approve,op),{...a,replayed:true});
  await deny(()=>apply(db,n,original,reject,op),'22023');
  await deny(()=>apply(db,n,original,reject),'40001');
  await deny(()=>apply(db,n,approved,approve),'40001');
  for(const ids of [[],[501,501],['tmp_123'],[9007199254740992]]) await deny(()=>apply(db,n,approved,{...logged,expense_ids:ids}),'22023');
  for(const ids of [[501,503],[501,999]]) await deny(()=>apply(db,n,approved,{...logged,expense_ids:ids}),'42501');
  assert.deepEqual(await snapshot(db),approvedState);assert.deepEqual(await receipts(db),approvedReceipts);
  const lid=randomUUID(),l=await apply(db,n,approved,logged,lid);assert.equal(l.reply.status,'logged');assert.deepEqual(l.reply.expense_ids,[501,502]);assert.ok(l.reply_seq>a.reply_seq);
  const after=await snapshot(db),retained=await receipts(db);
  assert.deepEqual(after.expenses,before.expenses);assert.deepEqual(after.links,before.links);assert.deepEqual(after.cursors,before.cursors);
  assert.deepEqual(after.events.find(r=>r.seq===other),before.events.find(r=>r.seq===other));assert.deepEqual(after.events.find(r=>r.seq===wrong),before.events.find(r=>r.seq===wrong));
  assert.deepEqual(after.events.find(r=>r.seq===n),{...original,reply:l.reply,reply_seq:l.reply_seq});
  assert.deepEqual(await apply(db,n,approved,logged,lid),{...l,replayed:true});
  assert.deepEqual(await apply(db,n,original,approve,op),{...a,replayed:true});
  const closed=await read(db,n);await deny(()=>apply(db,n,closed,reject),'40001');
  assert.deepEqual(await snapshot(db),after);assert.deepEqual(await receipts(db),retained);
  await db.exec('reset role');await db.query('update ga_private.cost_purchase_reply_access set enabled=false where auth_user_id=$1',[users.a]);
  await deny(()=>apply(db,n,approved,logged,lid),'42501');await deny(()=>read(db,n),'42501');
  await db.exec('reset role');await db.query('update ga_private.cost_purchase_reply_access set enabled=true where auth_user_id=$1',[users.a]);
  await db.exec('update ga_private.roadmap_control set paused=true');await deny(()=>apply(db,n,approved,logged,lid),'42501');
  await db.exec('reset role;update ga_private.roadmap_control set paused=false');
  assert.deepEqual(await snapshot(db),after);assert.deepEqual(await receipts(db),retained);
  await db.query("update akatsuki_requests set src_clock='changed' where seq=$1",[n]);
  await deny(()=>apply(db,n,approved,logged,lid),'40001');
 }finally{await db.close()}
});
test('Review 3 Cost ambiguous/stale original requests hold; rejection is exact and receipt failure rolls back the reply',async()=>{
 const db=await protocolFixture();try{
  await setup(db);await db.exec(candidate);
  await db.query("insert into ga_private.cost_purchase_reply_access values($1,true,'Synthetic review')",[users.a]);
  const old=await put(db,users.a,'duplicate'),reviewed=await read(db,old);
  await put(db,users.a,'duplicate');const before=await snapshot(db);
  await deny(()=>apply(db,old,reviewed,reject),'40001');assert.deepEqual(await snapshot(db),before);assert.deepEqual(await receipts(db),[]);
  const n=await put(db,users.a,'only'),expected=await read(db,n),rid=randomUUID();
  await db.exec("reset role;create function fixture_cost_stop_receipt() returns trigger language plpgsql as $$begin return null;end$$;create trigger fixture_cost_stop_receipt before insert on ga_private.cost_purchase_reply_receipts for each row execute function fixture_cost_stop_receipt()");
  const beforeFail=await snapshot(db);
  await deny(()=>apply(db,n,expected,reject,rid),'40001');
  const afterFail=await snapshot(db);
  // nextval is nontransactional; never reset the shared clock to disguise it.
  assert.deepEqual({...afterFail,clock:beforeFail.clock},beforeFail);assert.deepEqual(await receipts(db),[]);
  await db.exec('drop trigger fixture_cost_stop_receipt on ga_private.cost_purchase_reply_receipts;drop function fixture_cost_stop_receipt()');
  const saved=await apply(db,n,expected,reject,rid);assert.equal(saved.reply.status,'rejected');assert.equal(saved.seq,n);
  assert.deepEqual(await apply(db,n,expected,reject,rid),{...saved,replayed:true});
  const terminal=await read(db,n);await deny(()=>apply(db,n,terminal,logged),'40001');
 }finally{await db.close()}
});
test('Review 3 Cost candidate refuses expense ownership drift without installing a new scope',async()=>{
 const db=await protocolFixture();try{
  await setup(db);await db.exec("drop policy cost_management_expenses_own on public.cost_management_expenses;create policy fixture_open on public.cost_management_expenses for all to authenticated using(true) with check(true)");
  await assert.rejects(()=>db.exec(candidate),/review Cost expense ownership dependency/);await db.exec('rollback');
  assert.equal(await root(db,"select to_regclass('ga_private.cost_purchase_reply_receipts') is null"),true);
 }finally{await db.close()}
});
