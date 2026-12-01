import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {costCommit,costSources,prepareCostClient} from '../acceptance/review3-cost/prepare-client.mjs';
import {protocolFixture,access,users} from './roadmap-hub-protocol-support.mjs';

const plain=x=>JSON.parse(JSON.stringify(x));
function instantiate(client,adapter,supabase){
 const store=new Map([['akatsuki_outbox_cost','original pending bytes'],['notes','keep'],['offline-pack','keep']]);
 const window={addEventListener(){}};
 const localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
 const context={window,localStorage,navigator:{onLine:true},console};
 runInNewContext(client,context,{filename:'cost-sdk.js'});
 runInNewContext(adapter,context,{filename:'cost-adapter.js'});
 return {cost:window.CostHub(supabase),requestHub:window.Akatsuki(supabase,'cost'),store};
}

test('Review 3 Cost: exact historical SDK pins and narrowly prepared document denial',async()=>{
 assert.match(costCommit,/^[a-f0-9]{40}$/);
 const {sdk,adapter}=await costSources(),original=sdk.toString('utf8'),prepared=prepareCostClient(sdk);
 assert.throws(()=>prepareCostClient(Buffer.concat([sdk,Buffer.from('\n// drift\n')])),/source drift/);
 const before='      /** Document pattern',after='      /** Read a whole doc re-grouped by path:';
 assert.equal(prepared.slice(0,prepared.indexOf('      // Candidate 36:')),original.slice(0,original.indexOf(before)));
 assert.equal(prepared.slice(prepared.indexOf(after)),original.slice(original.indexOf(after)));
 assert.doesNotMatch(prepared,/\.from\('akatsuki_state'\)/);
 const calls=[];
 const supabase={from(table){return {
  upsert:async (row,options)=>{calls.push({table,op:'upsert',row:plain(row),options:plain(options)});return {error:null}},
  update(row){return {match:async target=>{calls.push({table,op:'update',row:plain(row),target:plain(target)});return {error:null}}}},
  select(){return {eq:async()=>{calls.push({table,op:'read'});return {data:[{path:'fixture',owner_app:'cost',scalar:false}],error:null}}}}
 }}};
 const old=instantiate(original,adapter.toString('utf8'),supabase);
 await old.cost.hub.put('fixture','path','item',{saved:true});
 await old.requestHub.remove('fixture','path','item');
 assert.deepEqual(calls.map(x=>[x.table,x.op]),[['akatsuki_state','upsert'],['akatsuki_state','update']]);
 const staged=instantiate(prepared,adapter.toString('utf8'),supabase);
 const beforeStorage=[...staged.store];
 for(const hub of [staged.cost.hub,staged.requestHub]){
  await assert.rejects(()=>hub.put('fixture','path','item',{saved:true}),/reviewed contract/);
  await assert.rejects(()=>hub.remove('fixture','path','item'),/reviewed contract/);
 }
 assert.equal(calls.length,2);
 const read=await staged.cost.hub.doc('fixture');
 assert.deepEqual(plain(read),{value:{fixture:false},owners:{fixture:'cost'}});
 assert.deepEqual(calls[2],{table:'akatsuki_docs',op:'read'});
 assert.deepEqual([...staged.store],beforeStorage);
});

test('Review 3 Cost: retained active publication and exact-seq order ACK wire shapes; not cutover approval',async()=>{
 const {sdk,adapter}=await costSources(),calls=[];
 const supabase={async rpc(fn,args){calls.push({fn,args:plain(args)});return {data:fn==='akatsuki_publish'?[{seq:71,status:'pending'}]:null,error:null}}};
 const {cost,requestHub,store}=instantiate(prepareCostClient(sdk),adapter.toString('utf8'),supabase);
 const beforeStorage=[...store];
 await requestHub.publish({to:'wf',kind:'request.created',addr:{id:'req'},payload:{id:'req'},clock:'2026-12-01',key:'cost:request.created:req'});
 assert.deepEqual(calls[0],{fn:'akatsuki_publish',args:{p:{from_app:'cost',to_app:'wf',kind:'request.created',src_addr:{id:'req'},src_clock:'2026-12-01',payload:{id:'req'},idempotency_key:'cost:request.created:req'}}});
 await cost.orderResolved({seq:72,payload:{order_id:'synthetic'}},'logged',{expenseIds:['expense-a','expense-b']});
 assert.equal(calls[1].fn,'akatsuki_ack');
 const ack=calls[1].args;
 assert.equal(ack.p_app,'cost');assert.equal(ack.p_seq,72);assert.equal(ack.p_status,'delivered');
 assert.deepEqual(ack.p_b_addr,{id:'expense-a',ids:['expense-a','expense-b']});
 assert.equal(ack.p_reply.order_id,'synthetic');assert.equal(ack.p_reply.status,'logged');assert.deepEqual(ack.p_reply.expense_ids,['expense-a','expense-b']);
 assert.ok(Number.isFinite(Date.parse(ack.p_reply.at)));
 assert.deepEqual([...store],beforeStorage);
});

test('Review 3 Cost: actual legacy purchase adapter discards original seq; pinned R017 chooses a later same-address event',async()=>{
 const {sdk,adapter}=await costSources(),db=await protocolFixture(),{as}=access(db);
 const address={id:'synthetic-purchase',opaque:{keep:'exact'}},payload={id:'synthetic-purchase'};
 try{
  await db.exec('reset role');
  for(const [seq,owner,target] of [[101,users.a,'cost'],[102,users.a,'cost'],[103,users.b,'cost'],[104,users.a,'other']]){
   await db.query("insert into akatsuki_requests(seq,user_id,from_app,to_app,kind,src_addr,payload,idempotency_key) values($1,$2,'sukkiri',$3,'purchase_request',$4,$5,$6)",[seq,owner,target,address,payload,'review3-cost:'+seq]);
  }
  const calls=[];
  const supabase={async rpc(fn,args){
   calls.push({fn,args:plain(args)});assert.equal(fn,'akatsuki_reply');
   const {p_app,p_from_app,p_kind,p_src_addr,p_reply}=args;
   const r=await as(users.a,'select akatsuki_reply($1,$2,$3,$4,$5) seq',[p_app,p_from_app,p_kind,plain(p_src_addr),plain(p_reply)]);
   return {data:Number(r.rows[0].seq),error:null};
  }};
  // Preserve the historical positive witness, not an approved replacement.
  const {cost}=instantiate(sdk.toString('utf8'),adapter.toString('utf8'),supabase);
  const result=await cost.purchaseResolved({seq:101,from_app:'sukkiri',src_addr:address,payload},'logged',['expense-a'],{shop:'Synthetic shop',category:'Food'});
  assert.equal(calls.length,1);assert.equal(calls[0].fn,'akatsuki_reply');
  assert.equal(Object.hasOwn(calls[0].args,'p_seq'),false);
  assert.equal(result,102); // success returned for a different event than the reviewed one
  await db.exec('reset role');
  const rows=(await db.query('select seq,reply,reply_seq from akatsuki_requests where seq between 101 and 104 order by seq')).rows;
  assert.deepEqual(rows.map(r=>Number(r.seq)),[101,102,103,104]);
  for(const row of [rows[0],rows[2],rows[3]]){assert.equal(row.reply,null);assert.equal(row.reply_seq,null)}
  assert.deepEqual(rows[1].reply,calls[0].args.p_reply);assert.notEqual(rows[1].reply_seq,null);
 }finally{await db.close()}
});
