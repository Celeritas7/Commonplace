import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,createHash} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {prepareHttpsSchemaCandidate} from '../acceptance/ea-5r2-private-schema.mjs';
import {prepareOperationalUpgrade} from '../acceptance/ea-5r7-operational-upgrade.mjs';
import {preparePreauthorizedUpgrade} from '../acceptance/ea-5r7-preauthorized-upgrade.mjs';
import {createPreparedHttpsStore} from '../acceptance/ea-5r2-capability-store.mjs';
import {createReviewHttpsTransport} from '../acceptance/ea-5r2-https-transport.mjs';
import {PROJECT_REF} from '../acceptance/ea-5r2-runtime-transport.mjs';
import {validateStudioSnapshot,createRestrictedAdminAPI} from '../admin/restricted-excel.mjs';
import {createRequestCore} from '../acceptance/ea-5r2-request-core.mjs';
const random=()=>randomBytes(32).toString('hex');
const hash=x=>createHash('sha256').update(x).digest('hex');
const packageId='00000000-0000-4000-8000-000000000004',defaultPackage='00000000-0000-4000-8000-000000000001';
const command=(email,extra={})=>({op:'save',id:null,revision:0,email,displayName:'Synthetic learner',mask:5,packageId,version:1,expiresAt:null,...extra});
const fixture=async()=>{
 const seed=new PGlite();let data;try{data=await seed.dumpDataDir('none');}finally{await seed.close();}
 const db=new PGlite({loadDataDir:data,database:'postgres'});
 try{
  await db.exec('set session authorization postgres;');
  await db.exec("create role anon nologin;create role authenticated nologin;create role authenticator nologin;create role service_role nologin;grant usage on schema public to anon;create table public.incumbent_witness(id int primary key);insert into public.incumbent_witness values(1);");
  await db.exec((await prepareHttpsSchemaCandidate({mode:'review-only'})).sql);
  const keys=Object.fromEntries(['admission','delivery','admin'].map(k=>[k,random()]));
  await db.transaction(async tx=>{await tx.exec('set local role cp_excel_owner');for(const [cap,key] of Object.entries(keys))await tx.query("insert into cp_excel_rpc_private.capability_keys values($1,decode($2,'hex'))",[cap,key]);});
  const invoke=createReviewHttpsTransport({mode:'review-only',projectRef:PROJECT_REF,publishableKey:'sb_publishable_fixture_only_1234567890',keys,transport:async(_url,opts)=>{
   const b=JSON.parse(opts.body),value=await db.transaction(async tx=>{await tx.exec('set local role anon');return (await tx.query('select public.cp_excel_https_v1($1::text,$2::bigint,$3::text,$4::text,$5::text) value',[b.capability,b.issued_at,b.nonce,b.request,b.proof])).rows[0].value;});
   return new Response(JSON.stringify(value),{status:200,headers:{'content-type':'application/json'}});
  }});
  const store=createPreparedHttpsStore({mode:'review-only',invoke});
  async function flow(purpose){const s=random(),b=random(),n=random(),v=random(),t=random();assert.equal(await store.begin(s,b,n,v,purpose),true);assert.equal((await store.consume(s,b)).purpose,purpose);return {s,b,t};}
  async function login(email,sub){const f=await flow('learner');return {...f,result:await store.learnerLogin(f.s,f.b,email,sub,f.t)};}
  const af=await flow('admin');assert.equal(await store.adminLogin(af.s,af.b,af.t),true);
  const admin=async(op,args={})=>{const v=await store.adminAction(af.b,af.t,op,args);assert.equal(v.allowed,true);return v.value;};
  const snapshot=async()=>validateStudioSnapshot(await admin('studioSnapshot'));
  const row=async id=>(await snapshot()).members.find(m=>m.id===id);
  const policy=async id=>(await snapshot()).access?.find(p=>p.id===id);
  await db.exec((await prepareOperationalUpgrade({mode:'review-only',from:'baseline',target:'packages'})).forward);
  return {db,store,invoke,af,flow,login,admin,snapshot,row,policy};
 }catch(e){await db.close();throw e;}
};
test('Step 1A review packets require exact package-only definitions and cannot authorize hosted changes',async()=>{
 const p=await preparePreauthorizedUpgrade({mode:'review-only'});
 assert.equal(hash(p.forward),p.forwardSha256);assert.equal(hash(p.rollback),p.rollbackSha256);
 assert.equal(p.hostedInstallationAuthorized,false);
 assert.match(p.forward,/Step 1A source or authority mismatch/);
 assert.match(p.rollback,/rollback requires retained-policy review/);
 assert.doesNotMatch(p.forward,/\bdrop\s+(table|schema|role)\b/i);
 await assert.rejects(()=>preparePreauthorizedUpgrade({mode:'live'}));
 const plan=await prepareOperationalUpgrade({mode:'review-only',from:'packages',target:'preauthorized'});
 assert.equal(plan.forward,p.forward);assert.equal(plan.activationAllowed,false);
 assert.equal(plan.flags.CP_EXCEL_PACKAGES_ENABLED,'true');
 for(const k of ['CONTENT','PERFORMANCE','WORKBOOKS','OFFLINE'])assert.equal(plan.flags['CP_EXCEL_'+k+'_ENABLED'],'false');
 await assert.rejects(()=>prepareOperationalUpgrade({mode:'review-only',from:'baseline',target:'preauthorized'}));
 const online=await prepareOperationalUpgrade({mode:'review-only',from:'preauthorized',target:'online'});
 assert.equal(online.offlineInstalled,false);assert.equal(online.workbookCapacityApprovalRequired,true);assert.equal(online.hostedInstallationAuthorized,false);
});
test('Step 1A real signed private bridge: preserved incumbents, preauthorized identity, expiry, lifecycle, ACLs and history',async()=>{
 const {db,store,invoke,af,login,admin,snapshot,row,policy}=await fixture();
 try{
  const incumbent='existing@example.invalid',incumbentSub='existing-sub';
  const id=await admin('prepare',{email:incumbent});
  assert.equal((await login(incumbent,incumbentSub)).result,'unassigned');
  await admin('complete',{id,revision:(await row(id)).revision});
  await admin('sections',{id,revision:(await row(id)).revision,status:'active',mask:3});
  await admin('packageAssign',{id,revision:(await row(id)).revision,packageId:defaultPackage,version:1});
  const before=await login(incumbent,incumbentSub);assert.equal(before.result,'ready');
  const oldPending=await admin('prepare',{email:'old-pending@example.invalid'});
  const beforeRows=(await snapshot()).members;
  const beforePackages=await admin('packageSnapshot');
  const aclQuery="select proname,proacl::text,proowner::int from pg_proc where oid in ('cp_excel_private.observe_google(text,text,text)'::regprocedure,'cp_excel_private.studio_snapshot()'::regprocedure,'cp_excel_rpc_private.invoke(text,bigint,text,text,text)'::regprocedure) order by proname";
  const beforeAcl=(await db.query(aclQuery)).rows;
  const packet=await preparePreauthorizedUpgrade({mode:'review-only'});
  await db.exec(packet.forward);
  assert.deepEqual((await db.query(aclQuery)).rows,beforeAcl);
  assert.deepEqual((await snapshot()).members,beforeRows);
  assert.deepEqual(await admin('packageSnapshot'),beforePackages);
  assert.equal((await snapshot()).registration_mode,'preauthorized');assert.deepEqual((await snapshot()).access,[]);
  assert.equal((await store.learnerPackage(before.b,before.t)).mask,3);
  assert.equal((await login('old-pending@example.invalid','pending-sub')).result,'denied');
  assert.equal((await row(oldPending)).identity_bound,false);
  assert.equal((await login('unapproved@example.invalid','outsider')).result,'denied');
  await assert.rejects(()=>admin('prepare',{email:'legacy-write@example.invalid'}));
  await assert.rejects(async()=>admin('sections',{id,revision:(await row(id)).revision,status:'active',mask:127}));
  await assert.rejects(async()=>admin('packageAssign',{id,revision:(await row(id)).revision,packageId,version:1}));
  const email='new@example.invalid',sub='verified-new-sub';
  assert.deepEqual(await store.adminAction(random(),random(),'preauthManage',command(email)),{allowed:false});
  assert.equal((await store.adminAction(af.b,af.t,'preauthManage',command(email,{mask:0}))).invalid,true);
  await assert.rejects(()=>invoke('admin','admin_action',[hash(af.b),hash(af.t),'preauthManage',[command(email,{mask:128})]]));
  await assert.rejects(()=>admin('preauthManage',command(email,{packageId:'00000000-0000-4000-8000-000000000099'})));
  const grant=await admin('preauthManage',command(email));
  assert.equal(grant.revision,1);assert.equal((await row(grant.id)).identity_bound,false);
  assert.equal((await policy(grant.id)).state,'granted');assert.equal((await policy(grant.id)).mask,5);
  assert.equal((await policy(grant.id)).expiresAt,null);assert.equal((await policy(grant.id)).firstSignIn,null);
  assert.equal((await row(grant.id)).section_mask,0);
  await assert.rejects(()=>admin('preauthManage',command(email)));
  assert.equal((await login(email,incumbentSub)).result,'denied');
  assert.equal((await row(grant.id)).identity_bound,false);
  const admitted=await login(email,sub);assert.equal(admitted.result,'ready');
  const first=await policy(grant.id);assert.equal(first.state,'active');assert.ok(first.firstSignIn);
  assert.equal((await row(grant.id)).section_mask,5);
  let access=await store.learnerPackage(admitted.b,admitted.t);
  assert.equal(access.mask,5);assert.equal(access.package.id,packageId);
  assert.equal((await login(email,'different-sub')).result,'denied');
  assert.equal((await store.learnerPackage(admitted.b,admitted.t)).mask,5);
  const active=await row(grant.id);
  await assert.rejects(()=>admin('preauthManage',command(email,{id:grant.id,revision:grant.revision,mask:127})));
  await admin('preauthManage',command(email,{id:grant.id,revision:active.revision,mask:2,packageId:defaultPackage}));
  assert.equal(await store.learnerPackage(admitted.b,admitted.t),null);
  const second=await login(email,sub);access=await store.learnerPackage(second.b,second.t);
  assert.equal(access.mask,2);assert.equal(access.package.id,defaultPackage);
  const expiry=new Date(Date.now()+300000).toISOString();
  await admin('preauthManage',command(email,{id:grant.id,revision:(await row(grant.id)).revision,mask:2,packageId:defaultPackage,expiresAt:expiry}));
  const third=await login(email,sub);assert.equal(third.result,'ready');
  const sessionEnd=(await db.query('select expires_at from cp_excel_private.sessions where member_id=$1',[grant.id])).rows[0].expires_at;
  assert.equal(new Date(sessionEnd).toISOString(),expiry);
  // Model elapsed time in this disposable fixture, not in production.
  await db.query("update cp_excel_private.sessions set expires_at=clock_timestamp()-interval '1 second' where member_id=$1",[grant.id]);
  await db.query("update cp_excel_private.access_policy set expires_at=clock_timestamp()-interval '1 second' where member_id=$1",[grant.id]);
  assert.equal(await store.learnerPackage(third.b,third.t),null);
  assert.equal((await policy(grant.id)).state,'expired');
  assert.equal((await login(email,sub)).result,'denied');
  await admin('preauthManage',command(email,{id:grant.id,revision:(await row(grant.id)).revision,mask:2}));
  const restored=await login(email,sub);assert.equal(restored.result,'ready');
  await admin('preauthManage',{op:'disable',id:grant.id,revision:(await row(grant.id)).revision,state:'suspended'});
  assert.equal((await policy(grant.id)).state,'suspended');assert.equal((await policy(grant.id)).mask,2);
  assert.equal(await store.learnerPackage(restored.b,restored.t),null);
  assert.equal((await login(email,sub)).result,'denied');
  await admin('preauthManage',command(email,{id:grant.id,revision:(await row(grant.id)).revision,mask:2}));
  assert.equal((await policy(grant.id)).state,'granted');
  assert.equal((await login(email,sub)).result,'ready');
  await admin('preauthManage',{op:'disable',id:grant.id,revision:(await row(grant.id)).revision,state:'revoked'});
  assert.equal((await policy(grant.id)).state,'revoked');assert.equal((await login(email,sub)).result,'denied');
  await admin('preauthManage',command(email,{id:grant.id,revision:(await row(grant.id)).revision,mask:1}));
  assert.equal((await login(email,'replacement-sub')).result,'denied');
  assert.equal((await login(email,sub)).result,'ready');
  assert.equal((await policy(grant.id)).firstSignIn,first.firstSignIn);
  assert.equal((await row(grant.id)).section_mask,1);
  const never=await admin('preauthManage',command('never@example.invalid'));
  await admin('preauthManage',{op:'disable',id:never.id,revision:never.revision,state:'revoked'});
  assert.equal((await policy(never.id)).state,'revoked');
  assert.equal((await row(never.id)).identity_bound,false);
  assert.equal((await login('never@example.invalid','never-sub')).result,'denied');
  await admin('preauthManage',command('never@example.invalid',{id:never.id,revision:(await row(never.id)).revision}));
  assert.equal((await login('never@example.invalid','never-sub')).result,'ready');
  const history=await admin('preauthHistory',{id:grant.id});
  assert.ok(history.some(e=>e.action==='access_granted'&&e.details.mask===5));
  assert.ok(history.some(e=>e.action==='access_regranted'&&e.details.mask===1));
  assert.ok(history.some(e=>e.action==='access_activated'));
  assert.equal((await db.query('select id from public.incumbent_witness')).rows[0].id,1);
  for(const role of ['anon','authenticated','cp_excel_delivery','cp_excel_admin','cp_excel_admission']){
   await assert.rejects(()=>db.transaction(async tx=>{await tx.exec('set local role '+role);await tx.query('select * from cp_excel_private.access_policy');}),e=>e.code==='42501');
   await assert.rejects(()=>db.transaction(async tx=>{await tx.exec('set local role '+role);await tx.query('select cp_excel_private.learner_access_history($1::uuid)',[grant.id]);}),e=>e.code==='42501');
  }
  await assert.rejects(()=>db.exec(packet.rollback),/retained-policy review/);
  await db.exec('rollback');
  assert.equal((await policy(grant.id)).state,'active');
  assert.equal((await store.learnerPackage(before.b,before.t)).mask,3);
 }finally{await db.close();}
});
test('Step 1A pristine rollback preserves the earlier individual approval mode',async()=>{
 const {db,snapshot}=await fixture();
 try{
  const packet=await preparePreauthorizedUpgrade({mode:'review-only'});
  await db.exec(packet.forward);assert.equal((await snapshot()).registration_mode,'preauthorized');
  await db.exec(packet.rollback);assert.equal((await snapshot()).registration_mode,'email-approval');
 }finally{await db.close();}
});
test('new routes retain administrator context, same-origin POST and package feature boundary',async()=>{
 const origin='https://preauth-route.example.invalid',cookies={flow:'flow',learner:'learner',admin:'admin'},b=random(),t=random();
 const calls=[];
 const store={learnerPackage:async()=>null,adminAction:async(anchor,token,op,data)=>{calls.push([anchor,token,op,data]);return {allowed:true,value:{id:packageId,revision:1}};}};
 const options={origin,cookies,administrator:{email:'owner@example.invalid',sub:'owner'},profile:{issuer:'https://accounts.example.invalid',clientId:'fixture',authorizationEndpoint:'https://accounts.example.invalid/auth'},verify:async()=>{throw Error('No provider');},store,scoped:new Map(),adminStudio:true,readShell:()=>null};
 const enabled=createRequestCore({...options,packagesEnabled:true}),disabled=createRequestCore(options);
 const context=hash('ea5r2-admin-context-v1:'+t),data=command('test@example.invalid');
 const req=(headers={})=>new Request(origin+'/admin/learner-access',{method:'POST',headers:{Cookie:'flow='+b+'; admin='+t,Origin:origin,'Content-Type':'application/json','X-CP-Admin-Context':context,...headers},body:JSON.stringify(data)});
 assert.equal((await disabled(req())).status,404);
 assert.equal((await enabled(req({Cookie:''}))).status,401);
 assert.equal((await enabled(req({'X-CP-Admin-Context':random()}))).status,401);
 assert.equal((await enabled(req({Origin:'https://foreign.example.invalid'}))).status,403);
 assert.equal(calls.length,0);
 assert.equal((await enabled(req())).status,200);assert.deepEqual(calls,[[b,t,'preauthManage',data]]);
 const api=createRestrictedAdminAPI({context,transport:async()=>{throw Error('No request before confirmed mode');}});
 await assert.rejects(()=>api.manageAccess(data),/unavailable/);
});
