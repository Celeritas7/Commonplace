import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {planPreservation,summarizePreservation} from '../acceptance/ea-5r2-preservation-plan.mjs';

const sql=await readFile(new URL('../acceptance/ea-5r2-preservation-preflight.sql',import.meta.url),'utf8');
async function capture(db){
 await db.exec('begin isolation level repeatable read read only');
 try{return (await db.query(sql)).rows[0].capture;}finally{await db.exec('rollback');}
}
const quote=s=>'"'+s.replaceAll('"','""')+'"';
// Only used inside the owned disposable test database. The planner never
// emits runnable SQL, takes a connection or supplies an execution command.
function statement(op){
 assert.ok(['schema','database'].includes(op.kind));assert.ok(['USAGE','CREATE','TEMPORARY'].includes(op.privilege));
 assert.equal(op.owner,'postgres');
 const recipient=op.recipient===null?'PUBLIC':quote(op.recipient);
 const target=op.kind+' '+quote(op.name);
 return op.operation==='grant'?'grant '+op.privilege+' on '+target+' to '+recipient:
  'revoke '+op.privilege+' on '+target+' from '+recipient+' restrict';
}
test('EA-5R2 preservation supplement: full incumbent ACL evidence, no row data, precise inverse and alternate namespace closure',async()=>{
 const db=new PGlite();
 try{
  await db.exec("create role incumbent_app nologin; create role incumbent_parent nologin; create role incumbent_child nologin inherit; "+
   "create role \"incumbent quoted\" nologin; grant incumbent_parent to incumbent_child; "+
   "create schema fenced_public; create schema fenced_network; "+
   "create table fenced_public.notes(id int primary key,note text); insert into fenced_public.notes values(1,'SYNTHETIC_PRIVATE_VALUE'); "+
   "create function fenced_public.read_note() returns text language sql security definer set search_path=pg_catalog as $$select note from fenced_public.notes$$; "+
   "create function fenced_network.wrapper() returns text language sql security definer set search_path=pg_catalog as $$select fenced_public.read_note()$$; "+
   "grant usage on schema fenced_public,fenced_network to public; grant usage on schema fenced_public to incumbent_parent; "+
   "revoke usage,create on schema public from public;");
  // Explicit database ACL (null/default representation cannot be recovered
  // exactly with inverse GRANTs). Preserve CONNECT; never modify other DBs.
  const dbName=(await db.query('select current_database() name')).rows[0].name;
  await db.exec('revoke temporary on database '+quote(dbName)+' from public; grant temporary on database '+quote(dbName)+' to public');
  assert.equal((await db.query(sql)).rows[0].capture.status,'HOLD_INVALID_CONTEXT');
  const before=await capture(db);assert.deepEqual(await capture(db),before);
  assert.doesNotMatch(JSON.stringify(before),/SYNTHETIC_PRIVATE_VALUE|read_note\(\)|wrapper\(\)/);
  const plan=planPreservation(before,structuredClone(before),{mode:'review-only'});
  assert.equal(plan.completeDraft,true);assert.equal(plan.executionAllowed,false);
  assert.equal(plan.hostedPrivilegeClosureVerified,false);
  const scope=plan.targets.find(t=>t.kind==='schema'&&t.name==='fenced_public'&&t.privilege==='USAGE');
  assert.ok(scope);assert.ok(scope.addRecipients.includes('incumbent_app'));assert.ok(scope.addRecipients.includes('incumbent quoted'));
  assert.ok(!scope.addRecipients.includes('incumbent_parent'));assert.ok(!scope.addRecipients.includes('incumbent_child'));
  assert.ok(plan.targets.some(t=>t.name==='fenced_network'));assert.ok(plan.targets.some(t=>t.kind==='database'&&t.privilege==='TEMPORARY'));
  assert.ok(plan.forward.every(o=>o.privilege!=='CONNECT'));
  assert.doesNotMatch(JSON.stringify(summarizePreservation(plan)),/incumbent_app|fenced_network|fenced_public/);
  const permissions=async()=> (await db.query(
   "select r.rolname::text role,n.nspname::text schema,has_schema_privilege(r.oid,n.oid,'USAGE') u,"+
   "has_schema_privilege(r.oid,n.oid,'CREATE') c,has_database_privilege(r.oid,current_database(),'TEMPORARY') t,"+
   "has_database_privilege(r.oid,current_database(),'CONNECT') k from pg_roles r cross join pg_namespace n "+
   "where n.nspname in ('fenced_public','fenced_network','public') and r.rolname not like 'cp_excel_%' order by role,schema")).rows;
  const rights=await permissions();
  const readRole=(role,q)=>db.transaction(async c=>{await c.exec('set local role '+quote(role));return c.query(q);});
  await db.exec('create role cp_excel_admission nologin noinherit; create role cp_excel_delivery nologin noinherit; create role cp_excel_admin nologin noinherit; create role cp_excel_owner nologin noinherit;');
  assert.equal((await readRole('cp_excel_delivery','select fenced_network.wrapper() value')).rows[0].value,'SYNTHETIC_PRIVATE_VALUE');
  for(const op of plan.forward)await db.exec(statement(op));
  assert.deepEqual(await permissions(),rights);
  for(const role of ['cp_excel_admission','cp_excel_delivery','cp_excel_admin','cp_excel_owner']){
   for(const fn of ['fenced_public.read_note()','fenced_network.wrapper()'])
    await assert.rejects(()=>readRole(role,'select '+fn),e=>e.code==='42501');
   assert.equal((await db.query("select has_database_privilege($1,current_database(),'TEMPORARY') allowed",[role])).rows[0].allowed,false);
  }
  assert.equal((await readRole('incumbent_child','select fenced_public.read_note() value')).rows[0].value,'SYNTHETIC_PRIVATE_VALUE');
  assert.equal((await readRole('incumbent_app','select fenced_network.wrapper() value')).rows[0].value,'SYNTHETIC_PRIVATE_VALUE');
  for(const op of plan.reverse)await db.exec(statement(op));
  await db.exec('drop role cp_excel_admission,cp_excel_delivery,cp_excel_admin,cp_excel_owner');
  const restored=await capture(db);assert.deepEqual(restored,before);
  assert.deepEqual(await permissions(),rights);
  assert.equal((await db.query('select note from fenced_public.notes')).rows[0].note,'SYNTHETIC_PRIVATE_VALUE');
  // No real source routines, user records, provider calls or permission changes.
 }finally{await db.close();}
});
test('EA-5R2 preservation planner refuses drift, omitted roles/targets, collisions, default ACL and grant-chain ambiguity',async()=>{
 const db=new PGlite();
 try{
  await db.exec('create role incumbent_test; create schema review_scope; grant usage on schema review_scope to public;');
  const a=await capture(db);
  const evaluate=b=>planPreservation(b,b,{mode:'review-only'});
  assert.equal(planPreservation(a,a,{mode:'production'}).executionAllowed,false);
  assert.equal(evaluate(a).executionAllowed,false);
  const bad=structuredClone(a);bad.matrix.pop();assert.deepEqual(evaluate(bad).reasons,['INVALID_CAPTURE']);
  const missing=structuredClone(a);missing.matrix[0].principals.pop();assert.deepEqual(evaluate(missing).reasons,['INVALID_CAPTURE']);
  const stale=structuredClone(a);stale.roles[0].login=!stale.roles[0].login;
  assert.deepEqual(planPreservation(a,stale,{mode:'review-only'}).reasons,['CAPTURE_DRIFT']);
  const defaultAcl=structuredClone(a);defaultAcl.database_acl.explicit_acl=false;
  if(defaultAcl.matrix.some(m=>m.kind==='database')){
   const blocked=evaluate(defaultAcl);assert.equal(blocked.completeDraft,false);assert.deepEqual(blocked.forward,[]);assert.deepEqual(blocked.reverse,[]);
  }
  const grant=structuredClone(a);const o=grant.schemas.find(s=>s.name==='review_scope');o.acl.find(g=>g.grantee===null).grantable=true;
  assert.equal(evaluate(grant).completeDraft,false);
  await db.exec('create role cp_excel_admin nologin');
  const collision=await capture(db);assert.deepEqual(evaluate(collision).reasons,['CANDIDATE_COLLISION']);
 }finally{await db.close();}
});
