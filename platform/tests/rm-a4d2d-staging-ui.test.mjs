// Supplemental real PostgreSQL assertions for the exact staging controller.
// PGlite provides neither independent connections nor Auth signature checks.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createAcceptanceDatabase,users} from './acceptance-fixture.mjs';
import {rmA4d2dAcceptance} from '../acceptance/rm-a4d2d-staging-ui-local.mjs';

test('D exact staging client and complete C3C server bridge on supplemental PostgreSQL 17',async t=>{
 const db=await createAcceptanceDatabase();
 const format=value=>value===null?'':typeof value==='boolean'?(value?'t':'f'):typeof value==='object'?JSON.stringify(value):String(value);
 let sqlCalls=0,rpcCalls=0,groups=0,bridgeGroups=0;
 const reset=()=>db.exec('rollback;reset role;reset all;set search_path=public;');
 const sql=async query=>{
  await reset();sqlCalls++;
  try{return (await db.exec(query)).flatMap(result=>result.rows).map(row=>Object.values(row).map(format).join('|')).join('\n')}
  catch(error){await reset();throw error}
 };
 const client=(owner=null)=>({async rpc(name,args={}){
  assert.match(name,/^[a-z][a-z0-9_]+$/);rpcCalls++;
  await reset();
  await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",
   [owner||'',JSON.stringify({sub:owner,role:owner?'authenticated':'anon',is_anonymous:false})]);
  await db.exec('set role '+(owner?'authenticated':'anon'));
  const entries=Object.entries(args),params=entries.map(([,value])=>value&&typeof value==='object'?JSON.stringify(value):value);
  const query='select public.'+name+'('+entries.map(([key],i)=>{assert.match(key,/^[a-z_]+$/);return key+'=> $'+(i+1)}).join(',')+') data';
  try{return {error:null,data:(await db.query(query,params)).rows[0]?.data}}
  catch(error){return {data:null,error:{code:error.code,message:error.message}}}
 }});
 try{
  const result=await rmA4d2dAcceptance({mode:'sql-only',actors:[{id:users.a,client:client(users.a)},{id:users.b,client:client(users.b)}],
   revocationActor:{id:users.fresh,client:client(users.fresh)},sql,client,
   data:(result,label)=>{assert.equal(result.error,null,label+' '+JSON.stringify(result.error));return result.data},
   pause:async()=>{},check:async(name,run)=>{
    try{await run();groups++;if(name.startsWith('D '))bridgeGroups++;t.diagnostic('PASS '+name)}
    catch(error){error.message=name+': '+error.message;throw error}
   }});
  assert.equal(result.phase,'RM-A4D2D');assert.equal(result.productionQualified,false);assert.equal(result.projectionQualified,false);
  assert.equal(result.disposableAccepted,false,'SQL-only evidence must not claim signed/concurrent acceptance');
  assert.match(result.server.concurrency,/not-run/);assert.match(result.server.identityConcurrency,/not-run/);
  assert.equal(result.client.status,'passed');assert.match(result.client.transport,/no Auth\/PostgREST/);
  assert.equal(result.client.browserEvidence,false);assert.equal(result.client.originalAuthorityPreserved,true);
  assert.equal(result.client.blockedBeforeTransport,7);assert.equal(result.client.nativeRpcCalls,2);assert.equal(bridgeGroups,6);
  t.diagnostic(JSON.stringify({groups,bridgeGroups,sqlCalls,rpcCalls,engine:'PostgreSQL 17 / PGlite; SQL-level RPC only',result}));
 }finally{await db.close()}
});
