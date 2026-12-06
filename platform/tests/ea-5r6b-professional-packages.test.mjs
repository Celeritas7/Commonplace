import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {createContext,runInContext} from 'node:vm';
import {PGlite} from '@electric-sql/pglite';
import {prepareHttpsSchemaCandidate} from '../acceptance/ea-5r2-private-schema.mjs';
import {preparePackageUpgrade} from '../acceptance/ea-5r6b-package-upgrade.mjs';
import {createPreparedHttpsStore} from '../acceptance/ea-5r2-capability-store.mjs';
import {createReviewHttpsTransport} from '../acceptance/ea-5r2-https-transport.mjs';
import {PROJECT_REF} from '../acceptance/ea-5r2-runtime-transport.mjs';
import {buildFixtureSectionCurriculum} from '../acceptance/ea-5r2-section-curriculum.mjs';
import {pages} from '../acceptance/ea-5r2-section-runtime.mjs';
import {DEFAULT_PACKAGE,TEMPLATES,validPackageAccess,projectAssignedAsset} from '../acceptance/ea-5r6b-packages.mjs';
import {validatePackageSnapshot} from '../admin/restricted-excel.mjs';

const sourceCommit='be98b7f8c4d72b7ef36265eca4df50fa3c949e8b',context='a'.repeat(64);
const random=()=>randomBytes(32).toString('hex');
const fixturePackage={id:DEFAULT_PACKAGE,version:1,title:'Package <script>alert(1)</script>',description:'Fictional examples',templates:Array(7).fill('mechanical-engineering')};
test('all fourteen released lesson pages and seven scenario catalogs project the assigned package safely',async()=>{
 const scoped=await buildFixtureSectionCurriculum({mode:'disposable-only',sourceCommit});
 assert.equal(pages.flat().length,14);
 for(const template of TEMPLATES){
  const p={...fixturePackage,templates:Array(7).fill(template)};
  for(let n=1;n<=7;n++){
   const access={mask:1<<(n-1),package:p},route=file=>'/excel/section-'+n+'/'+file;
   const scenarioPath=route('excel-scenarios.js'),old=scoped.get(scenarioPath,access.mask,context);
   const asset=projectAssignedAsset(scenarioPath,old,access);
   const realm=createContext(Object.create(null),{codeGeneration:{strings:false,wasm:false}});
   runInContext('globalThis.window=globalThis;',realm);
   runInContext(asset.body.toString('utf8'),realm);
   assert.deepEqual(JSON.parse(runInContext('JSON.stringify(CommonplaceExcelScenarios.list().map(s=>s.id))',realm)),[template]);
   assert.equal(runInContext('CommonplaceExcelScenarios.select('+JSON.stringify(template)+').id',realm),template);
   for(const file of pages[n-1]){
    const path=route(file),before=scoped.get(path,access.mask,context),after=projectAssignedAsset(path,before,access);
    assert.match(after.body,/Learning package: Package &lt;script&gt;/);
    assert.doesNotMatch(after.body,/<script>alert\(1\)<\/script>/);
    const selectors=[...after.body.matchAll(/<select\b[^>]*\bid="[^"]*scenario(?:-picker)?"[^>]*>/gi)];
    assert.ok(selectors.length>0,path);
    assert.ok(selectors.every(m=>/\bhidden\b/.test(m[0])),path);
    const hashes=[...after.body.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter(m=>!/\bsrc\s*=/.test(m[1])).map(m=>"'sha256-"+createHash('sha256').update(m[2],'utf8').digest('base64')+"'");
    assert.deepEqual(after.hashes,hashes,path);
   }
   assert.throws(()=>projectAssignedAsset('/excel/section-'+(n===7?1:n+1)+'/excel-scenarios.js',asset,access));
  }
 }
 assert.equal(validPackageAccess({mask:127,package:{...fixturePackage,templates:Array(7).fill('unknown')}}),false);
 assert.throws(()=>validatePackageSnapshot({versions:[fixturePackage],assignments:[{id:DEFAULT_PACKAGE,packageId:DEFAULT_PACKAGE,version:99}]}));
});

test('guarded upgrade on disposable HTTPS database: versions, assignments, access isolation and rollback',async()=>{
 const seed=new PGlite();let data;
 try{data=await seed.dumpDataDir('none');}finally{await seed.close();}
 const db=new PGlite({loadDataDir:data,database:'postgres'});
 try{
  await db.exec('set session authorization postgres;');
  await db.exec("create role anon nologin;create role authenticated nologin;create role authenticator nologin;create role service_role nologin;grant usage on schema public to anon;create table public.incumbent_witness(id int primary key);insert into public.incumbent_witness values(1);");
  const original=await prepareHttpsSchemaCandidate({mode:'review-only'});await db.exec(original.sql);
  const packet=await preparePackageUpgrade({mode:'review-only'});
  assert.equal(packet.hostedInstallationAuthorized,false);
  await assert.rejects(()=>preparePackageUpgrade({mode:'production'}));
  await db.exec(packet.forward);
  const keys=Object.fromEntries(['admission','delivery','admin'].map(k=>[k,random()]));
  await db.transaction(async tx=>{
   await tx.exec('set local role cp_excel_owner');
   for(const [cap,key] of Object.entries(keys))await tx.query("insert into cp_excel_rpc_private.capability_keys values($1,decode($2,'hex'))",[cap,key]);
  });
  const invoke=createReviewHttpsTransport({mode:'review-only',projectRef:PROJECT_REF,publishableKey:'sb_publishable_fixture_only_1234567890',keys,transport:async(_url,opts)=>{
   const b=JSON.parse(opts.body);
   const value=await db.transaction(async tx=>{
    await tx.exec('set local role anon');
    return (await tx.query('select public.cp_excel_https_v1($1::text,$2::bigint,$3::text,$4::text,$5::text) value',[b.capability,b.issued_at,b.nonce,b.request,b.proof])).rows[0].value;
   });
   return new Response(JSON.stringify(value),{status:200,headers:{'content-type':'application/json'}});
  }});
  const store=createPreparedHttpsStore({mode:'review-only',invoke});
  async function flow(p,b=random()){
   const s=random(),n=random(),v=random(),t=random();
   assert.equal(await store.begin(s,b,n,v,p),true);assert.equal((await store.consume(s,b)).purpose,p);
   return {s,b,t};
  }
  const a=await flow('admin');assert.equal(await store.adminLogin(a.s,a.b,a.t),true);
  const admin=async(op,args={})=>{const r=await store.adminAction(a.b,a.t,op,args);assert.equal(r.allowed,true);return r.value;};
  const cat=validatePackageSnapshot(await admin('packageSnapshot'));assert.equal(cat.versions.length,5);
  const input={id:'',expected:0,title:'Engineering inventory',description:'Reviewed professional examples',templates:Array(7).fill('mechanical-engineering')};
  const v1=await admin('packagePublish',input);assert.equal(v1.version,1);
  const v2=await admin('packagePublish',{...input,id:v1.id,expected:1,title:'Engineering inventory revised',templates:Array(7).fill('monthly-expenses')});assert.equal(v2.version,2);
  await assert.rejects(()=>admin('packagePublish',{...input,id:v1.id,expected:1}));
  const email='learner@example.invalid',subject='synthetic-learner',member=await admin('prepare',{email});
  await admin('window',{minutes:10});
  const first=await flow('learner');assert.equal(await store.learnerLogin(first.s,first.b,email,subject,first.t),'unassigned');
  const get=async()=>(await admin('studioSnapshot')).members.find(r=>r.id===member);
  let row=await get();await admin('complete',{id:member,revision:row.revision});
  row=await get();await admin('sections',{id:member,revision:row.revision,status:'active',mask:5});
  let learner=await flow('learner',first.b);assert.equal(await store.learnerLogin(learner.s,learner.b,email,subject,learner.t),'ready');
  assert.equal((await store.learnerPackage(learner.b,learner.t)).package.id,DEFAULT_PACKAGE);
  row=await get();
  await admin('packageAssign',{id:member,revision:row.revision,packageId:v1.id,version:1});
  assert.equal(await store.learnerPackage(learner.b,learner.t),null);
  assert.equal((await get()).section_mask,5);
  learner=await flow('learner',first.b);assert.equal(await store.learnerLogin(learner.s,learner.b,email,subject,learner.t),'ready');
  assert.deepEqual(await store.learnerPackage(learner.b,learner.t),{mask:5,package:v1});
  const denied=await store.adminAction(learner.b,learner.t,'packageSnapshot',{});assert.equal(denied.allowed,false);
  row=await get();await admin('packageAssign',{id:member,revision:row.revision,packageId:v2.id,version:2});
  assert.equal(await store.learnerPackage(learner.b,learner.t),null);
  learner=await flow('learner',first.b);assert.equal(await store.learnerLogin(learner.s,learner.b,email,subject,learner.t),'ready');
  assert.deepEqual(await store.learnerPackage(learner.b,learner.t),{mask:5,package:v2});
  for(const role of ['anon','authenticated','cp_excel_delivery','cp_excel_admin']){
   await assert.rejects(()=>db.transaction(async tx=>{await tx.exec('set local role '+role);await tx.query('select * from cp_excel_private.package_versions');}),e=>e.code==='42501');
  }
  const saved=await admin('packageSnapshot');
  await db.exec(packet.rollback);
  assert.equal(await store.learnerSections(learner.b,learner.t),5);
  await assert.rejects(()=>store.learnerPackage(learner.b,learner.t));
  const retained=(await db.query('select cp_excel_private.package_snapshot() value')).rows[0].value;
  assert.deepEqual(retained,saved);
  assert.equal((await db.query('select count(*)::int n from public.incumbent_witness')).rows[0].n,1);
 }finally{await db.close();}
});
