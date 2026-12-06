// EA-4: real disposable EA-2 database + actual private bundle/gateway over
// loopback TLS. Synthetic Google identities/tokens only. No hosted calls.
import assert from 'node:assert/strict';
import {createServer as httpsServer} from 'node:https';
import {request as httpRequest} from 'node:http';
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {randomBytes} from 'node:crypto';
import {chromium} from 'playwright';
import {buildOnlineBundle} from '../excel-online/build.mjs';
import {createGateway,makeDisposableVerifier} from '../excel-online/gateway.mjs';
import {ea5r4HttpsLocalAcceptance} from './ea-5r2-https-local.mjs';

const require=createRequire(import.meta.url);
const lessonTests='../../Office_work/Excel_study/tests/';
const fakeBackend='https://abcdefghijklmnopqrst.supabase.co';
const localBackend='http://127.0.0.1:54321';
const sourceCommit='de5d7c7cea78e0595846318d21a08550a91d37e5';
const listen=server=>new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
const stop=server=>server?.listening?new Promise(resolve=>{server.close(resolve);server.closeAllConnections();}):Promise.resolve();
const must=async(response,status,label)=>assert.equal((await response).status(),status,label);
const contextOf=page=>page.locator('meta[name="cp-ea-context"]').getAttribute('content');
const jwtExpiry=token=>JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString('utf8')).exp;
const unlock=page=>page.waitForFunction(()=>!document.documentElement.hasAttribute('data-ea-locked'),{},{timeout:15000});
const locked=page=>page.waitForFunction(()=>document.documentElement.hasAttribute('data-ea-locked'),{},{timeout:15000});
const cookieName='__Host-cp_ea_session';

export async function ea4CombinedAcceptance({actors,sql,check,anon,fetchLocal,work,rememberSecret}){
 const {owner,a,b,save,rpc,issueFixtureToken}=actors;
 assert.equal(typeof anon,'string');assert.equal(typeof fetchLocal,'function');
 let proxy,gateway,browser,origin,bundle,backendPort,available=true;
 let contextA,contextB,contextOwner;
 const outside=[],errors=[],badRequests=[];
 const verification=makeDisposableVerifier({anon,transport:async(url,options)=>{
  const parsed=new URL(url);
  assert.equal(parsed.origin,localBackend);
  assert.ok(['/auth/v1/user','/rest/v1/rpc/cp_ea_access'].includes(parsed.pathname));
  return fetchLocal(url,options);
 }});
 async function restart(){
  await stop(gateway);
  gateway=createGateway(bundle,{verify:verification});
  await listen(gateway);backendPort=gateway.address().port;
 }
 async function shell(ctx){
  const res=await ctx.request.get(origin+'/platform/auth/index.html?account');
  assert.equal(res.status(),200,'fresh login shell');
  const text=await res.text(),challenge=text.match(/name="cp-ea-challenge" content="([a-f0-9]{64})"/)?.[1];
  assert.ok(challenge,'login challenge missing');
  const cookie=(await ctx.cookies(origin)).find(c=>c.name===cookieName);
  assert.ok(cookie&&cookie.secure&&cookie.httpOnly&&cookie.sameSite==='Strict'&&cookie.path==='/','actual secure host cookie required');
  return {challenge,cookie:cookie.value};
 }
 function post(ctx,path,body,headers={}){
  return ctx.request.post(origin+'/ea/session/'+path,{data:body,headers:{Origin:origin,'Content-Type':'application/json',...headers}});
 }
 async function open(ctx,token,expected=200){
  const s=await shell(ctx);
  const res=await post(ctx,'open',{challenge:s.challenge,token});
  assert.equal(res.status(),expected,'delivery admission');
  return {...s,response:await res.json()};
 }
 async function pageFor(ctx){
  const page=await ctx.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror',error=>errors.push(error.message));
  return page;
 }
 async function makeContext(){
  const ctx=await browser.newContext({viewport:{width:820,height:1180},acceptDownloads:true,ignoreHTTPSErrors:true,serviceWorkers:'block'});
  // The actual protected site is a TLS connection, not fulfilled or rewritten.
  // Only the browser SDK's exact synthetic backend endpoints are relayed to
  // the runner-local service; every other external destination is refused.
  await ctx.route('**/*',async route=>{
   const req=route.request(),u=new URL(req.url());
   if(u.origin===origin){await route.continue();return;}
   if(u.origin!==fakeBackend){outside.push(u.origin);await route.abort();return;}
   const allowed=['/auth/v1/user','/auth/v1/logout','/rest/v1/rpc/cp_ea_access','/rest/v1/rpc/cp_admin_directory','/rest/v1/rpc/cp_admin_signup_status','/rest/v1/rpc/cp_admin_signup_directory','/rest/v1/rpc/cp_admin_save'];
   if(!allowed.includes(u.pathname)){badRequests.push(u.pathname);await route.abort();return;}
   const cors={'access-control-allow-origin':origin,'access-control-allow-methods':'GET, POST, OPTIONS','access-control-allow-headers':'authorization, apikey, content-type, x-client-info, x-supabase-api-version, accept-profile, content-profile, prefer','access-control-expose-headers':'content-type, content-range'};
   if(req.method()==='OPTIONS'){await route.fulfill({status:204,headers:cors,body:''});return;}
   const h=await req.allHeaders(),headers={apikey:anon};
   if(h.authorization)headers.Authorization=h.authorization;
   if(h['content-type'])headers['Content-Type']=h['content-type'];
   if(h['accept-profile'])headers['Accept-Profile']=h['accept-profile'];
   if(h['content-profile'])headers['Content-Profile']=h['content-profile'];
   if(h.prefer)headers.Prefer=h.prefer;
   const res=await fetchLocal(localBackend+u.pathname+u.search,{method:req.method(),headers,...(req.postDataBuffer()?{body:req.postDataBuffer()}: {})});
   await route.fulfill({status:res.status,headers:{...cors,'content-type':res.headers.get('content-type')||'application/json'},body:Buffer.from(await res.arrayBuffer())});
  });
  return ctx;
 }
 async function navigate(page,file){
  await page.goto('about:blank');
  const res=await page.goto(origin+'/excel/'+file,{waitUntil:'load'});
  assert.ok(res?.ok()&&!res.fromServiceWorker(),'authorized protected navigation '+file);
  assert.match(res.headers()['cache-control'],/no-store/);
  await unlock(page);
 }
 async function seedSdk(page,actor,token){
  const user=(await actor.client.auth.getUser(actor.jwt)).data.user;
  assert.equal(user.id,actor.id,'fixture Auth user');
  const refreshToken='fixture-no-real-refresh-'+randomBytes(24).toString('hex');
  rememberSecret(refreshToken);
  await page.goto(origin+'/platform/auth/index.html?account');
  await page.getByText('Use your authorized Google account to continue.').waitFor({state:'visible'});
  await page.evaluate(({token,user,refreshToken,exp})=>{
   localStorage.setItem('cp:commonplace-excel-online-abcdefghijklmnopqrst:auth',JSON.stringify({
    access_token:token,refresh_token:refreshToken,expires_at:exp,expires_in:600,token_type:'bearer',user
   }));
  },{token,user,refreshToken,exp:jwtExpiry(token)});
 }
 const record=label=>console.log('PASS EA-4 '+label.replace(/\boffline\b/g,'protected online'));
 try{
  await check('EA-4 private package, real loopback TLS, and actual EA-2 membership authority',async()=>{
   const key=join(work,'ea4-local.key'),cert=join(work,'ea4-local.crt');
   execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=127.0.0.1','-addext','subjectAltName=IP:127.0.0.1','-keyout',key,'-out',cert],{stdio:'ignore',timeout:15000});
   proxy=httpsServer({key:await readFile(key),cert:await readFile(cert)},(req,res)=>{
    if(!available||!backendPort){res.writeHead(503,{'Cache-Control':'no-store'});res.end('Unavailable');return;}
    const upstream=httpRequest({host:'127.0.0.1',port:backendPort,path:req.url,method:req.method,headers:req.headers},incoming=>{
     res.writeHead(incoming.statusCode,incoming.headers);incoming.pipe(res);
    });
    upstream.setTimeout(15000,()=>upstream.destroy());
    upstream.on('error',()=>{if(!res.headersSent)res.writeHead(503,{'Cache-Control':'no-store'});res.end();});
    req.pipe(upstream);
   });
   await listen(proxy);origin='https://127.0.0.1:'+proxy.address().port;
   const configuration={version:1,environment:'excel-online',origin,project_ref:'abcdefghijklmnopqrst',publishable_key:'sb_publishable_ea4_fixture_only'};
   bundle=await buildOnlineBundle({configuration,sourceCommit});
   assert.equal(bundle.entries.filter(e=>e.scope==='excel'&&e.route.endsWith('.html')).length,15);
   await restart();
   browser=await chromium.launch({headless:true});
   contextA=await makeContext();contextB=await makeContext();contextOwner=await makeContext();
   for(const route of bundle.entries.filter(e=>e.scope!=='public')){
    await must(contextA.request.get(origin+route.route),401,'anonymous direct '+route.route);
   }
   for(const route of ['/private-bundle.json','/review.json','/platform/supabase/migrations/20261124124049_u1_access_foundation.sql','/Office_work/Excel_study/Section_1_Study.html','/platform/learn/index.html','/excel/sw.js','/excel/index.html?token=fixture']){
    await must(contextA.request.get(origin+route),404,'no backing or unrelated route '+route);
   }
   assert.equal((await open(contextA,a.jwt,401)).response.state,'denied','suspended learner denied');
   assert.equal((await open(contextB,b.jwt,401)).response.state,'denied','second suspended learner denied');
   await save(a,'active',['office.excel']);
   const s=await open(contextA,a.jwt);
   assert.equal(s.response.user_id,a.id);assert.equal(s.response.role,'learner');
   await must(post(contextA,'open',{challenge:s.challenge,token:owner.jwt}),403,'one-shot challenge prevents promotion/replacement');
   await must(contextA.request.get(origin+'/platform/admin/index.html'),403,'learner denied administrator page');
   await must(contextA.request.get(origin+'/platform/admin/studio.mjs'),403,'learner denied administrator code');
   assert.equal((await open(contextB,b.jwt,401)).response.state,'denied','B still has no grant');
   const admin=await open(contextOwner,owner.jwt);assert.equal(admin.response.role,'administrator');
   await must(contextOwner.request.get(origin+'/platform/admin/index.html'),200,'owner admin page');
   const direct=await rpc(a,'cp_ea_access');assert.equal(direct.user_id,a.id);
   assert.ok((await a.client.rpc('cp_admin_directory')).error,'raw learner RPC denied');
   await must(contextA.request.get(origin+'/excel/index.html',{headers:{'Sec-Fetch-Site':'cross-site'}}),403,'cross-site delivery denied');
   const wrong=issueFixtureToken(a,{},randomBytes(48).toString('hex'));
   const wrongContext=await makeContext();
   try{await open(wrongContext,wrong,401);await open(wrongContext,issueFixtureToken(a,{iss:fakeBackend+'/auth/v1'}),401);await open(wrongContext,issueFixtureToken(a,{amr:[{method:'password'}]}),401);await open(wrongContext,issueFixtureToken(a,{session_id:b.session}),401);}
   finally{await wrongContext.close();}
  });
  await check('EA-4 actual Admin Studio and login shell over TLS with local signed Auth/RPC',async()=>{
   const adminPage=await pageFor(contextOwner);
   // Seed only the synthetic signed session. No OAuth, refresh secret or
   // response from Google is invented as provider acceptance.
   await seedSdk(adminPage,owner,issueFixtureToken(owner,{exp:Math.floor(Date.now()/1000)+3600}));
   await adminPage.goto(origin+'/platform/auth/index.html?account');
   await adminPage.getByRole('link',{name:'Continue to your workspace'}).waitFor({state:'visible',timeout:15000});
   await adminPage.getByRole('link',{name:'Continue to your workspace'}).click();
   await unlock(adminPage);
   await adminPage.getByRole('heading',{name:'Admin Studio'}).waitFor({state:'visible'});
   await adminPage.getByRole('button',{name:/Signup requests/}).waitFor({state:'visible'});
   await adminPage.getByText('Administrator access verified. Changes take effect when you save.').waitFor({state:'visible'});
   assert.equal(await adminPage.getByRole('button',{name:'Material library'}).count(),0);
   await adminPage.getByRole('button',{name:'Signup requests',exact:true}).click();
   await adminPage.getByRole('status',{name:'Signup availability'}).getByText('Signup paused').waitFor({state:'visible'});
   await adminPage.close();
   const learnerPage=await pageFor(contextA);
   await seedSdk(learnerPage,a,issueFixtureToken(a,{exp:Math.floor(Date.now()/1000)+3600}));
   await learnerPage.goto(origin+'/platform/auth/index.html');
   await learnerPage.waitForURL(origin+'/excel/index.html',{timeout:15000});
   await unlock(learnerPage);
   assert.equal(await learnerPage.locator('#excel-offline').count(),0);
   await learnerPage.close();
  });
  await check('EA-4 all fourteen lessons, practice/quiz and byte-pinned workbook/CSV downloads through real TLS',async()=>{
   // Fresh long-lived signed local fixture avoids an expiry mid-matrix.
   // The gateway still consults live Auth and the actual EA-2 access RPC.
   const token=issueFixtureToken(a,{exp:Math.floor(Date.now()/1000)+3600});
   await open(contextA,token);
   const page=await pageFor(contextA),visited=new Set();
   const root=origin+'/excel/';
   const nav=async file=>{await navigate(page,file);visited.add(file.split('#')[0]);};
   await nav('index.html');
   await page.evaluate(()=>localStorage.setItem('commonplace_excel_preview_v1','ea-4-preserve-existing-personal-preview'));
   const checked=(ok,label)=>{assert.ok(ok,label);record(label);};
   const args={page,root,navigate:nav,check:checked,onlineOnly:true};
   for(const name of ['core','advanced','import','transform','combine','query']){
    await require(lessonTests+'offline-'+name+'.cjs')(args);
   }
   const records=await require(lessonTests+'offline-workbooks.cjs')({...args,offline:false});
   assert.equal(records.length,94);
   assert.equal(new Set(records.map(x=>x.filename)).size,90);
   const pages=bundle.entries.filter(x=>x.scope==='excel'&&x.route.endsWith('.html')).map(x=>x.route.split('/').at(-1));
   assert.ok(pages.every(p=>visited.has(p)),'all protected lesson pages exercised');
   assert.equal(await page.evaluate(()=>localStorage.getItem('commonplace_excel_preview_v1')),'ea-4-preserve-existing-personal-preview');
   assert.equal(await page.evaluate(async()=>navigator.serviceWorker?(await navigator.serviceWorker.getRegistrations()).length:0),0);
   assert.deepEqual(errors,[],'no uncaught lesson script errors');
   assert.deepEqual(outside,[],'no external traffic');
   assert.deepEqual(badRequests,[],'no unapproved backend traffic');
   await page.close();
  });
  await check('EA-4 live grant removal, stale tab A-B-A, session expiry/signout and fail-closed recovery',async()=>{
   const jwtA=issueFixtureToken(a,{exp:Math.floor(Date.now()/1000)+900}),jwtB=issueFixtureToken(b,{exp:Math.floor(Date.now()/1000)+900});
   await save(b,'active',['office.excel']);
   let session=await open(contextA,jwtA);
   const pageA=await pageFor(contextA);await navigate(pageA,'Section_7_Refresh.html#f6d-files');
   const oldContext=await contextOf(pageA);
   await save(a,'suspended',['office.excel']);
   await must(contextA.request.get(origin+'/excel/excel-query-page.js'),401,'unchanged signed A token loses direct asset access');
   let deniedDownloads=0;pageA.on('download',()=>deniedDownloads++);
   if(await pageA.locator('#f6d-file-updated').isVisible())await pageA.locator('#f6d-file-updated').click();
   await locked(pageA);
   await pageA.waitForFunction(()=>document.getElementById('ea-gate-status').textContent.includes('Access is unavailable'));
   assert.equal(deniedDownloads,0,'revoked query-refresh file generator was not triggered');
   await save(a,'active',['office.excel']);
   await must(contextA.request.get(origin+'/excel/index.html'),401,'old delivery session cannot resurrect');
   // Model the SDK's cross-tab identity replacement without manufacturing a Google result.
   await pageA.evaluate(()=>localStorage.removeItem('cp:commonplace-excel-online-abcdefghijklmnopqrst:auth'));
   const bSession=await open(contextA,jwtB);
   assert.notEqual(bSession.response.context,oldContext);
   const pageB=await pageFor(contextA);await navigate(pageB,'index.html');
   assert.equal(await contextOf(pageB),bSession.response.context);
   await pageA.bringToFront();await pageA.evaluate(()=>dispatchEvent(new Event('focus')));await locked(pageA);
   session=await open(contextA,jwtA);
   assert.notEqual(session.response.context,oldContext);
   await pageB.bringToFront();await pageB.evaluate(()=>dispatchEvent(new Event('focus')));await locked(pageB);
   await must(post(contextA,'open',{challenge:bSession.challenge,token:jwtB}),403,'stale login shell denied after A-B-A');
   await must(contextA.request.get(origin+'/excel/index.html'),200,'fresh A can open');
   await save(a,'active',[]);
   await must(contextA.request.get(origin+'/excel/index.html'),401,'removal of exact leaf denies without token refresh');
   await save(a,'active',['office.excel']);
   await open(contextA,jwtA);
   // Signout of the actual local Auth session, without deleting the membership.
   const logout=await fetchLocal(localBackend+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:anon,Authorization:'Bearer '+jwtA}});
   assert.ok(logout.ok,'local Auth logout accepted');
   await must(contextA.request.get(origin+'/excel/index.html'),401,'old JWT after Auth logout denied');
   await open(contextB,jwtB);
   const short=issueFixtureToken(b,{exp:Math.floor(Date.now()/1000)+5});
   await open(contextB,short);
   await new Promise(resolve=>setTimeout(resolve,5300));
   await must(contextB.request.get(origin+'/excel/index.html'),401,'expired signed token denied');
   const current=await open(contextB,jwtB);
   available=false;
   await must(contextB.request.get(origin+'/excel/index.html'),503,'disabled gateway denies even valid session');
   available=true;await restart();
   await must(contextB.request.get(origin+'/excel/index.html'),401,'restart invalidates delivery session');
   await must(post(contextB,'open',{challenge:current.challenge,token:jwtB}),403,'restart cannot recover stale challenge');
   await open(contextB,jwtB);
   await must(contextB.request.get(origin+'/excel/index.html'),200,'fresh session after restart');
   await save(b,'revoked',[]);
   await must(contextB.request.get(origin+'/excel/index.html'),401,'revocation denies subsequent direct requests');
   assert.equal(await sql("select count(*) from public.cp_memberships"),'3');
   assert.equal(await sql("select count(*) from public.cp_study_state"),'0');
   assert.equal(await sql("select count(*) from public.cp_material_versions"),'0');
   assert.equal((await rpc(owner,'cp_admin_signup_status')).status,'paused');
   await pageA.close();await pageB.close();
  });
 }finally{
  if(browser)await browser.close();
  await stop(proxy);await stop(gateway);
 }
 // Reuse the same owned local stack after all original EA-4 checks and browser cleanup.
 await ea5r4HttpsLocalAcceptance({sql,check,anon,fetchLocal,rememberSecret});
}
