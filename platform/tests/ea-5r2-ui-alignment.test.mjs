import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {buildOnlineBundle} from '../excel-online/build.mjs';
import {validateBundle} from '../excel-online/gateway.mjs';
import {CURRICULUM_FIXTURE,ACCOUNT_SCRIPT} from '../acceptance/ea-5r2-curriculum.mjs';
import {createHostedUi} from '../acceptance/ea-5r6-ui.mjs';
import {createHostedRequestCore} from '../acceptance/ea-5r2-request-core.mjs';
const sourceCommit='6bf4773d99af6896a78d2b96c4ebaddfe2175431';
const sha=b=>createHash('sha256').update(b).digest('hex');
const bundle=await buildOnlineBundle({configuration:CURRICULUM_FIXTURE,sourceCommit});
const home=validateBundle(bundle).routes.get('/excel/index.html').buffer;
const ui=createHostedUi(home,sha(home));
const context='f'.repeat(64);
test('EA-5R6 exact compiled homepage, every nonempty seven-section mask, original scripts and illustrations',()=>{
 assert.throws(()=>createHostedUi(home,'0'.repeat(64)));
 assert.throws(()=>ui.index(0,context));
 assert.throws(()=>ui.index(128,context));
 assert.throws(()=>ui.index(1,'not-a-context'));
 const sourceScripts=[...home.toString().matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter(m=>!/\bsrc\s*=/.test(m[1])).map(m=>m[2]);
 for(let mask=1;mask<=127;mask++){
  const {body,hashes}=ui.index(mask,context);
  const permitted=n=>Boolean(mask&(1<<(n-1)));
  const count=Array.from({length:7},(_,i)=>i+1).filter(permitted).length;
  assert.match(body,/<header class="hero">/);
  assert.match(body,/<svg class="hero-art"/);
  assert.ok(body.includes('<strong>'+count+' / 7</strong>'));
  assert.ok(body.includes('<span class="count">'+count+' available</span>'));
  for(const mode of ['learn','practice','workbooks','roadmap'])assert.ok(body.includes('id="mode-'+mode+'"'));
  assert.equal((body.match(/class="lesson(?: ea-locked-card)?" data-section="/g)||[]).length,7);
  for(let n=1;n<=7;n++){
   assert.ok(body.includes('class="lesson'+(permitted(n)?'':' ea-locked-card')+'" data-section="'+n+'"'));
   const links=[...body.matchAll(new RegExp('href="/excel/section-'+n+'/','g'))];
   assert.equal(links.length>0,permitted(n),'mask '+mask+' section '+n);
   for(const match of body.matchAll(new RegExp('<article class="(?:lesson|task) ea-locked-card" data-section="'+n+'"[^>]*>([\\s\\S]*?)</article>','g'))){
    assert.doesNotMatch(match[1],/<a\b|href="\/excel\//);
    assert.match(match[1],/Locked/);
   }
  }
  assert.doesNotMatch(body,/href="Section_|href="(?:\.\.\/|\/platform\/)|offline-entry\.js|excel-offline\.js|VBA_macros|__EA_CONTEXT__/);
  const actual=[...body.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter(m=>!/\bsrc\s*=/.test(m[1])).map(m=>m[2]);
  assert.deepEqual(actual,sourceScripts);
  assert.deepEqual(hashes,sourceScripts.map(s=>"'sha256-"+createHash('sha256').update(s).digest('base64')+"'"));
 }
});
const origin='https://excel-ui-regression.vercel.app';
const issuer='https://accounts.google.com';
const cookies={flow:'__Host-cp_excel_flow',learner:'__Host-cp_excel_learner',admin:'__Host-cp_excel_admin'};
const token='a'.repeat(64),anchor='b'.repeat(64),adminToken='c'.repeat(64);
const learnerCookie=cookies.flow+'='+anchor+'; '+cookies.learner+'='+token;
const adminCookie=cookies.flow+'='+anchor+'; '+cookies.admin+'='+adminToken;
const nav={'Sec-Fetch-Mode':'navigate','Sec-Fetch-Dest':'document','Sec-Fetch-Site':'same-origin'};
test('EA-5R6 document presentation never replaces API authorization, login, logout or cookie checks',async()=>{
 let mask=2,closed=[];
 const scoped={
  has:p=>['/excel/index.html','/excel/section-1/Section_1_Study.html','/excel/section-2/Section_2_Study.html','/excel/_access.js'].includes(p),
  get:(p,m)=>p.includes('/section-1/')&&!(m&1)||p.includes('/section-2/')&&!(m&2)?null:{body:'fixture',type:'text/html; charset=utf-8',hashes:[]}
 };
 const handle=createHostedRequestCore({mode:'hosted-candidate',origin,administrator:{email:'admin@example.invalid',sub:'123'},cookies,
  profile:{issuer,clientId:'fixture',redirectUri:origin+'/auth/callback',authorizationEndpoint:issuer+'/o/oauth2/v2/auth'},
  verify:async()=>{throw Error('Provider calls forbidden');},
  store:{
   learnerSections:async(b,t)=>b===anchor&&t===token?mask:0,
   adminAction:async(b,t)=>({value:b===anchor&&t===adminToken}),
   cancel:async()=>{},
   learnerClose:async t=>{closed.push(['learner',t]);mask=0;},
   adminClose:async t=>{closed.push(['admin',t]);}
  },
  scoped,adminStudio:true,google:true,landingNavigation:true,presentation:ui,
  readShell:p=>p==='/account.js'?{body:ACCOUNT_SCRIPT,type:'text/javascript; charset=utf-8'}:null
 });
 const req=(path,headers={},method='GET')=>handle(new Request(origin+path,{method,headers}));
 for(const [path,role,other] of [['/account','learner','admin'],['/admin/account','admin','learner']]){
  const r=await req(path,nav),body=await r.text();
  assert.equal(r.status,200);assert.equal(r.headers.get('referrer-policy'),'same-origin');
  assert.ok(r.headers.get('content-security-policy').includes('style-src '+ui.styleHash));
  assert.ok(body.includes('action="/auth/'+role+'/start"'));
  assert.ok(body.includes('action="/'+role+'/logout"'));
  assert.ok(!body.includes('action="/auth/'+other+'/start"'));
  assert.ok(!body.includes('action="/'+other+'/logout"'));
  assert.match(body,/Continue with Google/);
 }
 let r=await req('/excel/index.html',nav);
 assert.equal(r.status,401);assert.match(await r.text(),/Sign-in required/);
 r=await req('/excel/index.html',{Cookie:learnerCookie});
 assert.equal(r.status,200);assert.match(await r.text(),/class="hero"/);
 r=await req('/excel/section-1/Section_1_Study.html',{...nav,Cookie:learnerCookie});
 assert.equal(r.status,403);assert.match(await r.text(),/Access unavailable/);
 r=await req('/excel/section-1/Section_1_Study.html',{Cookie:learnerCookie});
 assert.equal(r.status,403);assert.deepEqual(await r.json(),{state:'denied'});
 // Content negotiation cannot turn a denial into delivery. Explicit HTML
 // works with absent or partial Fetch Metadata; conflicting metadata and
 // ordinary JSON clients keep the original machine-readable denial.
 for(const headers of [
  {Accept:'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'},
  {Accept:'text/html','Sec-Fetch-Mode':'navigate'},
  {Accept:'text/html','Sec-Fetch-Dest':'document'}
 ]){
  r=await req('/excel/section-1/Section_1_Study.html',{...headers,Cookie:learnerCookie});
  assert.equal(r.status,403);
  assert.match(r.headers.get('content-type'),/^text\/html/);
  assert.match(await r.text(),/Access unavailable/);
 }
 for(const headers of [
  {Accept:'*/*'},
  {Accept:'application/json'},
  {Accept:'text/html;q=0,application/json'},
  {Accept:'text/html','Sec-Fetch-Mode':'cors'},
  {Accept:'text/html','Sec-Fetch-Dest':'script'}
 ]){
  r=await req('/excel/section-1/Section_1_Study.html',{...headers,Cookie:learnerCookie});
  assert.equal(r.status,403);
  assert.deepEqual(await r.json(),{state:'denied'});
 }
 r=await req('/learner/status',{Accept:'text/html',Cookie:adminCookie});
 assert.equal(r.status,401);assert.deepEqual(await r.json(),{state:'denied'});
 r=await req('/ea/session/check',{Accept:'text/html',Cookie:learnerCookie});
 assert.equal(r.status,200);assert.equal((await r.json()).role,'learner');
 r=await req('/learner/status',{...nav,Cookie:adminCookie});
 assert.equal(r.status,401);assert.deepEqual(await r.json(),{state:'denied'});
 r=await req('/ea/session/check',{...nav,Cookie:learnerCookie});
 assert.equal(r.status,200);assert.equal((await r.json()).role,'learner');
 r=await req('/admin/studio',{...nav,Cookie:learnerCookie});
 assert.equal(r.status,401);assert.match(await r.text(),/href="\/admin\/account"/);
 r=await req('/admin/studio',{...nav,Cookie:adminCookie});
 assert.equal(r.status,200);assert.match(await r.text(),/href="\/admin\/account"/);
 r=await req('/ea-5r6-homepage.html',{...nav,Cookie:learnerCookie});
 assert.equal(r.status,404);assert.deepEqual(await r.json(),{state:'denied'});
 r=await req('/learner/logout',{Accept:'text/html',Origin:'null',Cookie:learnerCookie},'POST');
 assert.equal(r.status,403);assert.deepEqual(closed,[]);
 r=await req('/learner/logout',{Accept:'text/html',Origin:origin,Cookie:learnerCookie},'POST');
 assert.equal(r.status,303);assert.equal(r.headers.get('location'),'/account');
 assert.match(r.headers.get('set-cookie'),/Max-Age=0/);
 assert.deepEqual(closed,[['learner',token]]);
 r=await req('/excel/index.html',{...nav,Cookie:learnerCookie});
 assert.equal(r.status,401);
 r=await req('/admin/logout',{Origin:origin,Cookie:adminCookie},'POST');
 assert.equal(r.status,200);assert.deepEqual(await r.json(),{state:'closed'});
 assert.deepEqual(closed,[['learner',token],['admin',adminToken]]);
 assert.match(ui.failure('learner','unassigned',403),/Access awaiting approval/);
});
