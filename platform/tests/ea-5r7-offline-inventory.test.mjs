import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomUUID,randomBytes,generateKeyPairSync} from 'node:crypto';
import {createOfflineV2Review} from '../acceptance/ea-5r7-offline-download.mjs';
import {prepareOfflineSupplementalSyncUpgrade} from '../acceptance/ea-5r7-offline-supplemental-sync-upgrade.mjs';
import {prepareOfflineOriginalSyncUpgrade} from '../acceptance/ea-5r7-offline-original-sync-upgrade.mjs';
import {prepareOfflineOriginalRecoveryUpgrade} from '../acceptance/ea-5r7-offline-original-recovery-upgrade.mjs';
import {buildOriginalCatalog,originalReceiptMatchesCommand} from '../acceptance/ea-5r7-original-contract.mjs';
import {createStudyCheckpoint} from '../learning-records/personal-checkpoints.mjs';
import {createRequestCore} from '../acceptance/ea-5r2-request-core.mjs';
import {buildFixtureSectionCurriculum} from '../acceptance/ea-5r2-section-curriculum.mjs';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {prepareHttpsSchemaCandidate} from '../acceptance/ea-5r2-private-schema.mjs';
import {prepareOperationalUpgrade} from '../acceptance/ea-5r7-operational-upgrade.mjs';
import {prepareOriginalUpgrade} from '../acceptance/ea-5r7-original-upgrade.mjs';
import {prepareOfflineInventoryUpgrade} from '../acceptance/ea-5r7-offline-inventory-upgrade.mjs';
import {validOfflineInventory,buildOfflineInventoryPlan,verifyOfflineInventoryMaterial} from '../acceptance/ea-5r7-offline-inventory.mjs';
import {createPreparedHttpsStore,createHostedHttpsStore} from '../acceptance/ea-5r2-capability-store.mjs';
import {createReviewHttpsTransport,createHostedHttpsTransport} from '../acceptance/ea-5r2-https-transport.mjs';
import {PROJECT_REF} from '../acceptance/ea-5r2-runtime-transport.mjs';
import {DEFAULT_PACKAGE} from '../acceptance/ea-5r6b-packages.mjs';
import {inspectAttachment} from '../materials/file-policy.mjs';

const sha=x=>createHash('sha256').update(x).digest('hex'),random=()=>randomBytes(32).toString('hex');
const lesson='Section_1_Study.html',engineering='00000000-0000-4000-8000-000000000004';
const now=Date.UTC(2026,11,8,0),owner='10000000-0000-4000-8000-000000000001';
const data=Buffer.from('synthetic integrity witness');
const file={filename:'Practice.xlsx',mime:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',bytes:data.length,sha256:sha(data)};
const content={id:'10000000-0000-4000-8000-000000000002',version:1,revision:2,status:'published',section:1,lesson,packageId:engineering,packageVersion:1,kind:'quiz',title:'Example quiz',blocks:[{kind:'question',prompt:'Choose a function',choices:['SUM','COUNT']}]};
const w={id:'10000000-0000-4000-8000-000000000003',version:1,title:'Practice',description:'',instructions:'',section:1,lesson,packageId:engineering,packageVersion:1,status:'published',files:{practice:file}};
const i={id:'10000000-0000-4000-8000-000000000004',contentId:content.id,version:1,filename:'Diagram.png',mime:'image/png',bytes:data.length,sha256:sha(data),alt:'Diagram',caption:'',retired:false};
const sample={owner,mask:1,package:{id:engineering,version:1,title:'Engineering',description:'',templates:Array(7).fill('mechanical-engineering')},approvalExpiresAt:now+60000,records:[content],workbooks:[w],images:[i]};
const lessons=[{section:1,lesson,pageRevision:'a'.repeat(64),bytes:1024,sha256:'b'.repeat(64)}];
const plan=(s=sample,l=lessons,issuedAt=now)=>buildOfflineInventoryPlan(s,l,{issuedAt,hours:24});
test('exact authorized inventory binds approval expiry, content revision, files, scope and byte counts',()=>{
 assert.equal(validOfflineInventory(sample),true);
 const p=plan();assert.equal(p.expiresAt,sample.approvalExpiresAt);assert.equal(p.totalBytes,1024+2*data.length);
 assert.equal(p.materials.length,2);assert.equal(p.materials.filter(e=>e.type==='workbook').length,1);
 assert.equal(p.inventorySha256,plan({...sample,workbooks:[{...w}]}).inventorySha256);
 const key='workbook/'+w.id+'/1/practice';
 assert.equal(verifyOfflineInventoryMaterial(p,sample,key,data,now),true);
 assert.equal(verifyOfflineInventoryMaterial(p,sample,'image/'+i.id,data,now),true);
 assert.equal(verifyOfflineInventoryMaterial(p,sample,key,Buffer.from('incorrect'),now),false);
 assert.equal(verifyOfflineInventoryMaterial(p,sample,key,data,p.expiresAt),false);
 assert.equal(verifyOfflineInventoryMaterial(p,sample,key,data,now-1),false);
 for(const changed of [{...sample,owner:randomUUID()},{...sample,records:[{...content,revision:3}]},{...sample,images:[]},{...sample,workbooks:[]},{...sample,approvalExpiresAt:now+50000}]){
  assert.equal(verifyOfflineInventoryMaterial(p,changed,key,data,now),false);
 }
 const corrupt=structuredClone(p);corrupt.materials.find(e=>e.key===key).filename='Other.xlsx';
 assert.equal(verifyOfflineInventoryMaterial(corrupt,sample,key,data,now),false);
 assert.throws(()=>plan(sample,[],now));
 assert.throws(()=>plan(sample,lessons,sample.approvalExpiresAt));
 assert.equal(plan({...sample,approvalExpiresAt:now+3*86400000}).expiresAt,now+86400000);
});
test('inventory refuses cross-scope, private answers, raw data, retired or duplicate files and excessive capacity',()=>{
 for(const s of [
  {...sample,workbooks:[{...w,packageId:DEFAULT_PACKAGE}]},
  {...sample,workbooks:[{...w,section:2,lesson:'Section_2_Study.html'}]},
  {...sample,workbooks:[{...w,files:{practice:{...file,data:'private'}}}]},
  {...sample,workbooks:[w,w]}, {...sample,images:[i,i]},
  {...sample,images:[{...i,retired:true}]},{...sample,images:[{...i,version:2}]},
  {...sample,records:[{...content,blocks:[{...content.blocks[0],answer:0,explanation:'private'}]}]},
  {...sample,approvalExpiresAt:null}
 ])assert.equal(validOfflineInventory(s),false);
 const large={...sample,workbooks:Array.from({length:13},()=>({...w,id:randomUUID(),files:{practice:{...file,bytes:2097152}}}))};
 assert.equal(validOfflineInventory(large),true);assert.throws(()=>plan(large),/candidate limit/);
});
test('signed read-only offline inventory follows original-learning dispatcher; current scope, expiry, release, retention and inverse',async()=>{
 const db=new PGlite();
 try{
  await db.exec('set session authorization postgres;create role anon nologin;create role authenticated nologin;create role authenticator nologin;create role service_role nologin;grant usage on schema public to anon;create table public.incumbent_witness(id int primary key);insert into public.incumbent_witness values(1);');
  await db.exec((await prepareHttpsSchemaCandidate({mode:'review-only'})).sql);
  const keys=Object.fromEntries(['admission','delivery','admin'].map(k=>[k,random()]));
  await db.transaction(async tx=>{await tx.exec('set local role cp_excel_owner');for(const [k,v] of Object.entries(keys))await tx.query("insert into cp_excel_rpc_private.capability_keys values($1,decode($2,'hex'))",[k,v]);});
  // Fixture-only diagnostics. The real HTTP transport deliberately masks
  // database failures. Preserve a bounded error code/message (not signed
  // request bodies, keys, or credentials) to identify the failing test stage.
  let lastSyncFailure=null;
  const options={projectRef:PROJECT_REF,publishableKey:'sb_publishable_fixture_only_1234567890',keys,transport:async(_url,opts)=>{
   const b=JSON.parse(opts.body),isSync=JSON.parse(b.request).op==='http_learner_offline_original_sync';
   if(isSync)lastSyncFailure=null;
   try{
    const value=await db.transaction(async tx=>{await tx.exec('set local role anon');return (await tx.query('select public.cp_excel_https_v1($1::text,$2::bigint,$3::text,$4::text,$5::text) value',[b.capability,b.issued_at,b.nonce,b.request,b.proof])).rows[0].value;});
    if(isSync&&value?.accepted!==true)lastSyncFailure='Signed dispatcher refused the synchronization request';
    return new Response(JSON.stringify(value),{status:200,headers:{'content-type':'application/json'}});
   }catch(error){
    if(isSync)lastSyncFailure=String(error?.code??'DATABASE_ERROR')+': '+String(error?.message??'Database error').slice(0,300);
    throw error;
   }
  }};
  const invoke=createReviewHttpsTransport({mode:'review-only',...options}),store=createPreparedHttpsStore({mode:'review-only',invoke});
  const hosted=createHostedHttpsTransport({mode:'hosted-candidate',...options});
  assert.equal(typeof createHostedHttpsStore({mode:'hosted-candidate',invoke:hosted}).learnerOfflineInventory,'undefined');
  await assert.rejects(()=>hosted('delivery','http_learner_offline_inventory',[random(),random()]));
  const flow=async purpose=>{const s=random(),b=random(),t=random();assert.equal(await store.begin(s,b,random(),random(),purpose),true);assert.equal((await store.consume(s,b)).purpose,purpose);return {s,b,t};};
  const af=await flow('admin');assert.equal(await store.adminLogin(af.s,af.b,af.t),true);
  const admin=async(op,q={})=>{const result=await store.adminAction(af.b,af.t,op,q);assert.equal(result.allowed,true);return result.value;};
  for(const [from,target] of [['baseline','packages'],['packages','preauthorized'],['preauthorized','online'],['online','submissions'],['submissions','images']])await db.exec((await prepareOperationalUpgrade({mode:'review-only',from,target})).forward);
  const scoped=await buildFixtureSectionCurriculum({mode:'disposable-only',sourceCommit:'b6dd40047a207e09a0e048640acdd2fc54807511',originalLearning:true});
  await db.exec((await prepareOriginalUpgrade({mode:'review-only',scoped})).forward);
  const expiry=new Date(Date.now()+3600000).toISOString();
  const grant=(email,mask,pkg,expiresAt)=>({op:'save',id:null,revision:0,email,displayName:'',mask,packageId:pkg,version:1,expiresAt});
  const a=await admin('preauthManage',grant('offline-a@example.invalid',1,engineering,expiry));
  await admin('preauthManage',grant('offline-b@example.invalid',2,engineering,null));
  await admin('preauthManage',grant('offline-c@example.invalid',1,DEFAULT_PACKAGE,null));
  const login=async email=>{const f=await flow('learner');assert.equal(await store.learnerLogin(f.s,f.b,email,'sub-'+email,f.t),'ready');return f;};
  const A=await login('offline-a@example.invalid'),B=await login('offline-b@example.invalid'),C=await login('offline-c@example.invalid');
  const newContent={op:'new',id:'',version:0,expected:0,section:1,lesson,packageId:engineering,packageVersion:1,kind:'quiz',title:'Private quiz',blocks:[{kind:'question',prompt:'Select',choices:['SUM','COUNT'],answer:0,explanation:'PRIVATE_KEY_WITNESS'}]};
  let c=await admin('contentSave',newContent);
  const png=Buffer.from(JSON.parse(await readFile(new URL('./fixtures/image-bytes.json',import.meta.url),'utf8')).png,'base64');
  const imageId=randomUUID(),imageReceipt=await inspectAttachment(png,'Diagram.png');
  const img=await admin('adminLessonImage',{op:'put',id:imageId,contentId:c.id,version:c.version,expected:c.revision,filename:'Diagram.png',mime:imageReceipt.mime,bytes:png.length,sha256:sha(png),alt:'Diagram',caption:'',data:png.toString('base64')});
  c=await admin('contentTransition',{op:'publish',id:c.id,version:c.version,expected:img.revision,expectedCurrent:0});
  const draft=await admin('contentSave',{...newContent,title:'Unpublished material'});
  let wb=await admin('adminWorkbook',{op:'snapshot'});
  const change=async q=>{wb=await admin('adminWorkbook',{...q,expected:wb.revision});return wb;};
  await change({op:'create',id:'',version:0,title:'Offline practice',description:'',instructions:'',section:1,lesson,packageId:engineering,packageVersion:1});
  const workbook=wb.versions[0],fixture=JSON.parse(await readFile(new URL('./fixtures/workbook-bytes.json',import.meta.url),'utf8')),xlsx=Buffer.from(fixture.base64,'base64');
  await change({op:'put',id:workbook.id,version:1,files:['practice','solution'].map(kind=>({kind,filename:fixture.filename,bytes:xlsx.length,sha256:sha(xlsx),data:fixture.base64}))});
  await change({op:'publish',id:workbook.id,version:1});
  const member=() => admin('studioSnapshot').then(s=>s.members.find(m=>m.id===a.id));
  const assign=async releaseSolution=>change({op:'assign',id:workbook.id,version:1,memberId:a.id,memberRevision:(await member()).revision,releaseSolution});
  await assign(false);
  const read=f=>store.learnerOfflineInventory(f.b,f.t);
  await assert.rejects(()=>read(A),'operation must not exist on predecessor');
  const packet=await prepareOfflineInventoryUpgrade({mode:'review-only',scoped});
  assert.equal(packet.hostedInstallationAuthorized,false);assert.equal(packet.activationAllowed,false);assert.equal(packet.forwardSha256,sha(packet.forward));assert.equal(packet.rollbackSha256,sha(packet.rollback));
  await assert.rejects(()=>prepareOfflineInventoryUpgrade({mode:'production'}));
  await db.exec(packet.forward);
  const rowsBefore=await db.query('select count(*)::int n from cp_excel_private.workbook_files');
  let s=await read(A);assert.equal(validOfflineInventory(s),true);assert.equal(s.owner,a.id);assert.equal(s.approvalExpiresAt,Date.parse(expiry));
  assert.deepEqual(s.records.map(r=>r.id),[c.id]);assert.ok(!s.records.some(r=>r.id===draft.id));assert.doesNotMatch(JSON.stringify(s),/PRIVATE_KEY_WITNESS|"answer"|"data":/);
  assert.equal(s.images[0].id,imageId);assert.deepEqual(Object.keys(s.workbooks[0].files),['practice']);
  for(const f of [B,C]){const other=await read(f);assert.equal(validOfflineInventory(other),true);assert.deepEqual(other.workbooks,[]);assert.deepEqual(other.records,[]);assert.deepEqual(other.images,[]);}
  assert.equal(await read({...A,b:B.b}),null);
  const planA=buildOfflineInventoryPlan(s,lessons,{issuedAt:Date.now(),hours:24});
  assert.equal(planA.expiresAt,Date.parse(expiry));assert.equal(verifyOfflineInventoryMaterial(planA,s,'workbook/'+workbook.id+'/1/practice',xlsx,Date.now()),true);
  const runtime=createOfflineV2Review({mode:'review-only',origin:'https://offline-delivery.example.invalid',hours:24,scoped,
   privateJwk:generateKeyPairSync('ec',{namedCurve:'prime256v1'}).privateKey.export({format:'jwk'})});
  const signed=await runtime.manifest(store,A.b,A.t);assert.equal(signed.state,'ok');
  const manifest=JSON.parse(signed.value.payload);
  const command=key=>({ticket:manifest.ticket,proof:manifest.proofs.find(p=>p.key===key).token});
  assert.equal(manifest.plan.expiresAt,Date.parse(expiry));assert.doesNotMatch(signed.value.payload,/PRIVATE_KEY_WITNESS/);
  const bookKey='workbook/'+workbook.id+'/1/practice',imageKey='image/'+imageId;
  assert.deepEqual((await runtime.download(store,A.b,A.t,command(bookKey))).bytes,xlsx);
  assert.deepEqual((await runtime.download(store,A.b,A.t,command(imageKey))).bytes,png);
  assert.equal((await runtime.download(store,B.b,B.t,command(bookKey))).state,'conflict');
  assert.equal(manifest.proofs.some(p=>p.key.endsWith('/solution')),false);
  await assign(true);s=await read(A);assert.ok(s.workbooks[0].files.solution);assert.equal(verifyOfflineInventoryMaterial(planA,s,bookKey,xlsx,Date.now()),false);
  assert.equal((await runtime.download(store,A.b,A.t,command(bookKey))).state,'conflict');
  const renewed=JSON.parse((await runtime.manifest(store,A.b,A.t)).value.payload);
  const solution=renewed.proofs.find(p=>p.key.endsWith('/solution'));
  assert.deepEqual((await runtime.download(store,A.b,A.t,{ticket:renewed.ticket,proof:solution.token})).bytes,xlsx);
  // Qualify the actual signed SQL successor and inverse, not a mock writer.
  const syncPacket=await prepareOfflineOriginalSyncUpgrade({mode:'review-only',scoped});
  assert.equal(syncPacket.hostedInstallationAuthorized,false);assert.equal(syncPacket.activationAllowed,false);
  assert.equal(syncPacket.forwardSha256,sha(syncPacket.forward));assert.equal(syncPacket.rollbackSha256,sha(syncPacket.rollback));
  await assert.rejects(()=>prepareOfflineOriginalSyncUpgrade({mode:'production',scoped}));
  await db.exec(syncPacket.forward);
  assert.equal(typeof createHostedHttpsStore({mode:'hosted-candidate',invoke:hosted}).learnerOfflineOriginalSync,'undefined');
  await assert.rejects(()=>hosted('delivery','http_learner_offline_original_sync',[random(),random(),{op:'quiz'}]));
  let clock=Date.now();
  const syncOrigin='https://offline-original.example.invalid';
  const syncRuntime=createOfflineV2Review({mode:'review-only',origin:syncOrigin,hours:1,scoped,originalSync:true,now:()=>clock,
   privateJwk:generateKeyPairSync('ec',{namedCurve:'prime256v1'}).privateKey.export({format:'jwk'})});
  const scopeFor=async who=>{const v=await store.learnerOriginalLearning(who.b,who.t,{op:'context'});return {learnerId:v.learnerId,packageId:v.packageId,packageVersion:v.packageVersion};};
  const targets=buildOriginalCatalog(scoped);
  const targetFor=(section,name,scenario)=>{const row=targets.find(r=>r.section===section&&r.lesson===name&&r.scenario===scenario&&r.mode==='guided');
   return {row,target:Object.fromEntries(['section','pageRevision','page','family','lesson','scenario','mode'].map(k=>[k,row[k]]))};};
  const bScope=await scopeFor(B),aScope=await scopeFor(A),f1=targetFor(2,'sum','mechanical-engineering'),basics=targetFor(1,'section1-basics','mechanical-engineering');
  const makeSave=(formula,expectedRevision=0)=>({op:'save',scope:bScope,target:f1.target,operationId:randomUUID(),expectedRevision,
   checkpoint:createStudyCheckpoint({kind:'draft',lesson:'sum',scenario:'mechanical-engineering',mode:'guided',view:'practice',state:{values:['12','','5'],formula,quizChoice:null}})});
  const quiz={op:'quiz',scope:aScope,target:basics.target,operationId:randomUUID(),answers:basics.row.answers};
  const sm=async who=>{const x=await syncRuntime.manifest(store,who.b,who.t);assert.equal(x.state,'ok');return JSON.parse(x.value.payload);};
  const ma=await sm(A),mb=await sm(B);
  const input=(manifest,command)=>({ticket:manifest.ticket,proof:manifest.proofs.find(p=>p.key==='lesson/'+command.target.section+'/'+command.target.page).token,command});
  const sync=(who,manifest,command)=>syncRuntime.syncOriginal(store,who.b,who.t,input(manifest,command));
  const cookies={flow:'__Host-cp_excel_flow',learner:'__Host-cp_excel_learner',admin:'__Host-cp_excel_admin'};
  const core=createRequestCore({origin:syncOrigin,cookies,administrator:{email:'admin@example.invalid',sub:'owner'},profile:{issuer:'https://accounts.example.invalid',clientId:'fixture',authorizationEndpoint:'https://accounts.example.invalid/auth'},verify:async()=>{throw Error('No OAuth');},store,scoped,adminStudio:true,packagesEnabled:true,contentEnabled:true,performanceEnabled:true,readShell:()=>null,offlineV2Review:syncRuntime});
  const post=(who,body,headers={})=>core(new Request(syncOrigin+'/learner/offline/v2/original-sync',{method:'POST',headers:{cookie:cookies.flow+'='+who.b+'; '+cookies.learner+'='+who.t,origin:syncOrigin,'content-type':'application/json','x-cp-learner-context':sha('ea5r2-page-context-v1:'+who.t),...headers},body:JSON.stringify(body)}));
  const path='lesson/1/'+lesson;
  assert.equal((await post(A,input(ma,quiz),{origin:'https://foreign.example.invalid'})).status,403);
  assert.equal((await post(A,input(ma,quiz),{'x-cp-learner-context':'stale'})).status,403);
  assert.equal((await post(A,{...input(ma,quiz),proof:{...input(ma,quiz).proof,signature:'A'.repeat(86)}})).status,403);
  assert.equal((await post(B,input(ma,quiz))).status,403);
  assert.equal((await post(A,input(ma,{...quiz,score:100}))).status,400);
  assert.equal((await post(A,{...input(ma,quiz),proof:ma.proofs.find(p=>p.key==='image/'+imageId).token})).status,403);
  const response=await post(A,input(ma,quiz));assert.equal(response.status,200,lastSyncFailure??'Original synchronization route did not accept the valid signed operation');
  const graded=(await response.json()).value;assert.equal(graded.status,'saved');assert.equal(graded.record.score,basics.row.answers.length);
  assert.ok(originalReceiptMatchesCommand(graded.record,quiz));
  const retry=await sync(A,ma,quiz);assert.equal(retry.value.status,'duplicate');assert.deepEqual(retry.value.record,graded.record);
  const save=makeSave('=SUM('),first=await sync(B,mb,save);
  assert.equal(first.value.status,'saved');assert.ok(originalReceiptMatchesCommand(first.value.record,save));
  const stale=makeSave('=SUM(stale');assert.deepEqual(await sync(B,mb,stale),{state:'conflict',revision:1});
  const next=makeSave('=SUM(new draft',1);
  // An expired ticket is only evidence of the previously issued lesson;
  // current same-owner authorization is still required.
  clock=JSON.parse(mb.ticket.payload).expiresAt+1;
  assert.equal((await syncRuntime.download(store,B.b,B.t,{ticket:mb.ticket,proof:mb.proofs.find(p=>p.key==='lesson/2/Section_2_Study.html').token})).state,'denied');
  const updated=await sync(B,mb,next);assert.equal(updated.value.status,'saved');assert.equal(updated.value.record.revision,2);
  assert.equal((await sync(B,mb,next)).value.status,'duplicate');
  let beforeSyncRollback=await db.query('select member_id,operation_id,kind,revision,command from cp_excel_private.original_learning_records order by member_id,seq');
  assert.equal(beforeSyncRollback.rows.length,3);
  clock=Date.now();
  // Authored sync extends the exact reviewed dispatcher. No new ledger.
  const supplementUpgrade=await prepareOfflineSupplementalSyncUpgrade({mode:'review-only',scoped});
  assert.equal(supplementUpgrade.hostedInstallationAuthorized,false);
  assert.equal(supplementUpgrade.forwardSha256,sha(supplementUpgrade.forward));
  assert.equal(supplementUpgrade.rollbackSha256,sha(supplementUpgrade.rollback));
  await assert.rejects(()=>prepareOfflineSupplementalSyncUpgrade({mode:'production',scoped}));
  await db.exec(supplementUpgrade.forward);
  assert.equal(typeof createHostedHttpsStore({mode:'hosted-candidate',invoke:hosted}).learnerOfflineSupplementalSync,'undefined');
  await assert.rejects(()=>hosted('delivery','http_learner_offline_supplemental_sync',[random(),random(),{}]));
  const supplementalRuntime=createOfflineV2Review({mode:'review-only',origin:syncOrigin,hours:1,scoped,originalSync:true,supplementalSync:true,now:()=>clock,
   privateJwk:generateKeyPairSync('ec',{namedCurve:'prime256v1'}).privateKey.export({format:'jwk'})});
  const suppManifest=await supplementalRuntime.manifest(store,A.b,A.t);assert.equal(suppManifest.state,'ok');
  const supp=JSON.parse(suppManifest.value.payload),suppProof=supp.proofs.find(p=>p.key===path).token;
  const event={op:'record',eventId:randomUUID(),kind:'quiz',section:1,lesson,pageRevision:basics.target.pageRevision,contentId:c.id,contentVersion:c.version,answers:[0]};
  const authored={scope:aScope,event},suppBody={ticket:supp.ticket,proof:suppProof,command:authored};
  const authCore=createRequestCore({origin:syncOrigin,cookies,administrator:{email:'admin@example.invalid',sub:'owner'},profile:{issuer:'https://accounts.example.invalid',clientId:'fixture',authorizationEndpoint:'https://accounts.example.invalid/auth'},verify:async()=>{throw Error('No OAuth');},store,scoped,adminStudio:true,packagesEnabled:true,contentEnabled:true,performanceEnabled:true,readShell:()=>null,offlineV2Review:supplementalRuntime});
  const suppPost=(who,body,headers={})=>authCore(new Request(syncOrigin+'/learner/offline/v2/supplemental-sync',{method:'POST',headers:{cookie:cookies.flow+'='+who.b+'; '+cookies.learner+'='+who.t,origin:syncOrigin,'content-type':'application/json','x-cp-learner-context':sha('ea5r2-page-context-v1:'+who.t),...headers},body:JSON.stringify(body)}));
  assert.equal((await suppPost(B,suppBody)).status,403);
  assert.equal((await suppPost(A,suppBody,{origin:'https://foreign.example.invalid'})).status,403);
  assert.equal((await suppPost(A,{...suppBody,command:{...authored,event:{...event,score:1}}})).status,400);
  assert.equal((await suppPost(A,{...suppBody,command:{...authored,event:{...event,answers:[5]}}})).status,400);
  assert.equal((await suppPost(A,{...suppBody,command:{...authored,event:{...event,contentId:draft.id}}})).status,400);
  const savedSupplement=await suppPost(A,suppBody);assert.equal(savedSupplement.status,200);
  const suppReceipt=(await savedSupplement.json()).value;assert.equal(suppReceipt.score,1);assert.deepEqual(suppReceipt.answers,[0]);
  assert.deepEqual((await (await suppPost(A,suppBody)).json()).value,suppReceipt);
  const reading={...authored,event:{...event,eventId:randomUUID(),kind:'reading',contentId:'',contentVersion:0,answers:[]}};
  assert.equal((await suppPost(A,{...suppBody,command:reading})).status,200);
  // Old proof must not silently migrate to an updated/archived content version.
  const changedStore={...store,learnerOfflineInventory:async(b,t)=>({...await store.learnerOfflineInventory(b,t),records:[] ,images:[]})};
  assert.equal((await supplementalRuntime.syncSupplemental(changedStore,A.b,A.t,suppBody)).state,'conflict');
  const perfBefore=await db.query('select member_id,event_id,command,score from cp_excel_private.performance_events order by member_id,seq');
  assert.equal(perfBefore.rows.length,2);
  await db.query("update cp_excel_private.access_policy set mask=2 where member_id=$1",[a.id]);
  assert.equal(await store.learnerOfflineSupplementalSync(A.b,A.t,{...reading,event:{...reading.event,eventId:randomUUID()}}),null);
  await db.query("update cp_excel_private.access_policy set mask=1 where member_id=$1",[a.id]);
  await db.query("update cp_excel_private.access_policy set expires_at=clock_timestamp()-interval '1 second' where member_id=$1",[a.id]);
  assert.equal(await store.learnerOfflineSupplementalSync(A.b,A.t,reading),null);
  await db.query("update cp_excel_private.access_policy set expires_at=$2 where member_id=$1",[a.id,expiry]);
  for(const role of ['anon','authenticated','authenticator','service_role','cp_excel_delivery','cp_excel_admin'])
   await assert.rejects(()=>db.transaction(async tx=>{await tx.exec('set local role '+role);await tx.query("select cp_excel_private.http_learner_offline_supplemental_sync('x','y','{}'::jsonb)");}),e=>e.code==='42501');
  // Explicit read-only recovery of the existing server worksheet revision
  // extends the exact supplemental dispatcher. It never writes or rebases.
  const recoveryUpgrade=await prepareOfflineOriginalRecoveryUpgrade({mode:'review-only',scoped});
  assert.equal(recoveryUpgrade.hostedInstallationAuthorized,false);assert.equal(recoveryUpgrade.deploymentAllowed,false);assert.equal(recoveryUpgrade.activationAllowed,false);
  assert.equal(recoveryUpgrade.forwardSha256,sha(recoveryUpgrade.forward));assert.equal(recoveryUpgrade.rollbackSha256,sha(recoveryUpgrade.rollback));
  await assert.rejects(()=>prepareOfflineOriginalRecoveryUpgrade({mode:'production',scoped}));
  const load={op:'load',scope:bScope,target:f1.target};
  await assert.rejects(()=>store.learnerOfflineOriginalRecover(B.b,B.t,load),'operation must not exist on predecessor');
  await db.exec(recoveryUpgrade.forward);
  assert.equal(typeof createHostedHttpsStore({mode:'hosted-candidate',invoke:hosted}).learnerOfflineOriginalRecover,'undefined');
  await assert.rejects(()=>hosted('delivery','http_learner_offline_original_recover',[random(),random(),load]));
  await assert.rejects(()=>invoke('delivery','http_learner_offline_original_recover',[random(),random(),{...load,op:'save'}]));
  assert.equal(await store.learnerOfflineOriginalRecover(B.b,B.t,{...makeSave('=SUM(x',2)}),null);
  assert.throws(()=>createOfflineV2Review({mode:'review-only',origin:syncOrigin,hours:1,scoped,originalRecovery:true,
   privateJwk:generateKeyPairSync('ec',{namedCurve:'prime256v1'}).privateKey.export({format:'jwk'})}),/Explicit synthetic/);
  const recoveryRuntime=createOfflineV2Review({mode:'review-only',origin:syncOrigin,hours:1,scoped,originalSync:true,supplementalSync:true,originalRecovery:true,now:()=>clock,
   privateJwk:generateKeyPairSync('ec',{namedCurve:'prime256v1'}).privateKey.export({format:'jwk'})});
  const recoveryCore=createRequestCore({origin:syncOrigin,cookies,administrator:{email:'admin@example.invalid',sub:'owner'},profile:{issuer:'https://accounts.example.invalid',clientId:'fixture',authorizationEndpoint:'https://accounts.example.invalid/auth'},verify:async()=>{throw Error('No OAuth');},store,scoped,adminStudio:true,packagesEnabled:true,contentEnabled:true,performanceEnabled:true,readShell:()=>null,offlineV2Review:recoveryRuntime});
  const recoverPost=(who,body,headers={})=>recoveryCore(new Request(syncOrigin+'/learner/offline/v2/original-recover',{method:'POST',headers:{cookie:cookies.flow+'='+who.b+'; '+cookies.learner+'='+who.t,origin:syncOrigin,'content-type':'application/json','x-cp-learner-context':sha('ea5r2-page-context-v1:'+who.t),...headers},body:JSON.stringify(body)}));
  // The predecessor runtime does not expose the recovery route at all.
  assert.equal((await post(B,input(mb,load))).status,400);
  assert.equal((await core(new Request(syncOrigin+'/learner/offline/v2/original-recover',{method:'POST',headers:{cookie:cookies.flow+'='+B.b+'; '+cookies.learner+'='+B.t,origin:syncOrigin,'content-type':'application/json','x-cp-learner-context':sha('ea5r2-page-context-v1:'+B.t)},body:JSON.stringify(input(mb,load))}))).status,404);
  const rm=async who=>{const x=await recoveryRuntime.manifest(store,who.b,who.t);assert.equal(x.state,'ok');return JSON.parse(x.value.payload);};
  const mr=await rm(B),mra=await rm(A);
  const recordsBeforeRecovery=await db.query('select member_id,operation_id,kind,revision,command from cp_excel_private.original_learning_records order by member_id,seq');
  assert.equal((await recoverPost(B,input(mr,load),{origin:'https://foreign.example.invalid'})).status,403);
  assert.equal((await recoverPost(B,input(mr,load),{'x-cp-learner-context':'stale'})).status,403);
  assert.equal((await recoverPost(A,input(mr,load))).status,403);
  assert.equal((await recoverPost(B,input(mr,{...load,scope:aScope}))).status,403);
  assert.equal((await recoverPost(B,input(mr,{...load,expectedRevision:0}))).status,400);
  assert.equal((await recoverPost(B,input(mr,makeSave('=SUM(write',2)))).status,400);
  assert.equal((await recoverPost(B,{...input(mr,load),proof:mra.proofs.find(p=>p.key===path).token})).status,403);
  const recovered=await recoverPost(B,input(mr,load));assert.equal(recovered.status,200);
  const server=(await recovered.json()).value;
  assert.equal(server.revision,2);assert.equal(server.record.revision,2);assert.equal(server.record.checkpoint.state.formula,'=SUM(new draft');
  assert.deepEqual(server.record.scope,bScope);assert.deepEqual(server.record.target,f1.target);
  // An earlier (expired) signed lesson is still provenance for recovery when
  // current same-owner authorization holds, exactly as for synchronization.
  clock=JSON.parse(mr.ticket.payload).expiresAt+1;
  assert.equal((await recoveryRuntime.recoverOriginal(store,B.b,B.t,input(mr,load))).value.revision,2);
  clock=Date.now();
  // A target with no server worksheet reports revision zero, not an error.
  const empty=await recoveryRuntime.recoverOriginal(store,A.b,A.t,input(mra,{op:'load',scope:aScope,target:basics.target}));
  assert.deepEqual(empty,{state:'ok',value:{revision:0,record:null}});
  // Changed signed lesson is a retained conflict; no silent target migration.
  const movedStore={...store,learnerOfflineInventory:async(b,t)=>{const v=await store.learnerOfflineInventory(b,t);return v&&{...v,package:{...v.package,templates:v.package.templates.map((x,i)=>i===1?'general-office':x)}};}};
  assert.equal((await recoveryRuntime.recoverOriginal(movedStore,B.b,B.t,input(mr,load))).state,'denied');
  const changedPacket={...store,learnerOfflineInventory:async(b,t)=>({...await store.learnerOfflineInventory(b,t),records:[],images:[]})};
  assert.equal((await recoveryRuntime.recoverOriginal(changedPacket,A.b,A.t,input(mra,{op:'load',scope:aScope,target:basics.target}))).state,'conflict');
  // Recovery is read-only: no ledger row is added, removed or rewritten.
  assert.deepEqual(await db.query('select member_id,operation_id,kind,revision,command from cp_excel_private.original_learning_records order by member_id,seq'),recordsBeforeRecovery);
  // The explicit device replacement still goes through the existing CAS
  // writer at the recovered revision; a stale replacement is a conflict.
  const replacement=makeSave('=SUM(device copy',server.revision),rebased=await recoveryRuntime.syncOriginal(store,B.b,B.t,input(mr,replacement));
  assert.equal(rebased.value.status,'saved');assert.equal(rebased.value.record.revision,3);
  assert.deepEqual(await recoveryRuntime.syncOriginal(store,B.b,B.t,input(mr,makeSave('=SUM(stale device',server.revision))),{state:'conflict',revision:3});
  assert.equal((await recoveryRuntime.recoverOriginal(store,B.b,B.t,input(mr,load))).value.record.checkpoint.state.formula,'=SUM(device copy');
  beforeSyncRollback=await db.query('select member_id,operation_id,kind,revision,command from cp_excel_private.original_learning_records order by member_id,seq');
  assert.equal(beforeSyncRollback.rows.length,4);
  // Current authorization is rechecked in SQL independently of the gateway.
  await db.query("update cp_excel_private.access_policy set mask=1 where member_id=$1",[bScope.learnerId]);
  assert.equal(await store.learnerOfflineOriginalRecover(B.b,B.t,load),null);
  await db.query("update cp_excel_private.access_policy set mask=2 where member_id=$1",[bScope.learnerId]);
  await db.query("update cp_excel_private.access_policy set expires_at=clock_timestamp()-interval '1 second' where member_id=$1",[bScope.learnerId]);
  assert.equal(await store.learnerOfflineOriginalRecover(B.b,B.t,load),null);
  assert.equal((await recoveryRuntime.recoverOriginal(store,B.b,B.t,input(mr,load))).state,'denied');
  await db.query("update cp_excel_private.access_policy set expires_at=null where member_id=$1",[bScope.learnerId]);
  assert.equal(await store.learnerOfflineOriginalRecover(A.b,A.t,load),null);
  assert.equal((await store.learnerOfflineOriginalRecover(B.b,B.t,load)).revision,3);
  for(const role of ['anon','authenticated','authenticator','service_role','cp_excel_delivery','cp_excel_admin'])
   await assert.rejects(()=>db.transaction(async tx=>{await tx.exec('set local role '+role);await tx.query("select cp_excel_private.http_learner_offline_original_recover('x','y','{}'::jsonb)");}),e=>e.code==='42501');
  await db.exec(recoveryUpgrade.rollback);
  await assert.rejects(()=>store.learnerOfflineOriginalRecover(B.b,B.t,load));
  assert.deepEqual(await db.query('select member_id,operation_id,kind,revision,command from cp_excel_private.original_learning_records order by member_id,seq'),beforeSyncRollback);
  // Rollback restores the exact supplemental dispatcher, so its own inverse
  // guard still passes below.
  await db.exec(supplementUpgrade.rollback);
  await assert.rejects(()=>store.learnerOfflineSupplementalSync(A.b,A.t,reading));
  assert.deepEqual(await db.query('select member_id,event_id,command,score from cp_excel_private.performance_events order by member_id,seq'),perfBefore);
  // Directly exercise the policy predicate in the disposable fixture through
  // the signed transport, independently of the gateway's inventory check.
  // A mismatched policy mask must deny, not become an always-true comparison.
  await db.query("update cp_excel_private.access_policy set mask=2 where member_id=$1",[a.id]);
  assert.equal(await store.learnerOfflineOriginalSync(A.b,A.t,{...quiz,operationId:randomUUID()}),null);
  assert.deepEqual(await db.query('select member_id,operation_id,kind,revision,command from cp_excel_private.original_learning_records order by member_id,seq'),beforeSyncRollback);
  await db.query("update cp_excel_private.access_policy set mask=1 where member_id=$1",[a.id]);
  // Simulate expiry without changing real clocks or any hosted record.
  await db.query("update cp_excel_private.access_policy set expires_at=clock_timestamp()-interval '1 second' where member_id=$1",[a.id]);
  assert.equal(await read(A),null);
  assert.equal((await runtime.download(store,A.b,A.t,{ticket:renewed.ticket,proof:solution.token})).state,'denied');
  assert.equal((await sync(A,ma,{...quiz,operationId:randomUUID()})).state,'denied');
  // Even a correctly signed delivery transport must independently check expiry.
  assert.equal(await store.learnerOfflineOriginalSync(A.b,A.t,{...quiz,operationId:randomUUID()}),null);
  for(const role of ['anon','authenticated','authenticator','service_role','cp_excel_delivery','cp_excel_admin'])for(const statement of ["select cp_excel_private.http_learner_offline_inventory('x','y')","select cp_excel_private.http_learner_offline_original_sync('x','y','{}'::jsonb)"])await assert.rejects(()=>db.transaction(async tx=>{await tx.exec('set local role '+role);await tx.query(statement);}),e=>e.code==='42501');
  await db.exec(syncPacket.rollback);
  await assert.rejects(()=>store.learnerOfflineOriginalSync(B.b,B.t,next));
  assert.deepEqual(await db.query('select member_id,operation_id,kind,revision,command from cp_excel_private.original_learning_records order by member_id,seq'),beforeSyncRollback);
  await db.exec(packet.rollback);await assert.rejects(()=>read(A));
  assert.deepEqual(await db.query('select count(*)::int n from cp_excel_private.workbook_files'),rowsBefore);
  assert.equal((await db.query('select count(*)::int n from cp_excel_private.lesson_images')).rows[0].n,1);
  assert.equal((await db.query('select count(*)::int n from public.incumbent_witness')).rows[0].n,1);
 }finally{await db.close();}
});
