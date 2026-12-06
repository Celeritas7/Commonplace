import {readFile} from 'node:fs/promises';
// Real PostgREST acceptance on the existing owned disposable EA-4 local stack.
// Never uses a hosted URL, project credential, provider exchange or live data.
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {prepareHttpsSchemaCandidate} from './ea-5r2-private-schema.mjs';
import {createPreparedHttpsStore} from './ea-5r2-capability-store.mjs';
import {HTTPS_RPC_URL,createReviewHttpsTransport} from './ea-5r2-https-transport.mjs';
import {PROJECT_REF} from './ea-5r2-runtime-transport.mjs';
const local='http://127.0.0.1:54321/rest/v1/rpc/cp_excel_https_v1';
const token=()=>randomBytes(32).toString('hex');
export async function ea5r4HttpsLocalAcceptance({sql,check,anon,fetchLocal,rememberSecret}){
 assert.equal(typeof sql,'function');assert.equal(typeof check,'function');assert.equal(typeof fetchLocal,'function');
 assert.equal(typeof anon,'string');assert.equal(typeof rememberSecret,'function');
 await check('EA-5R4 actual local PostgREST signed private RPC and atomic admin lifecycle',async()=>{
  const incumbent=()=>sql("select jsonb_build_object('members',(select count(*) from public.cp_memberships),'auth',(select count(*) from auth.users),'state',(select count(*) from public.cp_study_state),'public_acl',(select nspacl::text from pg_namespace where nspname='public'))::text");
  const before=await incumbent();
  const candidate=await prepareHttpsSchemaCandidate({mode:'review-only'});
  await sql(candidate.sql);
  assert.equal(await sql("select pg_has_role(current_user,'cp_excel_owner','SET')"),'t');
  const keys=Object.fromEntries(['admission','delivery','admin'].map(cap=>[cap,token()]));
  for(const [cap,key] of Object.entries(keys)){
   rememberSecret(key);
   await sql("begin; set local role cp_excel_owner; insert into cp_excel_rpc_private.capability_keys values('"+cap+"',decode('"+key+"','hex')); commit;");
  }
  await sql("notify pgrst, 'reload schema';");
  const headers={apikey:anon,Authorization:'Bearer '+anon,'Content-Type':'application/json','Content-Profile':'public'};
  const bogus={capability:'delivery',issued_at:Math.floor(Date.now()/1000),nonce:token(),request:JSON.stringify({op:'http_learner_sections',args:[token(),token()]}),proof:token()};
  // Poll only the unsigned no-op until the local schema cache sees the RPC.
  // Never retry a signed request after an uncertain response.
  let seen=false;
  for(let i=0;i<20;i++){
   const r=await fetchLocal(local,{method:'POST',headers,body:JSON.stringify(bogus)});
   if(r.status===200){assert.deepEqual(await r.json(),{accepted:false});seen=true;break;}
   const error=await r.json();
   assert.equal(error.code,'PGRST202','only local schema cache warmup may retry');
   await new Promise(resolve=>setTimeout(resolve,250));
  }
  assert.ok(seen,'local RPC schema cache ready');
  let last=null;
  const transport=async(url,opts)=>{
   assert.equal(url,HTTPS_RPC_URL);
   assert.equal(opts.method,'POST');assert.equal(opts.redirect,'error');
   last=opts.body;
   // Translate only the synthetic request to the exact owned local endpoint.
   // The local stack's legacy anon key is never used for a hosted request.
   const r=await fetchLocal(local,{...opts,headers:{...opts.headers,...headers}});
   return new Response(r.body,{status:r.status,headers:r.headers});
  };
  const invoke=createReviewHttpsTransport({mode:'review-only',projectRef:PROJECT_REF,publishableKey:'sb_publishable_fixture_only_1234567890',keys,transport});
  const store=createPreparedHttpsStore({mode:'review-only',invoke});
  const b=token(),s=token(),t=token(),n=token(),v=token();
  assert.equal(await store.begin(s,b,n,v,'admin'),true);
  assert.equal((await store.consume(s,b)).purpose,'admin');
  assert.equal(await store.adminLogin(s,b,t),true);
  assert.deepEqual(await store.adminAction(token(),t,'studioCheck',{}),{allowed:false});
  assert.deepEqual(await store.adminAction(b,t,'studioCheck',{}),{allowed:true,value:true});
  const replay=await fetchLocal(local,{method:'POST',headers,body:last});
  assert.equal(replay.status,200);assert.deepEqual(await replay.json(),{accepted:false});
  const {value:id}=await store.adminAction(b,t,'prepare',{email:'https-local-learner@example.invalid'});
  assert.equal(typeof id,'string');
  assert.equal((await store.adminAction(b,t,'window',{minutes:10})).value,true);
  const lb=token(),ls=token(),lt=token();
  assert.equal(await store.begin(ls,lb,n,v,'learner'),true);
  assert.equal((await store.consume(ls,lb)).purpose,'learner');
  assert.equal(await store.learnerLogin(ls,lb,'https-local-learner@example.invalid','fixture-subject',lt),'unassigned');
  let member=(await store.adminAction(b,t,'studioSnapshot',{})).value.members.find(m=>m.id===id);
  assert.equal(member.approval_state,'verified');
  assert.equal((await store.adminAction(b,t,'complete',{id,revision:member.revision})).allowed,true);
  member=(await store.adminAction(b,t,'studioSnapshot',{})).value.members.find(m=>m.id===id);
  assert.equal((await store.adminAction(b,t,'sections',{id,revision:member.revision,status:'active',mask:4})).allowed,true);
  const ls2=token(),lt2=token();
  assert.equal(await store.begin(ls2,lb,n,v,'learner'),true);
  assert.ok(await store.consume(ls2,lb));
  assert.equal(await store.learnerLogin(ls2,lb,'https-local-learner@example.invalid','fixture-subject',lt2),'ready');
  assert.equal(await store.learnerSections(lb,lt2),4);
  assert.equal(await store.learnerSections(token(),lt2),0);
  member=(await store.adminAction(b,t,'studioSnapshot',{})).value.members.find(m=>m.id===id);
  assert.equal((await store.adminAction(b,t,'sections',{id,revision:member.revision,status:'revoked',mask:0})).allowed,true);
  assert.equal(await store.learnerSections(lb,lt2),0);
  await store.adminClose(t);
  assert.deepEqual(await store.adminAction(b,t,'studioCheck',{}),{allowed:false});
  assert.equal(await incumbent(),before);
  assert.equal(await sql("select count(*) from pg_roles where rolname in ('cp_excel_owner','cp_excel_admission','cp_excel_delivery','cp_excel_admin') and rolcanlogin"),'0');
  assert.equal(await sql("select has_table_privilege('anon','cp_excel_rpc_private.capability_keys','SELECT') or has_table_privilege('anon','cp_excel_private.members','SELECT')"),'f');
  const rollback=await readFile(new URL('./ea-5r4-https-rollback.sql',import.meta.url),'utf8');
  await sql(rollback);
  assert.equal(await sql("select count(*) from pg_roles where rolname in ('cp_excel_owner','cp_excel_admission','cp_excel_delivery','cp_excel_admin')"),'0');
  assert.equal(await sql("select count(*) from pg_namespace where nspname in ('cp_excel_private','cp_excel_rpc_private')"),'0');
  assert.equal(await sql("select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='cp_excel_https_v1'"),'0');
  assert.equal(await incumbent(),before);
  // Reinstall exact candidate after rollback: no residual object/role collision.
  await sql(candidate.sql);
  await sql(rollback);
  assert.equal(await incumbent(),before);
 });
}
