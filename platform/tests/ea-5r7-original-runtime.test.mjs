import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomUUID,generateKeyPairSync} from 'node:crypto';
import {Readable} from 'node:stream';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {join,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {buildFixtureSectionCurriculum} from '../acceptance/ea-5r2-section-curriculum.mjs';
import {buildOriginalCatalog} from '../acceptance/ea-5r7-original-contract.mjs';
import {createStudyCheckpoint} from '../learning-records/personal-checkpoints.mjs';
import {createOriginalLearningRuntime} from '../acceptance/ea-5r7-original-runtime.mjs';
import {createRequestCore} from '../acceptance/ea-5r2-request-core.mjs';
import {createOriginBoundNodeHandler} from '../acceptance/ea-5r2-node-review-adapter.mjs';
import {createPreparedHttpsStore} from '../acceptance/ea-5r2-capability-store.mjs';
import {createReviewHttpsTransport} from '../acceptance/ea-5r2-https-transport.mjs';
import {prepareHostedFunctionPayload,copyHostedRuntimeDependencies} from '../acceptance/ea-5r4-hosted-package.mjs';
import {PROJECT_REF} from '../acceptance/ea-5r2-runtime-transport.mjs';
const sha=value=>createHash('sha256').update(value).digest('hex');
const origin='https://original-runtime.example.invalid',sourceCommit='b6dd40047a207e09a0e048640acdd2fc54807511';
const cookies={flow:'__Host-cp_excel_flow',learner:'__Host-cp_excel_learner',admin:'__Host-cp_excel_admin'};
const flow='a'.repeat(64),token='b'.repeat(64),adminToken='c'.repeat(64);
const pageContext=sha('ea5r2-page-context-v1:'+token),adminContext=sha('ea5r2-admin-context-v1:'+adminToken);
const member='10000000-0000-4000-8000-000000000001',packageId='00000000-0000-4000-8000-000000000004';
const scope={learnerId:member,packageId,packageVersion:1};
const context={...scope,mask:127,templates:Array(7).fill('mechanical-engineering')};
const packageAccess={mask:127,package:{id:packageId,version:1,title:'Engineering',description:'Reviewed',templates:context.templates}};
const scopedPromise=buildFixtureSectionCurriculum({mode:'disposable-only',sourceCommit,originalLearning:true});
const targetOf=row=>Object.fromEntries(['section','pageRevision','page','family','lesson','scenario','mode'].map(k=>[k,row[k]]));
async function fixture(){
 const scoped=await scopedPromise,catalog=buildOriginalCatalog(scoped),row=catalog.find(r=>r.family==='f1'&&r.scenario==='mechanical-engineering'&&r.mode==='independent');
 const target=targetOf(row),checkpoint=createStudyCheckpoint({kind:'draft',lesson:row.lesson,scenario:row.scenario,mode:row.mode,view:'practice',state:{values:['12','5','7'],formula:'=SUM(B2:B4)',quizChoice:null}});
 const save={op:'save',scope,target,operationId:randomUUID(),expectedRevision:0,checkpoint};
 const record={seq:1,operationId:save.operationId,kind:'worksheet',scope,target,revision:1,checkpoint,recordedAt:'2026-12-08T12:00:00.000Z'};
 return {scoped,catalog,row,target,checkpoint,save,record};
}
async function nodeCall(handler,path,{requestOrigin=origin,method='POST',body='',headers={},rawHeaders}={}){
 const bytes=Buffer.isBuffer(body)?body:Buffer.from(body),req=Readable.from(bytes.length?[bytes]:[]);
 req.method=method;req.url=path;req.rawHeaders=rawHeaders??Object.entries({Host:new URL(requestOrigin).host,Origin:requestOrigin,'Content-Type':'application/json','Content-Length':String(bytes.length),...headers}).flat();
 const result={headers:{},status:null,body:null};
 await handler(req,{set statusCode(value){result.status=value;},setHeader(name,value){result.headers[name.toLowerCase()]=value;},end(value){result.body=Buffer.from(value??'');}});
 return result;
}

test('original HTTP boundary requires exact context, compiled revision and immutable save/quiz receipts',async()=>{
 const f=await fixture(),runtime=createOriginalLearningRuntime({scoped:f.scoped});let calls=0,reply={status:'saved',record:f.record};
 const auth={postAllowed:true,readAllowed:true,learnerContextValid:true,adminCheck:async()=>true,originalLearning:async()=>{calls++;return reply;}};
 const send=(q=f.save,patch={},headers={})=>runtime.handle(new Request(origin+'/learner/original-learning/data',{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(q)}),'/learner/original-learning/data',{...auth,...patch});
 assert.equal((await send(f.save,{postAllowed:false})).status,403);assert.equal((await send(f.save,{learnerContextValid:false})).status,403);
 assert.equal((await send(f.save,{}, {Range:'bytes=0-1'})).status,403);
 assert.equal((await send({...f.save,score:100})).status,400);
 assert.equal((await send({...f.save,target:{...f.target,pageRevision:'f'.repeat(64)}})).status,409);assert.equal(calls,0);
 const ok=await send();assert.equal(ok.status,200);assert.deepEqual((await ok.json()).value,reply);
 assert.match(ok.headers.get('cache-control'),/private.*no-store/);assert.equal(ok.headers.get('x-content-type-options'),'nosniff');
 for(const patch of [{operationId:randomUUID()},{scope:{...scope,learnerId:randomUUID()}},{revision:2},{checkpoint:{...f.checkpoint,state:{...f.checkpoint.state,formula:'=COUNT(B2:B4)'}}}]){
  reply={status:'saved',record:{...f.record,...patch}};assert.equal((await send()).status,503,'wrong save receipt cannot acknowledge pending work');
 }
 reply={status:'duplicate',record:f.record};assert.equal((await send()).status,200);
 reply={status:'conflict',revision:2};assert.equal((await send()).status,200);
 const quiz={op:'quiz',scope,target:f.target,operationId:randomUUID(),answers:f.row.answers};
 const quizRecord={seq:2,operationId:quiz.operationId,kind:'quiz',scope,target:f.target,title:f.row.title,answers:quiz.answers,correct:quiz.answers.map(()=>true),score:quiz.answers.length,total:quiz.answers.length,recordedAt:f.record.recordedAt};
 reply={status:'saved',record:quizRecord};assert.equal((await send(quiz)).status,200);
 reply={status:'saved',record:{...quizRecord,score:0,correct:quiz.answers.map(()=>false)}};assert.equal((await send(quiz)).status,503,'grade must agree with pinned original answers');
 reply={revision:1,record:f.record};assert.equal((await send({op:'load',scope,target:f.target})).status,200);
 reply={revision:1,record:{...f.record,scope:{...scope,packageVersion:2}}};assert.equal((await send({op:'load',scope,target:f.target})).status,503);
 const resume={op:'resume',scope,section:2,pageRevision:f.target.pageRevision,page:f.target.page};
 reply={record:null};assert.equal((await send(resume)).status,200);
 reply={record:f.record};assert.equal((await send(resume)).status,200);
 reply=null;assert.equal((await send(resume)).status,403);
 reply=f.record;assert.equal((await send({op:'receipt',scope,operationId:f.record.operationId})).status,200);
 assert.equal((await send({op:'receipt',scope,operationId:randomUUID()})).status,503);
 const projected=runtime.projectLesson('/excel/section-2/'+f.target.page,f.scoped.get('/excel/section-2/'+f.target.page,127,pageContext),packageAccess);
 assert.match(projected.body,/cp-ea-original-catalog/);assert.doesNotMatch(projected.body,/&quot;answers&quot;|&quot;choiceCounts&quot;/);
});

test('request core routes original learning only when enabled and preserves same-origin learner/admin contexts',async()=>{
 const f=await fixture();let calls=0,adminCalls=0,badAdmin=false;
 const adminSummary={scope:'all-packages',learnerId:member,packageId:'',packageVersion:0,mask:127,through:0,count:0,worksheets:0,attempts:0,
  sections:Array.from({length:7},(_,i)=>({section:i+1,worksheets:0,attempts:0,correct:0,total:0}))};
 const store={learnerPackage:async()=>packageAccess,learnerContent:async()=>[],learnerPerformance:async()=>null,
  learnerOriginalLearning:async(b,t,q)=>{calls++;assert.equal(b,flow);assert.equal(t,token);return q.op==='context'?context:{status:'saved',record:f.record};},
  adminAction:async(b,t,op,q)=>{adminCalls++;assert.equal(b,flow);assert.equal(t,adminToken);return {allowed:true,value:op==='studioCheck'?true:badAdmin?{...adminSummary,learnerId:randomUUID()}:adminSummary};}};
 const options={origin,cookies,administrator:{email:'admin@example.invalid',sub:'owner'},profile:{issuer:'https://accounts.example.invalid',clientId:'fixture',authorizationEndpoint:'https://accounts.example.invalid/auth'},
  verify:async()=>{throw Error('No OAuth request');},readShell:()=>null,store,scoped:f.scoped,adminStudio:true,packagesEnabled:true,contentEnabled:true,performanceEnabled:true};
 const enabled=createRequestCore({...options,originalRuntime:createOriginalLearningRuntime({scoped:f.scoped})}),disabled=createRequestCore(options);
 const headers={Origin:origin,Cookie:cookies.flow+'='+flow+'; '+cookies.learner+'='+token,'Content-Type':'application/json','X-CP-Learner-Context':pageContext};
 const send=(handler,q={op:'context'},patch={})=>handler(new Request(origin+'/learner/original-learning/data',{method:'POST',headers:{...headers,...patch},body:JSON.stringify(q)}));
 assert.equal((await send(disabled)).status,404);assert.equal(calls,0);
 assert.equal((await send(enabled,{op:'context'},{Origin:'https://foreign.example.invalid'})).status,403);
 assert.equal((await send(enabled,{op:'context'},{'X-CP-Learner-Context':'d'.repeat(64)})).status,403);
 assert.equal((await send(enabled,{op:'context'},{Cookie:''})).status,403);assert.equal(calls,0);
 assert.equal((await send(enabled)).status,200);assert.equal(calls,1);
 assert.equal((await send(enabled,f.save)).status,200);
 const adminRead=patch=>enabled(new Request(origin+'/admin/original-learning',{method:'POST',headers:{Origin:origin,Cookie:cookies.flow+'='+flow+'; '+cookies.admin+'='+adminToken,'Content-Type':'application/json','X-CP-Admin-Context':adminContext,...patch},body:JSON.stringify({memberId:member,query:{op:'summary'}})}));
 assert.equal((await adminRead({'X-CP-Admin-Context':'d'.repeat(64)})).status,401);
 assert.equal((await adminRead({Origin:'https://foreign.example.invalid'})).status,403);assert.equal(adminCalls,0);
 assert.equal((await adminRead()).status,200);assert.equal(adminCalls,1);
 badAdmin=true;assert.equal((await adminRead()).status,503,'administrator cannot receive another selected learner\'s summary');badAdmin=false;
 for(const path of ['/learner/original-learning.js','/learner/original-performance.js']){
  assert.equal((await enabled(new Request(origin+path))).status,401);
  const response=await enabled(new Request(origin+path,{headers:{Cookie:headers.Cookie}}));assert.equal(response.status,200);assert.match(response.headers.get('content-type'),/javascript/);
 }
 assert.equal((await enabled(new Request(origin+'/admin/original-performance.js'))).status,401);
 assert.equal((await enabled(new Request(origin+'/admin/original-performance.js',{headers:{Cookie:cookies.flow+'='+flow+'; '+cookies.admin+'='+adminToken}}))).status,200);
 assert.throws(()=>createRequestCore({...options,originalRuntime:createOriginalLearningRuntime({scoped:f.scoped}),offline:{publicAsset:()=>null}}));
});

test('Node and signed capability envelopes keep the larger exception on original writes and reject forged grade commands',async()=>{
 let reached=0;const node=createOriginBoundNodeHandler({origin,originalLearning:true,gateway:async request=>{reached++;return new Response(String((await request.arrayBuffer()).byteLength));}});
 const headers={'X-CP-Learner-Context':pageContext};
 const exact='/learner/original-learning/data';
 assert.equal((await nodeCall(node,exact,{body:'x'.repeat(307200),headers})).status,200);
 assert.equal((await nodeCall(node,exact,{body:'x'.repeat(307201),headers})).status,413);
 assert.equal((await nodeCall(node,'/learner/performance/data',{body:'x'.repeat(4097),headers})).status,413);
 assert.equal((await nodeCall(node,exact,{body:'x'.repeat(4097),headers:{...headers,Origin:'https://foreign.example.invalid'}})).status,413);
 assert.equal((await nodeCall(node,exact,{body:'x'.repeat(4097),headers:{...headers,'X-CP-Learner-Context':'bad'}})).status,413);
 const off=createOriginBoundNodeHandler({origin,gateway:async()=>new Response('Unexpected')});
 assert.equal((await nodeCall(off,exact,{body:'x'.repeat(4097),headers})).status,413);
 assert.equal((await nodeCall(node,'/learner/performance/data',{body:'x'.repeat(4096),headers})).status,200);assert.equal(reached,2);
 const f=await fixture();let signed=0;
 const invoke=createReviewHttpsTransport({mode:'review-only',projectRef:PROJECT_REF,publishableKey:'sb_publishable_fixture_only_1234567890',keys:{admission:'1'.repeat(64),delivery:'2'.repeat(64),admin:'3'.repeat(64)},transport:async(_url,options)=>{
  signed++;const body=JSON.parse(options.body),request=JSON.parse(body.request);assert.equal(request.op,'http_learner_original_learning');
  assert.equal(request.args[0],sha(flow));assert.equal(request.args[1],sha(token));assert.match(body.proof,/^[a-f0-9]{64}$/);
  return new Response(JSON.stringify({accepted:true,value:{status:'saved',record:f.record}}),{headers:{'Content-Type':'application/json'}});
 }});
 const store=createPreparedHttpsStore({mode:'review-only',invoke});
 assert.equal(await store.learnerOriginalLearning(flow,token,{...f.save,score:999}),null);assert.equal(signed,0);
 assert.deepEqual(await store.learnerOriginalLearning(flow,token,f.save),{status:'saved',record:f.record});assert.equal(signed,1);
 await assert.rejects(()=>invoke('delivery','http_learner_performance',[sha(flow),sha(token),{op:'record',padding:'x'.repeat(9000)}]));assert.equal(signed,1,'ordinary signed command retains8192 byte limit');
});

test('sealed hosted package resolves original modules independently and refuses missing activation approvals or offline combination',async()=>{
 const pack=await prepareHostedFunctionPayload({mode:'hosted-candidate',sourceCommit,originalLearning:true});
 assert.equal(pack.metadata.originalLearning,true);assert.equal(pack.publicAssetCount,0);assert.equal(pack.activationAllowed,false);
 assert.ok(pack.file('excel-hosted.func/ea-5r7-original-contract.mjs'));
 assert.ok(pack.file('excel-hosted.func/ea-5r7-offline-supplemental-contract.mjs'),'shared validation dependency is sealed');
 for(const name of ['ea-5r7-offline-supplemental-sync.sql','ea-5r7-offline-supplemental-sync-upgrade.mjs','ea-5r7-offline-download.mjs'])assert.equal(pack.file('excel-hosted.func/'+name),null,'review-only implementation is not packaged');
 assert.equal(pack.file('excel-hosted.func/learning-records/companion-store.mjs'),null,'no legacy personal database opener is packaged');
 const work=await mkdtemp(join(tmpdir(),'cp-original-runtime-')),dir=join(work,'excel-hosted.func');
 try{
  for(const entry of pack.inventory){const bytes=pack.file(entry.path);assert.equal(sha(bytes),entry.sha256);const file=join(work,entry.path);await mkdir(dirname(file),{recursive:true});await writeFile(file,bytes,{mode:0o600});}
  await mkdir(join(dir,'node_modules'));await copyHostedRuntimeDependencies(join(dir,'node_modules'));
  const hosted=await import(pathToFileURL(join(dir,'ea-5r4-hosted-runtime.mjs')).href);
  const contract=await import(pathToFileURL(join(dir,'ea-5r7-original-contract.mjs')).href);assert.equal(contract.validOriginalContext(context),true);
  const {inspectAttachment}=await import(pathToFileURL(join(dir,'materials/file-policy.mjs')).href);
  const requestOrigin='https://original-fixture.vercel.app',env={CP_EXCEL_GATEWAY_ENABLED:'true',VERCEL_ENV:'production',VERCEL_PROJECT_PRODUCTION_URL:new URL(requestOrigin).host,
   CP_EXCEL_PROJECT_REF:PROJECT_REF,CP_EXCEL_LEARNER_ORIGIN:requestOrigin,CP_EXCEL_ADMIN_EMAIL:'admin@example.invalid',CP_EXCEL_ADMIN_SUB:'123456789012345678901',
   CP_EXCEL_GOOGLE_CLIENT_ID:'123456789012-originalfixture.apps.googleusercontent.com',CP_EXCEL_GOOGLE_CLIENT_SECRET:'synthetic-hosted-secret-only',
   CP_EXCEL_PUBLISHABLE_KEY:'sb_publishable_fixture_only_1234567890',CP_EXCEL_ADMISSION_KEY:'1'.repeat(64),CP_EXCEL_DELIVERY_KEY:'2'.repeat(64),CP_EXCEL_ADMIN_KEY:'3'.repeat(64),
   CP_EXCEL_PACKAGES_ENABLED:'true',CP_EXCEL_CONTENT_ENABLED:'true',CP_EXCEL_PERFORMANCE_ENABLED:'true',CP_EXCEL_WORKBOOKS_ENABLED:'true',CP_EXCEL_WORKBOOK_CAPACITY_APPROVED:'true',
   CP_EXCEL_SUBMISSIONS_ENABLED:'true',CP_EXCEL_SUBMISSION_CAPACITY_APPROVED:'true',CP_EXCEL_IMAGES_ENABLED:'true',CP_EXCEL_IMAGE_CAPACITY_APPROVED:'true',
   CP_EXCEL_ORIGINAL_LEARNING_ENABLED:'true',CP_EXCEL_ORIGINAL_CAPACITY_APPROVED:'true'};
  let calls=0;const transport=async(_url,options)=>{calls++;const request=JSON.parse(JSON.parse(options.body).request);assert.equal(request.op,'http_learner_original_learning');return new Response(JSON.stringify({accepted:true,value:context}),{headers:{'Content-Type':'application/json'}});};
  const options={env,payload:pack.file('excel-hosted.func/private-assets.json'),metadata:pack.metadata,transport,inspectWorkbook:inspectAttachment};
  const active=hosted.createHostedHandler(options);assert.notEqual(active,hosted.unavailable);
  assert.equal((await nodeCall(active,'/account',{requestOrigin,method:'GET'})).status,200);assert.equal(calls,0);
  const protectedRequest={requestOrigin,body:JSON.stringify({op:'context'}),headers:{Cookie:cookies.flow+'='+flow+'; '+cookies.learner+'='+token,'X-CP-Learner-Context':pageContext}};
  assert.equal((await nodeCall(active,'/learner/original-learning/data',protectedRequest)).status,200);assert.equal(calls,1);
  assert.equal((await nodeCall(active,'/learner/offline/v2/supplemental-sync',protectedRequest)).status,404);
  assert.equal(calls,1,'review-only route does not invoke hosted transport');
  const before=calls;
  const offlineKey=generateKeyPairSync('ec',{namedCurve:'prime256v1'}).privateKey.export({format:'jwk'});
  for(const patch of [{CP_EXCEL_ORIGINAL_CAPACITY_APPROVED:'false'},{CP_EXCEL_ORIGINAL_LEARNING_ENABLED:'yes'},{CP_EXCEL_IMAGES_ENABLED:'false'},
   {CP_EXCEL_OFFLINE_ENABLED:'true',CP_EXCEL_OFFLINE_POLICY_APPROVED:'true',CP_EXCEL_OFFLINE_HOURS:'24',CP_EXCEL_OFFLINE_SIGNING_JWK:JSON.stringify(offlineKey)}]){
   const refused=hosted.createHostedHandler({...options,env:{...env,...patch}});assert.equal(refused,hosted.unavailable);
   assert.equal((await nodeCall(refused,'/account',{requestOrigin,method:'GET'})).status,503);
  }
  assert.equal(hosted.createHostedHandler({...options,metadata:{...pack.metadata,originalLearning:false}}),hosted.unavailable);
  assert.equal(calls,before,'configuration failures do not call any provider');
  const disabled=hosted.createHostedHandler({...options,env:{...env,CP_EXCEL_ORIGINAL_LEARNING_ENABLED:'false'}});assert.notEqual(disabled,hosted.unavailable);
  assert.equal((await nodeCall(disabled,'/learner/original-learning/data',protectedRequest)).status,404);
  const entry=(await import(pathToFileURL(join(dir,'index.mjs')).href)).default;
  assert.equal((await nodeCall(entry,'/account',{requestOrigin,method:'GET'})).status,503,'packaged entry does not activate itself');
 }finally{await rm(work,{recursive:true,force:true});}
});
