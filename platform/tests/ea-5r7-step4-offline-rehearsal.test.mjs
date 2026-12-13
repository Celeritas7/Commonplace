import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomUUID,randomBytes,generateKeyPairSync} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {createOfflineV2Review} from '../acceptance/ea-5r7-offline-download.mjs';
import {prepareStep4OfflineRelease,STEP4_OFFLINE_ORDER} from '../acceptance/ea-5r7-step4-offline-release.mjs';
import {buildOriginalCatalog,originalReceiptMatchesCommand} from '../acceptance/ea-5r7-original-contract.mjs';
import {createStudyCheckpoint} from '../learning-records/personal-checkpoints.mjs';
import {buildFixtureSectionCurriculum} from '../acceptance/ea-5r2-section-curriculum.mjs';
import {prepareHttpsSchemaCandidate} from '../acceptance/ea-5r2-private-schema.mjs';
import {prepareOperationalUpgrade} from '../acceptance/ea-5r7-operational-upgrade.mjs';
import {prepareOriginalUpgrade} from '../acceptance/ea-5r7-original-upgrade.mjs';
import {createPreparedHttpsStore,createHostedHttpsStore} from '../acceptance/ea-5r2-capability-store.mjs';
import {createReviewHttpsTransport} from '../acceptance/ea-5r2-https-transport.mjs';
import {PROJECT_REF} from '../acceptance/ea-5r2-runtime-transport.mjs';

const sha=x=>createHash('sha256').update(x).digest('hex'),random=()=>randomBytes(32).toString('hex');
const engineering='00000000-0000-4000-8000-000000000004',lesson='Section_1_Study.html';
const scoped=await buildFixtureSectionCurriculum({mode:'disposable-only',sourceCommit:'b6dd40047a207e09a0e048640acdd2fc54807511',originalLearning:true});

test('Step 4 release packet is ordered, sealed, review-only and inverts in exact reverse order',async()=>{
 const r=await prepareStep4OfflineRelease({mode:'review-only',scoped});
 assert.deepEqual(r.steps.map(s=>s.id),STEP4_OFFLINE_ORDER.map(s=>s.id));
 assert.deepEqual(r.steps.map(s=>s.id),['offline-inventory','original-sync','supplemental-sync','original-recovery']);
 assert.equal(r.hostedInstallationAuthorized,false);assert.equal(r.deploymentAllowed,false);assert.equal(r.activationAllowed,false);
 assert.equal(r.forwardSha256,sha(r.forward));assert.equal(r.rollbackSha256,sha(r.rollback));
 assert.equal(r.forward,r.steps.map(s=>s.forward).join('\n'));
 assert.equal(r.rollback,[...r.steps].reverse().map(s=>s.rollback).join('\n'));
 for(const s of r.steps){assert.equal(s.forwardSha256,sha(s.forward));assert.equal(s.rollbackSha256,sha(s.rollback));
  assert.equal(s.forward.split('\nbegin;\n').length,2);assert.ok(s.forward.trimEnd().endsWith('commit;'));assert.ok(s.rollback.trimEnd().endsWith('commit;'));}
 // Deterministic: the same reviewed sources give the same packet bytes.
 assert.equal((await prepareStep4OfflineRelease({mode:'review-only',scoped})).forwardSha256,r.forwardSha256);
 await assert.rejects(()=>prepareStep4OfflineRelease({mode:'production',scoped}));
 assert.doesNotMatch(r.forward+r.rollback,/service_role_key|sb_secret|password\s*=/i);
});

test('Step 4 rehearsal: full forward, every operation, out-of-order refusal, full rollback, reinstall and exact retry preserve all records',async()=>{
 const db=new PGlite();
 try{
  await db.exec('set session authorization postgres;create role anon nologin;create role authenticated nologin;create role authenticator nologin;create role service_role nologin;grant usage on schema public to anon;create table public.incumbent_witness(id int primary key);insert into public.incumbent_witness values(1);');
  await db.exec((await prepareHttpsSchemaCandidate({mode:'review-only'})).sql);
  const keys=Object.fromEntries(['admission','delivery','admin'].map(k=>[k,random()]));
  await db.transaction(async tx=>{await tx.exec('set local role cp_excel_owner');for(const [k,v] of Object.entries(keys))await tx.query("insert into cp_excel_rpc_private.capability_keys values($1,decode($2,'hex'))",[k,v]);});
  const options={projectRef:PROJECT_REF,publishableKey:'sb_publishable_fixture_only_1234567890',keys,transport:async(_url,opts)=>{
   const b=JSON.parse(opts.body);
   const value=await db.transaction(async tx=>{await tx.exec('set local role anon');return (await tx.query('select public.cp_excel_https_v1($1::text,$2::bigint,$3::text,$4::text,$5::text) value',[b.capability,b.issued_at,b.nonce,b.request,b.proof])).rows[0].value;});
   return new Response(JSON.stringify(value),{status:200,headers:{'content-type':'application/json'}});
  }};
  const invoke=createReviewHttpsTransport({mode:'review-only',...options}),store=createPreparedHttpsStore({mode:'review-only',invoke});
  const flow=async purpose=>{const s=random(),b=random(),t=random();assert.equal(await store.begin(s,b,random(),random(),purpose),true);assert.equal((await store.consume(s,b)).purpose,purpose);return {s,b,t};};
  const af=await flow('admin');assert.equal(await store.adminLogin(af.s,af.b,af.t),true);
  const admin=async(op,q={})=>{const result=await store.adminAction(af.b,af.t,op,q);assert.equal(result.allowed,true);return result.value;};
  for(const [from,target] of [['baseline','packages'],['packages','preauthorized'],['preauthorized','online'],['online','submissions'],['submissions','images']])await db.exec((await prepareOperationalUpgrade({mode:'review-only',from,target})).forward);
  await db.exec((await prepareOriginalUpgrade({mode:'review-only',scoped})).forward);
  const grant=(email,mask)=>({op:'save',id:null,revision:0,email,displayName:'',mask,packageId:engineering,version:1,expiresAt:null});
  await admin('preauthManage',grant('rehearsal-a@example.invalid',1));await admin('preauthManage',grant('rehearsal-b@example.invalid',2));
  const login=async email=>{const f=await flow('learner');assert.equal(await store.learnerLogin(f.s,f.b,email,'sub-'+email,f.t),'ready');return f;};
  const A=await login('rehearsal-a@example.invalid'),B=await login('rehearsal-b@example.invalid');
  let c=await admin('contentSave',{op:'new',id:'',version:0,expected:0,section:1,lesson,packageId:engineering,packageVersion:1,kind:'quiz',title:'Rehearsal quiz',blocks:[{kind:'question',prompt:'Select',choices:['SUM','COUNT'],answer:0,explanation:'private'}]});
  c=await admin('contentTransition',{op:'publish',id:c.id,version:c.version,expected:c.revision,expectedCurrent:0});
  const scopeFor=async who=>{const v=await store.learnerOriginalLearning(who.b,who.t,{op:'context'});return {learnerId:v.learnerId,packageId:v.packageId,packageVersion:v.packageVersion};};
  const aScope=await scopeFor(A),bScope=await scopeFor(B),catalog=buildOriginalCatalog(scoped);
  const targetFor=(section,name)=>{const row=catalog.find(r=>r.section===section&&r.lesson===name&&r.scenario==='mechanical-engineering'&&r.mode==='guided');
   return {row,target:Object.fromEntries(['section','pageRevision','page','family','lesson','scenario','mode'].map(k=>[k,row[k]]))};};
  const f1=targetFor(2,'sum'),basics=targetFor(1,'section1-basics');
  const makeSave=(formula,expectedRevision)=>({op:'save',scope:bScope,target:f1.target,operationId:randomUUID(),expectedRevision,
   checkpoint:createStudyCheckpoint({kind:'draft',lesson:'sum',scenario:'mechanical-engineering',mode:'guided',view:'practice',state:{values:['12','','5'],formula,quizChoice:null}})});
  // Existing online learning made before any Step 4 operation exists.
  const onlineSave=makeSave('=SUM(online)',0);
  assert.equal((await store.learnerOriginalLearning(B.b,B.t,onlineSave)).status,'saved');
  const dispatcher=async()=>(await db.query("select prosrc from pg_proc where oid='cp_excel_rpc_private.invoke(text,bigint,text,text,text)'::regprocedure")).rows[0].prosrc;
  const step4Functions=async()=>(await db.query("select proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='cp_excel_private' and proname like 'http_learner_offline_%' order by proname")).rows.map(r=>r.proname);
  const ledgers=async()=>({original:(await db.query('select member_id,seq,operation_id,kind,revision,command,score from cp_excel_private.original_learning_records order by member_id,seq')).rows,
   performance:(await db.query('select member_id,seq,event_id,command,score from cp_excel_private.performance_events order by member_id,seq')).rows,
   incumbent:(await db.query('select count(*)::int n from public.incumbent_witness')).rows[0].n});
  // A refused packet aborts its own transaction; end it as a client would.
  const refused=async(sql,pattern=/dispatcher source or authority mismatch/)=>{await assert.rejects(()=>db.exec(sql),pattern);await db.exec('rollback');};
  const baseDispatcher=await dispatcher(),baseFunctions=await step4Functions(),baseLedgers=await ledgers();
  assert.deepEqual(baseFunctions.filter(n=>/inventory|original_sync|supplemental_sync|original_recover/.test(n)),[]);
  const release=await prepareStep4OfflineRelease({mode:'review-only',scoped});
  // Out-of-order installation is refused by the dispatcher guard and changes nothing.
  for(const step of release.steps.slice(1))await refused(step.forward);
  assert.equal(await dispatcher(),baseDispatcher);assert.deepEqual(await step4Functions(),baseFunctions);
  // Install one step at a time, verifying each before the next.
  const installed=[];
  for(const step of release.steps){
   await db.exec(step.forward);installed.push(step.id);
   const names=await step4Functions();
   for(const op of step.operations)assert.ok(names.includes(op),op+' installed');
   // A repeated forward of the same step is refused without change.
   const at=await dispatcher();await refused(step.forward,/./);assert.equal(await dispatcher(),at);
  }
  assert.deepEqual(installed,STEP4_OFFLINE_ORDER.map(s=>s.id));
  const runtime=createOfflineV2Review({mode:'review-only',origin:'https://step4-rehearsal.example.invalid',hours:1,scoped,originalSync:true,supplementalSync:true,originalRecovery:true,
   privateJwk:generateKeyPairSync('ec',{namedCurve:'prime256v1'}).privateKey.export({format:'jwk'})});
  const manifest=async who=>{const x=await runtime.manifest(store,who.b,who.t);assert.equal(x.state,'ok');return JSON.parse(x.value.payload);};
  const ma=await manifest(A),mb=await manifest(B);
  const input=(m,command,key='lesson/'+command.target.section+'/'+command.target.page)=>({ticket:m.ticket,proof:m.proofs.find(p=>p.key===key).token,command});
  // Every Step 4 operation end to end on the combined dispatcher.
  const lessonA=await runtime.download(store,A.b,A.t,{ticket:ma.ticket,proof:ma.proofs.find(p=>p.key==='lesson/1/'+lesson).token});
  assert.equal(lessonA.state,'ok');assert.ok(lessonA.bytes.length>0);
  const quiz={op:'quiz',scope:aScope,target:basics.target,operationId:randomUUID(),answers:basics.row.answers};
  const graded=await runtime.syncOriginal(store,A.b,A.t,input(ma,quiz));
  assert.equal(graded.value.status,'saved');assert.ok(originalReceiptMatchesCommand(graded.value.record,quiz));
  const deviceSave=makeSave('=SUM(device)',0);
  assert.deepEqual(await runtime.syncOriginal(store,B.b,B.t,input(mb,deviceSave)),{state:'conflict',revision:1});
  const load={op:'load',scope:bScope,target:f1.target};
  const recovered=await runtime.recoverOriginal(store,B.b,B.t,input(mb,load));
  assert.equal(recovered.value.revision,1);assert.equal(recovered.value.record.checkpoint.state.formula,'=SUM(online)');
  const replacement={...deviceSave,operationId:randomUUID(),expectedRevision:1};
  assert.equal((await runtime.syncOriginal(store,B.b,B.t,input(mb,replacement))).value.record.revision,2);
  const reading={scope:aScope,event:{op:'record',eventId:randomUUID(),kind:'reading',section:1,lesson,pageRevision:basics.target.pageRevision,contentId:'',contentVersion:0,answers:[]}};
  const authored=await runtime.syncSupplemental(store,A.b,A.t,{ticket:ma.ticket,proof:ma.proofs.find(p=>p.key==='lesson/1/'+lesson).token,command:reading});
  assert.equal(authored.state,'ok');
  const afterUse=await ledgers();
  assert.equal(afterUse.original.length,baseLedgers.original.length+2);assert.equal(afterUse.performance.length,baseLedgers.performance.length+1);
  // Rolling back an older step first is refused by its guard; nothing changes.
  const full=await dispatcher();
  for(const step of release.steps.slice(0,-1))await refused(step.rollback);
  assert.equal(await dispatcher(),full);
  // Full inverse in exact reverse order restores the predecessor dispatcher
  // byte-for-byte and keeps every learning record.
  await db.exec(release.rollback);
  assert.equal(await dispatcher(),baseDispatcher);assert.deepEqual(await step4Functions(),baseFunctions);
  assert.deepEqual(await ledgers(),afterUse);
  await assert.rejects(()=>store.learnerOfflineInventory(A.b,A.t));
  await assert.rejects(()=>store.learnerOfflineOriginalRecover(B.b,B.t,load));
  // The online original learning path keeps working on the predecessor.
  const online=await store.learnerOriginalLearning(B.b,B.t,load);
  assert.equal(online.revision,2);assert.equal(online.record.checkpoint.state.formula,'=SUM(device)');
  // Reinstall: device rows retained across the rollback retry exactly once.
  await db.exec(release.forward);
  assert.equal(await dispatcher(),full);
  const ma2=await manifest(A),mb2=await manifest(B);
  assert.equal((await runtime.syncOriginal(store,A.b,A.t,input(ma2,quiz))).value.status,'duplicate');
  assert.equal((await runtime.syncOriginal(store,B.b,B.t,input(mb2,replacement))).value.status,'duplicate');
  assert.deepEqual((await runtime.syncSupplemental(store,A.b,A.t,{ticket:ma2.ticket,proof:ma2.proofs.find(p=>p.key==='lesson/1/'+lesson).token,command:reading})).value,authored.value);
  assert.deepEqual(await runtime.syncOriginal(store,B.b,B.t,input(mb2,deviceSave)),{state:'conflict',revision:2});
  assert.deepEqual(await ledgers(),afterUse);
  // Hosted stores never expose any Step 4 operation.
  const hostedStore=createHostedHttpsStore({mode:'hosted-candidate',invoke});
  for(const m of ['learnerOfflineInventory','learnerOfflineOriginalSync','learnerOfflineSupplementalSync','learnerOfflineOriginalRecover'])assert.equal(typeof hostedStore[m],'undefined');
  await db.exec(release.rollback);
  assert.equal(await dispatcher(),baseDispatcher);assert.deepEqual(await ledgers(),afterUse);
 }finally{await db.close();}
});
