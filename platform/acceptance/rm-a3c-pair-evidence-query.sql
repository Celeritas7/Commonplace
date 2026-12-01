-- RM-A3C exact owner/pair evidence. SELECT only, not a migration or admission.
-- Use only inside a separately authorized, private REPEATABLE READ READ ONLY
-- transaction. The renderer substitutes one validated JSON parameter.
with supplied as (
 select $1::jsonb j
), validated as materialized (
 select j from supplied
 where current_user='postgres'
 and current_setting('transaction_read_only')='on'
 and current_setting('transaction_isolation') in ('repeatable read','serializable')
 and jsonb_typeof(j)='object'
 and j ?& array['owner_id','link_id','linked_task_id','other_task_id','source_seq','address']
 and j-array['owner_id','link_id','linked_task_id','other_task_id','source_seq','address']='{}'::jsonb
 and (j->>'owner_id')~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 and (j->>'link_id')~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 and (j->>'linked_task_id')~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 and (j->>'other_task_id')~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 and j->>'linked_task_id'<>j->>'other_task_id'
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
 from typed t where t.source_seq between 1 and 9007199254740991
 and exists(select from auth.users u where u.id=t.owner_id and u.email_confirmed_at is not null and u.is_anonymous is false)
), roots as (
 select owner_id,'linked'::text side,linked_id id from p
 union all select owner_id,'other',other_id from p
), tasks as (
 select r.side,t.* from roots r join public.roadmap_tasks t on t.id=r.id and t.user_id=r.owner_id
), comparisons as (
 select t.side,c.* from tasks t join public.roadmap_comparisons c on c.task_id=t.id and c.user_id=t.user_id
), suggestions as (
 select t.side,s.* from tasks t join public.roadmap_suggestions s on s.rm_task_id=t.id and s.user_id=t.user_id
), reminder_roots as (
 -- A WF reminder belongs to the source tuple, not either Roadmap task ID.
 select 'source'::text side,t.id,t.user_id from p join public.akatsuki_tasks t
 on t.user_id=p.owner_id and t.source_app='wf' and t.source_task_id=p.wf_reminder_id
 union all
 select r.side,t.id,t.user_id from roots r join public.akatsuki_tasks t
 on t.user_id=r.owner_id and t.source_app='rm' and t.source_task_id='task:'||r.id::text
), exact_events as (
 select q.* from p join public.akatsuki_requests q on q.user_id=p.owner_id
 and q.from_app='wf' and q.to_app='rm' and q.kind='task.upsert' and q.src_addr=p.address
), exact_links as (
 select l.* from p join public.akatsuki_links l on l.user_id=p.owner_id
 and l.a_app='wf' and l.b_app='rm' and l.a_addr=p.address
), target_links as (
 select r.side,l.* from roots r join public.akatsuki_links l on l.user_id=r.owner_id
 and ((l.b_app='rm' and l.b_addr->>'id'=r.id::text) or (l.a_app='rm' and l.a_addr->>'id'=r.id::text))
), variants as (
 select q.* from p join public.akatsuki_requests q on q.user_id=p.owner_id
 and q.from_app='wf' and q.to_app='rm' and q.kind='task.upsert' and q.src_addr<>p.address
 and q.src_addr->'board_id'=p.address->'board_id' and q.src_addr->'item_key'=p.address->'item_key' and q.src_addr->'sub_id'=p.address->'sub_id'
), variant_links as (
 select l.* from p join public.akatsuki_links l on l.user_id=p.owner_id
 and l.a_app='wf' and l.b_app='rm' and l.a_addr<>p.address
 and l.a_addr->'board_id'=p.address->'board_id' and l.a_addr->'item_key'=p.address->'item_key' and l.a_addr->'sub_id'=p.address->'sub_id'
), wanted(side,kind) as (
 select r.side,k.kind from roots r cross join (values
 ('task'),('parent'),('direct_children'),('study_sessions'),('daily_logs'),('resources'),
 ('comparisons'),('comparison_items'),('suggestions'),('suggestion_answers'),('links'),('study_events'),
 ('reminder_tasks'),('reminder_occurrences'),('reminder_rules'),('reminder_conditions'),('reminder_history')) k(kind)
 union all select 'source',k.kind from p cross join (values
 ('events'),('links'),('address_variant_events'),('address_variant_links'),('completion_requests'),
 ('shared_tags'),('shared_suggestion'),('reminder_tasks'),('reminder_occurrences'),('reminder_rules'),('reminder_conditions'),('reminder_history')) k(kind)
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
 union all select 'source','events',to_jsonb(q) from exact_events q
 union all select 'source','links',to_jsonb(l) from exact_links l
 union all select 'source','address_variant_events',to_jsonb(q) from variants q
 union all select 'source','address_variant_links',to_jsonb(l) from variant_links l
 union all select 'source','completion_requests',to_jsonb(q) from p join public.akatsuki_requests q on q.user_id=p.owner_id
  and q.from_app='rm' and q.to_app='wf' and q.kind in ('task.done','task.skipped') and q.src_addr=p.address
 union all select 'source','shared_tags',to_jsonb(s) from p join public.akatsuki_state s on s.user_id=p.owner_id
  and s.doc='task_tags' and s.path='rm' and s.item_key=p.tag_key
 union all select 'source','shared_suggestion',to_jsonb(s) from p join public.akatsuki_state s on s.user_id=p.owner_id
  and s.doc='roadmap_now' and s.path='suggestion' and s.item_key='' and s.value->'task'=p.address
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
 select count(*) n from (
 select 1 from roots r join public.roadmap_tasks x on (x.id=r.id or x.parent_id=r.id) and x.user_id is distinct from r.owner_id
 union all select 1 from roots r join public.roadmap_study_sessions x on x.task_id=r.id and x.user_id is distinct from r.owner_id
 union all select 1 from roots r join public.roadmap_daily_logs x on x.task_id=r.id and x.user_id is distinct from r.owner_id
 union all select 1 from roots r join public.roadmap_task_resources x on x.task_id=r.id and x.user_id is distinct from r.owner_id
 union all select 1 from roots r join public.roadmap_comparisons x on x.task_id=r.id and x.user_id is distinct from r.owner_id
 union all select 1 from roots r join public.roadmap_suggestions x on x.rm_task_id=r.id and x.user_id is distinct from r.owner_id
 union all select 1 from comparisons c join public.roadmap_comparison_items x on x.comparison_id=c.id and x.user_id is distinct from c.user_id
 union all select 1 from suggestions s join public.roadmap_suggestion_answers x on x.suggestion_id=s.id and x.user_id is distinct from s.user_id
 ) x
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
), facts as (
 select p.*,
  (select count(*) from tasks)=2 and (select count(*) from tasks where kind='task' and 'wf'=any(tags))=2 both_owned_mirror_rows,
  (select count(*) from exact_links)=1 and exists(select from exact_links l join exact_events q on q.seq=l.seq
   where l.id=p.link_id and l.seq=p.source_seq and l.b_addr=jsonb_build_object('id',p.linked_id)
    and l.kind='task.upsert' and l.orphaned_at is null and l.a_clock is not distinct from q.src_clock
    and q.status='delivered' and q.reply is null and q.reply_seq is null
    and q.delivered_at is not null and not (q.payload ? 'deleted') and coalesce(q.payload->'del','false'::jsonb)='false'::jsonb
    and (jsonb_typeof(q.payload->'title')='string' or jsonb_typeof(q.payload->'t')='string')) exact_link_and_event,
  (select count(*) from target_links where side='linked')=1 and (select count(*) from target_links where side='other')=0 only_expected_target_link,
  (select count(*) from exact_events where seq>p.source_seq) newer_events,
  (select count(*) from exact_events where status='pending') pending_events,
  (select count(*) from variants)+(select count(*) from variant_links) tuple_variants,
  (select count(*) from public.roadmap_tasks t where t.user_id=p.owner_id and coalesce(t.tags,'{}')&&array['wf','orphaned','wf-orphan']
    and not exists(select from public.akatsuki_links l where l.user_id=t.user_id and l.a_app='wf' and l.b_app='rm' and l.b_addr=jsonb_build_object('id',t.id))) unlinked_tagged_tasks,
  (select count(*) from public.roadmap_study_sessions a join public.roadmap_study_sessions b on a.user_id=b.user_id and a.day_key=b.day_key
    where a.user_id=p.owner_id and a.task_id=p.linked_id and b.task_id=p.other_id) overlapping_study_days
 from p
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
select case when not exists(select from p) then
 jsonb_build_object('protocol','rm.a3c.pair.evidence.v1','status','HOLD_INVALID_INPUT_OWNER_OR_CONTEXT')
 else (
 select jsonb_build_object(
 'protocol','rm.a3c.pair.evidence.v1','status','HOLD_REVIEW_ONLY',
 'transaction',jsonb_build_object('read_only',current_setting('transaction_read_only'),'isolation',current_setting('transaction_isolation')),
 'input_sha256',encode(sha256(convert_to(f.j::text,'UTF8')),'hex'),
 'identity',jsonb_build_object('both_owned_mirror_rows',f.both_owned_mirror_rows,'exact_link_and_event',f.exact_link_and_event,
  'only_expected_target_link',f.only_expected_target_link,'newer_events',f.newer_events,'pending_events',f.pending_events,
  'tuple_variants',f.tuple_variants,'unlinked_tagged_tasks',f.unlinked_tagged_tasks,
  'overlapping_study_days',f.overlapping_study_days,'foreign_reference_count',(select n from owner_mismatches)),
 'buckets',coalesce((select jsonb_agg(to_jsonb(b) order by b.side,b.kind) from buckets b),'[]'),
 'catalog',c.evidence,
 'limits',jsonb_build_array('No duplicate identity proof or admission','No private ledger content read; presence requires separate review',
 'Direct children only; any children require descendant review','Unknown FK/JSON/external/device dependencies are not cleared',
 'Shared source evidence is not assigned to either task','No live Weekly Focus source verification or cleanup decision'))
 from facts f cross join catalog c)
 end report;
