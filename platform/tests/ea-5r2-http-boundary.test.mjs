import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash,randomBytes} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {FIXTURE,FIXTURE_ROLES,createFixtureStore,createFixtureBoundary} from '../acceptance/ea-5r2-http-boundary.mjs';
const base=await readFile(new URL('./ea-5r2c1-private-learner-fixture.sql',import.meta.url),'utf8');
const added=await readFile(new URL('./ea-5r2-http-fixture.sql',import.meta.url),'utf8');
const {origin,issuer,clientId,cookies,administrator}=FIXTURE;
const learner={email:'learner@example.invalid',sub:'fixture-learner-subject'};
const other={email:'other@example.invalid',sub:'fixture-other-subject'};
const random=()=>randomBytes(32).toString('hex');
async function setup(){
 const db=new PGlite();
 try{await db.exec(base);await db.exec(added);}catch(e){await db.close();throw e;}
 const tx=async(role,operation)=>db.transaction(async c=>{
  assert.ok([...Object.values(FIXTURE_ROLES),'anon','authenticated'].includes(role));
  await c.exec('set local role '+role);
  assert.equal((await c.query('select current_user as role')).rows[0].role,role);
  return operation(c);
 });
 const store=createFixtureStore({mode:'disposable-only',transaction:tx});
 let claims=learner,overrides={},failure=false,exchanges=0,received;
 const exchangeAndVerify=async args=>{
  exchanges++;received=args;
  if(failure)throw Error('SYNTHETIC_PRIVATE_PROVIDER_ERROR');
  assert.equal(args.code,'synthetic-code');assert.equal(args.clientId,clientId);
  assert.equal(args.redirectUri,origin+'/auth/callback');
  const now=Math.floor(Date.now()/1000);
  return {iss:issuer,aud:clientId,nonce:args.nonce,iat:now,exp:now+3600,email_verified:true,...claims,...overrides};
 };
 const fresh=()=>createFixtureBoundary({mode:'disposable-only',store,exchangeAndVerify});
 return {db,tx,store,fresh,handle:fresh(),identity:(c=learner,o={})=>{claims=c;overrides=o;failure=false;},
  failProvider:()=>{failure=true;},exchanges:()=>exchanges,received:()=>received};
}
function req(path,{method='GET',cookie,body,headers={},from=origin}={}){
 const h=new Headers(headers);
 if(cookie)h.set('Cookie',cookie);
 if(method==='POST'&&from!==null)h.set('Origin',from);
 if(body!==undefined){h.set('Content-Type','application/json');body=JSON.stringify(body);}
 return new Request(new URL(path,origin),{method,headers:h,body});
}
function getCookie(res,name){
 const entry=res.headers.getSetCookie().find(v=>v.startsWith(name+'=')&&!v.includes('Max-Age=0'));
 if(!entry)return null;
 assert.match(entry,/; Path=\/; Secure; HttpOnly; SameSite=Lax; Max-Age=\d+$/);
 return entry.split(';')[0];
}
async function begin(handle,purpose,oldCookie){
 const res=await handle(req('/auth/'+purpose+'/start',{method:'POST',cookie:oldCookie}));
 assert.equal(res.status,303);
 const url=new URL(res.headers.get('location')),flow=getCookie(res,cookies.flow);
 assert.equal(url.origin,issuer);assert.equal(url.searchParams.get('code_challenge_method'),'S256');
 assert.equal(url.searchParams.get('redirect_uri'),origin+'/auth/callback');assert.ok(flow);
 return {url,flow,state:url.searchParams.get('state')};
}
const finishRequest=(f,opts={})=>req('/auth/callback?code=synthetic-code&state='+f.state,{cookie:f.flow,...opts});
async function login(ctx,purpose,identity=learner,opts={}){
 ctx.identity(identity,opts.overrides);
 const f=await begin(ctx.handle,purpose,opts.oldCookie),res=await ctx.handle(finishRequest(f));
 return {res,f,session:getCookie(res,cookies[purpose])};
}
async function op(handle,session,action,data){
 const res=await handle(req('/admin/'+action,{method:action==='directory'?'GET':'POST',cookie:session,body:data}));
 assert.equal(res.status,200,action);
 return (await res.json()).value;
}
async function approve(ctx){
 const admin=(await login(ctx,'admin',administrator)).session;assert.ok(admin);
 const id=await op(ctx.handle,admin,'prepare',{email:learner.email});
 assert.equal(await op(ctx.handle,admin,'window',{minutes:10}),true);
 const registration=await login(ctx,'learner');
 assert.equal(registration.res.status,403);assert.equal((await registration.res.json()).state,'unassigned');
 assert.equal(registration.session,null);
 const [member]=await op(ctx.handle,admin,'directory');
 assert.equal(member.id,id);assert.equal(member.identity_bound,true);assert.ok(member.last_sign_in_at);
 const rev=await op(ctx.handle,admin,'complete',{id,revision:member.revision});
 const active=await op(ctx.handle,admin,'access',{id,revision:rev,status:'active',section:'office.excel'});
 return {admin,id,active};
}
test('EA-5R2 HTTP: approval, suspended registration, Excel-only durable session, suspension and logout',async()=>{
 const ctx=await setup();
 try{
  const unapproved=await login(ctx,'learner');assert.equal(unapproved.res.status,403);assert.equal(unapproved.session,null);
  const {admin,id,active}=await approve(ctx);
  const {res,session}=await login(ctx,'learner');assert.equal(res.status,303);assert.equal(res.headers.get('location'),'/excel/index.html');assert.ok(session);
  const restarted=ctx.fresh();
  const page=await restarted(req('/excel/index.html',{cookie:session}));
  assert.equal(page.status,200);assert.match(await page.text(),/Excel Study fixture/);assert.match(page.headers.get('cache-control'),/no-store/);
  assert.deepEqual(await (await restarted(req('/learner/status',{cookie:session}))).json(),{state:'ready',section:'office.excel'});
  for(const path of ['/Office_work/Excel_study/index.html','/personal/index.html','/rest/v1/legacy_records','/storage/v1/object','/admin/directory']){
   const r=await restarted(req(path,{cookie:session}));assert.ok([401,404].includes(r.status),path);
  }
  assert.equal((await restarted(req('/excel/index.html',{cookie:admin}))).status,401);
  assert.equal((await restarted(req('/excel/index.html',{cookie:session,headers:{Range:'bytes=0-1'}}))).status,403);
  assert.equal((await restarted(req('/excel/index.html',{cookie:session,headers:{'Sec-Fetch-Site':'cross-site'}}))).status,403);
  assert.equal((await restarted(req('/admin/access',{method:'POST',cookie:admin,body:{id,revision:active,status:'active',section:'personal'}}))).status,400);
  const suspended=await op(restarted,admin,'access',{id,revision:active,status:'suspended',section:null});
  assert.equal((await restarted(req('/excel/index.html',{cookie:session}))).status,401);
  const activeAgain=await op(restarted,admin,'access',{id,revision:suspended,status:'active',section:'office.excel'});
  assert.equal((await restarted(req('/excel/index.html',{cookie:session}))).status,401);
  const second=(await login(ctx,'learner')).session;assert.ok(second);
  assert.equal((await restarted(req('/learner/logout',{method:'POST',cookie:second}))).status,200);
  assert.equal((await restarted(req('/excel/index.html',{cookie:second}))).status,401);
  await op(restarted,admin,'window',{minutes:0});
  const third=(await login(ctx,'learner')).session;assert.ok(third);
  await ctx.db.exec("update ea_c1.sessions set expires_at=clock_timestamp()-interval '1 second'");
  assert.equal((await restarted(req('/excel/index.html',{cookie:third}))).status,401);
  await op(restarted,admin,'access',{id,revision:activeAgain,status:'revoked',section:null});
  assert.equal((await login(ctx,'learner')).res.status,403);
  assert.equal((await ctx.db.query('select count(*)::int n from auth.users')).rows[0].n,1);
  assert.equal((await ctx.db.query('select note from public.legacy_records')).rows[0].note,'SYNTHETIC_INCUMBENT_RECORD');
  assert.equal((await ctx.db.query('select count(*)::int n from storage.objects')).rows[0].n,1);
 }finally{await ctx.db.close();}
});
test('EA-5R2 HTTP: state/cookie binding, PKCE, one-use consumption, expiry and invalid claims',async()=>{
 const ctx=await setup();
 try{
  assert.equal((await ctx.handle(req('/auth/learner/start',{method:'POST',from:'https://other.example.invalid'}))).status,403);
  assert.equal((await ctx.handle(req('/auth/learner/start'))).status,403);
  const f=await begin(ctx.handle,'learner');ctx.identity(learner);
  assert.equal((await ctx.handle(finishRequest(f,{cookie:cookies.flow+'='+random()}))).status,403);
  assert.equal((await ctx.handle(req('/auth/callback?code=synthetic-code&state='+f.state+'&state='+f.state,{cookie:f.flow}))).status,403);
  assert.equal(ctx.exchanges(),0);
  const restarted=ctx.fresh();
  assert.equal((await restarted(finishRequest(f))).status,403);assert.equal(ctx.exchanges(),1);
  assert.equal(createHash('sha256').update(ctx.received().codeVerifier).digest('base64url'),f.url.searchParams.get('code_challenge'));
  assert.equal(ctx.received().nonce,f.url.searchParams.get('nonce'));
  assert.equal((await restarted(finishRequest(f))).status,403);assert.equal(ctx.exchanges(),1);
  const expired=await begin(ctx.handle,'learner');
  await ctx.db.exec("update ea_c1.oauth_flows set expires_at=clock_timestamp()-interval '1 second'");
  assert.equal((await restarted(finishRequest(expired))).status,403);assert.equal(ctx.exchanges(),1);
  for(const overrides of [{nonce:'bad'},{iss:'https://wrong.example.invalid'},{aud:'wrong'},{email_verified:false},{exp:1},{iat:1},{sub:''}]){
   const result=await login(ctx,'admin',administrator,{overrides});
   assert.equal(result.res.status,403);assert.equal(result.session,null);
  }
  const provider=await begin(ctx.handle,'admin');ctx.failProvider();
  const unavailable=await ctx.handle(finishRequest(provider));assert.equal(unavailable.status,503);
  assert.doesNotMatch(await unavailable.text(),/SYNTHETIC_PRIVATE_PROVIDER_ERROR/);
  assert.equal((await ctx.handle(finishRequest(provider))).status,403);
  const race=await begin(ctx.handle,'admin');ctx.identity(administrator);
  const before=ctx.exchanges();
  const pair=await Promise.all([ctx.handle(finishRequest(race)),ctx.fresh()(finishRequest(race))]);
  assert.deepEqual(pair.map(x=>x.status).sort(),[303,403]);assert.equal(ctx.exchanges()-before,1);
 }finally{await ctx.db.close();}
});
test('EA-5R2 HTTP: independent admin identity, replacement, expiry, logout, role upgrade refusal',async()=>{
 const ctx=await setup();
 try{
  for(const identity of [learner,other,{...administrator,sub:'other-subject'},{...administrator,email:'other@example.invalid'}]){
   const result=await login(ctx,'admin',identity);assert.equal(result.res.status,403);assert.equal(result.session,null);
  }
  const first=(await login(ctx,'admin',administrator)).session;assert.ok(first);
  assert.equal((await ctx.handle(req('/admin/directory',{cookie:first}))).status,200);
  const second=(await login(ctx,'admin',administrator)).session;assert.ok(second);
  assert.equal((await ctx.handle(req('/admin/directory',{cookie:first}))).status,401);
  assert.equal((await ctx.handle(req('/admin/directory',{cookie:second+'; '+second}))).status,401);
  assert.equal((await ctx.handle(req('/admin/prepare',{method:'POST',cookie:second,from:'https://other.example.invalid',body:{email:learner.email}}))).status,403);
  assert.equal((await ctx.handle(req('/admin/prepare',{method:'POST',cookie:second,body:{email:learner.email,role:'administrator'}}))).status,400);
  assert.equal((await ctx.handle(req('/admin/prepare',{method:'POST',cookie:second,body:{email:'x'.repeat(5000)}}))).status,400);
  assert.equal((await ctx.handle(req('/admin/prepare',{method:'POST',cookie:second,body:{email:learner.email},headers:{'Sec-Fetch-Site':'cross-site'}}))).status,403);
  assert.deepEqual(await op(ctx.handle,second,'directory'),[]);
  assert.equal((await login(ctx,'learner',administrator)).res.status,403);
  await ctx.db.exec("update ea_c1.admin_session set expires_at=clock_timestamp()-interval '1 second'");
  assert.equal((await ctx.handle(req('/admin/directory',{cookie:second}))).status,401);
  const third=(await login(ctx,'admin',administrator)).session;assert.ok(third);
  assert.equal((await ctx.handle(req('/admin/logout',{method:'POST',cookie:third}))).status,200);
  assert.equal((await ctx.handle(req('/admin/directory',{cookie:third}))).status,401);
  assert.throws(()=>createFixtureBoundary({mode:'production',store:ctx.store,exchangeAndVerify:async()=>null}));
  assert.throws(()=>createFixtureStore({mode:'production',transaction:ctx.tx}));
  assert.equal((await ctx.handle(req('https://other.example.invalid/excel/index.html'))).status,421);
 }finally{await ctx.db.close();}
});
test('EA-5R2 HTTP: new tables private, wrong roles denied, transaction rollback and digest storage',async()=>{
 const ctx=await setup();
 try{
  for(const role of [...Object.values(FIXTURE_ROLES),'anon','authenticated']){
   for(const table of ['oauth_flows','admin_session'])
    await assert.rejects(()=>ctx.tx(role,c=>c.query('select * from ea_c1.'+table)),e=>e.code==='42501');
   if(role!==FIXTURE_ROLES.admin)
    await assert.rejects(()=>ctx.tx(role,c=>c.query('select ea_c1.admin_open($1::text)',[random()])),e=>e.code==='42501');
   if(role!==FIXTURE_ROLES.admission)
    await assert.rejects(()=>ctx.tx(role,c=>c.query('select ea_c1.flow_take($1::text,$2::text)',[random(),random()])),e=>e.code==='42501');
  }
  const a=(await login(ctx,'admin',administrator)).session;assert.ok(a);
  await op(ctx.handle,a,'prepare',{email:learner.email});
  const [member]=await op(ctx.handle,a,'directory');
  const invalid=await ctx.handle(req('/admin/complete',{method:'POST',cookie:a,body:{id:member.id,revision:member.revision}}));
  assert.equal(invalid.status,503);assert.deepEqual(await op(ctx.handle,a,'directory'),[member]);
  const raw=a.slice(a.indexOf('=')+1);
  const row=(await ctx.db.query('select digest from ea_c1.admin_session')).rows[0];
  assert.equal(row.digest,createHash('sha256').update(raw).digest('hex'));assert.notEqual(row.digest,raw);
  const f=await begin(ctx.handle,'learner');
  const saved=(await ctx.db.query('select state_digest,browser_digest from ea_c1.oauth_flows where state_digest=$1',[createHash('sha256').update(f.state).digest('hex')])).rows[0];
  assert.notEqual(saved.state_digest,f.state);assert.notEqual(saved.browser_digest,f.flow.split('=')[1]);
 }finally{await ctx.db.close();}
});
