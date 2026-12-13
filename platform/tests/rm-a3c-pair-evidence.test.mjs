import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {createAcceptanceDatabase,users} from './acceptance-fixture.mjs';
import {legacyFixture} from './shared-access-fixture.mjs';
import {pairFixture,bucket,reminderFixture,preservedEvidenceSql} from './rm-a3c-pair-fixture.mjs';
import {evidenceQuery,renderPairEvidence,validatePairEvidenceInput,parsePairEvidenceOutput} from '../acceptance/render-rm-a3c-pair-evidence.mjs';

const readFixture=name=>readFile(new URL('./'+name,import.meta.url),'utf8');
const snapshot=async db=>(await db.query(preservedEvidenceSql)).rows[0].jsonb_build_object;
async function fixture(hardened=false){
 const db=await createAcceptanceDatabase();
 try{
  await db.exec(legacyFixture);
  for(const f of ['roadmap-session-fixture.sql','roadmap-records-fixture.sql','roadmap-hub-fixture.sql','roadmap-hub-protocol-fixture.sql','rm-a3b-audio-fixture.sql'])await db.exec(await readFixture(f));
  await db.exec(reminderFixture);
  if(hardened)for(const f of ['01_access_foundation.sql','03_roadmap_session_owner.sql','09_roadmap_record_ownership.sql'])
   await db.exec(await readFile(new URL('../operations/general-apps/'+f,import.meta.url),'utf8'));
  const seed=pairFixture(users.a,users.b);await db.exec(seed.sql);
  return {db,...seed};
 }catch(e){await db.close();throw e}
}
async function review(db,input){
 await db.exec("begin isolation level repeatable read read only;set local search_path=pg_catalog,public;set local timezone='UTC';set local datestyle='ISO,YMD';");
 try{return (await db.query(evidenceQuery,[input])).rows[0].report}
 finally{await db.exec('rollback')}
}
function expectCount(report,side,kind,n){
 const found=bucket(report,side,kind);
 assert.equal(Number(found.row_count),n,side+'/'+kind);
 assert.match(found.rows_sha256,/^[0-9a-f]{64}$/);
}
function assertOriginal(report){
 assert.equal(report.protocol,'rm.a3c.pair.evidence.v1');
 assert.equal(report.status,'HOLD_REVIEW_ONLY');
 assert.equal(report.transaction.read_only,'on');
 assert.equal(report.transaction.isolation,'repeatable read');
 assert.match(report.input_sha256,/^[0-9a-f]{64}$/);
 assert.deepEqual(report.identity,{both_owned_mirror_rows:true,exact_link_and_event:true,only_expected_target_link:true,newer_events:0,pending_events:0,tuple_variants:0,unlinked_tagged_tasks:1,overlapping_study_days:1,foreign_reference_count:0});
 assert.deepEqual(report.catalog.private_checked_objects_present,[]);
 assert.equal(report.catalog.unknown_or_unvalidated_fk_count,0);
 assert.equal(report.catalog.audio_enqueue.length,1);
 assert.match(report.catalog.audio_enqueue[0].body_md5,/^[0-9a-f]{32}$/);
 for(const [side,kind,n] of [
  ['linked','task',1],['other','task',1],['linked','parent',1],['other','direct_children',1],
  ['linked','study_sessions',1],['other','study_sessions',1],['other','daily_logs',1],['other','resources',1],
  ['other','comparisons',1],['other','comparison_items',1],['linked','suggestions',1],['linked','suggestion_answers',1],
  ['linked','links',1],['other','links',0],['other','study_events',1],
  ['source','events',1],['source','links',1],['source','completion_requests',1],['source','shared_tags',1],['source','shared_suggestion',1],
  ['source','reminder_tasks',1],['source','reminder_occurrences',1],['source','reminder_conditions',1],
  ['linked','reminder_tasks',0],['other','reminder_tasks',1],['other','reminder_occurrences',1],['other','reminder_rules',1],['other','reminder_history',1]
 ])expectCount(report,side,kind,n);
 assert.doesNotMatch(JSON.stringify(report),/PRIVATE_FIXTURE_TITLE|PRIVATE_FIXTURE_NOTES|FOREIGN_FIXTURE_SECRET|https:\/\/example.invalid\/private|source-clock/);
}
test('RM-A3C offline renderer requires exact input, preserves opaque address and refuses ambiguous psql output',()=>{
 const {input}=pairFixture(users.a,users.b);
 assert.deepEqual(validatePairEvidenceInput(input),input);
 const text=renderPairEvidence(input);
 assert.match(text,/^begin isolation level repeatable read read only;\n/);
 assert.match(text,/set local standard_conforming_strings=on;/);
 assert.match(text,/'board''quoted|board''quoted/);
 assert.match(text,/\nrollback;\n$/);
 assert.doesNotMatch(text,/\$1::jsonb/);
 for(const invalid of [
  {...input,extra:true},{...input,source_seq:0},{...input,source_seq:'450001'},
  {...input,source_seq:9007199254740992},{...input,other_task_id:input.linked_task_id},
  {...input,address:{board_id:'board',item_key:'study'}},{...input,address:{...input.address,sub_id:'  '}},
  {...input,address:{...input.address,opaque:{large:'x'.repeat(5000)}}}
 ])assert.throws(()=>renderPairEvidence(invalid));
 const report={protocol:'rm.a3c.pair.evidence.v1',status:'HOLD_REVIEW_ONLY'};
 assert.deepEqual(parsePairEvidenceOutput('BEGIN\nSET\n'+JSON.stringify(report)+'\nROLLBACK'),report);
 assert.throws(()=>parsePairEvidenceOutput(JSON.stringify(report)+'\n'+JSON.stringify(report)));
 assert.throws(()=>parsePairEvidenceOutput('ERROR: fixture failed\n'+JSON.stringify(report)));
 assert.throws(()=>parsePairEvidenceOutput(JSON.stringify({...report,status:'GO'})));
});
test('RM-A3C legacy exact report captures both records and source reminders without mutation or private content',async()=>{
 const {db,input}=await fixture();try{
  const before=await snapshot(db),first=await review(db,input);assertOriginal(first);
  assert.deepEqual(await review(db,input),first);
  assert.deepEqual(await snapshot(db),before);
  const outside=(await db.query(evidenceQuery,[input])).rows[0].report;
  assert.deepEqual(outside,{protocol:'rm.a3c.pair.evidence.v1',status:'HOLD_INVALID_INPUT_OWNER_OR_CONTEXT'});
  const missing=await review(db,{...input,owner_id:randomUUID()});
  assert.equal(missing.status,'HOLD_INVALID_INPUT_OWNER_OR_CONTEXT');assert.equal(Object.hasOwn(missing,'buckets'),false);
  const wrong=await review(db,{...input,owner_id:users.b});
  assert.equal(wrong.identity.both_owned_mirror_rows,false);assert.equal(wrong.identity.exact_link_and_event,false);
  expectCount(wrong,'linked','task',0);expectCount(wrong,'other','daily_logs',0);
  assert.doesNotMatch(JSON.stringify(wrong),/PRIVATE_FIXTURE_TITLE|FOREIGN_FIXTURE_SECRET/);
  assert.deepEqual(await snapshot(db),before);
  await db.exec('begin isolation level repeatable read read only');
  try{await assert.rejects(()=>db.exec("update public.roadmap_tasks set title='must not save'"),e=>e.code==='25006')}
  finally{await db.exec('rollback')}
  assert.deepEqual(await snapshot(db),before);
 }finally{await db.close()}
});
test('RM-A3C reports link/sequence drift, same-tuple variants, foreign references and unknown FK without guessing or clearing',async()=>{
 const {db,input,ids,address}=await fixture();try{
  const baseline=await review(db,input);assertOriginal(baseline);
  const wrong=await review(db,{...input,link_id:randomUUID()});assert.equal(wrong.identity.exact_link_and_event,false);
  const newer=450006,variant=450007;
  await db.query("insert into public.akatsuki_requests(seq,user_id,from_app,to_app,kind,src_addr,payload,idempotency_key) values($1,$2,'wf','rm','task.upsert',$3,'{\"title\":\"Later\"}','later-source')",[newer,users.a,address]);
  await db.query("insert into public.akatsuki_requests(seq,user_id,from_app,to_app,kind,src_addr,payload,idempotency_key) values($1,$2,'wf','rm','task.upsert',$3,'{\"title\":\"Variant\"}','variant-source')",[variant,users.a,{...address,opaque:{keep:'different'}}]);
  await db.query("insert into public.roadmap_daily_logs(user_id,task_id,notes) values($1,$2,'FOREIGN_FIXTURE_SECRET')",[users.b,ids.other]);
  await db.exec("create table public.fixture_unknown_dependency(id uuid primary key,task_id uuid references public.roadmap_tasks(id))");
  await db.query("insert into public.fixture_unknown_dependency values($1,$2)",[randomUUID(),ids.other]);
  const before=await snapshot(db),changed=await review(db,input);
  assert.equal(changed.status,'HOLD_REVIEW_ONLY');
  assert.equal(changed.identity.newer_events,1);assert.equal(changed.identity.pending_events,1);
  assert.equal(changed.identity.tuple_variants,1);assert.equal(changed.identity.foreign_reference_count,1);
  assert.equal(changed.catalog.unknown_or_unvalidated_fk_count,1);
  assert.ok(changed.catalog.foreign_keys.some(f=>f.source_table==='public.fixture_unknown_dependency'&&f.needs_review));
  expectCount(changed,'other','daily_logs',1);expectCount(changed,'source','address_variant_events',1);
  assert.equal(bucket(changed,'other','daily_logs').rows_sha256,bucket(baseline,'other','daily_logs').rows_sha256);
  assert.notEqual(bucket(changed,'source','events').rows_sha256,bucket(baseline,'source','events').rows_sha256);
  assert.deepEqual(await snapshot(db),before);
  await db.query("update public.akatsuki_links set b_addr=$1 where id=$2",[{id:ids.other},ids.link]);
  const replaced=await review(db,input);assert.equal(replaced.identity.exact_link_and_event,false);assert.equal(replaced.identity.only_expected_target_link,false);
  assert.doesNotMatch(JSON.stringify(replaced),/FOREIGN_FIXTURE_SECRET/);
 }finally{await db.close()}
});
test('RM-A3C owner-hardened dependency shape remains recognized; private ledger presence and missing required tables never become zero evidence',async()=>{
 const {db,input}=await fixture(true);try{
  const before=await snapshot(db),r=await review(db,input);assertOriginal(r);assert.deepEqual(await snapshot(db),before);
  await db.exec("create table ga_private.roadmap_mirror_pairs(secret text);insert into ga_private.roadmap_mirror_pairs values('PRIVATE_LEDGER_SECRET')");
  const present=await review(db,input);assert.deepEqual(present.catalog.private_checked_objects_present,['ga_private.roadmap_mirror_pairs']);
  assert.equal(present.status,'HOLD_REVIEW_ONLY');assert.doesNotMatch(JSON.stringify(present),/PRIVATE_LEDGER_SECRET/);
  await db.exec('drop table public.akatsuki_task_events');
  await assert.rejects(()=>review(db,input),e=>e.code==='42P01');
  assert.equal((await db.query("select count(*)::int n from public.roadmap_tasks")).rows[0].n,5);
 }finally{await db.close()}
});
