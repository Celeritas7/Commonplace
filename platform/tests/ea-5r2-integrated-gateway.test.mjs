import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp,mkdir,writeFile,readFile,cp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {Readable} from 'node:stream';
import {generateKeyPair,exportJWK,SignJWT} from 'jose';
import {PGlite} from '@electric-sql/pglite';
import {preparePrivateSchemaCandidate,PREPARED_ROLES} from '../acceptance/ea-5r2-private-schema.mjs';
import {preparePrivateFunctionPayload} from '../acceptance/ea-5r2-private-package.mjs';
import {GOOGLE_REVIEW,createGoogleReviewVerifier} from '../acceptance/ea-5r2-google-oidc.mjs';
import {REVIEW,reviewGoogleConfiguration} from '../acceptance/ea-5r2-prepared-gateway.mjs';
import {PROJECT_REF} from '../acceptance/ea-5r2-runtime-transport.mjs';

const sourceCommit='2a490b818981106d6a7fa8346b86c19b13890820';
const {origin,cookies,administrator}=REVIEW;
const host=new URL(origin).host;
const learner={email:'learner-review@example.invalid',sub:'review-learner-subject',hd:'example.invalid'};
const owner={...administrator,hd:'example.invalid'};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}});
const hash=b=>createHash('sha256').update(b).digest('hex');
const pair=await Promise.all([generateKeyPair('RS256',{extractable:true}),generateKeyPair('RS256',{extractable:true})]);
const keys=await Promise.all(pair.map(async(p,i)=>({...await exportJWK(p.publicKey),kid:'review-'+i,alg:'RS256',use:'sig'})));
const sign=(claims,key=0)=>new SignJWT(claims).setProtectedHeader({alg:'RS256',kid:keys[key].kid,typ:'JWT'}).sign(pair[key].privateKey);

test('EA-5R2 integrated configuration: shape-only, dedicated HTTPS, exact callback and no provider credentials',()=>{
 const config={mode:'review-only',projectRef:PROJECT_REF,origin:'https://dedicated-cp-review.vercel.app',
  clientId:'1234567890-exampleclient123.apps.googleusercontent.com',redirectUri:'https://dedicated-cp-review.vercel.app/auth/callback',
  administrator:{email:'owner@gmail.com',sub:'123456789012345678901'}};
 const review=reviewGoogleConfiguration(config);
 for(const field of ['providerSettingsVerified','hostingVerified','productionQualified','providerCallsAllowed','deploymentAllowed'])assert.equal(review[field],false);
 assert.equal(review.status,'HOLD_CONFIGURATION_SHAPE_ONLY');
 assert.doesNotMatch(JSON.stringify(review),/owner@gmail\.com|exampleclient123/);
 for(const patch of [
  {mode:'production'},{projectRef:'other'},{clientSecret:'sentinel'}, {origin:'http://dedicated-cp-review.vercel.app'},
  {origin:'https://commonplace-gamma.vercel.app',redirectUri:'https://commonplace-gamma.vercel.app/auth/callback'},
  {redirectUri:config.redirectUri+'?state=1'},{clientId:'unreviewed'},{administrator:{email:'Owner@gmail.com',sub:'123'}},
  {administrator:{email:'owner@gmail.com',sub:'wrong'}}])assert.throws(()=>reviewGoogleConfiguration({...config,...patch}));
});

test('EA-5R2 review JOSE cache: coalesced fetch, bounded unknown-key rotation, no stale fallback',async()=>{
 let time=Date.now(),availableKeys=[keys[0]],keyCalls=0,current;
 const transport=async(url,opts)=>{
  assert.equal(opts.redirect,'error');assert.equal(opts.cache,'no-store');
  if(url===GOOGLE_REVIEW.tokenEndpoint)return json({id_token:current});
  assert.equal(url,GOOGLE_REVIEW.jwksEndpoint);keyCalls++;
  if(availableKeys===null)return json({error:'private-key-error'},503);
  return json({keys:availableKeys});
 };
 const verify=createGoogleReviewVerifier({mode:'review-only',transport,now:()=>time});
 const nonce='a'.repeat(64),args={code:'fixture-code',codeVerifier:'b'.repeat(64),nonce,redirectUri:GOOGLE_REVIEW.redirectUri,clientId:GOOGLE_REVIEW.clientId};
 const token=key=>sign({iss:GOOGLE_REVIEW.issuer,aud:GOOGLE_REVIEW.clientId,...learner,email_verified:true,nonce,
  iat:Math.floor(time/1000),exp:Math.floor(time/1000)+3600},key);
 current=await token(0);
 const parallel=await Promise.all([verify(args),verify(args),verify(args)]);
 assert.equal(parallel.every(x=>x?.sub===learner.sub),true);assert.equal(keyCalls,1);
 current=await token(1);availableKeys=[keys[1]];
 assert.equal(await verify(args),null);assert.equal(keyCalls,1);
 time+=15001;current=await token(1);
 assert.equal((await verify(args)).sub,learner.sub);assert.equal(keyCalls,2);
 time+=60001;availableKeys=null;current=await token(1);
 await assert.rejects(()=>verify(args),e=>e.message==='GOOGLE_FIXTURE_UNAVAILABLE');
 assert.equal(keyCalls,3);assert.equal(await verify(args),null);assert.equal(keyCalls,3);
});

// The pool facade uses the real disposable SQL definitions and transaction
// identity checks. SET LOCAL SESSION AUTHORIZATION is an in-process fixture,
// not a real connection/login or hosted Supavisor acceptance.
function fixturePools(db){
 let tail=Promise.resolve();
 const pools=Object.fromEntries(Object.values(PREPARED_ROLES).map(role=>[role,{
  connect:async()=>{
   const prior=tail;let unlock;tail=new Promise(resolve=>{unlock=resolve;});await prior;
   let released=false;
   return {
    query:async({text,values})=>{
     assert.equal(released,false);
     if(text==='begin'){await db.exec('begin; set local session authorization '+role+';');return {command:'BEGIN',rows:[]};}
     if(text==='commit'||text==='rollback'){await db.exec(text);return {command:text.toUpperCase(),rows:[]};}
     return db.query(text,values);
    },
    release:()=>{assert.equal(released,false);released=true;unlock();}
   };
  }
 }]));
 return pools;
}
async function nodeCall(handler,path,{method='GET',session,body,headers={},rawHeaders,requestHost=host}={}){
 const content=body===undefined?Buffer.alloc(0):Buffer.from(typeof body==='string'?body:JSON.stringify(body));
 const pairs=['Host',requestHost,...(method==='POST'?['Origin',origin,'Content-Length',String(content.length)]:[]),
  ...(session?['Cookie',session]:[]),...(body===undefined?[]:['Content-Type','application/json']),
  ...Object.entries(headers).flat()];
 const req=Readable.from(content.length?[content]:[]);
 req.method=method;req.url=path;req.rawHeaders=rawHeaders??pairs;
 const result={status:0,headers:Object.create(null),body:null};
 const res={statusCode:0,setHeader:(name,value)=>{result.headers[name.toLowerCase()]=value;},
  end:bytes=>{result.status=res.statusCode;result.body=Buffer.from(bytes);}};
 await handler(req,res);return result;
}
const parse=r=>JSON.parse(r.body.toString('utf8'));
function getCookie(r,name){
 const values=r.headers['set-cookie'];
 if(!values)return null;
 assert.ok(Array.isArray(values));
 return values.find(v=>v.startsWith(name+'=')&&!v.includes('Max-Age=0'))?.split(';')[0]??null;
}
function withCookies(anchor,session){return anchor+'; '+session;}
const navigation={'Sec-Fetch-Site':'cross-site','Sec-Fetch-Mode':'navigate','Sec-Fetch-Dest':'document'};
test('EA-5R2 integrated sealed Node review: signed identity, approval, section delivery, restart, suspension and HTTP denial',async()=>{
 const db=new PGlite(),work=await mkdtemp(join(tmpdir(),'cp-integrated-gateway-'));
 try{
  await db.exec('create role anon nologin; create role authenticated nologin; create role authenticator nologin; create role service_role nologin; '+
   'create table public.incumbent_witness(id int primary key,note text); insert into public.incumbent_witness values(1,\'SYNTHETIC_KEEP\'); '+
   'grant usage on schema public to authenticated; revoke usage on schema public from public; revoke create,temporary on database postgres from public; '+
   'create schema auth; create table auth.users(id int primary key); insert into auth.users values(1);');
  const candidate=await preparePrivateSchemaCandidate({mode:'review-only'});
  await db.exec(candidate.sql);
  for(const role of Object.values(PREPARED_ROLES))await db.exec('alter role '+role+' login;');
  const pools=fixturePools(db);
  const pack=await preparePrivateFunctionPayload({mode:'review-only',sourceCommit});
  const dir=join(work,'excel-review.func');
  for(const file of pack.inventory){
   const dest=join(work,file.path),bytes=pack.file(file.path);
   assert.equal(hash(bytes),file.sha256);await mkdir(dirname(dest),{recursive:true});await writeFile(dest,bytes,{mode:0o600});
  }
  // Only the pinned library needed by this graph, no source checkout or build
  // directory. The package is still an inactive review artifact.
  await mkdir(join(dir,'node_modules'),{recursive:true});
  await cp(fileURLToPath(new URL('../node_modules/jose',import.meta.url)),join(dir,'node_modules','jose'),{recursive:true});
  const manifest=JSON.parse(await readFile(join(dir,'package.json'),'utf8'));
  const joseManifest=JSON.parse(await readFile(join(dir,'node_modules/jose/package.json'),'utf8'));
  assert.equal(joseManifest.version,manifest.dependencies.jose);
  const {createPreparedReviewGateway}=await import(pathToFileURL(join(dir,'ea-5r2-prepared-gateway.mjs')).href);
  const {createReviewNodeHandler}=await import(pathToFileURL(join(dir,'ea-5r2-node-review-adapter.mjs')).href);
  const payload=await readFile(join(dir,'private-assets.json'));
  let grant=null,tokenCalls=0,keyCalls=0;
  const now=Date.now;
  const googleTransport=async(url,opts)=>{
   assert.equal(opts.redirect,'error');assert.equal(opts.cache,'no-store');assert.ok(opts.signal);
   if(url===GOOGLE_REVIEW.jwksEndpoint){keyCalls++;return json({keys:[keys[0]]});}
   assert.equal(url,GOOGLE_REVIEW.tokenEndpoint);tokenCalls++;
   assert.ok(grant);
   const params=new URLSearchParams(opts.body);
   assert.equal(params.get('client_id'),GOOGLE_REVIEW.clientId);
   assert.equal(params.get('redirect_uri'),GOOGLE_REVIEW.redirectUri);
   assert.match(params.get('client_secret'),/^not-a-real-google-credential/);
   assert.equal(params.get('grant_type'),'authorization_code');
   assert.equal(params.get('code'),'fixture-code');
   assert.equal(createHash('sha256').update(params.get('code_verifier')).digest('base64url'),grant.challenge);
   const t=Math.floor(now()/1000),claims={iss:GOOGLE_REVIEW.issuer,aud:GOOGLE_REVIEW.clientId,
    ...grant.identity,email_verified:true,nonce:grant.nonce,iat:t,exp:t+3600};
   const token=await sign(claims,grant.forged?1:0);
   return json({id_token:token,access_token:'never-emit-provider-token',refresh_token:'never-emit-refresh-token'});
  };
  const options={mode:'review-only',payload,metadata:pack.metadata,pools,googleTransport,now};
  const fresh=()=>createReviewNodeHandler({mode:'review-only',gateway:createPreparedReviewGateway(options)});
  let handler=fresh();
  assert.throws(()=>createPreparedReviewGateway({...options,mode:'production'}));
  assert.throws(()=>createPreparedReviewGateway({...options,origin:'https://live.example.org'}));
  assert.throws(()=>createPreparedReviewGateway({...options,metadata:{...pack.metadata,expectedSha256:'0'.repeat(64)}}));
  assert.throws(()=>createReviewNodeHandler({mode:'review-only',gateway:async()=>new Response('bypass')}));
  const call=(path,opts)=>nodeCall(handler,path,opts);
  async function anchor(){
   const r=await call('/auth/context',{method:'POST'});
   assert.equal(r.status,200);const a=getCookie(r,cookies.flow);assert.ok(a);return a;
  }
  async function begin(role,a){
   const r=await call('/auth/'+role+'/start',{method:'POST',session:a});
   assert.equal(r.status,303);const u=new URL(r.headers.location);
   assert.equal(u.origin,GOOGLE_REVIEW.issuer);assert.equal(u.searchParams.get('redirect_uri'),GOOGLE_REVIEW.redirectUri);
   assert.equal(u.searchParams.get('code_challenge_method'),'S256');
   return {state:u.searchParams.get('state'),nonce:u.searchParams.get('nonce'),challenge:u.searchParams.get('code_challenge')};
  }
  async function finish(a,flow,identity,forged=false){
   grant={...flow,identity,forged};
   return call('/auth/callback?code=fixture-code&state='+flow.state,{session:a,headers:navigation});
  }
  assert.equal((await call('/account',{headers:navigation})).status,200);
  assert.equal((await call('/excel/index.html')).status,401);
  assert.equal((await call('/account',{requestHost:'wrong.example.invalid'})).status,421);
  assert.equal((await call('/account',{rawHeaders:['Host',host,'Host','other.example.invalid']})).status,400);
  for(const path of ['//other.example.invalid/account','/x/../account','/%61ccount','https://'+host+'/account','/account#x'])
   assert.equal((await call(path)).status,400,path);
  assert.equal((await call('/account',{method:'PUT'})).status,405);
  assert.equal((await call('/auth/context',{method:'POST',rawHeaders:['Host',host,'Origin',origin,'Content-Length','4097']})).status,413);
  assert.equal((await call('/auth/context',{method:'POST',rawHeaders:['Host',host,'Origin',origin,'Transfer-Encoding','chunked','Content-Length','0']})).status,400);
  assert.equal((await call('/auth/context',{method:'POST',rawHeaders:['Host',host,'Origin','https://wrong.example.invalid','Content-Length','0']})).status,403);
  const a=await anchor(),l=await anchor();
  let flow=await begin('admin',a);
  let denied=await finish(a,flow,learner);
  assert.equal(denied.status,403);assert.equal(getCookie(denied,cookies.admin),null);
  flow=await begin('admin',a);
  denied=await finish(a,flow,owner,true);
  assert.equal(denied.status,403);
  flow=await begin('admin',a);
  const adminLogin=await finish(a,flow,owner);
  assert.equal(adminLogin.status,303);assert.equal(adminLogin.headers.location,'/admin/studio');
  const adminSession=withCookies(a,getCookie(adminLogin,cookies.admin));
  const replayCalls=tokenCalls;
  assert.equal((await finish(a,flow,owner)).status,403);assert.equal(tokenCalls,replayCalls);
  const studio=await call('/admin/studio',{session:adminSession,headers:navigation});
  assert.equal(studio.status,200);
  const context=/name="cp-ea-admin-context" content="([a-f0-9]{64})"/.exec(studio.body.toString())[1];
  assert.equal((await call('/admin/studio.js',{session:adminSession})).status,200);
  const admin=async(path,body)=>{
   const r=await call('/admin/'+path,{session:adminSession,headers:{'X-CP-Admin-Context':context},...(body===undefined?{}:{method:'POST',body})});
   assert.equal(r.status,200,path);return parse(r).value;
  };
  const id=await admin('prepare',{email:learner.email});
  await admin('window',{minutes:10});
  const learnerFlow=await begin('learner',l);
  const registration=await finish(l,learnerFlow,learner);
  assert.equal(registration.status,403);assert.equal(parse(registration).state,'unassigned');
  let row=(await admin('studio/snapshot',undefined)).members.find(x=>x.id===id);
  assert.equal(row.approval_state,'verified');
  await admin('complete',{id,revision:row.revision});
  row=(await admin('studio/snapshot',undefined)).members.find(x=>x.id===id);assert.equal(row.status,'suspended');
  await admin('sections',{id,revision:row.revision,status:'active',mask:66});
  await admin('window',{minutes:0});
  const login=await finish(l,await begin('learner',l),learner);
  assert.equal(login.status,303);assert.equal(login.headers.location,'/excel/index.html');
  const learnerSession=withCookies(l,getCookie(login,cookies.learner));
  const landing=await call('/excel/index.html',{session:learnerSession,headers:navigation});
  assert.equal(landing.status,200);assert.match(landing.body.toString(),/section-2\//);assert.match(landing.body.toString(),/section-7\//);
  assert.doesNotMatch(landing.body.toString(),/section-1\/|never-emit-provider-token/);
  assert.equal((await call('/excel/section-1/Section_1_Study.html',{session:learnerSession})).status,403);
  assert.equal((await call('/excel/section-7/Section_7_Refresh.html',{session:learnerSession})).status,200);
  assert.equal((await call('/excel/section-7/Section_7_Refresh.html',{session:learnerSession,headers:navigation})).status,403);
  assert.equal((await call('/excel/index.html',{session:learnerSession,headers:{Range:'bytes=0-100'}})).status,403);
  assert.equal((await call('/admin/studio',{session:learnerSession})).status,401);
  for(const path of ['/private-assets.json','/excel/excel-curriculum.js','/Office_work/Excel_study/index.html','/rest/v1/incumbent_witness'])
   assert.equal((await call(path,{session:learnerSession})).status,404,path);
  assert.equal(keyCalls,1);
  handler=fresh(); // Durable SQL session, not a process-local login cache.
  assert.equal((await call('/excel/section-2/Section_2_Study.html',{session:learnerSession})).status,200);
  row=(await admin('studio/snapshot',undefined)).members.find(x=>x.id===id);
  await admin('sections',{id,revision:row.revision,status:'suspended',mask:0});
  assert.equal((await call('/excel/index.html',{session:learnerSession})).status,401);
  assert.equal((await call('/admin/studio/snapshot',{session:adminSession,headers:{'X-CP-Admin-Context':'f'.repeat(64)}})).status,401);
  assert.equal((await call('/admin/logout',{method:'POST',session:adminSession})).status,200);
  assert.equal((await call('/admin/studio',{session:adminSession})).status,401);
  assert.deepEqual((await db.query('select * from public.incumbent_witness')).rows,[{id:1,note:'SYNTHETIC_KEEP'}]);
  assert.deepEqual((await db.query('select * from auth.users')).rows,[{id:1}]);
 }finally{await db.close();await rm(work,{recursive:true,force:true});}
});
