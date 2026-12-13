// Native catalog mutation and exact inverse witness. Invoked only from the
// existing owned loopback PostgreSQL container runner; no standalone CLI,
// pool creation, supplied remote target, hosted SQL or authorization.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {planPreservation,summarizePreservation} from './ea-5r2-preservation-plan.mjs';
const sql=await readFile(new URL('./ea-5r2-preservation-preflight.sql',import.meta.url),'utf8');
const quote=s=>'"'+s.replaceAll('"','""')+'"';
const privateRoles=['cp_excel_admission','cp_excel_delivery','cp_excel_admin','cp_excel_owner'];
const fixtureRoles=['incumbent_app','incumbent_parent','incumbent_child','incumbent quoted'];
const fencedSchemas=['fenced_public','fenced_network'];
function statement(op){
 assert.ok(['schema','database'].includes(op.kind));
 assert.ok(['USAGE','CREATE','TEMPORARY'].includes(op.privilege));
 assert.equal(op.owner,'postgres');
 assert.ok(op.kind==='schema'?fencedSchemas.includes(op.name):op.name==='postgres');
 assert.ok(['grant','revoke'].includes(op.operation));
 const recipient=op.recipient===null?'PUBLIC':quote(op.recipient);
 const target=op.kind+' '+quote(op.name);
 return op.operation==='grant'?'grant '+op.privilege+' on '+target+' to '+recipient:
  'revoke '+op.privilege+' on '+target+' from '+recipient+' restrict';
}
// Test ordinary PostgreSQL owner authority, not hosted managed-role support.
async function rehearseOwnerAuthority(query,value){
 await query('begin');
 try{
  await query('create role ea_authority_owner nologin noinherit; create role ea_authority_operator nologin noinherit; create role ea_authority_unassigned nologin noinherit; create role ea_authority_incumbent nologin noinherit;');
  await query('grant ea_authority_owner to ea_authority_operator with inherit false, set true');
  await query('create schema ea_authority_fixture authorization ea_authority_owner; grant usage on schema ea_authority_fixture to public');
  const acl=()=>value("select nspacl::text value from pg_namespace where nspname='ea_authority_fixture'");
  const original=await acl();assert.equal(typeof original,'string');
  await query('set local session authorization ea_authority_unassigned');
  assert.equal(await value('select session_user::text value'),'ea_authority_unassigned');
  assert.equal(await value("select pg_has_role(session_user,'ea_authority_owner','SET') value"),false);
  assert.equal(await value("select has_schema_privilege(current_user,'ea_authority_fixture','USAGE WITH GRANT OPTION') value"),false);
  // No authority: retain the incumbent ACL; never treat a warning/no-op as success.
  assert.equal(await acl(),original);
  await query('reset session authorization');
  assert.equal(await value('select session_user::text value'),'postgres');
  await query('set local session authorization ea_authority_operator');
  assert.equal(await value('select session_user::text value'),'ea_authority_operator');
  assert.equal(await value("select pg_has_role(session_user,'ea_authority_owner','SET') value"),true);
  assert.equal(await value("select has_schema_privilege(current_user,'ea_authority_fixture','USAGE WITH GRANT OPTION') value"),false);
  await query('set local role ea_authority_owner');
  assert.equal(await value('select current_user::text value'),'ea_authority_owner');
  assert.equal(await value('select session_user::text value'),'ea_authority_operator');
  assert.equal(await value("select has_schema_privilege(current_user,'ea_authority_fixture','USAGE WITH GRANT OPTION') value"),true);
  // Grant the synthetic incumbent first, then remove PUBLIC; restore in reverse.
  await query('grant usage on schema ea_authority_fixture to ea_authority_incumbent');
  await query('revoke usage on schema ea_authority_fixture from public restrict');
  assert.equal(await value("select has_schema_privilege('ea_authority_incumbent','ea_authority_fixture','USAGE') value"),true);
  assert.equal(await value("select has_schema_privilege('ea_authority_unassigned','ea_authority_fixture','USAGE') value"),false);
  await query('grant usage on schema ea_authority_fixture to public');
  await query('revoke usage on schema ea_authority_fixture from ea_authority_incumbent restrict');
  assert.equal(await acl(),original);
 }finally{await query('rollback');}
 assert.equal(await value('select session_user::text value'),'postgres');
 assert.equal(await value('select current_user::text value'),'postgres');
 assert.equal(await value("select count(*)::int value from pg_roles where rolname in ('ea_authority_owner','ea_authority_operator','ea_authority_unassigned','ea_authority_incumbent')"),0);
 assert.equal(await value("select count(*)::int value from pg_namespace where nspname='ea_authority_fixture'"),0);
}
export async function runNativePreservation({mode,client,setStage}={}){
 const p=client?.connectionParameters;
 if(mode!=='owned-disposable-only'||p?.host!=='127.0.0.1'||p.database!=='postgres'||p.user!=='postgres'||
  !p.ssl||p.ssl.rejectUnauthorized!==true||typeof setStage!=='function')
  throw Error('PRESERVATION_NATIVE_FIXTURE_REQUIRED');
 const query=(text,values=[])=>client.query({text,values});
 const value=async(text,values=[])=>(await query(text,values)).rows[0]?.value;
 const capture=async()=>{
  await query('begin isolation level repeatable read read only');
  try{return (await query(sql)).rows[0].capture;}finally{await query('rollback');}
 };
 const readRole=async(role,text)=>{
  await query('begin');
  try{await query('set local role '+quote(role));return await query(text);}
  finally{await query('rollback');}
 };
 setStage('preservation_native_identity');
 assert.equal(await value('select current_database()::text value'),'postgres');
 assert.equal(await value('select session_user::text value'),'postgres');
 assert.equal(await value('select current_user::text value'),'postgres');
 assert.equal(await value('select ssl value from pg_stat_ssl where pid=pg_backend_pid()'),true);
 assert.equal(await value("select count(*)::int value from pg_namespace where nspname=any($1::text[])",[fencedSchemas]),0);
 assert.equal(await value("select count(*)::int value from pg_roles where rolname=any($1::text[])",[[...privateRoles,...fixtureRoles]]),0);
 const dbAcl=await value("select datacl::text value from pg_database where datname=current_database()");
 // The original runner already fenced this separate database. Do not assume
 // the state of a default or shared database when preparing the witness.
 assert.equal(typeof dbAcl,'string');
 assert.equal(await value("select has_database_privilege('ea_c1_delivery',current_database(),'TEMPORARY') value"),false);
 setStage('preservation_native_owner_authority');
 await rehearseOwnerAuthority(query,value);
 setStage('preservation_native_setup');
 for(const role of fixtureRoles)await query('create role '+quote(role)+' nologin inherit');
 await query('grant incumbent_parent to incumbent_child');
 await query("create schema fenced_public; create schema fenced_network; "+
  "create table fenced_public.notes(id int primary key,note text); insert into fenced_public.notes values(1,'SYNTHETIC_PRIVATE_VALUE'); "+
  "create function fenced_public.read_note() returns text language sql security definer set search_path=pg_catalog as $$select note from fenced_public.notes$$; "+
  "create function fenced_network.wrapper() returns text language sql security definer set search_path=pg_catalog as $$select fenced_public.read_note()$$; "+
  "grant usage on schema fenced_public,fenced_network to public; grant usage on schema fenced_public to incumbent_parent; "+
  "revoke usage,create on schema public from public;");
 // One committed database ACL operation, in the owned native database.
 await query('grant temporary on database postgres to public');
 try{
  setStage('preservation_native_capture');
  assert.equal((await query(sql)).rows[0].capture.status,'HOLD_INVALID_CONTEXT');
  const before=await capture();assert.deepEqual(await capture(),before);
  assert.ok(before.roles.every(r=>Number.isSafeInteger(r.oid)&&r.oid>0));
  assert.doesNotMatch(JSON.stringify(before),/SYNTHETIC_PRIVATE_VALUE|read_note\(\)|wrapper\(\)/);
  const plan=planPreservation(before,structuredClone(before),{mode:'review-only'});
  assert.equal(plan.completeDraft,true,'native capture must yield a complete review draft: '+plan.reasons.join(','));
  assert.equal(plan.executionAllowed,false);assert.equal(plan.hostedPrivilegeClosureVerified,false);
  const scope=plan.targets.find(t=>t.kind==='schema'&&t.name==='fenced_public'&&t.privilege==='USAGE');
  assert.ok(scope);assert.ok(scope.addRecipients.includes('incumbent_app'));assert.ok(scope.addRecipients.includes('incumbent quoted'));
  assert.ok(!scope.addRecipients.includes('incumbent_parent'));assert.ok(!scope.addRecipients.includes('incumbent_child'));
  assert.ok(plan.targets.some(t=>t.name==='fenced_network'));
  assert.ok(plan.targets.some(t=>t.kind==='database'&&t.privilege==='TEMPORARY'));
  assert.ok(plan.forward.every(o=>o.privilege!=='CONNECT'));
  assert.doesNotMatch(JSON.stringify(summarizePreservation(plan)),/incumbent_app|fenced_network|fenced_public/);
  // Actual native catalog metadata must pass the same negative-input tests,
  // not just a hand-constructed JSON object.
  const evaluate=b=>planPreservation(b,b,{mode:'review-only'});
  const bad=structuredClone(before);bad.matrix.pop();assert.deepEqual(evaluate(bad).reasons,['INVALID_CAPTURE']);
  const missing=structuredClone(before);missing.matrix[0].principals.pop();assert.deepEqual(evaluate(missing).reasons,['INVALID_CAPTURE']);
  const stale=structuredClone(before);stale.roles[0].login=!stale.roles[0].login;
  assert.deepEqual(planPreservation(before,stale,{mode:'review-only'}).reasons,['CAPTURE_DRIFT']);
  const defaultAcl=structuredClone(before);defaultAcl.database_acl.explicit_acl=false;
  const blocked=evaluate(defaultAcl);assert.equal(blocked.completeDraft,false);assert.deepEqual(blocked.forward,[]);assert.deepEqual(blocked.reverse,[]);
  const ambiguous=structuredClone(before);ambiguous.schemas.find(s=>s.name==='fenced_public').acl.find(g=>g.grantee===null).grantable=true;
  assert.equal(evaluate(ambiguous).completeDraft,false);
  const permissions=async()=> (await query(
   "select r.rolname::text role,n.nspname::text schema,has_schema_privilege(r.oid,n.oid,'USAGE') u,"+
   "has_schema_privilege(r.oid,n.oid,'CREATE') c,has_database_privilege(r.oid,current_database(),'TEMPORARY') t,"+
   "has_database_privilege(r.oid,current_database(),'CONNECT') k from pg_roles r cross join pg_namespace n "+
   "where n.nspname in ('fenced_public','fenced_network','public') and r.rolname not like 'cp_excel_%' order by role,schema")).rows;
  const rights=await permissions();
  setStage('preservation_native_forward');
  for(const role of privateRoles)await query('create role '+quote(role)+' nologin noinherit');
  const collision=await capture();assert.deepEqual(evaluate(collision).reasons,['CANDIDATE_COLLISION']);
  assert.equal((await readRole('cp_excel_delivery','select fenced_network.wrapper() value')).rows[0].value,'SYNTHETIC_PRIVATE_VALUE');
  for(const op of plan.forward)await query(statement(op));
  assert.deepEqual(await permissions(),rights);
  setStage('preservation_native_denial');
  for(const role of privateRoles){
   for(const fn of ['fenced_public.read_note()','fenced_network.wrapper()'])
    await assert.rejects(()=>readRole(role,'select '+fn),e=>e.code==='42501');
   assert.equal(await value("select has_database_privilege($1,current_database(),'TEMPORARY') value",[role]),false);
  }
  assert.equal((await readRole('incumbent_child','select fenced_public.read_note() value')).rows[0].value,'SYNTHETIC_PRIVATE_VALUE');
  assert.equal((await readRole('incumbent_app','select fenced_network.wrapper() value')).rows[0].value,'SYNTHETIC_PRIVATE_VALUE');
  setStage('preservation_native_inverse');
  for(const op of plan.reverse)await query(statement(op));
  for(const role of privateRoles)await query('drop role '+quote(role));
  assert.deepEqual(await capture(),before);
  assert.deepEqual(await permissions(),rights);
  assert.equal(await value('select note value from fenced_public.notes'),'SYNTHETIC_PRIVATE_VALUE');
 }finally{
  // Restore the original disposable database-level PUBLIC fence before the
  // existing cross-database capability audit. If a test fails, the container
  // owner still removes the entire fixture, including all generated roles.
  await query('revoke temporary on database postgres from public');
 }
 assert.equal(await value("select datacl::text value from pg_database where datname=current_database()"),dbAcl);
}
