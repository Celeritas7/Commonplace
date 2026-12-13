// Exact-ID preservation rehearsal on the entire D/C3C disposable installation.
// No real identities, hosted access, admission, activation or production writer.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {rmA4d2dAcceptance} from './rm-a4d2d-staging-ui-local.mjs';
import {createPilotManifest,validatePilotManifest} from './rm-a4d2e-pilot-manifest.mjs';
import {capturePilotEvidence,renderPilotTransaction,parsePilotTransactionResult} from './rm-a4d2e-pilot-transaction.mjs';

const lit=value=>"'"+String(value).replaceAll("'","''")+"'";
const ident=value=>'"'+String(value).replaceAll('"','""')+'"';
const json=value=>lit(JSON.stringify(value))+'::jsonb';
const ledger='ga_private.rm_recovery_hold_decisions';
const catalogSql=`select md5(jsonb_build_object(
 'functions',(select coalesce(jsonb_agg(to_jsonb(p) order by p.oid),'[]') from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','ga_private')),
 'triggers',(select coalesce(jsonb_agg(to_jsonb(t) order by t.oid),'[]') from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','ga_private')),
 'constraints',(select coalesce(jsonb_agg(to_jsonb(c) order by c.oid),'[]') from pg_constraint c join pg_namespace n on n.oid=c.connamespace where n.nspname in ('public','ga_private')),
 'relations',(select coalesce(jsonb_agg(jsonb_build_object('oid',c.oid,'name',c.relname,'kind',c.relkind,'owner',c.relowner,'acl',c.relacl,'rls',c.relrowsecurity,'force',c.relforcerowsecurity) order by c.oid),'[]') from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','ga_private')),
 'columns',(select coalesce(jsonb_agg(jsonb_build_object('relation',a.attrelid,'name',a.attname,'number',a.attnum,'type',a.atttypid,'notnull',a.attnotnull,'identity',a.attidentity,'generated',a.attgenerated) order by a.attrelid,a.attnum),'[]') from pg_attribute a join pg_class c on c.oid=a.attrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','ga_private') and a.attnum>0 and not a.attisdropped),
 'policies',(select coalesce(jsonb_agg(to_jsonb(p) order by p.oid),'[]') from pg_policy p join pg_class c on c.oid=p.polrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','ga_private'))
)::text);`;

async function pilot({actors:[actor,other],sql,check,data,folderEvidence,folderBefore,mode}){
 const guarded=query=>sql("set rm_a4d2c.fixture='synthetic-only';set timezone='UTC';\n"+query);
 const relationList=async kind=>JSON.parse(await sql("select coalesce(jsonb_agg(jsonb_build_object('schema',n.nspname,'name',c.relname) order by n.nspname,c.relname),'[]') from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','ga_private') and c.relkind in ("+kind.map(lit).join(',')+');'));
 async function rows(){
  const relations=await relationList(['r','p']);
  // Store each canonical PostgreSQL row as text. JSON numbers must never round
  // a retained bigint before an exact before/after comparison.
  return JSON.parse(await sql('select jsonb_object_agg(name,rows) from (values '+relations.map(r=>
   '('+lit(r.schema+'.'+r.name)+",(select coalesce(jsonb_agg(to_jsonb(t)::text order by to_jsonb(t)::text),'[]') from "+ident(r.schema)+'.'+ident(r.name)+' t))'
  ).join(',')+') s(name,rows);'));
 }
 async function state({includeLedger=true}={}){
  const values=await rows();if(!includeLedger)delete values[ledger];
  const sequences=await relationList(['S']);
  const clock=sequences.length?await sql('select jsonb_object_agg(name,value) from (values '+sequences.map(r=>
   '('+lit(r.schema+'.'+r.name)+",(select jsonb_build_object('last_value',last_value::text,'is_called',is_called) from "+ident(r.schema)+'.'+ident(r.name)+'))'
  ).join(',')+') s(name,value);'):'{}';
  return JSON.stringify({rows:values,clock,catalog:await sql(catalogSql),
   identities:await sql("select coalesce(jsonb_agg(jsonb_build_object('id',id,'confirmed',email_confirmed_at,'anonymous',is_anonymous) order by id),'[]') from auth.users;")});
 }
 const originalRows=await rows(),catalogBefore=await sql(catalogSql);
 const originalIdentity=await sql("select coalesce(jsonb_agg(jsonb_build_object('id',id,'confirmed',email_confirmed_at,'anonymous',is_anonymous) order by id),'[]') from auth.users;");
 const originalCounts=await counts();
 const ids=Object.fromEntries(['candidate','anchor','link','decision','release','request'].map(name=>[name,randomUUID()]));
 const sourceAddress={board_id:'e-disposable-'+randomUUID(),item_key:'pilot:exact/日本語',sub_id:'synthetic-original',opaque:{version:1,retained:['exact',false,null]}};
 const sourceClock='e-disposable-clock-'+randomUUID();
 const row=async id=>JSON.parse(await sql('select to_jsonb(t) from public.roadmap_tasks t where id='+lit(id)+';'));
 const project=async owner=>data(await owner.client.rpc('ga_roadmap_recovery_hold_projection'),'E owner projection');
 const pending=new Map();
 const pendingBytes=()=>JSON.stringify([...pending].sort(([a],[b])=>a.localeCompare(b)));
 let selection,originalCandidate,unresolved,foreignProjection,manifest,releaseManifest,applicationBefore,queueBefore;
 let groups=0,driftCases=0,replayRefusals=0,operatorTransactions=0,nativeRefusals=0;
 const group=async(name,run)=>check('E '+name,async()=>{await run();groups++});
 async function counts(){
  return JSON.parse(await sql("select jsonb_build_object('tasks',(select count(*) from public.roadmap_tasks),'links',(select count(*) from public.akatsuki_links),'events',(select count(*) from public.akatsuki_requests),'holdDecisions',(select count(*) from ga_private.rm_recovery_hold_decisions),'unlinkedTagged',(select count(*) from public.roadmap_tasks t where coalesce(t.tags,'{}')&&array['wf','orphaned','wf-orphan'] and not exists(select from public.akatsuki_links l where (l.a_app='rm' and lower(l.a_addr->>'id')=t.id::text) or (l.b_app='rm' and lower(l.b_addr->>'id')=t.id::text))));"));
 }
 const capture=()=>capturePilotEvidence({sql:guarded,selection});
 const make=async kind=>createPilotManifest({scope:'disposable',selection,
  action:{kind,decisionId:ids.decision,releaseId:kind==='release'?ids.release:null,reviewRef:'E separate synthetic '+kind+' review'},
  evidence:await capture(),capturedAt:new Date().toISOString()});
 async function transact(value,{commit=false}={}){
  const output=await guarded(renderPilotTransaction(value,{commit}));
  const result=parsePilotTransactionResult(output);
  assert.equal(result.phase,'RM-A4D2E');assert.equal(result.scope,'disposable');
  assert.equal(result.action,value.action.kind);assert.equal(result.candidateId,ids.candidate);
  assert.equal(result.decisionId,ids.decision);assert.equal(result.releaseId,value.action.releaseId);
  assert.equal(result.changedRelation,ledger);assert.equal(result.productionQualified,false);assert.equal(result.projectionQualified,false);
  assert.match(result.before_sha256,/^[0-9a-f]{64}$/);assert.match(result.after_sha256,/^[0-9a-f]{64}$/);
  assert.notEqual(result.before_sha256,result.after_sha256);assert.equal(result.committed,commit);operatorTransactions++;
  return result;
 }
 async function stale(value,expected='RM_E_MANIFEST_STALE'){
  const before=await state(),queue=pendingBytes();
  await assert.rejects(()=>transact(value,{commit:true}),error=>{
   assert.ok(error.message.includes(expected),error.message);return true;
  });
  assert.equal(await state(),before,'A stale manifest changed the current disposable state');
  assert.equal(pendingBytes(),queue);
 }
 async function deniedNative(){
  const before=await state(),queue=pendingBytes();
  const saved=JSON.parse(pending.get('e-pending:'+actor.id));
  const result=await actor.client.rpc('ga_roadmap_edit_tasks',saved);
  assert.equal(result.error?.code,'42501',JSON.stringify(result.error));
  assert.equal(result.error.message,'RM_HOLD_REPLAY_TARGET_PROTECTED');assert.equal(result.data,null);
  assert.equal(await state(),before);assert.equal(pendingBytes(),queue);nativeRefusals++;
 }

 await group('seeds an exact synthetic candidate, separate linked anchor and delivered no-reply event without changing prior rows',async()=>{
  const folders=JSON.parse(folderBefore);assert.equal(folders.length,4);
  const parent=folders.find(value=>value.user_id===actor.id);assert.ok(parent);
  for(const id of [ids.anchor,ids.candidate])await sql('insert into public.roadmap_tasks(id,user_id,parent_id,title,kind,tags) values('+[
   lit(id),lit(actor.id),lit(parent.id),"'E synthetic original correlation'","'task'","array['wf']"
  ].join(',')+');');
  const eventSequence=await sql("select (greatest((select last_value from public.akatsuki_seq),coalesce((select max(seq) from public.akatsuki_requests),0),coalesce((select max(reply_seq) from public.akatsuki_requests),0))+1)::text;");
  await sql('insert into public.akatsuki_requests(seq,user_id,from_app,to_app,kind,src_addr,src_clock,payload,idempotency_key,status,delivered_at) values('+[
   eventSequence,lit(actor.id),"'wf'","'rm'","'task.upsert'",json(sourceAddress),lit(sourceClock),json({title:'E synthetic original correlation',done:false}),lit('e-disposable-'+randomUUID()),"'delivered'",'now()'
  ].join(',')+');');
  await sql('insert into public.akatsuki_links(id,user_id,a_app,a_addr,a_clock,b_app,b_addr,kind,seq,source) values('+[
   lit(ids.link),lit(actor.id),"'wf'",json(sourceAddress),lit(sourceClock),"'rm'",json({id:ids.anchor}),"'task.upsert'",eventSequence,"'wf'"
  ].join(',')+');');
  selection={ownerId:actor.id,candidateId:ids.candidate,anchorTaskId:ids.anchor,linkId:ids.link,eventSequence,sourceAddress};
  originalCandidate=await row(ids.candidate);
  pending.set('e-pending:'+actor.id,JSON.stringify({p_tasks:[{id:ids.candidate,expected_updated_at:originalCandidate.updated_at,patch:{title:'Retained offline attempted edit'}}],p_request_id:ids.request}));
  queueBefore=pendingBytes();
  assert.equal(await folderEvidence(),folderBefore);
  const current=await rows();
  for(const [table,original] of Object.entries(originalRows))for(const value of original)
   assert.ok(current[table].includes(value),'E seed changed an original row: '+table);
  assert.equal(await sql(catalogSql),catalogBefore);
  applicationBefore=await state({includeLedger:false});
 });

 await group('verifies the complete offline manifest and exact owner projection without authorizing execution',async()=>{
  manifest=await make('preserve');
  const checked=validatePilotManifest(manifest,{scope:'disposable'});
  assert.deepEqual(checked.manifest.selection,selection);
  assert.equal(checked.manifest.action.kind,'preserve');assert.ok(checked.snapshot);
  unresolved=await project(actor);foreignProjection=await project(other);
  assert.equal(unresolved.qualified,false);assert.equal(foreignProjection.qualified,false);
  assert.equal(unresolved.records.find(value=>value.task_id===ids.candidate)?.state,'unresolved');
  assert.ok(!foreignProjection.records.some(value=>value.task_id===ids.candidate));
  assert.equal(await state({includeLedger:false}),applicationBefore);assert.equal(pendingBytes(),queueBefore);
 });

 await group('rolls back the actual private preservation operator with all task, source and queue bytes intact',async()=>{
  const before=await state();await transact(manifest);
  assert.equal(await state(),before);assert.deepEqual(await project(actor),unresolved);
  assert.equal(await sql('select count(*) from ga_private.rm_recovery_hold_decisions where decision_id='+lit(ids.decision)+';'),'0');
  assert.equal(pendingBytes(),queueBefore);
 });

 await group('rejects later source, identity, row and catalog drift before preserving any record',async()=>{
  const event=JSON.parse(await sql('select to_jsonb(q) from public.akatsuki_requests q where seq='+selection.eventSequence+';'));
  const identity=JSON.parse(await sql("select jsonb_build_object('confirmed',email_confirmed_at) from auth.users where id="+lit(actor.id)+';'));
  const extra=randomUUID(),table='rm_e_drift_'+randomUUID().replaceAll('-','');
  const cases=[
   {change:'update public.akatsuki_requests set payload='+json({...event.payload,later:true})+' where seq='+selection.eventSequence+';',restore:'update public.akatsuki_requests set payload='+json(event.payload)+' where seq='+selection.eventSequence+';'},
   {change:'update auth.users set email_confirmed_at=null where id='+lit(actor.id)+';',restore:'update auth.users set email_confirmed_at='+lit(identity.confirmed)+'::timestamptz where id='+lit(actor.id)+';',expected:'RM_E_CURRENT_IDENTITY_REQUIRED'},
   {change:'insert into public.roadmap_tasks(id,user_id,title,tags) values('+[lit(extra),lit(actor.id),"'E later unrelated row'","'{}'"].join(',')+');',restore:'delete from public.roadmap_tasks where id='+lit(extra)+';'},
   {change:'create table public.'+ident(table)+'(marker text);',restore:'drop table public.'+ident(table)+';'}
  ];
  for(const test of cases){
   const before=await state();await sql(test.change);
   try{await stale(manifest,test.expected);driftCases++;}finally{await sql(test.restore);}
   assert.equal(await state(),before,'Restoring the disposable drift changed other evidence');
  }
 });

 await group('commits only the private hold while the checked native writer refuses the original saved request',async()=>{
  await transact(manifest,{commit:true});
  assert.equal(await state({includeLedger:false}),applicationBefore);
  assert.deepEqual(await row(ids.candidate),originalCandidate);
  const held=await project(actor);assert.equal(held.qualified,false);
  assert.equal(held.records.find(value=>value.task_id===ids.candidate)?.state,'held');
  assert.notEqual(held.revision,unresolved.revision);assert.deepEqual(await project(other),foreignProjection);
  const audit=JSON.parse(await sql('select to_jsonb(h) from ga_private.rm_recovery_hold_decisions h where decision_id='+lit(ids.decision)+';'));
  assert.equal(audit.owner_id,actor.id);assert.equal(audit.task_id,ids.candidate);assert.equal(audit.release_id,null);
  assert.deepEqual(audit.before_image,originalCandidate);
  await deniedNative();assert.equal(pendingBytes(),queueBefore);
 });

 await group('requires a fresh separately reviewed release manifest and proves its rollback',async()=>{
  releaseManifest=await make('release');
  assert.equal(validatePilotManifest(releaseManifest,{scope:'disposable'}).manifest.action.releaseId,ids.release);
  const before=await state(),held=await project(actor);await transact(releaseManifest);
  assert.equal(await state(),before);assert.deepEqual(await project(actor),held);assert.equal(pendingBytes(),queueBefore);
 });

 await group('releases only the audit marker and keeps the original task unresolved and its saved native request blocked',async()=>{
  const before=JSON.parse(await sql('select to_jsonb(h) from ga_private.rm_recovery_hold_decisions h where decision_id='+lit(ids.decision)+';'));
  await transact(releaseManifest,{commit:true});
  const audit=JSON.parse(await sql('select to_jsonb(h) from ga_private.rm_recovery_hold_decisions h where decision_id='+lit(ids.decision)+';'));
  for(const [key,value] of Object.entries(before))if(!['release_id','release_ref','released_at'].includes(key))assert.deepEqual(audit[key],value,'Release rewrote retained audit field '+key);
  assert.equal(audit.release_id,ids.release);assert.ok(audit.released_at);assert.deepEqual(audit.before_image,originalCandidate);
  assert.equal(await state({includeLedger:false}),applicationBefore);
  assert.deepEqual(await project(actor),unresolved,'Release must return to the same visible unresolved snapshot');
  assert.deepEqual(await project(other),foreignProjection);await deniedNative();assert.equal(pendingBytes(),queueBefore);
 });

 await group('refuses both original manifest replays after release without replacing a decision or saved request',async()=>{
  for(const previous of [manifest,releaseManifest]){await stale(previous);replayRefusals++;}
  assert.equal(await state({includeLedger:false}),applicationBefore);assert.equal(pendingBytes(),queueBefore);
 });

 await group('retains every pre-E row, original folder, permission and catalog while reporting only actual synthetic counts',async()=>{
  const current=await rows();
  for(const [table,original] of Object.entries(originalRows))for(const value of original)
   assert.ok(current[table].includes(value),'E changed a row from the prior complete D graph: '+table);
  assert.equal(await sql(catalogSql),catalogBefore);assert.equal(await folderEvidence(),folderBefore);
  assert.equal(await sql("select coalesce(jsonb_agg(jsonb_build_object('id',id,'confirmed',email_confirmed_at,'anonymous',is_anonymous) order by id),'[]') from auth.users;"),originalIdentity);
  assert.equal(await state({includeLedger:false}),applicationBefore);assert.equal(pendingBytes(),queueBefore);
  const final=await counts();
  assert.equal(final.tasks,originalCounts.tasks+2);assert.equal(final.links,originalCounts.links+1);
  assert.equal(final.events,originalCounts.events+1);assert.equal(final.holdDecisions,originalCounts.holdDecisions+1);
  assert.equal(final.unlinkedTagged,originalCounts.unlinkedTagged+1);
  assert.equal((await project(actor)).qualified,false);
 });
 return {status:'passed',groups,mode,transport:mode==='signed-local'?'signed Auth/PostgREST projections and native RPC; runner-local postgres private operators':'SQL-level role/claim RPC and PGlite PostgreSQL; no Auth/PostgREST',
  originalRowsPreserved:true,originalFoldersPreserved:4,operatorTransactions,lateDriftCases:driftCases,replayRefusalsAfterRelease:replayRefusals,nativeRefusals,
  savedRequestEvidence:'exact in-memory original request bytes and request ID; no browser persistence claim',browserEvidence:false,
  syntheticCounts:{before:originalCounts,after:await counts()},historicalProductionRequirements:{unresolvedRecords:69,authoritativeLinks:241,folders:4,inspection:'not performed'},
  productionQualified:false,projectionQualified:false,executionAuthorized:false};
}

export async function rmA4d2eAcceptance(options){
 const {mode}=options;assert.ok(['signed-local','sql-only'].includes(mode),'Explicit disposable evidence mode required');
 let evidence;
 const server=await rmA4d2dAcceptance({...options,mode,afterStagingClient:async context=>{
  assert.equal(context.clientEvidence.status,'passed');evidence=await pilot({...context,mode});
 }});
 assert.equal(evidence?.status,'passed','The E rehearsal must run inside D before C3C final catalog verification');
 assert.equal(server.productionQualified,false);assert.equal(server.projectionQualified,false);
 return {phase:'RM-A4D2E',scope:'disposable',mode,disposableAccepted:mode==='signed-local'&&server.disposableAccepted,
  productionQualified:false,projectionQualified:false,executionAuthorized:false,server,pilot:evidence,
  nextPhase:'Separate private exact-ID review and authorization remain required; no hosted operation or activation'};
}
