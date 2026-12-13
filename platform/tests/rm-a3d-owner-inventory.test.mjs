import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {createAcceptanceDatabase,users} from './acceptance-fixture.mjs';
import {legacyFixture} from './shared-access-fixture.mjs';
import {reminderFixture,preservedEvidenceSql} from './rm-a3c-pair-fixture.mjs';
import {inventoryFixture,candidate} from './rm-a3d-inventory-fixture.mjs';
import {inventoryQuery,renderOwnerInventory,validateInventoryInput,parseOwnerInventoryOutput} from '../acceptance/render-rm-a3d-owner-inventory.mjs';

async function fixture(hardened=false){
 const db=await createAcceptanceDatabase();
 try{
  await db.exec(legacyFixture);
  for(const f of ['roadmap-session-fixture.sql','roadmap-records-fixture.sql','roadmap-hub-fixture.sql','roadmap-hub-protocol-fixture.sql','rm-a3b-audio-fixture.sql'])await db.exec(await readFile(new URL('./'+f,import.meta.url),'utf8'));
  await db.exec(reminderFixture);
  if(hardened)for(const f of ['01_access_foundation.sql','03_roadmap_session_owner.sql','09_roadmap_record_ownership.sql'])await db.exec(await readFile(new URL('../operations/general-apps/'+f,import.meta.url),'utf8'));
  const seed=inventoryFixture(users.a,users.b);await db.exec(seed.sql);return {db,...seed};
 }catch(e){await db.close();throw e}
}
async function review(db,input){
 await db.exec("begin isolation level repeatable read read only;set local search_path=pg_catalog,public;set local timezone='UTC';set local datestyle='ISO,YMD';");
 try{return parseOwnerInventoryOutput(JSON.stringify((await db.query(inventoryQuery,[input])).rows[0].report))}
 finally{await db.exec('rollback')}
}
const snapshot=async db=>(await db.query(preservedEvidenceSql)).rows[0].jsonb_build_object;
const expected={
 duplicate:'POSSIBLE_DUPLICATE_EXACT_HISTORY_REVIEW',missingLink:'SOURCE_HISTORY_WITHOUT_LINK_REVIEW',
 orphan:'HISTORICAL_OR_ORPHAN_MARKER_REVIEW',ambiguous:'AMBIGUOUS_REVIEW',
 sameTitle:'UNRESOLVED_NO_EXACT_SOURCE',missingTarget:'MISSING_OR_INVALID_LINK_TARGET_REVIEW',
 malformedTarget:'AMBIGUOUS_REVIEW'
};
export function assertInventory(report,seed){
 assert.equal(report.status,'HOLD_REVIEW_ONLY');
 assert.equal(report.candidate_count,seed.input.expected_count);
 assert.equal(report.original_anchor.verified,true);
 assert.equal(report.catalog.unknown_or_unvalidated_fk_count,0);
 assert.equal(report.catalog.audio_enqueue.length,1);
 assert.deepEqual(report.catalog.private_checked_objects_present,[]);
 assert.equal(report.owner_route.missing_or_invalid_targets,2);
 for(const [k,label] of Object.entries(expected))assert.equal(candidate(report,seed.extra[k]).classification,label,k);
 const old=candidate(report,seed.ids.other),dup=candidate(report,seed.extra.duplicate);
 assert.equal(old.classification,'ORIGINAL_REVIEW_CANDIDATE_UNPROVEN');
 assert.equal(old.original_review_candidate,true);
 assert.equal(old.sources.length,0);
 assert.equal(old.dependencies.direct_children.count,1);
 assert.equal(old.dependencies.daily_logs.count,1);
 assert.equal(old.dependencies.study_sessions.count,1);
 assert.equal(old.dependencies.comparison_items.count,1);
 assert.equal(old.dependencies.reminder_history.count,1);
 assert.ok(old.dependent_history_count>0);
 assert.equal(dup.sources[0].coherent_peer_links,1);
 assert.deepEqual(dup.sources[0].address,seed.address);
 assert.equal(dup.sources[0].link_evidence[0].owned_target_id,seed.ids.linked);
 assert.equal(dup.sources[0].link_evidence[0].link_id,seed.ids.link);
 assert.equal(dup.sources[0].link_evidence[0].sequence,seed.input.source_seq);
 assert.equal(dup.sources[0].shared_tag_lookup_count,1);
 assert.equal(dup.sources[0].shared_reminder_count,1);
 assert.equal(dup.dependencies.reminder_tasks.count,0);
 assert.equal(candidate(report,seed.extra.missingTarget).sources[0].link_evidence[0].owned_target_id,null);
 assert.equal(candidate(report,seed.extra.sameTitle).sources.length,0);
 assert.ok(report.candidates.every(t=>Object.values(t.dependencies).every(d=>/^[0-9a-f]{64}$/.test(d.sha256))));
 assert.doesNotMatch(JSON.stringify(report),/PRIVATE_FIXTURE_TITLE|PRIVATE_FIXTURE_NOTES|FOREIGN_FIXTURE_SECRET|example.invalid\/private/);
 assert.ok(!report.candidates.some(t=>t.id===seed.ids.unrelated||t.id===seed.ids.linked));
}
test('RM-A3D renderer requires original exact pair and bounded expected count; no DB path',()=>{
 const {input}=inventoryFixture(users.a,users.b);
 assert.deepEqual(validateInventoryInput(input),input);
 const rendered=renderOwnerInventory(input);
 assert.match(rendered,/^begin isolation level repeatable read read only;/);
 assert.match(rendered,/board''quoted/);
 assert.match(rendered,/set local standard_conforming_strings=on;/);
 assert.match(rendered,/\nrollback;\n$/);
 assert.doesNotMatch(rendered,/\$1::jsonb/);
 for(const value of [0,201,1.5,'8',undefined])assert.throws(()=>renderOwnerInventory({...input,expected_count:value}));
 assert.throws(()=>renderOwnerInventory({...input,extra:true}));
 const hold={protocol:'rm.a3d.owner.inventory.v1',status:'HOLD_ORIGINAL_ANCHOR_DRIFT'};
 assert.deepEqual(parseOwnerInventoryOutput('BEGIN\nSET\n'+JSON.stringify(hold)+'\nROLLBACK'),hold);
 for(const bad of [JSON.stringify({...hold,status:'GO'}),JSON.stringify({...hold,candidates:[]}),JSON.stringify({...hold,status:'HOLD_REVIEW_ONLY'}),JSON.stringify(hold)+'\n'+JSON.stringify(hold)])assert.throws(()=>parseOwnerInventoryOutput(bad));
});
test('RM-A3D classifies exact historical associations without matching titles, retains all history and snapshot',async()=>{
 const seed=await fixture(),{db,input}=seed;
 try{
  const before=await snapshot(db),report=await review(db,input);assertInventory(report,seed);
  assert.deepEqual(await review(db,input),report);
  assert.deepEqual(await snapshot(db),before);
  assert.equal((await db.query(inventoryQuery,[input])).rows[0].report.status,'HOLD_INVALID_INPUT_OWNER_OR_CONTEXT');
  assert.equal((await review(db,{...input,owner_id:users.b})).status,'HOLD_ORIGINAL_ANCHOR_DRIFT');
  assert.equal((await review(db,{...input,owner_id:randomUUID()})).status,'HOLD_INVALID_INPUT_OWNER_OR_CONTEXT');
  assert.equal((await review(db,{...input,link_id:randomUUID()})).status,'HOLD_ORIGINAL_ANCHOR_DRIFT');
  const drift=await review(db,{...input,expected_count:input.expected_count-1});
  assert.equal(drift.status,'HOLD_INVENTORY_DRIFT_OR_LIMIT');assert.equal(drift.observed_candidates_at_most_201,input.expected_count);
  assert.ok(!Object.hasOwn(drift,'candidates'));
  await db.exec('begin isolation level repeatable read read only');
  try{await assert.rejects(()=>db.exec("update public.roadmap_tasks set title='must not save'"),e=>e.code==='25006')}
  finally{await db.exec('rollback')}
  assert.deepEqual(await snapshot(db),before);
 }finally{await db.close()}
});
test('RM-A3D holds on exact source variants, owner mismatch, unknown FK and missing dependency',async()=>{
 const seed=await fixture(),{db,input,extra,address,ids}=seed;
 try{
  await db.query("insert into public.akatsuki_requests(seq,user_id,from_app,to_app,kind,src_addr,payload,idempotency_key) values(451010,$1,'wf','rm','task.upsert',$2,'{}','rm-a3d-variant')",[users.a,{...address,opaque:{changed:true}}]);
  await db.query("insert into public.roadmap_daily_logs(user_id,task_id,notes) values($1,$2,'FOREIGN_FIXTURE_SECRET')",[users.b,extra.sameTitle]);
  await db.exec("create table public.fixture_a3d_unknown(id uuid primary key,task_id uuid references public.roadmap_tasks(id))");
  await db.query("insert into public.fixture_a3d_unknown values($1,$2)",[randomUUID(),ids.other]);
  const before=await snapshot(db),r=await review(db,input);
  assert.equal(r.original_anchor.tuple_variants,1);
  assert.equal(candidate(r,extra.duplicate).classification,'AMBIGUOUS_REVIEW');
  assert.equal(candidate(r,extra.sameTitle).foreign_dependency_count,1);
  assert.equal(candidate(r,extra.sameTitle).classification,'AMBIGUOUS_REVIEW');
  assert.equal(r.foreign_reference_count,1);
  assert.equal(r.catalog.unknown_or_unvalidated_fk_count,1);
  assert.doesNotMatch(JSON.stringify(r),/FOREIGN_FIXTURE_SECRET/);
  assert.deepEqual(await snapshot(db),before);
  await db.exec("drop table public.akatsuki_task_events");
  await assert.rejects(()=>review(db,input),e=>e.code==='42P01');
 }finally{await db.close()}
});
test('RM-A3D preserves owner-hardened shape; 69 candidates complete, sentinel overflow refuses partial inventory',async()=>{
 const seed=await fixture(true),{db,input}=seed;
 try{
  assertInventory(await review(db,input),seed);
  await db.query("insert into public.roadmap_tasks(user_id,title,kind,tags) select $1,'PRIVATE_FIXTURE_TITLE','task',array['wf'] from generate_series(1,$2::int)",[users.a,69-input.expected_count]);
  const complete=await review(db,{...input,expected_count:69});
  assert.equal(complete.status,'HOLD_REVIEW_ONLY');assert.equal(complete.candidates.length,69);
  assert.equal(complete.classifications.UNRESOLVED_NO_EXACT_SOURCE,1+69-input.expected_count);
  await db.query("insert into public.roadmap_tasks(user_id,title,kind,tags) select $1,'PRIVATE_FIXTURE_TITLE','task',array['wf'] from generate_series(1,132)",[users.a]);
  const overflow=await review(db,{...input,expected_count:200});
  assert.equal(overflow.status,'HOLD_INVENTORY_DRIFT_OR_LIMIT');assert.equal(overflow.observed_candidates_at_most_201,201);
  assert.ok(!Object.hasOwn(overflow,'candidates'));
 }finally{await db.close()}
});
