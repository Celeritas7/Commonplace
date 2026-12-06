import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {prepareHttpsSchemaCandidate} from '../acceptance/ea-5r2-private-schema.mjs';
import {preparePackageUpgrade} from '../acceptance/ea-5r6b-package-upgrade.mjs';
import {prepareContentUpgrade} from '../acceptance/ea-5r6d-content-upgrade.mjs';
import {preparePerformanceUpgrade} from '../acceptance/ea-5r6e-performance-upgrade.mjs';
import {createPreparedHttpsStore} from '../acceptance/ea-5r2-capability-store.mjs';
import {createReviewHttpsTransport} from '../acceptance/ea-5r2-https-transport.mjs';
import {PROJECT_REF} from '../acceptance/ea-5r2-runtime-transport.mjs';
import {buildFixtureSectionCurriculum} from '../acceptance/ea-5r2-section-curriculum.mjs';
import {pages} from '../acceptance/ea-5r2-section-runtime.mjs';
import {createRequestCore} from '../acceptance/ea-5r2-request-core.mjs';
import {DEFAULT_PACKAGE,projectAssignedAsset} from '../acceptance/ea-5r6b-packages.mjs';
import {projectContentAsset} from '../acceptance/ea-5r6d-content.mjs';
import {validPerformanceCommand,validPerformanceRecord,performanceReceipt,performanceSectionRevision,projectPerformanceAsset} from '../acceptance/ea-5r6e-performance.mjs';
const random=()=>randomBytes(32).toString('hex');
const lesson='Section_1_Study.html',revision='a'.repeat(64);
const packageRecord={id:DEFAULT_PACKAGE,version:1,title:'General office',description:'Reviewed',templates:Array(7).fill('general-office')};
const questions=[
 {kind:'question',prompt:'Which function adds values?',choices:['SUM','COUNT'],answer:0,explanation:'PRIVATE-ANSWER: adds values.'},
 {kind:'question',prompt:'Which function counts numbers?',choices:['SUM','COUNT'],answer:1,explanation:'PRIVATE-ANSWER: counts numbers.'}
];
const base={op:'new',id:'',version:0,expected:0,section:1,lesson,packageId:DEFAULT_PACKAGE,packageVersion:1,kind:'quiz',title:'Inventory questions',blocks:questions};
const event=(kind='reading',contentId='',contentVersion=0,answers=[])=>({op:'record',eventId:randomUUID(),kind,section:1,lesson,pageRevision:revision,contentId,contentVersion,answers});
test('performance commands reject caller owner, grades, invalid versions, unsupported pages and impossible answer values',()=>{
 const reading=event();assert.equal(validPerformanceRecord(reading),true);
 const q=event('quiz',randomUUID(),1,[0,1]);assert.equal(validPerformanceRecord(q),true);
 for(const invalid of [{...reading,memberId:randomUUID()},{...reading,score:100},{...reading,lesson:'../private.html'},
  {...reading,section:2},{...reading,pageRevision:'current'},{...reading,answers:[0]},
  {...q,answers:[6]},{...q,answers:[]},{...q,contentVersion:0},{...q,contentId:''},{...q,kind:'workbook'},
  {op:'history',after:2,through:1},{op:'summary',memberId:randomUUID()}])assert.equal(validPerformanceCommand(invalid),false);
 assert.equal(validPerformanceCommand({op:'history',after:0,through:0}),true);
});
test('all fourteen lesson pages keep their inline script hashes and gain explicit progress controls, without exposing quiz keys',async()=>{
 const scoped=await buildFixtureSectionCurriculum({mode:'disposable-only',sourceCommit:'b6dd40047a207e09a0e048640acdd2fc54807511'});
 const digests=[];
 for(let n=1;n<=7;n++){
  const pageRevision=performanceSectionRevision(scoped,n);assert.match(pageRevision,/^[a-f0-9]{64}$/);digests.push(pageRevision);
  for(const file of pages[n-1]){
   const path='/excel/section-'+n+'/'+file,access={mask:1<<(n-1),package:packageRecord};
   const before=projectAssignedAsset(path,scoped.get(path,access.mask,'b'.repeat(64)),access);
   const quiz={id:'10000000-0000-4000-8000-000000000001',version:1,revision:2,status:'published',section:n,lesson:file,packageId:DEFAULT_PACKAGE,packageVersion:1,kind:'quiz',title:'Reviewed questions',blocks:questions.map(({kind,prompt,choices})=>({kind,prompt,choices}))};
   const after=projectPerformanceAsset(path,projectContentAsset(path,before,[quiz],access,{performance:true}),pageRevision);
   assert.match(after.body,/data-ea-record="quiz"/);assert.match(after.body,/data-ea-record="reading"/);
   assert.match(after.body,new RegExp('data-ea-revision="'+pageRevision+'"'));
   assert.doesNotMatch(after.body,/PRIVATE-ANSWER/);
   const hashes=[...after.body.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter(m=>!/\bsrc\s*=/.test(m[1])).map(m=>"'sha256-"+createHash('sha256').update(m[2],'utf8').digest('base64')+"'");
   assert.deepEqual(hashes,before.hashes,path);assert.deepEqual(after.hashes,before.hashes,path);
  }
 }
 assert.equal(new Set(digests).size,7);
});
test('signed persistent learner ledger: grading, exact retry, cross-device readback, version history, isolation, pagination and rollback',async()=>{
 const seed=new PGlite();let data;
 try{data=await seed.dumpDataDir('none');}finally{await seed.close();}
 const db=new PGlite({loadDataDir:data,database:'postgres'});
 try{
  await db.exec('set session authorization postgres;');
  await db.exec("create role anon nologin;create role authenticated nologin;create role authenticator nologin;create role service_role nologin;grant usage on schema public to anon;create table public.incumbent_witness(id int primary key);insert into public.incumbent_witness values(1);");
  await db.exec((await prepareHttpsSchemaCandidate({mode:'review-only'})).sql);
  await db.exec((await preparePackageUpgrade({mode:'review-only'})).forward);
  await db.exec((await prepareContentUpgrade({mode:'review-only'})).forward);
  const packet=await preparePerformanceUpgrade({mode:'review-only'});
  assert.equal(packet.hostedInstallationAuthorized,false);
  await assert.rejects(()=>preparePerformanceUpgrade({mode:'production'}));
  await db.exec(packet.forward);
  const keys=Object.fromEntries(['admission','delivery','admin'].map(k=>[k,random()]));
  await db.transaction(async tx=>{await tx.exec('set local role cp_excel_owner');for(const [cap,key] of Object.entries(keys))await tx.query("insert into cp_excel_rpc_private.capability_keys values($1,decode($2,'hex'))",[cap,key]);});
  const invoke=createReviewHttpsTransport({mode:'review-only',projectRef:PROJECT_REF,publishableKey:'sb_publishable_fixture_only_1234567890',keys,transport:async(_url,opts)=>{
   const b=JSON.parse(opts.body),value=await db.transaction(async tx=>{
    await tx.exec('set local role anon');
    return (await tx.query('select public.cp_excel_https_v1($1::text,$2::bigint,$3::text,$4::text,$5::text) value',[b.capability,b.issued_at,b.nonce,b.request,b.proof])).rows[0].value;
   });return new Response(JSON.stringify(value),{status:200,headers:{'content-type':'application/json'}});
  }});
  const store=createPreparedHttpsStore({mode:'review-only',invoke});
  async function flow(purpose,b=random()){
   const s=random(),n=random(),v=random(),t=random();
   assert.equal(await store.begin(s,b,n,v,purpose),true);assert.equal((await store.consume(s,b)).purpose,purpose);return {s,b,t};
  }
  const adminFlow=await flow('admin');assert.equal(await store.adminLogin(adminFlow.s,adminFlow.b,adminFlow.t),true);
  const admin=async(op,args={})=>{const r=await store.adminAction(adminFlow.b,adminFlow.t,op,args);assert.equal(r.allowed,true);return r.value;};
  const row=async id=>(await admin('studioSnapshot')).members.find(m=>m.id===id);
  const login=async email=>{const a=await flow('learner');assert.equal(await store.learnerLogin(a.s,a.b,email,'sub-'+email,a.t),'ready');return a;};
  await admin('window',{minutes:10});
  async function register(email,mask){
   const id=await admin('prepare',{email}),first=await flow('learner');
   assert.equal(await store.learnerLogin(first.s,first.b,email,'sub-'+email,first.t),'unassigned');
   await admin('complete',{id,revision:(await row(id)).revision});
   await admin('sections',{id,revision:(await row(id)).revision,status:'active',mask});
   return {id,email,session:await login(email)};
  }
  const A=await register('learner-a@example.invalid',1),B=await register('learner-b@example.invalid',2);
  const perf=(who,q)=>store.learnerPerformance(who.session.b,who.session.t,q);
  const adminRead=(who,query)=>admin('adminPerformance',{memberId:who.id,query});
  const summary={op:'summary'},history=(after,through)=>({op:'history',after,through});
  const publish=(v,current=0)=>admin('contentTransition',{op:'publish',id:v.id,version:v.version,expected:v.revision,expectedCurrent:current});
  let quiz=await publish(await admin('contentSave',base));
  const material=await publish(await admin('contentSave',{...base,kind:'guided',title:'Guided instructions',blocks:[{kind:'paragraph',text:'Review the example.'}]}));
  const wrongPack=await admin('packagePublish',{id:'',expected:0,title:'Engineering',description:'Reviewed',templates:Array(7).fill('mechanical-engineering')});
  const foreign=await publish(await admin('contentSave',{...base,packageId:wrongPack.id,title:'Engineering quiz'}));
  const draft=await admin('contentSave',{...base,title:'Private draft'});
  assert.equal((await perf(A,summary)).count,0);assert.equal((await perf(B,summary)).count,0);
  const mark=event(),r1=await perf(A,mark);
  assert.equal(performanceReceipt(r1),true);assert.equal(r1.score,0);assert.deepEqual(await perf(A,mark),r1);
  assert.equal(await perf(B,mark),null,'section permission must be enforced');
  assert.equal(await perf(A,event('quiz',foreign.id,1,[0,1])),null,'foreign package');
  assert.equal(await perf(A,event('quiz',draft.id,1,[0,1])),null,'unpublished content');
  await assert.rejects(()=>perf(A,event('quiz',quiz.id,1,[0])));
  await assert.rejects(()=>perf(A,event('quiz',quiz.id,1,[5,1])));
  const attempt=event('quiz',quiz.id,1,[0,0]),graded=await perf(A,attempt);
  assert.equal(performanceReceipt(graded),true);assert.equal(graded.score,1);assert.equal(graded.total,2);assert.deepEqual(graded.correct,[true,false]);
  assert.doesNotMatch(JSON.stringify(graded),/PRIVATE-ANSWER|"explanation":/);
  assert.deepEqual(await perf(A,attempt),graded);
  await assert.rejects(()=>perf(A,{...attempt,answers:[0,1]}),'same operation cannot overwrite the score');
  assert.equal((await perf(A,event('material',material.id,1))).total,0);
  await assert.rejects(()=>perf(A,event('material',quiz.id,1)));
  let s=await perf(A,summary);assert.equal(s.count,3);assert.deepEqual(s.sections,[{section:1,readings:1,materials:1,attempts:1,correct:1,total:2}]);
  assert.equal((await perf(B,summary)).count,0);
  const oldSession=A.session;A.session=await login(A.email);
  assert.equal(await store.learnerPerformance(oldSession.b,oldSession.t,summary),null,'old single-session login cannot access records');
  assert.deepEqual(await perf(A,history(0,s.through)),{through:s.through,events:[r1,graded,...(await perf(A,history(2,s.through))).events],nextAfter:null});
  let next=await admin('contentSave',{...base,op:'revise',id:quiz.id,version:1,expected:quiz.revision,title:'Revised questions',
   blocks:[{...questions[0],answer:1},questions[1]]});
  next=await publish(next,1);
  assert.equal(await perf(A,event('quiz',quiz.id,1,[0,1])),null,'archived version cannot accept a new attempt');
  assert.deepEqual(await perf(A,attempt),graded,'exact retry remains a receipt, not a new grade');
  const newGrade=await perf(A,event('quiz',quiz.id,2,[0,1]));
  assert.equal(newGrade.score,1);assert.equal(newGrade.contentVersion,2);
  assert.equal((await perf(A,history(0,4))).events.find(v=>v.eventId===graded.eventId).score,1);
  // Fill more than one history page using self-marked reading events. No
  // unique lesson count inflation, no silent truncation, high-water remains fixed.
  for(let i=0;i<49;i++)await perf(A,event());
  s=await perf(A,summary);assert.equal(s.count,53);assert.equal(s.sections[0].readings,1);
  const firstPage=await perf(A,history(0,s.through));assert.equal(firstPage.events.length,50);assert.equal(firstPage.nextAfter,50);
  await perf(A,event());
  const secondPage=await perf(A,history(firstPage.nextAfter,s.through));assert.equal(secondPage.events.length,3);assert.equal(secondPage.nextAfter,null);
  assert.deepEqual(firstPage.events.concat(secondPage.events).map(x=>x.seq),Array.from({length:53},(_,i)=>i+1));
  assert.equal((await adminRead(A,summary)).count,54);assert.equal((await adminRead(B,summary)).count,0);
  assert.equal((await store.adminAction(A.session.b,A.session.t,'adminPerformance',{memberId:B.id,query:summary})).allowed,false);
  await admin('packageAssign',{id:A.id,revision:(await row(A.id)).revision,packageId:wrongPack.id,version:1});
  assert.equal(await perf(A,summary),null);A.session=await login(A.email);
  assert.equal((await perf(A,summary)).count,0);assert.equal((await adminRead(A,summary)).count,54);
  assert.equal((await perf(A,event('quiz',foreign.id,1,[0,1]))).score,2);
  await admin('sections',{id:A.id,revision:(await row(A.id)).revision,status:'suspended',mask:0});
  assert.equal(await perf(A,summary),null);
  assert.equal((await adminRead(A,summary)).count,55);
  for(const role of ['anon','authenticated','cp_excel_delivery','cp_excel_admin'])
   await assert.rejects(()=>db.transaction(async tx=>{await tx.exec('set local role '+role);await tx.query('select * from cp_excel_private.performance_events');}),e=>e.code==='42501');
  const saved=(await db.query('select count(*)::int n from cp_excel_private.performance_events')).rows[0].n;
  await db.exec(packet.rollback);
  await assert.rejects(()=>adminRead(A,summary));
  assert.equal((await db.query('select count(*)::int n from cp_excel_private.performance_events')).rows[0].n,saved);
  assert.equal((await db.query('select count(*)::int n from public.incumbent_witness')).rows[0].n,1);
  assert.equal((await admin('contentSnapshot')).some(v=>v.id===quiz.id&&v.version===2),true);
 }finally{await db.close();}
});
test('gateway rejects stale context, foreign Origin, stale section digest, and supplied score before persistence',async()=>{
 const scoped=await buildFixtureSectionCurriculum({mode:'disposable-only',sourceCommit:'b6dd40047a207e09a0e048640acdd2fc54807511'});
 const origin='https://performance-gateway.example.invalid',anchor='a'.repeat(64),token='b'.repeat(64),context=createHash('sha256').update('ea5r2-page-context-v1:'+token).digest('hex');
 const cookies={flow:'__Host-cp_excel_flow',learner:'__Host-cp_excel_learner',admin:'__Host-cp_excel_admin'};
 let calls=0;
 const handle=createRequestCore({origin,cookies,administrator:{email:'admin@example.invalid',sub:'owner'},profile:{issuer:'https://accounts.example.invalid',clientId:'fixture',authorizationEndpoint:'https://accounts.example.invalid/auth'},
  verify:async()=>{throw Error('No OAuth network');},store:{learnerPackage:async()=>({mask:1,package:packageRecord}),learnerContent:async()=>[],learnerPerformance:async()=>{calls++;return null;}},
  scoped,adminStudio:true,packagesEnabled:true,contentEnabled:true,performanceEnabled:true,readShell:()=>null});
 const send=(d,headers={})=>handle(new Request(origin+'/learner/performance/data',{method:'POST',headers:{origin,cookie:cookies.flow+'='+anchor+'; '+cookies.learner+'='+token,'content-type':'application/json','x-cp-learner-context':context,...headers},body:JSON.stringify(d)}));
 const mark={...event(),pageRevision:performanceSectionRevision(scoped,1)};
 assert.equal((await send(mark,{'x-cp-learner-context':'old'})).status,403);
 assert.equal((await send(mark,{origin:'https://other.example.invalid'})).status,403);
 assert.equal((await send({...mark,pageRevision:'f'.repeat(64)})).status,409);
 assert.equal((await send({...mark,score:100})).status,400);
 assert.equal(calls,0);assert.equal((await send(mark)).status,403);assert.equal(calls,1);
});
