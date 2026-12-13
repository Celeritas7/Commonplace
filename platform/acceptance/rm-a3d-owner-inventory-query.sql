-- RM-A3D owner-wide unlinked mirror review. SELECT only; never a migration.
-- Exact original pair and expected inventory count are supplied privately.
-- No titles, payloads, or inferred title/parent matches are returned.
with supplied as (
 select $1::jsonb j
), validated as materialized (
 select j from supplied
 where current_user='postgres'
 and current_setting('transaction_read_only')='on'
 and current_setting('transaction_isolation') in ('repeatable read','serializable')
 and jsonb_typeof(j)='object'
 and j ?& array['owner_id','link_id','linked_task_id','other_task_id','source_seq','address','expected_count']
 and j-array['owner_id','link_id','linked_task_id','other_task_id','source_seq','address','expected_count']='{}'::jsonb
 and (j->>'owner_id')~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 and (j->>'link_id')~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 and (j->>'linked_task_id')~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 and (j->>'other_task_id')~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 and j->>'linked_task_id'<>j->>'other_task_id'
 and jsonb_typeof(j->'expected_count')='number' and (j->>'expected_count')~'^[1-9][0-9]{0,2}$'
 and jsonb_typeof(j->'source_seq')='number'
 and (j->>'source_seq')~'^[1-9][0-9]{0,15}$'
 and jsonb_typeof(j->'address')='object' and octet_length((j->'address')::text)<=4096
 and jsonb_typeof(j->'address'->'board_id')='string' and (j->'address'->>'board_id')~'[^[:space:]]'
 and jsonb_typeof(j->'address'->'item_key')='string' and (j->'address'->>'item_key')~'[^[:space:]]'
 and jsonb_typeof(j->'address'->'sub_id')='string' and (j->'address'->>'sub_id')~'[^[:space:]]'
), typed as materialized (
 select j,(j->>'owner_id')::uuid owner_id,(j->>'link_id')::uuid link_id,
 (j->>'linked_task_id')::uuid linked_id,(j->>'other_task_id')::uuid other_id,
 (j->>'source_seq')::bigint source_seq,j->'address' address
 from validated
), p as materialized (
 select t.*,
  '['||to_json(t.address->>'board_id')::text||','||to_json(t.address->>'item_key')::text||','||to_json(t.address->>'sub_id')::text||']' wf_reminder_id,
  (t.address->>'board_id')||'/'||(t.address->>'item_key')||'/'||(t.address->>'sub_id') tag_key
 from typed t where (t.j->>'expected_count')::int between 1 and 200 and t.source_seq between 1 and 9007199254740991
 and exists(select from auth.users u where u.id=t.owner_id and u.email_confirmed_at is not null and u.is_anonymous is false)
), anchor as materialized (
 select p.* from p
 join public.roadmap_tasks t on t.user_id=p.owner_id and t.id=p.linked_id
 join public.roadmap_tasks u on u.user_id=p.owner_id and u.id=p.other_id
 join public.akatsuki_links l on l.user_id=p.owner_id and l.id=p.link_id
 join public.akatsuki_requests q on q.user_id=p.owner_id and q.seq=p.source_seq
 where t.kind='task' and u.kind='task' and 'wf'=any(t.tags) and 'wf'=any(u.tags)
 and l.a_app='wf' and l.b_app='rm' and l.kind='task.upsert'
 and l.a_addr=p.address and l.b_addr=jsonb_build_object('id',p.linked_id)
 and l.seq=p.source_seq and l.orphaned_at is null
 and q.from_app='wf' and q.to_app='rm' and q.kind='task.upsert' and q.src_addr=p.address
 and l.a_clock is not distinct from q.src_clock and q.status='delivered'
 and q.reply is null and q.reply_seq is null and q.delivered_at is not null
 and jsonb_typeof(q.payload)='object' and not(q.payload?'deleted')
 and coalesce(q.payload->'del','false'::jsonb)='false'::jsonb
 and (jsonb_typeof(q.payload->'title')='string' or jsonb_typeof(q.payload->'t')='string')
 and (select count(*) from public.akatsuki_links x where x.user_id=p.owner_id and x.a_app='wf' and x.b_app='rm' and x.a_addr=p.address)=1
), route_links as materialized (
 select l.* from anchor a join public.akatsuki_links l on l.user_id=a.owner_id and l.a_app='wf' and l.b_app='rm' limit 5001
), route_events as materialized (
 select q.* from anchor a join public.akatsuki_requests q on q.user_id=a.owner_id
 and q.from_app='wf' and q.to_app='rm' and q.kind='task.upsert' limit 20001
), candidates as materialized (
 -- Exact same target-address predicate as RM-A3C, including all three tags.
 select t.* from anchor a join public.roadmap_tasks t on t.user_id=a.owner_id
 where coalesce(t.tags,'{}')&&array['wf','orphaned','wf-orphan']
 and not exists(select from route_links l where l.b_addr=jsonb_build_object('id',t.id))
 limit 201
), scope as materialized (
 select a.* from anchor a
 where (select count(*) from route_links)<=5000 and (select count(*) from route_events)<=20000
 and (select count(*) from candidates)=(a.j->>'expected_count')::int
 and exists(select from candidates c where c.id=a.other_id)
), roots as (
 select c.user_id owner_id,c.id::text side,c.id from candidates c join scope s on s.owner_id=c.user_id
), tasks as (
 select r.side,t.* from roots r join public.roadmap_tasks t on t.id=r.id and t.user_id=r.owner_id
), comparisons as (
 select t.side,c.* from tasks t join public.roadmap_comparisons c on c.task_id=t.id and c.user_id=t.user_id
), suggestions as (
 select t.side,s.* from tasks t join public.roadmap_suggestions s on s.rm_task_id=t.id and s.user_id=t.user_id
), reminder_roots as (
 select r.side,t.id,t.user_id from roots r join public.akatsuki_tasks t
 on t.user_id=r.owner_id and t.source_app='rm' and t.source_task_id='task:'||r.id::text
), target_links as (
 select r.side,l.* from roots r join public.akatsuki_links l on l.user_id=r.owner_id
 and ((l.b_app='rm' and l.b_addr->>'id'=r.id::text) or (l.a_app='rm' and l.a_addr->>'id'=r.id::text))

), wanted(side,kind) as (
 select r.side,k.kind from roots r cross join (values
 ('task'),('parent'),('direct_children'),('study_sessions'),('daily_logs'),('resources'),
 ('comparisons'),('comparison_items'),('suggestions'),('suggestion_answers'),('links'),('study_events'),
 ('reminder_tasks'),('reminder_occurrences'),('reminder_rules'),('reminder_conditions'),('reminder_history')) k(kind)

), observed(side,kind,row_image) as (
 select t.side,'task',to_jsonb(t)-'side' from tasks t
 union all select t.side,'parent',to_jsonb(x) from tasks t join public.roadmap_tasks x on x.id=t.parent_id and x.user_id=t.user_id
 union all select r.side,'direct_children',to_jsonb(x) from roots r join public.roadmap_tasks x on x.parent_id=r.id and x.user_id=r.owner_id
 union all select r.side,'study_sessions',to_jsonb(x) from roots r join public.roadmap_study_sessions x on x.task_id=r.id and x.user_id=r.owner_id
 union all select r.side,'daily_logs',to_jsonb(x) from roots r join public.roadmap_daily_logs x on x.task_id=r.id and x.user_id=r.owner_id
 union all select r.side,'resources',to_jsonb(x) from roots r join public.roadmap_task_resources x on x.task_id=r.id and x.user_id=r.owner_id
 union all select c.side,'comparisons',to_jsonb(c)-'side' from comparisons c
 union all select c.side,'comparison_items',to_jsonb(x) from comparisons c join public.roadmap_comparison_items x on x.comparison_id=c.id and x.user_id=c.user_id
 union all select s.side,'suggestions',to_jsonb(s)-'side' from suggestions s
 union all select s.side,'suggestion_answers',to_jsonb(x) from suggestions s join public.roadmap_suggestion_answers x on x.suggestion_id=s.id and x.user_id=s.user_id
 union all select l.side,'links',to_jsonb(l)-'side' from target_links l
 union all select r.side,'study_events',to_jsonb(q) from roots r join public.akatsuki_requests q on q.user_id=r.owner_id
  and q.to_app='rm' and q.kind='session.completed' and (q.payload->>'task_id'=r.id::text or q.payload->>'taskId'=r.id::text)
 union all select r.side,'reminder_tasks',to_jsonb(t) from reminder_roots r join public.akatsuki_tasks t on t.id=r.id and t.user_id=r.user_id
 union all select r.side,'reminder_occurrences',to_jsonb(t) from reminder_roots r join public.akatsuki_broadcasts t on t.task_id=r.id and t.user_id=r.user_id
 union all select r.side,'reminder_rules',to_jsonb(t) from reminder_roots r join public.akatsuki_broadcast_rules t on t.task_id=r.id and t.user_id=r.user_id
 union all select r.side,'reminder_conditions',to_jsonb(t) from reminder_roots r join public.akatsuki_task_conditions t on t.task_id=r.id and t.user_id=r.user_id
 union all select r.side,'reminder_history',to_jsonb(t) from reminder_roots r join public.akatsuki_task_events t on t.task_id=r.id and t.user_id=r.user_id
), hashes as (
 select side,kind,encode(sha256(convert_to(row_image::text,'UTF8')),'hex') h from observed
), buckets as (
 -- Hashes are fixed width, sorted, and retain duplicates. No titles, notes,
 -- payloads or URLs enter the report. An empty set has a real empty-set hash.
 select w.side,w.kind,count(h.h) row_count,
 encode(sha256(convert_to(coalesce(string_agg(h.h,'' order by h.h),''),'UTF8')),'hex') rows_sha256
 from wanted w left join hashes h on h.side=w.side and h.kind=w.kind group by w.side,w.kind

), owner_mismatches as (
 -- Only counts for foreign references, never foreign row images or IDs.
 select side,count(*) n from (
 select r.side from roots r join public.roadmap_tasks x on (x.id=r.id or x.parent_id=r.id) and x.user_id is distinct from r.owner_id
 union all select r.side from roots r join public.roadmap_study_sessions x on x.task_id=r.id and x.user_id is distinct from r.owner_id
 union all select r.side from roots r join public.roadmap_daily_logs x on x.task_id=r.id and x.user_id is distinct from r.owner_id
 union all select r.side from roots r join public.roadmap_task_resources x on x.task_id=r.id and x.user_id is distinct from r.owner_id
 union all select r.side from roots r join public.roadmap_comparisons x on x.task_id=r.id and x.user_id is distinct from r.owner_id
 union all select r.side from roots r join public.roadmap_suggestions x on x.rm_task_id=r.id and x.user_id is distinct from r.owner_id
 union all select c.side from comparisons c join public.roadmap_comparison_items x on x.comparison_id=c.id and x.user_id is distinct from c.user_id
 union all select s.side from suggestions s join public.roadmap_suggestion_answers x on x.suggestion_id=s.id and x.user_id is distinct from s.user_id
 union all select t.side from tasks t join public.roadmap_tasks x on x.id=t.parent_id and x.user_id is distinct from t.user_id
 union all select r.side from roots r join public.akatsuki_requests q on q.user_id is distinct from r.owner_id and q.to_app='rm' and q.kind='session.completed' and (q.payload->>'task_id'=r.id::text or q.payload->>'taskId'=r.id::text)
 union all select r.side from reminder_roots r join public.akatsuki_broadcasts t on t.task_id=r.id and t.user_id is distinct from r.user_id
 union all select r.side from reminder_roots r join public.akatsuki_broadcast_rules t on t.task_id=r.id and t.user_id is distinct from r.user_id
 union all select r.side from reminder_roots r join public.akatsuki_task_conditions t on t.task_id=r.id and t.user_id is distinct from r.user_id
 union all select r.side from reminder_roots r join public.akatsuki_task_events t on t.task_id=r.id and t.user_id is distinct from r.user_id
 ) x group by side
), fk_inventory as (
 select ns.nspname||'.'||c.relname source_table,nr.nspname||'.'||r.relname target_table,k.conname,
  array(select a.attname::text from unnest(k.conkey) with ordinality x(attnum,n)
   join pg_attribute a on a.attrelid=k.conrelid and a.attnum=x.attnum order by x.n) source_columns,
  array(select a.attname::text from unnest(k.confkey) with ordinality x(attnum,n)
   join pg_attribute a on a.attrelid=k.confrelid and a.attnum=x.attnum order by x.n) target_columns,
  pg_get_constraintdef(k.oid) definition,k.convalidated validated
 from pg_constraint k join pg_class c on c.oid=k.conrelid join pg_namespace ns on ns.oid=c.relnamespace
 join pg_class r on r.oid=k.confrelid join pg_namespace nr on nr.oid=r.relnamespace
 where k.contype='f' and k.confrelid in ('public.roadmap_tasks'::regclass,'public.roadmap_comparisons'::regclass,
 'public.roadmap_comparison_items'::regclass,'public.roadmap_suggestions'::regclass,'public.akatsuki_tasks'::regclass)
), fk_review as (
 select f.*,not (
  (target_table='public.roadmap_tasks' and target_columns in (array['id'],array['id','user_id'])
   and (source_table,source_columns) in (
    ('public.roadmap_tasks',array['parent_id']),('public.roadmap_tasks',array['parent_id','user_id']),
    ('public.roadmap_study_sessions',array['task_id']),('public.roadmap_study_sessions',array['task_id','user_id']),
    ('public.roadmap_daily_logs',array['task_id']),('public.roadmap_daily_logs',array['task_id','user_id']),
    ('public.roadmap_task_resources',array['task_id']),('public.roadmap_task_resources',array['task_id','user_id']),
    ('public.roadmap_comparisons',array['task_id']),('public.roadmap_comparisons',array['task_id','user_id']),
    ('public.roadmap_suggestions',array['rm_task_id']),('public.roadmap_suggestions',array['rm_task_id','user_id'])))
  or (target_table='public.roadmap_comparisons' and source_table='public.roadmap_comparison_items'
   and ((source_columns=array['comparison_id'] and target_columns=array['id'])
    or (source_columns=array['comparison_id','user_id'] and target_columns=array['id','user_id'])))
  or (target_table='public.roadmap_comparison_items' and source_table='public.roadmap_comparisons'
   and source_columns=array['chosen_item','id','user_id'] and target_columns=array['id','comparison_id','user_id'])
  or (target_table='public.akatsuki_tasks' and target_columns=array['user_id','id'] and source_columns=array['user_id','task_id']
   and source_table in ('public.akatsuki_broadcasts','public.akatsuki_broadcast_rules','public.akatsuki_task_conditions','public.akatsuki_task_events'))
 ) or not validated needs_review from fk_inventory f

), addresses as materialized (
 -- Legacy suggester stores the task ID and full address together. Native
 -- board='rm', malformed or oversized addresses cannot establish WF identity.
 select distinct s.side,s.task address from suggestions s
 where jsonb_typeof(s.task)='object' and octet_length(s.task::text)<=4096
 and s.task->>'board_id'<>'rm'
 and jsonb_typeof(s.task->'board_id')='string' and s.task->>'board_id'~'[^[:space:]]'
 and jsonb_typeof(s.task->'item_key')='string' and s.task->>'item_key'~'[^[:space:]]'
 and jsonb_typeof(s.task->'sub_id')='string' and s.task->>'sub_id'~'[^[:space:]]'
), limits_ok as materialized (
 select s.* from scope s
 where not exists(select from buckets where row_count>1000)
 and not exists(select from addresses group by side having count(*)>20)
 and (select count(*) from addresses)<=400
 and not exists(select from addresses a join route_links l on l.a_addr=a.address group by a.side,a.address having count(*)>20)
), source_facts as (
 select a.side,a.address,
 encode(sha256(convert_to(a.address::text,'UTF8')),'hex') address_sha256,
 (select count(*) from suggestions s where s.side=a.side and s.task=a.address) suggestion_count,
 (select count(*) from route_events q where q.src_addr=a.address) events,
 (select count(*) from route_events q where q.src_addr=a.address and q.status='delivered' and q.delivered_at is not null and q.reply is null and q.reply_seq is null) delivered,
 (select count(*) from route_events q where q.src_addr=a.address and q.status='pending') pending,
 (select count(*) from route_events q where q.src_addr=a.address and q.payload->'del'='true'::jsonb) deletion_events,
 (select count(*) from route_events q where q.src_addr=a.address and (jsonb_typeof(q.payload) is distinct from 'object' or q.payload?'deleted' or (q.payload?'del' and jsonb_typeof(q.payload->'del') is distinct from 'boolean'))) malformed_events,
 (select count(*) from route_links l where l.a_addr=a.address) links,
 (select count(*) from route_links l where l.a_addr=a.address and l.orphaned_at is not null) orphaned_links,
 (select count(*) from route_links l where l.a_addr=a.address and not exists(
   select from public.roadmap_tasks t where t.user_id=p.owner_id and l.b_addr=jsonb_build_object('id',t.id)
   and t.kind='task' and 'wf'=any(t.tags))) missing_or_invalid_targets,
 (select count(*) from route_links l join route_events q on q.seq=l.seq and q.src_addr=l.a_addr
   join public.roadmap_tasks t on t.user_id=p.owner_id and l.b_addr=jsonb_build_object('id',t.id)
   where l.a_addr=a.address and t.id::text<>a.side and t.kind='task' and 'wf'=any(t.tags)
   and l.kind='task.upsert' and l.seq between 1 and 9007199254740991 and l.orphaned_at is null and q.status='delivered' and q.delivered_at is not null
   and q.reply is null and q.reply_seq is null and l.a_clock is not distinct from q.src_clock
   and jsonb_typeof(q.payload)='object' and not(q.payload?'deleted')
   and coalesce(q.payload->'del','false'::jsonb)='false'::jsonb
   and (jsonb_typeof(q.payload->'title')='string' or jsonb_typeof(q.payload->'t')='string')
   and not exists(select from route_events newer where newer.src_addr=a.address and newer.seq>l.seq)
   and not exists(select from route_links other where other.id<>l.id and other.b_addr=l.b_addr)) coherent_peer_links,
 (select count(*) from route_events q where q.src_addr<>a.address and q.src_addr->'board_id'=a.address->'board_id'
   and q.src_addr->'item_key'=a.address->'item_key' and q.src_addr->'sub_id'=a.address->'sub_id')+
 (select count(*) from route_links l where l.a_addr<>a.address and l.a_addr->'board_id'=a.address->'board_id'
   and l.a_addr->'item_key'=a.address->'item_key' and l.a_addr->'sub_id'=a.address->'sub_id') tuple_variants,
 (select coalesce(jsonb_agg(jsonb_build_object('link_id',l.id,'sequence',case when l.seq between 1 and 9007199254740991 then l.seq end,'sequence_text',l.seq::text,'orphaned',l.orphaned_at is not null,
   'owned_target_id',(select t.id from public.roadmap_tasks t where t.user_id=p.owner_id and l.b_addr=jsonb_build_object('id',t.id))) order by l.id),'[]')
   from route_links l where l.a_addr=a.address) link_evidence,
 (select count(*) from public.akatsuki_state st where st.user_id=p.owner_id and st.doc='task_tags' and st.path='rm'
   and st.item_key=(a.address->>'board_id')||'/'||(a.address->>'item_key')||'/'||(a.address->>'sub_id')) shared_tag_lookup_count,
 (select count(*) from public.akatsuki_state st where st.user_id=p.owner_id and st.doc='roadmap_now' and st.path='suggestion'
   and st.item_key='' and st.value->'task'=a.address) shared_suggestion_count,
 (select count(*) from public.akatsuki_requests q where q.user_id=p.owner_id and q.from_app='rm' and q.to_app='wf'
   and q.kind in ('task.done','task.skipped') and q.src_addr=a.address) shared_completion_count,
 (select count(*) from public.akatsuki_tasks t where t.user_id=p.owner_id and t.source_app='wf'
   and t.source_task_id='['||to_json(a.address->>'board_id')::text||','||to_json(a.address->>'item_key')::text||','||to_json(a.address->>'sub_id')::text||']') shared_reminder_count
 from addresses a join limits_ok p on true
), per_task as (
 select t.side,t.id,t.kind,t.done,t.created_at,t.updated_at,
 'wf'=any(coalesce(t.tags,'{}')) wf_tag,
 coalesce(t.tags,'{}')&&array['orphaned','wf-orphan'] orphan_tag,
 'parked'=any(coalesce(t.tags,'{}')) parked_tag,
 t.id=p.other_id original_review_candidate,
 (select count(*) from addresses a where a.side=t.side) address_count,
 (select count(*) from suggestions s where s.side=t.side and not exists(select from addresses a where a.side=s.side and a.address=s.task)) invalid_or_native_suggestions,
 (select count(*) from target_links l where l.side=t.side) other_target_links,
 (select count(*) from public.akatsuki_links l where l.user_id is distinct from p.owner_id and
   ((l.a_app='rm' and l.a_addr->>'id'=t.id::text) or(l.b_app='rm' and l.b_addr->>'id'=t.id::text))) foreign_target_links,
 coalesce((select n from owner_mismatches m where m.side=t.side),0) foreign_dependency_count,
 (select coalesce(sum(row_count),0) from buckets b where b.side=t.side and b.kind not in ('task','parent','links')) dependent_history_count,
 (select jsonb_object_agg(b.kind,jsonb_build_object('count',b.row_count,'sha256',b.rows_sha256)) from buckets b where b.side=t.side) dependencies,
 (select coalesce(jsonb_agg(to_jsonb(f)-'side' order by f.address_sha256),'[]') from source_facts f where f.side=t.side) sources
 from tasks t join limits_ok p on true
), classified as (
 select t.*,
 case
 when t.kind is distinct from 'task' or (not t.wf_tag and not t.orphan_tag) or t.other_target_links>0 or t.foreign_target_links>0
  or t.foreign_dependency_count>0 or t.address_count>1 or t.invalid_or_native_suggestions>0
  or exists(select from source_facts f where f.side=t.side and (f.tuple_variants>0 or f.links>1 or f.pending>0 or f.malformed_events>0))
  then 'AMBIGUOUS_REVIEW'
 when exists(select from source_facts f where f.side=t.side and f.missing_or_invalid_targets>0) then 'MISSING_OR_INVALID_LINK_TARGET_REVIEW'
 when t.orphan_tag or exists(select from source_facts f where f.side=t.side and (f.orphaned_links>0 or f.deletion_events>0)) then 'HISTORICAL_OR_ORPHAN_MARKER_REVIEW'
 when exists(select from source_facts f where f.side=t.side and f.coherent_peer_links=1) then 'POSSIBLE_DUPLICATE_EXACT_HISTORY_REVIEW'
 when exists(select from source_facts f where f.side=t.side and f.links=0 and f.delivered>0) then 'SOURCE_HISTORY_WITHOUT_LINK_REVIEW'
 when t.address_count>0 then 'SOURCE_HISTORY_UNRESOLVED_REVIEW'
 when t.original_review_candidate then 'ORIGINAL_REVIEW_CANDIDATE_UNPROVEN'
 else 'UNRESOLVED_NO_EXACT_SOURCE'
 end classification
 from per_task t
), catalog as (
 select jsonb_build_object('foreign_keys',coalesce((select jsonb_agg(to_jsonb(f) order by f.source_table,f.conname) from fk_review f),'[]'),
 'unknown_or_unvalidated_fk_count',(select count(*) from fk_review where needs_review),
 'private_checked_objects_present',coalesce((select jsonb_agg(x.name order by x.name) from (values
 ('ga_private.roadmap_mirror_access'),('ga_private.roadmap_mirror_pairs'),('ga_private.roadmap_mirror_receipts'),
 ('ga_private.roadmap_hub_access'),('ga_private.roadmap_hub_received'),('ga_private.roadmap_hub_acknowledged'),
 ('ga_private.roadmap_done_requests'),('ga_private.roadmap_done_receipts')) x(name) where to_regclass(x.name) is not null),'[]'),
 'audio_enqueue',coalesce((select jsonb_agg(jsonb_build_object('binding',pg_get_triggerdef(t.oid,false),'enabled',t.tgenabled,
  'owner',pg_get_userbyid(f.proowner),'security_definer',f.prosecdef,'settings',f.proconfig,
  'body_md5',md5(replace(f.prosrc,chr(13),''))) order by t.tgname)
  from pg_trigger t join pg_proc f on f.oid=t.tgfoid where t.tgrelid='public.akatsuki_requests'::regclass and t.tgname='akatsuki_audio_enqueue'),'[]')) evidence
)
select case
 when not exists(select from p) then jsonb_build_object('protocol','rm.a3d.owner.inventory.v1','status','HOLD_INVALID_INPUT_OWNER_OR_CONTEXT')
 when not exists(select from anchor) then jsonb_build_object('protocol','rm.a3d.owner.inventory.v1','status','HOLD_ORIGINAL_ANCHOR_DRIFT')
 when (select count(*) from route_links)>5000 or (select count(*) from route_events)>20000 then
  jsonb_build_object('protocol','rm.a3d.owner.inventory.v1','status','HOLD_ROUTE_LIMIT')
 when not exists(select from scope) then jsonb_build_object('protocol','rm.a3d.owner.inventory.v1','status','HOLD_INVENTORY_DRIFT_OR_LIMIT',
  'observed_candidates_at_most_201',(select count(*) from candidates))
 when not exists(select from limits_ok) then jsonb_build_object('protocol','rm.a3d.owner.inventory.v1','status','HOLD_DEPENDENCY_OR_ADDRESS_LIMIT')
 else (select jsonb_build_object('protocol','rm.a3d.owner.inventory.v1','status','HOLD_REVIEW_ONLY',
  'transaction',jsonb_build_object('read_only',current_setting('transaction_read_only'),'isolation',current_setting('transaction_isolation')),
  'input_sha256',encode(sha256(convert_to(p.j::text,'UTF8')),'hex'),
  'candidate_count',(select count(*) from classified),
  'original_anchor',jsonb_build_object('verified',true,'source_seq',p.source_seq,
   'source_address_sha256',encode(sha256(convert_to(p.address::text,'UTF8')),'hex'),
   'owned_links_to_linked_task',(select count(*) from public.akatsuki_links l where l.user_id=p.owner_id and ((l.a_app='rm' and l.a_addr->>'id'=p.linked_id::text) or (l.b_app='rm' and l.b_addr->>'id'=p.linked_id::text))),
   'shared_tag_lookup_count',(select count(*) from public.akatsuki_state st where st.user_id=p.owner_id and st.doc='task_tags' and st.path='rm' and st.item_key=p.tag_key),
   'shared_reminder_count',(select count(*) from public.akatsuki_tasks t where t.user_id=p.owner_id and t.source_app='wf' and t.source_task_id=p.wf_reminder_id),
   'shared_completion_count',(select count(*) from public.akatsuki_requests q where q.user_id=p.owner_id and q.from_app='rm' and q.to_app='wf' and q.kind in ('task.done','task.skipped') and q.src_addr=p.address),
   'newer_events',(select count(*) from route_events q where q.src_addr=p.address and q.seq>p.source_seq),
   'pending_events',(select count(*) from route_events q where q.src_addr=p.address and q.status='pending'),
   'tuple_variants',(select count(*) from route_events q where q.src_addr<>p.address and q.src_addr->'board_id'=p.address->'board_id' and q.src_addr->'item_key'=p.address->'item_key' and q.src_addr->'sub_id'=p.address->'sub_id')+
     (select count(*) from route_links l where l.a_addr<>p.address and l.a_addr->'board_id'=p.address->'board_id' and l.a_addr->'item_key'=p.address->'item_key' and l.a_addr->'sub_id'=p.address->'sub_id')),
  'owner_route',jsonb_build_object('tagged_rows_total',(select count(*) from public.roadmap_tasks t where t.user_id=p.owner_id and coalesce(t.tags,'{}')&&array['wf','orphaned','wf-orphan']),
   'links',(select count(*) from route_links),'events',(select count(*) from route_events),
   'orphaned_links',(select count(*) from route_links where orphaned_at is not null),
   'pending_events',(select count(*) from route_events where status='pending'),
   'missing_or_invalid_targets',(select count(*) from route_links l where not exists(select from public.roadmap_tasks t where t.user_id=p.owner_id and l.b_addr=jsonb_build_object('id',t.id) and t.kind='task' and 'wf'=any(t.tags))),
   'multiply_linked_targets',(select count(*) from (select b_addr from route_links group by b_addr having count(*)>1) x)),
  'foreign_reference_count',(select coalesce(sum(n),0) from owner_mismatches),
  'catalog',c.evidence,
  'classifications',(select jsonb_object_agg(classification,n) from (select classification,count(*) n from classified group by classification) x),
  'candidates',(select jsonb_agg(to_jsonb(t)-'side' order by t.id) from classified t),
  'limits',jsonb_build_array('Private owner-scoped review; never identity proof or authorization','Suggestions are historical associations, not immutable receipts',
   'Orphan tags and deletion events are markers, not proof of current WF state','Source-level shared references must not be attributed to either task',
   'Source address JSON is private; tag key is lookup only','Known dependencies only; direct children require descendant review',
   'Foreign reference counts, unknown FK and private-ledger presence require review','No live WF state, external references or device queues verified'))
 from limits_ok p cross join catalog c)
 end report;
