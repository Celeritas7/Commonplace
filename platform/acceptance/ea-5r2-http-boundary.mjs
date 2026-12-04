// Disposable shared-project HTTP boundary, not a deployable gateway.
// No live target, listener, network exchange, real provider identity or credential.
import {createHash,randomBytes} from 'node:crypto';
export const FIXTURE=Object.freeze({
 origin:'https://commonplace-fixture.example.invalid',
 issuer:'https://accounts.example.invalid',
 clientId:'ea5r2-disposable-client',
 administrator:Object.freeze({email:'owner@example.invalid',sub:'fixture-owner-subject'}),
 cookies:Object.freeze({flow:'__Host-cp_ea5r2_flow',learner:'__Host-cp_ea5r2_learner',admin:'__Host-cp_ea5r2_admin'})
});
const {origin,issuer,clientId,administrator,cookies}=FIXTURE;
const callback=origin+'/auth/callback';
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
 prepare:{sql:'select ea_c1.prepare_signup($1::text) value',args:d=>keys(d,['email'])&&mailbox(d.email)?[d.email]:null},
 complete:{sql:'select ea_c1.complete_signup($1::uuid,$2::integer) value',args:d=>keys(d,['id','revision'])&&id(d.id)&&revision(d.revision)?[d.id,d.revision]:null},
 window:{sql:'select ea_c1.signup_window($1::integer) value',args:d=>keys(d,['minutes'])&&Number.isInteger(d.minutes)&&d.minutes>=0&&d.minutes<=15?[d.minutes]:null},
 access:{sql:'select ea_c1.save_access($1::uuid,$2::integer,$3::text,$4::text) value',args:d=>keys(d,['id','revision','status','section'])&&id(d.id)&&revision(d.revision)&&
  ['active','suspended','revoked'].includes(d.status)&&(d.section===null||d.status==='active'&&d.section==='office.excel')?[d.id,d.revision,d.status,d.section]:null}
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
 const run=(role,sql,args)=>transaction(FIXTURE_ROLES[role],c=>value(c,sql,args));
 return Object.freeze({
  begin:(s,b,n,v,p)=>run('admission','select ea_c1.flow_start($1::text,$2::text,$3::text,$4::text,$5::text) value',[digest(s),digest(b),n,v,p]),
  consume:(s,b)=>run('admission','select ea_c1.flow_take($1::text,$2::text) value',[digest(s),digest(b)]),
  cancel:b=>run('admission','select ea_c1.flow_cancel($1::text) value',[digest(b)]),
  learnerLogin:(s,b,e,sub,t)=>run('admission','select ea_c1.flow_finish_learner($1::text,$2::text,$3::text,$4::text,$5::text) value',[digest(s),digest(b),e,sub,digest(t)]),
  learnerCheck:(b,t)=>run('delivery','select ea_c1.http_learner_check($1::text,$2::text) value',[digest(b),digest(t)]),
  learnerClose:t=>run('delivery','select ea_c1.close_session($1::text) value',[digest(t)]),
  adminLogin:(s,b,t)=>run('admin','select ea_c1.flow_finish_admin($1::text,$2::text,$3::text) value',[digest(s),digest(b),digest(t)]),
  adminClose:t=>run('admin','select ea_c1.admin_close($1::text) value',[digest(t)]),
  adminAction:(b,t,op,data)=>{
   if(!Object.hasOwn(actions,op))throw Error('Unknown operation');
   const a=actions[op],args=a.args(data);
   if(args===null)return Promise.resolve({allowed:false,invalid:true});
   return transaction(FIXTURE_ROLES.admin,async c=>{
    if(await value(c,'select ea_c1.http_admin_check($1::text,$2::text) value',[digest(b),digest(t)])!==true)return {allowed:false};
    return {allowed:true,value:await value(c,a.sql,args)};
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
function reply(status,data,{location,set=[],type}={}){
 const headers=new Headers({'Cache-Control':'private, no-store, max-age=0','Pragma':'no-cache','Vary':'Cookie',
  'Content-Type':type??'application/json; charset=utf-8','Referrer-Policy':'no-referrer',
  'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Cross-Origin-Resource-Policy':'same-origin',
  'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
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
function validClaims(c,nonce,now){
 const t=Math.floor(now()/1000);
 return c?.iss===issuer&&c.aud===clientId&&c.nonce===nonce&&c.email_verified===true&&
  mailbox(c.email)&&typeof c.sub==='string'&&c.sub.length>=1&&c.sub.length<=255&&
  Number.isSafeInteger(c.exp)&&c.exp>t&&c.exp<=t+7200&&
  Number.isSafeInteger(c.iat)&&c.iat<=t+60&&c.iat>=t-600&&c.exp>c.iat;
}
export function createFixtureBoundary({mode,store,exchangeAndVerify,now=Date.now}){
 if(mode!=='disposable-only'||!store||typeof exchangeAndVerify!=='function')throw Error('Disposable boundary required');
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
  const u=new URL(issuer+'/o/oauth2/v2/auth');
  for(const [k,x] of Object.entries({client_id:clientId,redirect_uri:callback,response_type:'code',scope:'openid email',
    state:s,nonce:n,code_challenge:pkce(v),code_challenge_method:'S256',prompt:'select_account'}))u.searchParams.set(k,x);
  return reply(303,{state:'redirect'},{location:u.href,set:[clear(cookies[p])]});
 }
 async function finish(req,u){
  const b=cookie(req,cookies.flow),s=u.searchParams.get('state'),code=u.searchParams.get('code');
  if(req.method!=='GET'||!b||!token.test(s??'')||typeof code!=='string'||!code||code.length>2048||
    [...u.searchParams.keys()].length!==2||u.searchParams.getAll('state').length!==1||u.searchParams.getAll('code').length!==1)
   return deny(403);
  const flow=await store.consume(s,b); // One-use claim, committed before exchange.
  if(!flow||!token.test(flow.nonce??'')||!token.test(flow.verifier??'')||!['learner','admin'].includes(flow.purpose))
   return deny(403);
  let claims;
  try{claims=await exchangeAndVerify({code,codeVerifier:flow.verifier,nonce:flow.nonce,redirectUri:callback,clientId});}
  catch{return reply(503,{state:'unavailable'},{});}
  if(!validClaims(claims,flow.nonce,now))return deny(403);
  const t=random(),p=flow.purpose;
  if(p==='admin'){
   if(claims.email!==administrator.email||claims.sub!==administrator.sub)return deny(403);
   if(await store.adminLogin(s,b,t)!==true)return deny(403);
  }else{
   if(claims.sub===administrator.sub||claims.email===administrator.email)return deny(403);
   const result=await store.learnerLogin(s,b,claims.email,claims.sub,t);
   if(result==='unassigned')return reply(403,{state:'unassigned'},{});
   if(result!=='ready')return deny(403);
  }
  return reply(303,{state:'ready'},{location:p==='admin'?'/admin/directory':'/excel/index.html',
   set:[setCookie(cookies[p],t,p==='admin'?900:3600)]});
 }
 const paths=Object.freeze({'/admin/directory':'directory','/admin/prepare':'prepare','/admin/complete':'complete',
  '/admin/window':'window','/admin/access':'access'});
 return async function handle(req){
  try{
   const u=new URL(req.url),path=u.pathname;
   if(u.origin!==origin)return deny(421);
   if(path==='/auth/callback')return await finish(req,u);
   if(u.search||u.hash)return deny(404);
   if(path==='/auth/context')return context(req);
   if(path==='/auth/learner/start')return await start(req,'learner');
   if(path==='/auth/admin/start')return await start(req,'admin');
   if(path==='/learner/logout'||path==='/admin/logout'){
    if(!post(req))return deny();
    const p=path.startsWith('/admin/')?'admin':'learner';
    await cancel(req);await close(req,p);
    return reply(200,{state:'closed'},{set:[clear(cookies[p])]});
   }
   if(path==='/excel/index.html'||path==='/learner/status'){
    if(!read(req)||req.headers.has('range'))return deny();
    const b=cookie(req,cookies.flow),t=cookie(req,cookies.learner);
    if(!b||!t||await store.learnerCheck(b,t)!==true)return deny(401);
    return path==='/learner/status'?reply(200,{state:'ready',section:'office.excel'}):
     reply(200,'<!doctype html><title>Disposable Excel proof</title><h1>Excel Study fixture</h1>',{type:'text/html; charset=utf-8'});
   }
   if(Object.hasOwn(paths,path)){
    const op=paths[path],b=cookie(req,cookies.flow),t=cookie(req,cookies.admin);
    if(!b||!t)return deny(401);
    if(op==='directory'?!read(req):!post(req))return deny();
    const data=op==='directory'?{}:await boundedJSON(req);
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
