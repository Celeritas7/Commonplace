// Fresh guarded runner-local Supabase only. Read-only report, no hosted target.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {legacyFixture} from '../tests/shared-access-fixture.mjs';
import {pairFixture,bucket,reminderFixture,preservedEvidenceSql} from '../tests/rm-a3c-pair-fixture.mjs';
import {renderPairEvidence,parsePairEvidenceOutput} from './render-rm-a3c-pair-evidence.mjs';
const fixture=name=>readFile(new URL('../tests/'+name,import.meta.url),'utf8');
const lit=x=>"'"+String(x).replaceAll("'","''")+"'";
const json=x=>lit(JSON.stringify(x))+'::jsonb';
export async function rmA3cPairEvidenceAcceptance({actors,sql,check}){
 const [a,b]=actors,seed=pairFixture(a.id,b.id),{input,ids,address}=seed;
 const review=async value=>parsePairEvidenceOutput(await sql(renderPairEvidence(value)));
 let baseline;
 await check('RM-A3C real legacy exact pair report preserves both tasks and scoped dependencies under repeatable read only',async()=>{
  await sql(legacyFixture);
  for(const f of ['roadmap-session-fixture.sql','roadmap-records-fixture.sql','roadmap-hub-fixture.sql','roadmap-hub-protocol-fixture.sql','rm-a3b-audio-fixture.sql'])await sql(await fixture(f));
  await sql(reminderFixture);await sql(seed.sql);
  const before=await sql(preservedEvidenceSql);
  baseline=await review(input);
  assert.equal(baseline.status,'HOLD_REVIEW_ONLY');assert.equal(baseline.transaction.read_only,'on');assert.equal(baseline.transaction.isolation,'repeatable read');
  assert.deepEqual(baseline.identity,{both_owned_mirror_rows:true,exact_link_and_event:true,only_expected_target_link:true,newer_events:0,pending_events:0,tuple_variants:0,unlinked_tagged_tasks:1,overlapping_study_days:1,foreign_reference_count:0});
  assert.deepEqual(baseline.catalog.private_checked_objects_present,[]);assert.equal(baseline.catalog.unknown_or_unvalidated_fk_count,0);
  assert.equal(baseline.catalog.audio_enqueue.length,1);
  for(const [side,kind,n] of [['linked','task',1],['other','task',1],['other','daily_logs',1],['other','resources',1],['other','study_sessions',1],['other','comparison_items',1],['other','direct_children',1],['linked','suggestion_answers',1],['other','study_events',1],['source','completion_requests',1],['source','shared_tags',1],['source','shared_suggestion',1],['source','reminder_tasks',1],['source','reminder_conditions',1],['other','reminder_tasks',1],['other','reminder_history',1],['linked','reminder_tasks',0]]){
   const row=bucket(baseline,side,kind);assert.equal(Number(row.row_count),n,side+'/'+kind);assert.match(row.rows_sha256,/^[0-9a-f]{64}$/);
  }
  assert.doesNotMatch(JSON.stringify(baseline),/PRIVATE_FIXTURE_TITLE|PRIVATE_FIXTURE_NOTES|FOREIGN_FIXTURE_SECRET|example.invalid\/private/);
  assert.deepEqual(await review(input),baseline);
  const missing=await review({...input,owner_id:randomUUID()});assert.equal(missing.status,'HOLD_INVALID_INPUT_OWNER_OR_CONTEXT');
  const wrong=await review({...input,owner_id:b.id});assert.equal(wrong.identity.both_owned_mirror_rows,false);assert.equal(wrong.identity.exact_link_and_event,false);
  assert.equal(Number(bucket(wrong,'other','daily_logs').row_count),0);
  assert.equal(await sql(preservedEvidenceSql),before);
  await assert.rejects(()=>sql("begin isolation level repeatable read read only;update public.roadmap_tasks set title='must not save';rollback;"),/read-only transaction/);
  assert.equal(await sql(preservedEvidenceSql),before);
 });
 await check('RM-A3C real changed source/unknown dependency and foreign reference retain evidence and block automatic adoption',async()=>{
  await sql("insert into public.akatsuki_requests(seq,user_id,from_app,to_app,kind,src_addr,payload,idempotency_key) values(450006,"+lit(a.id)+",'wf','rm','task.upsert',"+json(address)+",'{}','rm-a3c-later'),(450007,"+lit(a.id)+",'wf','rm','task.upsert',"+json({...address,opaque:{keep:'different'}})+",'{}','rm-a3c-variant');");
  await sql("insert into public.roadmap_daily_logs(user_id,task_id,notes) values("+lit(b.id)+","+lit(ids.other)+",'FOREIGN_FIXTURE_SECRET');");
  await sql("create table public.fixture_unknown_dependency(id uuid primary key,task_id uuid references public.roadmap_tasks(id));insert into public.fixture_unknown_dependency values("+lit(randomUUID())+","+lit(ids.other)+");");
  const before=await sql(preservedEvidenceSql),r=await review(input);
  assert.equal(r.status,'HOLD_REVIEW_ONLY');assert.equal(r.identity.newer_events,1);assert.equal(r.identity.pending_events,1);assert.equal(r.identity.tuple_variants,1);assert.equal(r.identity.foreign_reference_count,1);
  assert.equal(r.catalog.unknown_or_unvalidated_fk_count,1);assert.ok(r.catalog.foreign_keys.some(f=>f.source_table==='public.fixture_unknown_dependency'&&f.needs_review));
  assert.equal(bucket(r,'other','daily_logs').rows_sha256,bucket(baseline,'other','daily_logs').rows_sha256);
  assert.notEqual(bucket(r,'source','events').rows_sha256,bucket(baseline,'source','events').rows_sha256);
  assert.equal(await sql(preservedEvidenceSql),before);
  await sql("update public.akatsuki_links set b_addr="+json({id:ids.other})+" where id="+lit(ids.link));
  const changed=await review(input);assert.equal(changed.identity.exact_link_and_event,false);assert.equal(changed.identity.only_expected_target_link,false);
  assert.doesNotMatch(JSON.stringify(changed),/FOREIGN_FIXTURE_SECRET/);
  await sql("drop table public.akatsuki_task_events");
  await assert.rejects(()=>review(input),/relation .*akatsuki_task_events.* does not exist/);
  assert.equal(await sql("select count(*) from public.roadmap_tasks"),'5');
 });
}
