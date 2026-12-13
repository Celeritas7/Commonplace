import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const inventory=await readFile(new URL('../acceptance/ea-5r2a-metadata.sql',import.meta.url),'utf8');
const row=(rows,kind,object)=>rows.find(r=>r.kind===kind&&r.object===object)?.details;
async function review(db){
 await db.exec('begin isolation level repeatable read read only');
 try{return (await db.query(inventory)).rows}
 finally{await db.exec('rollback')}
}

test('EA-5R2A covers extra schemas, inherited privileges, sequences, routines, publications and never emits private rows or routine literals',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`
   create role anon; create role authenticated; create role authenticator;
   create role fixture_reader; grant fixture_reader to authenticated;
   grant authenticated to authenticator with inherit false;
   create schema other_api;
   grant usage on schema other_api to fixture_reader;
   create table other_api.notes(id int, note text);
   insert into other_api.notes values(1,'PRIVATE_ROW_MUST_NOT_APPEAR');
   alter table other_api.notes enable row level security;
   create policy broad on other_api.notes to fixture_reader using(note<>'PRIVATE_POLICY_MUST_NOT_APPEAR');
   grant select on other_api.notes to fixture_reader;
   grant update(note) on other_api.notes to authenticated;
   create view other_api.notes_view with(security_invoker=true) as select * from other_api.notes;
   create sequence other_api.counter;
   grant usage on sequence other_api.counter to fixture_reader;
   create function other_api.read_note() returns text language sql security definer
    as $$select 'PRIVATE_ROUTINE_MUST_NOT_APPEAR'::text$$;
   alter default privileges in schema other_api grant select on tables to fixture_reader;
   create publication fixture_realtime for table other_api.notes;
  `);
  const invalid=(await db.query(inventory)).rows;
  assert.equal(invalid.length,1);
  assert.equal(invalid[0].details.status,'HOLD_INVALID_CONTEXT');
  const rows=await review(db);
  assert.equal(row(rows,'scope','review').status,'HOLD_REVIEW_ONLY');
  assert.equal(row(rows,'scope','review').authorization_verified,false);
  assert.equal(row(rows,'scope','review').gateway_configuration_verified,false);
  assert.equal(row(rows,'role_membership','authenticated:fixture_reader').inherit,true);
  assert.equal(row(rows,'role_membership','authenticator:authenticated').inherit,false);
  assert.equal(row(rows,'schema_access','other_api:authenticated').usage,true);
  assert.equal(row(rows,'relation','other_api.notes').rls,true);
  assert.equal(row(rows,'relation','other_api.notes_view').security_invoker,true);
  assert.deepEqual(row(rows,'relation_access','other_api.notes:authenticated').table_privileges,['SELECT']);
  assert.ok(row(rows,'relation_access','other_api.notes:authenticated').any_column_privileges.includes('UPDATE'));
  assert.ok(row(rows,'column_acl','other_api.notes.note').grants.includes('authenticated'));
  assert.deepEqual(row(rows,'sequence_access','other_api.counter:authenticated').privileges,['USAGE']);
  assert.equal(row(rows,'routine','other_api.read_note():anon').execute,true);
  assert.equal(row(rows,'routine','other_api.read_note():anon').definer,true);
  assert.match(row(rows,'policy','other_api.notes:broad').using_md5,/^[a-f0-9]{32}$/);
  assert.ok(rows.some(r=>r.kind==='default_acl'&&r.object.includes('other_api')));
  assert.equal(row(rows,'publication','fixture_realtime').all_tables,false);
  assert.ok(row(rows,'publication_relation','fixture_realtime:other_api.notes'));
  assert.doesNotMatch(JSON.stringify(rows),/PRIVATE_(ROW|POLICY|ROUTINE)_MUST_NOT_APPEAR/);
  assert.deepEqual(await review(db),rows);
  assert.equal((await db.query('select count(*)::int n from other_api.notes')).rows[0].n,1);
 }finally{await db.close()}
});
