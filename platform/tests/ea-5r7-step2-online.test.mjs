import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {prepareHttpsSchemaCandidate} from '../acceptance/ea-5r2-private-schema.mjs';
import {prepareOperationalUpgrade} from '../acceptance/ea-5r7-operational-upgrade.mjs';
import {createPreparedHttpsStore} from '../acceptance/ea-5r2-capability-store.mjs';
import {createReviewHttpsTransport} from '../acceptance/ea-5r2-https-transport.mjs';
import {PROJECT_REF} from '../acceptance/ea-5r2-runtime-transport.mjs';
import {DEFAULT_PACKAGE} from '../acceptance/ea-5r6b-packages.mjs';
import {buildWorkbookTemplatePack} from '../acceptance/ea-5r7-workbook-build.mjs';
import {createDurableWorkbookRuntime,restoreWorkbookTemplates} from '../acceptance/ea-5r7-workbook-runtime.mjs';
import {inspectAttachment} from '../materials/file-policy.mjs';
import {validateStudioSnapshot} from '../admin/restricted-excel.mjs';

const random=()=>randomBytes(32).toString('hex'),sha=x=>createHash('sha256').update(x).digest('hex');
const lesson='Section_1_Study.html',origin='https://online-step2.example.invalid',engineering='00000000-0000-4000-8000-000000000004';
const grant=(email,extra={})=>({op:'save',id:null,revision:0,email,displayName:'',mask:1,packageId:engineering,version:1,expiresAt:null,...extra});
const summary={op:'summary'};

test('Step 2 composes only online management onto the exact Step 1A profile',async()=>{
 const p=await prepareOperationalUpgrade({mode:'review-only',from:'preauthorized',target:'online'});
 assert.deepEqual(p.phases,['EA-5R6D','EA-5R6E','EA-5R7-workbooks']);
 assert.equal(p.flags.CP_EXCEL_OFFLINE_ENABLED,'false');
 assert.equal(p.offlineInstalled,false);
 assert.equal(p.workbookCapacityApprovalRequired,true);
 assert.deepEqual(p.workbookLimits,{fileBytes:2097152,retainedBytes:16777216,versions:100,assignments:500});
 for(const key of ['PACKAGES','CONTENT','PERFORMANCE','WORKBOOKS'])assert.equal(p.flags['CP_EXCEL_'+key+'_ENABLED'],'true');
 assert.equal(p.hostedInstallationAuthorized,false);assert.equal(p.activationAllowed,false);assert.equal(p.deploymentAllowed,false);
 assert.equal(sha(p.forward),p.forwardSha256);assert.equal(sha(p.rollback),p.rollbackSha256);
 assert.match(p.forward,/Step 2 access source or authority mismatch/);
 assert.doesNotMatch(p.forward,/create function cp_excel_private\.http_learner_offline_/);
 assert.doesNotMatch(p.rollback,/retained-policy review/);
 assert.doesNotMatch(p.rollback,/\bdrop\s+(table|schema|role)\b/i);
 await assert.rejects(()=>prepareOperationalUpgrade({mode:'live',from:'preauthorized',target:'online'}));
});

test('Step 2 signed private bridge preserves grants and sessions; combines authored quizzes, durable workbooks, history, expiry and rollback',async()=>{
 const seed=new PGlite();let data;try{data=await seed.dumpDataDir('none');}finally{await seed.close();}
 const db=new PGlite({loadDataDir:data,database:'postgres'});
 try{
  await db.exec('set session authorization postgres;');
  await db.exec("create role anon nologin;create role authenticated nologin;create role authenticator nologin;create role service_role nologin;grant usage on schema public to anon;create table public.incumbent_witness(id int primary key,note text);insert into public.incumbent_witness values(1,'preserve');");
  await db.exec((await prepareHttpsSchemaCandidate({mode:'review-only'})).sql);
  const keys=Object.fromEntries(['admission','delivery','admin'].map(k=>[k,random()]));
  await db.transaction(async tx=>{await tx.exec('set local role cp_excel_owner');for(const [cap,key] of Object.entries(keys))await tx.query("insert into cp_excel_rpc_private.capability_keys values($1,decode($2,'hex'))",[cap,key]);});
  const invoke=createReviewHttpsTransport({mode:'review-only',projectRef:PROJECT_REF,publishableKey:'sb_publishable_fixture_only_1234567890',keys,transport:async(_url,opts)=>{
   const b=JSON.parse(opts.body),value=await db.transaction(async tx=>{await tx.exec('set local role anon');return (await tx.query('select public.cp_excel_https_v1($1::text,$2::bigint,$3::text,$4::text,$5::text) value',[b.capability,b.issued_at,b.nonce,b.request,b.proof])).rows[0].value;});
   return new Response(JSON.stringify(value),{status:200,headers:{'content-type':'application/json'}});
  }});
  const store=createPreparedHttpsStore({mode:'review-only',invoke});
  async function flow(purpose){const s=random(),b=random(),n=random(),v=random(),t=random();assert.equal(await store.begin(s,b,n,v,purpose),true);assert.equal((await store.consume(s,b)).purpose,purpose);return {s,b,t};}
  async function login(email,sub='sub-'+email){const f=await flow('learner');return {...f,result:await store.learnerLogin(f.s,f.b,email,sub,f.t)};}
  const af=await flow('admin');assert.equal(await store.adminLogin(af.s,af.b,af.t),true);
  const admin=async(op,args={})=>{const r=await store.adminAction(af.b,af.t,op,args);assert.equal(r.allowed,true);return r.value;};
  const snapshot=async()=>validateStudioSnapshot(await admin('studioSnapshot')),row=async id=>(await snapshot()).members.find(m=>m.id===id);
  await db.exec((await prepareOperationalUpgrade({mode:'review-only',from:'baseline',target:'packages'})).forward);
  const oldEmail='incumbent@example.invalid',oldId=await admin('prepare',{email:oldEmail});
  assert.equal((await login(oldEmail)).result,'unassigned');
  await admin('complete',{id:oldId,revision:(await row(oldId)).revision});
  await admin('sections',{id:oldId,revision:(await row(oldId)).revision,status:'active',mask:1});
  const incumbent=await login(oldEmail);assert.equal(incumbent.result,'ready');
  const legacyPending=await admin('prepare',{email:'legacy-pending@example.invalid'});
  const next=await prepareOperationalUpgrade({mode:'review-only',from:'preauthorized',target:'online'});
  await assert.rejects(()=>db.exec(next.forward));
  await db.exec('rollback');
  await db.exec((await prepareOperationalUpgrade({mode:'review-only',from:'packages',target:'preauthorized'})).forward);
  const a=await admin('preauthManage',grant('new-learner@example.invalid'));
  const b=await admin('preauthManage',grant('other-learner@example.invalid',{mask:2}));
  const c=await admin('preauthManage',grant('revoked@example.invalid'));
  await admin('preauthManage',{op:'disable',id:c.id,revision:c.revision,state:'revoked'});
  const expiry=new Date(Date.now()+300000).toISOString();
  const d=await admin('preauthManage',grant('expiring@example.invalid',{expiresAt:expiry}));
  const expiring=await login('expiring@example.invalid');assert.equal(expiring.result,'ready');
  const oldSnapshot=await snapshot(),oldPackages=await admin('packageSnapshot');
  const coreTables=['members','section_grants','package_assignments','access_policy','access_history','events','sessions'];
  const witness=async()=>Object.fromEntries(await Promise.all(coreTables.map(async t=>[t,(await db.query('select to_jsonb(x) as value from cp_excel_private.'+t+' x order by to_jsonb(x)::text')).rows])));
  const before=await witness();
  await db.exec(next.forward);
  assert.deepEqual(await witness(),before);
  assert.deepEqual(await snapshot(),oldSnapshot);assert.deepEqual(await admin('packageSnapshot'),oldPackages);
  assert.equal((await store.learnerPackage(incumbent.b,incumbent.t)).mask,1);
  assert.equal((await store.learnerPackage(expiring.b,expiring.t)).mask,1);
  await assert.rejects(()=>store.learnerOfflineSnapshot(expiring.b,expiring.t));
  assert.equal((await db.query("select to_regprocedure('cp_excel_private.http_learner_offline_snapshot(text,text)') is null absent")).rows[0].absent,true);
  await assert.rejects(()=>admin('prepare',{email:'retired-path@example.invalid'}));
  await assert.rejects(async()=>admin('sections',{id:oldId,revision:(await row(oldId)).revision,status:'active',mask:127}));
  const draft={op:'new',id:'',version:0,expected:0,section:1,lesson,packageId:engineering,packageVersion:1,kind:'quiz',title:'Private engineering questions',blocks:[{kind:'question',prompt:'Which formula totals numbers?',choices:['SUM','COUNT'],answer:0,explanation:'PRIVATE_ANSWER_EXPLANATION'}]};
  const publish=async(d)=>{const v=await admin('contentSave',d);return admin('contentTransition',{op:'publish',id:v.id,version:v.version,expected:v.revision,expectedCurrent:0});};
  const quiz=await publish(draft);
  const privateDraft=await admin('contentSave',{...draft,title:'Unpublished draft'});
  const foreign=await publish({...draft,packageId:DEFAULT_PACKAGE,title:'Other package quiz'});
  const otherSection=await publish({...draft,section:2,lesson:'Section_2_Study.html',title:'Other section quiz'});
  const pack=await buildWorkbookTemplatePack(),templates=restoreWorkbookTemplates(pack.bytes,pack.sha256);
  const runtime=createDurableWorkbookRuntime({mode:'review-only',inspectWorkbook:inspectAttachment,templates});
  const adminAuth={adminContextValid:true,readAllowed:true,postAllowed:true,adminCheck:async()=>true,adminWorkbook:q=>store.adminAction(af.b,af.t,'adminWorkbook',q),packageSnapshot:()=>admin('packageSnapshot')};
  const learnerAuth=f=>({readAllowed:true,postAllowed:false,learnerWorkbook:q=>store.learnerWorkbook(f.b,f.t,q)});
  const call=(auth,path,method='GET',body,headers={})=>runtime.handle(new Request(origin+path,{method,headers,body}),path,auth);
  const action=q=>call(adminAuth,'/admin/workbooks/action','POST',JSON.stringify(q),{'content-type':'application/json'});
  const wbSnapshot=async()=>{const r=await call(adminAuth,'/admin/workbooks');assert.equal(r.status,200);return (await r.json()).value;};
  let catalog=await wbSnapshot();
  async function change(q){const r=await action({...q,expected:catalog.revision});assert.equal(r.status,200);catalog=(await r.json()).value;return catalog;}
  const meta={title:'Engineering workbook',description:'Reviewed exercise',instructions:'Calculate the totals',section:1,lesson,packageId:engineering,packageVersion:1};
  await change({op:'create',id:'',version:0,...meta});
  const wb=catalog.versions[0],id=wb.id,practice=templates.get('D2','mechanical-engineering','practice');
  const upload=await call(adminAuth,'/admin/workbooks/upload/'+id+'/1/practice','POST',Buffer.from(practice.data,'base64'),{'content-type':'application/octet-stream','x-cp-filename':practice.filename,'x-cp-workbook-revision':String(catalog.revision)});
  assert.equal(upload.status,200);catalog=(await upload.json()).value;
  await change({op:'generate',id,version:1,family:'D2'});
  await change({op:'publish',id,version:1});
  const assign=async(memberId,releaseSolution=false)=>({op:'assign',id,version:1,memberId,memberRevision:(await row(memberId)).revision,releaseSolution});
  // Legacy pending, revoked and wrong-package/section accounts are refused.
  for(const wrong of [legacyPending,c.id,b.id,oldId]){
   const failed=await action({...await assign(wrong),expected:catalog.revision});assert.notEqual(failed.status,200);
   assert.equal((await wbSnapshot()).revision,catalog.revision);
  }
  // Pending explicit grants can receive the exact workbook BEFORE Google login.
  await change(await assign(a.id));
  await change(await assign(d.id));
  const path='/learner/workbooks/file/'+id+'/1/';
  assert.equal((await call(learnerAuth(expiring),path+'practice')).status,200);
  const A=await login('new-learner@example.invalid'),B=await login('other-learner@example.invalid');
  assert.equal(A.result,'ready');assert.equal(B.result,'ready');
  const delivered=await store.learnerContent(A.b,A.t,1,lesson);
  assert.deepEqual(delivered.map(v=>v.id),[quiz.id]);
  assert.equal(Object.hasOwn(delivered[0].blocks[0],'answer'),false);
  assert.doesNotMatch(JSON.stringify(delivered),/PRIVATE_ANSWER_EXPLANATION/);
  assert.equal(await store.learnerContent(A.b,A.t,2,'Section_2_Study.html'),null);
  assert.deepEqual((await store.learnerContent(B.b,B.t,2,'Section_2_Study.html')).map(v=>v.id),[otherSection.id]);
  assert.deepEqual((await store.learnerContent(incumbent.b,incumbent.t,1,lesson)).map(v=>v.id),[foreign.id]);
  const file=await call(learnerAuth(A),path+'practice');assert.equal(file.status,200);
  assert.equal(sha(Buffer.from(await file.arrayBuffer())),practice.sha256);
  assert.equal((await call(learnerAuth(A),path+'solution')).status,403);
  assert.equal((await call(learnerAuth(B),path+'practice')).status,403);
  await change(await assign(a.id,true));assert.equal((await call(learnerAuth(A),path+'solution')).status,200);
  const event={op:'record',eventId:randomUUID(),kind:'quiz',section:1,lesson,pageRevision:'a'.repeat(64),contentId:quiz.id,contentVersion:quiz.version,answers:[0]};
  const graded=await store.learnerPerformance(A.b,A.t,event);
  assert.equal(graded.score,1);assert.equal(graded.total,1);assert.deepEqual(await store.learnerPerformance(A.b,A.t,event),graded);
  assert.equal((await store.learnerPerformance(A.b,A.t,summary)).count,1);
  assert.equal((await store.learnerPerformance(B.b,B.t,summary)).count,0);
  assert.equal(await store.learnerPerformance(B.b,B.t,event),null);
  const readAll=()=>admin('adminPerformance',{memberId:a.id,query:summary});
  assert.equal((await readAll()).count,1);
  // Suspend, restore, edit sections and keep historical records; active delivery
  // sessions may not survive any of these changes.
  await admin('preauthManage',{op:'disable',id:a.id,revision:(await row(a.id)).revision,state:'suspended'});
  assert.equal((await call(learnerAuth(A),path+'practice')).status,403);
  assert.equal(await store.learnerContent(A.b,A.t,1,lesson),null);
  assert.equal(await store.learnerPerformance(A.b,A.t,summary),null);
  await change(await assign(a.id,false)); // suspended but exact retained grant
  const current=()=>row(a.id);
  await admin('preauthManage',grant('new-learner@example.invalid',{id:a.id,revision:(await current()).revision,mask:2}));
  const changed=await login('new-learner@example.invalid');assert.equal(changed.result,'ready');
  assert.equal((await call(learnerAuth(changed),path+'practice')).status,403);
  assert.equal((await store.learnerPerformance(changed.b,changed.t,summary)).count,0);
  assert.equal((await readAll()).count,1);
  await admin('preauthManage',grant('new-learner@example.invalid',{id:a.id,revision:(await current()).revision}));
  const restored=await login('new-learner@example.invalid');assert.equal(restored.result,'ready');
  assert.equal((await call(learnerAuth(restored),path+'practice')).status,200);
  assert.equal((await store.learnerPerformance(restored.b,restored.t,summary)).count,1);
  // The session cap is the exact approved expiry. Model elapsed time only in
  // disposable storage; verify all three online delivery paths are closed.
  const capped=(await db.query('select expires_at from cp_excel_private.sessions where member_id=$1',[d.id])).rows[0].expires_at;
  assert.equal(new Date(capped).toISOString(),expiry);
  await db.query("update cp_excel_private.sessions set expires_at=clock_timestamp()-interval '1 second' where member_id=$1",[d.id]);
  await db.query("update cp_excel_private.access_policy set expires_at=clock_timestamp()-interval '1 second' where member_id=$1",[d.id]);
  assert.equal(await store.learnerContent(expiring.b,expiring.t,1,lesson),null);
  assert.equal(await store.learnerPerformance(expiring.b,expiring.t,summary),null);
  assert.equal((await call(learnerAuth(expiring),path+'practice')).status,403);
  assert.notEqual((await action({...await assign(d.id),expected:catalog.revision})).status,200);
  for(const role of ['anon','authenticated','cp_excel_delivery','cp_excel_admin']){
   for(const table of ['content_versions','performance_events','workbook_files']){
    await assert.rejects(()=>db.transaction(async tx=>{await tx.exec('set local role '+role);await tx.query('select * from cp_excel_private.'+table);}),e=>e.code==='42501');
   }
  }
  const recordsBefore=(await db.query('select to_jsonb(e) value from cp_excel_private.performance_events e')).rows;
  const policyBefore=await witness(),workbookBefore=await wbSnapshot(),contentBefore=await admin('contentSnapshot');
  assert.ok(contentBefore.some(v=>v.id===privateDraft.id));
  await db.exec(next.rollback);
  assert.deepEqual(await witness(),policyBefore);
  assert.equal((await snapshot()).registration_mode,'preauthorized');
  assert.equal((await store.learnerPackage(restored.b,restored.t)).mask,1);
  assert.equal((await admin('preauthHistory',{id:a.id})).some(e=>e.action==='access_granted'),true);
  await assert.rejects(()=>admin('prepare',{email:'still-retired@example.invalid'}));
  await assert.rejects(()=>admin('adminWorkbook',{op:'snapshot'}));
  await assert.rejects(()=>admin('contentSnapshot'));
  await assert.rejects(()=>store.learnerPerformance(restored.b,restored.t,summary));
  assert.deepEqual((await db.query('select to_jsonb(e) value from cp_excel_private.performance_events e')).rows,recordsBefore);
  assert.equal((await db.query('select count(*)::int n from cp_excel_private.workbook_files')).rows[0].n,2);
  assert.equal((await db.query('select revision from cp_excel_private.workbook_control')).rows[0].revision,workbookBefore.revision);
  assert.equal((await db.query('select count(*)::int n from cp_excel_private.content_versions')).rows[0].n,contentBefore.length);
  assert.equal((await db.query('select note from public.incumbent_witness')).rows[0].note,'preserve');
 }finally{await db.close();}
});
