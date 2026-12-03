// Disposable C3B3 dependency rehearsal only. Never a hosted installer.
// Candidate 36 remains byte-for-byte original and runs before hold triggers.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {checkedBlob,pinnedCandidate,pinnedAudio,disposableSuccessor,successors,pins as streamPins} from './rm-a4d2c3b1-stream-compatibility.mjs';

const read=path=>readFile(new URL(path,import.meta.url),'utf8');
export const c3b3CandidatePins=Object.freeze({
 '08_roadmap_daily_actions.sql':'4372a14e9614a604c1bb96191bba89416bcb16e5',
 '10_roadmap_comparison_edits.sql':'2c44c7fe26b4ceb9e81368eed1217fe7859cb532',
 '11_roadmap_comparison_imports.sql':'09dc2311a3f00e087fa43b922f9303493543a821',
 '12_roadmap_daily_reset.sql':'648eb5a5cefc0ec2b8a3ca1cb5c36d48e8ae3faa',
 '13_roadmap_task_edits.sql':'5e82fe9ca8b5c194c1ffadd7f498e6ac907bf6d9',
 '14_roadmap_log_entries.sql':'5691d1a365cfdfef798d4bb3991dac654357d5df',
 '16_roadmap_structure.sql':'e86aec021c78deb89b2169ac91a6ed4f710605a1',
 '23_roadmap_shared_writers.sql':'54a5f7f71dca6f3537f04c09cbbd00401f11619e',
 '25_shared_table_privileges.sql':'e75d4af36420aaa7ef2ddc3b370f014cc8ac4828',
 '26_roadmap_suggestion_publication.sql':'d1e0a9bcb2529ae4b713a512e4da412239205473',
 '27_calendar_shared_writers.sql':'8d4fc2eecf56c12de00ad2882a8edfa67e6c5c91',
 '28_calendar_collection_reads.sql':'a627fa050a641d0bd56c082a8311b868cfa04d8c',
 '29_calendar_rejection_evidence.sql':'ef0c74e471965330ef319dc77b90ecf158c1afcb',
 '30_calendar_replacement_protection.sql':'208022d1078a559a085545ca964e6e2a677daa21',
 '31_calendar_consumer_validation.sql':'960fd1bec94b7e2d58c6d2b291f404ba8f2b6266',
 '32_wf_purchase_plan.sql':'b827420d5be1b3b0833c58795ea9c165b2a9942c',
 '33_place_visit.sql':'a79fcedff0c1bee9a2df3ee3916e5a6d0bf1dfbe',
 '34_state_recovery.sql':'b77d2663b7fdb633eaa7ccd760b976b3699cda35',
 '35_calendar_collection_capacity.sql':'0559351b0dd7b4386ee27837e9c957e54d286c6b',
 '36_legacy_writer_closure.sql':'7e6aa6397664e53cf4afb54cdb67b05e5d8bcd54'
});
export const c3b3FixturePins=Object.freeze({
 'shared-access-fixture.sql':'b58d40ed1a0b15c791a9b6c7ecf7fd4e1cc124a1',
 'shared-auth-hardened-fixture.sql':'1f3e9255beeac61dda9a7c36c1ffa6b52e398699',
 'roadmap-session-fixture.sql':'82dded76c2d4120bb80190c1a67d1c03e7593c21',
 'roadmap-records-fixture.sql':'1ab88d83f07de640f30c8eb1b2589935df0dddec',
 'roadmap-hub-fixture.sql':'de3704a42eeae4d680a2efec23fa970fb216dff4',
 'roadmap-hub-protocol-fixture.sql':'c0d55ba8c96932965da52db8589af00529b003a4',
 'roadmap-shared-writer-fixture.sql':'60df2a930fbc33534db1d0e7eebdb64360298da7',
 'shared-table-privileges-fixture.sql':'c7bdac0d2afb4248dd1331e86a56f6285937888d',
 'shared-table-privileges-support.mjs':'f202e61df8c0296eb16390d0770e81aa97cbfa2c',
 'wf-purchase-plan-fixture.sql':'6feccf35915a0f2202c363554b36aebd7cf9d152',
 'place-visit-fixture.sql':'ef3cd87b6066be4c8718f9daaf0ee7561b368028',
 'state-recovery-fixture.sql':'e66353c81092ff2ad72f693358d1ce82cd37fca8',
 'legacy-writer-closure-fixture.sql':'de38803cccf132ad32f849b08c9e8fbe18e5f6e3',
 'visit-sweep-source-fixture.sql':'7a71135efbed7cd1acdcbdcaa57544a88b0fbd2b'
});
export async function c3b3Candidate(name){
 if(Object.hasOwn(streamPins,name))return pinnedCandidate(name);
 assert.ok(Object.hasOwn(c3b3CandidatePins,name),'Unreviewed C3B3 candidate '+name);
 return checkedBlob(await read('../operations/general-apps/'+name),c3b3CandidatePins[name],name);
}
export async function c3b3Fixture(name){
 assert.ok(Object.hasOwn(c3b3FixturePins,name),'Unreviewed C3B3 fixture '+name);
 return checkedBlob(await read('../tests/'+name),c3b3FixturePins[name],name);
}

export const c3b3NativeChain=Object.freeze([
 '01_access_foundation.sql','03_roadmap_session_owner.sql','08_roadmap_daily_actions.sql',
 '09_roadmap_record_ownership.sql','10_roadmap_comparison_edits.sql','11_roadmap_comparison_imports.sql',
 '12_roadmap_daily_reset.sql','13_roadmap_task_edits.sql','14_roadmap_log_entries.sql',
 '15_roadmap_task_creation.sql','16_roadmap_structure.sql','17_roadmap_suggestion_delivery.sql',
 '18_roadmap_mirror_delivery.sql','19_roadmap_completion_replies.sql','20_roadmap_study_reports.sql',
 '23_roadmap_shared_writers.sql'
]);
const calendarChain=[
 '25_shared_table_privileges.sql','26_roadmap_suggestion_publication.sql',
 '27_calendar_shared_writers.sql','28_calendar_collection_reads.sql','29_calendar_rejection_evidence.sql',
 '30_calendar_replacement_protection.sql','31_calendar_consumer_validation.sql'
];
const legacyPlaceRoutines=[
 'public.akatsuki_place_add(text,text,text)','public.akatsuki_place_edit(text,jsonb,text)',
 'public.akatsuki_place_retire(text,text)','public.akatsuki_place_here(text,timestamptz,text,text,text,boolean,text)',
 'public.akatsuki_place_restore(text,text)'
];
const closureSources=[
 'public.roadmap_tasks','public.roadmap_suggestions','public.akatsuki_state','public.akatsuki_places',
 'public.calendar_app_sukkiri','public.akatsuki_visits','public.akatsuki_backup','public.akatsuki_requests',
 'public.roadmap_study_sessions','public.roadmap_daily_logs','public.roadmap_comparisons',
 'public.roadmap_comparison_items','public.roadmap_suggestion_answers','public.roadmap_task_resources',
 'public.akatsuki_links','public.akatsuki_cursors','public.akatsuki_audio','public.akatsuki_stop_settings',
 'ga_private.roadmap_daily_receipts','ga_private.roadmap_comparison_receipts','ga_private.roadmap_import_receipts',
 'ga_private.roadmap_reset_receipts','ga_private.roadmap_task_edit_receipts','ga_private.roadmap_log_receipts',
 'ga_private.roadmap_creation_receipts','ga_private.roadmap_creation_ids','ga_private.roadmap_structure_receipts',
 'ga_private.roadmap_mirror_pairs','ga_private.roadmap_mirror_receipts','ga_private.roadmap_done_requests',
 'ga_private.roadmap_done_aliases','ga_private.roadmap_done_receipts',
 'ga_private.roadmap_study_report_receipts','ga_private.roadmap_study_report_pairs',
 'ga_private.roadmap_shared_receipts','ga_private.roadmap_publication_receipts',
 'ga_private.calendar_shared_receipts','ga_private.calendar_shared_rejections',
 'ga_private.wf_purchase_plan_outcomes','ga_private.place_visit_outcomes','ga_private.state_recovery_receipts'
];
const lit=value=>"'"+String(value).replaceAll("'","''")+"'";
export const c3b3ClosureEvidenceSql="select jsonb_build_object("+closureSources.map(table=>
 lit(table)+",(select jsonb_build_object('count',count(*),'digest',md5(coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]')::text)) from "+table+" r)"
).join(',')+",'clock',(select jsonb_build_object('last_value',last_value,'is_called',is_called) from public.akatsuki_seq));";

export async function installC3b3Foundation({sql,beforeClosure,beforeMirror}){
 assert.equal(await sql("select current_setting('server_version_num')::int/10000;"),'17');
 assert.equal(await sql('select current_user;'),'postgres');
 const installed=[];
 const install=async name=>{await sql(await c3b3Candidate(name));installed.push(name)};
 const fixture=async name=>sql(await c3b3Fixture(name));
 for(const name of ['shared-access-fixture.sql','shared-auth-hardened-fixture.sql','roadmap-session-fixture.sql',
  'roadmap-records-fixture.sql','roadmap-hub-fixture.sql','roadmap-hub-protocol-fixture.sql','roadmap-shared-writer-fixture.sql'])await fixture(name);
 const mirror=await pinnedCandidate('21b_roadmap_mirror_audio_compatibility.sql'),audio=await pinnedAudio();
 await sql(audio);
 const audioEvidence=()=>sql("select jsonb_build_object('binding',pg_get_triggerdef(t.oid),'enabled',t.tgenabled,'routine',pg_get_functiondef(p.oid),'acl',p.proacl,'oid',p.oid) from pg_trigger t join pg_proc p on p.oid=t.tgfoid where t.tgrelid='public.akatsuki_requests'::regclass and t.tgname='akatsuki_audio_enqueue';");
 const audioBefore=await audioEvidence();
 for(const name of c3b3NativeChain)await install(name);
 await fixture('shared-table-privileges-fixture.sql');
 // Use the existing reviewed synthetic ACL fixture, with its entire source pinned.
 // These are fresh local tables, never alterations to a hosted role/catalog.
 const grantsSource=await c3b3Fixture('shared-table-privileges-support.mjs');
 const match=grantsSource.match(/export const baselineGrants = `([^`]+)`;/);
 assert.ok(match,'Reviewed shared-table baseline grant fixture missing');
 await sql(match[1]);
 for(const name of calendarChain)await install(name);
 for(const [fixtureName,candidate] of [
  ['wf-purchase-plan-fixture.sql','32_wf_purchase_plan.sql'],
  ['place-visit-fixture.sql','33_place_visit.sql'],
  ['state-recovery-fixture.sql','34_state_recovery.sql']
 ]){await fixture(fixtureName);await install(candidate)}
 await install('35_calendar_collection_capacity.sql');
 await fixture('legacy-writer-closure-fixture.sql');
 await fixture('visit-sweep-source-fixture.sql');
 if(beforeClosure)await beforeClosure();
 const closureBefore=await sql(c3b3ClosureEvidenceSql);
 const sweep=()=>sql("select jsonb_build_object('oid',oid,'acl',proacl,'body',md5(replace(prosrc,chr(13),''))) from pg_proc where oid='public.akatsuki_visit_sweep()'::regprocedure;");
 const sweepBefore=JSON.parse(await sweep());
 assert.equal(sweepBefore.body,'ca334f56018e231ca297314d668796df');
 await install('36_legacy_writer_closure.sql');
 const closureAfter=await sql(c3b3ClosureEvidenceSql);
 assert.equal(closureAfter,closureBefore,'Candidate 36 changed retained rows, receipts or shared sequence');
 const sweepAfter=JSON.parse(await sweep());
 assert.equal(sweepAfter.body,'6076c90b669188310837bfb9b668df37');
 assert.equal(sweepAfter.oid,sweepBefore.oid);assert.deepEqual(sweepAfter.acl,sweepBefore.acl);
 const closedTables=['akatsuki_state','akatsuki_places','calendar_app_sukkiri','akatsuki_visits'];
 for(const table of closedTables)for(const role of ['anon','authenticated'])
  assert.equal(await sql("select has_table_privilege("+lit(role)+","+lit('public.'+table)+",'INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES,MAINTAIN') or has_any_column_privilege("+lit(role)+","+lit('public.'+table)+",'INSERT,UPDATE,REFERENCES');"),'f',role+' blind DML remains on '+table);
 for(const routine of legacyPlaceRoutines)for(const role of ['anon','authenticated','service_role'])
  assert.equal(await sql('select has_function_privilege('+lit(role)+','+lit(routine)+",'EXECUTE');"),'f',role+' legacy RPC remains callable: '+routine);
 if(beforeMirror)await beforeMirror();
 await sql(mirror);installed.push('21b_roadmap_mirror_audio_compatibility.sql');
 for(const name of successors){
  await sql("set rm_a4d2c.fixture='synthetic-only';\n"+disposableSuccessor(name,await pinnedCandidate(name),mirror,audio));
  installed.push(name);
 }
 assert.equal(await audioEvidence(),audioBefore,'C3B3 foundation changed the reviewed R019 audio trigger');
 return {installed,closureEvidence:JSON.parse(closureAfter),closedTables,retiredRoutines:legacyPlaceRoutines,
  sweepBefore,sweepAfter,audioEvidence:audioBefore};
}
