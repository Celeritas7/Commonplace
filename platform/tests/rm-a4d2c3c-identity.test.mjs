// Reproduce the exact historical R074 omission before applying its bounded
// disposable correction, then prove the same assertions on corrected bodies.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createAcceptanceDatabase,users} from './acceptance-fixture.mjs';
import {rmA4d2c3b3Acceptance} from '../acceptance/rm-a4d2c3b3-closure-local.mjs';
import {c3cIdentityAcceptance} from '../acceptance/rm-a4d2c3c-identity-local.mjs';

test('C3C reproduces R074 unconfirmed retry before correction and denies every path after it',async t=>{
 const db=await createAcceptanceDatabase();
 const format=value=>value===null?'':typeof value==='boolean'?(value?'t':'f'):typeof value==='object'?JSON.stringify(value):String(value);
 let sqlCalls=0,rpcCalls=0,groups=0,completed=false;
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
 const check=async(name,run)=>{
  try{await run();groups++;t.diagnostic('PASS '+name)}catch(error){error.message=name+': '+error.message;throw error}
 };
 try{
  await rmA4d2c3b3Acceptance({actors:[{id:users.a,client:client(users.a)},{id:users.b,client:client(users.b)}],sql,client,
   data:(result,label)=>{assert.equal(result.error,null,label+' '+JSON.stringify(result.error));return result.data},pause:async()=>{},check,
   afterClosure:async context=>{
    const options={...context,revocationActor:{id:users.fresh,client:client(users.fresh)}};
    let acceptedAfterRevocation;
    const observed={...options,revocationActor:{id:users.fresh,client:{async rpc(name,args){
     const unconfirmed=await sql("select email_confirmed_at is null from auth.users where id='"+users.fresh+"';");
     const before=unconfirmed==='t'?await context.evidence():null;
     const result=await options.revocationActor.client.rpc(name,args);
     if(unconfirmed==='t'&&name==='akatsuki_app_task_save'&&result.error===null)
      acceptedAfterRevocation={result,before,after:await context.evidence()};
     return result;
    }}}};
    // This must fail for the specific accepted R074 retry, not an installation
    // problem, missing function, data mismatch, or unrelated SQL error.
    await assert.rejects(()=>c3cIdentityAcceptance(observed),error=>
     error.code==='ERR_ASSERTION'&&error.message.includes('unconfirmed R074 exact retry must reject the current identity: null'));
    assert.match(acceptedAfterRevocation?.result.data,/^[0-9a-f-]{36}$/);
    assert.notEqual(acceptedAfterRevocation.before,acceptedAfterRevocation.after,'The original accepted retry must demonstrate its metadata write');
    t.diagnostic('REPRODUCED: original R074 exact retry accepts an unconfirmed current user and changes retained metadata');
    const {installC3cIdentity,assertC3cIdentity,c3cIdentityRoutines}=await import('../acceptance/rm-a4d2c3c-identity.mjs');
    const lit=value=>"'"+String(value).replaceAll("'","''")+"'";
    const fingerprints=()=>sql("set search_path='';select jsonb_object_agg(p.oid::regprocedure::text,"+
     "jsonb_build_object('oid',p.oid,'catalog_and_body',md5(to_jsonb(p)::text))) from pg_proc p where p.oid in ("+
     c3cIdentityRoutines.map(r=>lit(r.signature)+'::regprocedure').join(',')+');');
    await check('C3C changed second input body rejects atomically without retaining the first adaptation',async()=>{
     const signature=c3cIdentityRoutines[1].signature;
     const original=await sql('select pg_get_functiondef('+lit(signature)+'::regprocedure);');
     const before=await fingerprints();
     try{
      await sql("do $drift$ declare p pg_proc;begin select * into p from pg_proc where oid="+lit(signature)+
       "::regprocedure;execute replace(pg_get_functiondef(p.oid),p.prosrc,p.prosrc||E'\\n-- C3C synthetic second-input drift\\n');end $drift$;");
      const changed=await fingerprints();assert.notEqual(changed,before,'The negative must alter the second input body');
      // Exercise the SQL boundary directly: the first loop iteration replaces
      // preflight before the second rejects R074. Its whole transaction must
      // roll back, independently of the JS installer's earlier source check.
      const prototype=await readFile(new URL('../acceptance/rm-a4d2c3c-identity-prototype.sql',import.meta.url),'utf8');
      await assert.rejects(()=>sql("set rm_a4d2c.fixture='synthetic-only';\n"+prototype),
       /RM C3C identity exact original source\/metadata changed: public\.akatsuki_app_task_save/);
      assert.equal(await fingerprints(),changed,'Partial SQL installation changed either original routine identity');
      await assert.rejects(()=>installC3cIdentity({sql}),/C3C identity body drift public\.akatsuki_app_task_save/);
      assert.equal(await fingerprints(),changed,'JS source rejection changed a routine');
     }finally{await sql(original)}
     assert.equal(await fingerprints(),before,'Restoring the test input changed routine metadata');
    });
    const installed=await installC3cIdentity({sql});
    assert.ok(installed);
    await check('C3C repeated installation refuses non-original input and preserves installed metadata and replay evidence',async()=>{
     const before=await assertC3cIdentity({sql,baseline:installed});
     await assert.rejects(()=>installC3cIdentity({sql}),/C3C identity body drift ga_private\.rm_hold_c3b3_preflight/);
     assert.deepEqual(await assertC3cIdentity({sql,baseline:installed}),before);
    });
    const result=await c3cIdentityAcceptance(options);
    assert.equal(result.status,'passed');assert.equal(result.authRestored,true);assert.equal(result.productionQualified,false);
    await assertC3cIdentity({sql});
    completed=true;
   }});
  assert.equal(completed,true);
  t.diagnostic(JSON.stringify({groups,sqlCalls,rpcCalls,engine:'PostgreSQL 17 / PGlite; SQL-level RPC only',productionQualified:false}));
 }finally{await db.close()}
});
