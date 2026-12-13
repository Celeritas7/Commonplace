import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {prepareHttpsSchemaCandidate} from '../acceptance/ea-5r2-private-schema.mjs';
import {prepareOperationalUpgrade} from '../acceptance/ea-5r7-operational-upgrade.mjs';
import {prepareOriginalUpgrade} from '../acceptance/ea-5r7-original-upgrade.mjs';
import {createPreparedHttpsStore} from '../acceptance/ea-5r2-capability-store.mjs';
import {createReviewHttpsTransport} from '../acceptance/ea-5r2-https-transport.mjs';
import {PROJECT_REF} from '../acceptance/ea-5r2-runtime-transport.mjs';
import {buildFixtureSectionCurriculum} from '../acceptance/ea-5r2-section-curriculum.mjs';
import {buildOriginalCatalog,validOriginalCommand} from '../acceptance/ea-5r7-original-contract.mjs';
import {createStudyCheckpoint} from '../learning-records/personal-checkpoints.mjs';
const random=()=>randomBytes(32).toString('hex'),sha=value=>createHash('sha256').update(value).digest('hex');
const sourceCommit='b6dd40047a207e09a0e048640acdd2fc54807511';
const engineering='00000000-0000-4000-8000-000000000004',general='00000000-0000-4000-8000-000000000001';
const targetOf=row=>Object.fromEntries(['section','pageRevision','page','family','lesson','scenario','mode'].map(key=>[key,row[key]]));
const scopeOf=context=>Object.fromEntries(['learnerId','packageId','packageVersion'].map(key=>[key,context[key]]));

test('original upgrade is pinned, additive, review-only and retains every catalog/record on inverse',async()=>{
 const packet=await prepareOriginalUpgrade({mode:'review-only'});
 assert.equal(packet.hostedInstallationAuthorized,false);
 assert.equal(packet.catalogRows,370);
 assert.equal(packet.forwardSha256,sha(packet.forward));assert.equal(packet.rollbackSha256,sha(packet.rollback));
 assert.match(packet.forward,/Original learning dispatcher source or authority mismatch/);
 assert.match(packet.forward,/Original learning identity source or authority mismatch/);
 assert.match(packet.forward,/octet_length\(request\)<=307200/);
 assert.doesNotMatch(packet.forward,/\b(?:drop|truncate|delete\s+from|update\s+)\s*(?:table\s+)?cp_excel_private\./i);
 assert.doesNotMatch(packet.rollback,/\b(?:drop\s+(?:table|schema)|truncate)\b/i);
 await assert.rejects(()=>prepareOriginalUpgrade({mode:'production'}));
});

test('signed original learning preserves scope, worksheet CAS, quiz evidence, history, auth lifecycle and rollback',async()=>{
 const seed=new PGlite();let data;try{data=await seed.dumpDataDir('none');}finally{await seed.close();}
 const db=new PGlite({loadDataDir:data,database:'postgres'});
 try{
  await db.exec('set session authorization postgres;');
  await db.exec("create role anon nologin;create role authenticated nologin;create role authenticator nologin;create role service_role nologin;grant usage on schema public to anon;create table public.incumbent_witness(id int primary key);insert into public.incumbent_witness values(1);");
  await db.exec((await prepareHttpsSchemaCandidate({mode:'review-only'})).sql);
  const keys=Object.fromEntries(['admission','delivery','admin'].map(k=>[k,random()]));
  await db.transaction(async tx=>{await tx.exec('set local role cp_excel_owner');for(const [cap,key] of Object.entries(keys))await tx.query("insert into cp_excel_rpc_private.capability_keys values($1,decode($2,'hex'))",[cap,key]);});
  let largeRequests=0;
  const invoke=createReviewHttpsTransport({mode:'review-only',projectRef:PROJECT_REF,publishableKey:'sb_publishable_fixture_only_1234567890',keys,transport:async(_url,options)=>{
   const body=JSON.parse(options.body),request=JSON.parse(body.request);
   if(request.op==='http_learner_original_learning'&&Buffer.byteLength(body.request)>8192)largeRequests++;
   const value=await db.transaction(async tx=>{await tx.exec('set local role anon');return (await tx.query('select public.cp_excel_https_v1($1::text,$2::bigint,$3::text,$4::text,$5::text) value',[body.capability,body.issued_at,body.nonce,body.request,body.proof])).rows[0].value;});
   return new Response(JSON.stringify(value),{status:200,headers:{'content-type':'application/json'}});
  }});
  const store=createPreparedHttpsStore({mode:'review-only',invoke});
  const flow=async purpose=>{const s=random(),b=random(),t=random();assert.equal(await store.begin(s,b,random(),random(),purpose),true);assert.equal((await store.consume(s,b)).purpose,purpose);return {s,b,t};};
  const af=await flow('admin');assert.equal(await store.adminLogin(af.s,af.b,af.t),true);
  const admin=async(op,q={})=>{const result=await store.adminAction(af.b,af.t,op,q);assert.equal(result.allowed,true);return result.value;};
  for(const [from,target] of [['baseline','packages'],['packages','preauthorized'],['preauthorized','online'],['online','submissions'],['submissions','images']])
   await db.exec((await prepareOperationalUpgrade({mode:'review-only',from,target})).forward);
  const grant=(email,mask=127,packageId=engineering)=>({op:'save',id:null,revision:0,email,displayName:'',mask,packageId,version:1,expiresAt:null});
  await admin('preauthManage',grant('a@example.invalid'));
  await admin('preauthManage',grant('b@example.invalid',2,general));
  const login=async email=>{const f=await flow('learner');assert.equal(await store.learnerLogin(f.s,f.b,email,'sub-'+email,f.t),'ready');return f;};
  let A=await login('a@example.invalid'),B=await login('b@example.invalid');
  const original=(who,q)=>store.learnerOriginalLearning(who.b,who.t,q);
  const authored=await store.learnerPerformance(A.b,A.t,{op:'record',eventId:randomUUID(),kind:'reading',section:2,
   lesson:'Section_2_Study.html',pageRevision:'a'.repeat(64),contentId:'',contentVersion:0,answers:[]});
  const authoredBefore=(await db.query('select to_jsonb(e) value from cp_excel_private.performance_events e')).rows;
  const baseline=await db.query("select (select jsonb_agg(to_jsonb(m) order by id) from cp_excel_private.members m) members,(select jsonb_agg(to_jsonb(g) order by member_id) from cp_excel_private.section_grants g) grants,(select jsonb_agg(to_jsonb(s) order by digest) from cp_excel_private.sessions s) sessions,(select jsonb_agg(to_jsonb(a) order by member_id) from cp_excel_private.package_assignments a) packages");
  const scoped=await buildFixtureSectionCurriculum({mode:'disposable-only',sourceCommit,originalLearning:true});
  const catalog=buildOriginalCatalog(scoped),packet=await prepareOriginalUpgrade({mode:'review-only',scoped});
  assert.equal(new Set(catalog.map(r=>r.page)).size,14);assert.equal(new Set(catalog.map(r=>r.family)).size,15);
  await db.exec(packet.forward);
  assert.deepEqual(await db.query("select (select jsonb_agg(to_jsonb(m) order by id) from cp_excel_private.members m) members,(select jsonb_agg(to_jsonb(g) order by member_id) from cp_excel_private.section_grants g) grants,(select jsonb_agg(to_jsonb(s) order by digest) from cp_excel_private.sessions s) sessions,(select jsonb_agg(to_jsonb(a) order by member_id) from cp_excel_private.package_assignments a) packages"),baseline);
  let context=await original(A,{op:'context'}),scope=scopeOf(context);
  assert.equal(context.mask,127);assert.deepEqual(context.templates,Array(7).fill('mechanical-engineering'));
  assert.equal(await original({...A,b:B.b},{op:'context'}),null,'a different browser flow cannot use the learner session');
  assert.deepEqual((await db.query('select to_jsonb(e) value from cp_excel_private.performance_events e')).rows,authoredBefore);
  assert.equal((await original(A,{op:'summary'})).count,0);
  const f1=catalog.find(r=>r.family==='f1'&&r.scenario==='mechanical-engineering'&&r.mode==='independent');
  const target=targetOf(f1),draft=createStudyCheckpoint({kind:'draft',lesson:target.lesson,scenario:target.scenario,mode:target.mode,view:'practice',state:{values:['12','5','7'],formula:'=SUM(B2:B4)',quizChoice:null}});
  const save={op:'save',scope,target,operationId:randomUUID(),expectedRevision:0,checkpoint:draft};
  assert.equal(validOriginalCommand(save),true);
  assert.deepEqual(await original(A,{op:'load',scope,target}),{revision:0,record:null});
  assert.deepEqual(await original(A,{op:'resume',scope,section:2,pageRevision:target.pageRevision,page:target.page}),{record:null});
  const first=await original(A,save);assert.equal(first.status,'saved');assert.equal(first.record.revision,1);assert.deepEqual(first.record.checkpoint,draft);
  const duplicate=await original(A,save);assert.equal(duplicate.status,'duplicate');assert.deepEqual(duplicate.record,first.record);
  assert.deepEqual((await original(A,{op:'load',scope,target})).record,first.record);
  assert.deepEqual((await original(A,{op:'resume',scope,section:2,pageRevision:target.pageRevision,page:target.page})).record,first.record);
  assert.deepEqual(await original(A,{op:'receipt',scope,operationId:save.operationId}),first.record);
  const secondSave={...save,operationId:randomUUID(),expectedRevision:1,checkpoint:{...draft,state:{...draft.state,formula:'=COUNT(B2:B4)'}}};
  const second=await original(A,secondSave);assert.equal(second.status,'saved');assert.equal(second.record.revision,2);
  assert.deepEqual(await original(A,{...save,operationId:randomUUID()}),{status:'conflict',revision:2},'stale tab cannot overwrite saved worksheet');
  assert.deepEqual((await original(A,{op:'load',scope,target})).record,second.record);
  assert.deepEqual(await original(A,{op:'receipt',scope,operationId:first.record.operationId}),first.record,'all prior worksheet revisions retained');
  await assert.rejects(()=>original(A,{...save,checkpoint:secondSave.checkpoint}),'same operation ID cannot replace evidence');
  assert.equal(await original(B,save),null,'asserted learner identity never chooses another account');
  assert.equal(await original(A,{...save,scope:{...scope,packageVersion:2}}),null,'frozen package cannot silently move');
  assert.equal(await original(A,{...save,target:{...target,pageRevision:'f'.repeat(64)}}),null,'unreviewed source revision denied');
  const foreign=catalog.find(r=>r.family==='f1'&&r.scenario==='general-office'&&r.mode==='independent');
  const foreignQuiz={op:'quiz',scope,target:targetOf(foreign),operationId:randomUUID(),answers:foreign.answers};
  assert.equal(await original(A,foreignQuiz),null,'a valid catalog scenario is not a package authorization');
  const otherScope=scopeOf(await original(B,{op:'context'}));
  const section3=catalog.find(r=>r.family==='f2'&&r.scenario==='general-office'&&r.mode==='independent');
  assert.equal(await original(B,{op:'quiz',scope:otherScope,target:targetOf(section3),operationId:randomUUID(),answers:section3.answers}),null,'ungranted section denied');
  const quiz={op:'quiz',scope,target,operationId:randomUUID(),answers:f1.answers};
  const correct=await original(A,quiz);assert.equal(correct.status,'saved');assert.equal(correct.record.score,f1.answers.length);assert.equal(correct.record.total,f1.answers.length);
  assert.deepEqual((await original(A,quiz)).record,correct.record,'lost quiz response recovers exact receipt');
  const wrong=await original(A,{...quiz,operationId:randomUUID(),answers:f1.answers.map((x,i)=>(x+1)%f1.choiceCounts[i])});
  assert.equal(wrong.record.score,0);assert.equal(wrong.record.total,f1.answers.length);
  assert.equal(await original(A,{...quiz,score:999}),null,'browser grades rejected by command contract');
  await assert.rejects(()=>invoke('delivery','http_learner_original_learning',[sha(A.b),sha(A.t),{...quiz,score:999}]),'SQL independently rejects supplied grade');
  await assert.rejects(()=>invoke('delivery','http_learner_original_learning',[sha(A.b),sha(A.t),{...quiz,operationId:randomUUID(),answers:[99]}]));
  const query=catalog.find(r=>r.family==='query'&&r.scenario==='mechanical-engineering'&&r.mode==='independent');
  const unanswered=await original(A,{op:'quiz',scope,target:targetOf(query),operationId:randomUUID(),answers:query.answers.map(()=>null)});
  assert.equal(unanswered.record.score,0);assert.equal(unanswered.record.total,3,'original Query unanswered semantics retained');
  const output=catalog.find(r=>r.family==='output'&&r.scenario==='mechanical-engineering'&&r.mode==='independent');
  await assert.rejects(()=>invoke('delivery','http_learner_original_learning',[sha(A.b),sha(A.t),{...quiz,operationId:randomUUID(),target:targetOf(output),answers:[]}]),'output practice cannot masquerade as a quiz');
  const imported=catalog.find(r=>r.family==='import'&&r.scenario==='mechanical-engineering'&&r.mode==='guided');
  const largeCheckpoint=createStudyCheckpoint({kind:'draft',lesson:imported.lesson,scenario:imported.scenario,mode:imported.mode,view:'practice',state:{sourceKind:'sample',source:'Heading\n'+'x'.repeat(12000),settings:{delimiter:',',headers:true},preview:null,quizChoice:null}});
  const largeSave={op:'save',scope,target:targetOf(imported),operationId:randomUUID(),expectedRevision:0,checkpoint:largeCheckpoint};
  assert.equal(validOriginalCommand(largeSave),true);
  assert.equal((await original(A,largeSave)).record.checkpoint.state.source,largeCheckpoint.state.source);assert.ok(largeRequests>0,'exact worksheet route carries a larger envelope');
  // Every original quiz family is graded from the pinned SQL catalog.
  for(const family of [...new Set(catalog.filter(r=>r.quiz).map(r=>r.family))]){
   const row=catalog.find(r=>r.family===family&&r.scenario==='mechanical-engineering'&&r.mode==='guided');
   const r=await original(A,{op:'quiz',scope,target:targetOf(row),operationId:randomUUID(),answers:row.answers});
   assert.equal(r.record.score,row.answers.length,family);assert.deepEqual(r.record.correct,row.answers.map(()=>true),family);
  }
  const adminQuery=query=>admin('adminOriginalLearning',{memberId:scope.learnerId,query});
  let summary=await original(A,{op:'summary'});assert.equal(summary.worksheets,3);assert.equal(summary.attempts,17);
  assert.equal((await adminQuery({op:'summary'})).count,summary.count);
  assert.deepEqual(await adminQuery({op:'receipt',operationId:first.record.operationId}),first.record);
  assert.equal((await store.adminAction(A.b,A.t,'adminOriginalLearning',{memberId:scope.learnerId,query:{op:'summary'}})).allowed,false,'learner cannot call admin read');
  const oldA=A;A=await login('a@example.invalid');
  assert.equal(await original(oldA,{op:'context'}),null,'replacement login closes old single-session access');
  assert.deepEqual(scopeOf(await original(A,{op:'context'})),scope,'stable account scope survives login');
  assert.deepEqual((await original(A,{op:'load',scope,target})).record,second.record,'new device can read saved worksheet');
  for(let i=0;i<35;i++)await original(A,{...quiz,operationId:randomUUID()});
  summary=await original(A,{op:'summary'});
  const page1=await original(A,{op:'history',after:0,through:summary.through});assert.equal(page1.events.length,50);assert.equal(page1.nextAfter,50);
  assert.equal(page1.events.filter(r=>r.kind==='worksheet').some(r=>Object.hasOwn(r,'checkpoint')),false,'history remains bounded metadata');
  await original(A,{...quiz,operationId:randomUUID()});
  const page2=await original(A,{op:'history',after:page1.nextAfter,through:summary.through});
  assert.equal(page2.nextAfter,null);assert.equal(page1.events.length+page2.events.length,summary.count,'fixed high-water excludes later records');
  // Exhaust only synthetic accounted capacity, then restore that accounting.
  // A refused write must neither prune a record nor advance any worksheet.
  const capRow=(await db.query('select retained_bytes from cp_excel_private.original_learning_records where member_id=$1 and operation_id=$2',[scope.learnerId,save.operationId])).rows[0];
  await db.query('update cp_excel_private.original_learning_records set retained_bytes=16777216 where member_id=$1 and operation_id=$2',[scope.learnerId,save.operationId]);
  await assert.rejects(()=>original(A,{...quiz,operationId:randomUUID()}));
  assert.equal((await original(A,{op:'summary'})).count,summary.count+1);
  assert.deepEqual((await original(A,{op:'load',scope,target})).record,second.record);
  await db.query('update cp_excel_private.original_learning_records set retained_bytes=$3 where member_id=$1 and operation_id=$2',[scope.learnerId,save.operationId,capRow.retained_bytes]);
  const row=async id=>(await admin('studioSnapshot')).members.find(m=>m.id===id);
  const member=await row(scope.learnerId);
  await admin('preauthManage',{...grant('a@example.invalid',127,general),id:member.id,revision:member.revision});
  assert.equal(await original(A,{op:'summary'}),null,'package change invalidates session');
  A=await login('a@example.invalid');context=await original(A,{op:'context'});
  assert.equal(context.packageId,general);assert.equal((await original(A,{op:'summary'})).count,0);
  assert.equal(await original(A,save),null,'old package pending request remains refused');
  assert.equal((await adminQuery({op:'summary'})).count,summary.count+1,'administrator retains every old package record');
  const changed=await row(scope.learnerId);
  await admin('preauthManage',{op:'disable',id:changed.id,revision:changed.revision,state:'suspended'});
  assert.equal(await original(A,{op:'context'}),null);assert.equal((await adminQuery({op:'summary'})).count,summary.count+1);
  for(const role of ['anon','authenticated','authenticator','service_role','cp_excel_delivery','cp_excel_admin'])
   for(const table of ['original_catalog','original_learning_records'])
    await assert.rejects(()=>db.transaction(async tx=>{await tx.exec('set local role '+role);await tx.query('select * from cp_excel_private.'+table);}),e=>e.code==='42501');
  const retained=(await db.query('select count(*)::int n,sum(retained_bytes)::int bytes from cp_excel_private.original_learning_records')).rows[0];
  await db.exec(packet.rollback);
  await assert.rejects(()=>adminQuery({op:'summary'}));
  assert.deepEqual((await db.query('select count(*)::int n,sum(retained_bytes)::int bytes from cp_excel_private.original_learning_records')).rows[0],retained);
  assert.equal((await db.query('select count(*)::int n from cp_excel_private.original_catalog')).rows[0].n,370);
  assert.equal((await db.query('select count(*)::int n from public.incumbent_witness')).rows[0].n,1);
  assert.deepEqual((await db.query('select to_jsonb(e) value from cp_excel_private.performance_events e')).rows,authoredBefore,'existing authored ledger remains identical');
  assert.equal((await admin('adminPerformance',{memberId:scope.learnerId,query:{op:'history',after:0,through:1}})).events[0].eventId,authored.eventId);
  await assert.rejects(()=>db.exec(packet.forward),'retained catalog cannot be silently overwritten on reinstallation');
 }finally{await db.close();}
});
