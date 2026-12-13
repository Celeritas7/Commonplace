// EA-3 review-only HTTP gateway. No generic static-file handler or proxy.
import {createServer} from 'node:http';
import {createHash,randomBytes} from 'node:crypto';
import {validateOnlineConfiguration} from '../auth/configuration.mjs';
import {publicRoutes} from './build.mjs';
const COOKIE='__Host-cp_ea_session';
const random=()=>randomBytes(32).toString('hex');
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const digest=b=>createHash('sha256').update(b).digest('hex');
const hashInline=s=>"'sha256-"+createHash('sha256').update(s,'utf8').digest('base64')+"'";
const maxToken=12000,maxBody=16384;
const types={html:'text/html; charset=utf-8',mjs:'text/javascript; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8'};
const safePath=p=>typeof p==='string'&&/^\/[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)*$/.test(p)&&!p.split('/').some(x=>x==='.'||x==='..'||x.startsWith('.'));
function sameKeys(x,keys){return !!x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));}
function jwtClaims(token){
 if(typeof token!=='string'||token.length>maxToken||!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token))return null;
 try{return JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString('utf8'));}catch{return null;}
}
function validAccess(access){
 return !!access&&access.state==='ready'&&uuid.test(access.user_id??'')&&['learner','administrator'].includes(access.role)&&access.section==='office.excel';
}
// Do not trust a decoded JWT by itself. The exact isolated Auth server verifies
// the bearer; the isolated RPC independently checks live session and membership.
export function makeSupabaseVerifier(configuration,{transport=fetch,now=Date.now}={}){
 const config=validateOnlineConfiguration(configuration),base='https://'+config.project_ref+'.supabase.co';
 return verifierForExactTarget(base,config.publishable_key,transport,now);
}
// The only alternate target is the hard-coded runner-local Auth/API service.
// No target override from configuration, URL, browser, environment or request.
export function makeDisposableVerifier({anon,transport,now=Date.now}){
 if(typeof anon!=='string'||!anon||typeof transport!=='function')throw Error('Guarded local fixture transport required');
 return verifierForExactTarget('http://127.0.0.1:54321',anon,transport,now);
}
function verifierForExactTarget(base,apikey,transport,now){
 return async token=>{
  const claims=jwtClaims(token);
  if(!claims||claims.iss!==base+'/auth/v1'||claims.role!=='authenticated'||
     claims.aud!=='authenticated'&&!(Array.isArray(claims.aud)&&claims.aud.includes('authenticated'))||
     claims.is_anonymous!==false||!uuid.test(claims.sub??'')||!uuid.test(claims.session_id??'')||
     !Array.isArray(claims.amr)||!claims.amr.some(x=>x?.method==='oauth')||
     !Number.isSafeInteger(claims.exp)||claims.exp*1000<=now())return null;
  const headers={apikey,Authorization:'Bearer '+token,Accept:'application/json'};
  async function call(path,options={}){
   const res=await transport(base+path,{...options,headers:{...headers,...options.headers},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(6000)});
   if(res.status===401||res.status===403)return null;
   if(!res.ok)throw Error('Authorization service unavailable');
   const raw=await res.text();
   if(raw.length>65536)throw Error('Authorization response too large');
   return JSON.parse(raw);
  }
  const user=await call('/auth/v1/user');
  if(!user||user.id!==claims.sub||user.is_anonymous===true)return null;
  const access=await call('/rest/v1/rpc/cp_ea_access',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
  if(!validAccess(access)||access.user_id!==claims.sub||claims.exp*1000<=now())return null;
  return {state:'ready',user_id:access.user_id,role:access.role,section:'office.excel',expiresAt:claims.exp*1000};
 };
}
export function validateBundle(bundle){
 if(!bundle||bundle.version!==1||bundle.mode!=='excel-online-v1'||!/^[a-f0-9]{40}$/.test(bundle.sourceCommit??'')||
 !/^[a-f0-9]{64}$/.test(bundle.manifestRevision??'')||!Array.isArray(bundle.entries)||bundle.entries.length>200)throw Error('Invalid online bundle');
 const config=validateOnlineConfiguration(bundle.configuration),routes=new Map();
 let total=0;
 for(const entry of bundle.entries){
  const {route,scope,type,sha256,bytes,scriptHashes}=entry??{};
  if(!safePath(route)||routes.has(route)||!['public','excel','admin'].includes(scope)||type!==types[route.split('.').at(-1)]||
   typeof bytes!=='string'||bytes.length>1500000||!/^[a-f0-9]{64}$/.test(sha256??'')||!Array.isArray(scriptHashes)||
   scriptHashes.some(x=>typeof x!=='string'||!/^'sha256-[A-Za-z0-9+/]{43}='$/.test(x)))throw Error('Invalid bundled route');
  if((scope==='public')!==publicRoutes.has(route)||
   (scope==='excel')!==route.startsWith('/excel/')||
   scope==='admin'&&!/^\/(?:platform\/(?:admin|materials|content|prompts|lib)\/|Office_work\/Excel_study\/)/.test(route))
   throw Error('Route scope mismatch');
  if(/(?:^|\/)(?:sw\.js|manifest\.webmanifest|offline-entry\.js|excel-offline\.js|gate\.js|preview\.html|sample\.html)$/.test(route))throw Error('Forbidden route');
  const buffer=Buffer.from(bytes,'base64');
  if(buffer.toString('base64')!==bytes||digest(buffer)!==sha256)throw Error('Bundle integrity mismatch');
  total+=buffer.length;if(total>12*1024*1024)throw Error('Bundle too large');
  if(route.endsWith('.html')){
   const html=buffer.toString('utf8');
   const actual=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter(m=>!/\bsrc\s*=/.test(m[1])).map(m=>hashInline(m[2]));
   if(JSON.stringify(actual)!==JSON.stringify(scriptHashes))throw Error('HTML script hash mismatch');
   if(scope==='public'&&html.split('__EA_CHALLENGE__').length!==2||
      scope!=='public'&&html.split('__EA_CONTEXT__').length!==2)throw Error('Missing session-bound page marker');
  }else if(scriptHashes.length)throw Error('Unexpected script hash');
  routes.set(route,{scope,type,buffer,scriptHashes:[...scriptHashes]});
 }
 for(const route of publicRoutes)if(!routes.has(route))throw Error('Incomplete login bundle');
 for(const route of ['/excel/index.html','/excel/_access.js','/excel/_access.css','/platform/admin/index.html'])if(!routes.has(route))throw Error('Incomplete protected bundle');
 for(let i=1;i<=7;i++)if(!routes.has('/excel/Section_'+i+'_Study.html'))throw Error('Missing Excel section');
 if(!routes.has('/excel/Section_7_Refresh.html'))throw Error('Missing released refresh lesson');
 if([...routes.keys()].filter(x=>x.startsWith('/excel/')&&x.endsWith('.html')).length!==15)throw Error('Incorrect curriculum coverage');
 return {config,routes};
}
function cookieId(header){
 if(typeof header!=='string')return null;
 const values=header.split(';').map(x=>x.trim()).filter(x=>x.startsWith(COOKIE+'='));
 return values.length===1&&/^[a-f0-9]{64}$/.test(values[0].slice(COOKIE.length+1))?values[0].slice(COOKIE.length+1):null;
}
async function readJSON(req){
 if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers['content-type']??''))return null;
 const declared=req.headers['content-length'];if(declared!==undefined&&(!/^\d+$/.test(declared)||Number(declared)>maxBody))return null;
 let size=0;const chunks=[];
 for await(const chunk of req){
  size+=chunk.length;if(size>maxBody)return null;chunks.push(chunk);
 }
 try{return JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{return null;}
}
// verify injection is exclusively for disposable tests. The executable entry
// below constructs the real fixed-target verifier, never a caller-provided URL.
export function createGateway(bundle,{verify=makeSupabaseVerifier(bundle.configuration),now=Date.now,capacity=256}={}){
 const {config,routes}=validateBundle(bundle),expectedHost=new URL(config.origin).host,
  api='https://'+config.project_ref+'.supabase.co',sessions=new Map();
 const purge=()=>{for(const [id,s] of sessions)if(s.until<=now())sessions.delete(id);};
 function clear(s){s.generation++;s.token=null;s.identity=null;s.context=null;s.opened=true;s.until=Math.min(s.until,now()+600000);}
 function response(res,status,body,type='text/plain; charset=utf-8',extra={},hashes=[]){
  const b=Buffer.isBuffer(body)?body:Buffer.from(body);
  res.writeHead(status,{
   'Content-Type':type,'Content-Length':b.length,'Cache-Control':'private, no-store, max-age=0',
   'Pragma':'no-cache','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff',
   'X-Frame-Options':'DENY','Cross-Origin-Resource-Policy':'same-origin','Vary':'Cookie',
   'Content-Security-Policy':"default-src 'none'; script-src 'self' "+hashes.join(' ')+"; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' "+api+"; font-src 'self'; worker-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
   ...extra
  });res.end(b);
 }
 const json=(res,status,value)=>response(res,status,JSON.stringify(value),'application/json; charset=utf-8');
 const unavailable=(res,status=401)=>response(res,status,'<!doctype html><meta charset="utf-8"><title>Access unavailable</title><h1>Access unavailable</h1><p>Sign in with your approved Google account.</p><p><a href="/platform/auth/index.html">Open Account</a></p>','text/html; charset=utf-8');
 const current=(id,s,generation)=>sessions.get(id)===s&&s.generation===generation&&s.until>now();
 async function authorize(id,s){
  if(!s?.token||!s.identity||s.until<=now())return null;
  const generation=s.generation,token=s.token;
  const result=await verify(token);
  if(!current(id,s,generation))return null;
  if(!validAccess(result)||result.user_id!==s.identity.user_id||result.role!==s.identity.role||
     !Number.isFinite(result.expiresAt)||result.expiresAt<=now()){
   clear(s);return null;
  }
  return {role:result.role,user_id:result.user_id,context:s.context,generation};
 }
 const server=createServer(async(req,res)=>{
  try{
   if(req.headers.host!==expectedHost)return response(res,421,'Wrong origin');
   const raw=req.url??'';
   if(raw.length>8192||!raw.startsWith('/')||raw.startsWith('//')||raw.includes('#'))return response(res,400,'Invalid path');
   const q=raw.indexOf('?'),path=q<0?raw:raw.slice(0,q),hasQuery=q>=0;
   if(path!=='/'&&!safePath(path))return response(res,404,'Not found');
   if(hasQuery&&path!=='/platform/auth/index.html')return response(res,404,'Not found');
   purge();
   const id=cookieId(req.headers.cookie),session=id?sessions.get(id):null;
   if(path==='/ea/session/open'||path==='/ea/session/close'){
    if(req.method!=='POST'||req.headers.origin!==config.origin||
      req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin')return json(res,403,{state:'denied'});
    const data=await readJSON(req),open=path.endsWith('/open');
    if(!sameKeys(data,open?['challenge','token']:['challenge'])||!session||sessions.get(id)!==session||
      session.until<=now()||data.challenge!==session.challenge)return json(res,403,{state:'denied'});
    // A fresh login page grants one open attempt. Close consumes it too.
    // Delayed/replayed requests from that page cannot replace a newer identity.
    if(open&&session.opened)return json(res,403,{state:'denied'});
    clear(session);const generation=session.generation;
    if(!open)return json(res,200,{state:'closed'});
    if(!jwtClaims(data.token))return json(res,401,{state:'denied'});
    const access=await verify(data.token);
    if(!current(id,session,generation)||!validAccess(access)||!Number.isFinite(access.expiresAt)||access.expiresAt<=now())return json(res,401,{state:'denied'});
    session.token=data.token;session.identity={user_id:access.user_id,role:access.role};session.context=random();
    session.until=Math.min(access.expiresAt,now()+3600000);
    return json(res,200,{state:'ready',user_id:access.user_id,role:access.role,context:session.context});
   }
   if(req.method!=='GET')return response(res,405,'Method not allowed');
   if(path==='/')return response(res,302,'Open Account','text/plain; charset=utf-8',{Location:'/platform/auth/index.html'});
   if(path==='/platform/auth/index.html'){
    if(session)sessions.delete(id);
    if(sessions.size>=capacity)return unavailable(res,503);
    const next=random(),challenge=random();
    sessions.set(next,{challenge,generation:0,opened:false,token:null,identity:null,context:null,until:now()+600000});
    const asset=routes.get(path),html=asset.buffer.toString('utf8').replace('__EA_CHALLENGE__',challenge);
    return response(res,200,html,asset.type,{'Set-Cookie':COOKIE+'='+next+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=3600'},asset.scriptHashes);
   }
   const asset=routes.get(path);
   if(!asset&&path!=='/ea/session/check')return response(res,404,'Not found');
   if(asset?.scope==='public')return response(res,200,asset.buffer,asset.type,{},asset.scriptHashes);
   if(['cross-site','same-site'].includes(req.headers['sec-fetch-site']))return unavailable(res,403);
   const access=await authorize(id,session);
   if(!access)return path==='/ea/session/check'?json(res,401,{state:'denied'}):unavailable(res);
   if(!current(id,session,access.generation))return unavailable(res);
   if(path==='/ea/session/check')return json(res,200,{state:'ready',context:access.context,role:access.role});
   if(asset.scope==='admin'&&access.role!=='administrator')return unavailable(res,403);
   const bytes=path.endsWith('.html')?asset.buffer.toString('utf8').replace('__EA_CONTEXT__',access.context):asset.buffer;
   return response(res,200,bytes,asset.type,{},asset.scriptHashes);
  }catch{
   // Never log or echo URLs, provider errors, token claims or private bytes.
   if(!res.headersSent&&!res.destroyed)unavailable(res,503);
   else if(!res.destroyed)res.end();
  }
 });
 server.requestTimeout=12000;server.headersTimeout=10000;server.maxHeadersCount=48;
 // The listener is not opened automatically and has no access to repository files.
 return server;
}
