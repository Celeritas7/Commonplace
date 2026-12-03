// Disposable E rehearsal only. This is not an operator tool for a hosted DB.
// No functions, tables, grants or other persistent database objects are made.
// The deliberately broad NOWAIT locks protect this complete synthetic snapshot;
// they are not a proposed production locking or deployment strategy.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {validatePilotManifest,validatePilotSelection,MAX_EVIDENCE_BYTES} from './rm-a4d2e-pilot-manifest.mjs';

const lit=value=>"'"+String(value).replaceAll("'","''")+"'";
const json=value=>lit(JSON.stringify(value))+'::jsonb';
const sha=value=>createHash('sha256').update(value,'utf8').digest('hex');
const captureMarker='RM_E_CAPTURE:';
const transactionMarker='RM_E_TRANSACTION:';
const ledger='ga_private.rm_recovery_hold_decisions';

// Exact bodies from the unchanged C1 prototype, git blob
// 83064b758bd81eb1c73e1b21a8efcca279d8d3e9. UTC task digests remain server-made.
export const pilotOperatorBodyPins=Object.freeze({
 'ga_private.rm_hold_digest(public.roadmap_tasks)':'e2c013d095262ff475c6e2e5f46efe68269e92a8d4c67be138859d84f97b8e1a',
 'ga_private.rm_hold_lock(uuid)':'b2784bae77b74825063176017346f76814c4d5a6b86201f3471e4fa2128ae9e7',
 'ga_private.rm_hold_preserve(uuid,uuid,uuid,text,text)':'2b71bcc50c269d4b94bc6f09c75dc099c99a274989db61030ac4fb146809cfd2',
 'ga_private.rm_hold_release(uuid,uuid,uuid,uuid,text,text)':'bb6f9a8c2423160ec8bb903924cdc36cad9d75b9d3d3127a70f4dbcfb623d9e1'
});

function dollar(body){
 let n=0,tag;
 do{tag='$rm_e_'+n+++'$'}while(body.includes(tag));
 return tag+body+tag;
}
function result(output,marker){
 const lines=output.split('\n').filter(line=>line.startsWith(marker));
 assert.equal(lines.length,1,'Expected exactly one complete E evidence result');
 return JSON.parse(lines[0].slice(marker.length));
}

// Authority metadata excludes mutable planner/storage statistics. Body hashes
// cover every public/private routine and the two Auth claim readers. All role
// and membership metadata is retained, without reading auth.users secrets.
const catalogSql=`
 with schemas as (select * from pg_namespace where nspname in ('public','ga_private')),
 rels as (select c.*,n.nspname from pg_class c join schemas n on n.oid=c.relnamespace),
 funcs as (select p.*,n.nspname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where n.nspname in ('public','ga_private') or n.nspname='auth' and p.proname in ('uid','jwt'))
 select jsonb_build_object(
  'schemas',(select coalesce(jsonb_agg(to_jsonb(s) order by nspname),'[]') from schemas s),
  'relations',(select coalesce(jsonb_agg(jsonb_build_object('oid',oid,'schema',nspname,'name',relname,
    'kind',relkind,'owner',relowner,'acl',relacl,'rls',relrowsecurity,'force_rls',relforcerowsecurity,
    'persistence',relpersistence,'options',reloptions,'replica_identity',relreplident,
    'partition',relispartition,'rowtype',reltype,'access_method',relam)
    order by nspname,relname),'[]') from rels),
  'columns',(select coalesce(jsonb_agg(to_jsonb(a) order by a.attrelid,a.attnum),'[]')
    from pg_attribute a join rels c on c.oid=a.attrelid where a.attnum>0),
  'defaults',(select coalesce(jsonb_agg(jsonb_build_object('oid',a.oid,'relation',a.adrelid,
    'number',a.adnum,'definition',pg_get_expr(a.adbin,a.adrelid)) order by a.adrelid,a.adnum),'[]')
    from pg_attrdef a join rels c on c.oid=a.adrelid),
  'constraints',(select coalesce(jsonb_agg(to_jsonb(k)||jsonb_build_object('definition',pg_get_constraintdef(k.oid)) order by k.oid),'[]')
    from pg_constraint k where k.conrelid in(select oid from rels) or k.confrelid in(select oid from rels)),
  'indexes',(select coalesce(jsonb_agg(to_jsonb(i)||jsonb_build_object('definition',pg_get_indexdef(i.indexrelid)) order by i.indexrelid),'[]')
    from pg_index i where i.indrelid in(select oid from rels)),
  'triggers',(select coalesce(jsonb_agg(to_jsonb(t)||jsonb_build_object('definition',pg_get_triggerdef(t.oid)) order by t.oid),'[]')
    from pg_trigger t where t.tgrelid in(select oid from rels)),
  'policies',(select coalesce(jsonb_agg(to_jsonb(p) order by p.oid),'[]')
    from pg_policy p where p.polrelid in(select oid from rels)),
  'rewrites',(select coalesce(jsonb_agg(to_jsonb(r)||jsonb_build_object('definition',pg_get_ruledef(r.oid)) order by r.oid),'[]')
    from pg_rewrite r where r.ev_class in(select oid from rels)),
  'inheritance',(select coalesce(jsonb_agg(to_jsonb(i) order by inhrelid,inhseqno),'[]')
    from pg_inherits i where inhrelid in(select oid from rels) or inhparent in(select oid from rels)),
  'sequence_definitions',(select coalesce(jsonb_agg((to_jsonb(s)-'seqstart'-'seqincrement'-'seqmax'-'seqmin'-'seqcache')||
    jsonb_build_object('seqstart',seqstart::text,'seqincrement',seqincrement::text,'seqmax',seqmax::text,
      'seqmin',seqmin::text,'seqcache',seqcache::text) order by seqrelid),'[]')
    from pg_sequence s where seqrelid in(select oid from rels)),
  'functions',(select coalesce(jsonb_agg((to_jsonb(p)-'prosrc'-'probin')||jsonb_build_object(
    'signature',p.oid::regprocedure::text,'body_sha256',encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),
    'binary_sha256',encode(sha256(convert_to(p.probin,'UTF8')),'hex')) order by p.oid),'[]') from funcs p),
  'roles',(select coalesce(jsonb_agg(to_jsonb(r)-'rolpassword' order by oid),'[]') from pg_roles r),
  'memberships',(select coalesce(jsonb_agg(to_jsonb(m) order by roleid,member,grantor),'[]') from pg_auth_members m),
  'default_acls',(select coalesce(jsonb_agg(to_jsonb(d) order by d.oid),'[]') from pg_default_acl d)
 ) into v_catalog;
`;

const declarations=`
 v_owner uuid;
 v_candidate public.roadmap_tasks;
 v_anchor public.roadmap_tasks;
 v_link public.akatsuki_links;
 v_event public.akatsuki_requests;
 v_identity jsonb;
 v_projection jsonb;
 v_rows jsonb;
 v_sequences jsonb;
 v_catalog jsonb;
 v_snapshot jsonb;
 v_value jsonb;
 v_relation record;
 v_pin record;
 v_routine pg_proc;
 v_replay jsonb;
`;

// Callers must explicitly supply the same synthetic marker as the C3C runner.
// A complete transaction is submitted in one sql() call; no lock is carried
// between connections or borrowed from an earlier capture.
const lockSql=`
 if current_user<>'postgres' or session_user<>'postgres'
  or current_setting('server_version_num')::int/10000<>17
  or current_setting('rm_a4d2c.fixture',true) is distinct from 'synthetic-only'
  or current_setting('transaction_isolation')<>'read committed'
 then raise exception 'RM_E_DISPOSABLE_OPERATOR_REQUIRED' using errcode='42501';end if;
 v_owner:=(v_selection->>'ownerId')::uuid;
 select jsonb_build_object('id',id,'confirmed',true,'anonymous',false) into v_identity
  from auth.users where id=v_owner and email_confirmed_at is not null and is_anonymous is false for share;
 if not found then raise exception 'RM_E_CURRENT_IDENTITY_REQUIRED' using errcode='42501';end if;
 perform 1 from ga_private.roadmap_control where id for share;
 if not found then raise exception 'RM_E_CONTROL_REQUIRED' using errcode='40001';end if;
 for v_pin in select * from (values
 ${Object.entries(pilotOperatorBodyPins).map(([signature,digest])=>'('+lit(signature)+','+lit(digest)+')').join(',\n ')}
 ) p(signature,digest) loop
  select * into v_routine from pg_proc where oid=to_regprocedure(v_pin.signature);
  if not found or pg_get_userbyid(v_routine.proowner)<>'postgres' or v_routine.prosecdef
   or encode(sha256(convert_to(v_routine.prosrc,'UTF8')),'hex') is distinct from v_pin.digest
   or v_routine.proconfig is distinct from (case when v_pin.signature in
     ('ga_private.rm_hold_digest(public.roadmap_tasks)','ga_private.rm_hold_preserve(uuid,uuid,uuid,text,text)')
     then array['search_path=""','TimeZone=UTC'] else array['search_path=""'] end)
   or exists(select from aclexplode(coalesce(v_routine.proacl,acldefault('f',v_routine.proowner))) a
     where a.grantee<>v_routine.proowner)
   or exists(select from pg_roles r where r.rolname in ('anon','authenticated','service_role')
     and has_function_privilege(r.oid,v_routine.oid,'EXECUTE'))
  then raise exception 'RM_E_EXACT_OPERATOR_REQUIRED' using errcode='42501';end if;
 end loop;
 perform ga_private.rm_hold_lock(v_owner);
 begin
  for v_relation in select n.nspname,c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname in ('public','ga_private') and c.relkind in ('r','p') order by n.nspname,c.relname loop
   execute format('lock table only %I.%I in share row exclusive mode nowait',v_relation.nspname,v_relation.relname);
  end loop;
 exception when lock_not_available then
  raise exception 'RM_E_RETRY_COMPLETE_SNAPSHOT' using errcode='40001';
 end;
 if exists(select from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname in ('public','ga_private') and c.relkind in ('f','m'))
 then raise exception 'RM_E_STORED_RELATION_UNREVIEWED' using errcode='42501';end if;

 if ga_private.rm_hold_c2_unknown_fk()
  or (select count(*) from jsonb_array_elements(ga_private.rm_hold_c2_catalog()) e
      where e->>'present'='true' and e->>'row_guard'='true' and e->>'truncate_guard'='true')<>19
  or (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where n.nspname='ga_private' and p.proname like 'rm_hold_%')<>42
  or (select count(*) from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace
      where n.nspname in ('public','ga_private') and not t.tgisinternal and t.tgname like '%rm_hold%')<>88
 then raise exception 'RM_E_COMPLETE_C3C_REQUIRED' using errcode='42501';end if;
 v_replay:=ga_private.rm_hold_c3b3_catalog();
 if v_replay->>'routine_count'<>'24' or v_replay->>'preserved'<>'true' or v_replay->>'intact'<>'true'
 then raise exception 'RM_E_COMPLETE_C3C_REQUIRED' using errcode='42501';end if;
 perform set_config('request.jwt.claim.sub',v_owner::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',v_owner,'role','authenticated','is_anonymous',false)::text,true);
`;

// Repeated verbatim before and after the single permitted ledger operation.
// Rows are canonical PostgreSQL jsonb text, not a JS reconstruction of numbers
// or timestamps. ONLY avoids counting inherited rows twice.
const snapshotSql=`
 select * into v_candidate from public.roadmap_tasks where id=(v_selection->>'candidateId')::uuid and user_id=v_owner for update;
 if not found or v_candidate.kind is distinct from 'task'
  or not(coalesce(v_candidate.tags,'{}')&&array['wf','orphaned','wf-orphan'])
  or v_candidate.done is distinct from false or v_candidate.streak is distinct from 0 or v_candidate.streak_day is not null
 then raise exception 'RM_E_EXACT_CANDIDATE_REQUIRED' using errcode='40001';end if;
 select * into v_anchor from public.roadmap_tasks where id=(v_selection->>'anchorTaskId')::uuid and user_id=v_owner for share;
 if not found or v_anchor.id=v_candidate.id or v_anchor.kind is distinct from 'task' or not('wf'=any(coalesce(v_anchor.tags,'{}')))
 then raise exception 'RM_E_EXACT_ANCHOR_REQUIRED' using errcode='40001';end if;
 select * into v_link from public.akatsuki_links where id=(v_selection->>'linkId')::uuid and user_id=v_owner for share;
 if not found or v_link.a_app is distinct from 'wf' or v_link.b_app is distinct from 'rm'
  or v_link.kind is distinct from 'task.upsert' or v_link.source is distinct from 'wf'
  or v_link.a_addr is distinct from v_selection->'sourceAddress'
  or v_link.b_addr is distinct from jsonb_build_object('id',v_anchor.id)
  or v_link.seq is distinct from (v_selection->>'eventSequence')::bigint or v_link.orphaned_at is not null
  or (select count(*) from public.akatsuki_links where user_id=v_owner and a_app='wf' and b_app='rm'
      and a_addr=v_selection->'sourceAddress')<>1
  or (select count(*) from public.akatsuki_links where user_id=v_owner and a_app='wf' and b_app='rm'
      and b_addr=jsonb_build_object('id',v_anchor.id))<>1
 then raise exception 'RM_E_EXACT_LINK_REQUIRED' using errcode='40001';end if;
 select * into v_event from public.akatsuki_requests where seq=(v_selection->>'eventSequence')::bigint and user_id=v_owner for share;
 if not found or v_event.from_app is distinct from 'wf' or v_event.to_app is distinct from 'rm'
  or v_event.kind is distinct from 'task.upsert' or v_event.status is distinct from 'delivered'
  or v_event.src_addr is distinct from v_selection->'sourceAddress' or v_event.src_clock is distinct from v_link.a_clock
  or v_event.reply is not null or v_event.reply_seq is not null or v_event.error is not null or v_event.delivered_at is null
  or v_event.delivered_at<v_event.created_at or jsonb_typeof(v_event.payload) is distinct from 'object'
  or v_event.payload?'deleted' or (v_event.payload?'del' and v_event.payload->'del' is distinct from 'false'::jsonb)
 then raise exception 'RM_E_EXACT_EVENT_REQUIRED' using errcode='40001';end if;
 if exists(select from ga_private.roadmap_mirror_pairs where task_id=v_candidate.id)
  or exists(select from public.akatsuki_links where
    a_app='rm' and ga_private.rm_hold_c2_uuid(a_addr->>'id')=v_candidate.id
    or b_app='rm' and ga_private.rm_hold_c2_uuid(b_addr->>'id')=v_candidate.id)
  or not ga_private.rm_hold_direct_evidence_clear(v_candidate.id)
 then raise exception 'RM_E_CANDIDATE_DEPENDENCY_CONFLICT' using errcode='40001';end if;
 v_projection:=public.ga_roadmap_recovery_hold_projection();
 if v_projection->>'owner_id' is distinct from v_owner::text or v_projection->'qualified' is distinct from 'false'::jsonb
 then raise exception 'RM_E_UNQUALIFIED_OWNER_PROJECTION_REQUIRED' using errcode='42501';end if;
 v_rows:='{}';v_sequences:='{}';
 for v_relation in select n.nspname,c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname in ('public','ga_private') and c.relkind in ('r','p') order by n.nspname,c.relname loop
  execute format('select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text collate "C"),''[]''::jsonb) from only %I.%I r',
    v_relation.nspname,v_relation.relname) into v_value;
  v_rows:=v_rows||jsonb_build_object(v_relation.nspname||'.'||v_relation.relname,v_value);
 end loop;
 for v_relation in select n.nspname,c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname in ('public','ga_private') and c.relkind='S' order by n.nspname,c.relname loop
  execute format('select jsonb_build_object(''last_value'',last_value::text,''is_called'',is_called) from %I.%I',
    v_relation.nspname,v_relation.relname) into v_value;
  v_sequences:=v_sequences||jsonb_build_object(v_relation.nspname||'.'||v_relation.relname,v_value);
 end loop;
 ${catalogSql}
 v_snapshot:=jsonb_build_object('selection',v_selection,'identity',v_identity,
  'candidate',jsonb_build_object('row',to_jsonb(v_candidate),'digest',ga_private.rm_hold_digest(v_candidate)),
  'anchor',jsonb_build_object('task',to_jsonb(v_anchor),'link',to_jsonb(v_link),'event',to_jsonb(v_event),'verified',true),
  'dependenciesClear',true,'projection',v_projection,'rows',v_rows,'sequences',v_sequences,'catalog',v_catalog);
 if octet_length(v_snapshot::text)>${MAX_EVIDENCE_BYTES}
 then raise exception 'RM_E_SNAPSHOT_TOO_LARGE' using errcode='54000';end if;
`;

function transaction(body,readback,{commit=false}={}){
 assert.equal(typeof commit,'boolean','Explicit Boolean commit option required');
 return `-- RM-A4D2E DISPOSABLE ONLY: never use on a hosted database.\n`+
  `begin;\nset local standard_conforming_strings=on;\nset local search_path='';\nset local timezone='UTC';\n`+
  `set local statement_timeout='30s';\nset local lock_timeout='3s';\n`+
  'do '+dollar(body)+';\n'+readback+'\n'+(commit?'commit;':'rollback;');
}

export async function capturePilotEvidence({sql,selection}){
 const exact=validatePilotSelection(selection);
 const body='\ndeclare\n v_selection jsonb:='+json(exact)+';\n'+declarations+'\nbegin\n'+lockSql+snapshotSql+
  "perform set_config('rm_a4d2e.capture',v_snapshot::text,true);\nend\n";
 const readback="select '"+captureMarker+"'||jsonb_build_object('coverage','complete-disposable-reviewed-schemas',"+
  "'canonicalText',current_setting('rm_a4d2e.capture'),'sha256',encode(sha256(convert_to(current_setting('rm_a4d2e.capture'),'UTF8')),'hex'))::text;";
 const evidence=result(await sql(transaction(body,readback)),captureMarker);
 assert.equal(evidence.coverage,'complete-disposable-reviewed-schemas');
 assert.equal(typeof evidence.canonicalText,'string');
 assert.ok(Buffer.byteLength(evidence.canonicalText,'utf8')<=MAX_EVIDENCE_BYTES);
 assert.equal(evidence.sha256,sha(evidence.canonicalText),'E capture was truncated or changed in transport');
 return Object.freeze(evidence);
}

export function renderPilotTransaction(input,{commit=false}={}){
 const {manifest}=validatePilotManifest(input,{scope:'disposable'});
 assert.equal(manifest.scope,'disposable','Private-scope evidence cannot become executable SQL');
 assert.equal(manifest.evidence.coverage,'complete-disposable-reviewed-schemas');
 const {selection,action,evidence}=manifest;
 const preserve=action.kind==='preserve',expectedState=preserve?'held':'unresolved';
 const operation=preserve?
  'perform ga_private.rm_hold_preserve(v_owner,v_candidate.id,'+lit(action.decisionId)+'::uuid,v_before#>>\'{candidate,digest}\','+lit(action.reviewRef)+');':
  'perform ga_private.rm_hold_release(v_owner,v_candidate.id,'+lit(action.decisionId)+'::uuid,'+lit(action.releaseId)+'::uuid,v_before#>>\'{candidate,digest}\','+lit(action.reviewRef)+');';
 const ledgerDelta=preserve?`
 v_expected_row:=jsonb_build_object('decision_id',${lit(action.decisionId)}::uuid,'owner_id',v_owner,'task_id',v_candidate.id,
  'row_digest',v_before#>>'{candidate,digest}','before_image',v_before#>'{candidate,row}',
  'review_ref',${lit(action.reviewRef)},'held_at',transaction_timestamp(),'release_id',null,'release_ref',null,'released_at',null);
 select coalesce(jsonb_agg(r.value order by r.value::text collate "C"),'[]') into v_expected_ledger
  from (select value from jsonb_array_elements(v_before->'rows'->${lit(ledger)})
    union all select v_expected_row) r;
 `:`
 select value into v_prior_decision from jsonb_array_elements(v_before->'rows'->${lit(ledger)})
  where value->>'decision_id'=${lit(action.decisionId)};
 if v_prior_decision is null then raise exception 'RM_E_EXACT_HOLD_REQUIRED' using errcode='40001';end if;
 v_expected_row:=v_prior_decision||jsonb_build_object('release_id',${lit(action.releaseId)}::uuid,
  'release_ref',${lit(action.reviewRef)},'released_at',transaction_timestamp());
 select coalesce(jsonb_agg(r.value order by r.value::text collate "C"),'[]') into v_expected_ledger
  from (select case when value->>'decision_id'=${lit(action.decisionId)} then v_expected_row else value end value
    from jsonb_array_elements(v_before->'rows'->${lit(ledger)})) r;
 `;
 const body='\ndeclare\n v_selection jsonb:='+json(selection)+';\n v_expected_text text:='+lit(evidence.canonicalText)+';\n'+
  'v_before jsonb;v_expected_ledger jsonb;v_expected_row jsonb;v_prior_decision jsonb;v_expected_records jsonb;v_expected_projection jsonb;\n'+
  declarations+'\nbegin\n'+lockSql+snapshotSql+`
 if v_snapshot::text is distinct from v_expected_text
  or encode(sha256(convert_to(v_snapshot::text,'UTF8')),'hex') is distinct from ${lit(evidence.sha256)}
 then raise exception 'RM_E_MANIFEST_STALE' using errcode='40001';end if;
 v_before:=v_snapshot;
 ${operation}
 ${snapshotSql}
 if (v_snapshot-'rows'-'projection') is distinct from (v_before-'rows'-'projection')
  or ((v_snapshot->'rows')-${lit(ledger)}) is distinct from ((v_before->'rows')-${lit(ledger)})
 then raise exception 'RM_E_UNEXPECTED_DATABASE_DELTA' using errcode='40001';end if;
 ${ledgerDelta}
 if v_snapshot->'rows'->${lit(ledger)} is distinct from v_expected_ledger
 then raise exception 'RM_E_UNEXPECTED_HOLD_DELTA' using errcode='40001';end if;
 select coalesce(jsonb_agg(case when r->>'task_id'=v_candidate.id::text
   then jsonb_set(r,'{state}',to_jsonb(${lit(expectedState)}::text)) else r end order by r->>'task_id'),'[]')
  into v_expected_records from jsonb_array_elements(v_before#>'{projection,records}') r;
 v_expected_projection:=(v_before->'projection')||jsonb_build_object('records',v_expected_records,
  'revision',encode(sha256(convert_to(v_expected_records::text,'UTF8')),'hex'));
 if v_snapshot->'projection' is distinct from v_expected_projection
 then raise exception 'RM_E_UNEXPECTED_PROJECTION_DELTA' using errcode='40001';end if;
 perform set_config('rm_a4d2e.result',jsonb_build_object('phase','RM-A4D2E','scope','disposable',
  'action',${lit(action.kind)},'committed',${commit?'true':'false'},'candidateId',v_candidate.id,
  'decisionId',${lit(action.decisionId)}::uuid,'releaseId',${action.releaseId?lit(action.releaseId)+'::uuid':'null'},
  'before_sha256',encode(sha256(convert_to(v_before::text,'UTF8')),'hex'),
  'after_sha256',encode(sha256(convert_to(v_snapshot::text,'UTF8')),'hex'),
  'changedRelation',${lit(ledger)},'productionQualified',false,'projectionQualified',false)::text,true);
 end\n`;
 return transaction(body,"select '"+transactionMarker+"'||current_setting('rm_a4d2e.result');",{commit});
}

export function parsePilotTransactionResult(output){return result(output,transactionMarker)}
