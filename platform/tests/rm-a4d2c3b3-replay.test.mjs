// Actual PostgreSQL checks for the exact replay installer and identity resolver.
// The signed RPC behavior is separately exercised by the full-stack C3B3 job.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createAcceptanceDatabase,users} from './acceptance-fixture.mjs';
import {installC3b3Foundation} from '../acceptance/rm-a4d2c3b3-foundation.mjs';
import {reminderFixture,reminderPlacePrerequisites,installC3b3ReminderGuards} from '../acceptance/rm-a4d2c3b3-reminders.mjs';
import {c3b3ReplayPrototype,installC3b3Replay} from '../acceptance/rm-a4d2c3b3-replay.mjs';

const lit=value=>"'"+String(value).replaceAll("'","''")+"'";
const json=value=>lit(JSON.stringify(value))+'::jsonb';
test('C3B3 rejects every changed entry body atomically and preserves identities/defaults/ACLs',async t=>{
 const db=await createAcceptanceDatabase();
 const format=value=>value===null?'':typeof value==='boolean'?(value?'t':'f'):typeof value==='object'?JSON.stringify(value):String(value);
 const reset=()=>db.exec('rollback;reset role;reset all;set search_path=public;');
 const sql=async query=>{
  await reset();
  try{return (await db.exec(query)).flatMap(result=>result.rows).map(row=>Object.values(row).map(format).join('|')).join('\n')}
  catch(error){await reset();throw error}
 };
 const guarded=query=>sql("set rm_a4d2c.fixture='synthetic-only';\n"+query);
 try{
  await installC3b3Foundation({sql});
  await guarded(await reminderPlacePrerequisites());await guarded(await reminderFixture());
  for(const file of ['rm-a4d2c1-hold-prototype.sql','rm-a4d2c2-indirect-prototype.sql','rm-a4d2c3b2-history-prototype.sql'])
   await guarded(await readFile(new URL('../acceptance/'+file,import.meta.url),'utf8'));
  await installC3b3ReminderGuards({sql});
  const source=await c3b3ReplayPrototype();
  const signatures=[...source.matchAll(/^  \('((?:public|ga_private)\.[^']+)','[0-9a-f]{32}',/gm)].map(match=>match[1]);
  assert.equal(signatures.length,24);
  const catalogSql='select jsonb_agg(to_jsonb(p) order by oid) from pg_proc p where oid in ('+signatures.map(s=>lit(s)+'::regprocedure').join(',')+');';
  const before=await sql(catalogSql);
  for(const signature of signatures){
   // A valid body edit, including comment-only drift, must abort the entire
   // prototype. Every target is exercised, including late reminder entries.
   await db.exec(`begin;set local rm_a4d2c.fixture='synthetic-only';
    do $drift$ declare p pg_proc;begin
     select * into p from pg_proc where oid=${lit(signature)}::regprocedure;
     execute replace(pg_get_functiondef(p.oid),p.prosrc,p.prosrc||E'\n-- unreviewed fixture drift\n');
    end $drift$;`);
   await assert.rejects(()=>db.exec(source),error=>error.message==='RM C3B3 replay source changed: '+signature);
   await db.exec('rollback;');
   assert.equal(await sql(catalogSql),before,'Failed installation changed an original routine');
   assert.equal(await sql("select to_regclass('ga_private.rm_hold_c3b3_routine_evidence') is null;"),'t');
   assert.equal(await sql("select to_regprocedure('ga_private.rm_hold_c3b3_preflight(text,jsonb,uuid,uuid)') is null;"),'t');
  }
  const evidence=await installC3b3Replay({sql});
  assert.equal(evidence.routine_count,24);assert.equal(evidence.preserved,true);assert.equal(evidence.intact,true);
  assert.ok(evidence.routines.some(r=>r.defaults!==null),'Default-bearing reminder signatures were tested');
  // The retained evidence detects drift after installation without redefining
  // a baseline implementation or changing any caller's execute permission.
  await db.exec(`begin;do $drift$ declare p pg_proc;begin
   select * into p from pg_proc where oid='public.ga_roadmap_edit_tasks(jsonb,uuid)'::regprocedure;
   execute replace(pg_get_functiondef(p.oid),p.prosrc,p.prosrc||E'\n-- post-install drift\n');
  end $drift$;`);
  assert.equal((await db.query('select ga_private.rm_hold_c3b3_catalog() e')).rows[0].e.intact,false);
  await db.exec('rollback;');
  await db.exec('begin;drop function public.ga_roadmap_edit_tasks(jsonb,uuid);');
  const absent=(await db.query('select ga_private.rm_hold_c3b3_catalog() e')).rows[0].e;
  assert.equal(absent.preserved,false);assert.equal(absent.intact,false);
  await db.exec('rollback;');
  t.diagnostic('All 24 entry body pins reject drift; failed installation leaves no gate or catalog artifacts.');

  await t.test('Identity proof rejects unresolved/foreign/ambiguous inputs and preserves deleted paired history',async()=>{
   const ids={ordinary:'93000000-0000-4000-8000-000000000001',unresolved:'93000000-0000-4000-8000-000000000002',
    foreign:'93000000-0000-4000-8000-000000000003',paired:'93000000-0000-4000-8000-000000000004',
    deleted:'93000000-0000-4000-8000-000000000005',otherPair:'93000000-0000-4000-8000-000000000006',
    comparison:'93000000-0000-4000-8000-000000000007'};
   await sql('insert into public.roadmap_tasks(id,user_id,title,tags) values '+
    Object.entries(ids).filter(([name])=>!['deleted','comparison'].includes(name)).map(([name,id])=>
     '('+[lit(id),lit(name==='foreign'?users.b:users.a),lit(name),['unresolved','paired','otherPair'].includes(name)?"array['wf']":"'{}'"].join(',')+')').join(',')+';');
   await sql(`insert into ga_private.roadmap_mirror_access values(${lit(users.a)},true,'Synthetic exact source');`);
   await sql(`insert into public.roadmap_comparisons(id,user_id,task_id,title) values(${lit(ids.comparison)},${lit(users.a)},${lit(ids.unresolved)},'Protected comparison');`)
    .then(()=>assert.fail('Protected comparison DML unexpectedly allowed'),error=>assert.equal(error.code,'42501'));
   const addresses=[{board_id:'board',item_key:'item/part',sub_id:'one'},{board_id:'board/item',item_key:'part',sub_id:'one'}];
   for(const [i,address] of addresses.entries())await sql(`insert into ga_private.roadmap_mirror_pairs(auth_user_id,address_hash,address,task_id,project,last_seq,last_payload)
    values(${lit(users.a)},md5(${json(address)}::text),${json(address)},${lit(i?ids.otherPair:ids.paired)},'lang',${100+i},'{"title":"Synthetic"}');`);
   const call=(name,...args)=>sql('select ga_private.rm_hold_c3b3_'+name+'('+[lit(users.a),...args].join(',')+');');
   const denied=fn=>assert.rejects(fn,error=>error.code==='42501');
   await call('task',lit(ids.ordinary));await call('task',lit(ids.deleted));
   await denied(()=>call('task',lit(ids.unresolved)));await denied(()=>call('task',lit(ids.foreign)));
   await denied(()=>call('json',json({nested:{[ids.unresolved]:true}})));
   await denied(()=>call('tag',lit('board/item/part/one'))); // Two exact source tuples flatten to the same key.
   await call('address',json(addresses[0]),lit(ids.paired));
   await denied(()=>call('address',json(addresses[0]),lit(ids.ordinary)));
   await denied(()=>call('address',json({...addresses[0],opaque:'not-the-authoritative-address'})));
   await denied(()=>call('tag',lit('rm/lang:root/'+ids.deleted)));
   // Original mirror suppression legitimately retains an absent task ID. This
   // proof remains accepted for UUID history, while source-only reads refuse.
   await sql(`update ga_private.roadmap_mirror_pairs set task_id=${lit(ids.deleted)},suppressed=true,source_deleted=true where auth_user_id=${lit(users.a)} and task_id=${lit(ids.paired)};`);
   await call('task',lit(ids.deleted));
   await denied(()=>call('address',json(addresses[0])));
   const bounded=(surface,input)=>sql('select set_config(\'request.jwt.claim.sub\','+lit(users.a)+',false);select ga_private.rm_hold_c3b3_preflight('+lit(surface)+','+json(input)+');');
   await bounded('import',{document:{notes:'x'.repeat(260000)}});
   let deep={};for(let i=0;i<80;i++)deep={nested:deep};
   await assert.rejects(()=>bounded('edit',{tasks:[deep],padding:'ignored'}),error=>error.code==='42501'&&error.message==='RM_HOLD_REPLAY_HISTORY_REVIEW_REQUIRED');
   await assert.rejects(()=>bounded('edit',{tasks:[{large:'x'.repeat(65536),deep}]}),error=>error.code==='22023'&&error.message==='RM_HOLD_REPLAY_INPUT_TOO_LARGE');
  });
 }finally{await db.close()}
});
