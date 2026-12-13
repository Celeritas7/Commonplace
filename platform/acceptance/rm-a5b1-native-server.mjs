// New ordinary completion follows the complete, unchanged C3C qualification.
// Only a newly created disposable PostgreSQL 17 stack is accepted by this CLI.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {writeFile,unlink} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {rmA4d2c3cAcceptance} from './rm-a4d2c3c-integrated-local.mjs';
import {captureNativeCompletionBaseline,nativeCompletionCatalogAcceptance} from './rm-a5b1-native-catalog.mjs';
import {nativeCompletionAcceptance} from './rm-a5b1-native-completion-local.mjs';
import {nativeCompletionRoot,nativeRegularBytes,nativeSha256,verifyNativeCompletionSources} from './rm-a5b1-native-sources.mjs';

const protocol='rm-a5b1-native-completion-v1';
const fixture="set rm_a4d2c.fixture='synthetic-only';set rm_a5b1.fixture='synthetic-only';\n";
const platform=join(nativeCompletionRoot,'platform');
const read=name=>nativeRegularBytes(join(platform,'acceptance',name));
const receiptSql="select coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),'[]') from ga_private.roadmap_native_completion_receipts r;";

export async function rmA5b1NativeCompletionAcceptance(options){
  const {mode='signed-local',sql,check,pause}=options;
  assert.ok(['signed-local','sql-only'].includes(mode),'A5B1 requires an explicit disposable mode');
  const sources=await verifyNativeCompletionSources();
  let context;
  const server=await rmA4d2c3cAcceptance({...options,afterIntegrated:async value=>{context=value}});
  assert.equal(server.phase,'RM-A4D2C3C');assert.equal(server.productionQualified,false);assert.ok(context);
  // The old final catalog check has now completed. No successor DDL is allowed
  // inside afterIntegrated, and no old helper/trigger inventory is widened.
  const baseline=await captureNativeCompletionBaseline({sql,predecessor:server});
  await check('A5B1 installs only its explicit native/guard delta after complete original C3C',async()=>{
    const before=await context.evidence();
    await sql(fixture+(await read('rm-a5b1-native-completion-prototype.sql')).toString('utf8'));
    await sql(fixture+(await read('rm-a5b1-native-protection-prototype.sql')).toString('utf8'));
    assert.equal(await context.evidence(),before,'A5B1 installation changed retained predecessor rows');
    assert.equal(await sql('select count(*) from ga_private.roadmap_native_completion_receipts;'),'0');
  });
  const evidence=async()=>JSON.stringify({predecessor:await context.evidence(),nativeReceipts:await sql(receiptSql)});
  const integrated={...context,...options,mode,evidence,predecessor:server};
  if(mode==='signed-local')await check('A5B1 exact signature reaches the signed local API after catalog reload',async()=>{
    const until=Date.now()+10000;
    for(;;){
      const result=await options.actors[0].client.rpc('ga_roadmap_native_completion_snapshot',{p_task_id:randomUUID(),p_suggestion_id:null});
      if(result.error?.code!=='PGRST202'){assert.equal(result.error?.code,'42501',JSON.stringify(result.error));assert.equal(result.data,null);break}
      assert.ok(Date.now()<until,'A5B1 signed API catalog reload did not complete');await pause(100);
    }
  });
  const {assertCurrent,...catalog}=await nativeCompletionCatalogAcceptance({sql,check,evidence,baseline});
  const completion=await nativeCompletionAcceptance(integrated);
  let concurrency='not-run: SQL-only supplemental qualification';
  if(mode==='signed-local'){
    const {nativeCompletionConcurrencyAcceptance}=await import('./rm-a5b1-native-concurrency-local.mjs');
    concurrency=await nativeCompletionConcurrencyAcceptance(integrated);
    assert.equal(concurrency.status,'passed');assert.equal(concurrency.workersClosed,true);
  }
  await check('A5B1 final catalog and unchanged original sources remain exact after all probes',async()=>{
    await assertCurrent();assert.deepEqual(await verifyNativeCompletionSources(),sources);
    assert.equal(await context.folderEvidence(),context.folderBefore);
    assert.equal(await context.audioEvidence(),context.foundation.audioEvidence);
  });
  return {phase:'RM-A5B1',scope:'disposable',mode,protocol,sourcePins:sources.sourcePins,
    originalFileCount:sources.originalFileCount,server,completion,catalog,concurrency,
    disposableAccepted:mode==='signed-local',productionQualified:false,projectionQualified:false,
    hostedExecutionAllowed:false,executionAuthorized:false,pairAdoptionAllowed:false,
    receiptSynthesisAllowed:false,admissionEnabled:false,clientWired:false};
}

export async function runNativeCompletionSqlQualification({onGroup=()=>{}}={}){
  const {createAcceptanceDatabase,users}=await import('../tests/acceptance-fixture.mjs');
  const db=await createAcceptanceDatabase();
  const format=value=>value===null?'':typeof value==='boolean'?(value?'t':'f'):typeof value==='object'?JSON.stringify(value):String(value);
  let sqlCalls=0,rpcCalls=0,groups=0;
  const reset=()=>db.exec('rollback;reset role;reset all;set search_path=public;');
  const sql=async query=>{
    await reset();sqlCalls++;
    try{return (await db.exec(query)).flatMap(result=>result.rows).map(row=>Object.values(row).map(format).join('|')).join('\n')}
    catch(error){await reset();throw Object.assign(new Error(error.message),{code:error.code})}
  };
  const client=(owner=null)=>({async rpc(name,args={}){
    assert.match(name,/^[a-z][a-z0-9_]+$/);rpcCalls++;await reset();
    await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",
      [owner||'',JSON.stringify({sub:owner,role:owner?'authenticated':'anon',is_anonymous:false})]);
    await db.exec('set role '+(owner?'authenticated':'anon'));
    const entries=Object.entries(args),params=entries.map(([,value])=>value&&typeof value==='object'?JSON.stringify(value):value);
    const query='select public.'+name+'('+entries.map(([key],i)=>{assert.match(key,/^[a-z_]+$/);return key+'=> $'+(i+1)}).join(',')+') data';
    try{return {data:(await db.query(query,params)).rows[0]?.data,error:null}}
    catch(error){return {data:null,error:{code:error.code,message:error.message}}}
  }});
  const check=async(name,run)=>{try{await run();groups++;onGroup(name)}catch(error){error.message=name+': '+error.message;throw error}};
  try{
    const result=await rmA5b1NativeCompletionAcceptance({mode:'sql-only',sql,client,check,pause:async()=>{},
      actors:[{id:users.a,client:client(users.a)},{id:users.b,client:client(users.b)}],
      revocationActor:{id:users.fresh,client:client(users.fresh)},
      data:(value,label)=>{assert.equal(value.error,null,label+' '+JSON.stringify(value.error));return value.data}});
    assert.equal(result.disposableAccepted,false);
    return {result,groups,sqlCalls,rpcCalls,engine:'PostgreSQL 17 / PGlite; SQL-level RPC only'};
  }finally{await db.close()}
}

const originalCall="const result=await rmA4d2c3cAcceptance({mode:'signed-local',actors:[accounts.reviewClosureA,accounts.reviewClosureB],revocationActor:accounts.unregistered,sql,check,client,data,pause});";
const originalResult="console.log('C3C RESULT '+JSON.stringify(result));";
const originalSummary='console.log(`PASS ${passed} RM-A4D2C3C integrated qualification groups; production remains NO-GO.`);';
export async function adaptNativeCompletionSignedRunner(original){
  const contract=JSON.parse(await read('rm-a5b1-native-sources.json'));
  assert.equal(nativeSha256(Buffer.from(original)),contract.files['platform/acceptance/full-stack.mjs'],'A5B1 refuses a changed signed runner');
  for(const anchor of [originalCall,originalResult,originalSummary])assert.equal(original.split(anchor).length,2,'A5B1 requires unique exact predecessor anchors');
  const header='import {rmA5b1NativeCompletionAcceptance} from '+JSON.stringify(new URL('./rm-a5b1-native-server.mjs',import.meta.url).href)+';\n';
  return header+original.replace(originalCall,originalCall.replace('rmA4d2c3cAcceptance','rmA5b1NativeCompletionAcceptance'))
    .replace(originalResult,originalResult.replace('C3C RESULT','A5B1 RESULT'))
    .replace(originalSummary,originalSummary.replace('RM-A4D2C3C integrated','original C3C + RM-A5B1 native completion'));
}

export async function runNativeCompletionSignedQualification(){
  const before=await verifyNativeCompletionSources();
  const original=(await read('full-stack.mjs')).toString('utf8');
  const path=join(platform,'acceptance','rm-a5b1-runtime-'+randomUUID()+'.mjs');
  await writeFile(path,await adaptNativeCompletionSignedRunner(original),{flag:'wx',mode:0o600});
  try{
    const code=await new Promise((resolve,reject)=>{
      const child=spawn(process.execPath,[path,'--rm-a4d2c3c-fixture'],{cwd:platform,stdio:'inherit'});
      child.on('error',reject);child.on('exit',(code,signal)=>resolve(signal?1:code??1));
    });
    assert.equal(code,0,'A5B1 signed qualification or required disposable cleanup failed');
  }finally{await unlink(path)}
  assert.deepEqual(await verifyNativeCompletionSources(),before);
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const args=process.argv.slice(2);
  if(args.length===1&&args[0]==='--help')console.log('Use --sql-only --fixture or --signed --fixture. Newly created disposable data only; no hosted target, installation or activation.');
  else{
    assert.ok(args.length===2&&['--sql-only','--signed'].includes(args[0])&&args[1]==='--fixture','A5B1 accepts only an explicit disposable fixture mode');
    if(args[0]==='--signed')await runNativeCompletionSignedQualification();
    else console.log('A5B1 SQL RESULT '+JSON.stringify(await runNativeCompletionSqlQualification({onGroup:name=>console.log('PASS '+name)})));
  }
}
