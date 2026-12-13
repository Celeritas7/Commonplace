-- RM-A4D2C3B3 DISPOSABLE PROTOTYPE ONLY. Never run on General_apps.
-- Install only after the unmodified candidate 36 chain, 21B/22/37/38/41,
-- C1/C2/C3B2 and the reviewed real reminder fixture. No production candidate.
begin;
set local search_path=pg_catalog,public;
do $$ begin
 if current_user<>'postgres' or current_setting('server_version_num')::int/10000<>17
 or current_setting('rm_a4d2c.fixture',true) is distinct from 'synthetic-only'
 or to_regprocedure('ga_private.rm_hold_c3b2_refs(jsonb)') is null
 or to_regprocedure('public.ga_roadmap_study_status(bigint,jsonb)') is null
 or has_table_privilege('authenticated','public.akatsuki_state','INSERT,UPDATE,DELETE')
 then raise exception 'RM C3B3 requires closed disposable native/stream fixture';end if;
end $$;

-- A UUID found in a receipt is only a possible dependency. Existing owned
-- ordinary rows and absent ordinary identities remain subject to the original
-- RPC checks. Active holds, foreign rows and unresolved mirror rows refuse.
create function ga_private.rm_hold_c3b3_task(p_owner uuid,p_id uuid,p_required boolean default false) returns void
language plpgsql set search_path='' as $$
declare t public.roadmap_tasks;
begin
 perform ga_private.rm_hold_lock(p_owner);
 if p_id is null then
  if p_required then raise exception 'RM_HOLD_REPLAY_IDENTITY_UNRESOLVED' using errcode='42501';end if;
  return;
 end if;
 if ga_private.rm_hold_active(p_id) then raise exception 'RM_HOLD_REPLAY_TARGET_PROTECTED' using errcode='42501';end if;
 select * into t from public.roadmap_tasks where id=p_id;
 if not found then
  if p_required then raise exception 'RM_HOLD_REPLAY_IDENTITY_UNRESOLVED' using errcode='42501';end if;
  return;
 end if;
 if t.user_id is distinct from p_owner then raise exception 'RM_HOLD_REPLAY_TARGET_UNAVAILABLE' using errcode='42501';end if;
 -- The reviewed mirror receiver retains paired orphan/suppression history and
 -- can resolve it with a later source event. Keep that original semantics;
 -- absence of an owned authoritative pair is the unresolved-identity boundary.
 if coalesce(t.tags,'{}')&&array['wf','orphaned','wf-orphan'] and not exists(
  select from ga_private.roadmap_mirror_pairs p where p.auth_user_id=p_owner and p.task_id=p_id)
 then raise exception 'RM_HOLD_REPLAY_TARGET_PROTECTED' using errcode='42501';end if;
end $$;

-- Resolve the complete source tuple only through the authoritative pair.
-- Native IDs are explicit; titles, tag similarity and receipt text are not proof.
create function ga_private.rm_hold_c3b3_address(p_owner uuid,p_address jsonb,p_task uuid default null) returns void
language plpgsql set search_path='' as $$
declare ids uuid[];target uuid;
begin
 if jsonb_typeof(p_address) is distinct from 'object' or not p_address ?& array['board_id','item_key','sub_id']
 or exists(select from jsonb_each(p_address) e where e.key in ('board_id','item_key','sub_id')
  and (jsonb_typeof(e.value)<>'string' or length(btrim(e.value#>>'{}'))=0))
 then raise exception 'RM_HOLD_REPLAY_IDENTITY_UNRESOLVED' using errcode='42501';end if;
 if p_address->>'board_id'='rm' then
  target:=ga_private.rm_hold_c2_uuid(p_address->>'sub_id');
 else
  select array_agg(p.task_id) into ids from ga_private.roadmap_mirror_pairs p
   join ga_private.roadmap_mirror_access a on a.auth_user_id=p.auth_user_id and a.enabled
   where p.auth_user_id=p_owner and p.address_hash=md5(p_address::text) and p.address=p_address
   and not p.suppressed and not p.source_deleted;
  if cardinality(ids) is distinct from 1 then raise exception 'RM_HOLD_REPLAY_IDENTITY_UNRESOLVED' using errcode='42501';end if;
  target:=ids[1];
 end if;
 if p_task is not null and p_task is distinct from target then raise exception 'RM_HOLD_REPLAY_IDENTITY_CONFLICT' using errcode='42501';end if;
 perform ga_private.rm_hold_c3b3_task(p_owner,target,true);
end $$;

-- Do not split a non-native key into guessed source components. Compare its
-- exact serialized form with every complete owned authoritative address and
-- require one match, including when source components themselves contain '/'.
create function ga_private.rm_hold_c3b3_tag(p_owner uuid,p_key text) returns void
language plpgsql set search_path='' as $$
declare ids uuid[];target uuid;
begin
 if p_key like 'rm/%/%' then
  target:=ga_private.rm_hold_c2_uuid(split_part(p_key,'/',-1));
 else
  select array_agg(p.task_id) into ids from ga_private.roadmap_mirror_pairs p
   join ga_private.roadmap_mirror_access a on a.auth_user_id=p.auth_user_id and a.enabled
   where p.auth_user_id=p_owner and not p.suppressed and not p.source_deleted
   and p.address->>'board_id'<>'rm'
   and p_key=(p.address->>'board_id')||'/'||(p.address->>'item_key')||'/'||(p.address->>'sub_id');
  if cardinality(ids) is distinct from 1 then raise exception 'RM_HOLD_REPLAY_IDENTITY_UNRESOLVED' using errcode='42501';end if;
  target:=ids[1];
 end if;
 perform ga_private.rm_hold_c3b3_task(p_owner,target,true);
end $$;

create function ga_private.rm_hold_c3b3_reminder(p_owner uuid,p_id uuid) returns void
language plpgsql set search_path='' as $$
declare t public.akatsuki_tasks;
begin
 select * into t from public.akatsuki_tasks where id=p_id;
 if not found then return;end if;
 if t.user_id is distinct from p_owner then raise exception 'RM_HOLD_REPLAY_TARGET_UNAVAILABLE' using errcode='42501';end if;
 -- An independent WF reminder is never inferred to be a Roadmap task.
 if t.source_app='rm' then
  if left(t.source_task_id,5) is distinct from 'task:' then raise exception 'RM_HOLD_REPLAY_IDENTITY_UNRESOLVED' using errcode='42501';end if;
  perform ga_private.rm_hold_c3b3_task(p_owner,ga_private.rm_hold_c2_uuid(substr(t.source_task_id,6)),true);
 end if;
end $$;

create function ga_private.rm_hold_c3b3_suggestion(p_owner uuid,p_id text) returns void
language plpgsql set search_path='' as $$
declare s public.roadmap_suggestions;
begin
 select * into s from public.roadmap_suggestions where id=p_id;
 if not found then return;end if; -- Original checked unknown/deleted outcome survives.
 if s.user_id is distinct from p_owner then raise exception 'RM_HOLD_REPLAY_TARGET_UNAVAILABLE' using errcode='42501';end if;
 perform ga_private.rm_hold_c3b3_address(p_owner,s.task,s.rm_task_id);
end $$;

-- Bound traversal before reading identifiers; unlike the older history helper,
-- this never recursively expands an arbitrarily deep caller-controlled value.
-- A document reaching this structural limit needs explicit history review.
create function ga_private.rm_hold_c3b3_refs(p_value jsonb) returns table(ref uuid)
language plpgsql immutable set search_path='' as $$
declare node_value record;id uuid;
begin
 for node_value in with recursive nodes(v,depth) as (
  select p_value,0 union all
  select child.v,n.depth+1 from nodes n cross join lateral(
   select a.value v from jsonb_array_elements(case when jsonb_typeof(n.v)='array' then n.v else '[]'::jsonb end) a
   union all select e.value v from jsonb_each(case when jsonb_typeof(n.v)='object' then n.v else '{}'::jsonb end) e
   union all select to_jsonb(k.key) v from jsonb_object_keys(case when jsonb_typeof(n.v)='object' then n.v else '{}'::jsonb end) k(key)
  ) child where n.depth<64
 ) select v,depth from nodes loop
  if node_value.depth=64 and jsonb_typeof(node_value.v) in ('object','array') then
   raise exception 'RM_HOLD_REPLAY_HISTORY_REVIEW_REQUIRED' using errcode='42501';end if;
  if jsonb_typeof(node_value.v)='string' and length(node_value.v#>>'{}') between 32 and 40 then
   id:=ga_private.rm_hold_c2_uuid(node_value.v#>>'{}');if id is not null then ref:=id;return next;end if;
  end if;
 end loop;
end $$;

create function ga_private.rm_hold_c3b3_check_refs(p_owner uuid,p_value jsonb) returns void
language plpgsql set search_path='' as $$
declare ref_id uuid;r record;
begin
 perform ga_private.rm_hold_lock(p_owner);
 for ref_id in select distinct ref from ga_private.rm_hold_c3b3_refs(p_value) loop
  perform ga_private.rm_hold_c3b3_task(p_owner,ref_id);
  -- Qualified parameter names avoid confusing a variable with a row column.
  for r in select c.user_id,c.task_id from public.roadmap_comparisons c where c.id=ref_id
   union all select l.user_id,l.task_id from public.roadmap_daily_logs l where l.id=ref_id
   union all select s.user_id,s.task_id from public.roadmap_study_sessions s where s.id=ref_id
  loop
   if r.user_id is distinct from p_owner then raise exception 'RM_HOLD_REPLAY_TARGET_UNAVAILABLE' using errcode='42501';end if;
   perform ga_private.rm_hold_c3b3_task(p_owner,r.task_id);
  end loop;
  perform ga_private.rm_hold_c3b3_reminder(p_owner,ref_id);
 end loop;
end $$;

create function ga_private.rm_hold_c3b3_json(p_owner uuid,p_value jsonb) returns void
language plpgsql set search_path='' as $$
declare r record;j jsonb;target uuid;
begin
 perform ga_private.rm_hold_c3b3_check_refs(p_owner,p_value);
 for r in with recursive nodes(v,depth) as (
  select p_value,0 union all
  select child.v,n.depth+1 from nodes n cross join lateral(
   select a.value v from jsonb_array_elements(case when jsonb_typeof(n.v)='array' then n.v else '[]'::jsonb end) a
   union all select e.value v from jsonb_each(case when jsonb_typeof(n.v)='object' then n.v else '{}'::jsonb end) e
  ) child where n.depth<64
 ) select v,depth from nodes where jsonb_typeof(v) in ('array','object') loop
  j:=r.v;
  if r.depth=64 then raise exception 'RM_HOLD_REPLAY_HISTORY_REVIEW_REQUIRED' using errcode='42501';end if;
  if jsonb_typeof(j)<>'object' then continue;end if;
  if j ?& array['board_id','item_key','sub_id'] then perform ga_private.rm_hold_c3b3_address(p_owner,j);end if;
  if j ? 'suggestion_id' then perform ga_private.rm_hold_c3b3_suggestion(p_owner,j->>'suggestion_id');end if;
  if j ? 'task' and jsonb_typeof(j->'task')='object' and (j->'task' ?| array['board_id','item_key','sub_id']) then
   target:=ga_private.rm_hold_c2_uuid(j->>'rm_task_id');
   if j->>'rm_task_id' is not null and target is null then raise exception 'RM_HOLD_REPLAY_IDENTITY_UNRESOLVED' using errcode='42501';end if;
   perform ga_private.rm_hold_c3b3_address(p_owner,j->'task',target);
  end if;
  if j->>'doc'='task_tags' and j->>'path'='rm' and (j ? 'key' or j ? 'item_key') then
   perform ga_private.rm_hold_c3b3_tag(p_owner,coalesce(j->>'key',j->>'item_key'));
  end if;
 end loop;
end $$;

-- Candidate 19 deliberately keeps completion proof after a task is removed.
-- Its payload is the source address plus reserved event fields; the complete
-- source identity is effect.src_addr, not that enriched payload object.
create function ga_private.rm_hold_c3b3_completion(p_owner uuid,p_row jsonb) returns void
language plpgsql set search_path='' as $$
declare target_id uuid:=ga_private.rm_hold_c2_uuid(p_row->>'task_id');source_address jsonb:=p_row->'effect'->'src_addr';s public.roadmap_suggestions;
begin
 perform ga_private.rm_hold_c3b3_check_refs(p_owner,p_row);
 if p_row->>'auth_user_id' is distinct from p_owner::text or target_id is null
 or not exists(select from ga_private.roadmap_mirror_pairs p where p.auth_user_id=p_owner and p.task_id=target_id
  and p.address_hash=md5(source_address::text) and p.address=source_address)
 or p_row->'effect'->'payload' is distinct from source_address||jsonb_build_object('at',p_row->'effect'->'payload'->'at','suggestion_id',p_row->'suggestion_id')
 then raise exception 'RM_HOLD_REPLAY_IDENTITY_UNRESOLVED' using errcode='42501';end if;
 if p_row->>'suggestion_id' is not null then
  select * into s from public.roadmap_suggestions where id=p_row->>'suggestion_id';
  if found then
   perform ga_private.rm_hold_c3b3_task(p_owner,s.rm_task_id);
   if s.user_id is distinct from p_owner or s.task is distinct from source_address
    or s.rm_task_id is not null and s.rm_task_id is distinct from target_id
   then raise exception 'RM_HOLD_REPLAY_IDENTITY_CONFLICT' using errcode='42501';end if;
  end if;
 end if;
end $$;

-- Per-call evidence only. An unrelated unresolved receipt elsewhere in the
-- owner's account must not block an ordinary operation.
create function ga_private.rm_hold_c3b3_preflight(p_surface text,p_input jsonb,p_request uuid default null,p_operator uuid default null) returns void
language plpgsql set search_path='' as $$
declare actor uuid:=auth.uid();rel text;j jsonb;dependency record;event public.akatsuki_requests;
 target jsonb;seq_value bigint;request_value uuid;
begin
 if p_surface='recovery' then
  if current_user<>'postgres' or session_user<>'postgres' or p_operator is null then raise exception 'RM_HOLD_REPLAY_READ_DENIED' using errcode='42501';end if;
  actor:=p_operator;
 elsif p_operator is not null then raise exception 'RM_HOLD_REPLAY_READ_DENIED' using errcode='42501';end if;
 if not exists(select from auth.users where id=actor and email_confirmed_at is not null and is_anonymous is false)
 or (p_surface<>'recovery' and coalesce(auth.jwt()->>'is_anonymous','false')<>'false')
 then raise exception 'RM_HOLD_REPLAY_READ_DENIED' using errcode='42501';end if;
 -- Match the already reviewed original argument byte ceilings before any
 -- recursive JSON walk. The largest native document is candidate 11's 256 KiB
 -- import, so valid imports retain their complete existing allowance.
 if (p_surface='comparison' and octet_length((p_input->'patch')::text)>8192)
 or (p_surface='import' and octet_length((p_input->'document')::text)>262144)
 or (p_surface='reset' and octet_length((p_input->'tasks')::text)>32768)
 or (p_surface='edit' and octet_length((p_input->'tasks')::text)>65536)
 or (p_surface='log' and octet_length((p_input->'entry')::text)>32768)
 or (p_surface in ('create','structure') and octet_length((p_input->'payload')::text)>65536)
 or (p_surface='answer' and octet_length((p_input->'payload')::text)>16384)
 or (p_surface in ('shared-snapshot','shared-write') and octet_length((p_input->'target')::text)>4096)
 or (p_surface='shared-write' and octet_length((p_input->'change')::text)>32768)
 or (p_surface='publication-write' and octet_length((p_input->'change')::text)>16384)
 then raise exception 'RM_HOLD_REPLAY_INPUT_TOO_LARGE' using errcode='22023';end if;
 perform ga_private.rm_hold_lock(actor);
 perform ga_private.rm_hold_c3b3_json(actor,p_input);
 rel:=case p_surface
  when 'daily' then 'roadmap_daily_receipts' when 'comparison' then 'roadmap_comparison_receipts'
  when 'import' then 'roadmap_import_receipts' when 'reset' then 'roadmap_reset_receipts'
  when 'edit' then 'roadmap_task_edit_receipts' when 'log' then 'roadmap_log_receipts'
  when 'create' then 'roadmap_creation_receipts' when 'structure' then 'roadmap_structure_receipts'
  when 'answer' then 'roadmap_answer_receipts' when 'shared-write' then 'roadmap_shared_receipts'
  when 'publication-write' then 'roadmap_publication_receipts' end;
 if rel is not null and p_request is not null then
  for j in execute format('select to_jsonb(r) from ga_private.%I r where auth_user_id=$1 and request_id=$2',rel) using actor,p_request loop
   perform ga_private.rm_hold_c3b3_json(actor,j);
  end loop;
 end if;
 if p_surface='answer' then
  for j in select to_jsonb(r) from ga_private.roadmap_answer_receipts r where r.auth_user_id=actor and to_jsonb(r.seq)=p_input->'payload'->'seq' loop
   perform ga_private.rm_hold_c3b3_json(actor,j);
  end loop;
 elsif p_surface in ('prepare-done','reconcile-done') then
  for j in select to_jsonb(r) from ga_private.roadmap_done_requests r where r.auth_user_id=actor
   and (r.request_id=p_request or r.request_id in(select a.canonical_id from ga_private.roadmap_done_aliases a where a.auth_user_id=actor and a.request_id=p_request)
    or p_surface='prepare-done' and r.task_id=ga_private.rm_hold_c2_uuid(p_input->>'task_id') and not r.closed) loop
   perform ga_private.rm_hold_c3b3_completion(actor,j);
  end loop;
 elsif p_surface='done-recovery' then
  for j in select to_jsonb(r) from ga_private.roadmap_done_requests r
   left join public.akatsuki_requests h on h.user_id=r.auth_user_id and h.idempotency_key=r.effect->>'idempotency_key'
   where r.auth_user_id=actor and (not r.closed or h.reply_seq>r.last_reply_seq)
   order by h.reply_seq nulls last,r.created_at,r.request_id limit 100 loop
   perform ga_private.rm_hold_c3b3_completion(actor,j);
  end loop;
 elsif p_surface in ('shared-snapshot','shared-write') then
  target:=p_input->'target';
  if target->>'kind'='document' then
   for j in select to_jsonb(s) from public.akatsuki_state s where s.user_id=actor and s.doc=target->>'doc' and s.path=target->>'path' and s.item_key=target->>'key' loop
    perform ga_private.rm_hold_c3b3_json(actor,j);
   end loop;
  end if;
 elsif p_surface in ('publication-snapshot','publication-write') then
  for j in select to_jsonb(s) from public.roadmap_suggestions s where s.user_id=actor order by s.made_at desc,s.id desc limit 1 loop
   perform ga_private.rm_hold_c3b3_json(actor,j);
  end loop;
  for j in select to_jsonb(s) from public.akatsuki_state s where s.user_id=actor and s.doc='roadmap_now' and s.path='suggestion' and s.item_key='' loop
   perform ga_private.rm_hold_c3b3_json(actor,j);
  end loop;
 elsif p_surface in ('consumer','study-report','hub') then
  seq_value:=(p_input->>'seq')::bigint;
  select * into event from public.akatsuki_requests where user_id=actor and seq=seq_value;
  if found then
   if p_surface='hub' then
    -- Keep the original first-mirror and paired orphan/suppression state
    -- machine. A retained deleted target is valid historical proof here;
    -- active holds, foreign current targets and unresolved current rows are not.
    for dependency in select p.task_id from ga_private.roadmap_mirror_pairs p where p.auth_user_id=actor and p.address_hash=md5(event.src_addr::text) and p.address=event.src_addr loop
     perform ga_private.rm_hold_c3b3_task(actor,dependency.task_id);
    end loop;
    perform ga_private.rm_hold_c3b3_check_refs(actor,to_jsonb(event));
   else
    perform ga_private.rm_hold_c2_event(actor,event.from_app,event.to_app,event.kind,event.src_addr,event.payload);
    perform ga_private.rm_hold_c3b3_json(actor,to_jsonb(event));
    for rel in select unnest(array['roadmap_consumer_received','roadmap_consumer_acknowledged','roadmap_study_report_receipts']) loop
     for j in execute format('select to_jsonb(r) from ga_private.%I r where auth_user_id=$1 and seq=$2',rel) using actor,seq_value loop
      perform ga_private.rm_hold_c3b3_json(actor,j);
     end loop;
    end loop;
   end if;
  end if;
 elsif p_surface='recovery' then
  for j in select v from public.akatsuki_backup b cross join lateral jsonb_array_elements(case when jsonb_typeof(b.rows)='array' then b.rows else '[]'::jsonb end) q(v)
   where b.user_id=actor and to_jsonb(b.day)=p_input->'day' and b.tbl='akatsuki_state' and v->>'doc'=p_input->>'doc' and v->>'path'=p_input->>'path' loop
   perform ga_private.rm_hold_c3b3_json(actor,j);
  end loop;
  for j in select to_jsonb(s) from public.akatsuki_state s where s.user_id=actor and s.doc=p_input->>'doc' and s.path=p_input->>'path' loop
   perform ga_private.rm_hold_c3b3_json(actor,j);
  end loop;
 elsif p_surface='reminder' then
  for dependency in select b.user_id,b.task_id from public.akatsuki_broadcasts b where b.user_id=actor
   and (b.request_id=p_request or b.id=ga_private.rm_hold_c2_uuid(p_input->>'broadcast_id'))
   union all select b.user_id,b.task_id from public.akatsuki_broadcast_rules b where b.user_id=actor and b.id=ga_private.rm_hold_c2_uuid(p_input->>'rule_id') loop
   perform ga_private.rm_hold_c3b3_reminder(actor,dependency.task_id);
  end loop;
 end if;
end $$;

-- Native/shared history, recovery writes and source-only suggestion identities
-- remain guarded even when a retained privileged routine performs the DML.
create function ga_private.rm_hold_c3b3_identity_guard() returns trigger
language plpgsql security definer set search_path='' as $$
declare images jsonb[]:='{}';j jsonb;owner_id uuid;
begin
 if tg_op<>'INSERT' then images:=array_append(images,to_jsonb(old));end if;
 if tg_op<>'DELETE' then images:=array_append(images,to_jsonb(new));end if;
 foreach j in array images loop
  owner_id:=coalesce(j->>'auth_user_id',j->>'user_id')::uuid;
  perform ga_private.rm_hold_c3b3_json(owner_id,j);
 end loop;
 if tg_op='DELETE' then return old;end if;return new;
end $$;
do $$ declare r regclass;n text;begin
 for n in select name from ga_private.rm_hold_c3b2_history_relations() union all
  select unnest(array['roadmap_publication_receipts']) loop
  r:=format('ga_private.%I',n)::regclass;
  execute format('create trigger aa_rm_hold_c3b3_identity before insert or update or delete on %s for each row execute function ga_private.rm_hold_c3b3_identity_guard()',r);
 end loop;
 foreach r in array array['public.akatsuki_state'::regclass,'public.roadmap_suggestions'::regclass] loop
  execute format('create trigger aa_rm_hold_c3b3_identity before insert or update or delete on %s for each row execute function ga_private.rm_hold_c3b3_identity_guard()',r);
 end loop;
end $$;

-- The following exact source-checked injections add an outer PL/pgSQL block.
-- Original bodies, OIDs, parameter names/defaults, ACLs and configuration stay
-- intact; no renamed baseline or extra callable copy can bypass the gate.
create table ga_private.rm_hold_c3b3_routine_evidence(
 signature text primary key,routine oid not null,original_hash text not null,
 installed_hash text not null,original_catalog jsonb not null
);
alter table ga_private.rm_hold_c3b3_routine_evidence enable row level security;
revoke all on ga_private.rm_hold_c3b3_routine_evidence from public,anon,authenticated,service_role;

do $install_replay$ declare e record;p pg_proc;after_row pg_proc;before_value jsonb;ddl text;body text;begin
 for e in select * from (values
  ('public.ga_roadmap_set_daily_task(uuid,timestamp with time zone,boolean,text,uuid)','2e98874954dda617b50cd1928efec15e',
   $gate$perform ga_private.rm_hold_c3b3_preflight('daily',jsonb_build_object('task_id',p_task_id),p_request_id);$gate$),
  ('public.ga_roadmap_edit_comparison(uuid,timestamp with time zone,jsonb,uuid)','36201a22aaf8a60e1c5a9853f7e6e486',
   $gate$perform ga_private.rm_hold_c3b3_preflight('comparison',jsonb_build_object('comparison_id',p_comparison_id,'patch',p_patch),p_request_id);$gate$),
  ('public.ga_roadmap_preview_import(uuid)','96c88e20cf3d6a880a7ed89f89037850',
   $gate$perform ga_private.rm_hold_c3b3_preflight('preview',jsonb_build_object('comparison_id',p_comparison_id));$gate$),
  ('public.ga_roadmap_import_comparison(uuid,uuid,text,jsonb,uuid)','8173951256a5cafc7f0ba05855a7cf8c',
   $gate$perform ga_private.rm_hold_c3b3_preflight('import',jsonb_build_object('comparison_id',p_comparison_id,'task_id',p_task_id,'document',p_document),p_request_id);$gate$),
  ('public.ga_roadmap_reset_daily_tasks(jsonb,text,text,uuid)','d6ad2dfab3a07419629254b544d08853',
   $gate$perform ga_private.rm_hold_c3b3_preflight('reset',jsonb_build_object('tasks',p_tasks),p_request_id);$gate$),
  ('public.ga_roadmap_edit_tasks(jsonb,uuid)','b70c440ce8f4afeb0bd2e87c6f62db32',
   $gate$perform ga_private.rm_hold_c3b3_preflight('edit',jsonb_build_object('tasks',p_tasks),p_request_id);$gate$),
  ('public.ga_roadmap_add_log(uuid,jsonb,uuid)','c47550b759a1f4c30828377c3eb5053d',
   $gate$perform ga_private.rm_hold_c3b3_preflight('log',jsonb_build_object('entry_id',p_entry_id,'entry',p_entry),p_request_id);$gate$),
  ('public.ga_roadmap_create_tasks(jsonb,uuid)','8a70f4e6a64cefc816a961186758e9e7',
   $gate$perform ga_private.rm_hold_c3b3_preflight('create',jsonb_build_object('payload',p_payload),p_request_id);$gate$),
  ('public.ga_roadmap_structure(jsonb,uuid)','5aa2a45fd8ba294b781e60dc4ffa4913',
   $gate$perform ga_private.rm_hold_c3b3_preflight('structure',jsonb_build_object('payload',p_payload),p_request_id);$gate$),
  ('public.ga_roadmap_answer_suggestion(jsonb,uuid)','1fa15e20dcfa7904309936a7f142117e',
   $gate$perform ga_private.rm_hold_c3b3_preflight('answer',jsonb_build_object('payload',p_payload),p_request_id);$gate$),
  ('public.ga_roadmap_prepare_done(uuid,uuid,text)','40c6303b745bf410dac1f7fa69592b9c',
   $gate$perform ga_private.rm_hold_c3b3_preflight('prepare-done',jsonb_build_object('task_id',p_task_id,'suggestion_id',p_suggestion_id),p_request_id);$gate$),
  ('public.ga_roadmap_reconcile_done(uuid)','44791fc257a4de781b123e72aeaa3086',
   $gate$perform ga_private.rm_hold_c3b3_preflight('reconcile-done','{}'::jsonb,p_request_id);$gate$),
  ('public.ga_roadmap_done_recovery()','a509f5659b107def5fb010f7918aabdc',
   $gate$perform ga_private.rm_hold_c3b3_preflight('done-recovery','{}'::jsonb);$gate$),
  ('public.ga_roadmap_receive_study_report(bigint)','91110bf2f842397f2895e5cd6baf4e81',
   $gate$perform ga_private.rm_hold_c3b3_preflight('study-report',jsonb_build_object('seq',p_seq));$gate$),
  ('ga_private.roadmap_shared_snapshot(jsonb,boolean)','09a4d947e8fbd3b2efc2fc8c487e525d',
   $gate$perform ga_private.rm_hold_c3b3_preflight('shared-snapshot',jsonb_build_object('target',p_target));$gate$),
  ('ga_private.ga_roadmap_shared_write(jsonb,text,jsonb,uuid)','dee632c3cbe6d6d500148a07d91ebaac',
   $gate$perform ga_private.rm_hold_c3b3_preflight('shared-write',jsonb_build_object('target',p_target,'change',p_change),p_request_id);$gate$),
  ('ga_private.roadmap_publication_snapshot(boolean)','1be0874cf5b183d22724d22ad2e2822d',
   $gate$perform ga_private.rm_hold_c3b3_preflight('publication-snapshot','{}'::jsonb);$gate$),
  ('public.ga_roadmap_publication_write(text,jsonb,uuid)','0d79ddaf590ca9d8a9387bb9f800ab22',
   $gate$perform ga_private.rm_hold_c3b3_preflight('publication-write',jsonb_build_object('change',p_change),p_request_id);$gate$),
  ('ga_private.state_recovery_snapshot(uuid,date,text,text,boolean)','50e19de51b3ef99d70cc1724a84061ff',
   $gate$perform ga_private.rm_hold_c3b3_preflight('recovery',jsonb_build_object('day',p_day,'doc',p_doc,'path',p_path),null,p_user);$gate$),
  ('ga_private.roadmap_consumer_event(bigint,text)','15b664d13062ab37da464619e808e9f3',
   $gate$perform ga_private.rm_hold_c3b3_preflight('consumer',jsonb_build_object('seq',p_seq));$gate$),
  ('ga_private.roadmap_hub_event(uuid,bigint)','ca1599276a5bf6e2b2a6b79894be97b4',
   $gate$if p_actor is distinct from auth.uid() then raise exception 'RM_HOLD_REPLAY_READ_DENIED' using errcode='42501';end if;
perform ga_private.rm_hold_c3b3_preflight('hub',jsonb_build_object('seq',p_seq));$gate$),
  ('public.akatsuki_broadcast_create(text,text,timestamp with time zone,text,integer,text,text,uuid)','bd84a208bc0a76d9bc90e602f1e29d1e',
   $gate$perform ga_private.rm_hold_c3b3_preflight('reminder','{}'::jsonb,p_request_id);$gate$),
  -- R067 already has the reviewed single-call explicit reminder-root adaptation.
  ('public.akatsuki_broadcast_rule_to_time(uuid,text,text,timestamp with time zone,integer,text,text)','565f3198429632564f0685654d6d23b7',
   $gate$perform ga_private.rm_hold_c3b3_preflight('reminder',jsonb_build_object('rule_id',p_id),p_id);$gate$),
  ('public.akatsuki_conditioned_save(uuid,uuid,text,text,timestamp with time zone,text,integer,text,text,uuid,jsonb)','f56cc3dbd09034990e5d1c0dc32c4b5d',
   $gate$perform ga_private.rm_hold_c3b3_preflight('reminder',jsonb_build_object('broadcast_id',p_id,'rule_id',p_arrival_id),coalesce(p_arrival_id,p_request_id));$gate$)
 ) v(signature,hash,prelude) loop
  select * into p from pg_proc where oid=to_regprocedure(e.signature);
  if not found or p.prokind<>'f' or p.prolang<>(select oid from pg_language where lanname='plpgsql')
   or pg_get_userbyid(p.proowner)<>'postgres' or md5(replace(p.prosrc,chr(13),''))<>e.hash
  then raise exception 'RM C3B3 replay source changed: %',e.signature;end if;
  before_value:=to_jsonb(p)-'prosrc';ddl:=pg_get_functiondef(p.oid);
  if length(ddl)-length(replace(ddl,p.prosrc,''))<>length(p.prosrc)
  then raise exception 'RM C3B3 replay source is not uniquely embedded: %',e.signature;end if;
  body:=E'\nbegin\n'||e.prelude||E'\n'||p.prosrc||case when right(rtrim(p.prosrc),1)=';' then '' else ';' end||E'\nend\n';
  execute replace(ddl,p.prosrc,body);
  select * into after_row from pg_proc where oid=to_regprocedure(e.signature);
  if before_value is distinct from to_jsonb(after_row)-'prosrc'
  then raise exception 'RM C3B3 replay routine identity/default/ACL/config changed: %',e.signature;end if;
  insert into ga_private.rm_hold_c3b3_routine_evidence values(e.signature,p.oid,e.hash,md5(replace(after_row.prosrc,chr(13),'')),before_value);
 end loop;
end $install_replay$;

create function ga_private.rm_hold_c3b3_catalog() returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('routine_count',count(*),
  'preserved',coalesce(bool_and(coalesce(e.routine=p.oid and e.original_catalog=to_jsonb(p)-'prosrc',false)),false),
  'intact',coalesce(bool_and(coalesce(e.installed_hash=md5(replace(p.prosrc,chr(13),'')),false)),false),
  'routines',jsonb_agg(jsonb_build_object('signature',e.signature,'oid',p.oid,'original_hash',e.original_hash,
   'installed_hash',e.installed_hash,'acl',p.proacl,'defaults',pg_get_expr(p.proargdefaults,0),'config',p.proconfig)
   order by e.signature))
 from ga_private.rm_hold_c3b3_routine_evidence e left join pg_proc p on p.oid=e.routine
$$;

revoke all on function ga_private.rm_hold_c3b3_task(uuid,uuid,boolean),
 ga_private.rm_hold_c3b3_address(uuid,jsonb,uuid),ga_private.rm_hold_c3b3_tag(uuid,text),
 ga_private.rm_hold_c3b3_reminder(uuid,uuid),ga_private.rm_hold_c3b3_suggestion(uuid,text),
 ga_private.rm_hold_c3b3_refs(jsonb),ga_private.rm_hold_c3b3_check_refs(uuid,jsonb),ga_private.rm_hold_c3b3_completion(uuid,jsonb),
 ga_private.rm_hold_c3b3_json(uuid,jsonb),ga_private.rm_hold_c3b3_preflight(text,jsonb,uuid,uuid),
 ga_private.rm_hold_c3b3_identity_guard(),ga_private.rm_hold_c3b3_catalog() from public,anon,authenticated,service_role;
notify pgrst,'reload schema';
commit;
