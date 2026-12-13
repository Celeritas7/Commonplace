import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

const sql=await readFile(new URL('../acceptance/ea-5r2c2-public-acl.sql',import.meta.url),'utf8');
const find=(rows,kind,object)=>rows.filter(r=>r.kind===kind&&r.object===object).map(r=>r.details);
async function review(db){
 await db.exec('begin isolation level repeatable read read only');
 try{return (await db.query(sql)).rows;}finally{await db.exec('rollback');}
}
test('EA-5R2C2 inventories hypothetical PUBLIC authority, not only existing API role grants',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`
   create schema other_api;
   create schema foreign_api;
   create role cp_excel_delivery nologin noinherit;
   create table foreign_api.parent(id int primary key);
   create table other_api.notes(id int references foreign_api.parent(id), note text);
   insert into foreign_api.parent values(1);
   insert into other_api.notes values(1,'SYNTHETIC_PRIVATE_ROW_DO_NOT_EMIT');
   alter table other_api.notes enable row level security;
   grant select(note) on other_api.notes to public;
   create sequence other_api.counter;
   grant usage on sequence other_api.counter to public;
   create function other_api.read_note() returns text language sql security definer
    set search_path=pg_catalog as $$select 'SYNTHETIC_PRIVATE_ROUTINE_DO_NOT_EMIT'::text$$;
   create function foreign_api.touch() returns trigger language plpgsql as $$begin return new; end$$;
   create trigger notes_touch before update on other_api.notes for each row execute function foreign_api.touch();
   alter default privileges revoke execute on functions from public;
   alter default privileges in schema other_api grant select on tables to public;
  `);
  const invalid=await db.query(sql);
  assert.equal(invalid.rows.length,1);
  assert.equal(invalid.rows[0].details.status,'HOLD_INVALID_CONTEXT');
  const hidden=await review(db);
  assert.equal(find(hidden,'scope','review')[0].status,'HOLD_REVIEW_ONLY');
  assert.equal(find(hidden,'scope','review')[0].connection_verified,false);
  assert.equal(find(hidden,'scope','review')[0].gateway_verified,false);
  assert.equal(find(hidden,'routine_public','other_api.read_note()')[0].schema_public_usage,false);
  assert.equal(find(hidden,'routine_public','other_api.read_note()')[0].definer,true);
  assert.equal(find(hidden,'routine_public','other_api.read_note()')[0].explicit_acl,false);
  assert.equal(find(hidden,'column_public','other_api.notes.note')[0].privilege,'SELECT');
  assert.equal(find(hidden,'relation_public','other_api.notes').length,0);
  assert.equal(find(hidden,'relation_public','other_api.counter')[0].privilege,'USAGE');
  assert.ok(hidden.some(r=>r.kind==='database_public'&&r.details.privilege==='CONNECT'));
  assert.ok(hidden.some(r=>r.kind==='database_public'&&r.details.privilege==='TEMPORARY'));
  assert.ok(hidden.some(r=>r.kind==='core_routine_public'&&r.details.count>0));
  assert.ok(hidden.some(r=>r.kind==='default_acl'&&r.object.includes('other_api')&&r.details.public_privileges.includes('SELECT')));
  assert.ok(hidden.some(r=>r.kind==='default_acl'&&r.object.includes('<global>')&&r.details.public_privileges.length===0));
  assert.ok(hidden.some(r=>r.kind==='foreign_key_cross_schema'&&r.details.target==='foreign_api.parent'));
  assert.equal(find(hidden,'trigger_cross_schema','other_api.notes:notes_touch')[0].routine,'foreign_api.touch()');
  assert.equal(find(hidden,'proposed_role_collision','cp_excel_delivery')[0].login,false);
  assert.doesNotMatch(JSON.stringify(hidden),/SYNTHETIC_PRIVATE_(ROW|ROUTINE)_DO_NOT_EMIT/);
  assert.deepEqual(await review(db),hidden);
  await db.exec('grant usage on schema other_api to public');
  const reachable=await review(db);
  assert.equal(find(reachable,'routine_public','other_api.read_note()')[0].schema_public_usage,true);
  assert.equal(find(reachable,'schema_public','other_api')[0].privilege,'USAGE');
  assert.equal(find(reachable,'column_public','other_api.notes.note')[0].schema_public_usage,true);
  assert.equal((await db.query('select count(*)::int n from other_api.notes')).rows[0].n,1);
  assert.equal((await db.query("select rolcanlogin from pg_roles where rolname='cp_excel_delivery'")).rows[0].rolcanlogin,false);
 }finally{await db.close();}
});
