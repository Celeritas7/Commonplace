import {test} from 'node:test';
import assert from 'node:assert/strict';
import {request} from 'node:http';
import {buildOnlineBundle,publicRoutes} from '../excel-online/build.mjs';
import {createGateway,validateBundle,makeSupabaseVerifier} from '../excel-online/gateway.mjs';
import {createDeliveryBridge} from '../excel-online/session-bridge.mjs';
export const config={version:1,environment:'excel-online',origin:'https://learner.example.invalid',project_ref:'abcdefghijklmnopqrst',publishable_key:'sb_publishable_fixture_only_12345'};
const fixtureCommit='eeca795ce285e1896b111911c4c933c4afedc3b4';
const a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002';
const base='https://'+config.project_ref+'.supabase.co';
const expires=()=>Math.floor(Date.now()/1000)+3600;
const encode=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
export const fixtureToken=(sub=a,patch={})=>encode({alg:'HS256',typ:'JWT'})+'.'+encode({iss:base+'/auth/v1',sub,session_id:'00000000-0000-4000-8000-000000000003',aud:'authenticated',role:'authenticated',is_anonymous:false,amr:[{method:'oauth'}],exp:expires(),...patch})+'.synthetic';
let building;
export const getBundle=()=>building??=buildOnlineBundle({configuration:config,sourceCommit:fixtureCommit});
const textOf=e=>Buffer.from(e.bytes,'base64').toString('utf8');
export async function startFixture(bundle,verify){
 const server=createGateway(bundle,{verify});
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 const port=server.address().port;
 const call=(path,{method='GET',cookie,body,headers={}}={})=>new Promise((resolve,reject)=>{
  const payload=body===undefined?null:Buffer.from(JSON.stringify(body));
  const req=request({host:'127.0.0.1',port,path,method,headers:{Host:new URL(config.origin).host,
   ...(cookie?{Cookie:cookie}:{}),...(payload?{'Content-Type':'application/json','Content-Length':payload.length,Origin:config.origin}:{}),...headers}},res=>{
   const chunks=[];res.on('data',c=>chunks.push(c));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks),get text(){return this.body.toString('utf8');}}));
  });req.on('error',reject);req.end(payload);
 });
 async function login(previousCookie){
  const page=await call('/platform/auth/index.html?account',{cookie:previousCookie});
  assert.equal(page.status,200);
  const cookie=page.headers['set-cookie'][0].split(';')[0];
  const challenge=page.text.match(/name="cp-ea-challenge" content="([a-f0-9]{64})"/)?.[1];
  assert.ok(challenge);
  return {cookie,challenge};
 }
 async function open(session,token){return call('/ea/session/open',{method:'POST',cookie:session.cookie,body:{challenge:session.challenge,token}});}
 return {call,login,open,close:()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();})};
}
test('EA-3 private bundle includes exactly fourteen actual lesson pages, pinned original code and no public curriculum',async()=>{
 const bundle=await getBundle(),{routes}=validateBundle(bundle);
 assert.equal([...routes].filter(([p])=>p.startsWith('/excel/')&&p.endsWith('.html')).length,14);
 assert.deepEqual([...routes].filter(([,v])=>v.scope==='public').map(([p])=>p).sort(),[...publicRoutes].sort());
 for(const [path,asset] of routes){
  assert.ok(!path.includes('/_lib/')&&!path.includes('/supabase/')&&!path.includes('/tests/'));
  if(path.startsWith('/excel/')&&path.endsWith('.html')){
   const html=asset.buffer.toString();
   assert.match(html,/__EA_CONTEXT__/);assert.match(html,/data-ea-locked/);
   assert.doesNotMatch(html,/<script src="\.\.\/|VBA_macros\/|href="\.\.\/|excel-offline\.js|offline-entry\.js/);
  }
 }
 assert.match(routes.get('/excel/index.html').buffer.toString(),/Section_7_Study\.html/);
 assert.match(routes.get('/excel/Section_1_Study.html').buffer.toString(),/function save\(\)\{\}/);
 assert.doesNotMatch(routes.get('/excel/Section_1_Study.html').buffer.toString(),/commonplace_excel_preview_v1|localStorage\.getItem/);
 assert.ok(routes.has('/excel/Section_7_Transform.html')&&routes.has('/excel/Section_7_Combine.html'));
 assert.equal(routes.get('/platform/admin/entry.mjs').scope,'admin');
 assert.match(routes.get('/platform/admin/deployment.mjs').buffer.toString(),/"enabled":false/);
 const mutated=structuredClone(bundle);mutated.entries.find(e=>e.route==='/excel/index.html').scope='public';
 assert.throws(()=>validateBundle(mutated),/scope/);
 const corrupted=structuredClone(bundle);corrupted.entries[0].bytes=Buffer.from('wrong').toString('base64');
 assert.throws(()=>validateBundle(corrupted),/integrity/);
 await assert.rejects(()=>buildOnlineBundle({configuration:{...config,project_ref:'wylxvmkcrexwfpjpbhyy'},sourceCommit:fixtureCommit}));
});
test('EA-3 verifier uses only fixed isolated Auth and access RPC and refuses bad issuer, method, identity or access',async()=>{
 const calls=[];let user=a,access={state:'ready',user_id:a,role:'learner',section:'office.excel'},status=200;
 const verifier=makeSupabaseVerifier(config,{transport:async(url,opts)=>{
  calls.push({url,opts});return new Response(JSON.stringify(url.endsWith('/user')?{id:user,is_anonymous:false}:access),{status});
 }});
 const token=fixtureToken();
 assert.equal((await verifier(token)).role,'learner');
 assert.deepEqual(calls.map(x=>x.url),[base+'/auth/v1/user',base+'/rest/v1/rpc/cp_ea_access']);
 for(const c of calls){assert.equal(c.opts.headers.Authorization,'Bearer '+token);assert.equal(c.opts.headers.apikey,config.publishable_key);assert.equal(c.opts.redirect,'error');}
 for(const patch of [{iss:'https://wylxvmkcrexwfpjpbhyy.supabase.co/auth/v1'},{amr:[{method:'password'}]},{exp:1},{is_anonymous:true}]){
  const before=calls.length;assert.equal(await verifier(fixtureToken(a,patch)),null);assert.equal(calls.length,before);
 }
 user=b;assert.equal(await verifier(token),null);user=a;
 access={...access,section:'office.vba'};assert.equal(await verifier(token),null);
 access={state:'unassigned'};assert.equal(await verifier(token),null);
 status=401;assert.equal(await verifier(token),null);status=500;await assert.rejects(()=>verifier(token),/unavailable/);
});
test('EA-3 HTTP gateway denies direct protected URLs, cross-origin POST, stale page and revoked access; exact admin separation',async t=>{
 const bundle=await getBundle(),learner=fixtureToken(a),admin=fixtureToken(b),enabled=new Set([learner,admin]);let count=0;
 const f=await startFixture(bundle,async token=>{count++;return enabled.has(token)?{state:'ready',user_id:token===admin?b:a,role:token===admin?'administrator':'learner',section:'office.excel',expiresAt:Date.now()+300000}:null;});
 t.after(f.close);
 for(const path of ['/excel/index.html','/excel/Section_7_Combine.html','/excel/excel-curriculum.js','/platform/admin/index.html','/platform/admin/studio.mjs']){
  const denied=await f.call(path);assert.equal(denied.status,401);assert.doesNotMatch(denied.text,/CommonplaceExcel|Section_7_Study/);
 }
 for(const path of ['/private-bundle.json','/review.json','/platform/learn/index.html','/Office_work/Excel_study/Section_1_Study.html','/excel/sw.js','/excel/%69ndex.html','/excel/../platform/auth/index.html','/excel//index.html','/excel/index.html?token=anything']){
  assert.equal((await f.call(path)).status,404,path);
 }
 const s=await f.login();
 const loginPage=await f.call('/platform/auth/index.html',{cookie:s.cookie});
 assert.match(loginPage.headers['set-cookie'][0],/; Path=\/; Secure; HttpOnly; SameSite=Strict;/);
 assert.equal((await f.open(s,learner)).status,403); // stale login shell invalidated by new page
 const current=await f.login();
 const wrong=await f.call('/ea/session/open',{method:'POST',cookie:current.cookie,headers:{Origin:'https://wrong.invalid'},body:{challenge:current.challenge,token:learner}});
 assert.equal(wrong.status,403);
 assert.equal((await f.call('/ea/session/open',{method:'POST',cookie:current.cookie,body:{challenge:'wrong',token:learner}})).status,403);
 const opened=await f.open(current,learner);assert.equal(opened.status,200);
 const context=JSON.parse(opened.text).context;assert.match(context,/^[a-f0-9]{64}$/);
 const before=count;
 for(const path of ['/excel/index.html','/excel/Section_7_Combine.html','/excel/excel-curriculum.js']){
  const result=await f.call(path,{cookie:current.cookie});assert.equal(result.status,200);
  assert.match(result.headers['cache-control'],/no-store/);assert.match(result.headers['content-security-policy'],/worker-src 'none'/);
  assert.doesNotMatch(result.headers['content-security-policy'],/script-src[^;]*unsafe-inline/);
  assert.doesNotMatch(result.text,/__EA_CONTEXT__/);
 }
 assert.equal(count,before+3,'fresh authorization for each asset');
 assert.equal((await f.call('/platform/admin/index.html',{cookie:current.cookie})).status,403);
 assert.equal((await f.call('/platform/admin/studio.mjs',{cookie:current.cookie})).status,403);
 assert.equal((await f.call('/excel/index.html',{cookie:current.cookie,headers:{'Sec-Fetch-Site':'cross-site'}})).status,403);
 assert.equal(JSON.parse((await f.call('/ea/session/check',{cookie:current.cookie})).text).context,context);
 enabled.delete(learner);
 assert.equal((await f.call('/excel/excel-curriculum.js',{cookie:current.cookie})).status,401);
 assert.equal((await f.call('/ea/session/check',{cookie:current.cookie})).status,401);
 const s2=await f.login(current.cookie);assert.equal((await f.open(s2,admin)).status,200);
 assert.equal((await f.call('/platform/admin/index.html',{cookie:s2.cookie})).status,200);
 assert.equal((await f.call('/platform/admin/studio.mjs',{cookie:s2.cookie})).status,200);
 assert.equal((await f.call('/excel/index.html',{cookie:current.cookie})).status,401);
 assert.equal((await f.call('/ea/session/close',{method:'POST',cookie:s2.cookie,body:{challenge:s2.challenge}})).status,200);
 assert.equal((await f.call('/platform/admin/index.html',{cookie:s2.cookie})).status,401);
});
test('EA-3 in-flight authorization cannot resurrect an invalidated gateway session',async t=>{
 let release,started;
 const wait=new Promise(r=>{started=r;});
 const token=fixtureToken(),access={state:'ready',user_id:a,role:'learner',section:'office.excel',expiresAt:Date.now()+300000};
 const f=await startFixture(await getBundle(),async()=>{started();await new Promise(r=>{release=r;});return access;});
 t.after(f.close);
 const s=await f.login(),pending=f.open(s,token);await wait;
 await f.call('/ea/session/close',{method:'POST',cookie:s.cookie,body:{challenge:s.challenge}});
 release();assert.equal((await pending).status,401);
 assert.equal((await f.call('/excel/index.html',{cookie:s.cookie})).status,401);
});
test('EA-3 bridge checks verified returned identity and closes on a session change',async()=>{
 const session={access_token:fixtureToken(),user:{id:a}},requests=[];
 const client={auth:{getSession:async()=>({data:{session}})}};
 let answer={state:'ready',user_id:a,role:'learner'};
 const bridge=createDeliveryBridge({client,challenge:'a'.repeat(64),transport:async(url,options)=>{
  requests.push({url,body:JSON.parse(options.body)});
  return new Response(JSON.stringify(url.endsWith('close')?{state:'closed'}:answer),{status:200});
 }});
 await bridge.open('/excel/index.html');assert.equal(requests[0].url,'/ea/session/open');
 assert.equal(requests[0].body.token,session.access_token);
 answer={state:'ready',user_id:b,role:'learner'};
 await assert.rejects(()=>bridge.open('/excel/index.html'),/changed/);
 assert.equal(requests.at(-1).url,'/ea/session/close');
 assert.ok(!Object.hasOwn(requests.at(-1).body,'token'));
});
