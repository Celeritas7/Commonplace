import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {mkdtemp,mkdir,writeFile,readFile,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {PGlite} from '@electric-sql/pglite';
import pg from 'pg';
import {preparePrivateSchemaCandidate,PREPARED_ROLES,PREPARED_SCHEMA,PREPARED_OWNER} from '../acceptance/ea-5r2-private-schema.mjs';
import {createPreparedStore} from '../acceptance/ea-5r2-http-boundary.mjs';
import {preparePrivateFunctionPayload} from '../acceptance/ea-5r2-private-package.mjs';
import {restorePrivateFunctionPayload} from '../acceptance/ea-5r2-private-assets-runtime.mjs';
import {preparedPoolOptions,createCapabilityTransport,PROJECT_REF} from '../acceptance/ea-5r2-runtime-transport.mjs';

const sha=b=>createHash('sha256').update(b).digest('hex');
const token=()=>randomBytes(32).toString('hex');
const sourceCommit='ecd19055503866459ec1f65a899ccc2e19ee2346';
const context='a'.repeat(64);
const incumbents=['anon','authenticated','authenticator','service_role','incumbent_worker','incumbent_viewer'];
const privateRoles=[PREPARED_OWNER,...Object.values(PREPARED_ROLES)];
const isUnavailable=e=>e.message==='EA_RUNTIME_UNAVAILABLE';

test('EA-5R2 private installation candidate changes no incumbent metadata or rows; targeted schema fence rehearsal is not blanket production clearance',async()=>{
 const db=new PGlite();
 try{
  await db.exec(incumbents.map(r=>'create role '+r+' nologin;').join('\n')+
   "grant incumbent_worker to incumbent_viewer; "+
   "create schema incumbent_api; grant usage on schema public,incumbent_api to public; "+
   "create table public.legacy_records(id integer primary key,note text not null); "+
   "insert into public.legacy_records values(1,'SYNTHETIC_INCUMBENT_RECORD'); "+
   "alter table public.legacy_records enable row level security; "+
   "create policy existing_policy on public.legacy_records to authenticated,incumbent_worker using(true) with check(true); "+
   "grant select,update on public.legacy_records to authenticated,incumbent_worker; "+
   "create function public.legacy_read() returns text language sql security definer set search_path=pg_catalog as $$select note from public.legacy_records where id=1$$; "+
   "create function incumbent_api.legacy_wrapper() returns text language sql security definer set search_path=pg_catalog as $$select public.legacy_read()$$;");
  const readRole=(role,statement)=>db.transaction(async c=>{await c.exec('set local role '+role);return c.query(statement);});
  const meta=async()=>JSON.stringify((await db.query(
   "select jsonb_build_object('schemas',(select jsonb_agg(jsonb_build_array(nspname,nspowner,nspacl) order by nspname) from pg_namespace where nspname in ('public','incumbent_api')),"+
   "'routines',(select jsonb_agg(jsonb_build_array(p.oid,proacl,pg_get_functiondef(p.oid)) order by p.oid) from pg_proc p join pg_namespace n on p.pronamespace=n.oid where n.nspname in ('public','incumbent_api')),"+
   "'rows',(select jsonb_agg(to_jsonb(r) order by id) from public.legacy_records r),'table_acl',(select relacl::text from pg_class where oid='public.legacy_records'::regclass)) value"
  )).rows[0].value);
  const authority=async()=>Promise.all(incumbents.map(async role=>(await db.query(
   "select has_schema_privilege($1,'public','USAGE') as public_usage,has_schema_privilege($1,'incumbent_api','USAGE') as wrapper_usage,"+
   "has_table_privilege($1,'public.legacy_records','SELECT') as can_read,has_table_privilege($1,'public.legacy_records','UPDATE') as can_write,"+
   "has_function_privilege($1,'public.legacy_read()','EXECUTE') as can_call,has_function_privilege($1,'incumbent_api.legacy_wrapper()','EXECUTE') as wrapper_call",
   [role])).rows[0]));
  const before=await meta(),rights=await authority();
  await assert.rejects(()=>preparePrivateSchemaCandidate({mode:'production'}));
  const candidate=await preparePrivateSchemaCandidate({mode:'review-only'});
  assert.equal(candidate.namespace,PREPARED_SCHEMA);assert.equal(candidate.sha256,sha(candidate.sql));
  assert.equal(candidate.hostedInstallationAuthorized,false);assert.equal(candidate.publicPrivilegeClosureVerified,false);
  assert.doesNotMatch(candidate.sql,/SYNTHETIC_INCUMBENT_RECORD|create table public\.legacy|revoke all on schema public/);
  await db.exec(candidate.sql);
  assert.equal(await meta(),before);assert.deepEqual(await authority(),rights);
  assert.deepEqual((await db.query("select rolname,rolcanlogin,rolinherit,rolsuper,rolbypassrls from pg_roles where rolname=any($1::text[]) order by rolname",[privateRoles])).rows,
   [...privateRoles].sort().map(rolname=>({rolname,rolcanlogin:false,rolinherit:false,rolsuper:false,rolbypassrls:false})));
  // Positive reproduction of the actual architectural problem, using only
  // fictional rows: private schema + NOINHERIT does not remove PUBLIC.
  for(const role of privateRoles)assert.equal((await readRole(role,'select public.legacy_read() value')).rows[0].value,'SYNTHETIC_INCUMBENT_RECORD');
  // Disposable narrow fence: preserve the whole reviewed incumbent role set
  // before removing the inherited schema USAGE. Do not copy this to production.
  await db.exec('grant usage on schema public to '+incumbents.join(',')+'; revoke usage on schema public from public;');
  for(const role of privateRoles){
   await assert.rejects(()=>readRole(role,'select public.legacy_read()'),e=>e.code==='42501');
   // Denial of the first direct route does not close an alternate definer.
   assert.equal((await readRole(role,'select incumbent_api.legacy_wrapper() value')).rows[0].value,'SYNTHETIC_INCUMBENT_RECORD');
  }
  await db.exec('grant usage on schema incumbent_api to '+incumbents.join(',')+'; revoke usage on schema incumbent_api from public;');
  assert.deepEqual(await authority(),rights);
  for(const role of incumbents)assert.equal((await readRole(role,'select incumbent_api.legacy_wrapper() value')).rows[0].value,'SYNTHETIC_INCUMBENT_RECORD');
  for(const role of privateRoles)for(const route of ['public.legacy_read()','incumbent_api.legacy_wrapper()'])
   await assert.rejects(()=>readRole(role,'select '+route),e=>e.code==='42501');
  await db.exec('create role future_fixture_role nologin;');
  assert.equal((await db.query("select has_schema_privilege('future_fixture_role','public','USAGE') value")).rows[0].value,false);
  // Existing write path and data are preserved. Rehearse it without changing
  // the final witness row. No production operation is involved.
  await readRole('authenticated',"update public.legacy_records set note='SYNTHETIC_INCUMBENT_RECORD' where id=1");
  for(const role of [...incumbents,...Object.values(PREPARED_ROLES)])
   await assert.rejects(()=>readRole(role,'select * from cp_excel_private.members'),e=>e.code==='42501');
  // Verify the renamed SQL capabilities through the actual prepared store.
  const tx=(role,op)=>db.transaction(async c=>{assert.ok(Object.values(PREPARED_ROLES).includes(role));await c.exec('set local role '+role);return op(c);});
  const store=createPreparedStore({mode:'review-only',transaction:tx});
  const ab=token(),as=token(),at=token(),nonce=token(),verifier=token();
  assert.equal(await store.begin(as,ab,nonce,verifier,'admin'),true);
  assert.equal((await store.consume(as,ab)).purpose,'admin');
  assert.equal(await store.adminLogin(as,ab,at),true);
  const admin=(op,data)=>store.adminAction(ab,at,op,data);
  const {value:id}=await admin('prepare',{email:'fixture@example.invalid'});
  assert.equal((await admin('window',{minutes:10})).value,true);
  const lb=token(),ls=token(),lt=token();
  assert.equal(await store.begin(ls,lb,nonce,verifier,'learner'),true);assert.ok(await store.consume(ls,lb));
  assert.equal(await store.learnerLogin(ls,lb,'fixture@example.invalid','original-subject',lt),'unassigned');
  let row=(await admin('studioSnapshot',{})).value.members.find(x=>x.id===id);
  assert.equal(row.approval_state,'verified');
  assert.equal((await admin('complete',{id,revision:row.revision})).allowed,true);
  row=(await admin('studioSnapshot',{})).value.members.find(x=>x.id===id);
  assert.equal(row.status,'suspended');
  assert.equal((await admin('sections',{id,revision:row.revision,status:'active',mask:4})).allowed,true);
  const ls2=token(),lt2=token();
  assert.equal(await store.begin(ls2,lb,nonce,verifier,'learner'),true);assert.ok(await store.consume(ls2,lb));
  assert.equal(await store.learnerLogin(ls2,lb,'fixture@example.invalid','original-subject',lt2),'ready');
  assert.equal(await store.learnerSections(lb,lt2),4);assert.equal(await store.learnerCheck(lb,lt2),false);
  await store.cancel(lb);assert.equal(await store.learnerSections(lb,lt2),0);
  assert.deepEqual((await db.query('select * from public.legacy_records')).rows,[{id:1,note:'SYNTHETIC_INCUMBENT_RECORD'}]);
 }finally{await db.close();}
});

test('EA-5R2 pooler options require exact reviewed metadata and independent credentials; no pool created',()=>{
 const ca='-----BEGIN CERTIFICATE-----\nfixture-only-not-a-real-certificate\n-----END CERTIFICATE-----\n';
 const review={projectRef:PROJECT_REF,host:'aws-0-fixture-1.pooler.supabase.com',port:6543,database:'postgres',caSha256:sha(ca)};
 const passwords={admission:'a'.repeat(64),delivery:'b'.repeat(64),admin:'c'.repeat(64)};
 const options=preparedPoolOptions({mode:'review-only',review,ca,passwords,env:{}});
 assert.deepEqual(Object.keys(options),Object.values(PREPARED_ROLES));
 for(const [cap,role] of Object.entries(PREPARED_ROLES)){
  const opt=options[role],c=new pg.Client(opt),p=c.connectionParameters;
  assert.equal(p.host,review.host);assert.equal(p.port,6543);assert.equal(p.database,'postgres');
  assert.equal(p.user,role+'.'+PROJECT_REF);assert.equal(p.password,passwords[cap]);
  assert.equal(p.ssl.rejectUnauthorized,true);assert.equal(p.ssl.ca,ca);assert.equal(p.ssl.servername,review.host);
  assert.equal(opt.max,1);assert.equal(Object.hasOwn(opt,'connectionString'),false);
 }
 const valid={mode:'review-only',review,ca,passwords,env:{}};
 for(const changes of [{mode:'production'},{review:{...review,projectRef:'other'}},{review:{...review,port:5432}},
  {review:{...review,host:'pooler.supabase.com.evil.invalid'}},{review:{...review,connectionString:'postgresql://invalid'}},
  {ca:'other'}, {env:{PGOPTIONS:'-c search_path=public'}},{env:{NODE_TLS_REJECT_UNAUTHORIZED:'0'}},
  {passwords:{...passwords,delivery:passwords.admin}},{passwords:{...passwords,owner:passwords.admin}}])
  assert.throws(()=>preparedPoolOptions({...valid,...changes}),isUnavailable);
});

function mockPools({badIdentity=false,rollbackFails=false,queryFails=false,commitFails=false}={}){
 const log=[],pools={};
 for(const role of Object.values(PREPARED_ROLES))pools[role]={connect:async()=>({
  query:async({text,values})=>{
   log.push({role,text,values});
   if(text.startsWith('select session_user'))return {rows:[{session_name:role,effective_name:badIdentity?'postgres':role,database_name:'postgres',
    safe_role:true,no_memberships:true,no_temp_or_create:true,no_foreign_schema:true}]};
   if(text==='rollback'&&rollbackFails)throw Error('private failure');
   if(text==='commit')return {command:commitFails?'ROLLBACK':'COMMIT'};
   if(queryFails&&text.startsWith('select cp_excel_private.'))throw Error('private query failure');
   return {rows:[{value:true}],command:text.toUpperCase()};
  },release:destroy=>log.push({role,destroy})
 })};
 return {pools,log};
}
test('EA-5R2 transaction transport verifies identity, fences fixed unnamed queries and never retries an uncertain mutation',async()=>{
 const {pools,log}=mockPools(),tx=createCapabilityTransport({mode:'review-only',pools});
 let escaped;
 assert.equal(await tx(PREPARED_ROLES.delivery,async c=>{
  escaped=c;
  return (await c.query('select cp_excel_private.http_learner_sections($1::text,$2::text) value',[token(),token()])).rows[0].value;
 }),true);
 assert.equal(log.filter(x=>x.text==='begin').length,1);
 assert.equal(log.filter(x=>x.text==='commit').length,1);
 assert.equal(log.at(-1).destroy,false);
 await assert.rejects(()=>escaped.query('select cp_excel_private.close_session($1::text) value',[token()]),isUnavailable);
 const prior=log.length;
 await assert.rejects(()=>tx('postgres',()=>assert.fail('unknown role opened')),isUnavailable);
 assert.equal(log.length,prior);
 for(const sql of ['select * from cp_excel_private.members','select cp_excel_private.studio_snapshot() value','select cp_excel_private.close_session($1::text) value;select 1']){
  await assert.rejects(()=>tx(PREPARED_ROLES.delivery,async c=>{try{await c.query(sql,[]);}catch{}return true;}),isUnavailable);
  assert.ok(!log.some(x=>x.text===sql));
 }
 assert.throws(()=>createCapabilityTransport({mode:'production',pools}),isUnavailable);
 assert.throws(()=>createCapabilityTransport({mode:'review-only',pools,execute:()=>{}}),isUnavailable);
 assert.throws(()=>createCapabilityTransport({mode:'review-only',pools:{...pools,[PREPARED_ROLES.admin]:pools[PREPARED_ROLES.delivery]}}),isUnavailable);
 for(const flags of [{badIdentity:true},{queryFails:true},{commitFails:true},{queryFails:true,rollbackFails:true}]){
  const m=mockPools(flags),t=createCapabilityTransport({mode:'review-only',pools:m.pools});
  await assert.rejects(()=>t(PREPARED_ROLES.delivery,c=>c.query('select cp_excel_private.close_session($1::text) value',[token()])),isUnavailable);
  assert.equal(m.log.filter(x=>x.text==='begin').length,1);
  assert.equal(m.log.at(-1).destroy,Boolean(flags.rollbackFails));
  if(flags.badIdentity)assert.ok(!m.log.some(x=>x.text?.startsWith('select cp_excel_private.')));
 }
});

test('EA-5R2 private function payload loads independently, excludes raw/static files and stays inactive',async()=>{
 const pack=await preparePrivateFunctionPayload({mode:'review-only',sourceCommit});
 assert.equal(pack.deploymentAllowed,false);assert.equal(pack.activationAllowed,false);assert.equal(pack.publicAssetCount,0);
 assert.equal(pack.inventory.length,41);
 assert.ok(pack.file('excel-review.func/ea-5r7-offline-supplemental-contract.mjs'));
 assert.equal(pack.file('excel-review.func/ea-5r7-offline-supplemental-sync.sql'),null);
 assert.equal(pack.file('excel-review.func/ea-5r7-offline-supplemental-sync-upgrade.mjs'),null);
 assert.ok(pack.file('excel-review.func/ea-5r7-image-runtime.mjs'));
 assert.ok(pack.file('excel-review.func/ea-5r7-original-runtime.mjs'));
 assert.ok(pack.file('excel-review.func/learning-records/personal-checkpoints.mjs'));
 assert.equal(pack.file('excel-review.func/learning-records/companion-store.mjs'),null);
 assert.equal(pack.file('static/excel/index.html'),null);assert.equal(pack.file('excel-review.func/.vc-config.json'),null);
 const path='excel-review.func/private-assets.json',bytes=pack.file(path);
 assert.equal(sha(bytes),pack.metadata.expectedSha256);
 const original=restorePrivateFunctionPayload(bytes,pack.metadata);
 const work=await mkdtemp(join(tmpdir(),'cp-private-function-'));
 try{
  for(const entry of pack.inventory){
   assert.match(entry.path,/^excel-review\.func\/(?:[a-z0-9.-]+|(?:learning-records|content|curriculum)\/[a-z0-9.-]+)$/);
   const b=pack.file(entry.path);assert.equal(sha(b),entry.sha256);
   const dest=join(work,entry.path);await mkdir(dirname(dest),{recursive:true});await writeFile(dest,b,{mode:0o600});
  }
  assert.deepEqual(await readdir(work),['excel-review.func']);
  const supplemental=await import(pathToFileURL(join(work,'excel-review.func/ea-5r7-offline-supplemental-contract.mjs')).href);
  assert.equal(supplemental.validSupplementalCommand({}),false);
  const isolated=await import(pathToFileURL(join(work,'excel-review.func/ea-5r2-private-assets-runtime.mjs')).href);
  const restored=isolated.restorePrivateFunctionPayload(await readFile(join(work,path)),pack.metadata);
  assert.deepEqual(restored.curriculum.inventory(),original.curriculum.inventory());
  for(const item of original.curriculum.inventory())for(const mask of [1,4,66,127]){
   const a=original.curriculum.get(item.path,mask,context),b=restored.curriculum.get(item.path,mask,context);
   assert.equal(Boolean(a),Boolean(b));if(a){assert.deepEqual(a,b);}
  }
  assert.ok(restored.curriculum.get('/excel/index.html',4,context).body.includes('section-3/'));
  assert.equal(restored.curriculum.get('/excel/section-1/Section_1_Study.html',4,context),null);
  for(const raw of ['/excel/excel-curriculum.js','/platform/admin/index.html','/Office_work/Excel_study/index.html','/private-assets.json','/../private-assets.json']){
   assert.equal(restored.curriculum.has(raw),false);assert.equal(restored.shell(raw),null);
  }
  const inactive=await import(pathToFileURL(join(work,'excel-review.func/index.mjs')).href);
  const response=inactive.default(new Request('https://fixture.invalid/excel/index.html'));
  assert.equal(response.status,503);assert.match(response.headers.get('cache-control'),/no-store/);
  assert.equal(await response.text(),'Unavailable');
  const corrupt=Buffer.from(bytes);corrupt[corrupt.length-1]^=1;
  assert.throws(()=>isolated.restorePrivateFunctionPayload(corrupt,pack.metadata));
  assert.throws(()=>isolated.restorePrivateFunctionPayload(bytes,{...pack.metadata,sourceCommit:'f'.repeat(40)}));
  const p=JSON.parse(bytes.toString('utf8'));
  const inner=JSON.parse(Buffer.from(p.sections,'base64').toString('utf8'));
  inner.entries[0].path='/Office_work/Excel_study/index.html';
  const innerBytes=Buffer.from(JSON.stringify(inner));p.sections=innerBytes.toString('base64');p.sectionSha256=sha(innerBytes);
  const altered=Buffer.from(JSON.stringify(p));
  assert.throws(()=>isolated.restorePrivateFunctionPayload(altered,{...pack.metadata,expectedSha256:sha(altered)}));
 }finally{await rm(work,{recursive:true,force:true});}
});
