// Review-only pure request engine. No listener, credentials, compiler or live transport.
import {createHash,randomBytes} from 'node:crypto';
import {validPackageAccess,projectAssignedAsset} from './ea-5r6b-packages.mjs';
import {projectContentAsset} from './ea-5r6d-content.mjs';
import {validPerformanceCommand,validPerformanceRecord,performanceReceipt,performanceSectionRevision,projectPerformanceAsset,performancePage,PERFORMANCE_BROWSER} from './ea-5r6e-performance.mjs';
import {addOfflineLauncher,validOfflineSnapshot} from './ea-5r6f-offline.mjs';
import {offlinePublicResponse} from './ea-5r6f-offline-browser.mjs';
const token=/^[0-9a-f]{64}$/;
const random=()=>randomBytes(32).toString('hex');
const digest=s=>createHash('sha256').update(s,'utf8').digest('hex');
const pkce=s=>createHash('sha256').update(s,'utf8').digest('base64url');
const mailbox=x=>typeof x==='string'&&x.length<=254&&/^[^@\s]+@[^@\s]+$/.test(x)&&x===x.toLowerCase();
const pageContext=t=>digest('ea5r2-page-context-v1:'+t);
const adminContext=t=>digest('ea5r2-admin-context-v1:'+t);
const studioPage=(context,sectionPermissions,packagesEnabled)=>'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="cp-ea-admin-context" content="'+context+'"><meta name="cp-ea-section-permissions" content="'+(sectionPermissions?'seven':'full-only')+'">'+(packagesEnabled?'<meta name="cp-ea-packages" content="enabled">':'')+'<title>Admin Studio · Excel learner access</title><link rel="stylesheet" href="/admin/studio.css"><script type="module" src="/admin/studio.js"></script></head><body><header class="masthead"><a class="brand" href="/account">C<span>COMMONPLACE</span></a><span class="mode">DISPOSABLE REVIEW</span></header><main><h1>Admin Studio</h1><p class="intro">Restricted Excel learner access · online only</p><div id="restricted-excel-admin"><p role="status">Checking administrator access…</p></div><p><a href="/account">Account / sign out</a></p></main></body></html>';
function cookie(req,name){
 const list=(req.headers.get('cookie')??'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(name+'='));
 if(list.length!==1)return null;
 const v=list[0].slice(name.length+1);
 return token.test(v)?v:null;
}
const hasCookie=(req,name)=>(req.headers.get('cookie')??'').split(';').some(x=>x.trim().startsWith(name+'='));
const setCookie=(name,v,sec)=>name+'='+v+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+sec;
const clear=name=>setCookie(name,'',0);
function reply(status,data,{location,set=[],type,assetHashes,accountIssuer,styleHash}={}){
 const headers=new Headers({'Cache-Control':'private, no-store, max-age=0','Pragma':'no-cache','Vary':'Cookie',
  'Content-Type':type??'application/json; charset=utf-8','Referrer-Policy':'no-referrer',
  'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Cross-Origin-Resource-Policy':'same-origin',
  'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
 if(styleHash)headers.set('Content-Security-Policy',"default-src 'none'; style-src "+styleHash+"; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
 if(assetHashes)headers.set('Content-Security-Policy',"default-src 'none'; script-src 'self' "+assetHashes.join(' ')+"; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
 if(accountIssuer){
  // A no-referrer document policy turns native form POST Origin into null in Chromium.
  // Keep the strict origin check: send referrers only within this origin, never to Google.
  headers.set('Referrer-Policy','same-origin');
  headers.set('Content-Security-Policy',"default-src 'none'; script-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self' "+accountIssuer+(styleHash?"; style-src "+styleHash:""));
 }
 if(location)headers.set('Location',location);
 for(const c of set)headers.append('Set-Cookie',c);
 return new Response(type?data:JSON.stringify(data),{status,headers});
}
const deny=(status=403,set=[])=>reply(status,{state:'denied'},{set});
const post=(req,origin)=>req.method==='POST'&&req.headers.get('origin')===origin&&
 (!req.headers.has('sec-fetch-site')||req.headers.get('sec-fetch-site')==='same-origin');
const read=(req,origin)=>req.method==='GET'&&(!req.headers.has('origin')||req.headers.get('origin')===origin)&&
 !['cross-site','same-site'].includes(req.headers.get('sec-fetch-site'));
async function boundedJSON(req,limit=4096){
 if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers.get('content-type')??''))return null;
 const length=req.headers.get('content-length');
 if(length!==null&&(!/^\d+$/.test(length)||Number(length)>limit))return null;
 if(!req.body)return null;
 const reader=req.body.getReader(),chunks=[];
 let total=0;
 try{
  while(true){
   const {done,value}=await reader.read();if(done)break;
   total+=value.byteLength;
   if(total>limit){await reader.cancel();return null;}
   chunks.push(Buffer.from(value));
  }
  if(length!==null&&Number(length)!==total)return null;
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)));
 }catch{return null;}finally{reader.releaseLock();}
}
// Additional constraints AFTER the trusted adapter verifies the token.
// This synthetic adapter contract is NOT a JWT signature verifier.
function validClaims(c,nonce,now,profile){
 const t=Math.floor(now()/1000);
 return c?.iss===profile.issuer&&c.aud===profile.clientId&&c.nonce===nonce&&c.email_verified===true&&
  mailbox(c.email)&&typeof c.sub==='string'&&c.sub.length>=1&&c.sub.length<=255&&
  Number.isSafeInteger(c.exp)&&c.exp>t&&c.exp<=t+7200&&
  Number.isSafeInteger(c.iat)&&c.iat<=t+60&&c.iat>=t-600&&c.exp>c.iat;
}
// Callback metadata never supplies identity or permission.
function callbackInput(u,google){
 if(u.search.length>8192||u.hash)return null;
 const entries=[...u.searchParams],names=new Set(entries.map(([k])=>k));
 if(entries.length!==names.size||entries.length>8||entries.some(([,v])=>v.length>2048))return null;
 const state=u.searchParams.get('state'),code=u.searchParams.get('code'),error=u.searchParams.get('error');
 if(!token.test(state??'')||(code===null)===(error===null))return null;
 const metadata=google?['scope','authuser','prompt','hd','iss']:[];
 const allowed=new Set(code!==null?['state','code',...metadata]:['state','error','error_description','error_uri',...metadata]);
 if(entries.some(([k])=>!allowed.has(k)))return null;
 const callbackIssuer=u.searchParams.get('iss');
 if(callbackIssuer!==null&&callbackIssuer!=='https://accounts.google.com')return null;
 if(code!==null&&!/^[\x21-\x7e]{1,2048}$/.test(code))return null;
 if(error!==null&&!/^[a-zA-Z0-9_.-]{1,128}$/.test(error))return null;
 return {state,code,cancelled:error!==null};
}
export function createRequestCore(options){
 return requestCore({...options,hosted:false});
}
// Separate hosted boundary; review callers cannot select a real origin.
export function createHostedRequestCore(options){
 if(options?.mode!=='hosted-candidate'||!options.scoped||options.adminStudio!==true||options.google!==true||
  options.profile?.redirectUri!==options.origin+'/auth/callback')throw Error('Hosted configuration required');
 return requestCore({...options,hosted:true});
}
function requestCore({origin,administrator,cookies,profile,verify,store,scoped=null,curriculum=null,adminStudio=false,google=false,readShell,landingNavigation=false,now=Date.now,hosted=false,presentation=null,packagesEnabled=false,workbookReview=null,workbookRuntime=null,contentEnabled=false,performanceEnabled=false,offline=null,imageRuntime=null,originalRuntime=null,offlineV2Review=null}){
 const validOrigin=typeof origin==='string'&&new URL(origin).origin===origin&&origin.startsWith('https://')&&
  (hosted?/^https:\/\/[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.vercel\.app$/.test(origin)&&origin!=='https://commonplace-gamma.vercel.app':origin.endsWith('.example.invalid'));
 if(!validOrigin||typeof verify!=='function'||typeof readShell!=='function')throw Error(hosted?'Exact configured origin required':'Synthetic review origin required');
 if(typeof packagesEnabled!=='boolean'||packagesEnabled&&(!scoped||!adminStudio||typeof store.learnerPackage!=='function'))throw Error('Package configuration required');
 if(workbookReview&&(hosted||!packagesEnabled||typeof workbookReview.handles!=='function'||typeof workbookReview.handle!=='function'))throw Error('Disposable workbook review only');
 if(typeof contentEnabled!=='boolean'||contentEnabled&&(!packagesEnabled||typeof store.learnerContent!=='function'))throw Error('Content configuration required');
 if(typeof performanceEnabled!=='boolean'||performanceEnabled&&(!contentEnabled||typeof store.learnerPerformance!=='function'||typeof scoped.inventory!=='function'))throw Error('Performance configuration required');
 if(offline&&(!performanceEnabled||typeof offline.publicAsset!=='function'||typeof store.learnerOfflineSnapshot!=='function'||typeof store.learnerOfflineSync!=='function'))throw Error('Offline configuration required');
 if(workbookRuntime&&(!packagesEnabled||!performanceEnabled||workbookReview||workbookRuntime.mode!==(hosted?'hosted-candidate':'review-only')||typeof workbookRuntime.handles!=='function'||typeof workbookRuntime.handle!=='function'||typeof store.learnerWorkbook!=='function'))throw Error('Durable workbook configuration required');
 if(imageRuntime&&(!contentEnabled||offline||typeof imageRuntime.handles!=='function'||typeof imageRuntime.handle!=='function'||typeof store.learnerLessonImage!=='function'))throw Error('Online lesson image configuration required');
 if(originalRuntime&&(!performanceEnabled||offline||typeof originalRuntime.handles!=='function'||typeof originalRuntime.handle!=='function'||typeof store.learnerOriginalLearning!=='function'))throw Error('Online original learning configuration required');
 if(offlineV2Review&&(hosted||offline||!performanceEnabled||offlineV2Review.mode!=='review-only'||offlineV2Review.origin!==origin||
  typeof offlineV2Review.manifest!=='function'||typeof offlineV2Review.download!=='function'||typeof offlineV2Review.publicAsset!=='function'||typeof store.learnerOfflineInventory!=='function'||
  typeof store.learnerWorkbook!=='function'||typeof store.learnerLessonImage!=='function'))throw Error('Disposable signed offline v2 review only');
 if(offlineV2Review?.supplementalSync===true&&(offlineV2Review.originalSync!==true||typeof offlineV2Review.syncSupplemental!=='function'||typeof store.learnerOfflineSupplementalSync!=='function'))throw Error('Review-only supplemental synchronization configuration required');
 if(offlineV2Review?.originalSync===true&&(typeof offlineV2Review.syncOriginal!=='function'||typeof store.learnerOfflineOriginalSync!=='function'))throw Error('Review-only original synchronization configuration required');
 if(offlineV2Review?.originalRecovery===true&&(offlineV2Review.originalSync!==true||typeof offlineV2Review.recoverOriginal!=='function'||typeof store.learnerOfflineOriginalRecover!=='function'))throw Error('Review-only original recovery configuration required');
 const workbook=workbookRuntime??workbookReview;
 const revisions=performanceEnabled?Array.from({length:7},(_,i)=>performanceSectionRevision(scoped,i+1)):[];
 const callback=origin+'/auth/callback';
 // Only hosted browser document navigations receive presentation responses.
 // API calls and existing synthetic review contracts retain JSON.
 const ui=hosted?presentation:null;
 // Some browser/proxy integrations omit Fetch Metadata. Explicit HTML
 // negotiation is a presentation fallback only; it never authorizes a read,
 // relaxes Origin/CSRF validation, or exposes a protected asset.
 const documentNavigation=req=>{
  const mode=req.headers.get('sec-fetch-mode'),dest=req.headers.get('sec-fetch-dest');
  if(mode==='navigate'&&dest==='document')return true;
  if(mode!==null&&mode!=='navigate'||dest!==null&&dest!=='document')return false;
  return (req.headers.get('accept')??'').split(',').some(entry=>{
   const [media,...parameters]=entry.split(';').map(part=>part.trim().toLowerCase());
   return media==='text/html'&&parameters.every(part=>{
    if(!/^q\s*=/.test(part))return true;
    const quality=Number(part.slice(part.indexOf('=')+1));
    return quality>0&&quality<=1;
   });
  });
 };
 const pageFailure=(req,status,role='learner',state='denied')=>ui&&documentNavigation(req)?
  reply(status,ui.failure(role,state,status),{type:'text/html; charset=utf-8',styleHash:ui.styleHash}):reply(status,{state});
 const learnerFailure=(req,path,status)=>path==='/excel/index.html'||scoped?.has(path)&&path.endsWith('.html')?
  pageFailure(req,status):deny(status);
 // Browsers can retain cross-site fetch metadata through Google's redirect.
 // Permit only a top-level document landing, never a cross-origin asset/API
 // request or mutation. Cookies and current server authorization still apply.
 const pageRead=(req,path)=>read(req,origin)||(landingNavigation&&req.method==='GET'&&
  !req.headers.has('origin')&&req.headers.get('sec-fetch-mode')==='navigate'&&
  req.headers.get('sec-fetch-dest')==='document'&&['/account','/admin/studio','/excel/index.html',...(ui?['/admin/account']:[])].includes(path));
 const cancel=async req=>{const b=cookie(req,cookies.flow);if(b)await store.cancel(b);};
 const close=async(req,p)=>{
  const t=cookie(req,cookies[p]);if(t)await (p==='learner'?store.learnerClose(t):store.adminClose(t));
 };
 // Establish a browser anchor before starting OAuth. Subsequent login,
 // callback and logout responses never replace or clear the anchor.
 function context(req){
  if(!post(req,origin))return deny();
  if(cookie(req,cookies.flow))return reply(200,{state:'context'});
  if(hasCookie(req,cookies.flow))return deny();
  return reply(200,{state:'context'},{set:[setCookie(cookies.flow,random(),7200)]});
 }
 async function start(req,p){
  if(!post(req,origin))return deny();
  const b=cookie(req,cookies.flow);
  if(!b)return deny();
  await close(req,p);
  const s=random(),n=random(),v=random();
  if(await store.begin(s,b,n,v,p)!==true)return reply(503,{state:'unavailable'});
  const u=new URL(profile.authorizationEndpoint);
  for(const [k,x] of Object.entries({client_id:profile.clientId,redirect_uri:callback,response_type:'code',scope:'openid email',
    state:s,nonce:n,code_challenge:pkce(v),code_challenge_method:'S256',prompt:'select_account'}))u.searchParams.set(k,x);
  return reply(303,{state:'redirect'},{location:u.href,set:[clear(cookies[p])]});
 }
 async function finish(req,u){
  const b=cookie(req,cookies.flow),input=callbackInput(u,google);
  if(req.method!=='GET'||!b||!input)return pageFailure(req,403);
  const {state:s,code,cancelled}=input;
  const flow=await store.consume(s,b);
  if(!flow||!token.test(flow.nonce??'')||!token.test(flow.verifier??'')||!['learner','admin'].includes(flow.purpose))
   return pageFailure(req,403);
  const abandon=async()=>{await store.abandon(s,b);return pageFailure(req,403,flow.purpose);};
  if(cancelled)return await abandon();
  let claims;
  try{claims=await verify({code,codeVerifier:flow.verifier,nonce:flow.nonce,redirectUri:callback,clientId:profile.clientId});}
  catch{await store.abandon(s,b);return pageFailure(req,503,flow.purpose,'unavailable');}
  if(!validClaims(claims,flow.nonce,now,profile))return await abandon();
  const t=random(),p=flow.purpose;
  if(p==='admin'){
   if(claims.email!==administrator.email||claims.sub!==administrator.sub)return await abandon();
   if(await store.adminLogin(s,b,t)!==true)return await abandon();
  }else{
   if(claims.sub===administrator.sub||claims.email===administrator.email)return await abandon();
   const result=await store.learnerLogin(s,b,claims.email,claims.sub,t);
   if(result==='unassigned')return pageFailure(req,403,'learner','unassigned');
   if(result!=='ready')return await abandon();
  }
  return reply(303,{state:'ready'},{location:p==='admin'?(adminStudio?'/admin/studio':'/admin/directory'):'/excel/index.html',
   set:[setCookie(cookies[p],t,p==='admin'?900:3600)]});
 }
 const paths=Object.freeze({'/admin/directory':'directory','/admin/prepare':'prepare','/admin/complete':'complete',
  '/admin/window':'window','/admin/review':'review',...(scoped?{'/admin/sections':'sections'}:{'/admin/access':'access'}),...(adminStudio?{'/admin/studio/check':'studioCheck','/admin/studio/snapshot':'studioSnapshot'}:{}),...(packagesEnabled?{'/admin/packages':'packageSnapshot','/admin/packages/publish':'packagePublish','/admin/packages/assign':'packageAssign','/admin/learner-access':'preauthManage','/admin/learner-access/history':'preauthHistory'}:{}),...(contentEnabled?{'/admin/content':'contentSnapshot','/admin/content/save':'contentSave','/admin/content/transition':'contentTransition'}:{}),...(performanceEnabled?{'/admin/performance':'adminPerformance'}:{}),...(originalRuntime?{'/admin/original-learning':'adminOriginalLearning'}:{})});
 return async function handle(req){
  try{
   const u=new URL(req.url),path=u.pathname;
   if(u.origin!==origin||req.headers.has('host')&&req.headers.get('host')!==new URL(origin).host)return deny(421);
   if(path==='/auth/callback')return await finish(req,u);
   if(hosted&&path==='/'&&req.method==='GET'&&!u.search&&!u.hash)return reply(303,{state:'account'},{location:'/account'});
   if(u.search||u.hash)return deny(404);
   if(path.startsWith('/saved-study-v2/')){
    const asset=offlineV2Review?.publicAsset(path);
    return req.method==='GET'&&asset&&!req.headers.has('range')?offlinePublicResponse(asset):deny(404);
   }
   if(path==='/learner/offline/v2/original-sync'){
    if(offlineV2Review?.originalSync!==true)return deny(404);
    const b=cookie(req,cookies.flow),t=cookie(req,cookies.learner);
    if(!b||!t||req.headers.has('range'))return deny(401);
    if(!post(req,origin)||req.headers.get('x-cp-learner-context')!==pageContext(t))return deny();
    const data=await boundedJSON(req,307200);if(!data)return deny(400);
    const result=await offlineV2Review.syncOriginal(store,b,t,data);
    if(result.state==='ok')return reply(200,result);
    if(result.state==='conflict')return reply(409,result);
    return deny(({invalid:400,denied:403,unavailable:503})[result.state]??503);
   }
   if(path==='/learner/offline/v2/original-recover'){
    if(offlineV2Review?.originalRecovery!==true)return deny(404);
    const b=cookie(req,cookies.flow),t=cookie(req,cookies.learner);
    if(!b||!t||req.headers.has('range'))return deny(401);
    if(!post(req,origin)||req.headers.get('x-cp-learner-context')!==pageContext(t))return deny();
    const data=await boundedJSON(req);if(!data)return deny(400);
    const result=await offlineV2Review.recoverOriginal(store,b,t,data);
    if(result.state==='ok')return reply(200,result);
    if(result.state==='conflict')return reply(409,result);
    return deny(({invalid:400,denied:403,unavailable:503})[result.state]??503);
   }
   if(path==='/learner/offline/v2/supplemental-sync'){
    if(offlineV2Review?.supplementalSync!==true)return deny(404);
    const b=cookie(req,cookies.flow),t=cookie(req,cookies.learner);
    if(!b||!t||req.headers.has('range'))return deny(401);
    if(!post(req,origin)||req.headers.get('x-cp-learner-context')!==pageContext(t))return deny();
    const data=await boundedJSON(req);if(!data)return deny(400);
    const result=await offlineV2Review.syncSupplemental(store,b,t,data);
    if(result.state==='ok')return reply(200,result);
    if(result.state==='conflict')return reply(409,result);
    return deny(({invalid:400,denied:403,unavailable:503})[result.state]??503);
   }
   // No production route, v1 fallback or manifest/proof in a URL.
   if(path.startsWith('/learner/offline/v2/')){
    if(!offlineV2Review||!['/learner/offline/v2/manifest','/learner/offline/v2/item'].includes(path))return deny(404);
    const b=cookie(req,cookies.flow),t=cookie(req,cookies.learner);
    if(!b||!t||req.headers.has('range'))return deny(401);
    if(!post(req,origin)||req.headers.get('x-cp-learner-context')!==pageContext(t))return deny();
    const data=await boundedJSON(req);
    if(!data||typeof data!=='object'||Array.isArray(data))return deny(400);
    const manifest=path.endsWith('/manifest');
    if(manifest&&Object.keys(data).length)return deny(400);
    const result=manifest?await offlineV2Review.manifest(store,b,t):await offlineV2Review.download(store,b,t,data);
    if(result.state==='ok')return manifest?reply(200,{state:'ok',value:result.value}):reply(200,result.bytes,{type:'application/octet-stream'});
    return deny(({invalid:400,denied:403,conflict:409,capacity:413,unavailable:503})[result.state]??503);
   }
   if(offline&&path.startsWith('/saved-study/')){
    const asset=offline.publicAsset(path);
    return req.method==='GET'&&asset&&!req.headers.has('range')?offlinePublicResponse(asset):deny(404);
   }
   if(offline&&(path==='/learner/offline/manifest'||path==='/learner/offline/sync'||path.startsWith('/learner/offline/lesson/'))){
    const b=cookie(req,cookies.flow),t=cookie(req,cookies.learner);
    if(!b||!t||req.headers.has('range'))return deny(401);
    if(req.headers.get('x-cp-learner-context')!==pageContext(t))return deny();
    const target=/^\/learner\/offline\/lesson\/section-([1-7])\/([^/]+\.html)$/.exec(path);
    if(target){
     if(!read(req,origin))return deny();
     const snapshot=await store.learnerOfflineSnapshot(b,t);
     if(snapshot===null)return deny(401);
     if(!validOfflineSnapshot(snapshot))return deny(503);
     const packet=offline.lesson(snapshot,Number(target[1]),target[2]);
     return packet?reply(200,packet.bytes,{type:'application/octet-stream'}):deny();
    }
    if(!post(req,origin))return deny();
    const data=await boundedJSON(req);if(!data||typeof data!=='object'||Array.isArray(data))return deny(400);
    if(path==='/learner/offline/manifest'){
     if(Object.keys(data).length)return deny(400);
     const snapshot=await store.learnerOfflineSnapshot(b,t);
     if(snapshot===null)return deny(401);
     if(!validOfflineSnapshot(snapshot))return deny(503);
     return reply(200,{state:'ok',value:offline.manifest(snapshot)});
    }
    if(path==='/learner/offline/sync'){
     const result=await offline.sync(store,b,t,data);
     return result.state==='ok'?reply(200,result):deny(result.state==='invalid'?400:result.state==='conflict'?409:403);
    }
    return deny(404);
   }
   if(originalRuntime?.handles(path)){
    const b=cookie(req,cookies.flow),a=cookie(req,cookies.admin),t=cookie(req,cookies.learner);
    return await originalRuntime.handle(req,path,{
     originalLearning:q=>b&&t?store.learnerOriginalLearning(b,t,q):null,
     learnerContextValid:!!(b&&t&&req.headers.get('x-cp-learner-context')===pageContext(t)),
     readAllowed:read(req,origin),postAllowed:post(req,origin),
     adminCheck:async()=>{const r=b&&a?await store.adminAction(b,a,'studioCheck',{}):null;return r?.allowed===true&&r.value===true;}
    });
   }
   if(imageRuntime?.handles(path)){
    const b=cookie(req,cookies.flow),a=cookie(req,cookies.admin),t=cookie(req,cookies.learner);
    return await imageRuntime.handle(req,path,{
     adminImage:q=>b&&a?store.adminAction(b,a,'adminLessonImage',q):null,
     learnerImage:q=>b&&t?store.learnerLessonImage(b,t,q):null,
     adminContextValid:!!(b&&a&&req.headers.get('x-cp-admin-context')===adminContext(a)),
     readAllowed:read(req,origin),postAllowed:post(req,origin),
     adminCheck:async()=>{const r=b&&a?await store.adminAction(b,a,'studioCheck',{}):null;return r?.allowed===true&&r.value===true;}
    });
   }
   if(workbook?.handles(path)){
    const b=cookie(req,cookies.flow),a=cookie(req,cookies.admin),t=cookie(req,cookies.learner);
    const check=async(op)=>b&&a?(await store.adminAction(b,a,op,{})):null;
    return await workbook.handle(req,path,{
     adminWorkbook:q=>b&&a?store.adminAction(b,a,'adminWorkbook',q):null,
     learnerWorkbook:q=>b&&t?store.learnerWorkbook(b,t,q):null,
     adminSubmission:q=>b&&a?store.adminAction(b,a,'adminSubmission',q):null,
     learnerSubmission:q=>b&&t?store.learnerSubmission(b,t,q):null,
     learnerContext:t?pageContext(t):null,learnerContextValid:!!(b&&t&&req.headers.get('x-cp-learner-context')===pageContext(t)),
     anchor:b,learnerToken:t,adminContextValid:!!(b&&a&&req.headers.get('x-cp-admin-context')===adminContext(a)),
     readAllowed:read(req,origin),postAllowed:post(req,origin),
     adminCheck:async()=>{const r=await check('studioCheck');return r?.allowed===true&&r.value===true;},
     packageSnapshot:async()=>{const r=await check('packageSnapshot');return r?.allowed===true?r.value:null;},
     studioSnapshot:async()=>{const r=await check('studioSnapshot');return r?.allowed===true?r.value:null;},
     learnerPackage:async()=>b&&t?await store.learnerPackage(b,t):null
    });
   }
   if(ui&&(path==='/account'||path==='/admin/account')){
    if(!pageRead(req,path))return deny();
    const asset=ui.account(path==='/admin/account'?'admin':'learner');
    const body=offline?String(asset.body).replace('</head>','<script src="/saved-study/lock.js" defer></script></head>'):asset.body;
    return reply(200,body,{type:asset.type,accountIssuer:profile.issuer,styleHash:ui.styleHash});
   }
   if(path==='/account'||path==='/account.js'){
    if(!pageRead(req,path))return deny();
    const asset=readShell(path);if(!asset)return deny(404);
    const body=path==='/account'&&(offline||offlineV2Review)?String(asset.body).replace('</head>','<script src="'+(offlineV2Review?'/saved-study-v2/lock.js':'/saved-study/lock.js')+'" defer></script></head>'):asset.body;
    return reply(200,body,{type:asset.type,...(path==='/account'?{accountIssuer:profile.issuer}:{})});
   }
   if(path==='/auth/context')return context(req);
   if(path==='/auth/learner/start')return await start(req,'learner');
   if(path==='/auth/admin/start')return await start(req,'admin');
   if(path==='/learner/logout'||path==='/admin/logout'){
    if(!post(req,origin))return deny();
    const p=path.startsWith('/admin/')?'admin':'learner';
    await cancel(req);await close(req,p);
    if(ui&&documentNavigation(req))return reply(303,{state:'closed'},{location:ui.loginPath(p),set:[clear(cookies[p])]});
    return reply(200,{state:'closed'},{set:[clear(cookies[p])]});
   }
   if(performanceEnabled&&['/learner/performance','/learner/performance.js','/learner/performance/data'].includes(path)){
    const b=cookie(req,cookies.flow),t=cookie(req,cookies.learner);
    if(!b||!t||req.headers.has('range'))return deny(401);
    if(path==='/learner/performance/data'){
     if(!post(req,origin)||req.headers.get('x-cp-learner-context')!==pageContext(t))return deny();
     const q=await boundedJSON(req);if(!validPerformanceCommand(q))return deny(400);
     if(validPerformanceRecord(q)&&(q.pageRevision!==revisions[q.section-1]||!scoped.has('/excel/section-'+q.section+'/'+q.lesson)))return deny(409);
     const value=await store.learnerPerformance(b,t,q);
     if(value===null)return deny(403);
     if(validPerformanceRecord(q)&&(!performanceReceipt(value)||value.eventId!==q.eventId))return deny(503);
     return reply(200,{state:'ok',value});
    }
    if(!read(req,origin)||!validPackageAccess(await store.learnerPackage(b,t)))return deny(401);
    return path.endsWith('.js')?reply(200,PERFORMANCE_BROWSER,{type:'text/javascript; charset=utf-8'}):
     reply(200,originalRuntime?originalRuntime.projectPerformance(performancePage(pageContext(t))):performancePage(pageContext(t)),{type:'text/html; charset=utf-8',assetHashes:[]});
   }
   if(path==='/excel/index.html'||path==='/learner/status'||path==='/ea/session/check'||curriculum?.has(path)||scoped?.has(path)){
    if(!pageRead(req,path)||req.headers.has('range'))return learnerFailure(req,path,403);
    const b=cookie(req,cookies.flow),t=cookie(req,cookies.learner);
    if(!b||!t)return learnerFailure(req,path,401);
    const packageAccess=packagesEnabled?await store.learnerPackage(b,t):null;
    if(packagesEnabled&&!validPackageAccess(packageAccess))return learnerFailure(req,path,401);
    const mask=packagesEnabled?packageAccess.mask:scoped?await store.learnerSections(b,t):await store.learnerCheck(b,t)===true?127:0;
    if(!Number.isInteger(mask)||mask<1||mask>127)return learnerFailure(req,path,401);
    if(path==='/learner/status')return reply(200,{state:'ready',section:'office.excel',...(scoped?{sectionMask:mask}:{})});
    if(path==='/ea/session/check')return reply(200,{state:'ready',role:'learner',context:pageContext(t)});
    if(scoped){
     const authorized=scoped.get(path,mask,pageContext(t));
     if(!authorized)return learnerFailure(req,path,403);
     const base=ui?(path==='/excel/index.html'?ui.index(mask,pageContext(t)):ui.lessonAsset(path,authorized)):authorized;
     let asset=packagesEnabled?projectAssignedAsset(path,base,packageAccess):base;
     const lesson=contentEnabled?/^\/excel\/section-([1-7])\/([^/]+\.html)$/.exec(path):null;
     if(lesson){
      const records=await store.learnerContent(b,t,Number(lesson[1]),lesson[2]);
      if(records===null)return learnerFailure(req,path,401);
      const images=imageRuntime?await store.learnerLessonImage(b,t,{op:'list',section:Number(lesson[1]),lesson:lesson[2]}):[];
      if(images===null)return learnerFailure(req,path,401);
      asset=projectContentAsset(path,asset,records,packageAccess,{performance:performanceEnabled,images});
     }
     if(performanceEnabled&&path.endsWith('.html'))asset=projectPerformanceAsset(path,asset,lesson?revisions[Number(lesson[1])-1]:null);
     if(originalRuntime&&path.endsWith('.html'))asset=originalRuntime.projectLesson(path,asset,packageAccess);
     if(offline&&path==='/excel/index.html')asset=addOfflineLauncher(asset);
     if(offlineV2Review&&path.endsWith('.html')){
      asset={...asset,body:String(asset.body).replace('</head>','<script src="/saved-study-v2/lock.js" defer></script></head>')};
      if(path==='/excel/index.html')asset={...asset,body:String(asset.body).replace(/<main\b[^>]*>/i,m=>m+'<p class="ea-assigned-package"><a href="/saved-study-v2/">Study offline / Resume download</a></p>')};
     }
     if(workbook&&path.endsWith('.html')){
      const n=/^\/excel\/section-([1-7])\//.exec(path);
      const link='<p class="ea-assigned-package"><a href="/learner/workbooks'+(n?'/section-'+n[1]:'')+'">Assigned workbooks</a></p>';
      asset.body=String(asset.body).replace(/<main\b[^>]*>/i,m=>m+link);
     }
     return reply(200,asset.body,{type:asset.type,assetHashes:asset.hashes});
    }
    if(curriculum){
     const asset=curriculum.get(path,pageContext(t));
     if(!asset)return deny(404);
     return reply(200,asset.body,{type:asset.type,assetHashes:asset.hashes});
    }
    return reply(200,'<!doctype html><title>Disposable Excel proof</title><h1>Excel Study fixture</h1>',{type:'text/html; charset=utf-8'});
   }
   if(adminStudio&&(path==='/admin/studio'||['/admin/studio.js','/admin/studio.css'].includes(path))){
    if(!pageRead(req,path)||req.headers.has('range'))return deny();
    const b=cookie(req,cookies.flow),t=cookie(req,cookies.admin);
    if(!b||!t||(await store.adminAction(b,t,'studioCheck',{})).value!==true)return path==='/admin/studio'?pageFailure(req,401,'admin'):deny(401);
    if(path==='/admin/studio'){
     let body=studioPage(adminContext(t),!!scoped,packagesEnabled);
     if(performanceEnabled)body=body.replace('</head>','<meta name="cp-ea-performance" content="enabled"></head>');
     if(originalRuntime)body=body.replace('</head>','<meta name="cp-ea-original-learning" content="enabled"></head>');
     if(contentEnabled)body=body.replace('</head>','<meta name="cp-ea-content" content="enabled"></head>');
     if(workbook)body=body.replace('</head>','<meta name="cp-ea-workbooks" content="'+(workbookRuntime?'enabled':'review')+'"></head>');
     if(imageRuntime)body=body.replace('</head>','<meta name="cp-ea-images" content="enabled"></head>');
     if(workbookRuntime?.submissions)body=body.replace('</head>','<meta name="cp-ea-submissions" content="enabled"></head>');
     if(hosted)body=body.replace('DISPOSABLE REVIEW','ONLINE ONLY');
     if(ui)body=body.replaceAll('href="/account"','href="/admin/account"');
     return reply(200,body,{type:'text/html; charset=utf-8',assetHashes:[]});
    }
    const asset=readShell(path);if(!asset)return deny(404);
    return reply(200,asset.body,{type:asset.type});
   }
   if(Object.hasOwn(paths,path)){
    const op=paths[path],b=cookie(req,cookies.flow),t=cookie(req,cookies.admin);
    if(!b||!t)return deny(401);
    // A stale administrator page may not act with a replacement session's cookies.
    if(adminStudio&&req.headers.get('x-cp-admin-context')!==adminContext(t))return deny(401);
    const reading=['directory','studioCheck','studioSnapshot','packageSnapshot','contentSnapshot'].includes(op);
    if(reading?!read(req,origin):!post(req,origin))return deny();
    const data=reading?{}:await boundedJSON(req);
    if(data===null)return deny(400);
    const r=await store.adminAction(b,t,op,data);
    if(r.invalid)return deny(400);
    if(!r.allowed)return deny(401);
    if(op==='adminOriginalLearning'&&!originalRuntime.validAdmin(data.memberId,data.query,r.value))return deny(503);
    return reply(200,{state:'ok',value:r.value});
   }
   return deny(404);
  }catch{return reply(503,{state:'unavailable'});}
 };
}
