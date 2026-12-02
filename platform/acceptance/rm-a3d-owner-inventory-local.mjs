// Fresh guarded runner-local Supabase only. Never a hosted connection.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {legacyFixture} from '../tests/shared-access-fixture.mjs';
import {reminderFixture,preservedEvidenceSql} from '../tests/rm-a3c-pair-fixture.mjs';
import {inventoryFixture,candidate} from '../tests/rm-a3d-inventory-fixture.mjs';
import {renderOwnerInventory,parseOwnerInventoryOutput} from './render-rm-a3d-owner-inventory.mjs';
const lit=x=>"'"+String(x).replaceAll("'","''")+"'";
const json=x=>lit(JSON.stringify(x))+'::jsonb';
export async function rmA3dOwnerInventoryAcceptance({actors,sql,check}){
 const [a,b]=actors,seed=inventoryFixture(a.id,b.id),{input,extra,ids,address}=seed;
 const review=async value=>parseOwnerInventoryOutput(await sql(renderOwnerInventory(value)));
 await check('RM-A3D real legacy bounded exact-history inventory retains all task records and shared origins',async()=>{
  await sql(legacyFixture);
  for(const f of ['roadmap-session-fixture.sql','roadmap-records-fixture.sql','roadmap-hub-fixture.sql','roadmap-hub-protocol-fixture.sql','rm-a3b-audio-fixture.sql'])await sql(await readFile(new URL('../tests/'+f,import.meta.url),'utf8'));
  await sql(reminderFixture);await sql(seed.sql);
  const before=await sql(preservedEvidenceSql),r=await review(input);
  assert.equal(r.status,'HOLD_REVIEW_ONLY');assert.equal(r.candidate_count,8);
  assert.equal(r.catalog.unknown_or_unvalidated_fk_count,0);
  assert.deepEqual(r.catalog.private_checked_objects_present,[]);
  assert.equal(r.catalog.audio_enqueue.length,1);
  const expect={duplicate:'POSSIBLE_DUPLICATE_EXACT_HISTORY_REVIEW',missingLink:'SOURCE_HISTORY_WITHOUT_LINK_REVIEW',
   orphan:'HISTORICAL_OR_ORPHAN_MARKER_REVIEW',ambiguous:'AMBIGUOUS_REVIEW',sameTitle:'UNRESOLVED_NO_EXACT_SOURCE',
   missingTarget:'MISSING_OR_INVALID_LINK_TARGET_REVIEW',malformedTarget:'AMBIGUOUS_REVIEW'};
  for(const [k,label] of Object.entries(expect))assert.equal(candidate(r,extra[k]).classification,label,k);
  const old=candidate(r,ids.other),dup=candidate(r,extra.duplicate);
  assert.equal(old.classification,'ORIGINAL_REVIEW_CANDIDATE_UNPROVEN');assert.equal(old.sources.length,0);
  assert.equal(old.dependencies.direct_children.count,1);assert.equal(old.dependencies.reminder_history.count,1);
  assert.equal(dup.sources[0].link_evidence[0].link_id,ids.link);
  assert.equal(dup.sources[0].link_evidence[0].owned_target_id,ids.linked);
  assert.deepEqual(dup.sources[0].address,address);
  assert.equal(dup.sources[0].shared_tag_lookup_count,1);assert.equal(dup.sources[0].shared_reminder_count,1);
  assert.equal(dup.dependencies.reminder_tasks.count,0);
  assert.doesNotMatch(JSON.stringify(r),/PRIVATE_FIXTURE_TITLE|PRIVATE_FIXTURE_NOTES|FOREIGN_FIXTURE_SECRET|example.invalid\/private/);
  assert.ok(!r.candidates.some(t=>t.id===ids.unrelated||t.id===ids.linked));
  assert.deepEqual(await review(input),r);
  assert.equal((await review({...input,owner_id:b.id})).status,'HOLD_ORIGINAL_ANCHOR_DRIFT');
  assert.equal((await review({...input,link_id:randomUUID()})).status,'HOLD_ORIGINAL_ANCHOR_DRIFT');
  assert.equal((await review({...input,expected_count:7})).status,'HOLD_INVENTORY_DRIFT_OR_LIMIT');
  await assert.rejects(()=>sql("begin isolation level repeatable read read only;update public.roadmap_tasks set title='must not save';rollback;"),/read-only transaction/);
  assert.equal(await sql(preservedEvidenceSql),before);
 });
 await check('RM-A3D real 69-row inventory, variant and cross-owner dependency review; no automatic adoption',async()=>{
  await sql("insert into public.roadmap_tasks(user_id,title,kind,tags) select "+lit(a.id)+",'PRIVATE_FIXTURE_TITLE','task',array['wf'] from generate_series(1,61);");
  await sql("insert into public.akatsuki_requests(seq,user_id,from_app,to_app,kind,src_addr,payload,idempotency_key) values(451010,"+lit(a.id)+",'wf','rm','task.upsert',"+json({...address,opaque:{changed:true}})+",'{}','rm-a3d-variant');");
  await sql("insert into public.roadmap_daily_logs(user_id,task_id,notes) values("+lit(b.id)+","+lit(extra.sameTitle)+",'FOREIGN_FIXTURE_SECRET');");
  await sql("create table public.fixture_a3d_unknown(id uuid primary key,task_id uuid references public.roadmap_tasks(id));insert into public.fixture_a3d_unknown values("+lit(randomUUID())+","+lit(ids.other)+");");
  const before=await sql(preservedEvidenceSql),r=await review({...input,expected_count:69});
  assert.equal(r.candidate_count,69);assert.equal(r.original_anchor.tuple_variants,1);
  assert.equal(candidate(r,extra.duplicate).classification,'AMBIGUOUS_REVIEW');
  assert.equal(candidate(r,extra.sameTitle).foreign_dependency_count,1);
  assert.equal(r.foreign_reference_count,1);assert.equal(r.catalog.unknown_or_unvalidated_fk_count,1);
  assert.doesNotMatch(JSON.stringify(r),/FOREIGN_FIXTURE_SECRET/);
  assert.equal(await sql(preservedEvidenceSql),before);
  await sql("insert into public.roadmap_tasks(user_id,title,kind,tags) select "+lit(a.id)+",'Synthetic overflow','task',array['wf'] from generate_series(1,132);");
  const overflow=await review({...input,expected_count:200});
  assert.equal(overflow.status,'HOLD_INVENTORY_DRIFT_OR_LIMIT');assert.equal(overflow.observed_candidates_at_most_201,201);
  assert.ok(!Object.hasOwn(overflow,'candidates'));
  await sql('drop table public.akatsuki_task_events');
  await assert.rejects(()=>review({...input,expected_count:69}),/relation .*akatsuki_task_events.* does not exist/);
 });
}
