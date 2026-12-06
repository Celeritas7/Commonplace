import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,createHash} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {prepareHttpsSchemaCandidate} from '../acceptance/ea-5r2-private-schema.mjs';
import {preparePackageUpgrade} from '../acceptance/ea-5r6b-package-upgrade.mjs';
import {prepareContentUpgrade} from '../acceptance/ea-5r6d-content-upgrade.mjs';
import {createPreparedHttpsStore} from '../acceptance/ea-5r2-capability-store.mjs';
import {createReviewHttpsTransport} from '../acceptance/ea-5r2-https-transport.mjs';
import {PROJECT_REF} from '../acceptance/ea-5r2-runtime-transport.mjs';
import {buildFixtureSectionCurriculum} from '../acceptance/ea-5r2-section-curriculum.mjs';
import {pages} from '../acceptance/ea-5r2-section-runtime.mjs';
import {DEFAULT_PACKAGE,projectAssignedAsset} from '../acceptance/ea-5r6b-packages.mjs';
import {validBlocks,saveContentArgs,transitionContentArgs,validContentRecord,projectContentAsset} from '../acceptance/ea-5r6d-content.mjs';

const random=()=>randomBytes(32).toString('hex');
const p={id:DEFAULT_PACKAGE,version:1,title:'General office',description:'Reviewed',templates:Array(7).fill('general-office')};
const quiz={kind:'question',prompt:'Which formula totals the column?',choices:['SUM','COUNT'],answer:0,explanation:'PRIVATE-KEY: SUM adds numbers.'};
const base={op:'new',id:'',version:0,expected:0,section:1,lesson:'Section_1_Study.html',packageId:p.id,packageVersion:1,kind:'quiz',title:'Inventory questions',blocks:[quiz]};
const record={id:'10000000-0000-4000-8000-000000000001',version:1,revision:2,status:'published',section:1,lesson:base.lesson,packageId:p.id,packageVersion:1,kind:'quiz',title:'<script>not code</script>',blocks:[{kind:'question',prompt:'<img src=x onerror=alert(1)>',choices:['=SUM(A1:A2)','COUNT']}]};

test('bounded data-only contract rejects extra fields, wrong scope, bad cells, incorrect answer indices and oversized input',()=>{
 assert.deepEqual(saveContentArgs(base),[base]);
 for(const invalid of [{...base,section:2},{...base,packageVersion:0},{...base,lesson:'../private.html'},
  {...base,extra:true},{...base,blocks:[{...quiz,answer:2}]},{...base,blocks:[{...quiz,choices:['A','A']}]},
  {...base,blocks:[{...quiz,explanation:''}]},{...base,blocks:[{kind:'paragraph',text:'No questions'}]},
  {...base,kind:'example'},{...base,blocks:[{kind:'image',url:'https://example.invalid/image'}]},
  {...base,kind:'explanation',blocks:Array(4).fill({kind:'paragraph',text:'x'.repeat(1000)})}])assert.equal(saveContentArgs(invalid),null);
 assert.equal(validBlocks('dataset',[{kind:'table',headers:['Item','Amount'],rows:[['001',1200],['=not executed',-2.5]]}]),true);
 assert.equal(validBlocks('dataset',[{kind:'table',headers:['Item','Amount'],rows:[['001']]}]),false);
 assert.equal(validBlocks('dataset',[{kind:'table',headers:['Item','Item'],rows:[['001',3]]}]),false);
 assert.equal(validBlocks('example',[{kind:'formula',text:'=SUM(B2:B8)'}]),true);
 assert.equal(validBlocks('example',[{kind:'formula',text:'SUM(B2:B8)'}]),false);
 assert.equal(transitionContentArgs({op:'publish',id:record.id,version:1,expected:1,expectedCurrent:0}).length,1);
 assert.equal(transitionContentArgs({op:'publish',id:record.id,version:1,expected:1,expectedCurrent:-1}),null);
 assert.equal(validContentRecord(record,{learner:true}),true);
 assert.equal(validContentRecord({...record,blocks:[quiz]},{learner:true}),false,'private answer fields must be rejected by the learner renderer');
});

test('all fourteen original pages retain their script hashes and safely display authorized supplemental content',async()=>{
 const scoped=await buildFixtureSectionCurriculum({mode:'disposable-only',sourceCommit:'f56278806c5e5c36a82d3118def78899bdadbcb9'});
 for(let n=1;n<=7;n++)for(const file of pages[n-1]){
  const path='/excel/section-'+n+'/'+file,access={mask:1<<(n-1),package:p};
  const original=projectAssignedAsset(path,scoped.get(path,access.mask,'a'.repeat(64)),access);
  const v={...record,section:n,lesson:file};
  const result=projectContentAsset(path,original,[v],access);
  assert.match(result.body,/Additional learning content/);
  assert.match(result.body,/&lt;script&gt;not code&lt;\/script&gt;/);
  assert.match(result.body,/&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.doesNotMatch(result.body,/<script>not code<\/script>|<img src=x onerror=alert\(1\)>/);
  const hashes=[...result.body.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter(m=>!/\bsrc\s*=/.test(m[1])).map(m=>"'sha256-"+createHash('sha256').update(m[2],'utf8').digest('base64')+"'");
  assert.deepEqual(hashes,original.hashes,path);
  assert.deepEqual(result.hashes,original.hashes);
  assert.equal(projectContentAsset(path,original,[],access),original);
  assert.throws(()=>projectContentAsset(path,original,[{...v,packageVersion:99}],access));
  assert.throws(()=>projectContentAsset(path,original,[{...v,blocks:[quiz]}],access));
  assert.throws(()=>projectContentAsset(path,original,[{...v,status:'draft'}],access));
 }
});

test('durable private database: signed content authoring, exact audience, immutable history, quiz projection and rollback',async()=>{
 const seed=new PGlite();let data;
 try{data=await seed.dumpDataDir('none');}finally{await seed.close();}
 const db=new PGlite({loadDataDir:data,database:'postgres'});
 try{
  await db.exec('set session authorization postgres;');
  await db.exec("create role anon nologin;create role authenticated nologin;create role authenticator nologin;create role service_role nologin;grant usage on schema public to anon;create table public.incumbent_witness(id int primary key);insert into public.incumbent_witness values(1);");
  await db.exec((await prepareHttpsSchemaCandidate({mode:'review-only'})).sql);
  await db.exec((await preparePackageUpgrade({mode:'review-only'})).forward);
  const packet=await prepareContentUpgrade({mode:'review-only'});
  assert.equal(packet.hostedInstallationAuthorized,false);
  await assert.rejects(()=>prepareContentUpgrade({mode:'production'}));
  await db.exec(packet.forward);
  const keys=Object.fromEntries(['admission','delivery','admin'].map(k=>[k,random()]));
  await db.transaction(async tx=>{await tx.exec('set local role cp_excel_owner');for(const [cap,key] of Object.entries(keys))await tx.query("insert into cp_excel_rpc_private.capability_keys values($1,decode($2,'hex'))",[cap,key]);});
  const invoke=createReviewHttpsTransport({mode:'review-only',projectRef:PROJECT_REF,publishableKey:'sb_publishable_fixture_only_1234567890',keys,transport:async(_url,opts)=>{
   const b=JSON.parse(opts.body);
   const value=await db.transaction(async tx=>{
    await tx.exec('set local role anon');
    return (await tx.query('select public.cp_excel_https_v1($1::text,$2::bigint,$3::text,$4::text,$5::text) value',[b.capability,b.issued_at,b.nonce,b.request,b.proof])).rows[0].value;
   });
   return new Response(JSON.stringify(value),{status:200,headers:{'content-type':'application/json'}});
  }});
  const store=createPreparedHttpsStore({mode:'review-only',invoke});
  async function flow(purpose,b=random()){
   const s=random(),n=random(),v=random(),t=random();
   assert.equal(await store.begin(s,b,n,v,purpose),true);assert.equal((await store.consume(s,b)).purpose,purpose);return {s,b,t};
  }
  const a=await flow('admin');assert.equal(await store.adminLogin(a.s,a.b,a.t),true);
  const admin=async(op,args={})=>{const result=await store.adminAction(a.b,a.t,op,args);assert.equal(result.allowed,true);return result.value;};
  const save=d=>admin('contentSave',d),list=()=>admin('contentSnapshot');
  const change=(v,op,current)=>admin('contentTransition',{op,id:v.id,version:v.version,expected:v.revision,expectedCurrent:current});
  const add=(d={})=>save({...base,...d});
  const pack=await admin('packagePublish',{id:'',expected:0,title:'Engineering',description:'Fixture',templates:Array(7).fill('mechanical-engineering')});
  let q=await add();assert.equal(q.status,'draft');assert.equal(validContentRecord(q),true);
  q=await save({...base,op:'edit',id:q.id,version:q.version,expected:q.revision,title:'Reviewed inventory questions'});
  assert.equal(q.revision,2);
  await assert.rejects(()=>save({...base,op:'edit',id:q.id,version:1,expected:1}));
  const shared=await change(await add({kind:'dataset',title:'Shared stock table',lesson:'',packageId:'',packageVersion:0,blocks:[{kind:'table',headers:['Item','Amount'],rows:[['001',1200]]}]}),'publish',0);
  const foreign=await change(await add({packageId:pack.id,packageVersion:1,title:'Engineering-only questions'}),'publish',0);
  const otherSection=await change(await add({section:2,lesson:'Section_2_Study.html',title:'Section two questions'}),'publish',0);
  const email='learner@example.invalid',sub='synthetic-learner',member=await admin('prepare',{email});
  await admin('window',{minutes:10});
  const first=await flow('learner');assert.equal(await store.learnerLogin(first.s,first.b,email,sub,first.t),'unassigned');
  const memberRow=async()=>(await admin('studioSnapshot')).members.find(m=>m.id===member);
  let row=await memberRow();await admin('complete',{id:member,revision:row.revision});
  row=await memberRow();await admin('sections',{id:member,revision:row.revision,status:'active',mask:1});
  let learner=await flow('learner',first.b);assert.equal(await store.learnerLogin(learner.s,learner.b,email,sub,learner.t),'ready');
  const read=(n=1,lesson='Section_1_Study.html')=>store.learnerContent(learner.b,learner.t,n,lesson);
  assert.deepEqual((await read()).map(v=>v.id),[shared.id],'drafts and other packages must not leak');
  assert.equal(await read(2,'Section_2_Study.html'),null);
  assert.equal(await read(1,'../private.html'),null);
  assert.equal((await store.adminAction(learner.b,learner.t,'contentSnapshot',{})).allowed,false);
  q=await change(q,'publish',0);
  let visible=await read();assert.deepEqual(new Set(visible.map(v=>v.id)),new Set([shared.id,q.id]));
  assert.ok(visible.every(v=>validContentRecord(v,{learner:true})));
  assert.doesNotMatch(JSON.stringify(visible),/PRIVATE-KEY|"answer"|"explanation":/);
  assert.deepEqual(visible.find(v=>v.id===q.id).blocks,[{kind:'question',prompt:quiz.prompt,choices:quiz.choices}]);
  assert.equal((await list()).find(v=>v.id===q.id).blocks[0].explanation,quiz.explanation);
  await assert.rejects(()=>save({...base,op:'edit',id:q.id,version:1,expected:q.revision}));
  let next=await save({...base,op:'revise',id:q.id,version:1,expected:q.revision,title:'Revised questions'});
  assert.equal(next.version,2);assert.equal(next.status,'draft');
  assert.equal((await read()).find(v=>v.id===q.id).version,1);
  await assert.rejects(()=>change(next,'publish',0));
  next=await change(next,'publish',1);
  assert.equal((await read()).find(v=>v.id===q.id).version,2);
  const prior=(await list()).find(v=>v.id===q.id&&v.version===1);assert.equal(prior.status,'archived');
  const restored=await change(prior,'restore',2);
  assert.equal((await read()).find(v=>v.id===q.id).version,1);
  await change(restored,'archive',1);assert.deepEqual((await read()).map(v=>v.id),[shared.id]);
  row=await memberRow();await admin('packageAssign',{id:member,revision:row.revision,packageId:pack.id,version:pack.version});
  assert.equal(await read(),null);
  learner=await flow('learner',first.b);assert.equal(await store.learnerLogin(learner.s,learner.b,email,sub,learner.t),'ready');
  assert.deepEqual(new Set((await read()).map(v=>v.id)),new Set([shared.id,foreign.id]));
  assert.equal((await read()).some(v=>v.id===otherSection.id),false);
  for(const role of ['anon','authenticated','cp_excel_delivery','cp_excel_admin'])await assert.rejects(()=>db.transaction(async tx=>{await tx.exec('set local role '+role);await tx.query('select * from cp_excel_private.content_versions');}),e=>e.code==='42501');
  const saved=await list();
  await db.exec(packet.rollback);
  await assert.rejects(()=>list());await assert.rejects(()=>read());
  assert.deepEqual((await db.query('select cp_excel_private.content_snapshot() value')).rows[0].value,saved);
  assert.equal(await store.learnerSections(learner.b,learner.t),1);
  assert.equal((await store.learnerPackage(learner.b,learner.t)).package.id,pack.id);
  assert.equal((await db.query('select count(*)::int n from public.incumbent_witness')).rows[0].n,1);
 }finally{await db.close();}
});
