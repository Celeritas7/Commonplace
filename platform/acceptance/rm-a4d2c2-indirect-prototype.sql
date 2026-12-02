-- RM-A4D2C2 DISPOSABLE EXTENSION ONLY. Not a production candidate.
-- Never install on General_apps. No admission, source association or task cleanup.
begin;
set local search_path=pg_catalog,public;
do $$ begin
 if current_user<>'postgres' or current_setting('rm_a4d2c.fixture',true) is distinct from 'synthetic-only'
 or to_regprocedure('ga_private.rm_hold_preserve(uuid,uuid,uuid,text,text)') is null
 then raise exception 'RM C2 requires disposable C1 fixture';end if;
end $$;

create function ga_private.rm_hold_c2_relations()
returns table(schema_name text,relation_name text,required boolean)
language sql immutable set search_path='' as $$
 values ('public','roadmap_comparison_items',true),('public','roadmap_suggestions',true),
 ('public','roadmap_suggestion_answers',true),('public','akatsuki_requests',true),
 ('public','akatsuki_state',true),('public','akatsuki_tasks',true),
 ('public','akatsuki_broadcasts',true),('public','akatsuki_broadcast_rules',true),
 ('public','akatsuki_task_conditions',true),('public','akatsuki_task_events',true),
 ('ga_private','roadmap_done_requests',true),('ga_private','roadmap_done_aliases',true),
 ('ga_private','roadmap_done_receipts',true),('ga_private','roadmap_study_report_receipts',false),
 ('ga_private','roadmap_study_report_pairs',false),('ga_private','roadmap_answer_receipts',false),
 ('ga_private','roadmap_consumer_received',false),('ga_private','roadmap_consumer_acknowledged',false),
 ('ga_private','roadmap_publication_receipts',false)
$$;
create function ga_private.rm_hold_c2_uuid(p_value text) returns uuid
language plpgsql immutable set search_path='' as $$ begin
 return p_value::uuid;
exception when invalid_text_representation then return null;
end $$;
-- Move the owner lock ahead of the fresh target read. C1 permits missing rows
-- for pair construction and historical suppression; indirect C2 does not.
create or replace function ga_private.rm_hold_assert_target(p_owner uuid,p_id uuid,p_unpaired boolean) returns void
language plpgsql set search_path='' as $$
declare t public.roadmap_tasks;
begin
 if p_id is null then return;end if;
 perform ga_private.rm_hold_lock(p_owner);
 select * into t from public.roadmap_tasks where id=p_id;
 if found and t.user_id is distinct from p_owner then
  raise exception 'RM_HOLD_TARGET_UNAVAILABLE' using errcode='42501';end if;
 if ga_private.rm_hold_active(p_id) or (p_unpaired and coalesce(t.tags,'{}')&&array['wf','orphaned','wf-orphan']
 and not exists(select from ga_private.roadmap_mirror_pairs p where p.task_id=p_id and p.auth_user_id=p_owner))
 then raise exception 'RM_HOLD_TARGET_PROTECTED' using errcode='42501';end if;
end $$;
create function ga_private.rm_hold_c2_target(p_owner uuid,p_id uuid) returns void
language plpgsql set search_path='' as $$ begin
 perform ga_private.rm_hold_lock(p_owner);
 if p_id is null or not exists(select from public.roadmap_tasks where id=p_id and user_id=p_owner)
 then raise exception 'RM_HOLD_INDIRECT_TARGET_UNAVAILABLE' using errcode='42501';end if;
 perform ga_private.rm_hold_assert_target(p_owner,p_id,true);
end $$;
create function ga_private.rm_hold_c2_suggestion_row(p_owner uuid,p_id uuid,p_address jsonb) returns void
language plpgsql set search_path='' as $$
declare native_id uuid;
begin
 perform ga_private.rm_hold_lock(p_owner);
 if p_address->>'board_id'='rm' then
  native_id:=ga_private.rm_hold_c2_uuid(p_address->>'sub_id');
  if native_id is null or (p_id is not null and p_id<>native_id)
  then raise exception 'RM_HOLD_SUGGESTION_IDENTITY_CONFLICT' using errcode='42501';end if;
  perform ga_private.rm_hold_c2_target(p_owner,native_id);
 elsif p_id is null then
  raise exception 'RM_HOLD_SUGGESTION_TARGET_UNRESOLVED' using errcode='42501';
 end if;
 if p_id is not null then perform ga_private.rm_hold_c2_target(p_owner,p_id);end if;
end $$;
create function ga_private.rm_hold_c2_suggestion(p_owner uuid,p_sid text) returns void
language plpgsql set search_path='' as $$
declare s public.roadmap_suggestions;
begin
 perform ga_private.rm_hold_lock(p_owner);
 select * into s from public.roadmap_suggestions where id=p_sid and user_id=p_owner;
 if not found then raise exception 'RM_HOLD_SUGGESTION_UNAVAILABLE' using errcode='42501';end if;
 perform ga_private.rm_hold_c2_suggestion_row(p_owner,s.rm_task_id,s.task);
end $$;
create function ga_private.rm_hold_c2_reminder_source(p_owner uuid,p_app text,p_source text) returns void
language plpgsql set search_path='' as $$ begin
 -- A WF reminder is owned by its source tuple, not by a coincidentally named
 -- Roadmap row. Never block or infer a WF source from a preservation hold.
 if p_app is distinct from 'rm' then return;end if;
 if left(p_source,5) is distinct from 'task:'
 then raise exception 'RM_HOLD_REMINDER_SOURCE_UNREVIEWED' using errcode='42501';end if;
 perform ga_private.rm_hold_c2_target(p_owner,ga_private.rm_hold_c2_uuid(substr(p_source,6)));
end $$;
create function ga_private.rm_hold_c2_event(p_owner uuid,p_from text,p_to text,p_kind text,p_src jsonb,p_payload jsonb) returns void
language plpgsql set search_path='' as $$
declare id uuid; other uuid; v text; sid text;
begin
 if p_to='rm' and p_kind='session.completed' then
  -- Resolve every reviewed spelling in both the payload and source address.
  -- UUID input normalization is PostgreSQL's, not text-case comparison.
  foreach v in array array[p_payload->>'task_id',p_payload->>'taskId',p_src->>'task_id',p_src->>'taskId'] loop
   if v is not null then
    other:=ga_private.rm_hold_c2_uuid(v);
    if other is null or (id is not null and other<>id)
    then raise exception 'RM_HOLD_STUDY_TARGET_CONFLICT' using errcode='42501';end if;
    id:=other;
   end if;
  end loop;
  perform ga_private.rm_hold_c2_target(p_owner,id);
 elsif p_to='rm' and p_kind='suggestion.answered' then
  sid:=p_payload->>'suggestion_id';
  if p_src ? 'suggestion_id' and p_src->>'suggestion_id' is distinct from sid
  then raise exception 'RM_HOLD_SUGGESTION_IDENTITY_CONFLICT' using errcode='42501';end if;
  perform ga_private.rm_hold_c2_suggestion(p_owner,sid);
 elsif p_from='rm' and p_to='wf' and p_kind in ('task.done','task.skipped')
 and p_payload->>'suggestion_id' is not null then
  perform ga_private.rm_hold_c2_suggestion(p_owner,p_payload->>'suggestion_id');
 end if;
 -- Preserve pristine WF task.upsert publication and unrelated R019 audio.
 -- No claim of full route closure; existing 21B and C1 gates stay in place.
end $$;
create function ga_private.rm_hold_c2_event_seq(p_owner uuid,p_seq bigint) returns void
language plpgsql set search_path='' as $$
declare q public.akatsuki_requests;
begin
 perform ga_private.rm_hold_lock(p_owner);
 select * into q from public.akatsuki_requests where seq=p_seq and user_id=p_owner;
 if not found then raise exception 'RM_HOLD_EVENT_UNAVAILABLE' using errcode='42501';end if;
 perform ga_private.rm_hold_c2_event(p_owner,q.from_app,q.to_app,q.kind,q.src_addr,q.payload);
end $$;

-- Scope inventory: absence and disabled guards are evidence, never a pass.
-- This only enumerates reviewed relations; it is not a full writer catalog.
create function ga_private.rm_hold_c2_catalog() returns jsonb
language sql stable set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('relation',r.schema_name||'.'||r.relation_name,'required',r.required,
 'present',c.oid is not null,'row_guard',exists(select from pg_trigger t where t.tgrelid=c.oid and t.tgname='aa_rm_hold_c2_row' and t.tgenabled in ('O','A')),
 'truncate_guard',exists(select from pg_trigger t where t.tgrelid=c.oid and t.tgname='aa_rm_hold_c2_truncate' and t.tgenabled in ('O','A'))) order by r.schema_name,r.relation_name),'[]')
 from ga_private.rm_hold_c2_relations() r left join pg_namespace n on n.nspname=r.schema_name
 left join pg_class c on c.relnamespace=n.oid and c.relname=r.relation_name and c.relkind='r'
$$;
create function ga_private.rm_hold_c2_unknown_fk() returns boolean
language sql stable set search_path='' as $$
 select exists(select from pg_constraint c where c.contype='f' and (
 (c.confrelid='public.roadmap_tasks'::regclass and c.conrelid not in
 ('public.roadmap_tasks'::regclass,'public.roadmap_study_sessions'::regclass,'public.roadmap_daily_logs'::regclass,
 'public.roadmap_task_resources'::regclass,'public.roadmap_comparisons'::regclass,'public.roadmap_suggestions'::regclass))
 or (c.confrelid='public.roadmap_comparisons'::regclass and c.conrelid<>'public.roadmap_comparison_items'::regclass)
 or (c.confrelid='public.akatsuki_tasks'::regclass and c.conrelid not in
 ('public.akatsuki_broadcasts'::regclass,'public.akatsuki_broadcast_rules'::regclass,'public.akatsuki_task_conditions'::regclass,'public.akatsuki_task_events'::regclass))))
$$;

-- Extend preserve/release evidence, not the production receiver. Optional
-- receipt relations use the actual reviewed names and fields when present.
create or replace function ga_private.rm_hold_direct_evidence_clear(p_id uuid) returns boolean
language plpgsql volatile set search_path='' as $$
declare name text; found_ref boolean;
begin
 if ga_private.rm_hold_c2_unknown_fk()
 or not exists(select from public.roadmap_tasks t join auth.users u on u.id=t.user_id where t.id=p_id and u.email_confirmed_at is not null and u.is_anonymous is false)
 or exists(select from public.roadmap_tasks where parent_id=p_id)
 or exists(select from public.roadmap_study_sessions where task_id=p_id)
 or exists(select from public.roadmap_daily_logs where task_id=p_id)
 or exists(select from public.roadmap_task_resources where task_id=p_id)
 or exists(select from public.roadmap_comparisons where task_id=p_id)
 or exists(select from public.roadmap_suggestions s where rm_task_id=p_id or
  (s.task->>'board_id'='rm' and ga_private.rm_hold_c2_uuid(s.task->>'sub_id')=p_id))
 or exists(select from ga_private.roadmap_done_requests where task_id=p_id)
 or exists(select from ga_private.roadmap_done_aliases where task_id=p_id)
 or exists(select from ga_private.roadmap_mirror_pairs where task_id=p_id)
 or exists(select from public.akatsuki_links l where
 (l.a_app='rm' and ga_private.rm_hold_c2_uuid(l.a_addr->>'id')=p_id) or
 (l.b_app='rm' and ga_private.rm_hold_c2_uuid(l.b_addr->>'id')=p_id))
 or exists(select from public.akatsuki_requests q where q.to_app='rm' and q.kind='session.completed' and p_id=any(array[
 ga_private.rm_hold_c2_uuid(q.payload->>'task_id'),ga_private.rm_hold_c2_uuid(q.payload->>'taskId'),
 ga_private.rm_hold_c2_uuid(q.src_addr->>'task_id'),ga_private.rm_hold_c2_uuid(q.src_addr->>'taskId')]))
 or exists(select from public.akatsuki_tasks t where t.source_app='rm' and left(t.source_task_id,5)='task:' and ga_private.rm_hold_c2_uuid(substr(t.source_task_id,6))=p_id)
 or exists(select from public.akatsuki_state s where s.doc='roadmap_now' and s.path='suggestion' and s.value->'task'->>'board_id'='rm'
 and ga_private.rm_hold_c2_uuid(s.value->'task'->>'sub_id')=p_id)
 then return false;end if;
 foreach name in array array['roadmap_study_report_receipts','roadmap_study_report_pairs'] loop
  if to_regclass('ga_private.'||name) is not null then
   execute format('select exists(select from ga_private.%I where task_id=$1)',name) into found_ref using p_id;
   if found_ref then return false;end if;
  end if;
 end loop;
 if to_regclass('ga_private.roadmap_publication_receipts') is not null then
  execute 'select exists(select from ga_private.roadmap_publication_receipts where ga_private.rm_hold_c2_uuid(change->''suggestion''->>''rm_task_id'')=$1
   or (change->''suggestion''->''task''->>''board_id''=''rm'' and ga_private.rm_hold_c2_uuid(change->''suggestion''->''task''->>''sub_id'')=$1))'
   into found_ref using p_id;
  if found_ref then return false;end if;
 end if;
 return true;
end $$;

create function ga_private.rm_hold_c2_guard() returns trigger
language plpgsql security definer set search_path='' as $$
declare j jsonb; refs jsonb[]:='{}'; own uuid; t uuid; parent_owner uuid; source_app text; source_id text; rel text:=tg_table_schema||'.'||tg_table_name;
begin
 if tg_op='TRUNCATE' then raise exception 'RM_HOLD_INDIRECT_TRUNCATE_DENIED' using errcode='42501';end if;
 if tg_op<>'INSERT' then refs:=array_append(refs,to_jsonb(old));end if;
 if tg_op<>'DELETE' then refs:=array_append(refs,to_jsonb(new));end if;
 foreach j in array refs loop
  if rel='public.akatsuki_requests' then
   perform ga_private.rm_hold_c2_event((j->>'user_id')::uuid,j->>'from_app',j->>'to_app',j->>'kind',j->'src_addr',j->'payload');
  elsif rel='public.akatsuki_state' then
   if j->>'doc'='roadmap_now' and j->>'path'='suggestion' and jsonb_typeof(j->'value')='object' then
    own:=(j->>'user_id')::uuid;
    perform ga_private.rm_hold_lock(own);
    if j->'value'->'task'->>'board_id'='rm' then
     perform ga_private.rm_hold_c2_target(own,ga_private.rm_hold_c2_uuid(j->'value'->'task'->>'sub_id'));
    end if;
    if j->'value'->>'id' is not null then
     perform ga_private.rm_hold_c2_suggestion(own,j->'value'->>'id');
    else raise exception 'RM_HOLD_BANNER_IDENTITY_UNREVIEWED' using errcode='42501';end if;
   end if;
  elsif rel='public.akatsuki_tasks' then
   perform ga_private.rm_hold_c2_reminder_source((j->>'user_id')::uuid,j->>'source_app',j->>'source_task_id');
  elsif rel in ('public.akatsuki_broadcasts','public.akatsuki_broadcast_rules','public.akatsuki_task_conditions','public.akatsuki_task_events') then
   own:=(j->>'user_id')::uuid;perform ga_private.rm_hold_lock(own);
   select user_id,t.source_app,t.source_task_id into parent_owner,source_app,source_id from public.akatsuki_tasks t where t.id=(j->>'task_id')::uuid;
   if not found or parent_owner is distinct from own then raise exception 'RM_HOLD_REMINDER_ROOT_UNAVAILABLE' using errcode='42501';end if;
   perform ga_private.rm_hold_c2_reminder_source(own,source_app,source_id);
  elsif rel='public.roadmap_comparison_items' then
   own:=(j->>'user_id')::uuid;perform ga_private.rm_hold_lock(own);
   select c.user_id,c.task_id into parent_owner,t from public.roadmap_comparisons c where c.id=(j->>'comparison_id')::uuid;
   if not found or parent_owner is distinct from own then raise exception 'RM_HOLD_COMPARISON_UNAVAILABLE' using errcode='42501';end if;
   if t is not null then perform ga_private.rm_hold_c2_target(own,t);end if;
  elsif rel='public.roadmap_suggestions' then
   perform ga_private.rm_hold_c2_suggestion_row((j->>'user_id')::uuid,(j->>'rm_task_id')::uuid,j->'task');
  elsif rel='public.roadmap_suggestion_answers' then
   perform ga_private.rm_hold_c2_suggestion((j->>'user_id')::uuid,j->>'suggestion_id');
  elsif rel in ('ga_private.roadmap_done_requests','ga_private.roadmap_done_aliases','ga_private.roadmap_study_report_receipts','ga_private.roadmap_study_report_pairs') then
   perform ga_private.rm_hold_c2_target((j->>'auth_user_id')::uuid,(j->>'task_id')::uuid);
  elsif rel='ga_private.roadmap_done_receipts' then
   own:=(j->>'auth_user_id')::uuid;perform ga_private.rm_hold_lock(own);
   select task_id into t from ga_private.roadmap_done_requests where auth_user_id=own and request_id=(j->>'request_id')::uuid;
   if not found then raise exception 'RM_HOLD_COMPLETION_REQUEST_UNAVAILABLE' using errcode='42501';end if;
   perform ga_private.rm_hold_c2_target(own,t);
  elsif rel='ga_private.roadmap_answer_receipts' then
   perform ga_private.rm_hold_c2_suggestion((j->>'auth_user_id')::uuid,j->'payload'->>'suggestion_id');
  elsif rel in ('ga_private.roadmap_consumer_received','ga_private.roadmap_consumer_acknowledged') then
   perform ga_private.rm_hold_c2_event_seq((j->>'auth_user_id')::uuid,(j->>'seq')::bigint);
  elsif rel='ga_private.roadmap_publication_receipts' then
   own:=(j->>'auth_user_id')::uuid;
   if j->'change' ? 'suggestion' then
    perform ga_private.rm_hold_c2_suggestion_row(own,ga_private.rm_hold_c2_uuid(j->'change'->'suggestion'->>'rm_task_id'),j->'change'->'suggestion'->'task');
   end if;
  else raise exception 'RM_HOLD_UNREVIEWED_INDIRECT_RELATION' using errcode='42501';
  end if;
 end loop;
 if tg_op='DELETE' then return old;end if;return new;
end $$;
do $$ declare r record; rel regclass;begin
 for r in select * from ga_private.rm_hold_c2_relations() loop
  rel:=to_regclass(format('%I.%I',r.schema_name,r.relation_name));
  if rel is null then
   if r.required then raise exception 'RM C2 required fixture relation missing: %.%',r.schema_name,r.relation_name;end if;
   continue;
  end if;
  execute format('create trigger aa_rm_hold_c2_row before insert or update or delete on %s for each row execute function ga_private.rm_hold_c2_guard()',rel);
  execute format('create trigger aa_rm_hold_c2_truncate before truncate on %s for each statement execute function ga_private.rm_hold_c2_guard()',rel);
 end loop;
end $$;
revoke all on function ga_private.rm_hold_c2_relations(),ga_private.rm_hold_c2_uuid(text),
 ga_private.rm_hold_c2_target(uuid,uuid),ga_private.rm_hold_c2_suggestion_row(uuid,uuid,jsonb),
 ga_private.rm_hold_c2_suggestion(uuid,text),ga_private.rm_hold_c2_reminder_source(uuid,text,text),
 ga_private.rm_hold_c2_event(uuid,text,text,text,jsonb,jsonb),ga_private.rm_hold_c2_event_seq(uuid,bigint),
 ga_private.rm_hold_c2_catalog(),ga_private.rm_hold_c2_unknown_fk(),ga_private.rm_hold_c2_guard(),
 ga_private.rm_hold_direct_evidence_clear(uuid),ga_private.rm_hold_assert_target(uuid,uuid,boolean)
 from public,anon,authenticated,service_role;
commit;
