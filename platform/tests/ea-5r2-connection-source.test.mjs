import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,mkdtemp,chmod,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer,connect as tlsConnect} from 'node:tls';
import {execFile,spawn} from 'node:child_process';
import {promisify} from 'node:util';
import pg from 'pg';
import {
 assertConnectionArguments,assertLocalDockerContext,parseLoopbackPort,connectionOptions,
 connectionTransaction,cleanupAll,makeConnectionCertificates,ORIGINAL_SOURCES,CONNECTION_AUTHORITY,
 startupFailureCategory,commandFailureCategory,fixtureFailureCode,CONNECTION_IMAGE_REFERENCE
} from '../acceptance/ea-5r2-connection-local.mjs';

const endpoint={host:'127.0.0.1',port:6543},password='a'.repeat(64),dummyCa='-----BEGIN CERTIFICATE-----\nfixture\n-----END CERTIFICATE-----';
const isCode=code=>error=>error?.code===code;
const localContext=[{Name:'default',Endpoints:{docker:{Host:'unix:///var/run/docker.sock',SkipTLSVerify:false}}}];

test('EA-5R2 connection entry refuses target overrides before local orchestration',async()=>{
 assert.equal(assertConnectionArguments(['--local-fixture']),true);
 for(const args of [[],['--url','postgresql://example.invalid/db'],['--local-fixture','--host','127.0.0.1'],['--local-fixture','--local-fixture'],null])
  assert.throws(()=>assertConnectionArguments(args),isCode('EA_CONNECTION_LOCAL_FIXTURE_REQUIRED'));
 const {stdout,stderr}=await promisify(execFile)(process.execPath,['acceptance/ea-5r2-connection-local.mjs','--host','example.invalid'],{cwd:new URL('../',import.meta.url),encoding:'utf8'}).then(
  ()=>assert.fail('invalid CLI unexpectedly succeeded'),error=>error);
 assert.equal(stdout,'');assert.equal(stderr,'EA_CONNECTION_LOCAL_FIXTURE_REQUIRED\n');
 assert.equal(Object.values(CONNECTION_AUTHORITY).every(v=>v===false),true);
});

test('EA-5R2 local Docker custody and loopback binding reject remote contexts and broad publications',()=>{
 assert.equal(assertLocalDockerContext(localContext,{}),true);
 for(const env of [{DOCKER_HOST:'tcp://example.invalid:2375'},{DOCKER_HOST:'unix:///var/run/docker.sock'},{DOCKER_CONTEXT:'remote'},{DOCKER_CERT_PATH:'/tmp/certs'},{DOCKER_TLS_VERIFY:'1'},{NODE_TLS_REJECT_UNAUTHORIZED:'0'}])
  assert.throws(()=>assertLocalDockerContext(localContext,env));
 for(const context of [[],{},[{Name:'remote',Endpoints:{docker:{Host:'unix:///var/run/docker.sock'}}}],[{Name:'default',Endpoints:{docker:{Host:'ssh://example.invalid'}}}],[{Name:'default',Endpoints:{docker:{Host:'tcp://127.0.0.1:2375'}}}]])
  assert.throws(()=>assertLocalDockerContext(context,{}),isCode('EA_CONNECTION_REMOTE_DOCKER_REFUSED'));
 assert.deepEqual(parseLoopbackPort([{HostIp:'127.0.0.1',HostPort:'12345'}]),{host:'127.0.0.1',port:12345});
 for(const binding of [null,[],[{HostIp:'0.0.0.0',HostPort:'12345'}],[{HostIp:'::',HostPort:'12345'}],[{HostIp:'127.0.0.1',HostPort:'65536'}],[{HostIp:'127.0.0.1',HostPort:'12x'}],[{HostIp:'127.0.0.1',HostPort:'12345'},{HostIp:'0.0.0.0',HostPort:'12345'}]])
  assert.throws(()=>parseLoopbackPort(binding),isCode('EA_CONNECTION_NONLOCAL_TARGET_REFUSED'));
});

test('EA-5R2 actual pg client options bind capability credentials, TLS and timeouts despite ambient PG settings',()=>{
 const poisoned={PGHOST:'example.invalid',PGPORT:'5432',PGUSER:'postgres',PGPASSWORD:'ambient-sensitive-sentinel',PGDATABASE:'foreign',PGSSLMODE:'no-verify',PGAPPNAME:'foreign',PGOPTIONS:'-c search_path=public',PGSSLNEGOTIATION:'direct'};
 const prior=Object.fromEntries(Object.keys(poisoned).map(key=>[key,process.env[key]]));
 try{
  Object.assign(process.env,poisoned);
  const options=connectionOptions(endpoint,'ea_c1_delivery',password,dummyCa),client=new pg.Client(options),p=client.connectionParameters;
  assert.equal(p.host,'127.0.0.1');assert.equal(p.port,6543);assert.equal(p.database,'ea_connection_fixture');
  assert.equal(p.user,'ea_c1_delivery');assert.equal(p.password,password);assert.equal(p.ssl.rejectUnauthorized,true);assert.equal(p.ssl.ca,dummyCa);
  assert.equal(p.sslnegotiation,'postgres');assert.equal(p.application_name,'ea-5r2-disposable-ea_c1_delivery');
  assert.equal(p.options,'-c search_path=pg_catalog -c statement_timeout=3000 -c lock_timeout=1000 -c idle_in_transaction_session_timeout=5000');
  assert.equal(options.max,2);assert.equal(options.connectionTimeoutMillis,2000);assert.equal(Object.hasOwn(options,'connectionString'),false);
 }finally{for(const [key,value] of Object.entries(prior))if(value===undefined)delete process.env[key];else process.env[key]=value;}
 for(const bad of [{host:'example.invalid',port:6543},{host:'::1',port:6543},{host:'127.0.0.1',port:0},{host:'127.0.0.1',port:'6543'},{...endpoint,connectionString:'postgresql://example.invalid/db'}])
  assert.throws(()=>connectionOptions(bad,'ea_c1_delivery',password,dummyCa),isCode('EA_CONNECTION_NONLOCAL_TARGET_REFUSED'));
 for(const role of ['postgres','service_role','ea_c1_owner','authenticated','unknown'])
  assert.throws(()=>connectionOptions(endpoint,role,password,dummyCa),isCode('EA_CONNECTION_UNREVIEWED_ROLE_REFUSED'));
});

test('EA-5R2 TLS policy verifies real loopback CA and hostname and refuses independent negative controls',async()=>{
 const work=await mkdtemp(join(tmpdir(),'ea-connection-tls-test-'));await chmod(work,0o700);
 let server;
 try{
  const certificates=await makeConnectionCertificates(work);
  assert.equal((await stat(work)).mode&0o777,0o700);
  assert.equal((await stat(certificates.serverKey)).mode&0o777,0o600);
  server=createServer({key:await readFile(certificates.serverKey),cert:await readFile(certificates.serverCert),minVersion:'TLSv1.2'},socket=>socket.end());
  server.on('tlsClientError',()=>{});
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  const target={host:'127.0.0.1',port:server.address().port},ssl=connectionOptions(target,'ea_c1_delivery',password,certificates.ca).ssl;
  const connect=options=>new Promise((resolve,reject)=>{
   const socket=tlsConnect({...target,...options});let authorized=false;
   socket.once('secureConnect',()=>{authorized=socket.authorized;socket.end();});
   socket.once('error',reject);socket.once('close',()=>{if(authorized)resolve(true);});
  });
  assert.equal(await connect(ssl),true);
  await assert.rejects(()=>connect({...ssl,ca:certificates.untrustedCa}),error=>['UNABLE_TO_VERIFY_LEAF_SIGNATURE','UNABLE_TO_GET_ISSUER_CERT_LOCALLY','SELF_SIGNED_CERT_IN_CHAIN'].includes(error.code));
  await assert.rejects(()=>connect({...ssl,servername:'wrong.example.invalid'}),isCode('ERR_TLS_CERT_ALTNAME_INVALID'));
 }finally{
  if(server)await new Promise(resolve=>server.close(resolve));
  await rm(work,{recursive:true,force:true});
 }
});

test('EA-5R2 transaction wrapper commits once, rolls back failures and destroys failed rollback connections',async()=>{
 const calls=[];let invocation=0,rollbackFails=false;
 const client={query:async sql=>{calls.push(sql);if(sql==='rollback'&&rollbackFails)throw new Error('private rollback detail');},release:destroy=>calls.push(['release',destroy])};
 const pool={connect:async()=>client};
 assert.equal(await connectionTransaction(pool,async()=>{invocation++;return 7;}),7);
 assert.deepEqual(calls,['begin','commit',['release',false]]);calls.length=0;
 const original=Object.assign(new Error('private SQL/credential payload'),{code:'23505'});
 await assert.rejects(()=>connectionTransaction(pool,async()=>{invocation++;throw original;}),error=>error===original);
 assert.deepEqual(calls,['begin','rollback',['release',false]]);calls.length=0;rollbackFails=true;
 await assert.rejects(()=>connectionTransaction(pool,async()=>{invocation++;throw original;}),error=>error===original);
 assert.deepEqual(calls,['begin','rollback',['release',true]]);assert.equal(invocation,3);
});

test('EA-5R2 cleanup attempts every owned resource and never prints sensitive failure detail',async()=>{
 const calls=[];
 await assert.rejects(()=>cleanupAll([
  async()=>{calls.push('credentials');},async()=>{calls.push('container');throw new Error('private-secret-sentinel');},async()=>{calls.push('connections');}
 ]),error=>error.code==='EA_CONNECTION_CLEANUP_FAILED'&&!error.message.includes('private-secret-sentinel'));
 assert.deepEqual(calls,['connections','container','credentials']);
 calls.length=0;
 await assert.rejects(()=>cleanupAll([
  async()=>{calls.push('credentials');},async()=>{calls.push('container');},async()=>new Promise(()=>{})
 ],{timeoutMs:20}),isCode('EA_CONNECTION_CLEANUP_FAILED'));
 assert.deepEqual(calls,['container','credentials'],'a stuck drain cannot prevent container and credential cleanup');
});

test('EA-5R2 SIGINT and SIGTERM reach bounded finally cleanup and exit without credential output',async()=>{
 for(const signalName of ['SIGINT','SIGTERM']){
  const work=await mkdtemp(join(tmpdir(),'ea-connection-cancel-test-'));
  const moduleUrl=new URL('../acceptance/ea-5r2-connection-local.mjs',import.meta.url).href;
  const code=`import {withConnectionCancellation,cleanupAll} from ${JSON.stringify(moduleUrl)};
import {writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
await withConnectionCancellation(async signal=>{
 const keepAlive=setInterval(()=>{},1000);
 try {
  await writeFile(join(process.argv[1],'credential'),'synthetic-private-sentinel',{mode:0o600});
  process.stdout.write('READY\\n');
  await new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));
 } finally { clearInterval(keepAlive);await cleanupAll([()=>rm(process.argv[1],{recursive:true,force:true})]); }
}).catch(error=>{process.stderr.write(error.code+'\\n');process.exitCode=1;});`;
  const child=spawn(process.execPath,['--input-type=module','-e',code,work],{stdio:['ignore','pipe','pipe']});
  let stdout='',stderr='',timer;
  try{
   const ended=new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',(code,signal)=>resolve({code,signal}));});
   child.stderr.on('data',chunk=>{stderr+=chunk;});
   await new Promise((resolve,reject)=>{
    timer=setTimeout(()=>reject(new Error('cancellation child did not become ready')),5000);
    child.stdout.on('data',chunk=>{stdout+=chunk;if(stdout==='READY\n'){clearTimeout(timer);resolve();}});
    child.once('error',reject);
   });
   child.kill(signalName);
   const result=await Promise.race([ended,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('cancellation child did not terminate')),5000);})]);
   clearTimeout(timer);assert.deepEqual(result,{code:1,signal:null});
   assert.equal(stdout,'READY\n');assert.equal(stderr,'EA_CONNECTION_CANCELLED\n');
   await assert.rejects(()=>stat(work),error=>error.code==='ENOENT');
  }finally{clearTimeout(timer);if(child.exitCode===null)child.kill('SIGKILL');await rm(work,{recursive:true,force:true});}
 }
});

test('EA-5R2 original C1 and C2 artifacts remain exactly pinned',async()=>{
 for(const [path,expected] of Object.entries(ORIGINAL_SOURCES)){
  const bytes=await readFile(new URL('../'+path,import.meta.url));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),expected,path);
 }
});

test('EA-5R2 startup retry is restricted to recognized fixture startup failures',()=>{
 for(const code of ['ECONNREFUSED','ECONNRESET','EPIPE','ETIMEDOUT','57P03','57P01'])
  assert.equal(startupFailureCategory(Object.assign(new Error('private payload'),{code})).retry,true);
 for(const message of ['Connection terminated unexpectedly','Connection terminated','Connection terminated due to connection timeout','timeout expired'])
  assert.equal(startupFailureCategory(new Error(message)).retry,true);
 for(const code of ['28P01','28000','42501','ERR_TLS_CERT_ALTNAME_INVALID','UNABLE_TO_VERIFY_LEAF_SIGNATURE','CERT_HAS_EXPIRED','XX000'])
  assert.equal(startupFailureCategory(Object.assign(new Error('Connection terminated unexpectedly'),{code})).retry,false);
 assert.deepEqual(startupFailureCategory(new Error('private payload')), {retry:false,category:'STARTUP_UNCLASSIFIED'});
 assert.match(CONNECTION_IMAGE_REFERENCE,/^postgres@sha256:[a-f0-9]{64}$/);
});
test('EA-5R2 preparation diagnostics classify fixed categories without exposing raw error material',()=>{
 for(const [stderr,expected] of [
  ['toomanyrequests: private sentinel','REGISTRY_RATE_LIMIT'],
  ['manifest unknown: private sentinel','IMAGE_MANIFEST_UNAVAILABLE'],
  ['pull access denied private sentinel','REGISTRY_AUTH_REFUSED'],
  ['Cannot connect to the Docker daemon private sentinel','DOCKER_DAEMON_UNAVAILABLE'],
  ['no space left on device private sentinel','DISK_SPACE_EXHAUSTED'],
  ['TLS handshake timeout private sentinel','COMMAND_NETWORK_TRANSIENT'],
  ['private sentinel','LOCAL_COMMAND_FAILED']
 ])assert.equal(commandFailureCategory({stderr}),expected);
 assert.equal(fixtureFailureCode('pull_pinned_postgres_image',{code:'EA_CONNECTION_REGISTRY_RATE_LIMIT',message:'private sentinel'}),'EA_CONNECTION_FIXTURE_FAILED_PULL_PINNED_POSTGRES_IMAGE_REGISTRY_RATE_LIMIT');
 assert.equal(fixtureFailureCode('wait_verified_postgres_startup',{code:'EA_CONNECTION_TLS_VERIFICATION_REFUSED',message:'private sentinel'}),'EA_CONNECTION_FIXTURE_FAILED_WAIT_VERIFIED_POSTGRES_STARTUP_TLS_VERIFICATION_REFUSED');
 assert.equal(fixtureFailureCode('install_original_disposable_fixture',{code:'42501',detail:'private sentinel'}),'EA_CONNECTION_FIXTURE_FAILED_INSTALL_ORIGINAL_DISPOSABLE_FIXTURE_42501');
 assert.equal(fixtureFailureCode('verify_postgres_version',{code:'EA_CONNECTION_PRIVATE_SENTINEL'}),'EA_CONNECTION_FIXTURE_FAILED_VERIFY_POSTGRES_VERSION_UNCLASSIFIED');
 assert.equal(fixtureFailureCode('audit_original_disposable_fixture',new assert.AssertionError({message:'private sentinel'})),'EA_CONNECTION_FIXTURE_FAILED_AUDIT_ORIGINAL_DISPOSABLE_FIXTURE_ASSERTION');
});
