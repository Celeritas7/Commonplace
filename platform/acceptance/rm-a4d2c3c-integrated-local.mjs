// Final combined server rehearsal. Fresh disposable PostgreSQL 17 only.
// A passing rehearsal never authorizes production recovery or installation.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {rmA4d2c3b3Acceptance} from './rm-a4d2c3b3-closure-local.mjs';
import {c3cCatalogAcceptance} from './rm-a4d2c3c-catalog.mjs';
import {c3cConcurrencyAcceptance} from './rm-a4d2c3c-concurrency-local.mjs';
import {installC3cIdentity,assertC3cIdentity} from './rm-a4d2c3c-identity.mjs';
import {c3cIdentityAcceptance} from './rm-a4d2c3c-identity-local.mjs';
import {c3cIdentityConcurrencyAcceptance} from './rm-a4d2c3c-identity-concurrency-local.mjs';

const lit=value=>"'"+String(value).replaceAll("'","''")+"'";
const json=value=>lit(JSON.stringify(value))+'::jsonb';
const accessTables=['roadmap_mirror_access','roadmap_hub_access','roadmap_completion_access',
 'roadmap_shared_access','roadmap_publication_access','roadmap_consumer_access','roadmap_study_sources'];
const retainedTables=['rm_recovery_hold_decisions','rm_hold_c3b3_routine_evidence','roadmap_control',...accessTables];
const retainedSql="select jsonb_object_agg(name,value) from (values "+retainedTables.map(name=>
 '('+lit(name)+",(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]') from ga_private."+name+' r))'
).join(',')+') s(name,value);';

async function independentAdmission(context){
 const {actors:[a,b],sql,check,data,evidence,oldOrdinaryEdit,oldSourceTag,studyOrdinary,mirrorB}=context;
 const call=(actor,name,args={})=>actor.client.rpc(name,args);
 const rpc=async(actor,name,args={})=>data(await call(actor,name,args),name);
 // B3 deliberately ends with revoked capabilities. Retain every original row
 // and re-enable only these two disposable actors for independent gate proofs.
 const original=JSON.parse(await sql('select jsonb_build_object('+accessTables.map(name=>
  lit(name)+",(select coalesce(jsonb_agg(to_jsonb(r)),'[]') from ga_private."+name+' r where auth_user_id in ('+lit(a.id)+','+lit(b.id)+'))'
 ).join(',')+');'));
 const restore=async()=>{
  for(const [table,rows] of Object.entries(original))for(const row of rows){
   const keys=Object.keys(row).filter(key=>!['enabled','review_ref','key_mode','source'].includes(key));
   await sql('update ga_private.'+table+' set enabled='+(row.enabled?'true':'false')+' where '+
    keys.map(key=>key+' is not distinct from '+lit(row[key])).join(' and ')+';');
  }
 };
 const beforeSetup=await sql(retainedSql);
 try{
  for(const table of accessTables)await sql('update ga_private.'+table+' set enabled=true where auth_user_id in ('+lit(a.id)+','+lit(b.id)+');');
  const publication=JSON.parse(await sql("select jsonb_build_object('p_request_id',request_id,'p_expected_revision',expected_revision,'p_change',change) from ga_private.roadmap_publication_receipts where auth_user_id="+lit(b.id)+' order by created_at,request_id limit 1;'));
  const completion=JSON.parse(await sql("select jsonb_build_object('p_task_id',task_id,'p_request_id',request_id,'p_suggestion_id',suggestion_id) from ga_private.roadmap_done_requests where auth_user_id="+lit(b.id)+' and task_id='+lit(mirrorB.task_id)+' order by created_at,request_id limit 1;'));
  const probes={
   native:{actor:a,name:'ga_roadmap_edit_tasks',args:oldOrdinaryEdit},
   shared:{actor:a,name:'ga_roadmap_shared_write',args:oldSourceTag},
   mirror:{actor:b,name:'ga_roadmap_receive_task_event',args:{p_seq:630002}},
   hub:{actor:b,name:'ga_roadmap_ack_task_event',args:{p_seq:630002}},
   completion:{actor:b,name:'ga_roadmap_prepare_done',args:completion},
   publication:{actor:b,name:'ga_roadmap_publication_write',args:publication},
   study:{actor:a,name:'ga_roadmap_study_status',args:{p_seq:630011,p_expected:studyOrdinary}}
  };
  const expected={};
  await check('C3C independent admission starts with successful exact retained requests and all prerequisites enabled',async()=>{
   const before=await evidence();
   for(const [key,p] of Object.entries(probes))expected[key]=await rpc(p.actor,p.name,p.args);
   assert.equal(expected.native.replayed,true);assert.equal(expected.shared.replayed,true);
   assert.equal(expected.hub.replayed,true);assert.equal(expected.publication.replayed,true);
   assert.equal(expected.study.replayed,true);assert.equal(expected.completion.closed,true);
   assert.equal(await evidence(),before,'Positive retained controls changed data');
  });
  const gates=[
   {label:'global pause',disable:'update ga_private.roadmap_control set paused=true where id;',enable:'update ga_private.roadmap_control set paused=false where id;',keys:Object.keys(probes)},
   ...[
    ['mirror','roadmap_mirror_access',b,'',['mirror','completion']],
    ['source identity mirror','roadmap_mirror_access',a,'',['shared']],
    ['hub','roadmap_hub_access',b,'',['hub']],
    ['completion','roadmap_completion_access',b,'',['completion']],
    ['shared','roadmap_shared_access',a," and kind='document' and doc='task_tags' and path='rm'",['shared']],
    ['publication','roadmap_publication_access',b,'',['publication']],
    ['consumer','roadmap_consumer_access',a," and from_app='jlpt' and kind='session.completed'",['study']],
    ['study source','roadmap_study_sources',a," and from_app='jlpt'",['study']]
   ].map(([label,table,actor,extra,keys])=>({label,keys,
    disable:'update ga_private.'+table+' set enabled=false where auth_user_id='+lit(actor.id)+extra+';',
    enable:'update ga_private.'+table+' set enabled=true where auth_user_id='+lit(actor.id)+extra+';'}))
  ];
  for(const gate of gates)await check('C3C '+gate.label+' independently denies valid retained requests and restores exact results',async()=>{
   const enabled=await sql(retainedSql);
   await sql(gate.disable);
   try{
    const before={rows:await evidence(),retained:await sql(retainedSql)};
    for(const key of gate.keys){const p=probes[key],result=await call(p.actor,p.name,p.args);
     assert.equal(result.error?.code,'42501',gate.label+' '+p.name+' '+JSON.stringify(result.error));assert.equal(result.data,null);}
    assert.deepEqual({rows:await evidence(),retained:await sql(retainedSql)},before,gate.label+' denial changed evidence');
   }finally{await sql(gate.enable)}
   assert.equal(await sql(retainedSql),enabled,gate.label+' restore changed other permissions or history');
   const before=await evidence();
   for(const key of gate.keys){const p=probes[key];assert.deepEqual(await rpc(p.actor,p.name,p.args),expected[key]);}
   assert.equal(await evidence(),before,gate.label+' restored retry changed data');
  });
 }finally{await restore()}
 assert.equal(await sql(retainedSql),beforeSetup,'Independent admission did not restore exact original access rows');
}

async function ownerRevision(context){
 const {actors:[a,b],sql,check,client,data,evidence}=context;
 const id=randomUUID(),otherId=randomUUID(),parent=randomUUID(),decision=randomUUID(),release=randomUUID();
 const row=()=>sql('select to_jsonb(t) from public.roadmap_tasks t where id='+lit(id)+';');
 const project=async actor=>data(await actor.client.rpc('ga_roadmap_recovery_hold_projection'),'C3C owner projection');
 const state=projection=>projection.records.find(r=>r.task_id===id)?.state;
 const ledger=()=>sql('select coalesce(jsonb_agg(to_jsonb(h) order by decision_id),\'[]\') from ga_private.rm_recovery_hold_decisions h;');
 const snapshot=async()=>({rows:await evidence(),ledger:await ledger()});
 const keys=(value,expected)=>assert.deepEqual(Object.keys(value).sort(),expected.slice().sort());
 const verify=(p,owner)=>{
  keys(p,['owner_id','qualified','revision','records']);assert.equal(p.owner_id,owner);assert.equal(p.qualified,false);
  assert.match(p.revision,/^[0-9a-f]{64}$/);assert.ok(Array.isArray(p.records));
  for(const r of p.records){keys(r,['task_id','state','row_digest']);assert.match(r.row_digest,/^[0-9a-f]{64}$/);}
 };
 const claims=(anonymous=false)=>'set local request.jwt.claim.sub='+lit(a.id)+';set local request.jwt.claims='+
  lit(JSON.stringify({sub:a.id,role:'authenticated',is_anonymous:anonymous}))+';set local role authenticated;';
 let original,unresolved,foreign,hash;
 const preserve=(owner,reviewDigest,reviewDecision=decision)=>'select ga_private.rm_hold_preserve('+[owner,id,reviewDecision,reviewDigest,'C3C exact synthetic disposition'].map(lit).join(',')+');';
 const releaseSql=(releaseId=release)=>'select ga_private.rm_hold_release('+[a.id,id,decision,releaseId,hash,'C3C separate synthetic release'].map(lit).join(',')+');';
 await check('C3C owner projection is minimal, deterministic and separate from private review evidence',async()=>{
  await sql('insert into public.roadmap_tasks(id,user_id,title,kind,tags) values('+[lit(parent),lit(a.id),"'C3C synthetic ancestor'","'group'","'{}'"].join(',')+');'+
   'insert into public.roadmap_tasks(id,user_id,parent_id,title,tags) values('+[lit(id),lit(a.id),lit(parent),"'C3C unresolved'","array['wf']"].join(',')+');');
  original=await row();hash=await sql('select ga_private.rm_hold_digest(t) from public.roadmap_tasks t where id='+lit(id)+';');
  unresolved=await project(a);foreign=await project(b);verify(unresolved,a.id);verify(foreign,b.id);
  assert.equal(state(unresolved),'unresolved');assert.equal(state(foreign),undefined);
  const before=await snapshot();assert.deepEqual(await project(a),unresolved);assert.deepEqual(await project(b),foreign);
  const anonymous=await client().rpc('ga_roadmap_recovery_hold_projection');
  assert.equal(anonymous.error?.code,'42501');assert.equal(anonymous.data,null);
  assert.deepEqual(await snapshot(),before,'Projection read wrote evidence');
 });
 await check('C3C projection refuses unconfirmed, anonymous-record and anonymous-claim identities',async()=>{
  const before=await snapshot();
  const auth=()=>sql('select jsonb_build_object(\'id\',id,\'confirmed\',email_confirmed_at,\'anonymous\',is_anonymous) from auth.users where id='+lit(a.id)+';');
  const authBefore=await auth();
  for(const [mutation,anonymous] of [
   ['update auth.users set email_confirmed_at=null where id='+lit(a.id)+';',false],
   ['update auth.users set is_anonymous=true where id='+lit(a.id)+';',false],['',true]
  ])await sql('begin;'+mutation+claims(anonymous)+
   "do $projection_denied$ begin perform public.ga_roadmap_recovery_hold_projection();raise exception 'C3C invalid identity was accepted';"+
   "exception when insufficient_privilege then if sqlerrm<>'RM_HOLD_READ_DENIED' then raise;end if;end $projection_denied$;rollback;");
  assert.equal(await auth(),authBefore);assert.deepEqual(await snapshot(),before);assert.deepEqual(await project(a),unresolved);
 });
 await check('C3C stale owner/digest reviews refuse atomically; rollback never creates a hold or revision',async()=>{
  const before=await snapshot();
  await assert.rejects(()=>sql(preserve(b.id,hash)),/RM_HOLD_REVIEW_STALE_OR_CONFLICT/);
  await assert.rejects(()=>sql(preserve(a.id,'0'.repeat(64))),/RM_HOLD_REVIEW_STALE_OR_CONFLICT/);
  await sql('begin;'+preserve(a.id,hash)+'rollback;');
  assert.deepEqual(await snapshot(),before);assert.deepEqual(await project(a),unresolved);assert.deepEqual(await project(b),foreign);
 });
 await check('C3C committed hold updates the owner revision and rejects stale writes and ancestor cascades',async()=>{
  await sql(preserve(a.id,hash));
  const held=await project(a);verify(held,a.id);assert.equal(state(held),'held');assert.notEqual(held.revision,unresolved.revision);
  assert.deepEqual(await project(b),foreign);assert.equal(await row(),original);
  const before=await snapshot(),stamp=JSON.parse(original).updated_at;
  const denied=await a.client.rpc('ga_roadmap_edit_tasks',{p_tasks:[{id,expected_updated_at:stamp,patch:{title:'Stale client edit'}}],p_request_id:randomUUID()});
  assert.equal(denied.error?.code,'42501');assert.equal(denied.data,null);
  await assert.rejects(()=>sql('delete from public.roadmap_tasks where id='+lit(parent)+';'),/RM_HOLD_TARGET_PROTECTED/);
  await assert.rejects(()=>sql('update public.roadmap_tasks set user_id='+lit(b.id)+' where id='+lit(id)+';'),/RM_HOLD_TARGET_PROTECTED|RM_HOLD_IDENTITY_CHANGE_DENIED/);
  assert.deepEqual(await snapshot(),before);assert.deepEqual(await project(a),held);
  await sql('begin;'+releaseSql()+'rollback;');
  assert.deepEqual(await snapshot(),before);assert.deepEqual(await project(a),held,'Rolled back release changed projection');
 });
 await check('C3C conflicting hold evidence is visibly unqualified and transactional corruption leaves no change',async()=>{
  const before=await snapshot(),held=await project(a),marker='C3C_PROJECTION:';
  for(const change of ["row_digest='"+'0'.repeat(64)+"'",'owner_id='+lit(b.id)]){
   const output=await sql('begin;update ga_private.rm_recovery_hold_decisions set '+change+' where decision_id='+lit(decision)+';'+
    claims()+"select '"+marker+"'||public.ga_roadmap_recovery_hold_projection()::text;rollback;");
   const lines=output.split('\n').filter(line=>line.startsWith(marker));assert.equal(lines.length,1);
   const conflict=JSON.parse(lines[0].slice(marker.length));verify(conflict,a.id);assert.equal(state(conflict),'conflict');
   assert.notEqual(conflict.revision,held.revision);
   assert.deepEqual(await snapshot(),before);assert.deepEqual(await project(a),held);assert.deepEqual(await project(b),foreign);
  }
 });
 await check('C3C separately reviewed release preserves audit and task bytes and returns the record to unresolved',async()=>{
  await sql(releaseSql());
  assert.equal(await row(),original);assert.deepEqual(await project(a),unresolved);
  assert.deepEqual(await project(b),foreign);
  const audit=JSON.parse(await sql('select to_jsonb(h) from ga_private.rm_recovery_hold_decisions h where decision_id='+lit(decision)+';'));
  assert.equal(audit.owner_id,a.id);assert.equal(audit.task_id,id);assert.equal(audit.release_id,release);
  assert.equal(audit.row_digest,hash);assert.deepEqual(audit.before_image,JSON.parse(original));assert.ok(audit.held_at&&audit.released_at);
  const before=await snapshot();await assert.rejects(()=>sql(releaseSql(randomUUID())),/RM_HOLD_RELEASE_STALE/);
  const denied=await a.client.rpc('ga_roadmap_edit_tasks',{p_tasks:[{id,expected_updated_at:JSON.parse(original).updated_at,patch:{expanded:false}}],p_request_id:randomUUID()});
  assert.equal(denied.error?.code,'42501');assert.equal(denied.data,null);assert.deepEqual(await snapshot(),before);
  // A revision describes the visible state, not a monotonically increasing
  // audit number or permission to edit. Returning to that state may reuse it.
  assert.equal((await project(a)).revision,unresolved.revision);
  await sql('insert into public.roadmap_tasks(id,user_id,title,tags) values('+[lit(otherId),lit(b.id),"'C3C other owner unresolved'","array['wf']"].join(',')+');');
  assert.deepEqual(await project(a),unresolved);assert.notEqual((await project(b)).revision,foreign.revision);
 });
}

async function unaffectedRoutes(context){
 const {actors:[a],sql,check,audioEvidence,foundation,folderEvidence,folderBefore}=context;
 await check('C3C complete graph preserves the four original folders and actual R019 audio enqueue',async()=>{
  assert.equal(await folderEvidence(),folderBefore);assert.equal(await audioEvidence(),foundation.audioEvidence);
  const seq=Number(await sql("select greatest((select last_value from public.akatsuki_seq),coalesce((select max(seq) from public.akatsuki_requests),0),coalesce((select max(reply_seq) from public.akatsuki_requests),0))+1;"));
  assert.ok(Number.isSafeInteger(seq)&&seq>0);
  const key='c3c-audio-'+randomUUID();
  await sql('insert into public.akatsuki_requests(seq,user_id,from_app,to_app,kind,src_addr,payload,idempotency_key) values('+
   [seq,lit(a.id),"'scriptura'","'tts'","'audio.wanted'",json({id:key}),json({lang:'burmese',pack:'c3c-synthetic',rev:'1',items:[{key,text:'Synthetic integrated clip',kind:'word'}]}),lit(key)].join(',')+');');
  assert.equal(await sql('select status from public.akatsuki_requests where seq='+seq+';'),'delivered');
  assert.equal(await sql('select status from public.akatsuki_audio where user_id='+lit(a.id)+' and key='+lit(key)+';'),'wanted');
  assert.equal(await audioEvidence(),foundation.audioEvidence);assert.equal(await folderEvidence(),folderBefore);
 });
}

export async function rmA4d2c3cAcceptance(options){
 const {mode='signed-local',check}=options;
 assert.ok(['signed-local','sql-only'].includes(mode),'Explicit disposable evidence mode required');
 let catalog,concurrency=null,identity,identityChecks,identityConcurrency=null,completed=false;
 await rmA4d2c3b3Acceptance({...options,afterClosure:async context=>{
  const baseEvidence=context.evidence;
  // Extend every C3C rollback/denial proof to the hold ledger and access rows.
  const evidence=async()=>JSON.stringify({base:await baseEvidence(),retained:await context.sql(retainedSql)});
  const integrated={...context,evidence,applicationEvidence:baseEvidence,revocationActor:options.revocationActor};
  await check('C3C exact identity correction preserves existing routine metadata and all installed replay gates',async()=>{
   identity=await installC3cIdentity({sql:context.sql});
  });
  identityChecks=await c3cIdentityAcceptance(integrated);
  await independentAdmission(integrated);
  const {assertCurrent,...catalogSummary}=await c3cCatalogAcceptance(integrated);
  catalog=catalogSummary;
  if(mode==='signed-local'){
   concurrency=await c3cConcurrencyAcceptance(integrated);
   identityConcurrency=await c3cIdentityConcurrencyAcceptance(integrated);
  }
  await ownerRevision(integrated);
  await unaffectedRoutes(integrated);
  await check('C3C completion after prior deletion remains explicitly denied and retains the open request',async()=>{
   const open=JSON.parse(await context.sql("select jsonb_agg(jsonb_build_object('request_id',d.request_id,'task_id',d.task_id)) from ga_private.roadmap_done_requests d where not d.closed and not exists(select from public.roadmap_tasks t where t.id=d.task_id) and not exists(select from ga_private.roadmap_done_receipts r where r.auth_user_id=d.auth_user_id and r.request_id=d.request_id);"));
   assert.ok(Array.isArray(open)&&open.length>0,'B3 conservative recovery boundary was lost');
   // B3 proved the exact 42501 reason and unchanged history with capabilities
   // enabled. No later phase may turn that retained open request into a pass.
  });
  // A later disposable client rehearsal may exercise this complete installed
  // graph. The final exact catalog/identity checks still run after its actions.
  if(options.afterIntegrated)await options.afterIntegrated(integrated);
  await check('C3C final complete catalog remains exact after concurrency, owner review and unaffected routes',async()=>{
   const result=await assertCurrent();assert.equal(result.disposableCatalogReady,true);assert.equal(result.productionQualified,false);
   await assertC3cIdentity({sql:context.sql,baseline:identity});
   if(mode==='signed-local'){
    assert.equal(concurrency?.mode,'independent-postgresql-connections');
    assert.equal(identityConcurrency?.mode,'independent-postgresql-connections');
    assert.equal(identityConcurrency?.status,'passed');
   }
  });
  completed=true;
 }});
 assert.equal(completed,true);
 const {catalog:identityCatalog,...identityEvidence}=identity;
 return {phase:'RM-A4D2C3C',scope:'disposable',mode,
  disposableAccepted:mode==='signed-local',productionQualified:false,projectionQualified:false,
  concurrency:mode==='signed-local'?concurrency:'not-run: SQL-only supplemental checks',catalog,
  identity:identityEvidence,identityChecks,identityConcurrency:mode==='signed-local'?identityConcurrency:'not-run: SQL-only supplemental checks',
  recoveryBoundary:'first completion reconciliation after prior task deletion remains denied; no receipt or resurrection',
  nextPhase:'RM-A4D2D staging UI; separate production authorization remains required'};
}
