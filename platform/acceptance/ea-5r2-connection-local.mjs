import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {mkdtemp,readFile,writeFile,chmod,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import pg from 'pg';
import {createCapabilityTransport} from './ea-5r2-runtime-transport.mjs';
import {runNativePreservation} from './ea-5r2-preservation-native.mjs';

// This runner has no hosted endpoint, pooler, Vercel application, or activation path.
// Its only administrator credential belongs to its own temporary Docker database.
export const CONNECTION_IMAGE='postgres:17.6-bookworm';
// Exact repository digest from the successful #277 native qualification.
export const CONNECTION_IMAGE_REFERENCE='postgres@sha256:f3bd19c606e442c3d7bdfa8002e03fe260a1023351e0ea4598032022b68dd6e3';
export const CONNECTION_ROLES=Object.freeze({admission:'ea_c1_admission',delivery:'ea_c1_delivery',admin:'ea_c1_admin'});
export const CONNECTION_AUTHORITY=Object.freeze({hostedQualified:false,supavisorQualified:false,vercelQualified:false,productionQualified:false,friendAccessReady:false,deploymentAuthorized:false});
export const ORIGINAL_SOURCES=Object.freeze({
 'tests/ea-5r2c1-private-learner-fixture.sql':'6746bb02dc72e229d53946c8d754a49ebc0df2d3a55a2feb553bb1db0c7aaf3b',
 'tests/ea-5r2c1-role-audit.sql':'eeaf19ad38d3552cb7bcacdee36fca31baf46e99b3ff3ee2be320f7ca8e98100',
 'tests/ea-5r2c1-private-learner.test.mjs':'dd8ea81afc5f3e76e07737bc0572e44cef9b3da7a15ff91cd04a6ac1bc0391f9',
 'acceptance/EA-5R2C2-CONNECTION-HOSTING-PREFLIGHT.md':'7f061313bb4934d8da06a9894c7b67a3a979a2e5072354ea3d0ad852d35fbf0f'
});
const platform=fileURLToPath(new URL('../',import.meta.url));
const DATABASE='ea_connection_fixture';
const exec=promisify(execFile);
const sha=value=>createHash('sha256').update(value).digest('hex');
const secret=()=>randomBytes(32).toString('hex');
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const fixedError=code=>Object.assign(new Error(code),{code});
const requireFixture=(condition,code)=>{if(!condition)throw fixedError(code);};

export function assertConnectionArguments(args){
 requireFixture(Array.isArray(args)&&args.length===1&&args[0]==='--local-fixture','EA_CONNECTION_LOCAL_FIXTURE_REQUIRED');
 return true;
}

export function assertLocalDockerContext(context,env=process.env){
 requireFixture(!['DOCKER_HOST','DOCKER_CONTEXT','DOCKER_CERT_PATH','DOCKER_TLS_VERIFY'].some(k=>env[k]),'EA_CONNECTION_REMOTE_DOCKER_REFUSED');
 requireFixture(env.NODE_TLS_REJECT_UNAUTHORIZED!=='0','EA_CONNECTION_TLS_BYPASS_REFUSED');
 requireFixture(Array.isArray(context)&&context.length===1&&context[0]?.Name==='default'
  &&typeof context[0]?.Endpoints?.docker?.Host==='string'
  &&/^unix:\/\/\/[^\r\n]+$/.test(context[0].Endpoints.docker.Host)
  &&context[0].Endpoints.docker.SkipTLSVerify!==true,'EA_CONNECTION_REMOTE_DOCKER_REFUSED');
 return true;
}

export function parseLoopbackPort(value){
 requireFixture(Array.isArray(value)&&value.length===1&&value[0]?.HostIp==='127.0.0.1'
  &&typeof value[0].HostPort==='string'&&/^[1-9][0-9]{0,4}$/.test(value[0].HostPort),'EA_CONNECTION_NONLOCAL_TARGET_REFUSED');
 const port=Number(value[0].HostPort);
 requireFixture(port<=65535,'EA_CONNECTION_NONLOCAL_TARGET_REFUSED');
 return Object.freeze({host:'127.0.0.1',port});
}

export function connectionOptions(endpoint,role,password,ca){
 requireFixture(endpoint&&Object.keys(endpoint).sort().join(',')==='host,port'&&endpoint.host==='127.0.0.1'
  &&Number.isInteger(endpoint.port)&&endpoint.port>0&&endpoint.port<=65535,'EA_CONNECTION_NONLOCAL_TARGET_REFUSED');
 requireFixture(Object.values(CONNECTION_ROLES).includes(role),'EA_CONNECTION_UNREVIEWED_ROLE_REFUSED');
 requireFixture(typeof password==='string'&&/^[a-f0-9]{64}$/.test(password),'EA_CONNECTION_FIXTURE_SECRET_REQUIRED');
 requireFixture(typeof ca==='string'&&ca.startsWith('-----BEGIN CERTIFICATE-----')&&ca.length<16384,'EA_CONNECTION_CA_REQUIRED');
 return {
  host:endpoint.host,port:endpoint.port,database:DATABASE,user:role,password,
  ssl:{ca,rejectUnauthorized:true,minVersion:'TLSv1.2'},sslnegotiation:'postgres',
  // Nonempty explicit settings prevent ambient PG* values from changing scope.
  application_name:'ea-5r2-disposable-'+role,
  options:'-c search_path=pg_catalog -c statement_timeout=3000 -c lock_timeout=1000 -c idle_in_transaction_session_timeout=5000',
  connectionTimeoutMillis:2000,query_timeout:6000,keepAlive:true,
  max:2,min:0,idleTimeoutMillis:2000,allowExitOnIdle:false
 };
}

// No automatic retry: a caller must determine whether an uncertain mutation committed.
// Rollback failure destroys this connection instead of returning it to the pool.
export async function connectionTransaction(pool,operation){
 const client=await pool.connect();
 let destroy=false;
 try{
  await client.query('begin');
  const value=await operation(client);
  await client.query('commit');
  return value;
 }catch(error){
  try{await client.query('rollback');}catch{destroy=true;}
  throw error;
 }finally{client.release(destroy);}
}

export async function cleanupAll(steps,{timeoutMs=10000}={}){
 requireFixture(Number.isInteger(timeoutMs)&&timeoutMs>0&&timeoutMs<=15000,'EA_CONNECTION_CLEANUP_BOUND_INVALID');
 let failures=0;
 for(const step of [...steps].reverse()){
  let timer;
  try{await Promise.race([Promise.resolve().then(step),new Promise((_,reject)=>{timer=setTimeout(()=>reject(fixedError('EA_CONNECTION_CLEANUP_FAILED')),timeoutMs);})]);}
  catch{failures++;}finally{clearTimeout(timer);}
 }
 if(failures)throw fixedError('EA_CONNECTION_CLEANUP_FAILED');
}

export async function withConnectionCancellation(operation){
 const controller=new AbortController();
 const cancel=()=>controller.abort(fixedError('EA_CONNECTION_CANCELLED'));
 process.on('SIGINT',cancel);process.on('SIGTERM',cancel);
 try{return await operation(controller.signal);}
 finally{process.removeListener('SIGINT',cancel);process.removeListener('SIGTERM',cancel);}
}

// Classify only known error categories. Do not echo raw child output,
// connection strings, SQL, paths, or error messages.
export function commandFailureCategory(error){
 const stderr=typeof error?.stderr==='string'?error.stderr:'';
 if(error?.code==='ENOENT')return 'COMMAND_MISSING';
 if(error?.killed===true)return 'COMMAND_TIMEOUT';
 if(/toomanyrequests|rate limit|429 Too Many Requests/i.test(stderr))return 'REGISTRY_RATE_LIMIT';
 if(/manifest unknown|manifest.*not found|no matching manifest/i.test(stderr))return 'IMAGE_MANIFEST_UNAVAILABLE';
 if(/unauthorized|authentication required|pull access denied/i.test(stderr))return 'REGISTRY_AUTH_REFUSED';
 if(/cannot connect to the docker daemon|is the docker daemon running/i.test(stderr))return 'DOCKER_DAEMON_UNAVAILABLE';
 if(/permission denied/i.test(stderr))return 'COMMAND_PERMISSION_DENIED';
 if(/address already in use|port is already allocated/i.test(stderr))return 'PORT_BIND_FAILED';
 if(/no space left on device/i.test(stderr))return 'DISK_SPACE_EXHAUSTED';
 if(/i\/o timeout|TLS handshake timeout|temporary failure in name resolution|connection reset by peer|unexpected EOF/i.test(stderr))return 'COMMAND_NETWORK_TRANSIENT';
 return 'LOCAL_COMMAND_FAILED';
}
async function command(binary,args,{timeout=30000,signal}={}){
 try{signal?.throwIfAborted();return (await exec(binary,args,{timeout,signal,maxBuffer:1024*1024,encoding:'utf8',windowsHide:true})).stdout.trim();}
 catch(error){if(signal?.aborted)throw fixedError('EA_CONNECTION_CANCELLED');throw fixedError('EA_CONNECTION_'+commandFailureCategory(error));}
}

// PostgreSQL's init process can briefly accept TCP then terminate a socket
// before the permanent listener is ready. Retry only recognized pre-auth
// transport/startup failures on this owned loopback fixture, never TLS trust,
// authentication, authorization, configuration or SQL failures.
export function startupFailureCategory(error){
 const codes=new Map([['ECONNREFUSED','STARTUP_REFUSED'],['ECONNRESET','STARTUP_RESET'],
  ['EPIPE','STARTUP_PIPE'],['ETIMEDOUT','STARTUP_TIMEOUT'],['57P03','STARTUP_NOT_READY'],
  ['57P01','STARTUP_SHUTDOWN']]);
 if(codes.has(error?.code))return {retry:true,category:codes.get(error.code)};
 const messages=new Map([['Connection terminated unexpectedly','STARTUP_DISCONNECT'],
  ['Connection terminated','STARTUP_DISCONNECT'],
  ['Connection terminated due to connection timeout','STARTUP_TIMEOUT'],
  ['timeout expired','STARTUP_TIMEOUT']]);
 if(error?.code===undefined&&messages.has(error?.message))return {retry:true,category:messages.get(error.message)};
 if(['ERR_TLS_CERT_ALTNAME_INVALID','UNABLE_TO_VERIFY_LEAF_SIGNATURE','UNABLE_TO_GET_ISSUER_CERT_LOCALLY',
  'SELF_SIGNED_CERT_IN_CHAIN','DEPTH_ZERO_SELF_SIGNED_CERT','CERT_HAS_EXPIRED','CERT_NOT_YET_VALID'].includes(error?.code))
  return {retry:false,category:'TLS_VERIFICATION_REFUSED'};
 if(['28P01','28000'].includes(error?.code))return {retry:false,category:'AUTHENTICATION_REFUSED'};
 if(error?.code==='42501')return {retry:false,category:'AUTHORIZATION_REFUSED'};
 return {retry:false,category:'STARTUP_UNCLASSIFIED'};
}
export function fixtureFailureCode(stage,error){
 // stage names are supplied only by the runner, not provider/driver output.
 const label=/^[a-z0-9_]{1,96}$/.test(stage??'')?stage.toUpperCase():'UNKNOWN_STAGE';
 const code=typeof error?.code==='string'?error.code:'';
 const safeCategories=new Set([
  'COMMAND_MISSING','COMMAND_TIMEOUT','REGISTRY_RATE_LIMIT','IMAGE_MANIFEST_UNAVAILABLE','REGISTRY_AUTH_REFUSED',
  'DOCKER_DAEMON_UNAVAILABLE','COMMAND_PERMISSION_DENIED','PORT_BIND_FAILED','DISK_SPACE_EXHAUSTED',
  'COMMAND_NETWORK_TRANSIENT','LOCAL_COMMAND_FAILED','ORIGINAL_SOURCE_DRIFT','IMAGE_ID_INVALID',
  'IMAGE_DIGEST_MISMATCH','NONLOCAL_TARGET_REFUSED','DATABASE_START_FAILED','DATABASE_START_DEADLINE',
  'STARTUP_CONTAINER_STOPPED','STARTUP_UNCLASSIFIED','TLS_VERIFICATION_REFUSED','AUTHENTICATION_REFUSED',
  'AUTHORIZATION_REFUSED','POSTGRES_VERSION_MISMATCH','EXPECTED_REFUSAL_MISSING','POOL_LIMIT_FAILED',
  'CLEANUP_FAILED','UNREVIEWED_ROLE_REFUSED','FIXTURE_SECRET_REQUIRED','CA_REQUIRED','CONTAINER_CUSTODY_LOST'
 ]);
 const prefix='EA_CONNECTION_';
 const category=code.startsWith(prefix)?code.slice(prefix.length):'';
 if(safeCategories.has(category))return prefix+'FIXTURE_FAILED_'+label+'_'+category;
 if(/^[0-9A-Z]{5}$/.test(code))return prefix+'FIXTURE_FAILED_'+label+'_'+code;
 if(error?.name==='AssertionError')return prefix+'FIXTURE_FAILED_'+label+'_ASSERTION';
 return prefix+'FIXTURE_FAILED_'+label+'_UNCLASSIFIED';
}

export async function makeConnectionCertificates(work,signal){
 const ca=join(work,'ca.crt'),key=join(work,'ca.key'),serverKey=join(work,'server.key'),serverCert=join(work,'server.crt');
 await command('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=EA disposable fixture CA','-keyout',key,'-out',ca],{signal});
 await command('openssl',['req','-new','-newkey','rsa:2048','-nodes','-subj','/CN=localhost','-keyout',serverKey,'-out',join(work,'server.csr')],{signal});
 await writeFile(join(work,'server.ext'),'subjectAltName=DNS:localhost,IP:127.0.0.1\nbasicConstraints=CA:FALSE\nkeyUsage=digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\n',{mode:0o600});
 await command('openssl',['x509','-req','-in',join(work,'server.csr'),'-CA',ca,'-CAkey',key,'-CAcreateserial','-days','1','-extfile',join(work,'server.ext'),'-out',serverCert],{signal});
 await command('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=EA unrelated fixture CA','-keyout',join(work,'untrusted.key'),'-out',join(work,'untrusted.crt')],{signal});
 for(const path of [key,serverKey,join(work,'untrusted.key')])await chmod(path,0o600);
 return {ca:await readFile(ca,'utf8'),untrustedCa:await readFile(join(work,'untrusted.crt'),'utf8'),serverKey,serverCert};
}

const HBA='local all all trust\nhostnossl all all 0.0.0.0/0 reject\nhostnossl all all ::/0 reject\nhostssl all all 0.0.0.0/0 scram-sha-256\nhostssl all all ::/0 scram-sha-256\n';
const ENTRYPOINT=`set -eu
mkdir -p /tmp/ea-tls
cp /run/ea-fixture/server.crt /run/ea-fixture/server.key /run/ea-fixture/pg_hba.conf /tmp/ea-tls/
chown -R postgres:postgres /tmp/ea-tls
chmod 700 /tmp/ea-tls
chmod 600 /tmp/ea-tls/server.key
exec /usr/local/bin/docker-entrypoint.sh postgres -c ssl=on -c ssl_min_protocol_version=TLSv1.2 -c ssl_cert_file=/tmp/ea-tls/server.crt -c ssl_key_file=/tmp/ea-tls/server.key -c hba_file=/tmp/ea-tls/pg_hba.conf -c password_encryption=scram-sha-256 -c max_connections=24 -c log_statement=none -c log_min_error_statement=panic
`;

const CAPABILITIES=Object.freeze([
 {role:'admission',sql:'select ea_c1.observe_google($1::text,$2::text,$3::text) value',values:['denied@example.invalid','synthetic-unassigned','0'.repeat(64)]},
 {role:'delivery',sql:'select ea_c1.check_excel($1::text) value',values:['0'.repeat(64)]},
 {role:'delivery',sql:'select ea_c1.close_session($1::text)',values:['0'.repeat(64)]},
 {role:'admin',sql:'select ea_c1.prepare_signup($1::text) value',values:['denied@example.invalid']},
 {role:'admin',sql:'select ea_c1.complete_signup($1::uuid,$2::integer) value',values:['00000000-0000-4000-8000-000000000099',1]},
 {role:'admin',sql:'select ea_c1.save_access($1::uuid,$2::integer,$3::text,$4::text) value',values:['00000000-0000-4000-8000-000000000099',1,'active','office.excel']},
 {role:'admin',sql:'select ea_c1.directory() value',values:[]}
]);

export async function runConnectionFixture(){return withConnectionCancellation(runCancellableFixture);}

async function runCancellableFixture(signal){
 // Check local Docker custody before any container, credential, or certificate is created.
 for(const k of ['DOCKER_HOST','DOCKER_CONTEXT','DOCKER_CERT_PATH','DOCKER_TLS_VERIFY'])requireFixture(!process.env[k],'EA_CONNECTION_REMOTE_DOCKER_REFUSED');
 requireFixture(process.env.NODE_TLS_REJECT_UNAUTHORIZED!=='0','EA_CONNECTION_TLS_BYPASS_REFUSED');
 const context=JSON.parse(await command('docker',['context','inspect','default'],{signal}));
 assertLocalDockerContext(context);
 const cleanupDocker=(args,options)=>command('docker',['--context','default',...args],options);
 const docker=(args,options={})=>{
  signal.throwIfAborted();
  // Complete the bounded launch acknowledgement even on cancellation, so cleanup
  // cannot race an unacknowledged Docker daemon container creation.
  return cleanupDocker(args,{...options,...(args[0]==='run'?{}:{signal})});
 };
 const cleanup=[],pools=new Map(),clients=new Set(),leases=new Set(),groups=[];
 let bootstrap,work,containerCreated=false,containerRemoved=false,credentialsRemoved=false,stage='preparation';
 let queries=0,denials=0,poolErrors=0;
 const token=randomUUID(),container='ea-connection-'+token;
 const passwords=Object.fromEntries(Object.keys(CONNECTION_ROLES).map(k=>[k,secret()]));
 const bootstrapPassword=secret(),ownerPassword=secret();
 let summary;
 const verifySources=async()=>{
  for(const [path,hash] of Object.entries(ORIGINAL_SOURCES))
   requireFixture(sha(await readFile(join(platform,path)))===hash,'EA_CONNECTION_ORIGINAL_SOURCE_DRIFT');
 };
 const query=async(client,text,values=[])=>{signal.throwIfAborted();queries++;return client.query({text,values});};
 const value=async(client,text,values=[])=>(await query(client,text,values)).rows[0]?.value;
 const denied=async(operation,codes)=>{
  let caught;
  try{await operation();}catch(error){caught=error;}
  requireFixture(caught&&codes.includes(caught.code),'EA_CONNECTION_EXPECTED_REFUSAL_MISSING');denials++;
 };
 const group=async(name,operation)=>{signal.throwIfAborted();stage=name;await operation();signal.throwIfAborted();groups.push(name);process.stdout.write('PASS EA-5R2 CONNECTION '+name+'\n');};
 const borrow=async pool=>{const client=await pool.connect();leases.add(client);return client;};
 const release=client=>{if(client&&leases.delete(client))client.release();};
 try{
  stage='verify_original_sources';
  await verifySources();
  stage='create_private_fixture_directory';
  work=await mkdtemp(join(tmpdir(),'ea-5r2-connection-'));await chmod(work,0o700);
  cleanup.push(async()=>{await rm(work,{recursive:true,force:true});credentialsRemoved=!(await stat(work).then(()=>true,()=>false));requireFixture(credentialsRemoved,'EA_CONNECTION_CLEANUP_FAILED');});
  stage='create_fixture_certificates';
  const certificates=await makeConnectionCertificates(work,signal);
  stage='write_fixture_bootstrap';
  await writeFile(join(work,'bootstrap-password'),bootstrapPassword+'\n',{mode:0o600});
  await writeFile(join(work,'pg_hba.conf'),HBA,{mode:0o600});
  await writeFile(join(work,'start.sh'),ENTRYPOINT,{mode:0o600});
  cleanup.push(async()=>{
   if(!containerCreated)return;
   const exists=await cleanupDocker(['ps','--all','--quiet','--filter','label=org.commonplace.ea5r2-fixture='+token]);
   if(exists===''){containerRemoved=true;return;}
   const inspected=JSON.parse(await cleanupDocker(['inspect',container]));
   requireFixture(inspected.length===1&&inspected[0]?.Config?.Labels?.['org.commonplace.ea5r2-fixture']===token,'EA_CONNECTION_CONTAINER_CUSTODY_LOST');
   await cleanupDocker(['rm','--force','--volumes',container]);
   const remaining=await cleanupDocker(['ps','--all','--quiet','--filter','label=org.commonplace.ea5r2-fixture='+token]);
   requireFixture(remaining==='','EA_CONNECTION_CLEANUP_FAILED');containerRemoved=true;
  });
  stage='pull_pinned_postgres_image';
  await docker(['pull',CONNECTION_IMAGE_REFERENCE],{timeout:120000});
  stage='verify_pinned_postgres_image';
  const imageInfo=JSON.parse(await docker(['image','inspect',CONNECTION_IMAGE_REFERENCE]));
  requireFixture(imageInfo.length===1&&/^sha256:[a-f0-9]{64}$/.test(imageInfo[0]?.Id),'EA_CONNECTION_IMAGE_ID_INVALID');
  const refs=imageInfo[0].RepoDigests??[];
  requireFixture(refs.some(ref=>ref===CONNECTION_IMAGE_REFERENCE||ref==='docker.io/library/'+CONNECTION_IMAGE_REFERENCE),'EA_CONNECTION_IMAGE_DIGEST_MISMATCH');
  // Set custody before launch so a partially successful launch is still cleaned up.
  stage='launch_owned_postgres_container';
  containerCreated=true;
  await docker(['run','--detach','--name',container,'--label','org.commonplace.ea5r2-fixture='+token,
   '--publish','127.0.0.1::5432','--memory','512m','--cpus','2','--pids-limit','256',
   '--tmpfs','/var/lib/postgresql/data:rw,nosuid,nodev,noexec,size=268435456',
   '--mount','type=bind,src='+work+',dst=/run/ea-fixture,readonly',
   '--env','POSTGRES_DB='+DATABASE,'--env','POSTGRES_PASSWORD_FILE=/run/ea-fixture/bootstrap-password',
   '--env','POSTGRES_INITDB_ARGS=--auth-host=scram-sha-256 --auth-local=trust',
   '--entrypoint','bash',imageInfo[0].Id,'/run/ea-fixture/start.sh'],{timeout:30000});
  stage='verify_loopback_binding';
  const inspected=JSON.parse(await docker(['inspect',container]));
  requireFixture(inspected.length===1&&inspected[0]?.Config?.Labels?.['org.commonplace.ea5r2-fixture']===token,'EA_CONNECTION_CONTAINER_CUSTODY_LOST');
  const endpoint=parseLoopbackPort(inspected[0]?.NetworkSettings?.Ports?.['5432/tcp']);
  const roleOptions=role=>connectionOptions(endpoint,CONNECTION_ROLES[role],passwords[role],certificates.ca);
  const connect=async options=>{
   signal.throwIfAborted();
   const client=new pg.Client(options);clients.add(client);
   client.on('error',()=>{}); // Deliberate failed connections never print driver payloads.
   try{await client.connect();return client;}catch(error){await client.end().catch(()=>{});clients.delete(client);throw error;}
  };
  const close=async client=>{await client.end();clients.delete(client);};
  cleanup.push(async()=>{
   for(const client of leases){try{client.release(true);}catch{}}leases.clear();
   const results=await Promise.allSettled([...pools.values()].map(pool=>pool.end()).concat([...clients].map(client=>client.end())));
   pools.clear();clients.clear();
   requireFixture(results.every(r=>r.status==='fulfilled'),'EA_CONNECTION_CLEANUP_FAILED');
  });
  // This credential is used only by the disposable fixture orchestrator, never a role pool.
  const bootstrapOptions={...roleOptions('admin'),user:'postgres',password:bootstrapPassword,application_name:'ea-5r2-fixture-bootstrap'};
  stage='wait_verified_postgres_startup';
  const deadline=Date.now()+60000;
  let startupAttempts=0;
  while(!bootstrap){
   signal.throwIfAborted();
   startupAttempts++;
   try{bootstrap=await connect(bootstrapOptions);}catch(error){
    signal.throwIfAborted();
    const {retry,category}=startupFailureCategory(error);
    if(!retry)throw fixedError('EA_CONNECTION_'+category);
    // Fail immediately if our owned container has exited. No log/secret output.
    const state=await docker(['inspect','--format','{{.State.Status}}',container],{timeout:5000});
    requireFixture(state==='running','EA_CONNECTION_STARTUP_CONTAINER_STOPPED');
    if(Date.now()>=deadline)throw fixedError('EA_CONNECTION_DATABASE_START_DEADLINE');
    if(startupAttempts===1||startupAttempts%20===0)process.stdout.write('EA-5R2 STARTUP WAIT '+category+'\n');
    await delay(250);
   }
  }
  stage='verify_postgres_version';
  await rm(join(work,'bootstrap-password')); // No bootstrap secret persists after startup.
  const version=(await query(bootstrap,"select current_setting('server_version') version,current_setting('server_version_num')::integer number")).rows[0];
  requireFixture(version.number===170006,'EA_CONNECTION_POSTGRES_VERSION_MISMATCH');
  stage='read_disposable_fixture_sources';
  const originalFixture=await readFile(join(platform,'tests/ea-5r2c1-private-learner-fixture.sql'),'utf8');
  const originalAudit=await readFile(join(platform,'tests/ea-5r2c1-role-audit.sql'),'utf8');
  const connectionFixture=await readFile(join(platform,'tests/ea-5r2-connection-fixture.sql'),'utf8');
  const connectionAudit=await readFile(join(platform,'tests/ea-5r2-connection-audit.sql'),'utf8');
  stage='install_original_disposable_fixture';
  await bootstrap.query(originalFixture);
  stage='audit_original_disposable_fixture';
  assert.deepEqual((await bootstrap.query(originalAudit)).rows,[]);
  stage='install_disposable_login_fixture';
  await bootstrap.query(connectionFixture);
  // SQL utility commands cannot bind a password parameter. format() quotes it on the
  // private connection, and neither the resulting statement nor error detail is logged.
  const setPassword=async(role,password)=>{
   requireFixture([...Object.values(CONNECTION_ROLES),'ea_c1_owner'].includes(role)&&/^[a-f0-9]{64}$/.test(password),'EA_CONNECTION_FIXTURE_SECRET_REQUIRED');
   const sql=await value(bootstrap,"select format('alter role %I password %L',$1::text,$2::text) value",[role,password]);
   await query(bootstrap,sql);
  };
  stage='assign_disposable_login_credentials';
  for(const role of Object.keys(CONNECTION_ROLES))await setPassword(CONNECTION_ROLES[role],passwords[role]);
  await setPassword('ea_c1_owner',ownerPassword);
  const makePool=role=>{
   const pool=new pg.Pool(roleOptions(role));pool.on('error',()=>{poolErrors++;});pools.set(role,pool);return pool;
  };
  stage='create_disposable_role_pools';
  for(const role of Object.keys(CONNECTION_ROLES))makePool(role);
  const rpc=async(role,index,args)=>value(pools.get(role),CAPABILITIES[index].sql,args??CAPABILITIES[index].values);
  const audit=async()=>(await query(bootstrap,connectionAudit)).rows;
  const foreignSnapshot=async()=>value(bootstrap,`select jsonb_build_object(
   'legacy',(select jsonb_agg(to_jsonb(x) order by id) from public.legacy_records x),
   'auth',(select jsonb_agg(to_jsonb(x) order by id) from auth.users x),
   'storage',(select jsonb_agg(to_jsonb(x) order by id) from storage.objects x))::text value`);
  const privateSnapshot=async()=>value(bootstrap,`select jsonb_build_object(
   'members',(select jsonb_agg(to_jsonb(x) order by id) from ea_c1.members x),
   'sessions',(select jsonb_agg(to_jsonb(x) order by digest) from ea_c1.sessions x),
   'events',(select jsonb_agg(to_jsonb(x) order by member_id,revision,action,recorded_at) from ea_c1.events x),
   'control',(select jsonb_agg(to_jsonb(x)) from ea_c1.control x))::text value`);
  const metadata=async()=>value(bootstrap,`select jsonb_build_object(
   'routines',(select jsonb_agg(jsonb_build_array(p.oid::regprocedure::text,p.proacl,pg_get_functiondef(p.oid)) order by p.oid) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='ea_c1'),
   'schemas',(select jsonb_agg(jsonb_build_array(nspname,nspacl) order by nspname) from pg_namespace where nspname in ('ea_c1','public','auth','storage')),
   'tables',(select jsonb_agg(jsonb_build_array(c.oid::regclass::text,c.relacl,c.relrowsecurity) order by c.oid) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('ea_c1','public','auth','storage') and c.relkind='r'))::text value`);
  stage='capture_disposable_baseline';
  const foreignBefore=await foreignSnapshot(),metadataBefore=await metadata();

  await group('independent_login_tls_and_effective_privileges',async()=>{
   assert.deepEqual(await audit(),[]);
   for(const [role,pool] of pools){
    const row=(await query(pool,"select session_user,current_user,current_database() db,ssl,version protocol from pg_stat_ssl where pid=pg_backend_pid()")).rows[0];
    assert.equal(row.session_user,CONNECTION_ROLES[role]);assert.equal(row.current_user,row.session_user);
    assert.equal(row.db,DATABASE);assert.equal(row.ssl,true);assert.match(row.protocol,/^TLSv1\.[23]$/);
   }
   const changed=(await bootstrap.query(originalAudit)).rows;
   assert.deepEqual(changed.map(r=>[r.kind,r.principal]).sort(),Object.values(CONNECTION_ROLES).map(r=>['role_flags',r]).sort());
  });

  await group('password_certificate_hostname_plaintext_and_owner_denials',async()=>{
   for(const role of Object.keys(CONNECTION_ROLES))
    await denied(()=>connect({...roleOptions(role),password:secret()}),['28P01']);
   await denied(()=>connect({...roleOptions('delivery'),password:passwords.admin}),['28P01']);
   await denied(()=>connect({...roleOptions('delivery'),ssl:false}),['28000']);
   await denied(()=>connect({...roleOptions('delivery'),ssl:{...roleOptions('delivery').ssl,ca:certificates.untrustedCa}}),['UNABLE_TO_VERIFY_LEAF_SIGNATURE','UNABLE_TO_GET_ISSUER_CERT_LOCALLY','SELF_SIGNED_CERT_IN_CHAIN']);
   await denied(()=>connect({...roleOptions('delivery'),ssl:{...roleOptions('delivery').ssl,servername:'wrong.example.invalid'}}),['ERR_TLS_CERT_ALTNAME_INVALID']);
   await denied(()=>connect({...roleOptions('delivery'),user:'ea_c1_owner',password:ownerPassword}),['28000']);
   for(const role of Object.keys(CONNECTION_ROLES))for(const database of ['postgres','template1'])
    await denied(()=>connect({...roleOptions(role),database}),['42501']);
  });

  await group('cross_capability_private_foreign_and_role_switch_denials',async()=>{
   for(const role of Object.keys(CONNECTION_ROLES)){
    for(const capability of CAPABILITIES)if(capability.role!==role)
     await denied(()=>query(pools.get(role),capability.sql,capability.values),['42501']);
    for(const sql of [
     'select * from ea_c1.members','select * from ea_c1.sessions','select * from ea_c1.events','select * from ea_c1.control',
     'update ea_c1.control set open_until=now()','select * from public.legacy_records','select public.legacy_read()',
     'select * from auth.users','select * from storage.objects','select * from pg_authid',
     "select pg_read_file('postgresql.conf')",'create temporary table ea_shadow(id integer)',
     'create schema ea_unreviewed','set role ea_c1_owner','set role authenticated','set role postgres',
     ...Object.values(CONNECTION_ROLES).filter(r=>r!==CONNECTION_ROLES[role]).map(r=>'set role '+r)
    ])await denied(()=>query(pools.get(role),sql),['42501']);
   }
   assert.deepEqual(await foreignSnapshot(),foreignBefore);
  });

  const mailbox='learner-one@example.invalid',subject='synthetic-subject-one',digest=secret();let learner;
  await group('parameterized_capabilities_and_current_delivery_decisions',async()=>{
   learner=await rpc('admin',3,[mailbox]);
   assert.equal(await rpc('admission',0,[mailbox,subject,digest]),'denied');
   await query(bootstrap,"update ea_c1.control set open_until=clock_timestamp()+interval '10 minutes'");
   assert.equal(await rpc('admission',0,[mailbox,subject,digest]),'unassigned');
   assert.equal(await rpc('admin',4,[learner,2]),3);
   assert.equal(await rpc('admin',5,[learner,3,'active','office.excel']),4);
   assert.equal(await rpc('admission',0,[mailbox,subject,digest]),'ready');
   assert.equal(await rpc('delivery',1,[digest]),true);
   assert.equal(await rpc('delivery',1,[secret()]),false);
   const directory=await rpc('admin',6);
   assert.equal(directory.length,1);assert.equal(directory[0].section,'office.excel');
   assert.equal(Object.hasOwn(directory[0],'subject'),false);assert.equal(JSON.stringify(directory).includes(digest),false);
   const injected="quote' OR true --@example.invalid";
   await denied(()=>rpc('admin',3,[injected]),['22023']);
   assert.equal((await rpc('admin',6)).length,1);
  });

  await group('rollback_error_cleanup_and_reused_connection_identity',async()=>{
   const before=await privateSnapshot();
   await denied(()=>connectionTransaction(pools.get('admin'),async client=>{
    await query(client,CAPABILITIES[3].sql,['rollback@example.invalid']);
    await query(client,CAPABILITIES[3].sql,['rollback@example.invalid']);
   }),['23505']);
   assert.equal(await privateSnapshot(),before);
   const row=(await query(pools.get('admin'),'select session_user,current_user')).rows[0];
   assert.deepEqual(row,{session_user:CONNECTION_ROLES.admin,current_user:CONNECTION_ROLES.admin});
   assert.equal((await rpc('admin',6)).length,1);
  });

  await group('concurrent_transactions_isolate_uncommitted_rows_and_local_state',async()=>{
   const pool=pools.get('admin');let a,b;
   try{
    a=await borrow(pool);b=await borrow(pool);
    await query(a,'begin');await query(b,'begin');
    await query(a,"set local ea.fixture_marker='synthetic-a'");
    await query(a,CAPABILITIES[3].sql,['isolated-a@example.invalid']);
    assert.equal((await value(b,CAPABILITIES[6].sql)).some(r=>r.email==='isolated-a@example.invalid'),false);
    assert.ok(!await value(b,"select current_setting('ea.fixture_marker',true) value"));
    await query(b,CAPABILITIES[3].sql,['isolated-b@example.invalid']);
    await query(b,'commit');await query(a,'rollback');
    assert.ok(!await value(a,"select current_setting('ea.fixture_marker',true) value"));
   }finally{
    if(a)await a.query('rollback').catch(()=>{});if(b)await b.query('rollback').catch(()=>{});release(a);release(b);
   }
   const entries=await rpc('admin',6);
   assert.equal(entries.some(r=>r.email==='isolated-a@example.invalid'),false);
   assert.equal(entries.some(r=>r.email==='isolated-b@example.invalid'),true);
  });

  await group('concurrent_revocation_rollback_and_commit_visibility',async()=>{
   let admin,delivery;
   try{
    admin=await borrow(pools.get('admin'));delivery=await borrow(pools.get('delivery'));
    await query(delivery,'begin isolation level read committed');
    await query(admin,'begin');
    await query(admin,CAPABILITIES[5].sql,[learner,4,'suspended',null]);
    assert.equal(await value(delivery,CAPABILITIES[1].sql,[digest]),true);
    await query(admin,'rollback');
    assert.equal(await value(delivery,CAPABILITIES[1].sql,[digest]),true);
    await query(admin,'begin');await query(admin,CAPABILITIES[5].sql,[learner,4,'suspended',null]);
    await query(admin,'commit');
    assert.equal(await value(delivery,CAPABILITIES[1].sql,[digest]),false);
    await query(delivery,'commit');
   }finally{
    if(admin)await admin.query('rollback').catch(()=>{});if(delivery)await delivery.query('rollback').catch(()=>{});release(admin);release(delivery);
   }
  });

  await group('bounded_pool_login_connections_and_statement_timeout',async()=>{
   const pool=pools.get('delivery');let a,b,pending;
   try{
    a=await borrow(pool);b=await borrow(pool);
    assert.equal(pool.totalCount,2);
    pending=pool.connect().then(client=>{client.release();return {acquired:true};},error=>({error}));
    await delay(30);assert.equal(pool.waitingCount,1);
    await denied(()=>connect(roleOptions('delivery')),['53300']);
    const {error}=await pending;
    requireFixture(error instanceof Error&&/timeout exceeded when trying to connect/.test(error.message),'EA_CONNECTION_POOL_LIMIT_FAILED');
    denials++;
    const counts=(await query(bootstrap,"select usename,count(*)::integer count from pg_stat_activity where usename=any($1::text[]) group by usename",[Object.values(CONNECTION_ROLES)])).rows;
    assert.ok(counts.every(row=>row.count<=2));
   }finally{release(a);release(b);if(pending)await pending;}
   await denied(()=>query(pool,'select pg_sleep(4)'),['57014']);
   assert.equal(await rpc('delivery',1,[digest]),false);
  });

  await group('public_drift_is_detected_and_exact_acl_restored',async()=>{
   await query(bootstrap,'grant usage on schema public to public');
   try{
    assert.ok((await audit()).some(row=>row.kind==='foreign_schema'));
    assert.equal(await value(pools.get('delivery'),'select public.legacy_read() value'),'SYNTHETIC_INCUMBENT_RECORD');
   }finally{await query(bootstrap,'revoke usage on schema public from public');}
   assert.deepEqual(await audit(),[]);
   await denied(()=>value(pools.get('delivery'),'select public.legacy_read() value'),['42501']);
   assert.equal(await metadata(),metadataBefore);
  });

  await group('password_rotation_rejects_old_new_connections_without_claiming_session_kill',async()=>{
   // Close idle pool sockets first so this witness never relies on idle eviction
   // to make room under the independent PostgreSQL LOGIN connection limit.
   await pools.get('delivery').end();pools.delete('delivery');
   const retained=await connect(roleOptions('delivery')),oldPassword=passwords.delivery;
   try{
    passwords.delivery=secret();await setPassword(CONNECTION_ROLES.delivery,passwords.delivery);
    await denied(()=>connect({...roleOptions('delivery'),password:oldPassword}),['28P01']);
    // Existing sockets remain valid; password rotation is not active-session revocation.
    assert.equal(await value(retained,'select current_user::text value'),CONNECTION_ROLES.delivery);
    const renewed=await connect(roleOptions('delivery'));
    try{assert.equal(await value(renewed,CAPABILITIES[1].sql,[digest]),false);}finally{await close(renewed);}
   }finally{await close(retained);}
   makePool('delivery');
   assert.equal(await rpc('delivery',1,[digest]),false);
   assert.equal((await rpc('admin',6)).length,2);
   assert.equal(await rpc('admission',0,['unapproved@example.invalid','synthetic-other',secret()]),'denied');
  });

  await group('nologin_and_execute_revocation_have_distinct_current_socket_effects',async()=>{
   const retained=await borrow(pools.get('delivery'));
   try{
    await query(bootstrap,'alter role ea_c1_delivery nologin');
    await denied(()=>connect(roleOptions('delivery')),['28000']);
    assert.equal(await value(retained,CAPABILITIES[1].sql,[digest]),false);
    await query(bootstrap,'revoke execute on function ea_c1.check_excel(text),ea_c1.close_session(text) from ea_c1_delivery');
    await denied(()=>query(retained,CAPABILITIES[1].sql,[digest]),['42501']);
    await denied(()=>query(retained,CAPABILITIES[2].sql,[digest]),['42501']);
   }finally{
    await query(bootstrap,'grant execute on function ea_c1.check_excel(text),ea_c1.close_session(text) to ea_c1_delivery');
    await query(bootstrap,'alter role ea_c1_delivery login');release(retained);
   }
   assert.deepEqual(await audit(),[]);assert.equal(await metadata(),metadataBefore);
  });

  await group('reconnect_keeps_capabilities_and_current_database_authority',async()=>{
   for(const role of Object.keys(CONNECTION_ROLES)){
    const old=pools.get(role),pid=await value(old,'select pg_backend_pid() value');
    await old.end();pools.delete(role);const renewed=makePool(role);
    assert.notEqual(await value(renewed,'select pg_backend_pid() value'),pid);
    assert.equal(await value(renewed,'select session_user::text value'),CONNECTION_ROLES[role]);
   }
   assert.equal(await rpc('delivery',1,[digest]),false);
   await rpc('delivery',2,[digest]);
  });

  await group('original_sources_foreign_rows_and_private_contracts_unchanged',async()=>{
   assert.deepEqual(await audit(),[]);assert.equal(await foreignSnapshot(),foreignBefore);assert.equal(await metadata(),metadataBefore);
   assert.equal(poolErrors,0);await verifySources();
   // The original authenticated incumbent still reads its original synthetic row.
   await query(bootstrap,'set role authenticated');
   try{assert.equal(await value(bootstrap,'select note value from public.legacy_records'),'SYNTHETIC_INCUMBENT_RECORD');}
   finally{await query(bootstrap,'reset role');}
  });
  await group('http_generation_fencing_on_independent_logins',async()=>{
   const {createFixtureStore,FIXTURE_ROLES}=await import('./ea-5r2-http-boundary.mjs');
   assert.deepEqual(FIXTURE_ROLES,CONNECTION_ROLES);
   const httpSql=await readFile(join(platform,'tests/ea-5r2-http-fixture.sql'),'utf8');
   const [member]= (await rpc('admin',6)).filter(row=>row.id===learner);
   assert.equal(member.status,'suspended');
   await rpc('admin',5,[learner,member.revision,'active','office.excel']);
   await bootstrap.query(httpSql);
   const store=createFixtureStore({mode:'disposable-only',transaction:(role,operation)=>{
    const name=Object.keys(CONNECTION_ROLES).find(k=>CONNECTION_ROLES[k]===role);
    requireFixture(!!name,'EA_CONNECTION_UNREVIEWED_ROLE_REFUSED');
    return connectionTransaction(pools.get(name),c=>operation({query:(sql,args)=>query(c,sql,args)}));
   }});
   const b=secret(),s=secret(),n=secret(),v=secret(),t=secret();
   assert.equal(await store.begin(s,b,n,v,'learner'),true);
   const takes=await Promise.all([store.consume(s,b),store.consume(s,b)]);
   assert.equal(takes.filter(Boolean).length,1);
   assert.equal(takes.find(Boolean).purpose,'learner');
   await store.cancel(b);
   assert.equal(await store.learnerLogin(s,b,mailbox,subject,t),'denied');
   assert.equal(await store.learnerCheck(b,t),false);
   const s2=secret(),s3=secret(),t2=secret();
   assert.equal(await store.begin(s2,b,n,v,'learner'),true);
   assert.ok(await store.consume(s2,b));
   assert.equal(await store.begin(s3,b,n,v,'admin'),true);
   assert.equal(await store.learnerLogin(s2,b,mailbox,subject,t),'denied');
   assert.ok(await store.consume(s3,b));
   assert.equal(await store.learnerLogin(s3,b,mailbox,subject,t),'denied');
   assert.equal(await store.adminLogin(s3,b,t2),true);
   assert.equal((await store.adminAction(b,t2,'directory',{})).allowed,true);
   assert.equal((await store.adminAction(b,t2,'studioCheck',{})).value,true);
   const studio=(await store.adminAction(b,t2,'studioSnapshot',{})).value;
   assert.equal(typeof studio.window_open,'boolean');
   assert.ok(studio.members.some(row=>row.id===learner&&row.identity_bound&&row.approval_expires&&row.section_mask===127));
   const pendingId=(await store.adminAction(b,t2,'prepare',{email:'review-fixture@example.invalid'})).value;
   const pending=(await store.adminAction(b,t2,'studioSnapshot',{})).value.members.find(row=>row.id===pendingId);
   const withdrawn=(await store.adminAction(b,t2,'review',{id:pendingId,revision:pending.revision,decision:'withdraw'})).value;
   assert.equal((await store.adminAction(b,t2,'studioSnapshot',{})).value.members.find(row=>row.id===pendingId).approval_state,'withdrawn');
   await store.adminAction(b,t2,'review',{id:pendingId,revision:withdrawn,decision:'renew'});
   for(const role of ['admission','delivery']){
    await denied(()=>query(pools.get(role),'select ea_c1.save_sections($1::uuid,1,$2::text,1)',[learner,'active']),['42501']);
    await denied(()=>query(pools.get(role),'select * from ea_c1.section_grants'),['42501']);
   }
   await denied(()=>query(pools.get('admin'),'select ea_c1.save_access($1::uuid,1,$2::text,$3::text)',[learner,'active','office.excel']),['42501']);
   assert.ok(studio.members.every(row=>!Object.hasOwn(row,'subject')&&!Object.hasOwn(row,'digest')));
   assert.equal((await store.adminAction(secret(),t2,'studioSnapshot',{})).allowed,false);
   for(const role of ['admission','delivery'])await denied(()=>query(pools.get(role),'select ea_c1.studio_snapshot()'),['42501']);
   assert.equal((await store.adminAction(secret(),t2,'directory',{})).allowed,false);
   await store.cancel(b);
   assert.equal((await store.adminAction(b,t2,'directory',{})).allowed,false);
   const abandoned=secret(),replacement=secret();
   assert.equal(await store.begin(abandoned,b,n,v,'learner'),true);
   assert.ok(await store.consume(abandoned,b));
   assert.equal(await store.begin(replacement,b,n,v,'learner'),true);
   await store.abandon(abandoned,b);
   assert.ok(await store.consume(replacement,b));
   await store.abandon(replacement,b);
   assert.equal(await store.learnerLogin(replacement,b,mailbox,subject,t),'denied');
   const s4=secret(),t4=secret();
   assert.equal(await store.begin(s4,b,n,v,'learner'),true);
   assert.ok(await store.consume(s4,b));
   assert.equal(await store.learnerLogin(s4,b,mailbox,subject,t4),'ready');
   assert.equal(await store.learnerCheck(b,t4),true);
   assert.equal(await store.learnerSections(b,t4),127);
   const ab=secret(),as=secret(),at=secret();
   assert.equal(await store.begin(as,ab,n,v,'admin'),true);assert.ok(await store.consume(as,ab));
   assert.equal(await store.adminLogin(as,ab,at),true);
   const memberNow=(await store.adminAction(ab,at,'studioSnapshot',{})).value.members.find(row=>row.id===learner);
   const partial=(await store.adminAction(ab,at,'sections',{id:learner,revision:memberNow.revision,status:'active',mask:4})).value;
   assert.equal(await store.learnerSections(b,t4),0);
   const ps=secret(),pt=secret();
   assert.equal(await store.begin(ps,b,n,v,'learner'),true);assert.ok(await store.consume(ps,b));
   assert.equal(await store.learnerLogin(ps,b,mailbox,subject,pt),'ready');
   assert.equal(await store.learnerSections(b,pt),4);assert.equal(await store.learnerCheck(b,pt),false);
   assert.equal(await store.learnerSections(secret(),pt),0);
   await store.adminAction(ab,at,'sections',{id:learner,revision:partial,status:'active',mask:127});
   assert.equal(await store.learnerSections(b,pt),0);
   await store.cancel(ab);
   assert.equal(await store.learnerCheck(secret(),t4),false);
   await store.cancel(b);
   assert.equal(await store.learnerCheck(b,t4),false);
   await denied(()=>query(pools.get('admission'),CAPABILITIES[0].sql,[mailbox,subject,secret()]),['42501']);
   await denied(()=>query(pools.get('delivery'),CAPABILITIES[1].sql,[secret()]),['42501']);
   for(const role of Object.keys(CONNECTION_ROLES)){
    for(const table of ['oauth_gate','oauth_flows','admin_session'])
     await denied(()=>query(pools.get(role),'select * from ea_c1.'+table),['42501']);
    await denied(()=>query(pools.get(role),'select ea_c1.flow_forget($1::text)',[secret()]),['42501']);
   }
   await denied(()=>query(pools.get('admission'),'select ea_c1.flow_finish_admin($1::text,$2::text,$3::text)',[s,b,t]),['42501']);
   // Exercise the same transaction transport contract proposed for serverless
   // use over the actual independent LOGIN connections (not a pooler proof).
   const reviewTransport=createCapabilityTransport({mode:'disposable-only',
    pools:Object.fromEntries(Object.entries(CONNECTION_ROLES).map(([k,role])=>[role,pools.get(k)])),execute:query});
   const reviewStore=createFixtureStore({mode:'disposable-only',transaction:reviewTransport});
   const rb=secret(),rs=secret(),rt=secret();
   assert.equal(await reviewStore.begin(rs,rb,n,v,'admin'),true);
   assert.ok(await reviewStore.consume(rs,rb));
   assert.equal(await reviewStore.adminLogin(rs,rb,rt),true);
   assert.equal((await reviewStore.adminAction(rb,rt,'studioCheck',{})).value,true);
   assert.equal((await reviewStore.adminAction(rb,rt,'studioSnapshot',{})).allowed,true);
   await assert.rejects(()=>reviewTransport(CONNECTION_ROLES.delivery,c=>c.query('select * from ea_c1.members',[])),e=>e.message==='EA_RUNTIME_UNAVAILABLE');
   await reviewStore.cancel(rb);
   assert.equal((await reviewStore.adminAction(rb,rt,'studioCheck',{})).allowed,false);
   // Restore only the disposable overlay, then re-run the original audit.
   await bootstrap.query("drop function ea_c1.flow_finish_learner(text,text,text,text,text),ea_c1.flow_finish_admin(text,text,text),ea_c1.http_learner_check(text,text),ea_c1.http_admin_check(text,text),ea_c1.flow_start(text,text,text,text,text),ea_c1.flow_take(text,text),ea_c1.flow_cancel(text),ea_c1.flow_abandon(text,text),ea_c1.admin_close(text),ea_c1.signup_window(integer),ea_c1.studio_snapshot(),ea_c1.http_learner_sections(text,text),ea_c1.save_sections(uuid,integer,text,integer),ea_c1.complete_reviewed_signup(uuid,integer),ea_c1.review_signup(uuid,integer,text),ea_c1.flow_can_finish(text,text,text),ea_c1.flow_bound(text,text,text),ea_c1.flow_forget(text); drop table ea_c1.oauth_flows,ea_c1.oauth_gate,ea_c1.admin_session,ea_c1.section_grants; alter table ea_c1.members drop column approval_withdrawn,drop column approval_verified; grant execute on function ea_c1.save_access(uuid,integer,text,text),ea_c1.complete_signup(uuid,integer) to ea_c1_admin; grant execute on function ea_c1.observe_google(text,text,text) to ea_c1_admission; grant execute on function ea_c1.check_excel(text) to ea_c1_delivery;");
   assert.deepEqual(await audit(),[]);
   assert.equal(await metadata(),metadataBefore);
   assert.equal(await foreignSnapshot(),foreignBefore);
   assert.equal(poolErrors,0);
   await verifySources();
  });
  // Run the complete new preservation rehearsal against the actual catalog.
  // The earlier runner already fenced the otherwise unused postgres database;
  // use that owned database only, not the original application fixture.
  await group('native_shared_privilege_preservation_and_inverse',async()=>{
   const isolated=await connect({...bootstrapOptions,database:'postgres'});
   try{
    await runNativePreservation({mode:'owned-disposable-only',client:isolated,setStage:name=>{stage=name;}});
   }finally{await close(isolated);}
   assert.deepEqual(await audit(),[]);
   assert.equal(await metadata(),metadataBefore);
   assert.equal(await foreignSnapshot(),foreignBefore);
   assert.equal(poolErrors,0);
   await verifySources();
  });
  summary={protocol:'ea-5r2.direct-postgres-connection.v1',phase:'EA-5R2',mode:'synthetic-disposable-direct-postgres',
   status:'qualified-disposable-only',directPostgresQualified:true,...CONNECTION_AUTHORITY,
   server:{imageTag:CONNECTION_IMAGE,imageReference:CONNECTION_IMAGE_REFERENCE,imageId:imageInfo[0].Id,imageRepoDigests:(imageInfo[0].RepoDigests??[]).filter(value=>/^(?:docker.io\/library\/)?postgres@sha256:[a-f0-9]{64}$/.test(value)),version:version.version,versionNumber:version.number},
   evidence:{groups:groups.length,checks:groups,sqlCalls:queries,expectedDenials:denials,independentLogins:3,ownerLogin:false,maxConnectionsPerRole:2,
    strictCertificateAndHostname:true,plaintextRefused:true,originalSourcesUnchanged:true,foreignRowsUnchanged:true,originalPrivateContractsUnchanged:true,
    httpGenerationFenceQualifiedDisposableOnly:true,preservationInverseQualifiedDisposableOnly:true,actualGoogleVerification:false,actualHostingEntitlementVerified:false,hostedPublicPrivilegeClosureVerified:false}};
 }catch(error){
  // Never surface SQL, connection configuration, filesystem contents or credential errors.
  if(signal.aborted)throw fixedError('EA_CONNECTION_CANCELLED');
  throw fixedError(fixtureFailureCode(stage,error));
 }finally{await cleanupAll(cleanup);}
 requireFixture(containerRemoved&&credentialsRemoved,'EA_CONNECTION_CLEANUP_FAILED');
 return {...summary,cleanup:{containerRemoved,credentialsRemoved,connectionsClosed:true}};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{
  assertConnectionArguments(process.argv.slice(2));
  const result=await runConnectionFixture();
  process.stdout.write('EA-5R2 CONNECTION RESULT '+JSON.stringify(result)+'\n');
 }catch(error){
  const code=typeof error?.code==='string'&&/^EA_CONNECTION_[A-Z0-9_]+$/.test(error.code)?error.code:'EA_CONNECTION_FIXTURE_FAILED';
  process.stderr.write(code+'\n');process.exitCode=1;
 }
}
