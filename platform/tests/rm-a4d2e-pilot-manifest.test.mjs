import test from 'node:test';
import assert from 'node:assert/strict';
import {createPilotManifest,validatePilotManifest,validatePilotSelection,pilotTemplate,summarizePilotManifest,parsePilotJson,PILOT_BASELINE}
  from '../acceptance/rm-a4d2e-pilot-manifest.mjs';
import {pilotUnitFixture,fixtureId,fixtureHash} from './rm-a4d2e-manifest-fixture.mjs';

const refuses=(fn,code)=>assert.throws(fn,error=>error.code===code&&error.message===code);
function changed(change,{action='preserve'}={}){
  const {input,snapshot}=pilotUnitFixture({action});change(snapshot,input);
  input.evidence.canonicalText=JSON.stringify(snapshot,null,2);input.evidence.sha256=fixtureHash(input.evidence.canonicalText);
  return ()=>createPilotManifest(input);
}

test('E template contains no identities, receipts, approval or executable operation',()=>{
  const template=pilotTemplate();assert.equal(template.scope,'private-review');
  assert.ok(Object.values(template.selection).every(value=>value===null));
  const summary=summarizePilotManifest(template);assert.equal(summary.manifestConsistent,false);
  for(const flag of ['productionQualified','projectionQualified','executionAuthorized','pilotReady'])assert.equal(summary[flag],false);
  assert.ok(summary.blockers.includes('DEVICE_PENDING_REJECTED_OFFLINE_WORK_NOT_CAPTURED'));
  assert.equal(template.provenance.candidateSourceIdentity,'unresolved');
  assert.equal(template.provenance.creationReceipt,'unavailable');
});

test('E exact private and disposable manifests remain read-only planning with full opaque source and before-images',()=>{
  for(const scope of ['private-review','disposable']){
    const {manifest,snapshot,input}=pilotUnitFixture({scope});
    const result=validatePilotManifest(manifest,{scope});
    assert.deepEqual(result.snapshot,snapshot);assert.equal(result.manifest.evidence.canonicalText,input.evidence.canonicalText);
    assert.deepEqual(result.manifest.baseline,PILOT_BASELINE);
    assert.deepEqual(result.manifest.selection.sourceAddress.opaque,{retain:['x/y',false,null]});
    assert.ok(Object.isFrozen(result.manifest)&&Object.isFrozen(result.snapshot.candidate.row));
    const summary=summarizePilotManifest(manifest);assert.equal(summary.manifestConsistent,true);assert.equal(summary.evidenceStatus,'internally-consistent-unverified');
    for(const flag of ['executionAuthorized','pilotReady','productionQualified','projectionQualified'])assert.equal(summary[flag],false);
    const redacted=JSON.stringify(summary);
    for(const secret of [manifest.selection.ownerId,manifest.selection.candidateId,snapshot.candidate.row.title,'task:日本語/α',manifest.evidence.sha256,manifest.seal,'synthetic-private-key'])
      assert.ok(!redacted.includes(secret),'redacted summary must contain no selected private identity/value');
  }
});

test('E manifest and row checksums bind exact supplied bytes rather than normalized JavaScript rows',()=>{
  const {manifest,input}=pilotUnitFixture();
  const changedWhitespace=structuredClone(manifest);changedWhitespace.evidence.canonicalText+='\n';
  refuses(()=>validatePilotManifest(changedWhitespace),'RM_PILOT_EVIDENCE_HASH');
  const tampered=structuredClone(manifest);tampered.action.reviewRef='different private review';
  refuses(()=>validatePilotManifest(tampered),'RM_PILOT_MANIFEST_SEAL');
  const badTime=structuredClone(input);badTime.capturedAt='not a timestamp';refuses(()=>createPilotManifest(badTime),'RM_PILOT_CAPTURE_TIME');
  badTime.capturedAt='2026-02-30T12:00:00Z';refuses(()=>createPilotManifest(badTime),'RM_PILOT_CAPTURE_TIME');
  assert.equal(manifest.evidence.sha256,fixtureHash(input.evidence.canonicalText));
  assert.equal(manifest.evidence.coverage,'complete-disposable-reviewed-schemas');
  const overclaimed=structuredClone(input);overclaimed.evidence.coverage='complete-disposable-database';
  refuses(()=>createPilotManifest(overclaimed),'RM_PILOT_EVIDENCE_COVERAGE');
  // Reformatting does not recover the original PostgreSQL serialization.
  assert.notEqual(fixtureHash(JSON.stringify(JSON.parse(input.evidence.canonicalText))),manifest.evidence.sha256);
});

test('E selection rejects guessed, ambiguous, malformed and unsafe sequence identities',()=>{
  const {input}=pilotUnitFixture();
  for(const patch of [{candidateId:input.selection.anchorTaskId},{ownerId:'name@example.invalid'},{eventSequence:4321},{eventSequence:'04321'},
    {eventSequence:'9007199254740992'},{sourceAddress:{board_id:'board',item_key:'title guess',sub_id:''}}])
    assert.throws(()=>validatePilotSelection({...input.selection,...patch}),error=>/^RM_PILOT_/.test(error.code));
  refuses(()=>validatePilotSelection({...input.selection,title:'no title-based selection'}),'RM_PILOT_SELECTION_SHAPE');
  const safe=validatePilotSelection({...input.selection,eventSequence:'9007199254740991'});assert.equal(safe.eventSequence,'9007199254740991');
});

test('E exact owner, candidate, source link/event and independent before-images must agree',()=>{
  const cases=[
    ['RM_PILOT_OWNER_EVIDENCE',s=>{s.identity.anonymous=true;}],
    ['RM_PILOT_OWNER_EVIDENCE',s=>{s.identity.id=fixtureId(99);}],
    ['RM_PILOT_CANDIDATE_EVIDENCE',s=>{s.candidate.row.user_id=fixtureId(99);}],
    ['RM_PILOT_CANDIDATE_EVIDENCE',s=>{s.candidate.row.tags=[];}],
    ['RM_PILOT_CANDIDATE_EVIDENCE',s=>{s.candidate.row.done=true;}],
    ['RM_PILOT_CANDIDATE_EVIDENCE',s=>{delete s.candidate.row.title;}],
    ['RM_PILOT_ANCHOR_EVIDENCE',s=>{delete s.anchor.task.updated_at;}],
    ['RM_PILOT_DEPENDENCY_CONFLICT',s=>{s.dependenciesClear=false;}],
    ['RM_PILOT_ANCHOR_EVIDENCE',s=>{s.anchor.verified=false;}],
    ['RM_PILOT_LINK_EVIDENCE',s=>{s.anchor.link.a_addr.opaque.retain[0]='different';}],
    ['RM_PILOT_LINK_EVIDENCE',s=>{s.anchor.link.b_addr.extra='opaque drift';}],
    ['RM_PILOT_LINK_EVIDENCE',s=>{s.anchor.link.source='rm';}],
    ['RM_PILOT_EVENT_EVIDENCE',s=>{s.anchor.event.reply={status:'applied'};}],
    ['RM_PILOT_EVENT_EVIDENCE',s=>{s.anchor.event.reply_seq=4322;}],
    ['RM_PILOT_EVENT_EVIDENCE',s=>{s.anchor.event.error='delivery failed';}],
    ['RM_PILOT_EVENT_EVIDENCE',s=>{s.anchor.event.payload.deleted=false;}],
    ['RM_PILOT_EVENT_EVIDENCE',s=>{s.anchor.event.delivered_at='2026-01-01T00:00:00Z';}],
    ['RM_PILOT_EVENT_EVIDENCE',s=>{s.anchor.event.src_clock=null;}],
    ['RM_PILOT_BEFORE_IMAGES_REQUIRED',s=>{delete s.rows['public.roadmap_tasks'];}],
    ['RM_PILOT_BEFORE_IMAGES_REQUIRED',s=>{delete s.rows['ga_private.roadmap_mirror_pairs'];}],
    ['RM_PILOT_PRESERVATION_EVIDENCE',s=>{s.rows['public.akatsuki_links'].push(null);}],
    ['RM_PILOT_CONTROL_EVIDENCE',s=>{s.rows['ga_private.roadmap_control']=[];}],
    ['RM_PILOT_CONTROL_EVIDENCE',s=>{s.rows['ga_private.roadmap_control'][0].paused=null;}],
    ['RM_PILOT_BEFORE_IMAGE_MISMATCH',s=>{s.rows['public.roadmap_tasks']=[{...s.candidate.row,title:'changed'},s.anchor.task];}],
    ['RM_PILOT_LINK_CONFLICT',s=>{s.rows['public.akatsuki_links'].push({...s.anchor.link,id:fixtureId(88)});}],
    ['RM_PILOT_LINK_CONFLICT',s=>{s.rows['public.akatsuki_links'].push({id:fixtureId(89),user_id:s.selection.ownerId,a_app:'rm',a_addr:{id:'{'+s.selection.candidateId.toUpperCase()+'}'},b_app:'wf',b_addr:{}});}],
    ['RM_PILOT_PAIR_CONFLICT',s=>{s.rows['ga_private.roadmap_mirror_pairs'].push({task_id:s.selection.candidateId});}],
  ];
  for(const [code,change] of cases)refuses(changed(change),code);
});

test('E separate release review preserves exact hold audit and cannot admit stale or reused decision IDs',()=>{
  const {manifest,snapshot}=pilotUnitFixture({action:'release'});
  assert.equal(validatePilotManifest(manifest).manifest.action.kind,'release');
  assert.equal(snapshot.rows['ga_private.rm_recovery_hold_decisions'][0].release_id,null);
  refuses(changed(s=>{s.rows['ga_private.rm_recovery_hold_decisions'][0].before_image.title='stale';},{action:'release'}),'RM_PILOT_LEDGER_CONFLICT');
  refuses(changed(s=>{s.rows['ga_private.rm_recovery_hold_decisions'][0].release_id=fixtureId(90);},{action:'release'}),'RM_PILOT_LEDGER_CONFLICT');
  refuses(changed(s=>{delete s.rows['ga_private.rm_recovery_hold_decisions'][0].held_at;},{action:'release'}),'RM_PILOT_LEDGER_CONFLICT');
  refuses(changed(s=>{s.rows['ga_private.rm_recovery_hold_decisions'][0].release_ref='stale release';},{action:'release'}),'RM_PILOT_LEDGER_CONFLICT');
  refuses(changed((_s,input)=>{input.action.releaseId=input.action.decisionId;},{action:'release'}),'RM_PILOT_ACTION_RELEASE');
  refuses(changed(s=>{s.projection.records[0].state='unresolved';},{action:'release'}),'RM_PILOT_TARGET_STATE');
  refuses(changed(s=>{s.rows['ga_private.rm_recovery_hold_decisions'].push({decision_id:fixtureId(6),task_id:fixtureId(90)});}),'RM_PILOT_LEDGER_CONFLICT');
});

test('E provenance, source pins, production boundaries and missing device evidence cannot be relabeled',()=>{
  const {manifest}=pilotUnitFixture();
  for(const field of ['executionAuthorized','productionQualified','projectionQualified']){
    const bad=structuredClone(manifest);bad[field]=true;refuses(()=>validatePilotManifest(bad),'RM_PILOT_NO_AUTHORITY');
  }
  for(const [change,code] of [
    [v=>{v.baseline.commonplaceCommit='0'.repeat(40);},'RM_PILOT_SOURCE_PIN'],
    [v=>{v.provenance.candidateSourceIdentity='confirmed';},'RM_PILOT_PRESERVATION_SCOPE'],
    [v=>{v.requirements.otherCandidatesUntouched=0;},'RM_PILOT_PRESERVATION_SCOPE'],
    [v=>{v.deviceEvidence.pendingQueues='empty';},'RM_PILOT_DEVICE_EVIDENCE'],
    [v=>{v.approved=true;},'RM_PILOT_MANIFEST_SHAPE'],
  ]){const bad=structuredClone(manifest);change(bad);refuses(()=>validatePilotManifest(bad),code);}
  refuses(()=>validatePilotManifest(manifest,{scope:'private-review'}),'RM_PILOT_SCOPE');
});

test('E JSON parser rejects duplicate or escaped keys, malformed tails, unsafe numbers, excessive nesting and malformed Unicode',()=>{
  for(const source of ['{"owner":1,"owner":2}','{"owner":1,"\\u006fwner":2}','{"x":{"a":1,"a":2}}'])
    refuses(()=>parsePilotJson(source),'RM_PILOT_JSON_DUPLICATE_KEY');
  for(const source of ['[1,]','{"a":1,}','true false','01','{"a" 1}','"unterminated','nulljunk'])
    refuses(()=>parsePilotJson(source),'RM_PILOT_JSON_SYNTAX');
  refuses(()=>parsePilotJson('9007199254740992'),'RM_PILOT_JSON_NUMBER');
  refuses(()=>parsePilotJson('1e999'),'RM_PILOT_JSON_NUMBER');
  refuses(()=>parsePilotJson('['.repeat(66)+'0'+']'.repeat(66)),'RM_PILOT_JSON_DEPTH');
  refuses(()=>parsePilotJson('"\\ud800"'),'RM_PILOT_JSON_UNICODE');
  refuses(()=>parsePilotJson('"\\u0000"'),'RM_PILOT_JSON_UNICODE');
  refuses(()=>parsePilotJson('"日本語"',{maxBytes:4}),'RM_PILOT_JSON_SIZE');
  const prototype=parsePilotJson('{"__proto__":{"polluted":true},"constructor":"opaque","x":[false,null,1.25,"日本語\\ntext"]}');
  assert.equal(Object.getPrototypeOf(prototype),Object.prototype);assert.equal({}.polluted,undefined);assert.equal(prototype.__proto__.polluted,true);
  assert.deepEqual(prototype.x,[false,null,1.25,'日本語\ntext']);
});

test('E canonical evidence rejects hidden duplicate keys even if a checksum is recomputed',()=>{
  const {manifest}=pilotUnitFixture(),bad=structuredClone(manifest);
  bad.evidence.canonicalText=bad.evidence.canonicalText.replace('"dependenciesClear": true','"dependenciesClear": false, "dependenciesClear": true');
  bad.evidence.sha256=fixtureHash(bad.evidence.canonicalText);
  refuses(()=>validatePilotManifest(bad),'RM_PILOT_JSON_DUPLICATE_KEY');
});
