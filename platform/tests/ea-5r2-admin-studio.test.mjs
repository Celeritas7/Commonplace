import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {FIXTURE,FIXTURE_ROLES,createFixtureStore,createFixtureBoundary} from '../acceptance/ea-5r2-http-boundary.mjs';
import {createRestrictedAdminAPI,validateStudioSnapshot} from '../admin/restricted-excel.mjs';
const {origin,issuer,clientId,cookies,administrator}=FIXTURE;
const learner={email:'fixture-learner@example.invalid',sub:'fixture-learner'};
const base=await readFile(new URL('./ea-5r2c1-private-learner-fixture.sql',import.meta.url),'utf8');
const overlay=await readFile(new URL('./ea-5r2-http-fixture.sql',import.meta.url),'utf8');
const token=()=>randomBytes(32).toString('hex');
function req(path,{method='GET',cookie,body,headers={},from=origin}={}){
 const h=new Headers(headers);if(cookie)h.set('Cookie',cookie);
 if(method==='POST'&&from!==null)h.set('Origin',from);
 if(body!==undefined){h.set('Content-Type','application/json');body=JSON.stringify(body);}
 return new Request(new URL(path,origin),{method,headers:h,body});
}
const cookie=(r,name)=>r.headers.getSetCookie().find(v=>v.startsWith(name+'=')&&!v.includes('Max-Age=0'))?.split(';')[0];
async function login(handle,purpose,anchor){
 if(!anchor){const c=await handle(req('/auth/context',{method:'POST'}));anchor=cookie(c,cookies.flow);assert.ok(anchor);}
 const start=await handle(req('/auth/'+purpose+'/start',{method:'POST',cookie:anchor}));
 assert.equal(start.status,303);
 const state=new URL(start.headers.get('location')).searchParams.get('state');
 const finish=await handle(req('/auth/callback?state='+state+'&code='+purpose,{cookie:anchor}));
 const session=cookie(finish,cookies[purpose]);
 return {finish,anchor,session:session?anchor+'; '+session:undefined};
}
test('EA-5R2 Admin Studio: actual protected browser API and lifecycle over disposable database',async()=>{
 const db=new PGlite();
 try{
  await db.exec(base);await db.exec(overlay);
  const tx=(role,operation)=>db.transaction(async c=>{assert.ok(Object.values(FIXTURE_ROLES).includes(role));await c.exec('set local role '+role);return operation(c);});
  const store=createFixtureStore({mode:'disposable-only',transaction:tx});
  const exchangeAndVerify=async({code,nonce})=>{const now=Math.floor(Date.now()/1000);return {iss:issuer,aud:clientId,nonce,iat:now,exp:now+3600,email_verified:true,...(code==='admin'?administrator:learner)};};
  const fresh=()=>createFixtureBoundary({mode:'disposable-only',store,exchangeAndVerify,adminStudio:true});
  const handle=fresh();
  for(const path of ['/admin/studio','/admin/studio.js','/admin/studio.css','/admin/studio/snapshot'])
   assert.equal((await handle(req(path))).status,401,path);
  const a=await login(handle,'admin');assert.equal(a.finish.status,303);assert.equal(a.finish.headers.get('location'),'/admin/studio');
  const page=await handle(req('/admin/studio',{cookie:a.session}));assert.equal(page.status,200);
  assert.match(page.headers.get('cache-control'),/no-store/);
  const html=await page.text(),context=html.match(/name="cp-ea-admin-context" content="([0-9a-f]{64})"/)?.[1];
  assert.ok(context);assert.doesNotMatch(a.session,new RegExp(context));
  assert.match(html,/Admin Studio/);
  for(const path of ['/admin/studio.js','/admin/studio.css'])assert.equal((await handle(req(path,{cookie:a.session}))).status,200,path);
  assert.equal((await handle(req('/admin/studio/snapshot',{cookie:a.session}))).status,401);
  assert.equal((await handle(req('/admin/studio/snapshot',{cookie:a.session,headers:{'X-CP-Admin-Context':token()}}))).status,401);
  let current=a.session;
  const transport=async(path,options)=>{assert.equal(options.credentials,'same-origin');assert.equal(options.redirect,'error');assert.equal(options.cache,'no-store');
   return fresh()(req(path,{method:options.method,cookie:current,headers:options.headers,body:options.body===undefined?undefined:JSON.parse(options.body)}));};
  const api=createRestrictedAdminAPI({context,transport});
  assert.deepEqual(await api.snapshot(),{window_open:false,open_until:null,members:[]});
  await api.verify();
  const id=await api.prepare(learner.email);await api.window(10);
  const pending=await api.snapshot();assert.equal(pending.window_open,true);assert.equal(pending.members[0].id,id);
  assert.equal(pending.members[0].identity_bound,false);await assert.rejects(()=>api.complete(pending.members[0]));
  const first=await login(handle,'learner');assert.equal(first.finish.status,403);assert.equal(first.session,undefined);
  const [claimed]=(await api.snapshot()).members;assert.equal(claimed.identity_bound,true);assert.ok(claimed.last_sign_in_at);
  assert.doesNotMatch(JSON.stringify(claimed),/fixture-learner"|"subject"|"digest"/);
  await api.complete(claimed);
  const [suspended]=(await api.snapshot()).members;assert.equal(suspended.status,'suspended');assert.equal(suspended.section,null);
  await assert.rejects(()=>api.save(suspended,'active','office.excel.section.1'));
  assert.equal((await handle(req('/admin/access',{method:'POST',cookie:a.session,headers:{'X-CP-Admin-Context':context},body:{id,revision:suspended.revision,status:'active',section:'office.excel.section.1'}}))).status,400);
  assert.equal((await handle(req('/admin/access',{method:'POST',cookie:a.session,from:'https://foreign.example.invalid',headers:{'X-CP-Admin-Context':context},body:{id,revision:suspended.revision,status:'active',section:'office.excel'}}))).status,403);
  await api.save(suspended,'active','office.excel');
  const [active]=(await api.snapshot()).members;assert.equal(active.section,'office.excel');
  const l=await login(handle,'learner',first.anchor);assert.equal(l.finish.status,303);
  for(const path of ['/admin/studio','/admin/studio.js','/admin/studio.css','/admin/studio/snapshot'])
   assert.equal((await handle(req(path,{cookie:l.session,headers:{'X-CP-Admin-Context':context}}))).status,401,path);
  assert.equal((await handle(req('/excel/index.html',{cookie:l.session}))).status,200);
  await api.save(active,'suspended',null);
  assert.equal((await handle(req('/excel/index.html',{cookie:l.session}))).status,401);
  await assert.rejects(()=>api.save(active,'revoked',null)); // stale revision
  const [again]=(await api.snapshot()).members;await api.save(again,'revoked',null);await api.window(0);
  const final=await api.snapshot();assert.equal(final.window_open,false);assert.equal(final.members[0].status,'revoked');
  assert.equal((await login(handle,'learner',first.anchor)).finish.status,403);
  const replacement=await login(handle,'admin',a.anchor);current=replacement.session;
  await assert.rejects(()=>api.snapshot()); // old page context + new cookies
  await assert.rejects(()=>api.prepare('another@example.invalid'));
  assert.equal((await handle(req('/admin/studio',{cookie:a.session}))).status,401);
  assert.equal((await handle(req('/admin/studio',{cookie:current}))).status,200);
  assert.equal((await createFixtureBoundary({mode:'disposable-only',store,exchangeAndVerify})(req('/admin/studio',{cookie:current}))).status,404);
  for(const role of ['ea_c1_admission','ea_c1_delivery','anon','authenticated'])
   await assert.rejects(()=>db.transaction(async c=>{await c.exec('set local role '+role);await c.query('select ea_c1.studio_snapshot()');}),e=>e.code==='42501');
  assert.equal((await db.query('select count(*)::int n from auth.users')).rows[0].n,1);
  assert.equal((await db.query('select note from public.legacy_records')).rows[0].note,'SYNTHETIC_INCUMBENT_RECORD');
  assert.equal((await db.query('select count(*)::int n from ea_c1.members')).rows[0].n,1);
 }finally{await db.close();}
});
test('EA-5R2 Admin Studio client validates readback and refuses ambiguous or unavailable mutations without retry',async()=>{
 assert.throws(()=>createRestrictedAdminAPI({context:'invalid'}));
 const valid={window_open:false,open_until:null,members:[]};
 assert.deepEqual(validateStudioSnapshot(valid),valid);
 for(const bad of [{...valid,window_open:true},{...valid,members:[{email:'private'}]},{...valid,unexpected:'private'}])assert.throws(()=>validateStudioSnapshot(bad));
 let calls=0;const transport=async()=>{calls++;return new Response(JSON.stringify({state:'unavailable'}),{status:503});};
 const api=createRestrictedAdminAPI({context:token(),transport});
 await assert.rejects(()=>api.prepare('approved@example.invalid'));assert.equal(calls,1);
 await assert.rejects(()=>api.window(16));assert.equal(calls,1);
 api.dispose();await assert.rejects(()=>api.snapshot());assert.equal(calls,1);
 const offline=createRestrictedAdminAPI({context:token(),transport,online:()=>false});
 await assert.rejects(()=>offline.snapshot());assert.equal(calls,1);
});
