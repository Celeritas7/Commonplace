import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {assertSharedEvidenceUnchanged} from './acceptance-evidence.mjs';

// Called only by the guarded disposable Supabase runner.
export async function wfPurchasePlanAcceptance({actors,sql,check,data,denied,client,withBlockedWriter,pause}){
 const [a,b]=actors,other={...a,client:client(a.token)};
 const lit=x=>"'"+String(typeof x==='object'?JSON.stringify(x):x).replaceAll("'","''")+"'";
 const at='2026-11-29T12:34:56.789Z',put=(shop='Paper Shop')=>({op:'put',value:{shop,at}}),remove={op:'remove'};
 const rawRead=(actor,target)=>actor.client.rpc('ga_wf_purchase_plan_read',{p_target:target});
 const read=async(actor,target)=>data(await rawRead(actor,target),'N6A read');
 const raw=(actor,target,rev,change,id=randomUUID())=>actor.client.rpc('ga_wf_purchase_plan_write',{p_target:target,p_expected_revision:rev,p_change:change,p_request_id:id});
 const write=async(...args)=>data(await raw(...args),'N6A write');
 const gate=(actor,on)=>sql("insert into ga_private.wf_purchase_plan_access values("+lit(actor.id)+","+on+",'Disposable N6A') on conflict(auth_user_id) do update set enabled=excluded.enabled");
 const source=async(actor,key,sender='sukkiri',reply=null)=>{
  const id=key.slice(sender.length+1);
  const seq=await sql("with inserted as (insert into akatsuki_requests(user_id,from_app,to_app,kind,src_addr,payload,idempotency_key,reply) values("+[lit(actor.id),lit(sender),lit('cost'),lit('purchase_request'),lit({id,opaque:'keep'})+'::jsonb',lit({id,items:[{name:'Paper 日本語',qty:2,price:150}],preferred_shop:'Original'})+'::jsonb',lit('n6a:'+randomUUID()),reply===null?'null':lit(reply)+'::jsonb'].join(',')+") returning seq) select seq from inserted");
  assert.match(seq,/^[1-9][0-9]*$/);return {seq:Number(seq),key};
 };
 const record=async(actor,req)=>JSON.parse(await sql("select coalesce(jsonb_agg(to_jsonb(r)),'[]') from ga_private.wf_purchase_plan_outcomes r where auth_user_id="+lit(actor.id)+" and request_id="+lit(req)));
 const evidence=(ledger=true)=>sql("select jsonb_build_object('state',(select md5(coalesce(jsonb_agg(to_jsonb(s) order by user_id,doc,path,item_key),'[]')::text) from akatsuki_state s),'requests',(select md5(coalesce(jsonb_agg(to_jsonb(r) order by seq),'[]')::text) from akatsuki_requests r),'shops',(select md5(coalesce(jsonb_agg(to_jsonb(s) order by id),'[]')::text) from cost_management_shops s),'calendar',(select md5(coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),'[]')::text) from ga_private.calendar_shared_receipts r),'calendar_rejected',(select md5(coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),'[]')::text) from ga_private.calendar_shared_rejections r),'roadmap',(select md5(coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),'[]')::text) from ga_private.roadmap_shared_receipts r),'clock',(select jsonb_build_object('last_value',last_value,'is_called',is_called) from akatsuki_seq)"+(ledger?",'ledger',(select coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),'[]') from ga_private.wf_purchase_plan_outcomes r)":"")+")");
 const reject=(r,actor,t,rev,c,req,reason,replayed=false)=>{
  assert.equal(r.protocol,'wf.purchase.plan.v1');assert.equal(r.owner,actor.id);assert.deepEqual(r.target,t);
  assert.equal(r.request_id,req);assert.equal(r.expected_revision,rev);assert.deepEqual(r.change,c);
  assert.equal(r.status,'rejected');assert.equal(r.replayed,replayed);assert.equal(r.rejection_code,reason);assert.equal(r.rejected_revision,rev);
  if(!replayed)assert.equal(r.current.revision,rev);assert.ok(!Object.hasOwn(r,'applied_revision'));
 };
 let t,foreign,t2,saved,initial,second;
 await check('N6A real install is default-deny and preserves previous shared data; exact request/owner identity and Cost shop ownership',async()=>{
  await sql(await readFile(new URL('../tests/wf-purchase-plan-fixture.sql',import.meta.url),'utf8'));
  t=await source(a,'sukkiri:n6a-a');foreign=await source(b,t.key);
  t2=await source(a,'wf:n6a-wf','wf');
  await sql("insert into cost_management_shops(user_id,name) values("+lit(a.id)+",'Paper Shop'),("+lit(a.id)+",'別の店'),("+lit(b.id)+",'B only')");
  const before=await evidence(false);
  await sql(await readFile(new URL('../operations/general-apps/32_wf_purchase_plan.sql',import.meta.url),'utf8'));
  assertSharedEvidenceUnchanged(before,await evidence(false),'N6A installation preserves state');
  let ready=false;for(let i=0;i<30;i++){if((await rawRead(a,t)).error?.code==='42501'){ready=true;break;}await pause(100);}assert.ok(ready,'N6A RPC not ready/default denied');
  await gate(a,true);initial=await read(a,t);assert.equal(initial.availability,'open');assert.equal(initial.purchase.user_id,a.id);
  await denied(await rawRead(b,foreign),'B not enrolled');
  await gate(b,true);
  const unavailable=await read(b,t);assert.equal(unavailable.availability,'missing');assert.equal(unavailable.purchase,null);assert.equal(unavailable.plan,null);
  assert.equal((await read(b,foreign)).purchase.user_id,b.id);
  const req=randomUUID(),bad=put('B only'),prior=await evidence(false);
  reject(await write(a,t,initial.revision,bad,req),a,t,initial.revision,bad,req,'shop_unavailable');
  assertSharedEvidenceUnchanged(prior,await evidence(false),'foreign shop refusal leaves rows/clock unchanged');
  assert.equal((await record(a,req)).length,1);
 });
 try{
  await check('N6A real concurrent exact retry saves one plan and outcome; both existing purchase boards see only their own source',async()=>{
   const req=randomUUID(),change=put();
   const replies=await Promise.all([write(a,t,initial.revision,change,req),write(other,t,initial.revision,change,req)]);
   assert.deepEqual(replies.map(x=>x.replayed).sort(),[false,true]);assert.ok(replies.every(x=>x.status==='saved'));
   saved=replies.find(x=>!x.replayed);assert.deepEqual(replies[0].current,replies[1].current);
   assert.deepEqual(saved.current.purchase,initial.purchase);assert.deepEqual(saved.current.plan.value,change.value);assert.equal((await record(a,req)).length,1);
   const board=async actor=>data(await actor.client.from('akatsuki_purchases').select('seq,from_app,payload,reply,plan_key,plan_shop').eq('plan_key',t.key),'R016 purchase board');
   const [ab,bb]=await Promise.all([board(a),board(b)]);assert.equal(ab.length,1);assert.equal(bb.length,1);
   assert.equal(ab[0].seq,t.seq);assert.equal(ab[0].plan_shop,'Paper Shop');assert.deepEqual(ab[0].payload,initial.purchase.payload);
   assert.equal(bb[0].seq,foreign.seq);assert.equal(bb[0].plan_shop,null);
   const changes=[put('別の店'),remove],race=await Promise.all(changes.map((c,i)=>write(i?other:a,t,saved.current.revision,c)));
   assert.deepEqual(race.map(x=>x.status).sort(),['conflict','saved']);
   assert.deepEqual(race[0].current,race[1].current);
   const replay=await write(a,t,initial.revision,change,req);assert.equal(replay.replayed,true);assert.deepEqual(replay.current,race[0].current);
   await denied(await raw(a,t,initial.revision,put('別の店'),req),'Altered original purchase UUID','22023');
  });
  await check('N6A real Cost close commits while new plan waits; stale revision conflicts and fresh closed request is durably refused',async()=>{
   second=await read(a,t2);const req=randomUUID(),change=put();
   const claim="set local role authenticated;select set_config('request.jwt.claim.sub',"+lit(a.id)+",true);select set_config('request.jwt.claims',"+lit({sub:a.id,role:'authenticated',is_anonymous:false})+",true);";
   const invoke="public.ga_wf_purchase_plan_write("+lit(t2)+"::jsonb,"+lit(second.revision)+","+lit(change)+"::jsonb,"+lit(req)+"::uuid)";
   const holding="update akatsuki_requests set reply=jsonb_build_object('status','logged','shop','Actual Cost shop'),reply_seq=nextval('akatsuki_seq') where user_id="+lit(a.id)+" and seq="+t2.seq;
   const waiting="begin;"+claim+"do $$declare r jsonb;begin r:="+invoke+";if r->>'status'='conflict' and r->'current'->>'availability'='closed' then raise exception 'observed exact closed source conflict';end if;end$$;commit;";
   await withBlockedWriter(96,holding,waiting,/observed exact closed source conflict/);
   const closed=await read(a,t2);assert.equal(closed.availability,'closed');assert.equal(closed.purchase.reply.shop,'Actual Cost shop');
   const before=await evidence(false),conflict=await write(a,t2,second.revision,change,req);
   assert.equal(conflict.status,'conflict');assert.deepEqual(conflict.current,closed);assert.equal((await record(a,req)).length,0);
   const id=randomUUID();reject(await write(a,t2,closed.revision,change,id),a,t2,closed.revision,change,id,'purchase_closed');
   assertSharedEvidenceUnchanged(before,await evidence(false),'closed purchase refusal preserves state');
   const ledger=await record(a,id);assert.equal(ledger.length,1);
   reject(await write(a,t2,closed.revision,change,id),a,t2,closed.revision,change,id,'purchase_closed',true);
   assert.deepEqual(await record(a,id),ledger);
  });
  await check('N6A real ambiguous legacy keys and deleted shops fail closed; re-enrollment does not rewrite outcome',async()=>{
   const duplicate=await source(a,t.key,'sukkiri',{status:'logged'}),ambiguous=await read(a,t);
   assert.equal(ambiguous.availability,'ambiguous');const req=randomUUID(),change=put(),before=await evidence(false);
   reject(await write(a,t,ambiguous.revision,change,req),a,t,ambiguous.revision,change,req,'purchase_ambiguous');
   assertSharedEvidenceUnchanged(before,await evidence(false),'ambiguous purchase refusal');
   await sql("delete from akatsuki_requests where user_id="+lit(a.id)+" and seq="+duplicate.seq);
   const current=await read(a,t);assert.equal(current.availability,'open');
   const replay=await write(a,t,ambiguous.revision,change,req);reject(replay,a,t,ambiguous.revision,change,req,'purchase_ambiguous',true);
   assert.deepEqual(replay.current,current);
   await sql("delete from cost_management_shops where user_id="+lit(a.id)+" and name='Paper Shop'");
   const id=randomUUID(),prior=await evidence(false);
   reject(await write(a,t,current.revision,change,id),a,t,current.revision,change,id,'shop_unavailable');
   assertSharedEvidenceUnchanged(prior,await evidence(false),'shop refusal preserves state');
   await gate(a,false);const disabled=await evidence();await denied(await raw(a,t,ambiguous.revision,change,req),'Revoked outcome replay');assertSharedEvidenceUnchanged(disabled,await evidence(),'revoked exact replay');
   await gate(a,true);
   reject(await write(a,t,current.revision,change,id),a,t,current.revision,change,id,'shop_unavailable',true);
   for(const actor of actors){const d=await actor.client.from('wf_purchase_plan_outcomes').select('*');assert.ok(d.error&&d.data===null);}
  });
 }finally{await gate(a,false);await gate(b,false);}
}
