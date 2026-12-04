// Disposable shared-project HTTP boundary, not a deployable gateway.
// No live target, listener, network exchange, real provider identity or credential.
import {createHash,randomBytes} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {GOOGLE_FIXTURE,createGoogleFixtureVerifier} from './ea-5r2-google-oidc.mjs';
import {createFixtureCurriculum,ACCOUNT_PAGE,ACCOUNT_SCRIPT} from './ea-5r2-curriculum.mjs';
import {isFixtureSectionCurriculum} from './ea-5r2-section-runtime.mjs';
import {PREPARED_ROLES,PREPARED_SCHEMA} from './ea-5r2-private-schema.mjs';
export const FIXTURE=Object.freeze({
 origin:'https://commonplace-fixture.example.invalid',
 issuer:'https://accounts.example.invalid',
 clientId:'ea5r2-disposable-client',
 administrator:Object.freeze({email:'owner@example.invalid',sub:'fixture-owner-subject'}),
 cookies:Object.freeze({flow:'__Host-cp_ea5r2_flow',learner:'__Host-cp_ea5r2_learner',admin:'__Host-cp_ea5r2_admin'})
});
const {origin,issuer,clientId,administrator,cookies}=FIXTURE;
const callback=origin+'/auth/callback';
const syntheticProfile=Object.freeze({issuer,clientId,authorizationEndpoint:issuer+'/o/oauth2/v2/auth'});
const pageContext=t=>digest('ea5r2-page-context-v1:'+t);
const adminContext=t=>digest('ea5r2-admin-context-v1:'+t);
// Fixed repository-only files; never resolve a URL into a filesystem path.
const studioRoutes=Object.freeze({
 '/admin/studio.js':Object.freeze({file:new URL('../admin/restricted-excel.mjs',import.meta.url),type:'text/javascript; charset=utf-8'}),
 '/admin/studio.css':Object.freeze({file:new URL('../admin/studio.css',import.meta.url),type:'text/css; charset=utf-8'})
});
const studioPage=(context,sectionPermissions)=>'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="cp-ea-admin-context" content="'+context+'"><meta name="cp-ea-section-permissions" content="'+(sectionPermissions?'seven':'full-only')+'"><title>Admin Studio · Excel learner access</title><link rel="stylesheet" href="/admin/studio.css"><script type="module" src="/admin/studio.js"></script></head><body><header class="masthead"><a class="brand" href="/account">C<span>COMMONPLACE</span></a><span class="mode">DISPOSABLE REVIEW</span></header><main><h1>Admin Studio</h1><p class="intro">Restricted Excel learner access · online only</p><div id="restricted-excel-admin"><p role="status">Checking administrator access…</p></div><p><a href="/account">Account / sign out</a></p></main></body></html>';
const token=/^[0-9a-f]{64}$/;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const random=()=>randomBytes(32).toString('hex');
const digest=s=>createHash('sha256').update(s,'utf8').digest('hex');
const pkce=s=>createHash('sha256').update(s,'utf8').digest('base64url');
const keys=(x,k)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const mailbox=x=>typeof x==='string'&&x.length<=254&&/^[^@\s]+@[^@\s]+$/.test(x)&&x===x.toLowerCase();
const revision=x=>Number.isInteger(x)&&x>=1&&x<=2147483647;
const id=x=>typeof x==='string'&&uuid.test(x);
export const FIXTURE_ROLES=Object.freeze({admission:'ea_c1_admission',delivery:'ea_c1_delivery',admin:'ea_c1_admin'});
const actions=Object.freeze({
 directory:{sql:'select ea_c1.directory() value',args:d=>keys(d,[])?[]:null},
 studioCheck:{sql:'select true value',args:d=>keys(d,[])?[]:null},
 studioSnapshot:{sql:'select ea_c1.studio_snapshot() value',args:d=>keys(d,[])?[]:null},
 prepare:{sql:'select ea_c1.prepare_signup($1::text) value',args:d=>keys(d,['email'])&&mailbox(d.email)?[d.email]:null},
 complete:{sql:'select ea_c1.complete_reviewed_signup($1::uuid,$2::integer) value',args:d=>keys(d,['id','revision'])&&id(d.id)&&revision(d.revision)?[d.id,d.revision]:null},
 review:{sql:'select ea_c1.review_signup($1::uuid,$2::integer,$3::text) value',args:d=>keys(d,['id','revision','decision'])&&id(d.id)&&revision(d.revision)&&['withdraw','renew'].includes(d.decision)?[d.id,d.revision,d.decision]:null},
 sections:{sql:'select ea_c1.save_sections($1::uuid,$2::integer,$3::text,$4::integer) value',args:d=>keys(d,['id','revision','status','mask'])&&id(d.id)&&revision(d.revision)&&['active','suspended','revoked'].includes(d.status)&&Number.isInteger(d.mask)&&d.mask>=0&&d.mask<=127&&(d.status==='active'||d.mask===0)?[d.id,d.revision,d.status,d.mask]:null},
 window:{sql:'select ea_c1.signup_window($1::integer) value',args:d=>keys(d,['minutes'])&&Number.isInteger(d.minutes)&&d.minutes>=0&&d.minutes<=15?[d.minutes]:null},
 access:{sql:'select ea_c1.save_sections($1::uuid,$2::integer,$3::text,$4::integer) value',args:d=>keys(d,['id','revision','status','section'])&&id(d.id)&&revision(d.revision)&&
  ['active','suspended','revoked'].includes(d.status)&&(d.section===null||d.status==='active'&&d.section==='office.excel')?[d.id,d.revision,d.status,d.section==='office.excel'?127:0]:null}
});
async function value(c,sql,args=[]){
 const r=await c.query(sql,args);
 if(!Array.isArray(r?.rows)||r.rows.length!==1||!Object.hasOwn(r.rows[0],'value'))throw Error('Fixture result mismatch');
 return r.rows[0].value;
}
// Fixed SQL and separate capability transports. Only disposable runners may
// supply this transaction adapter; SET LOCAL ROLE is not a live login proof.
export function createFixtureStore({mode,transaction}){
 if(mode!=='disposable-only'||typeof transaction!=='function')throw Error('Disposable store required');
 return createCapabilityStore(transaction,FIXTURE_ROLES,'ea_c1');
}
// Same fixed operations, distinct candidate namespace and independently held roles.
// No driver, connection string or environment lookup is available in this store.
export function createPreparedStore({mode,transaction}){
 if(mode!=='review-only'||typeof transaction!=='function')throw Error('Review store required');
 return createCapabilityStore(transaction,PREPARED_ROLES,PREPARED_SCHEMA);
}
function createCapabilityStore(transaction,roles,namespace){
 const scopedValue=(c,sql,args)=>value(c,sql.replaceAll('ea_c1.',namespace+'.'),args);
 const run=(role,sql,args)=>transaction(roles[role],c=>scopedValue(c,sql,args));
 return Object.freeze({
  begin:(s,b,n,v,p)=>run('admission','select ea_c1.flow_start($1::text,$2::text,$3::text,$4::text,$5::text) value',[digest(s),digest(b),n,v,p]),
  consume:(s,b)=>run('admission','select ea_c1.flow_take($1::text,$2::text) value',[digest(s),digest(b)]),
  cancel:b=>run('admission','select ea_c1.flow_cancel($1::text) value',[digest(b)]),
  abandon:(s,b)=>run('admission','select ea_c1.flow_abandon($1::text,$2::text) value',[digest(s),digest(b)]),
  learnerLogin:(s,b,e,sub,t)=>run('admission','select ea_c1.flow_finish_learner($1::text,$2::text,$3::text,$4::text,$5::text) value',[digest(s),digest(b),e,sub,digest(t)]),
  learnerCheck:(b,t)=>run('delivery','select ea_c1.http_learner_check($1::text,$2::text) value',[digest(b),digest(t)]),
  learnerSections:(b,t)=>run('delivery','select ea_c1.http_learner_sections($1::text,$2::text) value',[digest(b),digest(t)]),
  learnerClose:t=>run('delivery','select ea_c1.close_session($1::text) value',[digest(t)]),
  adminLogin:(s,b,t)=>run('admin','select ea_c1.flow_finish_admin($1::text,$2::text,$3::text) value',[digest(s),digest(b),digest(t)]),
  adminClose:t=>run('admin','select ea_c1.admin_close($1::text) value',[digest(t)]),
  adminAction:(b,t,op,data)=>{
   if(!Object.hasOwn(actions,op))throw Error('Unknown operation');
   const a=actions[op],args=a.args(data);
   if(args===null)return Promise.resolve({allowed:false,invalid:true});
   return transaction(roles.admin,async c=>{
    if(await scopedValue(c,'select ea_c1.http_admin_check($1::text,$2::text) value',[digest(b),digest(t)])!==true)return {allowed:false};
    return {allowed:true,value:await scopedValue(c,a.sql,args)};
   });
  }
 });
}
function cookie(req,name){
 const list=(req.headers.get('cookie')??'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(name+'='));
 if(list.length!==1)return null;
 const v=list[0].slice(name.length+1);
 return token.test(v)?v:null;
}
const hasCookie=(req,name)=>(req.headers.get('cookie')??'').split(';').some(x=>x.trim().startsWith(name+'='));
const setCookie=(name,v,sec)=>name+'='+v+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+sec;
const clear=name=>setCookie(name,'',0);
function reply(status,data,{location,set=[],type,assetHashes,accountIssuer}={}){
 const headers=new Headers({'Cache-Control':'private, no-store, max-age=0','Pragma':'no-cache','Vary':'Cookie',
  'Content-Type':type??'application/json; charset=utf-8','Referrer-Policy':'no-referrer',
  'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Cross-Origin-Resource-Policy':'same-origin',
  'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
 if(assetHashes)headers.set('Content-Security-Policy',"default-src 'none'; script-src 'self' "+assetHashes.join(' ')+"; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
 if(accountIssuer)headers.set('Content-Security-Policy',"default-src 'none'; script-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self' "+accountIssuer);
 if(location)headers.set('Location',location);
 for(const c of set)headers.append('Set-Cookie',c);
 return new Response(type?data:JSON.stringify(data),{status,headers});
}
const deny=(status=403,set=[])=>reply(status,{state:'denied'},{set});
const post=req=>req.method==='POST'&&req.headers.get('origin')===origin&&
 (!req.headers.has('sec-fetch-site')||req.headers.get('sec-fetch-site')==='same-origin');
const read=req=>req.method==='GET'&&(!req.headers.has('origin')||req.headers.get('origin')===origin)&&
 !['cross-site','same-site'].includes(req.headers.get('sec-fetch-site'));
async function boundedJSON(req){
 if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers.get('content-type')??''))return null;
 const length=req.headers.get('content-length');
 if(length!==null&&(!/^\d+$/.test(length)||Number(length)>4096))return null;
 if(!req.body)return null;
 const reader=req.body.getReader(),chunks=[];
 let total=0;
 try{
  while(true){
   const {done,value}=await reader.read();if(done)break;
   total+=value.byteLength;
   if(total>4096){await reader.cancel();return null;}
   chunks.push(Buffer.from(value));
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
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
 if(callbackIssuer!==null&&callbackIssuer!==GOOGLE_FIXTURE.issuer)return null;
 if(code!==null&&!/^[\x21-\x7e]{1,2048}$/.test(code))return null;
 if(error!==null&&!/^[a-zA-Z0-9_.-]{1,128}$/.test(error))return null;
 return {state,code,cancelled:error!==null};
}
export function createFixtureBoundary({mode,store,exchangeAndVerify,provider='synthetic',googleTransport,bundle,sectionCurriculum,adminStudio=false,now=Date.now}){
 if(mode!=='disposable-only'||!store||typeof adminStudio!=='boolean'||!['synthetic','google-disposable'].includes(provider))throw Error('Disposable boundary required');
 const google=provider==='google-disposable';
 if(google?(exchangeAndVerify!==undefined||typeof googleTransport!=='function'):
  (typeof exchangeAndVerify!=='function'||googleTransport!==undefined))throw Error('Exact fixture verifier required');
 const profile=google?GOOGLE_FIXTURE:syntheticProfile;
 const verify=google?createGoogleFixtureVerifier({mode,transport:googleTransport,now}):exchangeAndVerify;
 if(sectionCurriculum!==undefined&&(!isFixtureSectionCurriculum(sectionCurriculum)||bundle!==undefined))throw Error('Exact compiled section curriculum required');
 const scoped=sectionCurriculum??null;
 const curriculum=bundle===undefined?null:createFixtureCurriculum(bundle);
 const cancel=async req=>{const b=cookie(req,cookies.flow);if(b)await store.cancel(b);};
 const close=async(req,p)=>{
  const t=cookie(req,cookies[p]);if(t)await (p==='learner'?store.learnerClose(t):store.adminClose(t));
 };
 // Establish a browser anchor before starting OAuth. Subsequent login,
 // callback and logout responses never replace or clear the anchor.
 function context(req){
  if(!post(req))return deny();
  if(cookie(req,cookies.flow))return reply(200,{state:'context'});
  if(hasCookie(req,cookies.flow))return deny();
  return reply(200,{state:'context'},{set:[setCookie(cookies.flow,random(),7200)]});
 }
 async function start(req,p){
  if(!post(req))return deny();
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
  if(req.method!=='GET'||!b||!input)return deny(403);
  const {state:s,code,cancelled}=input;
  const flow=await store.consume(s,b);
  if(!flow||!token.test(flow.nonce??'')||!token.test(flow.verifier??'')||!['learner','admin'].includes(flow.purpose))
   return deny(403);
  const abandon=async()=>{await store.abandon(s,b);return deny(403);};
  if(cancelled)return await abandon();
  let claims;
  try{claims=await verify({code,codeVerifier:flow.verifier,nonce:flow.nonce,redirectUri:callback,clientId:profile.clientId});}
  catch{await store.abandon(s,b);return reply(503,{state:'unavailable'});}
  if(!validClaims(claims,flow.nonce,now,profile))return await abandon();
  const t=random(),p=flow.purpose;
  if(p==='admin'){
   if(claims.email!==administrator.email||claims.sub!==administrator.sub)return await abandon();
   if(await store.adminLogin(s,b,t)!==true)return await abandon();
  }else{
   if(claims.sub===administrator.sub||claims.email===administrator.email)return await abandon();
   const result=await store.learnerLogin(s,b,claims.email,claims.sub,t);
   if(result==='unassigned')return reply(403,{state:'unassigned'});
   if(result!=='ready')return await abandon();
  }
  return reply(303,{state:'ready'},{location:p==='admin'?(adminStudio?'/admin/studio':'/admin/directory'):'/excel/index.html',
   set:[setCookie(cookies[p],t,p==='admin'?900:3600)]});
 }
 const paths=Object.freeze({'/admin/directory':'directory','/admin/prepare':'prepare','/admin/complete':'complete',
  '/admin/window':'window','/admin/review':'review',...(scoped?{'/admin/sections':'sections'}:{'/admin/access':'access'}),...(adminStudio?{'/admin/studio/check':'studioCheck','/admin/studio/snapshot':'studioSnapshot'}:{})});
 return async function handle(req){
  try{
   const u=new URL(req.url),path=u.pathname;
   if(u.origin!==origin)return deny(421);
   if(path==='/auth/callback')return await finish(req,u);
   if(u.search||u.hash)return deny(404);
   if(path==='/account'||path==='/account.js'){
    if(!read(req))return deny();
    return path==='/account'?reply(200,ACCOUNT_PAGE,{type:'text/html; charset=utf-8',accountIssuer:profile.issuer}):
     reply(200,ACCOUNT_SCRIPT,{type:'text/javascript; charset=utf-8'});
   }
   if(path==='/auth/context')return context(req);
   if(path==='/auth/learner/start')return await start(req,'learner');
   if(path==='/auth/admin/start')return await start(req,'admin');
   if(path==='/learner/logout'||path==='/admin/logout'){
    if(!post(req))return deny();
    const p=path.startsWith('/admin/')?'admin':'learner';
    await cancel(req);await close(req,p);
    return reply(200,{state:'closed'},{set:[clear(cookies[p])]});
   }
   if(path==='/excel/index.html'||path==='/learner/status'||path==='/ea/session/check'||curriculum?.has(path)||scoped?.has(path)){
    if(!read(req)||req.headers.has('range'))return deny();
    const b=cookie(req,cookies.flow),t=cookie(req,cookies.learner);
    if(!b||!t)return deny(401);
    const mask=scoped?await store.learnerSections(b,t):await store.learnerCheck(b,t)===true?127:0;
    if(!Number.isInteger(mask)||mask<1||mask>127)return deny(401);
    if(path==='/learner/status')return reply(200,{state:'ready',section:'office.excel',...(scoped?{sectionMask:mask}:{})});
    if(path==='/ea/session/check')return reply(200,{state:'ready',role:'learner',context:pageContext(t)});
    if(scoped){
     const asset=scoped.get(path,mask,pageContext(t));
     if(!asset)return deny(403);
     return reply(200,asset.body,{type:asset.type,assetHashes:asset.hashes});
    }
    if(curriculum){
     const asset=curriculum.get(path,pageContext(t));
     if(!asset)return deny(404);
     return reply(200,asset.body,{type:asset.type,assetHashes:asset.hashes});
    }
    return reply(200,'<!doctype html><title>Disposable Excel proof</title><h1>Excel Study fixture</h1>',{type:'text/html; charset=utf-8'});
   }
   if(adminStudio&&(path==='/admin/studio'||Object.hasOwn(studioRoutes,path))){
    if(!read(req)||req.headers.has('range'))return deny();
    const b=cookie(req,cookies.flow),t=cookie(req,cookies.admin);
    if(!b||!t||!(await store.adminAction(b,t,'studioCheck',{})).allowed)return deny(401);
    if(path==='/admin/studio')return reply(200,studioPage(adminContext(t),!!scoped),{type:'text/html; charset=utf-8',assetHashes:[]});
    const asset=studioRoutes[path];
    return reply(200,readFileSync(asset.file),{type:asset.type});
   }
   if(Object.hasOwn(paths,path)){
    const op=paths[path],b=cookie(req,cookies.flow),t=cookie(req,cookies.admin);
    if(!b||!t)return deny(401);
    // A stale administrator page may not act with a replacement session's cookies.
    if(adminStudio&&req.headers.get('x-cp-admin-context')!==adminContext(t))return deny(401);
    const reading=['directory','studioCheck','studioSnapshot'].includes(op);
    if(reading?!read(req):!post(req))return deny();
    const data=reading?{}:await boundedJSON(req);
    if(data===null)return deny(400);
    const r=await store.adminAction(b,t,op,data);
    if(r.invalid)return deny(400);
    if(!r.allowed)return deny(401);
    return reply(200,{state:'ok',value:r.value});
   }
   return deny(404);
  }catch{return reply(503,{state:'unavailable'});}
 };
}
