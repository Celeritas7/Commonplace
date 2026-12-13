import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {writerFixture,readCandidate,access,users,id} from './roadmap-shared-writer-support.mjs';
const c32=await readCandidate('32_wf_purchase_plan.sql'),fixtureSQL=await readFile(new URL('./wf-purchase-plan-fixture.sql',import.meta.url),'utf8');
const target={seq:9001,key:'sukkiri:purchase-a'},B={seq:9002,key:target.key};
const at='2026-11-29T12:34:56.789Z',put=(shop='Paper Shop')=>({op:'put',value:{shop,at}}),remove={op:'remove'};
const payload={id:'purchase-a',items:[{name:'Paper 日本語',qty:2,price:150}],preferred_shop:'Original'};
const api=(db,owner=users.a)=>{const {as}=access(db);return {
 read:t=>as(owner,'select ga_wf_purchase_plan_read($1) r',[t]).then(x=>x.rows[0].r),
 write:(t,rev,c,req)=>as(owner,'select ga_wf_purchase_plan_write($1,$2,$3,$4) r',[t,rev,c,req]).then(x=>x.rows[0].r),
 board:()=>as(owner,'select seq,from_app,payload,reply,plan_key,plan_shop,plan_seq from akatsuki_purchases order by seq').then(x=>x.rows)
}};
const denied=(fn,code='42501')=>assert.rejects(fn,e=>e.code===code);
async function source(db,owner,t,p=payload,reply=null){
 await db.exec('reset role');
 await db.query("insert into akatsuki_requests(seq,user_id,from_app,to_app,kind,src_addr,payload,idempotency_key,reply) values($1,$2,'sukkiri','cost','purchase_request',$3,$4,$5,$6)",[t.seq,owner,{id:p.id,opaque:{keep:'exact'}},p,'synthetic-purchase:'+t.seq,reply]);
}
async function shop(db,owner,name){
 await db.exec('reset role');await db.query('insert into cost_management_shops(user_id,name) values($1,$2)',[owner,name]);
}
async function gate(db,owner=users.a){
 await db.exec('reset role');await db.query("insert into ga_private.wf_purchase_plan_access values($1,true,'Synthetic N6A') on conflict(auth_user_id) do update set enabled=true",[owner]);
}
async function setup(install=true){
 const db=await writerFixture();try{
  await db.exec(fixtureSQL);
  if(install)await db.exec(c32);
  await source(db,users.a,target);await source(db,users.b,B);
  await shop(db,users.a,'Paper Shop');await shop(db,users.a,'別の店');await shop(db,users.b,'B only');
  return db;
 }catch(e){await db.close();throw e;}
}
async function fixture(fn){const db=await setup();try{await gate(db);await fn(db,api(db))}finally{await db.close()}}
async function evidence(db,clock=true){
 await db.exec('reset role');
 return (await db.query("select jsonb_build_object('state',(select coalesce(jsonb_agg(to_jsonb(s) order by user_id,doc,path,item_key),'[]') from akatsuki_state s),'requests',(select coalesce(jsonb_agg(to_jsonb(r) order by seq),'[]') from akatsuki_requests r),'shops',(select coalesce(jsonb_agg(to_jsonb(s) order by id),'[]') from cost_management_shops s),'other_receipts',(select coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),'[]') from ga_private.roadmap_shared_receipts r)"+(clock?",'clock',(select jsonb_build_object('last_value',last_value,'is_called',is_called) from akatsuki_seq)":"")+") r")).rows[0].r;
}
async function outcomes(db){
 await db.exec('reset role');return (await db.query('select * from ga_private.wf_purchase_plan_outcomes order by auth_user_id,request_id')).rows;
}
async function refusal(db,a,t,rev,c,req,reason){
 const before=await evidence(db),prior=await outcomes(db),r=await a.write(t,rev,c,req);
 assert.equal(r.protocol,'wf.purchase.plan.v1');assert.equal(r.owner,users.a);assert.deepEqual(r.target,t);
 assert.equal(r.request_id,req);assert.equal(r.expected_revision,rev);assert.deepEqual(r.change,c);
 assert.equal(r.status,'rejected');assert.equal(r.replayed,false);assert.equal(r.rejection_code,reason);
 assert.equal(r.rejected_revision,rev);assert.equal(r.current.revision,rev);assert.equal(Object.hasOwn(r,'applied_revision'),false);
 assert.deepEqual(await evidence(db),before);
 const ledger=await outcomes(db);assert.equal(ledger.length,prior.length+1);
 const row=ledger.find(x=>x.request_id===req);assert.equal(row.auth_user_id,users.a);assert.deepEqual(row.target,t);
 assert.deepEqual(row.change,c);assert.equal(row.rejection_code,reason);assert.equal(row.applied_revision,null);
 assert.deepEqual(ledger.filter(x=>x.request_id!==req),prior);
 assert.deepEqual(await a.write(t,rev,c,req),{...r,replayed:true});
 assert.deepEqual(await evidence(db),before);assert.deepEqual(await outcomes(db),ledger);return r;
}
test('N6A default deny and independent owner gates; exact source target does not disclose another owner or orphan plan',async()=>{
 const db=await setup();try{
  const a=api(db),b=api(db,users.b);await denied(()=>a.read(target));await denied(()=>api(db,null).read(target));
  await gate(db);const open=await a.read(target);assert.equal(open.availability,'open');assert.equal(open.purchase.user_id,users.a);
  assert.deepEqual(open.purchase.payload,payload);assert.equal(open.plan,null);
  await denied(()=>b.read(B));await gate(db,users.b);
  const foreign=await b.read(target),missing=await b.read({...target,seq:9099});
  for(const s of [foreign,missing]){assert.equal(s.availability,'missing');assert.equal(s.purchase,null);assert.equal(s.plan,null);assert.equal(s.owner,users.b);}
  assert.equal((await b.read(B)).purchase.user_id,users.b);
  await denied(()=>access(db).as(users.a,'select * from ga_private.wf_purchase_plan_outcomes'));
  await denied(()=>access(db).as(users.a,"insert into ga_private.wf_purchase_plan_access values($1,true,'Spoof')",[users.fresh]));
  for(const t of [{...target,owner:users.b},{...target,seq:'9001'},{...target,seq:9007199254740992},{...target,key:'bad'},{...target,key:'sukkiri:bad\n'}])
   await denied(()=>a.read(t),'22023');
  const no=await a.read({...target,key:'sukkiri:wrong'});assert.equal(no.availability,'missing');
  await refusal(db,a,{...target,key:'sukkiri:wrong'},no.revision,put(),id(1600),'purchase_missing');
 }finally{await db.close()}
});
test('N6A only planned shop changes, exact view roundtrip, CAS conflict and replay after Cost closes',()=>fixture(async(db,a)=>{
 const first=await a.read(target),baseline=await evidence(db);
 const change=put(),saved=await a.write(target,first.revision,change,id(1601));
 assert.equal(saved.status,'saved');assert.equal(saved.replayed,false);assert.equal(saved.applied_revision,saved.current.revision);
 assert.deepEqual(saved.current.purchase,first.purchase);assert.deepEqual(saved.current.plan.value,change.value);
 assert.equal(saved.current.plan.owner_app,'wf');assert.equal(saved.current.plan.deleted_at,null);
 const board=await a.board();assert.equal(board.length,1);assert.deepEqual(board[0].payload,payload);assert.equal(board[0].plan_shop,'Paper Shop');
 const newer=await a.write(target,saved.current.revision,put('別の店'),id(1602));assert.equal(newer.status,'saved');
 const conflict=await a.write(target,first.revision,remove,id(1603));assert.equal(conflict.status,'conflict');assert.deepEqual(conflict.current,newer.current);
 await db.exec("reset role;update akatsuki_requests set reply='{\"status\":\"logged\",\"shop\":\"Cost chose\"}',reply_seq=nextval('akatsuki_seq') where seq=9001");
 const closed=await a.read(target);assert.equal(closed.availability,'closed');assert.equal(closed.purchase.reply.shop,'Cost chose');
 const replay=await a.write(target,first.revision,change,id(1601));assert.equal(replay.status,'saved');assert.equal(replay.replayed,true);assert.equal(replay.applied_revision,saved.applied_revision);assert.deepEqual(replay.current,closed);
 await refusal(db,a,target,closed.revision,remove,id(1604),'purchase_closed');
 await refusal(db,a,target,closed.revision,put(),id(1605),'purchase_closed');
 await denied(()=>a.write(target,first.revision,put('別の店'),id(1601)),'22023');
 const after=await evidence(db);assert.deepEqual(after.shops,baseline.shops);assert.deepEqual(after.other_receipts,baseline.other_receipts);
 assert.deepEqual(after.requests.find(x=>x.seq===9001).payload,payload);
 assert.equal(after.state.filter(x=>x.doc==='purchase_plan').length,1);
}));
test('N6A reviewed source changes and duplicate historical sender keys cannot be silently blessed',()=>fixture(async(db,a)=>{
 const first=await a.read(target);await db.exec("reset role;update akatsuki_requests set payload=jsonb_set(payload,'{items,0,qty}','3') where seq=9001");
 const conflict=await a.write(target,first.revision,put(),id(1610));assert.equal(conflict.status,'conflict');
 assert.equal(conflict.current.purchase.payload.items[0].qty,3);assert.equal((await outcomes(db)).length,0);
 await source(db,users.a,{seq:9003,key:target.key},payload,{status:'logged'});
 const ambiguous=await a.read(target);assert.equal(ambiguous.availability,'ambiguous');
 await refusal(db,a,target,ambiguous.revision,put(),id(1611),'purchase_ambiguous');
 await db.exec('reset role;delete from akatsuki_requests where seq=9003');
 const open=await a.read(target);assert.equal(open.availability,'open');
 const replay=await a.write(target,ambiguous.revision,put(),id(1611));assert.equal(replay.status,'rejected');assert.equal(replay.replayed,true);assert.deepEqual(replay.current,open);
 assert.equal((await a.write(target,open.revision,put(),id(1612))).status,'saved');
}));
test('N6A exact Cost shop identity, malformed values and immutable refusal; no caller-selected fields outside shop/at',()=>fixture(async(db,a)=>{
 const s=await a.read(target);
 const cases=[
  [put('B only'),'shop_unavailable'],[put('paper shop'),'shop_unavailable'],[put(' Paper Shop'),'shop_unavailable'],
  [{op:'put',value:{shop:'Paper Shop',at,qty:9}},'invalid_change'],[{op:'put',value:{shop:'Paper Shop'}},'invalid_change'],
  [{...put(),owner:users.a},'invalid_change'],[put(''),'invalid_change'],[put('x'.repeat(513)),'invalid_change'],
  [{op:'put',value:{shop:'Paper Shop',at:'2026-02-30T12:00:00.000Z'}},'invalid_change'],
  [{op:'put',value:{shop:'Paper Shop',at:'2026-11-29T12:00:00Z'}},'invalid_change'],
  [{op:'remove',key:target.key},'invalid_change'],[{op:'cancel'},'invalid_change'],[remove,'not_live_plan']
 ];
 for(let i=0;i<cases.length;i++)await refusal(db,a,target,s.revision,...[cases[i][0],id(1620+i),cases[i][1]]);
 await shop(db,users.a,'Paper Shop');
 await refusal(db,a,target,s.revision,put(),id(1635),'shop_unavailable');
 await db.exec("reset role;delete from cost_management_shops where id=(select id from cost_management_shops where user_id='"+users.a+"' and name='Paper Shop' limit 1)");
 assert.equal((await a.write(target,s.revision,put(),id(1636))).status,'saved');
 await denied(()=>a.write(target,s.revision,put('別の店'),id(1635)),'22023');
 const count=(await outcomes(db)).length,before=await evidence(db);
 await denied(()=>a.write(target,s.revision,{op:'put',value:{shop:'x'.repeat(33000),at}},id(1637)),'22023');
 assert.equal((await outcomes(db)).length,count);assert.deepEqual(await evidence(db),before);
}));
test('N6A clear is live-only, retains tombstone and opaque historical data; legacy foreign plan denied',()=>fixture(async(db,a)=>{
 await db.exec('reset role');
 await db.query("insert into akatsuki_state(user_id,doc,path,item_key,owner_app,updated_by,value) values($1,'purchase_plan','shop',$2,'wf','wf',$3)",[users.a,target.key,{shop:'Old',at,extra:{keep:'日本語'}}]);
 const initial=await a.read(target),saved=await a.write(target,initial.revision,put(),id(1640));
 assert.deepEqual(saved.current.plan.value,{shop:'Paper Shop',at,extra:{keep:'日本語'}});
 const cleared=await a.write(target,saved.current.revision,remove,id(1641));assert.ok(cleared.current.plan.deleted_at);assert.deepEqual(cleared.current.plan.value,saved.current.plan.value);
 assert.equal((await a.board())[0].plan_shop,null);
 await refusal(db,a,target,cleared.current.revision,remove,id(1642),'not_live_plan');
 const revived=await a.write(target,cleared.current.revision,put('別の店'),id(1643));assert.equal(revived.status,'saved');
 const replay=await a.write(target,saved.current.revision,remove,id(1641));assert.deepEqual(replay.current,revived.current);
 await db.exec("reset role;update akatsuki_state set value='[]',updated_by='wf' where doc='purchase_plan'");
 const bad=await a.read(target);await refusal(db,a,target,bad.revision,put(),id(1644),'legacy_reconciliation');
 await refusal(db,a,target,bad.revision,remove,id(1645),'legacy_reconciliation');
 await db.exec("reset role;alter table akatsuki_state disable trigger akatsuki_state_guard;update akatsuki_state set owner_app='cost',updated_by='cost' where doc='purchase_plan';alter table akatsuki_state enable trigger akatsuki_state_guard");
 await denied(()=>a.read(target));await denied(()=>a.write(target,bad.revision,put(),id(1646)));
}));
test('N6A any non-null Cost reply status or invalid reply/delivery is closed; historical exact replay still works',()=>fixture(async(db,a)=>{
 for(const [i,reply] of [{status:'pending'},{status:'approved'},{status:'rejected'},{status:'logged'},{status:''},'bad',[],{status:0}].entries()){
  await db.exec('reset role');await db.query('update akatsuki_requests set reply=($1::text)::jsonb where seq=9001',[JSON.stringify(reply)]);
  const s=await a.read(target);assert.equal(s.availability,'closed');
  await refusal(db,a,target,s.revision,put(),id(1650+i),'purchase_closed');
 }
 await db.exec("reset role;update akatsuki_requests set reply=null,status='skipped' where seq=9001");
 const s=await a.read(target);assert.equal(s.availability,'closed');await refusal(db,a,target,s.revision,remove,id(1660),'purchase_closed');
}));
test('N6A unexpected DML and outcome failures roll back rows and ledger; no false definitive rejection',()=>fixture(async(db,a)=>{
 const base=await a.read(target);
 for(const [table,event,body] of [
  ['akatsuki_state','after insert',"update public.akatsuki_requests set reply='{\"status\":\"logged\"}' where seq=9001;return new;"],
  ['ga_private.wf_purchase_plan_outcomes','after insert',"update public.cost_management_shops set name='Changed' where user_id=new.auth_user_id and name='Paper Shop';return new;"],
  ['ga_private.wf_purchase_plan_outcomes','before insert',"raise exception 'unexpected mutation error' using errcode='22023';"],
  ['ga_private.wf_purchase_plan_outcomes','before insert',"new.change:='{}';return new;"]
 ]){
  await db.exec('reset role;create function fixture_n6a_fail() returns trigger language plpgsql as $$begin '+body+'end$$;create trigger fixture_n6a_fail '+event+' on '+table+' for each row execute function fixture_n6a_fail()');
  const before=await evidence(db,false),ledger=await outcomes(db);
  await denied(()=>a.write(target,base.revision,put(),id(1670)),body.includes('22023')?'22023':'40001');
  assert.deepEqual(await evidence(db,false),before);assert.deepEqual(await outcomes(db),ledger);
  await db.exec('reset role;drop trigger fixture_n6a_fail on '+table+';drop function fixture_n6a_fail()');
 }
 assert.equal((await a.write(target,base.revision,put(),id(1670))).status,'saved');
}));
test('N6A install drift and ACL checks fail atomically; no gates or existing state changed',async()=>{
 const db=await setup(false);try{
  const before=await evidence(db);
  await db.exec('alter table cost_management_shops disable row level security');
  await assert.rejects(()=>db.exec(c32),/review purchase dependency ownership/);await db.exec('rollback');
  assert.equal((await db.query("select to_regclass('ga_private.wf_purchase_plan_outcomes')::text r")).rows[0].r,null);
  assert.deepEqual(await evidence(db),before);
  await db.exec('alter table cost_management_shops enable row level security;alter table akatsuki_requests add column fixture_unrelated text');
  // Read-only dependencies permit unrelated columns; missing or changed
  // required fields and owner policy are rejected instead of inferred.
  await db.exec('alter table cost_management_shops rename column name to label');
  await assert.rejects(()=>db.exec(c32),/review purchase dependency columns or keys/);await db.exec('rollback');
  await db.exec('alter table cost_management_shops rename column label to name;alter table akatsuki_requests drop column fixture_unrelated');
  await db.exec(c32);assert.deepEqual(await evidence(db),before);
  assert.deepEqual(await outcomes(db),[]);await denied(()=>api(db).read(target));
  for(const role of ['anon','authenticated','service_role']){
   await db.exec('reset role');const {rows}=await db.query("select has_function_privilege($1,'public.ga_wf_purchase_plan_read(jsonb)','execute') as reader,has_function_privilege($1,'public.ga_wf_purchase_plan_write(jsonb,text,jsonb,uuid)','execute') as writer,has_function_privilege($1,'ga_private.wf_purchase_plan_snapshot(jsonb,boolean)','execute') as helper,has_table_privilege($1,'ga_private.wf_purchase_plan_outcomes','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') as ledger",[role]);
   assert.deepEqual(rows[0],{reader:role==='authenticated',writer:role==='authenticated',helper:false,ledger:false});
  }
  await gate(db);const a=api(db),base=await a.read(target),saved=await a.write(target,base.revision,put(),id(1680));
  await db.exec('reset role;update ga_private.wf_purchase_plan_access set enabled=false');
  await denied(()=>a.write(target,base.revision,put(),id(1680)));
  assert.equal((await outcomes(db)).length,1);
 }finally{await db.close()}
});

test('N6A containment enumerates both public purchase RPCs in the actual revoke loop and optional-install list',async()=>{
 const sql=await readCandidate('90_containment.sql');
 const revoke=sql.match(/foreach signature in array array\[([\s\S]*?)\] loop/)?.[1];
 const optional=sql.match(/if routine is null and signature in \(([\s\S]*?)\) then continue; end if;/)?.[1];
 assert.ok(revoke&&optional,'Containment signature lists unavailable');
 for(const signature of ['public.ga_wf_purchase_plan_read(jsonb)','public.ga_wf_purchase_plan_write(jsonb,text,jsonb,uuid)']){
  assert.equal(revoke.split("'"+signature+"'").length,2,'Missing or repeated revocation: '+signature);
  assert.equal(optional.split("'"+signature+"'").length,2,'Missing or repeated optional signature: '+signature);
 }
});
