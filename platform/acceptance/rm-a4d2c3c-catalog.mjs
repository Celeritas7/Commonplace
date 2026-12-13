// Disposable qualification evidence, never a hosted installer or authorization.
// The reference is captured only after the source-pinned B3 installation and
// explicit invariants below. It is valid for this one fresh rehearsal, not a
// baseline that an operator may capture from an arbitrary existing database.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {assertC3cIdentityCatalog} from './rm-a4d2c3c-identity.mjs';

const lit=value=>"'"+String(value).replaceAll("'","''")+"'";
const ident=value=>'"'+String(value).replaceAll('"','""')+'"';
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const marker='C3C_CATALOG:';
const parse=output=>{
 const lines=output.split('\n').filter(line=>line.startsWith(marker));
 assert.equal(lines.length,1,'Expected exactly one bounded catalog result');
 return JSON.parse(lines[0].slice(marker.length));
};

const history=['roadmap_daily_receipts','roadmap_comparison_receipts','roadmap_import_receipts',
 'roadmap_reset_receipts','roadmap_task_edit_receipts','roadmap_log_receipts','roadmap_creation_receipts',
 'roadmap_creation_ids','roadmap_structure_receipts','roadmap_shared_receipts'];
const indirect=['public.roadmap_comparison_items','public.roadmap_suggestions','public.roadmap_suggestion_answers',
 'public.akatsuki_requests','public.akatsuki_state','public.akatsuki_tasks','public.akatsuki_broadcasts',
 'public.akatsuki_broadcast_rules','public.akatsuki_task_conditions','public.akatsuki_task_events',
 'ga_private.roadmap_done_requests','ga_private.roadmap_done_aliases','ga_private.roadmap_done_receipts',
 'ga_private.roadmap_study_report_receipts','ga_private.roadmap_study_report_pairs','ga_private.roadmap_answer_receipts',
 'ga_private.roadmap_consumer_received','ga_private.roadmap_consumer_acknowledged','ga_private.roadmap_publication_receipts'];
const reference=['public.roadmap_study_sessions','public.roadmap_daily_logs','public.roadmap_task_resources',
 'public.roadmap_comparisons','public.roadmap_suggestions','public.akatsuki_links','ga_private.roadmap_mirror_pairs'];
const helperNames=['active','assert_target','c2_catalog','c2_event','c2_event_seq','c2_guard','c2_relations',
 'c2_reminder_source','c2_suggestion','c2_suggestion_row','c2_target','c2_unknown_fk','c2_uuid',
 'c3b2_base_evidence_clear','c3b2_history_guard','c3b2_history_relations','c3b2_native_tag','c3b2_refs',
 'c3b3_address','c3b3_catalog','c3b3_check_refs','c3b3_completion','c3b3_identity_guard','c3b3_json',
 'c3b3_original_c2_catalog','c3b3_preflight','c3b3_refs','c3b3_reminder','c3b3_reminder_add',
 'c3b3_reminder_conditioned_save','c3b3_reminder_create','c3b3_reminder_root','c3b3_suggestion',
 'c3b3_tag','c3b3_task','digest','direct_evidence_clear','lock','preserve','reference_guard','release','task_guard']
 .map(name=>'rm_hold_'+name).sort();
const cloneNames=['rm_hold_c3b3_reminder_add','rm_hold_c3b3_reminder_create','rm_hold_c3b3_reminder_conditioned_save'];
const definerNames=new Set([...cloneNames,'rm_hold_c2_guard','rm_hold_c3b2_history_guard',
 'rm_hold_c3b3_identity_guard','rm_hold_reference_guard','rm_hold_task_guard']);

function expectedHoldTriggers(){
 const specs=[];
 const add=(relation,name,routine,type=31)=>specs.push({relation,name,routine:'ga_private.'+routine+'()',type});
 add('public.roadmap_tasks','rm_hold_task_guard','rm_hold_task_guard');
 add('public.roadmap_tasks','rm_hold_task_truncate','rm_hold_task_guard',34);
 for(const relation of reference){
  add(relation,'rm_hold_reference_guard','rm_hold_reference_guard');
  add(relation,'rm_hold_reference_truncate','rm_hold_reference_guard',34);
 }
 for(const relation of indirect){
  add(relation,['public.akatsuki_broadcasts','public.akatsuki_broadcast_rules'].includes(relation)?
   'zz_rm_hold_c3b3_row':'aa_rm_hold_c2_row','rm_hold_c2_guard');
  add(relation,'aa_rm_hold_c2_truncate','rm_hold_c2_guard',34);
 }
 for(const name of history){
  add('ga_private.'+name,'aa_rm_hold_c3b2_history','rm_hold_c3b2_history_guard');
  add('ga_private.'+name,'aa_rm_hold_c3b2_truncate','rm_hold_c3b2_history_guard',34);
 }
 add('public.akatsuki_state','aa_rm_hold_c3b2_native_tag','rm_hold_c3b2_history_guard');
 for(const relation of [...history.map(name=>'ga_private.'+name),'ga_private.roadmap_publication_receipts',
  'public.akatsuki_state','public.roadmap_suggestions'])add(relation,'aa_rm_hold_c3b3_identity','rm_hold_c3b3_identity_guard');
 return specs.sort((a,b)=>(a.relation+'.'+a.name).localeCompare(b.relation+'.'+b.name));
}

// Statistics/storage counters can change during an ordinary VACUUM; authority,
// definitions, identity, policies, column grants and full trigger metadata may
// not. No application data or function body is returned in this catalog.
const catalogSql=[
 'with schemas as (select * from pg_namespace where nspname in (\'public\',\'ga_private\')),',
 'rels as (select c.*,n.nspname from pg_class c join schemas n on n.oid=c.relnamespace),',
 'funcs as (select p.*,n.nspname from pg_proc p join pg_namespace n on n.oid=p.pronamespace',
 " where n.nspname in ('public','ga_private') or n.nspname='auth' and p.proname in ('uid','jwt')),",
 "client_roles as (select * from pg_roles where rolname in ('anon','authenticated','service_role'))",
 "select '"+marker+"'||jsonb_build_object(",
 "'schemas',(select jsonb_agg(to_jsonb(s) order by nspname) from schemas s),",
 "'relations',(select jsonb_agg(jsonb_build_object('oid',oid,'schema',nspname,'name',relname,'kind',relkind,'owner',pg_get_userbyid(relowner),",
 " 'acl',relacl,'rls',relrowsecurity,'force_rls',relforcerowsecurity,'persistence',relpersistence,'options',reloptions,",
 " 'replica_identity',relreplident,'partition',relispartition,'access',case when relkind in ('r','p','v','m','f') then",
 " (select jsonb_agg(jsonb_build_object('role',r.rolname,'table',has_table_privilege(r.oid,c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN'),",
 " 'column',has_any_column_privilege(r.oid,c.oid,'SELECT,INSERT,UPDATE,REFERENCES')) order by r.rolname) from client_roles r) else '[]'::jsonb end)",
 ' order by nspname,relname) from rels c),',
 "'columns',(select coalesce(jsonb_agg(to_jsonb(a) order by a.attrelid,a.attnum),'[]') from pg_attribute a join rels c on c.oid=a.attrelid where a.attnum>0),",
 "'defaults',(select coalesce(jsonb_agg(jsonb_build_object('oid',a.oid,'relation',a.adrelid,'number',a.adnum,'definition',pg_get_expr(a.adbin,a.adrelid)) order by a.adrelid,a.adnum),'[]') from pg_attrdef a join rels c on c.oid=a.adrelid),",
 "'constraints',(select coalesce(jsonb_agg(to_jsonb(k)||jsonb_build_object('definition',pg_get_constraintdef(k.oid)) order by k.oid),'[]') from pg_constraint k where k.conrelid in(select oid from rels) or k.confrelid in(select oid from rels)),",
 "'indexes',(select coalesce(jsonb_agg(to_jsonb(i)||jsonb_build_object('definition',pg_get_indexdef(i.indexrelid)) order by i.indexrelid),'[]') from pg_index i where i.indrelid in(select oid from rels)),",
 "'triggers',(select coalesce(jsonb_agg(to_jsonb(t)||jsonb_build_object('relation',c.nspname||'.'||c.relname,'routine',t.tgfoid::regprocedure::text,'definition',pg_get_triggerdef(t.oid)) order by c.nspname,c.relname,t.tgname),'[]') from pg_trigger t join rels c on c.oid=t.tgrelid where not t.tgisinternal),",
 "'policies',(select coalesce(jsonb_agg(to_jsonb(p) order by p.oid),'[]') from pg_policy p where p.polrelid in(select oid from rels)),",
 "'functions',(select jsonb_agg((to_jsonb(p)-'prosrc'-'probin')||jsonb_build_object('body_hash',md5(replace(p.prosrc,chr(13),'')),'binary_hash',md5(p.probin),'owner',pg_get_userbyid(p.proowner),",
 " 'language',(select lanname from pg_language where oid=p.prolang),'signature',p.oid::regprocedure::text,",
 " 'public_execute',exists(select from aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a where a.grantee=0 and a.privilege_type='EXECUTE'),",
 " 'access',(select jsonb_agg(jsonb_build_object('role',r.rolname,'execute',has_function_privilege(r.oid,p.oid,'EXECUTE')) order by r.rolname) from client_roles r)) order by p.oid) from funcs p),",
 "'roles',(select jsonb_agg(jsonb_build_object('oid',oid,'name',rolname,'superuser',rolsuper,'inherit',rolinherit,'create_role',rolcreaterole,'create_db',rolcreatedb,'replication',rolreplication,'bypass_rls',rolbypassrls,'login',rolcanlogin,'config',rolconfig,'limit',rolconnlimit) order by rolname) from pg_roles),",
 "'memberships',(select coalesce(jsonb_agg(to_jsonb(m) order by roleid,member,grantor),'[]') from pg_auth_members m),",
 "'default_acls',(select coalesce(jsonb_agg(to_jsonb(d) order by d.oid),'[]') from pg_default_acl d)",
 ')::text;'
].join('\n');

function changedSections(reference,current){
 return [...new Set([...Object.keys(reference),...Object.keys(current)])]
  .filter(key=>hash(reference[key])!==hash(current[key]));
}
function assess(reference,current){
 const changed=changedSections(reference,current);
 return {disposableCatalogReady:changed.length===0,productionQualified:false,changed};
}

function validateBaseline(catalog,foundation){
 assertC3cIdentityCatalog(catalog.functions);
 assert.equal(foundation?.installed.length,33,'C3C requires the complete pinned B3 foundation');
 assert.ok(foundation.installed.includes('36_legacy_writer_closure.sql'));
 assert.ok(foundation.installed.includes('21b_roadmap_mirror_audio_compatibility.sql'));
 assert.ok(!foundation.installed.includes('21_roadmap_mirror_delivery.sql'));
 const helpers=catalog.functions.filter(p=>p.nspname==='ga_private'&&p.proname.startsWith('rm_hold_'));
 assert.deepEqual(helpers.map(p=>p.proname).sort(),helperNames,'Complete exact private hold-helper inventory required');
 for(const fn of helpers){
  assert.equal(fn.owner,'postgres',fn.signature+' owner');
  assert.equal(fn.prokind,'f');assert.equal(fn.proleakproof,false);assert.equal(fn.proisstrict,false);
  assert.ok(['sql','plpgsql'].includes(fn.language));
  assert.equal(fn.prosecdef,definerNames.has(fn.proname),fn.signature+' execution authority');
  const config=cloneNames.includes(fn.proname)?['search_path=public']:
   ['rm_hold_digest','rm_hold_preserve'].includes(fn.proname)?['search_path=""','TimeZone=UTC']:['search_path=""'];
  assert.deepEqual(fn.proconfig,config,fn.signature+' checked configuration');
  assert.equal(fn.public_execute,false,fn.signature+' PUBLIC grant');
  assert.ok(fn.access.every(r=>!r.execute),fn.signature+' effective client or service execution');
 }
 for(const table of catalog.relations.filter(r=>r.schema==='ga_private'&&['r','p'].includes(r.kind))){
  assert.equal(table.owner,'postgres',table.name+' owner');assert.equal(table.rls,true,table.name+' RLS');
  assert.ok(table.access.every(r=>!r.table&&!r.column),table.name+' table/column authority');
 }
 for(const name of ['anon','authenticated']){
  const role=catalog.roles.find(r=>r.name===name);assert.ok(role);
  for(const flag of ['superuser','create_role','create_db','replication','bypass_rls'])assert.equal(role[flag],false,name+' '+flag);
 }
 const projection=catalog.functions.find(p=>p.signature==='public.ga_roadmap_recovery_hold_projection()');
 assert.ok(projection);assert.equal(projection.owner,'postgres');assert.equal(projection.prosecdef,true);
 assert.equal(projection.public_execute,false);assert.deepEqual(projection.proconfig,['search_path=""','TimeZone=UTC']);
 for(const access of projection.access)assert.equal(access.execute,access.role==='authenticated');
 const actual=catalog.triggers.filter(t=>t.tgname.includes('rm_hold'));
 const expected=expectedHoldTriggers();assert.equal(expected.length,88);assert.equal(actual.length,expected.length);
 for(const spec of expected){
  const trigger=actual.find(t=>t.relation===spec.relation&&t.tgname===spec.name);
  assert.ok(trigger,spec.relation+'.'+spec.name+' missing');
  assert.equal(trigger.routine,spec.routine);assert.equal(trigger.tgtype,spec.type);assert.equal(trigger.tgenabled,'O');
  assert.equal(trigger.tgnargs,0);assert.equal(trigger.tgargs,'\\x');assert.deepEqual(trigger.tgattr,[]);
  // PostgreSQL's generic JSON encoder represents the oid type as a string.
  for(const key of ['tgconstraint','tgparentid'])assert.equal(String(trigger[key]),'0');
  for(const key of ['tgdeferrable','tginitdeferred','tgisinternal'])assert.equal(trigger[key],false);
  for(const key of ['tgqual','tgoldtable','tgnewtable'])assert.equal(trigger[key],null);
  const event=spec.type===34?'BEFORE TRUNCATE':'BEFORE INSERT OR DELETE OR UPDATE';
  assert.equal(trigger.definition,'CREATE TRIGGER '+spec.name+' '+event+' ON '+spec.relation+
   ' FOR EACH '+(spec.type===34?'STATEMENT':'ROW')+' EXECUTE FUNCTION '+spec.routine);
 }
 return {helpers:helpers.length,holdTriggers:expected.length};
}

export async function c3cCatalogAcceptance({sql,check,evidence,foundation,audioEvidence}){
 const snapshot=async prefix=>parse(await sql('begin;set local search_path=\'\';'+(prefix||'')+'\n'+catalogSql+'\nrollback;'));
 const retained=()=>sql("select jsonb_build_object('holds',(select coalesce(jsonb_agg(to_jsonb(r) order by decision_id),'[]') from ga_private.rm_recovery_hold_decisions r),"+
  "'routine_evidence',(select coalesce(jsonb_agg(to_jsonb(r) order by signature),'[]') from ga_private.rm_hold_c3b3_routine_evidence r));");
 let referenceCatalog,counts,rowsBefore,retainedBefore;
 await check('C3C complete private authority, exact 88 hold triggers and pinned replay catalog',async()=>{
  referenceCatalog=await snapshot();counts=validateBaseline(referenceCatalog,foundation);
  const c2=JSON.parse(await sql('select ga_private.rm_hold_c2_catalog();'));
  assert.equal(c2.length,19);assert.ok(c2.every(r=>r.present&&r.row_guard&&r.truncate_guard));
  assert.equal(await sql('select ga_private.rm_hold_c2_unknown_fk();'),'f');
  const replay=JSON.parse(await sql('select ga_private.rm_hold_c3b3_catalog();'));
  assert.equal(replay.routine_count,24);assert.equal(replay.preserved,true);assert.equal(replay.intact,true);
  assert.equal(await audioEvidence(),foundation.audioEvidence,'Pinned R019 authority or binding changed');
  rowsBefore=await evidence();retainedBefore=await retained();
  const assessment=assess(referenceCatalog,await snapshot());
  assert.equal(assessment.disposableCatalogReady,true);assert.equal(assessment.productionQualified,false);
 });
 const foreignKey=referenceCatalog.constraints.find(c=>c.contype==='f'&&c.definition===
  'FOREIGN KEY (comparison_id, auth_user_id) REFERENCES public.roadmap_comparisons(id, user_id) ON DELETE CASCADE'&&
  referenceCatalog.relations.some(r=>r.oid===c.conrelid&&r.schema==='ga_private'&&r.name==='roadmap_comparison_receipts'));
 assert.ok(foreignKey,'Exact reviewed composite receipt FK required');
 const fkTable='ga_private.roadmap_comparison_receipts',fkName=ident(foreignKey.conname);
 const negativeGroups=[
  ['trigger identity and semantics',[
   ['disabled guard',"alter table public.roadmap_tasks disable trigger rm_hold_task_guard;",'triggers'],
   ['missing truncate guard',"drop trigger rm_hold_task_truncate on public.roadmap_tasks;",'triggers'],
   ['same name wrong routine',"drop trigger rm_hold_task_guard on public.roadmap_tasks;create trigger rm_hold_task_guard before insert or update or delete on public.roadmap_tasks for each row execute function ga_private.rm_hold_reference_guard();",'triggers'],
   ['same name changed timing/events/predicate',"drop trigger rm_hold_task_guard on public.roadmap_tasks;create trigger rm_hold_task_guard after update on public.roadmap_tasks for each row when (new.done is true) execute function ga_private.rm_hold_task_guard();",'triggers'],
   ['extra trigger',"create trigger c3c_unreviewed before insert on public.roadmap_tasks for each row execute function ga_private.rm_hold_task_guard();",'triggers'],
   ['R019 disabled',"alter table public.akatsuki_requests disable trigger akatsuki_audio_enqueue;",'triggers']
  ]],
  ['routine and effective-role authority',[
   ['PUBLIC helper execution',"grant execute on function ga_private.rm_hold_lock(uuid) to public;",'functions'],
   // Non-superuser postgres requires the prospective owner to have CREATE on
   // the schema. That temporary grant is itself part of this denied catalog.
   ['guard owner/config/execution authority',"grant create on schema ga_private to authenticated;alter function ga_private.rm_hold_task_guard() owner to authenticated;alter function ga_private.rm_hold_task_guard() set search_path=public;alter function ga_private.rm_hold_task_guard() security invoker;",['schemas','functions']],
   ['helper body drift',"do $drift$ declare p pg_proc;begin select * into p from pg_proc where oid='ga_private.rm_hold_lock(uuid)'::regprocedure;execute replace(pg_get_functiondef(p.oid),p.prosrc,p.prosrc||E'\\n-- C3C unreviewed body');end $drift$;",'functions'],
   // Supabase postgres can itself inherit authenticated. Granting postgres
   // back to authenticated would make a membership cycle, not a valid drift
   // case. Use a fresh disposable NOLOGIN role and prove inherited authority.
   ['unreviewed role and inherited helper authority',"create role rm_c3c_unreviewed nologin;grant execute on function ga_private.rm_hold_lock(uuid) to rm_c3c_unreviewed;grant rm_c3c_unreviewed to authenticated;do $membership$ begin if not pg_has_role('authenticated','rm_c3c_unreviewed','MEMBER') or not has_function_privilege('authenticated','ga_private.rm_hold_lock(uuid)','EXECUTE') then raise exception 'C3C inherited authority negative was not established';end if;end $membership$;",['roles','memberships','functions']]
  ]],
  ['relations, column grants, policies and exact foreign keys',[
   ['hidden column privilege',"grant select(before_image) on ga_private.rm_recovery_hold_decisions to authenticated;do $column$ begin if has_table_privilege('authenticated','ga_private.rm_recovery_hold_decisions','SELECT') or not has_column_privilege('authenticated','ga_private.rm_recovery_hold_decisions','before_image','SELECT') then raise exception 'C3C did not create a column-only negative';end if;end $column$;",'columns'],
   ['private RLS and policy drift',"alter table ga_private.rm_recovery_hold_decisions disable row level security;create policy c3c_unreviewed on ga_private.rm_recovery_hold_decisions for select to authenticated using (true);",['relations','policies']],
   ['missing receipt relation',"drop table ga_private.roadmap_log_receipts cascade;",'relations'],
   ['duplicate composite FK','alter table '+fkTable+' add constraint c3c_duplicate foreign key(comparison_id,auth_user_id) references public.roadmap_comparisons(id,user_id) on delete cascade;','constraints'],
   ['changed composite FK','alter table '+fkTable+' drop constraint '+fkName+';alter table '+fkTable+' add constraint '+fkName+' foreign key(comparison_id,auth_user_id) references public.roadmap_comparisons(id,user_id) on delete restrict;','constraints'],
   ['unexpected incoming FK','create table ga_private.c3c_unreviewed_reference(id uuid references public.roadmap_tasks(id));',['relations','constraints']]
  ]]
 ];
 let negatives=0;
 for(const [group,cases] of negativeGroups)await check('C3C catalog qualification refuses '+group+' drift and restores exact evidence',async()=>{
  for(const [label,mutation,expectedSection] of cases){
   // One connection-bound transaction per mutation. No application call is
   // made while authority/guards are weakened. ROLLBACK precedes comparison.
   const changed=await snapshot(mutation),assessment=assess(referenceCatalog,changed);
   assert.equal(assessment.disposableCatalogReady,false,label+' was incorrectly qualified');
   assert.equal(assessment.productionQualified,false);
   for(const section of Array.isArray(expectedSection)?expectedSection:[expectedSection])
    assert.ok(assessment.changed.includes(section),label+' did not change '+section);
   const restored=assess(referenceCatalog,await snapshot());
   assert.equal(restored.disposableCatalogReady,true,label+' rollback left catalog drift: '+restored.changed.join(','));
   assert.equal(await evidence(),rowsBefore,label+' changed rows, receipts or shared sequence');
   assert.equal(await retained(),retainedBefore,label+' changed hold/replay evidence');
   negatives++;
  }
 });
 const assertCurrent=async()=>{
  const current=await snapshot();assertC3cIdentityCatalog(current.functions);
  const assessment=assess(referenceCatalog,current);
  assert.equal(assessment.disposableCatalogReady,true,'C3C final catalog drift: '+assessment.changed.join(','));
  return assessment;
 };
 return {...counts,negativeCases:negatives,catalogDigest:hash(referenceCatalog),assertCurrent,
  disposableCatalogReady:true,productionQualified:false};
}
