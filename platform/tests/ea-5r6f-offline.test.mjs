import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,randomBytes,randomUUID,createHash,verify} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {prepareHttpsSchemaCandidate} from '../acceptance/ea-5r2-private-schema.mjs';
import {preparePackageUpgrade} from '../acceptance/ea-5r6b-package-upgrade.mjs';
import {prepareContentUpgrade} from '../acceptance/ea-5r6d-content-upgrade.mjs';
import {preparePerformanceUpgrade} from '../acceptance/ea-5r6e-performance-upgrade.mjs';
import {prepareOfflineUpgrade} from '../acceptance/ea-5r6f-offline-upgrade.mjs';
import {createPreparedHttpsStore} from '../acceptance/ea-5r2-capability-store.mjs';
import {createReviewHttpsTransport} from '../acceptance/ea-5r2-https-transport.mjs';
import {PROJECT_REF} from '../acceptance/ea-5r2-runtime-transport.mjs';
import {buildFixtureSectionCurriculum} from '../acceptance/ea-5r2-section-curriculum.mjs';
import {pages} from '../acceptance/ea-5r2-section-runtime.mjs';
import {createRequestCore} from '../acceptance/ea-5r2-request-core.mjs';
import {DEFAULT_PACKAGE} from '../acceptance/ea-5r6b-packages.mjs';
import {performanceSectionRevision} from '../acceptance/ea-5r6e-performance.mjs';
import {buildOfflineLesson,createRestrictedOffline,validOfflineSnapshot,OFFLINE_MAX_BYTES} from '../acceptance/ea-5r6f-offline.mjs';
const origin='https://saved-study.example.invalid',lesson='Section_1_Study.html';
const pair=generateKeyPairSync('ec',{namedCurve:'prime256v1'}),privateJwk=pair.privateKey.export({format:'jwk'});
const p={id:DEFAULT_PACKAGE,version:1,title:'General office',description:'Reviewed',templates:Array(7).fill('general-office')};
const owner='10000000-0000-4000-8000-000000000001',quizId='10000000-0000-4000-8000-000000000002';
const quiz={id:quizId,version:1,revision:2,status:'published',section:1,lesson,packageId:p.id,packageVersion:1,kind:'quiz',title:'Inventory quiz',blocks:[{kind:'question',prompt:'Which function adds numbers?',choices:['SUM','COUNT']}]};
const snapshot={owner,mask:1,package:p,records:[quiz]};
const sha=b=>createHash('sha256').update(b).digest('hex');
const verified=t=>{
 assert.equal(verify('sha256',Buffer.from(t.payload),{key:pair.publicKey,dsaEncoding:'ieee-p1363'},Buffer.from(t.signature,'base64url')),true);
 return JSON.parse(t.payload);
};
const scoped=await buildFixtureSectionCurriculum({mode:'disposable-only',sourceCommit:'31ae55624dd6011469ca6fe1ef1bdb44900d6a7e'});
test('all fourteen released lesson packets retain assigned professional engines, inline workbook generators and exact signed bytes without online dependencies',()=>{
 const all={...snapshot,mask:127},offline=createRestrictedOffline({mode:'review-only',origin,privateJwk,hours:24,scoped});
 const m=verified(offline.manifest(all)),ticket=verified(m.ticket);
 assert.equal(m.items.length,14);assert.equal(m.totalBytes,m.items.reduce((n,e)=>n+e.bytes,0));assert.ok(m.totalBytes<=OFFLINE_MAX_BYTES);
 assert.equal(ticket.owner,owner);assert.equal(ticket.mask,127);assert.equal(ticket.expiresAt-ticket.issuedAt,86400000);
 for(let n=1;n<=7;n++)for(const file of pages[n-1]){
  const a=buildOfflineLesson(scoped,all,n,file),b=buildOfflineLesson(scoped,all,n,file),packet=JSON.parse(a.bytes.toString());
  assert.equal(a.entry.sha256,sha(a.bytes));assert.deepEqual(a.bytes,b.bytes);
  assert.deepEqual(m.items.find(e=>e.section===n&&e.lesson===file),a.entry);
  assert.equal(packet.pageRevision,performanceSectionRevision(scoped,n));
  assert.match(packet.html,/Learning package: General office/);
  assert.match(packet.html,/CommonplaceExcelScenarios/);
  assert.doesNotMatch(packet.html,/<script\b[^>]*\bsrc=|<link\b|<meta name="cp-ea-context"|<html\b[^>]*data-ea-locked/);
  assert.doesNotMatch(packet.html,/\bid="ea-gate-status"|\bid="ea-account"/);
  const hashes=[...packet.html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(x=>"'sha256-"+createHash('sha256').update(x[1]).digest('base64')+"'");
  assert.deepEqual(packet.hashes,[...new Set(hashes)]);
  assert.equal(packet.records.length,n===1?1:0);
  if(n===1)assert.deepEqual(packet.records[0],quiz);
 }
 assert.equal(buildOfflineLesson(scoped,snapshot,2,'Section_2_Study.html'),null);
 assert.equal(buildOfflineLesson(scoped,snapshot,1,'../secret.html'),null);
 assert.equal(validOfflineSnapshot({...snapshot,records:[{...quiz,blocks:[{...quiz.blocks[0],answer:0,explanation:'private'}]}]}),false);
 assert.throws(()=>createRestrictedOffline({mode:'review-only',origin,privateJwk,hours:169,scoped}));
 assert.throws(()=>createRestrictedOffline({mode:'review-only',origin,privateJwk:pair.publicKey.export({format:'jwk'}),hours:24,scoped}));
 assert.throws(()=>createRestrictedOffline({mode:'hosted-candidate',origin:'https://commonplace-gamma.vercel.app',privateJwk,hours:24,scoped}));
});
test('gateway issues only a current signed learner pack; no private online fallback or cross-account sync',async()=>{
 let now=Date.now(),active=true,syncCalls=0,current=snapshot;
 const offline=createRestrictedOffline({mode:'review-only',origin,privateJwk,hours:1,scoped,now:()=>now});
 const anchor='a'.repeat(64),learner='b'.repeat(64),context=createHash('sha256').update('ea5r2-page-context-v1:'+learner).digest('hex');
 const cookies={flow:'__Host-cp_excel_flow',learner:'__Host-cp_excel_learner',admin:'__Host-cp_excel_admin'};
 const store={learnerPackage:async()=>active?{mask:current.mask,package:current.package}:null,learnerContent:async()=>[],learnerPerformance:async()=>null,
  learnerOfflineSnapshot:async(b,t)=>active&&b===anchor&&t===learner?current:null,
  learnerOfflineSync:async(b,t,o,pkg,pv,q)=>{syncCalls++;if(!active||b!==anchor||t!==learner||o!==current.owner||pkg!==current.package.id||pv!==current.package.version)return null;
   const {op,...d}=q;return {...d,seq:1,packageId:pkg,packageVersion:pv,title:lesson,correct:[],score:0,total:0,recordedAt:new Date(now).toISOString()};}};
 const config={origin,cookies,administrator:{email:'admin@example.invalid',sub:'owner'},profile:{issuer:'https://accounts.example.invalid',clientId:'fixture',authorizationEndpoint:'https://accounts.example.invalid/auth'},
  verify:async()=>{throw Error('No OAuth network');},store,scoped,adminStudio:true,packagesEnabled:true,contentEnabled:true,performanceEnabled:true,readShell:()=>null};
 const handle=createRequestCore({...config,offline}),disabled=createRequestCore(config);
 const req=(path,{method='GET',body,headers={}}={})=>new Request(origin+path,{method,headers:{cookie:cookies.flow+'='+anchor+'; '+cookies.learner+'='+learner,'x-cp-learner-context':context,...(method==='POST'?{origin,'content-type':'application/json'}:{}),...headers},body:body===undefined?undefined:JSON.stringify(body)});
 const manifest=async()=>{const r=await handle(req('/learner/offline/manifest',{method:'POST',body:{}}));assert.equal(r.status,200);return verified((await r.json()).value);};
 const m=await manifest();assert.equal(m.items.length,1);
 assert.equal((await handle(req('/learner/offline/manifest',{method:'POST',body:{},headers:{origin:'https://other.example.invalid'}}))).status,403);
 assert.equal((await handle(req('/learner/offline/manifest',{method:'POST',body:{},headers:{'x-cp-learner-context':'stale'}}))).status,403);
 assert.equal((await disabled(req('/saved-study/'))).status,404);
 assert.equal((await handle(req('/saved-study/'))).status,200);
 assert.equal((await handle(req('/saved-study/view/'+m.items[0].sha256+'.html'))).status,404);
 assert.equal((await handle(req('/learner/offline/lesson/section-2/Section_2_Study.html'))).status,403);
 const file=await handle(req('/learner/offline/lesson/section-1/'+lesson));assert.equal(file.status,200);
 assert.equal(sha(Buffer.from(await file.arrayBuffer())),m.items[0].sha256);
 const event={op:'record',eventId:randomUUID(),kind:'reading',section:1,lesson,pageRevision:m.items[0].pageRevision,contentId:'',contentVersion:0,answers:[]};
 const send=(ticket=m.ticket,q=event)=>handle(req('/learner/offline/sync',{method:'POST',body:{ticket,event:q}}));
 assert.equal((await send({...m.ticket,payload:m.ticket.payload.replace(owner,randomUUID())})).status,403);
 assert.equal((await send(m.ticket,{...event,pageRevision:'f'.repeat(64)})).status,409);
 assert.equal((await send(m.ticket,{...event,score:100})).status,400);assert.equal(syncCalls,0);
 now+=7200000;assert.equal((await send()).status,200,'expired ticket binds same-owner pending sync, never new download permission');
 current={...current,owner:randomUUID()};assert.equal((await send()).status,403);
 active=false;assert.equal((await send()).status,403);assert.equal((await handle(req('/learner/offline/lesson/section-1/'+lesson))).status,401);
 assert.equal((await handle(req('/learner/offline/manifest',{method:'POST',body:{}}))).status,401);
});
test('disposable signed database offline snapshot and sync preserve exact member/package authorization, quiz keys and rollback',async()=>{
 const seed=new PGlite();let data;try{data=await seed.dumpDataDir('none');}finally{await seed.close();}
 const db=new PGlite({loadDataDir:data,database:'postgres'});const random=()=>randomBytes(32).toString('hex');
 try{
  await db.exec('set session authorization postgres;');
  await db.exec("create role anon nologin;create role authenticated nologin;create role authenticator nologin;create role service_role nologin;grant usage on schema public to anon;create table public.incumbent_witness(id int primary key);insert into public.incumbent_witness values(1);");
  for(const packet of [await prepareHttpsSchemaCandidate({mode:'review-only'}),await preparePackageUpgrade({mode:'review-only'}),await prepareContentUpgrade({mode:'review-only'}),await preparePerformanceUpgrade({mode:'review-only'})])await db.exec(packet.sql??packet.forward);
  const patch=await prepareOfflineUpgrade({mode:'review-only'});assert.equal(patch.hostedInstallationAuthorized,false);await db.exec(patch.forward);
  const keys=Object.fromEntries(['admission','delivery','admin'].map(k=>[k,random()]));
  await db.transaction(async tx=>{await tx.exec('set local role cp_excel_owner');for(const [cap,key] of Object.entries(keys))await tx.query("insert into cp_excel_rpc_private.capability_keys values($1,decode($2,'hex'))",[cap,key]);});
  const invoke=createReviewHttpsTransport({mode:'review-only',projectRef:PROJECT_REF,publishableKey:'sb_publishable_fixture_only_1234567890',keys,transport:async(_url,opts)=>{
   const b=JSON.parse(opts.body),value=await db.transaction(async tx=>{await tx.exec('set local role anon');return (await tx.query('select public.cp_excel_https_v1($1::text,$2::bigint,$3::text,$4::text,$5::text) value',[b.capability,b.issued_at,b.nonce,b.request,b.proof])).rows[0].value;});
   return new Response(JSON.stringify(value),{status:200,headers:{'content-type':'application/json'}});
  }});
  const store=createPreparedHttpsStore({mode:'review-only',invoke});
  async function flow(purpose){const s=random(),b=random(),n=random(),v=random(),t=random();assert.equal(await store.begin(s,b,n,v,purpose),true);assert.equal((await store.consume(s,b)).purpose,purpose);return {s,b,t};}
  const adminFlow=await flow('admin');assert.equal(await store.adminLogin(adminFlow.s,adminFlow.b,adminFlow.t),true);
  const admin=async(op,args={})=>{const r=await store.adminAction(adminFlow.b,adminFlow.t,op,args);assert.equal(r.allowed,true);return r.value;};
  const row=async id=>(await admin('studioSnapshot')).members.find(m=>m.id===id);
  await admin('window',{minutes:10});
  async function register(email,mask){const id=await admin('prepare',{email}),first=await flow('learner');
   assert.equal(await store.learnerLogin(first.s,first.b,email,'sub-'+email,first.t),'unassigned');
   await admin('complete',{id,revision:(await row(id)).revision});await admin('sections',{id,revision:(await row(id)).revision,status:'active',mask});
   const session=await flow('learner');assert.equal(await store.learnerLogin(session.s,session.b,email,'sub-'+email,session.t),'ready');return {id,email,session};}
  const A=await register('offline-a@example.invalid',1),B=await register('offline-b@example.invalid',3);
  const base={op:'new',id:'',version:0,expected:0,section:1,lesson,packageId:p.id,packageVersion:1,kind:'quiz',title:'Offline quiz',blocks:[{...quiz.blocks[0],answer:0,explanation:'PRIVATE-OFFLINE-KEY'}]};
  const publish=async d=>{const v=await admin('contentSave',d);return admin('contentTransition',{op:'publish',id:v.id,version:v.version,expected:v.revision,expectedCurrent:0});};
  const q=await publish(base);
  const other=await admin('packagePublish',{id:'',expected:0,title:'Engineering',description:'Reviewed',templates:Array(7).fill('mechanical-engineering')});
  await publish({...base,packageId:other.id,title:'Foreign quiz'});await publish({...base,section:2,lesson:'Section_2_Study.html',title:'Other section'});
  await admin('contentSave',{...base,title:'Draft not delivered'});
  const s=await store.learnerOfflineSnapshot(A.session.b,A.session.t);assert.equal(validOfflineSnapshot(s),true);assert.equal(s.owner,A.id);assert.equal(s.mask,1);
  assert.equal(s.records.length,1);assert.equal(s.records[0].id,q.id);assert.doesNotMatch(JSON.stringify(s),/PRIVATE-OFFLINE-KEY|"answer"|"explanation":/);
  const event={op:'record',eventId:randomUUID(),kind:'quiz',section:1,lesson,pageRevision:performanceSectionRevision(scoped,1),contentId:q.id,contentVersion:1,answers:[0]};
  const send=(who,owner=A.id,pkg=p.id,pv=1,d=event)=>store.learnerOfflineSync(who.session.b,who.session.t,owner,pkg,pv,d);
  assert.equal(await send(B),null);assert.equal(await send(A,A.id,other.id),null);
  const receipt=await send(A);assert.equal(receipt.score,1);assert.deepEqual(await send(A),receipt);
  await admin('sections',{id:A.id,revision:(await row(A.id)).revision,status:'suspended',mask:0});assert.equal(await send(A),null);
  assert.equal(await store.learnerOfflineSnapshot(A.session.b,A.session.t),null);
  for(const role of ['anon','authenticated','cp_excel_delivery','cp_excel_admin'])await assert.rejects(()=>db.transaction(async tx=>{await tx.exec('set local role '+role);await tx.query('select * from cp_excel_private.performance_events');}),e=>e.code==='42501');
  await db.exec(patch.rollback);
  await assert.rejects(()=>store.learnerOfflineSnapshot(B.session.b,B.session.t));
  assert.equal((await store.learnerPerformance(B.session.b,B.session.t,{op:'summary'})).count,0);
  assert.equal((await admin('adminPerformance',{memberId:A.id,query:{op:'summary'}})).count,1);
  assert.equal((await db.query('select count(*)::int n from public.incumbent_witness')).rows[0].n,1);
 }finally{await db.close();}
});
