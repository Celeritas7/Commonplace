import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomBytes,createHmac} from 'node:crypto';
import {mkdtemp,mkdir,writeFile,readFile,cp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {Readable} from 'node:stream';
import {generateKeyPair,exportJWK,SignJWT} from 'jose';
import {PGlite} from '@electric-sql/pglite';
import {preparePrivateSchemaCandidate,prepareHttpsSchemaCandidate,PREPARED_ROLES} from '../acceptance/ea-5r2-private-schema.mjs';
import {preparePrivateFunctionPayload,prepareHttpsFunctionPayload} from '../acceptance/ea-5r2-private-package.mjs';
import {GOOGLE_REVIEW,createGoogleReviewVerifier} from '../acceptance/ea-5r2-google-oidc.mjs';
import {REVIEW,reviewGoogleConfiguration} from '../acceptance/ea-5r2-prepared-gateway.mjs';
import {PROJECT_REF} from '../acceptance/ea-5r2-runtime-transport.mjs';
import {HTTPS_RPC_URL} from '../acceptance/ea-5r2-https-transport.mjs';
import {prepareHostedFunctionPayload,copyHostedRuntimeDependencies} from '../acceptance/ea-5r4-hosted-package.mjs';
import {HOSTED_COOKIES} from '../acceptance/ea-5r4-hosted-runtime.mjs';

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

// Use PGlite's transaction client, rather than passing an open SQL transaction
// across independent top-level db.exec/db.query calls. The real transport's
// identity, role flags, membership and privilege predicates stay mandatory.
// This is only a disposable in-process facade, not hosted LOGIN/TLS proof.
function fixturePools(db){
 let diagnostic='not-started';
 const rollbackMarker=Symbol('fixture rollback');
 const mark=(stage,error)=>{
  diagnostic=stage+(typeof error?.code==='string'&&/^[0-9A-Z]{5}$/.test(error.code)?':'+error.code:'');
 };
 const pools=Object.fromEntries(Object.values(PREPARED_ROLES).map(role=>[role,{
  connect:async()=>{
   let tx=null,finished=null,finish=null,started=false,settled=false,released=false;
   const settle=action=>{if(!settled&&finish){settled=true;finish(action);}};
   return {
    query:async({text,values})=>{
     assert.equal(released,false);
     let stage='unknown';
     try{
      if(text==='begin'){
       stage='begin';
       assert.equal(started,false);started=true;
       let ready,refuse;
       const open=new Promise((resolve,reject)=>{ready=resolve;refuse=reject;});
       const stop=new Promise(resolve=>{finish=resolve;});
       finished=db.transaction(async client=>{
        try{
         tx=client;
         await client.exec('set local session authorization '+role);
         // This is a real SQL observation, not a fabricated session identity.
         const identity=(await client.query('select session_user::text as session_name,current_user::text as effective_name')).rows[0];
         assert.equal(identity.session_name,role,'fixture session authorization');
         assert.equal(identity.effective_name,role,'fixture effective authorization');
         ready();
         if(await stop==='rollback')throw rollbackMarker;
        }catch(error){refuse(error);throw error;}
       }).then(()=>({ok:true}),error=>{
        refuse(error);
        return {ok:error===rollbackMarker,error};
       });
       await open;
       return {command:'BEGIN',rows:[]};
      }
      if(text==='commit'||text==='rollback'){
       stage=text;
       assert.ok(finished);
       settle(text);
       const outcome=await finished;tx=null;
       if(!outcome.ok&&text==='commit')throw outcome.error;
       if(!outcome.ok&&text==='rollback')throw outcome.error;
       return {command:text.toUpperCase(),rows:[]};
      }
      assert.ok(tx);assert.equal(settled,false);
      if(text.startsWith('set local ')){
       stage='transaction-control';
       assert.deepEqual(values,[]);
       await tx.exec(text);
       return {command:'SET',rows:[]};
      }
      stage=text.startsWith('select session_user::text ')?'identity-and-privileges':'capability-query';
      const result=await tx.query(text,values);
      if(stage==='identity-and-privileges'){
       const r=result.rows[0];
       // Explicit fixture diagnostics supplement the unchanged runtime checks.
       assert.equal(result.rows.length,1,'fixture identity row count');
       assert.equal(r.session_name,role,'fixture session role');
       assert.equal(r.effective_name,role,'fixture effective role');
       assert.equal(r.database_name,'postgres','fixture database');
       for(const key of ['safe_role','no_memberships','no_temp_or_create','no_foreign_schema']){
        if(r[key]!==true){stage='identity-'+key;assert.equal(r[key],true,'fixture predicate '+key);}
       }
      }
      return result;
     }catch(error){mark(stage,error);throw error;}
    },
    release:()=>{
     assert.equal(released,false);released=true;
     // If the transport destroys a failed connection, terminate only this
     // fixture transaction. No subsequent request may reuse its client.
     settle('rollback');
    }
   };
  }
 }]));
 return {pools,diagnostic:()=>diagnostic};
}
async function nodeCall(handler,path,{method='GET',session,body,headers={},rawHeaders,requestOrigin=origin,requestHost=new URL(requestOrigin).host}={}){
 const content=body===undefined?Buffer.alloc(0):Buffer.from(typeof body==='string'?body:JSON.stringify(body));
 const pairs=['Host',requestHost,...(method==='POST'?['Origin',requestOrigin,'Content-Length',String(content.length)]:[]),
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
for(const variant of ['direct-review','https-review','https-hosted'])test('EA-5R2 integrated sealed Node: signed identity, approval, section delivery, restart, suspension and HTTP denial ('+variant+')',async()=>{
 const https=variant!=='direct-review',hosted=variant==='https-hosted';
 const origin=hosted?'https://cp-excel-hosted-fixture.vercel.app':REVIEW.origin;
 const host=new URL(origin).host,cookies=hosted?HOSTED_COOKIES:REVIEW.cookies;
 const owner=hosted?{email:'hosted-owner@gmail.com',sub:'123456789012345678901'}:{...REVIEW.administrator,hd:'example.invalid'};
 const profile=hosted?{...GOOGLE_REVIEW,clientId:'1234567890-hostedfixtureclient.apps.googleusercontent.com',redirectUri:origin+'/auth/callback'}:GOOGLE_REVIEW;
 const work=await mkdtemp(join(tmpdir(),'cp-integrated-gateway-'));
 let db;
 try{
  // PGlite 0.3.15 initializes a fresh cluster in template1. Database selection
  // takes effect when loading initialized data, so reopen its postgres database
  // before applying the real prepared transport's identity and privilege checks.
  const seed=new PGlite();let data;
  try{data=await seed.dumpDataDir('none');}finally{await seed.close();}
  db=new PGlite({loadDataDir:data,database:'postgres'});
  assert.equal((await db.query('select current_database() name')).rows[0].name,'postgres');
  // Prime the session setting as well as the bootstrap identity so SET LOCAL
  // SESSION AUTHORIZATION restores postgres on both commit and rollback.
  await db.exec('set session authorization postgres;');
  await db.exec('create role anon nologin; create role authenticated nologin; create role authenticator nologin; create role service_role nologin; '+
   'create table public.incumbent_witness(id int primary key,note text); insert into public.incumbent_witness values(1,\'SYNTHETIC_KEEP\'); '+
   'grant usage on schema public to authenticated; revoke usage,create on schema public from public; revoke create,temporary on database postgres from public; '+
   'create schema auth; revoke usage,create on schema auth from public; create table auth.users(id int primary key); insert into auth.users values(1);');
  let fixture, pools, invoke, incumbentAcl, httpsConfig;
  if(!https){
   const candidate=await preparePrivateSchemaCandidate({mode:'review-only'});
   await db.exec(candidate.sql);
   for(const role of Object.values(PREPARED_ROLES))await db.exec('alter role '+role+' login;');
   fixture=fixturePools(db);pools=fixture.pools;
   await db.exec('grant connect on database postgres to '+Object.values(PREPARED_ROLES).join(',')+';');
  }else{
   // Reproduce the managed-schema obstacle without changing its permissions.
   await db.exec("grant usage on schema public to anon; create schema synthetic_managed; grant usage on schema synthetic_managed to public;");
   const acl=async()=>(await db.query("select nspname,nspacl::text acl from pg_namespace where nspname in ('public','auth','synthetic_managed') order by nspname")).rows;
   incumbentAcl=await acl();
   const candidate=await prepareHttpsSchemaCandidate({mode:'review-only'});
   await db.exec(candidate.sql);
   assert.equal((await db.query("select pg_has_role(current_user,'cp_excel_owner','SET') value")).rows[0].value,true);
   const secrets=Object.fromEntries(['admission','delivery','admin'].map(cap=>[cap,randomBytes(32).toString('hex')]));
   await db.transaction(async tx=>{
    await tx.exec('set local role cp_excel_owner');
    for(const [cap,key] of Object.entries(secrets))await tx.query('insert into cp_excel_rpc_private.capability_keys values($1,decode($2,\'hex\'))',[cap,key]);
   });
   let diagnostic='https-not-started';
   const rpc=async(body,role='anon')=>db.transaction(async tx=>{
    await tx.exec('set local role '+role);
    return (await tx.query('select public.cp_excel_https_v1($1::text,$2::bigint,$3::text,$4::text,$5::text) value',[body.capability,body.issued_at,body.nonce,body.request,body.proof])).rows[0].value;
   });
   const signed=(cap,op,args,issued_at=Math.floor(Date.now()/1000))=>{
    const nonce=randomBytes(32).toString('hex'),request=JSON.stringify({op,args});
    return {capability:cap,issued_at,nonce,request,proof:createHmac('sha256',Buffer.from(secrets[cap],'hex')).update(['cp-excel-rpc-v1',cap,String(issued_at),nonce,request].join('\n')).digest('hex')};
   };
   const body=signed('delivery','http_learner_sections',['a'.repeat(64),'b'.repeat(64)]);
   assert.deepEqual(await rpc({...body,proof:'0'.repeat(64)}),{accepted:false});
   assert.deepEqual(await rpc({...body,request:JSON.stringify({op:'close_session',args:['b'.repeat(64)]})}),{accepted:false});
   assert.deepEqual(await rpc(signed('delivery','admin_action',['a','b','directory',[]])),{accepted:false});
   assert.deepEqual(await rpc(signed('delivery','http_learner_sections',['a','b'],Math.floor(Date.now()/1000)-60)),{accepted:false});
   assert.deepEqual(await rpc(body),{accepted:true,value:0});
   assert.deepEqual(await rpc(body),{accepted:false});
   await assert.rejects(()=>rpc(signed('delivery','http_learner_sections',['a','b']),'authenticated'),e=>e.code==='42501');
   for(const table of ['cp_excel_rpc_private.capability_keys','cp_excel_private.members','public.incumbent_witness','auth.users']){
    await assert.rejects(()=>db.transaction(async tx=>{await tx.exec('set local role anon');await tx.query('select * from '+table);}),e=>e.code==='42501');
   }
   assert.deepEqual(await acl(),incumbentAcl);
   assert.equal((await db.query("select count(*)::int n from pg_roles where rolname like 'cp_excel_%' and rolcanlogin")).rows[0].n,0);
   assert.equal((await db.query("select has_schema_privilege('cp_excel_delivery','synthetic_managed','USAGE') value")).rows[0].value,true);
   const transport=async(url,opts)=>{
    assert.equal(url,HTTPS_RPC_URL);assert.equal(opts.method,'POST');assert.equal(opts.redirect,'error');assert.equal(opts.cache,'no-store');
    assert.equal(opts.headers.Authorization,undefined);assert.ok(opts.headers.apikey.startsWith('sb_publishable_'));
    for(const secret of Object.values(secrets))assert.ok(!opts.body.includes(secret));
    try{return json(await rpc(JSON.parse(opts.body)));}catch(error){diagnostic='https-sql:'+String(error.code??'unknown');throw error;}
   };
   fixture={diagnostic:()=>diagnostic};
   httpsConfig={mode:'review-only',projectRef:PROJECT_REF,publishableKey:'sb_publishable_fixture_only_1234567890',keys:secrets,transport};
  }
  const pack=hosted?await prepareHostedFunctionPayload({mode:'hosted-candidate',sourceCommit}):await (https?prepareHttpsFunctionPayload:preparePrivateFunctionPayload)({mode:'review-only',sourceCommit});
  const dir=join(work,hosted?'excel-hosted.func':'excel-review.func');
  for(const file of pack.inventory){
   const dest=join(work,file.path),bytes=pack.file(file.path);
   assert.equal(hash(bytes),file.sha256);await mkdir(dirname(dest),{recursive:true});await writeFile(dest,bytes,{mode:0o600});
  }
  // Materialize the same exact runtime dependency closure as production
  // staging, rather than copying only jose into the isolated hosted fixture.
  // The direct/HTTPS review graph still needs only jose for this test.
  await mkdir(join(dir,'node_modules'),{recursive:true});
  if(hosted)await copyHostedRuntimeDependencies(join(dir,'node_modules'));
  else await cp(fileURLToPath(new URL('../node_modules/jose',import.meta.url)),join(dir,'node_modules','jose'),{recursive:true});
  const manifest=JSON.parse(await readFile(join(dir,'package.json'),'utf8'));
  for(const name of hosted?Object.keys(manifest.dependencies):['jose']){
   const installed=JSON.parse(await readFile(join(dir,'node_modules',name,'package.json'),'utf8'));
   assert.equal(installed.version,manifest.dependencies[name],name);
  }
  if(hosted){
   // Verify the workbook validator resolves its transitive dependencies
   // entirely from this sealed private runtime, not the source checkout.
   const {inspectAttachment}=await import(pathToFileURL(join(dir,'materials/file-policy.mjs')).href);
   assert.equal(typeof inspectAttachment,'function');
   const template=JSON.parse((await readFile(join(dir,'workbook-templates.json'))).toString('utf8')).files.find(f=>f.family==='D2'&&f.scenario==='general-office'&&f.kind==='practice');
   const receipt=await inspectAttachment(Buffer.from(template.file.data,'base64'),template.file.filename);
   assert.equal(receipt.sha256,template.file.sha256);
  }
  const {createPreparedReviewGateway,createPreparedHttpsReviewGateway}=await import(pathToFileURL(join(dir,'ea-5r2-prepared-gateway.mjs')).href);
  const {createReviewNodeHandler}=await import(pathToFileURL(join(dir,'ea-5r2-node-review-adapter.mjs')).href);
  const payload=await readFile(join(dir,'private-assets.json'));
  if(https){
   const {createReviewHttpsTransport}=await import(pathToFileURL(join(dir,'ea-5r2-https-transport.mjs')).href);
   invoke=createReviewHttpsTransport(httpsConfig);
  }
  let grant=null,tokenCalls=0,keyCalls=0;
  const now=Date.now;
  const googleTransport=async(url,opts)=>{
   assert.equal(opts.redirect,'error');assert.equal(opts.cache,'no-store');assert.ok(opts.signal);
   if(url===profile.jwksEndpoint){keyCalls++;return json({keys:[keys[0]]});}
   assert.equal(url,profile.tokenEndpoint);tokenCalls++;
   assert.ok(grant);
   const params=new URLSearchParams(opts.body);
   assert.equal(params.get('client_id'),profile.clientId);
   assert.equal(params.get('redirect_uri'),profile.redirectUri);
   if(hosted)assert.equal(params.get('client_secret'),'disposable-hosted-secret-only');else assert.match(params.get('client_secret'),/^not-a-real-google-credential/);
   assert.equal(params.get('grant_type'),'authorization_code');
   assert.equal(params.get('code'),'fixture-code');
   assert.equal(createHash('sha256').update(params.get('code_verifier')).digest('base64url'),grant.challenge);
   const t=Math.floor(now()/1000),claims={iss:profile.issuer,aud:profile.clientId,
    ...grant.identity,email_verified:true,nonce:grant.nonce,iat:t,exp:t+3600};
   const token=await sign(claims,grant.forged?1:0);
   return json({id_token:token,access_token:'never-emit-provider-token',refresh_token:'never-emit-refresh-token'});
  };
  const options={mode:'review-only',payload,metadata:pack.metadata,...(https?{invoke}:{pools}),googleTransport,now};
  const createGateway=https?createPreparedHttpsReviewGateway:createPreparedReviewGateway;
  const hostedRuntime=hosted?await import(pathToFileURL(join(dir,'ea-5r4-hosted-runtime.mjs')).href):null;
  const env=hosted?{CP_EXCEL_GATEWAY_ENABLED:'true',VERCEL_ENV:'production',VERCEL_PROJECT_PRODUCTION_URL:host,
   CP_EXCEL_PROJECT_REF:PROJECT_REF,CP_EXCEL_LEARNER_ORIGIN:origin,CP_EXCEL_ADMIN_EMAIL:owner.email,CP_EXCEL_ADMIN_SUB:owner.sub,
   CP_EXCEL_GOOGLE_CLIENT_ID:profile.clientId,CP_EXCEL_GOOGLE_CLIENT_SECRET:'disposable-hosted-secret-only',
   CP_EXCEL_PUBLISHABLE_KEY:httpsConfig.publishableKey,CP_EXCEL_ADMISSION_KEY:httpsConfig.keys.admission,
   CP_EXCEL_DELIVERY_KEY:httpsConfig.keys.delivery,CP_EXCEL_ADMIN_KEY:httpsConfig.keys.admin}:null;
  const transport=async(url,opts)=>url===HTTPS_RPC_URL?httpsConfig.transport(url,opts):googleTransport(url,opts);
  const fresh=()=>hosted?hostedRuntime.createHostedHandler({env,payload,metadata:pack.metadata,transport,now}):createReviewNodeHandler({mode:'review-only',gateway:createGateway(options)});
  if(hosted){
   for(const patch of [{CP_EXCEL_GATEWAY_ENABLED:'false'},{VERCEL_ENV:'preview'},{VERCEL_PROJECT_PRODUCTION_URL:'wrong.vercel.app'},
    {CP_EXCEL_LEARNER_ORIGIN:'https://commonplace-gamma.vercel.app'},{CP_EXCEL_ADMIN_SUB:'invalid'},{CP_EXCEL_ADMIN_KEY:env.CP_EXCEL_DELIVERY_KEY},
    {CP_EXCEL_PROJECT_REF:'wrong'},{NODE_TLS_REJECT_UNAUTHORIZED:'0'},{CP_EXCEL_GOOGLE_CLIENT_SECRET:''}]){
    let calls=0;
    const disabled=hostedRuntime.createHostedHandler({env:{...env,...patch},payload,metadata:pack.metadata,transport:()=>{calls++;throw Error('No provider call permitted');},now});
    const r=await nodeCall(disabled,'/account',{requestOrigin:origin});assert.equal(r.status,503);
    assert.match(r.headers['cache-control'],/no-store/);assert.equal(calls,0);
   }
   assert.equal((await nodeCall(fresh(),'/',{requestOrigin:origin})).headers.location,'/account');
   assert.equal(pack.publicAssetCount,0);assert.equal(pack.deploymentAllowed,false);
   const actualEntry=(await import(pathToFileURL(join(dir,'index.mjs')).href)).default;
   assert.equal((await nodeCall(actualEntry,'/account',{requestOrigin:origin})).status,503);
  }
  let handler=fresh();
  assert.throws(()=>createGateway({...options,mode:'production'}));
  assert.throws(()=>createGateway({...options,origin:'https://live.example.org'}));
  assert.throws(()=>createGateway({...options,metadata:{...pack.metadata,expectedSha256:'0'.repeat(64)}}));
  assert.throws(()=>createReviewNodeHandler({mode:'review-only',gateway:async()=>new Response('bypass')}));
  const call=async(path,opts)=>{
   const response=await nodeCall(handler,path,{requestOrigin:origin,...opts});
   assert.notEqual(response.status,503,'Unexpected unavailable response; disposable database stage: '+fixture.diagnostic());
   return response;
  };
  async function anchor(){
   const r=await call('/auth/context',{method:'POST'});
   assert.equal(r.status,200);const a=getCookie(r,cookies.flow);assert.ok(a);return a;
  }
  async function begin(role,a){
   const r=await call('/auth/'+role+'/start',{method:'POST',session:a});
   assert.equal(r.status,303);const u=new URL(r.headers.location);
   assert.equal(u.origin,profile.issuer);assert.equal(u.searchParams.get('redirect_uri'),profile.redirectUri);
   assert.equal(u.searchParams.get('code_challenge_method'),'S256');
   return {state:u.searchParams.get('state'),nonce:u.searchParams.get('nonce'),challenge:u.searchParams.get('code_challenge')};
  }
  async function finish(a,flow,identity,forged=false){
   grant={...flow,identity,forged};
   return call('/auth/callback?code=fixture-code&state='+flow.state,{session:a,headers:navigation});
  }
  const accountPage=await call('/account',{headers:navigation});
  assert.equal(accountPage.status,200);
  if(hosted){
   assert.match(accountPage.body.toString(),/Commonplace/);
   assert.match(accountPage.body.toString(),/action="\/auth\/learner\/start"/);
   assert.doesNotMatch(accountPage.body.toString(),/\/auth\/admin\/start|\/admin\/logout|Admin Studio/);
   const adminAccount=await call('/admin/account',{headers:navigation});
   assert.equal(adminAccount.status,200);
   assert.match(adminAccount.body.toString(),/action="\/auth\/admin\/start"/);
   assert.doesNotMatch(adminAccount.body.toString(),/\/auth\/learner\/start|\/learner\/logout/);
   assert.equal(adminAccount.headers['referrer-policy'],'same-origin');
  }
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
  assert.equal(registration.status,403);
  if(hosted){
   assert.match(registration.headers['content-type'],/^text\/html/);
   assert.match(registration.body.toString(),/Access awaiting approval/);
  }else assert.equal(parse(registration).state,'unassigned');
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
  if(hosted){
   assert.match(landing.body.toString(),/class="hero"/);
   assert.match(landing.body.toString(),/2 available/);
   assert.match(landing.body.toString(),/class="lesson ea-locked-card" data-section="1"/);
   assert.match(landing.body.toString(),/class="lesson" data-section="2"/);
   assert.match(landing.headers['content-security-policy'],/script-src 'self' 'sha256-/);
   assert.doesNotMatch(landing.body.toString(),/offline-entry\.js|excel-offline\.js|VBA_macros/);
   assert.equal((await call('/excel/section-1/Section_1_Study.html',{session:learnerSession,headers:navigation})).status,403);
  }
  assert.equal((await call('/excel/section-1/Section_1_Study.html',{session:learnerSession})).status,403);
  assert.equal((await call('/excel/section-7/Section_7_Refresh.html',{session:learnerSession})).status,200);
  assert.equal((await call('/excel/section-7/Section_7_Refresh.html',{session:learnerSession,headers:navigation})).status,403);
  assert.equal((await call('/excel/index.html',{session:learnerSession,headers:{Range:'bytes=0-100'}})).status,403);
  assert.equal((await call('/admin/studio',{session:learnerSession})).status,401);
  // Independently anchored synthetic browser contexts must not share an
  // authorization decision, even when the gateway process remains warm.
  const unrelatedAnchor=await anchor();
  assert.equal((await call('/excel/index.html',{session:adminSession})).status,401);
  assert.equal((await call('/learner/status',{session:unrelatedAnchor})).status,401);
  assert.equal((await call('/learner/status',{session:withCookies(unrelatedAnchor,getCookie(login,cookies.learner))})).status,401);
  assert.equal((await call('/admin/studio',{session:withCookies(unrelatedAnchor,getCookie(adminLogin,cookies.admin))})).status,401);
  // The denied requests must leave both legitimate sessions usable.
  assert.equal((await call('/learner/status',{session:learnerSession})).status,200);
  assert.equal((await call('/admin/studio',{session:adminSession})).status,200);
  for(const path of ['/private-assets.json','/excel/excel-curriculum.js','/Office_work/Excel_study/index.html','/rest/v1/incumbent_witness'])
   assert.equal((await call(path,{session:learnerSession})).status,404,path);
  assert.equal(keyCalls,1);
  handler=fresh(); // Durable SQL session, not a process-local login cache.
  assert.equal((await call('/excel/section-2/Section_2_Study.html',{session:learnerSession})).status,200);
  row=(await admin('studio/snapshot',undefined)).members.find(x=>x.id===id);
  await admin('sections',{id,revision:row.revision,status:'suspended',mask:0});
  assert.equal((await call('/excel/index.html',{session:learnerSession})).status,401);
  // Combined acceptance: suspension, restart, restoration and revocation
  // with the existing synthetic learner and sealed gateway.
  handler=fresh();
  assert.equal((await call('/learner/status',{session:learnerSession})).status,401);
  assert.equal((await finish(l,await begin('learner',l),learner)).status,403);
  row=(await admin('studio/snapshot',undefined)).members.find(x=>x.id===id);
  await admin('sections',{id,revision:row.revision,status:'active',mask:1});
  assert.equal((await call('/excel/index.html',{session:learnerSession})).status,401);
  const restored=await finish(l,await begin('learner',l),learner);
  assert.equal(restored.status,303);
  const restoredSession=withCookies(l,getCookie(restored,cookies.learner));
  assert.deepEqual(parse(await call('/learner/status',{session:restoredSession})),{state:'ready',section:'office.excel',sectionMask:1});
  assert.equal((await call('/excel/section-1/Section_1_Study.html',{session:restoredSession})).status,200);
  assert.equal((await call('/excel/section-7/Section_7_Refresh.html',{session:restoredSession})).status,403);
  assert.match(landing.headers['cache-control'],/private, no-store/);
  assert.equal(landing.headers.vary,'Cookie');
  const loggedOut=await call('/learner/logout',{method:'POST',session:restoredSession});
  assert.equal(loggedOut.status,200);
  assert.equal(getCookie(loggedOut,cookies.learner),null);
  handler=fresh();
  assert.equal((await call('/excel/index.html',{session:restoredSession})).status,401);
  const finalLogin=await finish(l,await begin('learner',l),learner);
  assert.equal(finalLogin.status,303);
  const finalSession=withCookies(l,getCookie(finalLogin,cookies.learner));
  assert.equal((await call('/excel/index.html',{session:finalSession})).status,200);
  row=(await admin('studio/snapshot',undefined)).members.find(x=>x.id===id);
  await admin('sections',{id,revision:row.revision,status:'revoked',mask:0});
  handler=fresh();
  assert.equal((await call('/excel/index.html',{session:finalSession})).status,401);
  assert.equal((await finish(l,await begin('learner',l),learner)).status,403);
  row=(await admin('studio/snapshot',undefined)).members.find(x=>x.id===id);
  assert.equal(row.status,'revoked');assert.equal(row.section_mask,0);
  assert.equal((await call('/admin/studio/snapshot',{session:adminSession,headers:{'X-CP-Admin-Context':'f'.repeat(64)}})).status,401);
  assert.equal((await call('/admin/logout',{method:'POST',session:adminSession})).status,200);
  assert.equal((await call('/admin/studio',{session:adminSession})).status,401);
  assert.deepEqual((await db.query('select session_user::text session_name,current_user::text effective_name')).rows,
   [{session_name:'postgres',effective_name:'postgres'}]);
  assert.deepEqual((await db.query('select * from public.incumbent_witness')).rows,[{id:1,note:'SYNTHETIC_KEEP'}]);
  assert.deepEqual((await db.query('select * from auth.users')).rows,[{id:1}]);
  if(https)assert.deepEqual((await db.query("select nspname,nspacl::text acl from pg_namespace where nspname in ('public','auth','synthetic_managed') order by nspname")).rows,incumbentAcl);
 }finally{try{await db?.close();}finally{await rm(work,{recursive:true,force:true});}}
});
