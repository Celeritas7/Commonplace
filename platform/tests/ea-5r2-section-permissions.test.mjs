import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {createContext,runInContext} from 'node:vm';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {buildOnlineBundle} from '../excel-online/build.mjs';
import {CURRICULUM_FIXTURE} from '../acceptance/ea-5r2-curriculum.mjs';
import {buildFixtureSectionCurriculum,SECTION_NAMES} from '../acceptance/ea-5r2-section-curriculum.mjs';
import {createFixtureStore,createFixtureBoundary,FIXTURE,FIXTURE_ROLES} from '../acceptance/ea-5r2-http-boundary.mjs';
import {createRestrictedAdminAPI} from '../admin/restricted-excel.mjs';
const sourceCommit='cb77f349616567b62292d514dc8164d65577e70a';
let compiled,original;
const projection=()=>compiled??=buildFixtureSectionCurriculum({mode:'disposable-only',sourceCommit});
const full=()=>original??=buildOnlineBundle({configuration:CURRICULUM_FIXTURE,sourceCommit});
const context='a'.repeat(64),bit=n=>1<<(n-1);
const route=(n,file)=>'/excel/section-'+n+'/'+file;
const hash=s=>"'sha256-"+createHash('sha256').update(s,'utf8').digest('base64')+"'";
const run=(code,ctx)=>runInContext(code,ctx,{timeout:4000});
const base=await readFile(new URL('./ea-5r2c1-private-learner-fixture.sql',import.meta.url),'utf8');
const overlay=await readFile(new URL('./ea-5r2-http-fixture.sql',import.meta.url),'utf8');
test('EA-5R2 scoped build: every mask denies foreign lesson and asset bytes; exact links, inline scripts and no raw shared routes',async()=>{
 await assert.rejects(()=>buildFixtureSectionCurriculum({mode:'production',sourceCommit}));
 const scoped=await projection(),inventory=scoped.inventory();
 assert.equal(inventory.filter(x=>x.path.endsWith('.html')).length,14);
 assert.ok(inventory.some(x=>x.path===route(7,'Section_7_Refresh.html')));
 for(const raw of ['/excel/excel-curriculum.js','/excel/excel-tutorial-workbooks.js','/excel/excel-scenarios.js','/excel/Section_1_Study.html','/platform/admin/index.html','/platform/auth/config.mjs','/excel/sw.js','/Office_work/Excel_study/index.html']){
  assert.equal(scoped.has(raw),false,raw);assert.equal(scoped.get(raw,127,context),null,raw);
 }
 for(const mask of [0,-1,128,1.5,'1',null])assert.equal(scoped.get('/excel/index.html',mask,context),null);
 for(let mask=1;mask<=127;mask++){
  const index=scoped.get('/excel/index.html',mask,context);assert.ok(index);
  for(let n=1;n<=7;n++){
   const allowed=Boolean(mask&bit(n));
   assert.equal(index.body.includes(SECTION_NAMES[n-1]),allowed);
   assert.equal(index.body.includes(route(n,'Section_'+n+'_Study.html')),allowed);
  }
  for(const entry of inventory){
   const asset=scoped.get(entry.path,mask,context);
   assert.equal(Boolean(asset),entry.section===0||Boolean(mask&bit(entry.section)),entry.path+' mask '+mask);
   if(asset&&entry.path.endsWith('.html')){
    assert.ok(asset.body.includes('content="'+context+'"'));
    assert.deepEqual([...asset.body.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter(x=>!/\bsrc\s*=/.test(x[1])).map(x=>hash(x[2])),asset.hashes);
    for(const m of asset.body.matchAll(/<(?:script|link)\b[^>]*\b(?:src|href)="([^"]+)"/g)){
     const resolved=new URL(m[1],'https://fixture.invalid'+entry.path).pathname;
     assert.ok(scoped.get(resolved,mask,context),entry.path+' missing '+resolved);
    }
    for(const m of asset.body.matchAll(/href="(\/excel\/section-[1-7]\/[^"#]+)(?:#[^"]*)?"/g))
     assert.ok(scoped.get(m[1],mask,context),entry.path+' exposes foreign navigation');
   }
  }
 }
 assert.equal(scoped.get('/excel/index.html',127,'invalid'),null);
});
const foundations=[
 [],['formula'],['reference'],['table'],['decision','conditional','lookup'],
 ['summary','pivot','chart'],['import','transform','combine','query']
];
const groupGlobals=[[],['Formula'],['Reference'],['Table'],['Decision','Conditional','Lookup'],['Summary','Pivot','Chart'],['Import','Transform','Combine','Query']];
const runtimeGroups=[[],['personal-formulas'],['personal-references'],['personal-tables'],['personal-decisions','personal-conditional-formatting','personal-lookups'],['personal-conditional-summaries','personal-pivots','personal-charts'],['personal-data-import','personal-data-transforms','personal-data-combine']];
const generators=[['createWorkbook'],['createFormulaWorkbook'],['createReferenceWorkbook'],['createTableWorkbook'],['createF4Workbook'],['createSummaryWorkbook','createPivotWorkbook'],[]];
function realm(read,n){
 const ctx=createContext({TextEncoder,TextDecoder},{codeGeneration:{strings:false,wasm:false}});
 run('globalThis.window=globalThis;',ctx);
 for(const file of ['formula-syntax.js','excel-curriculum.js','excel-scenarios.js',...foundations[n-1].map(s=>'excel-'+s+'-foundations.js'),'excel-tutorial-workbooks.js',...(n===6?['excel-chart-workbooks.js']:n===7?['excel-query-export.js']:[])])run(read(file),ctx);
 return ctx;
}
test('EA-5R2 scoped build: physical curriculum and workbook projection, five scenarios and exact released workbook equivalence',async()=>{
 const scoped=await projection(),bundle=await full(),originalBytes=new Map(bundle.entries.filter(e=>e.scope==='excel').map(e=>[e.route.slice(7),Buffer.from(e.bytes,'base64').toString('utf8')]));
 for(let n=1;n<=7;n++){
  const mask=bit(n),ctx=realm(file=>scoped.get(route(n,file),mask,context).body.toString('utf8'),n),baseline=realm(file=>originalBytes.get(file),n);
  const allowed=runtimeGroups[n-1];
  const lessons=JSON.parse(run('JSON.stringify(CommonplaceExcelCurriculum.listLessons())',ctx));
  assert.ok(lessons.every(l=>allowed.includes(l.runtime.id)));
  for(let other=1;other<=7;other++)if(other!==n)for(const id of runtimeGroups[other-1]){
   assert.throws(()=>run('CommonplaceExcelCurriculum.resolveRuntime({id:'+JSON.stringify(id)+',version:1})',ctx),undefined,'foreign runtime '+id);
  }
  const actualFns=run('Object.keys(CommonplaceExcelTutorials).filter(k=>k.startsWith("create")).sort().join(",")',ctx);
  assert.equal(actualFns,[...generators[n-1]].sort().join(','),'workbook generators '+n);
  const scenarios=JSON.parse(run('JSON.stringify(CommonplaceExcelScenarios.list().map(x=>x.id))',ctx));assert.equal(scenarios.length,5);
  for(const name of groupGlobals[n-1]){
   const api='CommonplaceExcel'+name+'Foundations';
   if(name==='Query'){
    for(const id of scenarios)for(const mode of ['guided','independent']){
     const expr=api+'.exercise('+JSON.stringify(id)+',1,'+JSON.stringify(mode)+')';
     assert.equal(run('JSON.stringify('+expr+')',ctx),run('JSON.stringify('+expr+')',baseline),name);
    }
    continue;
   }
   const list=JSON.parse(run('JSON.stringify('+api+'.list())',baseline));
   assert.equal(run('JSON.stringify('+api+'.list())',ctx),JSON.stringify(list),name);
   for(const lesson of list)for(const id of scenarios)for(const mode of ['guided','independent']){
    const args=['Decision','Conditional'].includes(name)?[id,1,mode]:[lesson.id,id,1,mode];
    const expr=api+'.exercise('+args.map(x=>JSON.stringify(x)).join(',')+')';
    assert.equal(run('JSON.stringify('+expr+')',ctx),run('JSON.stringify('+expr+')',baseline),name+' '+lesson.id);
   }
  }
  for(const generator of generators[n-1])for(const id of scenarios)for(const kind of ['practice','solution']){
   const expr='CommonplaceExcelTutorials.'+generator+'('+JSON.stringify(id)+',1,'+JSON.stringify(kind)+')';
   const a=run(expr,ctx),b=run(expr,baseline);
   assert.equal(a.filename,b.filename);assert.equal(a.mime,b.mime);assert.deepEqual(Buffer.from(a.bytes),Buffer.from(b.bytes),generator+' '+id+' '+kind);
  }
  if(n===6)for(const id of scenarios)for(const kind of ['practice','solution'])for(const version of [1,2]){
   const expr='CommonplaceExcelChartWorkbooks.createWorkbook('+JSON.stringify(id)+',1,'+JSON.stringify(kind)+','+version+')';
   const a=run(expr,ctx),b=run(expr,baseline);assert.deepEqual(Buffer.from(a.bytes),Buffer.from(b.bytes));
  }
  if(n===7){
   // The query writer shares only generic ZIP/XML packaging, not any other
   // section's workbook generators or instructional payloads.
   const expr='CommonplaceExcelWorkbookPackaging.zip(CommonplaceExcelWorkbookPackaging.parts({scenario:{unit:"items"},sheets:[{name:"Data",rows:[[{value:"code",style:1}],[{value:3,style:0}]],widths:[20],heights:[]}]}))';
   assert.deepEqual(Buffer.from(run(expr,ctx)),Buffer.from(run(expr,baseline)));
  }
 }
});
const {origin,issuer,clientId,cookies,administrator}=FIXTURE;
const learner={email:'scoped-learner@example.invalid',sub:'scoped-learner-original'};
const random=()=>randomBytes(32).toString('hex');
function req(path,{method='GET',cookie,body,headers={},from=origin}={}){
 const h=new Headers(headers);
 if(cookie)h.set('Cookie',cookie);
 if(method==='POST')h.set('Origin',from);
 if(body!==undefined){h.set('Content-Type','application/json');body=JSON.stringify(body);}
 return new Request(new URL(path,origin),{method,headers:h,body});
}
const cookie=(r,name)=>r.headers.getSetCookie().find(x=>x.startsWith(name+'=')&&!x.includes('Max-Age=0'))?.split(';')[0];
async function login(handle,purpose,anchor,code=purpose){
 if(!anchor){anchor=cookie(await handle(req('/auth/context',{method:'POST'})),cookies.flow);assert.ok(anchor);}
 const r=await handle(req('/auth/'+purpose+'/start',{method:'POST',cookie:anchor}));assert.equal(r.status,303);
 const finish=await handle(req('/auth/callback?state='+new URL(r.headers.get('location')).searchParams.get('state')+'&code='+code,{cookie:anchor}));
 const c=cookie(finish,cookies[purpose]);return {finish,anchor,session:c?anchor+'; '+c:undefined};
}
test('EA-5R2 scoped access: withdrawal, renewal, immutable subject, revision-fenced selection, per-request asset denial and incumbent preservation',async()=>{
 const db=new PGlite();
 try{
  await db.exec(base);await db.exec(overlay);
  const tx=(role,op)=>db.transaction(async c=>{assert.ok([...Object.values(FIXTURE_ROLES),'anon','authenticated'].includes(role));await c.exec('set local role '+role);return op(c);});
  const store=createFixtureStore({mode:'disposable-only',transaction:tx}),sectionCurriculum=await projection();
  const exchangeAndVerify=async({code,nonce})=>{const now=Math.floor(Date.now()/1000);
   return {iss:issuer,aud:clientId,nonce,iat:now,exp:now+3600,email_verified:true,...(code==='admin'?administrator:code==='other'?{...learner,sub:'replacement'}:learner)};};
  const fresh=()=>createFixtureBoundary({mode:'disposable-only',store,exchangeAndVerify,adminStudio:true,sectionCurriculum});
  const handle=fresh(),a=await login(handle,'admin');assert.equal(a.finish.status,303);
  const html=await (await handle(req('/admin/studio',{cookie:a.session}))).text();
  assert.match(html,/cp-ea-section-permissions" content="seven"/);
  const adminContext=html.match(/name="cp-ea-admin-context" content="([0-9a-f]{64})"/)?.[1];assert.ok(adminContext);
  const transport=(path,options)=>fresh()(req(path,{method:options.method,cookie:a.session,headers:options.headers,body:options.body===undefined?undefined:JSON.parse(options.body)}));
  const api=createRestrictedAdminAPI({context:adminContext,transport});
  const id=await api.prepare(learner.email);await api.window(10);
  const first=await login(handle,'learner');assert.equal(first.finish.status,403);
  let [row]=(await api.snapshot()).members;assert.equal(row.id,id);assert.equal(row.approval_state,'verified');
  const oldSignIn=row.last_sign_in_at;
  await api.review(row,'withdraw');
  [row]=(await api.snapshot()).members;assert.equal(row.approval_state,'withdrawn');assert.equal(row.identity_bound,true);
  assert.equal(row.last_sign_in_at,oldSignIn);
  const directComplete=()=>handle(req('/admin/complete',{method:'POST',cookie:a.session,headers:{'X-CP-Admin-Context':adminContext},body:{id,revision:row.revision}}));
  assert.ok((await directComplete()).status>=400);
  assert.equal((await login(handle,'learner',first.anchor)).finish.status,403);
  await api.review(row,'renew');
  [row]=(await api.snapshot()).members;assert.equal(row.approval_state,'pending');assert.equal(row.last_sign_in_at,oldSignIn);
  assert.ok((await directComplete()).status>=400);
  await login(handle,'learner',first.anchor,'other');
  [row]=(await api.snapshot()).members;assert.equal(row.approval_state,'pending');assert.equal(row.last_sign_in_at,oldSignIn);
  await login(handle,'learner',first.anchor);
  [row]=(await api.snapshot()).members;assert.equal(row.approval_state,'verified');
  await api.complete(row);[row]=(await api.snapshot()).members;assert.equal(row.status,'suspended');assert.equal(row.section_mask,0);
  const old=row;
  await api.saveSections(row,'active',bit(2)|bit(7));[row]=(await api.snapshot()).members;
  assert.equal(row.section_mask,66);
  await assert.rejects(()=>api.saveSections(old,'active',127));
  assert.equal((await handle(req('/admin/access',{method:'POST',cookie:a.session,headers:{'X-CP-Admin-Context':adminContext},body:{id,revision:row.revision,status:'active',section:'office.excel'}}))).status,404);
  const l=await login(handle,'learner',first.anchor);assert.equal(l.finish.status,303);assert.ok(l.session);
  assert.deepEqual(await (await handle(req('/learner/status',{cookie:l.session}))).json(),{state:'ready',section:'office.excel',sectionMask:66});
  const index=await (await handle(req('/excel/index.html',{cookie:l.session}))).text();
  assert.match(index,/section-2\/Section_2_Study/);assert.match(index,/section-7\/Section_7_Refresh/);assert.doesNotMatch(index,/section-1\//);
  for(const e of sectionCurriculum.inventory()){
   const res=await fresh()(req(e.path,{cookie:l.session}));
   assert.equal(res.status,e.section===0||[2,7].includes(e.section)?200:403,e.path);
   assert.match(res.headers.get('cache-control'),/no-store/);
  }
  for(const path of ['/excel/excel-curriculum.js','/excel/excel-tutorial-workbooks.js','/Office_work/Excel_study/index.html','/rest/v1/legacy_records'])
   assert.equal((await handle(req(path,{cookie:l.session}))).status,404,path);
  const unscoped=createFixtureBoundary({mode:'disposable-only',store,exchangeAndVerify});
  assert.equal((await unscoped(req('/excel/index.html',{cookie:l.session}))).status,401);
  for(const role of ['ea_c1_admission','ea_c1_delivery','anon','authenticated']){
   await assert.rejects(()=>tx(role,c=>c.query('select * from ea_c1.section_grants')),e=>e.code==='42501');
   await assert.rejects(()=>tx(role,c=>c.query('select ea_c1.save_sections($1::uuid,1,$2::text,127)',[id,'active'])),e=>e.code==='42501');
  }
  await assert.rejects(()=>tx('ea_c1_admin',c=>c.query('select ea_c1.save_access($1::uuid,1,$2::text,$3::text)',[id,'active','office.excel'])),e=>e.code==='42501');
  await assert.rejects(()=>tx('ea_c1_admin',c=>c.query('select ea_c1.complete_signup($1::uuid,1)',[id])),e=>e.code==='42501');
  await api.saveSections(row,'active',bit(1));
  assert.equal((await fresh()(req(route(2,'excel-curriculum.js'),{cookie:l.session}))).status,401);
  const next=await login(handle,'learner',first.anchor);assert.equal(next.finish.status,303);
  assert.equal((await handle(req(route(1,'Section_1_Study.html'),{cookie:next.session}))).status,200);
  assert.equal((await handle(req(route(2,'excel-curriculum.js'),{cookie:next.session}))).status,403);
  [row]=(await api.snapshot()).members;await api.saveSections(row,'suspended',0);
  assert.equal((await handle(req('/excel/index.html',{cookie:next.session}))).status,401);
  assert.equal((await db.query('select count(*)::int n from auth.users')).rows[0].n,1);
  assert.equal((await db.query('select note from public.legacy_records')).rows[0].note,'SYNTHETIC_INCUMBENT_RECORD');
  assert.equal((await db.query('select count(*)::int n from storage.objects')).rows[0].n,1);
 }finally{await db.close();}
});
