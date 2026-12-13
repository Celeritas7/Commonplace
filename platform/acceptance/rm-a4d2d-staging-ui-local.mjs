// Disposable RM-A4D2D bridge: the exact staging presentation controller against
// the complete C3C server installation. React/browser evidence is separate.
// No hosted reads, installation, activation, permissions or production approval.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {rmA4d2c3cAcceptance} from './rm-a4d2c3c-integrated-local.mjs';
import {createRecoveryHolds} from './rm-a4d2d-client/recovery-hold-contract.mjs';
import {verifyDClientSource} from './rm-a4d2d-client-pins.mjs';

const lit=value=>"'"+String(value).replaceAll("'","''")+"'";
const accessTables=['roadmap_control','roadmap_mirror_access','roadmap_hub_access','roadmap_completion_access',
 'roadmap_shared_access','roadmap_publication_access','roadmap_consumer_access','roadmap_study_sources'];
const accessSql='select jsonb_object_agg(name,value) from (values '+accessTables.map(name=>
 '('+lit(name)+",(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]') from ga_private."+name+' r))'
).join(',')+') s(name,value);';
const viewTables={tasks:'roadmap_tasks',resources:'roadmap_task_resources',log:'roadmap_daily_logs',
 sessions:'roadmap_study_sessions',comparisons:'roadmap_comparisons',comparisonItems:'roadmap_comparison_items'};

async function bridge({actors:[actor,other],sql,check,data,evidence,folderEvidence,folderBefore,mode}){
 const ids=Object.fromEntries(['parent','held','ordinary','late','references','resource','log','comparison','item'].map(name=>[name,randomUUID()]));
 const calls=[];
 const client={async rpc(name,args={}){calls.push({name,args:structuredClone(args)});return actor.client.rpc(name,args)}};
 const holds=createRecoveryHolds({client});
 const row=async id=>JSON.parse(await sql('select to_jsonb(t) from public.roadmap_tasks t where id='+lit(id)+';'));
 const stamp=async id=>{const task=await row(id);return {id:task.id,expected_updated_at:task.updated_at}};
 const edit=async(id,patch={expanded:false})=>({p_tasks:[{...await stamp(id),patch}],p_request_id:randomUUID()});
 const preserve=async id=>{
  const digest=await sql('select ga_private.rm_hold_digest(t) from public.roadmap_tasks t where id='+lit(id)+';');
  await sql('select ga_private.rm_hold_preserve('+[actor.id,id,randomUUID(),digest,'D exact disposable staging review'].map(lit).join(',')+');');
 };
 const authority=async()=>JSON.stringify({access:await sql(accessSql),folders:await folderEvidence(),
  links:await sql("select coalesce(jsonb_agg(to_jsonb(l) order by to_jsonb(l)::text),'[]') from public.akatsuki_links l;")});
 const originalAuthority=await authority();
 let viewReads=0,blockedCases=0;
 async function readView(owner){
  const view={};
  for(const [key,table] of Object.entries(viewTables)){
   if(mode==='signed-local'){
    // These are real owner-scoped PostgREST reads using the signed actor.
    // Count equality refuses an incomplete default-page snapshot.
    assert.equal(typeof owner.client.from,'function','Signed bridge requires the actual Supabase table client');
    const result=await owner.client.from(table).select('*',{count:'exact'}).eq('user_id',owner.id).order('id');
    view[key]=data(result,'D signed current '+table);
    assert.ok(Array.isArray(view[key]));assert.equal(result.count,view[key].length,'D current '+table+' read was truncated');
   }else{
    // Supplemental PGlite mode has no Auth/PostgREST transport. Do not label
    // these fixture-admin owner-filtered reads as signed or RLS evidence.
    view[key]=JSON.parse(await sql("select coalesce(jsonb_agg(to_jsonb(r) order by r.id),'[]') from public."+table+' r where user_id='+lit(owner.id)+';'));
   }
   viewReads++;
   assert.ok(view[key].every(record=>record.user_id===owner.id),'D view returned a foreign owner');
  }
  return view;
 }
 async function current(){
  const context=holds.context(),view=await readView(actor);holds.assertContext(context);
  holds.setView(context,view);const snapshot=await holds.refresh();
  assert.equal(snapshot.status,'ready',snapshot.reason);assert.equal(snapshot.qualified,false);
  return {view,snapshot};
 }
 async function checked(name,args,intent){
  const proof=intent?holds.assertIntent(intent):holds.assertRpc(name,args);
  holds.assertProof(proof);
  const result=await client.rpc(name,args);
  holds.assertProof(proof);return result;
 }

 await check('D stages synthetic current tasks and indirect references without altering C3C access, links or original folders',async()=>{
  assert.equal(await sql('select current_setting(\'server_version_num\')::int/10000;'),'17');
  assert.equal(await sql('select ga_private.rm_hold_c2_unknown_fk();'),'f');
  for(const [name,id] of Object.entries(ids).filter(([name])=>['parent','held','ordinary','late','references'].includes(name))){
   const parent=name==='held'?lit(ids.parent):'null';
   await sql('insert into public.roadmap_tasks(id,user_id,parent_id,title,kind,tags) values('+
    [lit(id),lit(actor.id),parent,lit('D fixture '+name),lit(name==='parent'?'group':'task'),name==='held'?"array['wf']":"'{}'"].join(',')+');');
  }
  await preserve(ids.held);
  await sql('insert into public.roadmap_task_resources(id,user_id,task_id,label,url) values('+
   [ids.resource,actor.id,ids.references,'D retained resource','https://example.invalid/staging-resource'].map(lit).join(',')+');'+
   'insert into public.roadmap_daily_logs(id,user_id,task_id,log_date,duration_minutes,notes) values('+
   [lit(ids.log),lit(actor.id),lit(ids.references),"'2026-12-03'",'12',"'D retained notes'"].join(',')+');'+
   'insert into public.roadmap_comparisons(id,user_id,task_id,title) values('+
   [ids.comparison,actor.id,ids.references,'D retained comparison'].map(lit).join(',')+');'+
   'insert into public.roadmap_comparison_items(id,user_id,comparison_id,name) values('+
   [ids.item,actor.id,ids.comparison,'D retained item'].map(lit).join(',')+');');
  // This disposable operator classification is not an admission, identity
  // match or hold. Existing dependencies must remain unresolved and retained.
  await sql("update public.roadmap_tasks set tags=array['wf'] where id="+lit(ids.references)+';');
  assert.equal(await authority(),originalAuthority);assert.equal(await folderEvidence(),folderBefore);
 });

 await check('D exact staging controller consumes the current owner projection and preserves owner separation',async()=>{
  const before=await evidence();holds.bind(actor.id);
  const {view,snapshot}=await current();
  assert.equal(snapshot.projection.owner_id,actor.id);
  assert.equal(snapshot.projection.records.find(record=>record.task_id===ids.held)?.state,'held');
  assert.equal(snapshot.projection.records.find(record=>record.task_id===ids.references)?.state,'unresolved');
  assert.equal(holds.label(ids.ordinary),'D fixture ordinary');
  assert.ok(!snapshot.projection.records.some(record=>record.task_id===ids.ordinary));
  assert.ok(snapshot.projection.records.every(record=>view.tasks.some(task=>task.id===record.task_id)));
  const foreign=createRecoveryHolds({client:other.client});foreign.bind(other.id);
  foreign.setView(foreign.context(),await readView(other));const otherSnapshot=await foreign.refresh();
  assert.equal(otherSnapshot.status,'ready');assert.equal(otherSnapshot.projection.owner_id,other.id);
  assert.ok(!otherSnapshot.projection.records.some(record=>Object.values(ids).includes(record.task_id)));
  assert.equal(foreign.label(ids.ordinary),null);
  assert.equal(await evidence(),before,'D projection/view reads changed retained evidence');
 });

 await check('D checked ordinary native edit reaches the real endpoint and creates its exact server receipt',async()=>{
  const args=await edit(ids.ordinary,{title:'D ordinary edit confirmed'}),beforeCalls=calls.length;
  const result=data(await checked('ga_roadmap_edit_tasks',args),'D ordinary checked edit');
  assert.equal(calls.length,beforeCalls+1);assert.equal(result.request_id,args.p_request_id);assert.equal(result.replayed,false);
  assert.equal(result.tasks.length,1);assert.equal(result.tasks[0].id,ids.ordinary);
  assert.equal(result.tasks[0].title,'D ordinary edit confirmed');
  assert.equal((await row(ids.ordinary)).title,'D ordinary edit confirmed');
  assert.equal(await sql('select count(*) from ga_private.roadmap_task_edit_receipts where auth_user_id='+lit(actor.id)+' and request_id='+lit(args.p_request_id)+';'),'1');
  await current();
 });

 await check('D held, mixed, ancestor and indirect requests stop before transport and keep original saved request bytes',async()=>{
  const held=await edit(ids.held),mixed=await edit(ids.ordinary);
  mixed.p_tasks.push({...await stamp(ids.held),patch:{expanded:false}});
  const referenceArgs=await edit(ids.references),parent=await stamp(ids.parent);
  const comparison=JSON.parse(await sql('select to_jsonb(c) from public.roadmap_comparisons c where id='+lit(ids.comparison)+';'));
  const cases=[
   {name:'held native edit',rpc:'ga_roadmap_edit_tasks',args:held},
   {name:'mixed native batch',rpc:'ga_roadmap_edit_tasks',args:mixed},
   {name:'ancestor deletion',rpc:'ga_roadmap_structure',args:{p_payload:{kind:'delete',tasks:[{...parent,label:'D fixture parent'}]},p_request_id:randomUUID()}},
   {name:'indirect resource',rpc:'ga_roadmap_edit_tasks',args:referenceArgs,intent:{taskIds:[],indirect:[{kind:'resource',id:ids.resource}]}},
   {name:'indirect log',rpc:'ga_roadmap_edit_tasks',args:referenceArgs,intent:{taskIds:[],indirect:[{kind:'log',id:ids.log}]}},
   {name:'indirect comparison',rpc:'ga_roadmap_edit_comparison',args:{p_comparison_id:ids.comparison,p_expected_updated_at:comparison.updated_at,p_patch:{weights:{quality:2}},p_request_id:randomUUID()}},
   {name:'indirect comparison item',rpc:'ga_roadmap_edit_tasks',args:referenceArgs,intent:{taskIds:[],indirect:[{kind:'comparison-item',id:ids.item}]}}
  ];
  const before=await evidence(),beforeCalls=calls.length;
  for(const entry of cases){
   // This fixture is intentionally byte-preserving; real browser queue/reload
   // behavior is checked in Roadmap's separate staging browser tests.
   const raw=JSON.stringify({owner:actor.id,rpc:entry.rpc,args:entry.args},null,2)+'\n';
   const saved=new Map([['original-request',raw]]),request=JSON.parse(saved.get('original-request'));
   await assert.rejects(checked(request.rpc,request.args,entry.intent),error=>error.code==='RM_HOLD_TARGET_PROTECTED',entry.name);
   assert.equal(saved.get('original-request'),raw,entry.name+' rewrote the original request');
   assert.equal(calls.length,beforeCalls,entry.name+' crossed the transport boundary');blockedCases++;
  }
  assert.equal(await evidence(),before,'D client refusal changed rows, history, ledger or requests');
 });

 await check('D server rejects an edit after a new hold despite stale client evidence and retains request identity',async()=>{
  await current();const args=await edit(ids.late,{title:'D stale request must not apply'}),proof=holds.assertRpc('ga_roadmap_edit_tasks',args);
  const raw=JSON.stringify({owner:actor.id,rpc:'ga_roadmap_edit_tasks',args},null,2)+'\n',saved=new Map([['original-request',raw]]);
  // A fresh disposable operator decision arrives after the client read. This
  // target has no prior receipt or dependent records, so preserve must qualify.
  await sql("update public.roadmap_tasks set tags=array['wf'] where id="+lit(ids.late)+';');
  await preserve(ids.late);
  const before=await evidence(),beforeRow=await row(ids.late);
  holds.assertProof(proof); // Deliberately stale memory is never server authority.
  const request=JSON.parse(saved.get('original-request'));
  const denied=await client.rpc(request.rpc,request.args);
  assert.equal(denied.error?.code,'42501',JSON.stringify(denied.error));assert.equal(denied.data,null);
  assert.equal(denied.error.message,'RM_HOLD_REPLAY_TARGET_PROTECTED');
  assert.deepEqual(await row(ids.late),beforeRow);
  assert.equal(await sql('select count(*) from ga_private.roadmap_task_edit_receipts where auth_user_id='+lit(actor.id)+' and request_id='+lit(args.p_request_id)+';'),'0');
  assert.equal(saved.get('original-request'),raw);assert.equal(request.args.p_request_id,args.p_request_id);
  assert.equal(await evidence(),before,'D stale-client refusal changed retained data or request history');
  await current();assert.equal(holds.snapshot().projection.records.find(record=>record.task_id===ids.late)?.state,'held');
  assert.throws(()=>holds.assertProof(proof),error=>error.code==='RM_HOLD_STALE_RESPONSE');
  const beforeCalls=calls.length;
  await assert.rejects(checked(request.rpc,request.args),error=>error.code==='RM_HOLD_TARGET_PROTECTED');
  assert.equal(calls.length,beforeCalls);assert.equal(saved.get('original-request'),raw);
 });

 await check('D account epoch changes invalidate earlier proofs and preserve final C3C authority and NO-GO',async()=>{
  const args=await edit(ids.ordinary),proof=holds.assertRpc('ga_roadmap_edit_tasks',args);
  holds.bind(other.id);holds.bind(actor.id);
  assert.throws(()=>holds.assertProof(proof),error=>error.code==='RM_HOLD_ACCOUNT_CHANGED');
  assert.equal(holds.snapshot().projection,null);assert.equal(holds.snapshot().qualified,false);
  assert.throws(()=>holds.assertRpc('ga_roadmap_edit_tasks',args),error=>error.code==='RM_HOLD_REFRESH_REQUIRED');
  await current();assert.equal(holds.exportInventory().qualified,false);
  assert.equal(await authority(),originalAuthority);assert.equal(await folderEvidence(),folderBefore);
 });
 return {status:'passed',mode,transport:mode==='signed-local'?'signed Auth/PostgREST RPC and owner table reads':'SQL-level role/claim RPC with fixture-admin owner-filtered reads; no Auth/PostgREST',
  browserEvidence:false,savedRequestEvidence:'exact in-memory request bytes; browser persistence checked separately',
  projectionReads:calls.filter(call=>call.name==='ga_roadmap_recovery_hold_projection').length,viewReads,
  nativeRpcCalls:calls.filter(call=>call.name==='ga_roadmap_edit_tasks').length,blockedBeforeTransport:blockedCases,
  originalAuthorityPreserved:true,productionQualified:false,projectionQualified:false};
}

export async function rmA4d2dAcceptance(options){
 const mode=options.mode??'signed-local';assert.ok(['signed-local','sql-only'].includes(mode),'Explicit disposable evidence mode required');
 const clientSource=await verifyDClientSource();
 let clientEvidence;
 const server=await rmA4d2c3cAcceptance({...options,mode,afterIntegrated:async context=>{
  clientEvidence=await bridge({...context,mode});
  // Later disposable qualification runs on this same complete graph before
  // C3C rechecks every catalog and identity invariant. Existing D checks remain.
  if(options.afterStagingClient)await options.afterStagingClient({...context,mode,clientEvidence,clientSource});
 }});
 assert.equal(clientEvidence?.status,'passed','C3C must invoke the D bridge before its final catalog assertion');
 assert.equal(server.productionQualified,false);assert.equal(server.projectionQualified,false);
 return {phase:'RM-A4D2D',scope:'disposable',mode,disposableAccepted:mode==='signed-local'&&server.disposableAccepted,
  productionQualified:false,projectionQualified:false,clientSource,server,client:clientEvidence,
  completionBoundary:'first reconciliation after deletion remains a server refusal; a recorded historical receipt remains separate',
  nextPhase:'separate production review remains required; no activation authorized'};
}
