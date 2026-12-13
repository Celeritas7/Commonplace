// Guarded real disposable stack only. Synthetic expense dependency, not hosted evidence.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
const lit=x=>"'"+String(x).replaceAll("'","''")+"'";
export async function costPurchaseReplyAcceptance({actors,sql,check,data,client,pause}){
 const [a,b]=actors;
 const args=(seq,expected,change,id=randomUUID())=>({p_seq:seq,p_expected:expected,p_change:change,p_request_id:id});
 const read=(actor,seq)=>actor.client.rpc('ga_cost_purchase_reply_read',{p_seq:seq});
 const apply=(actor,p)=>actor.client.rpc('ga_cost_purchase_reply_apply',p);
 const deny=(r,code)=>{assert.equal(r.error?.code,code,JSON.stringify(r.error));assert.equal(r.data,null)};
 const events=()=>sql("select coalesce(jsonb_agg(to_jsonb(r) order by seq),'[]') from akatsuki_requests r");
 const effects=()=>sql("select jsonb_build_object('expenses',(select coalesce(jsonb_agg(to_jsonb(r) order by id),'[]') from cost_management_expenses r),'links',(select coalesce(jsonb_agg(to_jsonb(r) order by id),'[]') from akatsuki_links r),'cursors',(select coalesce(jsonb_agg(to_jsonb(r) order by user_id,app),'[]') from akatsuki_cursors r),'plans',(select coalesce(jsonb_agg(to_jsonb(r) order by user_id,doc,path,item_key),'[]') from akatsuki_state r))");
 const evidence=()=>sql("select coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),'[]') from ga_private.cost_purchase_reply_receipts r");
 const clock=()=>sql("select jsonb_build_object('last_value',last_value,'is_called',is_called) from akatsuki_seq");
 const put=async(owner,id,to='cost')=>{
  // SELECT-only output: psql -t -A still emits an INSERT command tag for
  // INSERT ... RETURNING. Never pass Number(multi-line output) as an RPC seq.
  const raw=await sql("with inserted as (insert into akatsuki_requests(user_id,from_app,to_app,kind,src_addr,payload,idempotency_key) values("+[lit(owner.id),"'sukkiri'",lit(to),"'purchase_request'",lit(JSON.stringify({id,opaque:{keep:'日本語'}}))+'::jsonb',lit(JSON.stringify({id,items:[{name:'Synthetic'}]}))+'::jsonb',lit(randomUUID())].join(',')+") returning seq) select seq::text from inserted");
  assert.match(raw,/^[1-9][0-9]*$/,'Cost fixture must return exactly one positive sequence');
  const seq=Number(raw);
  assert.ok(Number.isSafeInteger(seq),'Cost fixture sequence must be a safe integer');
  return seq;
 };
 let n,foreign,wrong,reviewed,approvalArgs,approval,logArgs;
 await check('Review 3 Cost reply candidate preserves rows and default-denies signed/unsigned access',async()=>{
  await sql(await readFile(new URL('../tests/cost-purchase-reply-fixture.sql',import.meta.url),'utf8'));
  await sql("insert into cost_management_expenses(id,user_id,shop) values(501,"+lit(a.id)+",'Synthetic shop'),(502,"+lit(a.id)+",'Synthetic shop'),(503,"+lit(b.id)+",'Foreign shop')");
  n=await put(a,'review3-cost-main');foreign=await put(b,'review3-cost-main');wrong=await put(a,'review3-cost-main','other');
  const before=await events(),otherEffects=await effects(),beforeClock=await clock();
  await sql(await readFile(new URL('../operations/general-apps/42_cost_purchase_reply.sql',import.meta.url),'utf8'));
  assert.equal(await events(),before);assert.equal(await effects(),otherEffects);assert.equal(await clock(),beforeClock);
  let gate;for(let i=0;i<30;i++){gate=await read(a,n);if(gate.error?.code==='42501')break;await pause(100)}
  deny(gate,'42501');
  const unsigned=await client().rpc('ga_cost_purchase_reply_read',{p_seq:n});assert.ok(unsigned.error&&unsigned.data===null);
  await sql("insert into ga_private.cost_purchase_reply_access values("+lit(a.id)+",true,'Synthetic review'),("+lit(b.id)+",true,'Synthetic review')");
  deny(await read(b,n),'42501');deny(await read(a,wrong),'42501');reviewed=data(await read(a,n),'Cost original review');assert.equal(reviewed.user_id,a.id);assert.equal(reviewed.seq,n);
 });
 await check('Review 3 Cost exact source/approval/log receipts, owner expense references, stale and concurrent retry',async()=>{
  const otherEffects=await effects(),before=JSON.parse(await events());
  approvalArgs=args(n,reviewed,{status:'approved',expense_ids:[]});
  const results=await Promise.all([apply(a,approvalArgs),apply(a,approvalArgs)]);
  const values=results.map(r=>data(r,'Concurrent exact Cost approval'));
  assert.deepEqual(values.map(v=>v.replayed).sort(),[false,true]);approval=values.find(v=>!v.replayed);
  assert.equal(approval.owner,a.id);assert.equal(approval.seq,n);assert.equal(approval.reply.status,'approved');assert.ok(approval.reply_seq>n);
  const approved=data(await read(a,n),'Approved Cost review');assert.deepEqual(approved,{...reviewed,reply:approval.reply,reply_seq:approval.reply_seq});
  const beforeDenied=await events(),beforeReceipt=await evidence(),beforeClock=await clock();
  deny(await apply(a,args(n,reviewed,{status:'rejected',expense_ids:[]})),'40001');
  deny(await apply(a,{...approvalArgs,p_change:{status:'rejected',expense_ids:[]}}),'22023');
  for(const ids of [[],[501,501],['tmp_501']])deny(await apply(a,args(n,approved,{status:'logged',expense_ids:ids,shop:'Synthetic shop'})),'22023');
  deny(await apply(a,args(n,approved,{status:'logged',expense_ids:[501,503],shop:'Synthetic shop'})),'42501');
  assert.equal(await events(),beforeDenied);assert.equal(await evidence(),beforeReceipt);assert.equal(await clock(),beforeClock);
  logArgs=args(n,approved,{status:'logged',expense_ids:[501,502],shop:'Synthetic shop',category:'Food'});
  const logged=data(await apply(a,logArgs),'Cost logged receipt');assert.equal(logged.seq,n);assert.equal(logged.reply.status,'logged');assert.deepEqual(logged.reply.expense_ids,[501,502]);assert.ok(logged.reply_seq>approval.reply_seq);
  const after=JSON.parse(await events());assert.deepEqual(after.find(r=>r.seq===n),{...reviewed,reply:logged.reply,reply_seq:logged.reply_seq});
  assert.deepEqual(after.filter(r=>r.seq!==n),before.filter(r=>r.seq!==n));assert.equal(await effects(),otherEffects);
  const retained=await evidence(),retainedClock=await clock();
  assert.deepEqual(data(await apply(a,approvalArgs),'Original approval receipt'),{...approval,replayed:true});assert.deepEqual(data(await apply(a,logArgs),'Original logged receipt'),{...logged,replayed:true});
  const terminal=data(await read(a,n),'Terminal Cost review');deny(await apply(a,args(n,terminal,{status:'rejected',expense_ids:[]})),'40001');
  assert.equal(await evidence(),retained);assert.equal(await clock(),retainedClock);assert.deepEqual(JSON.parse(await events()),after);
  await sql("update ga_private.cost_purchase_reply_access set enabled=false where auth_user_id="+lit(a.id));deny(await apply(a,logArgs),'42501');
  await sql("update ga_private.cost_purchase_reply_access set enabled=true where auth_user_id="+lit(a.id));assert.equal(await evidence(),retained);
 });
 await check('Review 3 Cost duplicate source holds and exact rejected decision does not touch another purchase',async()=>{
  const older=await put(a,'review3-cost-duplicate'),old=data(await read(a,older),'Original duplicate review');await put(a,'review3-cost-duplicate');
  const before=await events(),r=await evidence(),c=await clock();deny(await apply(a,args(older,old,{status:'rejected',expense_ids:[]})),'40001');
  assert.equal(await events(),before);assert.equal(await evidence(),r);assert.equal(await clock(),c);
  const target=await put(a,'review3-cost-reject'),review=data(await read(a,target),'Reject review'),p=args(target,review,{status:'rejected',expense_ids:[]});
  const saved=data(await apply(a,p),'Cost rejection');assert.equal(saved.seq,target);assert.equal(saved.reply.status,'rejected');assert.deepEqual(data(await apply(a,p),'Cost rejection replay'),{...saved,replayed:true});
 });
 return {actor:a,args:logArgs,evidence};
}
