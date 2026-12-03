// Supplemental full-chain PostgreSQL assertions. PGlite cannot establish signed
// Auth, PostgREST behavior or independent-session concurrency evidence.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createAcceptanceDatabase,users} from './acceptance-fixture.mjs';
import {rmA4d2eAcceptance} from '../acceptance/rm-a4d2e-pilot-local.mjs';

test('E exact-ID manifest and private operators preserve the complete D/C3C disposable graph',async t=>{
 const db=await createAcceptanceDatabase();
 const format=value=>value===null?'':typeof value==='boolean'?(value?'t':'f'):typeof value==='object'?JSON.stringify(value):String(value);
 let sqlCalls=0,rpcCalls=0,groups=0,pilotGroups=0,clientGroups=0,finalCatalogAfterPilot=false;
 const reset=()=>db.exec('rollback;reset role;reset all;set search_path=public;');
 const sql=async query=>{
  await reset();sqlCalls++;
  try{return (await db.exec(query)).flatMap(result=>result.rows).map(row=>Object.values(row).map(format).join('|')).join('\n');}
  catch(error){
   await reset();
   // Keep PostgreSQL's diagnostic without dumping the complete manifest SQL.
   delete error.query;delete error.params;delete error.queryOptions;throw error;
  }
 };
 const client=(owner=null)=>({async rpc(name,args={}){
  assert.match(name,/^[a-z][a-z0-9_]+$/);rpcCalls++;await reset();
  await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",
   [owner||'',JSON.stringify({sub:owner,role:owner?'authenticated':'anon',is_anonymous:false})]);
  await db.exec('set role '+(owner?'authenticated':'anon'));
  const entries=Object.entries(args),params=entries.map(([,value])=>value&&typeof value==='object'?JSON.stringify(value):value);
  const query='select public.'+name+'('+entries.map(([key],i)=>{assert.match(key,/^[a-z_]+$/);return key+'=> $'+(i+1);}).join(',')+') data';
  try{return {error:null,data:(await db.query(query,params)).rows[0]?.data};}
  catch(error){return {data:null,error:{code:error.code,message:error.message}};}
 }});
 try{
  const result=await rmA4d2eAcceptance({mode:'sql-only',actors:[{id:users.a,client:client(users.a)},{id:users.b,client:client(users.b)}],
   revocationActor:{id:users.fresh,client:client(users.fresh)},sql,client,
   data:(value,label)=>{assert.equal(value.error,null,label+' '+JSON.stringify(value.error));return value.data;},
   pause:async()=>{},check:async(name,run)=>{
    try{
     await run();groups++;if(name.startsWith('D '))clientGroups++;if(name.startsWith('E '))pilotGroups++;
     if(name.startsWith('C3C final complete catalog')){assert.equal(pilotGroups,9);finalCatalogAfterPilot=true;}
     t.diagnostic('PASS '+name);
    }catch(error){error.message=name+': '+error.message;throw error;}
   }});
  assert.equal(result.phase,'RM-A4D2E');assert.equal(result.disposableAccepted,false);
  assert.equal(result.productionQualified,false);assert.equal(result.projectionQualified,false);assert.equal(result.executionAuthorized,false);
  assert.equal(result.server.phase,'RM-A4D2D');assert.equal(result.server.client.status,'passed');
  assert.match(result.server.server.concurrency,/not-run/);assert.match(result.server.server.identityConcurrency,/not-run/);
  assert.equal(result.pilot.status,'passed');assert.match(result.pilot.transport,/no Auth\/PostgREST/);
  assert.equal(result.pilot.browserEvidence,false);assert.equal(result.pilot.originalRowsPreserved,true);
  assert.equal(result.pilot.operatorTransactions,4);assert.equal(result.pilot.lateDriftCases,4);
  assert.equal(result.pilot.replayRefusalsAfterRelease,2);assert.equal(result.pilot.nativeRefusals,2);
  assert.equal(clientGroups,6);assert.equal(pilotGroups,9);assert.equal(finalCatalogAfterPilot,true);
  t.diagnostic(JSON.stringify({groups,clientGroups,pilotGroups,sqlCalls,rpcCalls,engine:'PostgreSQL 17 / PGlite; SQL-level RPC only',result}));
 }finally{await db.close();}
});
