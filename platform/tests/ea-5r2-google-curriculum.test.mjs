import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash,randomBytes} from 'node:crypto';
import {generateKeyPair,exportJWK,SignJWT} from 'jose';
import {PGlite} from '@electric-sql/pglite';
import {GOOGLE_FIXTURE,createGoogleFixtureVerifier} from '../acceptance/ea-5r2-google-oidc.mjs';
import {FIXTURE,FIXTURE_ROLES,createFixtureStore,createFixtureBoundary} from '../acceptance/ea-5r2-http-boundary.mjs';
import {CURRICULUM_FIXTURE,createFixtureCurriculum} from '../acceptance/ea-5r2-curriculum.mjs';
import {buildOnlineBundle} from '../excel-online/build.mjs';

const {origin,cookies,administrator}=FIXTURE;
const google=GOOGLE_FIXTURE;
const random=()=>randomBytes(32).toString('hex');
const base=await readFile(new URL('./ea-5r2c1-private-learner-fixture.sql',import.meta.url),'utf8');
const added=await readFile(new URL('./ea-5r2-http-fixture.sql',import.meta.url),'utf8');
const learner={email:'learner@example.invalid',sub:'disposable-google-subject',hd:'example.invalid'};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}});
const now=Date.now(),seconds=Math.floor(now/1000);
const keys=await Promise.all([generateKeyPair('RS256',{extractable:true}),generateKeyPair('RS256',{extractable:true})]);
const publicKeys=await Promise.all(keys.map(async(k,i)=>({...await exportJWK(k.publicKey),kid:'fixture-'+i,alg:'RS256',use:'sig'})));
const valid=(nonce,patch={})=>({iss:google.issuer,aud:google.clientId,...learner,email_verified:true,nonce,iat:seconds,exp:seconds+3600,...patch});
const sign=async(payload,{key=0,header={}}={})=>new SignJWT(payload).setProtectedHeader({alg:'RS256',kid:'fixture-'+key,typ:'JWT',...header}).sign(keys[key].privateKey);
function stub({token,jwks={keys:publicKeys},tokenResponse,keyResponse}={}){
 const calls=[];
 const transport=async(url,options)=>{
  calls.push({url,options});
  assert.equal(options.redirect,'error');assert.equal(options.cache,'no-store');assert.ok(options.signal);
  if(url===google.tokenEndpoint)return tokenResponse?tokenResponse():json({id_token:token,access_token:'discarded-access',refresh_token:'discarded-refresh'});
  if(url===google.jwksEndpoint)return keyResponse?keyResponse():json(jwks);
  assert.fail('Unexpected destination');
 };
 return {calls,transport};
}
const args=nonce=>({code:'synthetic-code',codeVerifier:random(),nonce,redirectUri:google.redirectUri,clientId:google.clientId});
const verify=transport=>createGoogleFixtureVerifier({mode:'disposable-only',transport,now:()=>now});
test('EA-5R2 JOSE: signed token, exact Google exchange/PKCE, normalization, rotation and no token output',async()=>{
 const nonce=random(),a=args(nonce),s=stub({token:await sign(valid(nonce,{iss:'accounts.google.com',email:'Learner@example.invalid'}))});
 const result=await verify(s.transport)(a);
 assert.deepEqual(result,{iss:google.issuer,aud:google.clientId,sub:learner.sub,email:learner.email,email_verified:true,nonce,iat:seconds,exp:seconds+3600});
 assert.deepEqual(s.calls.map(c=>[c.url,c.options.method]),[[google.tokenEndpoint,'POST'],[google.jwksEndpoint,'GET']]);
 const body=new URLSearchParams(s.calls[0].options.body);
 assert.equal(body.get('client_id'),google.clientId);assert.equal(body.get('redirect_uri'),google.redirectUri);
 assert.equal(body.get('code_verifier'),a.codeVerifier);assert.equal(body.get('code'),a.code);
 assert.equal(body.get('grant_type'),'authorization_code');assert.match(body.get('client_secret'),/^not-a-real-google-credential/);
 assert.equal(s.calls[1].options.body,undefined);
 assert.doesNotMatch(JSON.stringify(result),/discarded-|id_token|access_token|refresh_token/);
 const rotated=stub({token:await sign(valid(nonce),{key:1}),jwks:{keys:[publicKeys[1]]}});
 assert.equal((await verify(rotated.transport)(a)).sub,learner.sub);
 const gmail=stub({token:await sign(valid(nonce,{email:'Learner@gmail.com',hd:undefined}))});
 assert.equal((await verify(gmail.transport)(a)).email,'learner@gmail.com');
 assert.throws(()=>createGoogleFixtureVerifier({mode:'production',transport:s.transport}));
 assert.equal(await verify(s.transport)({...a,redirectUri:'https://other.example.invalid/callback'}),null);
 assert.equal(await verify(s.transport)({...a,clientId:'different-client'}),null);
 assert.equal(s.calls.length,2);
});
test('EA-5R2 JOSE: forged signature, wrong algorithm/issuer/audience/nonce/time/mailbox denied',async()=>{
 const nonce=random(),a=args(nonce);
 for(const patch of [
  {iss:'https://other.example.invalid'},{aud:'other-client'},{aud:[google.clientId,'other-client']},
  {azp:'other-client'},{nonce:random()},{exp:seconds-1},{iat:seconds-601},{iat:seconds+120},
  {nbf:seconds+60},{email_verified:false},{email_verified:'true'},{sub:''},
  {email:'learner@external.example.invalid'},{hd:'different.example.invalid'}
 ]){
  const s=stub({token:await sign(valid(nonce,patch))});
  assert.equal(await verify(s.transport)(a),null,JSON.stringify(patch));
 }
 const [h,p,sig]=(await sign(valid(nonce))).split('.');
 const tampered=h+'.'+Buffer.from(JSON.stringify(valid(nonce,{sub:'forged'}))).toString('base64url')+'.'+sig;
 for(const token of [tampered,await sign(valid(nonce),{key:1,header:{kid:'fixture-0'}}),
  await sign(valid(nonce),{header:{jku:'https://untrusted.example.invalid/keys'}}),
  Buffer.from('{"alg":"none","kid":"fixture-0"}').toString('base64url')+'.'+p+'.synthetic']){
  const s=stub({token});assert.equal(await verify(s.transport)(a),null);
  assert.ok(s.calls.every(c=>[google.tokenEndpoint,google.jwksEndpoint].includes(c.url)));
 }
});
test('EA-5R2 JOSE: absent/duplicate keys, bounded responses, redirects and transport failures',async()=>{
 const nonce=random(),a=args(nonce),token=await sign(valid(nonce));
 for(const jwks of [{keys:[]},{keys:[publicKeys[1]]},{keys:[publicKeys[0],publicKeys[0]]},
  {keys:[{...publicKeys[0],kty:'oct'}]},{keys:[{...publicKeys[0],x5u:'https://untrusted.example.invalid/cert'}]}]){
  const s=stub({token,jwks});assert.equal(await verify(s.transport)(a),null);
 }
 const bad=stub({tokenResponse:()=>json({error:'invalid_grant',error_description:'private-provider-sentinel'},400)});
 assert.equal(await verify(bad.transport)(a),null);assert.equal(bad.calls.length,1);
 for(const s of [
  stub({tokenResponse:()=>new Response('x'.repeat(65537),{headers:{'Content-Type':'application/json'}})}),
  stub({tokenResponse:()=>new Response('{}',{headers:{'Content-Type':'application/json','Content-Length':'1000000'}})}),
  stub({tokenResponse:()=>new Response('private-provider-sentinel',{headers:{'Content-Type':'text/plain'}})}),
  stub({tokenResponse:()=>json({error:'private-provider-sentinel'},503)}),
  stub({token,keyResponse:()=>{const r=json({keys:publicKeys});Object.defineProperty(r,'redirected',{value:true});return r;}}),
  {transport:async()=>{throw Error('private-provider-sentinel');}}
 ])await assert.rejects(()=>verify(s.transport)(a),e=>e.message==='GOOGLE_FIXTURE_UNAVAILABLE');
});
async function setup(){
 const db=new PGlite();
 try{await db.exec(base);await db.exec(added);}catch(e){await db.close();throw e;}
 const tx=(role,op)=>db.transaction(async c=>{
  assert.ok([...Object.values(FIXTURE_ROLES),'anon','authenticated'].includes(role));
  await c.exec('set local role '+role);return op(c);
 });
 return {db,tx,store:createFixtureStore({mode:'disposable-only',transaction:tx})};
}
function req(path,{method='GET',cookie,body,headers={}}={}){
 const h=new Headers(headers);if(cookie)h.set('Cookie',cookie);
 if(method==='POST')h.set('Origin',origin);
 if(body!==undefined){h.set('Content-Type','application/json');body=JSON.stringify(body);}
 return new Request(new URL(path,origin),{method,headers:h,body});
}
function cookie(res,name){
 return res.headers.getSetCookie().find(v=>v.startsWith(name+'=')&&!v.includes('Max-Age=0'))?.split(';')[0]??null;
}
async function start(handle,purpose,prior){
 let anchor=prior;
 if(!anchor){
  const context=await handle(req('/auth/context',{method:'POST'}));
  assert.equal(context.status,200);anchor=cookie(context,cookies.flow);assert.ok(anchor);
 }
 const r=await handle(req('/auth/'+purpose+'/start',{method:'POST',cookie:anchor}));
 assert.equal(r.status,303);return {anchor,url:new URL(r.headers.get('location'))};
}
const state=f=>f.url.searchParams.get('state');
const callback=(f,extra='')=>req('/auth/callback?state='+state(f)+'&code=synthetic-code'+extra,{cookie:f.anchor});
let built;
const bundle=()=>built??=buildOnlineBundle({configuration:CURRICULUM_FIXTURE,sourceCommit:'e06ba282b5683de2debd2669cc0834f4dd764202'});
test('EA-5R2 signed Google learner/admin and reviewed Excel delivery: approval, all routes, session binding and suspension',async()=>{
 const ctx=await setup();
 try{
  const b=await bundle(),assets=b.entries.filter(e=>e.scope==='excel');
  assert.equal(assets.filter(e=>e.route.endsWith('.html')).length,15);
  assert.equal(createFixtureCurriculum(b).count,assets.length);
  assert.throws(()=>createFixtureCurriculum({...b,configuration:{...b.configuration,origin:'https://different.example.invalid'}}));
  let currentToken;const calls=[];
  const transport=async(url,options)=>{
   calls.push({url,options});
   return url===google.tokenEndpoint?json({id_token:currentToken,access_token:'never-return-this-token'}):
    url===google.jwksEndpoint?json({keys:publicKeys}):assert.fail('Unexpected destination');
  };
  const fresh=()=>createFixtureBoundary({mode:'disposable-only',store:ctx.store,provider:'google-disposable',googleTransport:transport,now:()=>now,bundle:b});
  const handle=fresh();
  assert.throws(()=>createFixtureBoundary({mode:'disposable-only',store:ctx.store,provider:'google-disposable',googleTransport:transport,exchangeAndVerify:async()=>valid(random())}));
  const a=await start(handle,'admin');
  currentToken=await sign(valid(a.url.searchParams.get('nonce'),{...administrator,hd:'example.invalid'}));
  const ar=await handle(callback(a));assert.equal(ar.status,303);
  const admin=cookie(ar,cookies.admin)+'; '+a.anchor;
  const op=async(action,body)=>{
   const r=await handle(req('/admin/'+action,{method:action==='directory'?'GET':'POST',cookie:admin,body}));
   assert.equal(r.status,200,action);return (await r.json()).value;
  };
  const id=await op('prepare',{email:learner.email});assert.equal(await op('window',{minutes:10}),true);
  for(const e of assets)assert.equal((await handle(req(e.route))).status,401,e.route);
  const claim=await start(handle,'learner');
  assert.equal(claim.url.origin,google.issuer);assert.equal(claim.url.searchParams.get('client_id'),google.clientId);
  currentToken=await sign(valid(claim.url.searchParams.get('nonce')));
  const registered=await handle(callback(claim,'&scope=openid%20email&authuser=0&prompt=consent&iss='+encodeURIComponent(google.issuer)));
  assert.equal(registered.status,403);assert.equal((await registered.json()).state,'unassigned');
  const [m]=await op('directory');assert.equal(m.id,id);assert.equal(m.identity_bound,true);assert.ok(m.last_sign_in_at);
  const rev=await op('complete',{id,revision:m.revision}),active=await op('access',{id,revision:rev,status:'active',section:'office.excel'});
  const f=await start(handle,'learner',claim.anchor);currentToken=await sign(valid(f.url.searchParams.get('nonce')));
  const logged=await fresh()(callback(f,'&scope=openid%20email&authuser=0&prompt=none'));
  assert.equal(logged.status,303);assert.equal(logged.headers.get('location'),'/excel/index.html');
  const t=cookie(logged,cookies.learner);assert.ok(t);const session=t+'; '+f.anchor;
  assert.equal(calls.filter(c=>c.url===google.tokenEndpoint).length,3);
  const body=new URLSearchParams(calls.filter(c=>c.url===google.tokenEndpoint).at(-1).options.body);
  assert.equal(createHash('sha256').update(body.get('code_verifier')).digest('base64url'),f.url.searchParams.get('code_challenge'));
  const restarted=fresh();
  const check=await restarted(req('/ea/session/check',{cookie:session}));assert.equal(check.status,200);
  const context=(await check.json()).context;
  assert.notEqual(context,createHash('sha256').update(t.split('=')[1]).digest('hex'));assert.match(context,/^[0-9a-f]{64}$/);
  for(const e of assets){
   const r=await restarted(req(e.route,{cookie:session}));
   assert.equal(r.status,200,e.route);assert.match(r.headers.get('cache-control'),/no-store/);
   const csp=r.headers.get('content-security-policy');assert.match(csp,/worker-src 'none'/);
   assert.doesNotMatch(csp,/supabase\.co|script-src[^;]*unsafe-inline/);
   if(e.route.endsWith('.html')){
    const html=await r.text();assert.ok(html.includes('content="'+context+'"'),e.route);
    assert.doesNotMatch(html,/__EA_CONTEXT__|href="\/platform\/auth\/index.html\?account"/);
    assert.ok(html.includes('href="/account"'));
    for(const hash of e.scriptHashes)assert.ok(csp.includes(hash));
    const actual=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter(x=>!/\bsrc\s*=/.test(x[1])).map(x=>"'sha256-"+createHash('sha256').update(x[2],'utf8').digest('base64')+"'");
    assert.deepEqual(actual,e.scriptHashes,e.route);
   }else assert.equal(createHash('sha256').update(Buffer.from(await r.arrayBuffer())).digest('hex'),e.sha256,e.route);
  }
  for(const path of ['/platform/auth/config.mjs','/platform/vendor/supabase.mjs','/platform/admin/index.html','/Office_work/Excel_study/index.html','/excel/offline-entry.js','/excel/sw.js','/rest/v1/legacy_records','/private-bundle.json','/package.json']){
   assert.equal((await restarted(req(path,{cookie:session}))).status,404,path);
  }
  assert.equal((await restarted(req('/excel/index.html',{cookie:admin}))).status,401);
  assert.equal((await restarted(req('/excel/index.html',{cookie:session,headers:{Range:'bytes=0-1'}}))).status,403);
  assert.equal((await restarted(req('/excel/index.html',{cookie:t}))).status,401);
  const account=await restarted(req('/account'));assert.equal(account.status,200);assert.match(await account.text(),/disabled/);
  assert.match(await (await restarted(req('/account.js'))).text(),/navigator\.locks\.request/);
  await op('access',{id,revision:active,status:'suspended',section:null});
  assert.equal((await restarted(req('/ea/session/check',{cookie:session}))).status,401);
  for(const e of assets)assert.equal((await restarted(req(e.route,{cookie:session}))).status,401,e.route);
  assert.equal((await ctx.db.query('select count(*)::int n from auth.users')).rows[0].n,1);
 }finally{await ctx.db.close();}
});
test('EA-5R2 Google callback cancellation, bad parameters and failed exchange retire only the exact generation',async()=>{
 const ctx=await setup();
 try{
  let count=0;
  const handle=createFixtureBoundary({mode:'disposable-only',store:ctx.store,provider:'google-disposable',now:()=>now,
   googleTransport:async()=>{count++;return json({error:'invalid_grant'},400);}});
  const f=await start(handle,'learner');
  for(const extra of ['&state='+state(f),'&error=access_denied','&iss=https%3A%2F%2Fother.example.invalid','&unreviewed=1'])
   assert.equal((await handle(callback(f,extra))).status,403);
  assert.equal(count,0);
  const denied=await handle(req('/auth/callback?state='+state(f)+'&error=access_denied&error_description=private-sentinel',{cookie:f.anchor}));
  assert.equal(denied.status,403);assert.doesNotMatch(await denied.text(),/private-sentinel/);
  assert.equal(count,0);assert.equal((await handle(callback(f))).status,403);
  const next=await start(handle,'learner',f.anchor);
  assert.equal((await handle(callback(next))).status,403);assert.equal(count,1);
  assert.equal((await handle(callback(next))).status,403);assert.equal(count,1);
  assert.equal((await ctx.db.query('select count(*)::int n from ea_c1.oauth_flows')).rows[0].n,0);
  const b=random(),s=random(),replacement=random(),n=random(),v=random();
  assert.equal(await ctx.store.begin(s,b,n,v,'learner'),true);assert.ok(await ctx.store.consume(s,b));
  assert.equal(await ctx.store.begin(replacement,b,n,v,'learner'),true);
  await ctx.store.abandon(s,b);assert.ok(await ctx.store.consume(replacement,b));
  await ctx.store.abandon(replacement,b);
  assert.equal(await ctx.store.learnerLogin(replacement,b,learner.email,learner.sub,random()),'denied');
  for(const role of [FIXTURE_ROLES.delivery,FIXTURE_ROLES.admin,'anon','authenticated'])
   await assert.rejects(()=>ctx.tx(role,c=>c.query('select ea_c1.flow_abandon($1,$2)',[random(),random()])),e=>e.code==='42501');
 }finally{await ctx.db.close();}
});
