-- RM-A5B1 DISPOSABLE PROTOTYPE ONLY. Never run on General_apps.
-- Install only after the ENTIRE unchanged C3C acceptance has returned and its
-- exact catalog has been captured, then the native completion prototype.
-- This is an additive successor: no historical helper, trigger, receipt list,
-- replay wrapper, source identity, admission row or FK inventory is rewritten.
begin;
set local search_path='';
do $fixture$
declare replay jsonb;
begin
 if current_user<>'postgres' or session_user<>'postgres'
 or current_setting('server_version_num')::int/10000<>17
 or current_setting('rm_a4d2c.fixture',true) is distinct from 'synthetic-only'
 or current_setting('rm_a5b1.fixture',true) is distinct from 'synthetic-only'
 or to_regclass('ga_private.roadmap_native_completion_receipts') is null
 or to_regprocedure('public.ga_roadmap_native_completion_snapshot(uuid,text)') is null
 or to_regprocedure('public.ga_roadmap_set_native_completion(uuid,timestamp with time zone,boolean,jsonb,uuid)') is null
 then raise exception 'RM A5B1 protection requires the completed disposable C3C successor fixture';end if;
 replay:=ga_private.rm_hold_c3b3_catalog();
 if replay->>'routine_count' is distinct from '24' or replay->>'preserved' is distinct from 'true'
 or replay->>'intact' is distinct from 'true' or ga_private.rm_hold_c2_unknown_fk()
 or (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='ga_private' and p.proname like 'rm\_hold\_%' escape '\')<>42
 or (select count(*) from pg_trigger t where not t.tgisinternal and t.tgname like '%rm\_hold%' escape '\')<>88
 or (select md5(replace(prosrc,chr(13),'')) from pg_proc
  where oid='ga_private.rm_hold_c3b3_preflight(text,jsonb,uuid,uuid)'::regprocedure)
  is distinct from 'd08c7cef95018bb6ff242bf02694db04'
 then raise exception 'RM A5B1 requires the intact historical C3C protection catalog';end if;
end $fixture$;

-- The common C3B3 task guard deliberately permits an authoritative mirror
-- pair. An ordinary-only operation needs the stricter independent boundary
-- below, including untagged pair/link/history evidence. No such evidence is
-- used to create a pair or to identify an original source.
create function ga_private.rm_a5b1_native_assert_target(p_owner uuid,p_task uuid) returns void
language plpgsql set search_path='' as $$
declare t public.roadmap_tasks;ancestor public.roadmap_tasks;parent uuid;seen uuid[]:=array[p_task];depth integer:=0;
begin
 perform ga_private.rm_hold_lock(p_owner);
 perform ga_private.rm_hold_c3b3_task(p_owner,p_task,true);
 select * into t from public.roadmap_tasks where id=p_task and user_id=p_owner;
 if not found or t.kind is distinct from 'task'
 or coalesce(t.tags,'{}')&&array['daily-routine','wf','orphaned','wf-orphan']
 or exists(select from ga_private.roadmap_mirror_pairs p where p.task_id=p_task)
 or exists(select from ga_private.roadmap_done_requests r where r.task_id=p_task)
 or exists(select from public.akatsuki_links l where
  (l.a_app='rm' and ga_private.rm_hold_c2_uuid(l.a_addr->>'id')=p_task)
  or (l.b_app='rm' and ga_private.rm_hold_c2_uuid(l.b_addr->>'id')=p_task))
 then raise exception 'RM_NATIVE_COMPLETION_TARGET_REVIEW_REQUIRED' using errcode='42501';end if;
 -- Resolve the exact current owned parent chain, including intermediate
 -- folders. A full task beforeimage only contains its immediate parent UUID;
 -- it cannot establish the safety of a missing, cyclic or protected ancestor.
 parent:=t.parent_id;
 while parent is not null loop
  if depth>=64 or parent=any(seen) then
   raise exception 'RM_NATIVE_COMPLETION_ANCESTRY_UNRESOLVED' using errcode='42501';end if;
  seen:=array_append(seen,parent);depth:=depth+1;
  perform ga_private.rm_hold_c3b3_task(p_owner,parent,true);
  select * into ancestor from public.roadmap_tasks where id=parent and user_id=p_owner;
  if not found or ancestor.kind is distinct from 'group'
  or coalesce(ancestor.tags,'{}')&&array['daily-routine','wf','orphaned','wf-orphan']
  or exists(select from ga_private.roadmap_mirror_pairs p where p.task_id=parent)
  or exists(select from ga_private.roadmap_done_requests r where r.task_id=parent)
  or exists(select from public.akatsuki_links l where
   (l.a_app='rm' and ga_private.rm_hold_c2_uuid(l.a_addr->>'id')=parent)
   or (l.b_app='rm' and ga_private.rm_hold_c2_uuid(l.b_addr->>'id')=parent))
  then raise exception 'RM_NATIVE_COMPLETION_ANCESTRY_UNRESOLVED' using errcode='42501';end if;
  parent:=ancestor.parent_id;
 end loop;
end $$;

-- Both RPCs call this before their request/row locks. C3C still owns the
-- original auth-row SHARE and nonwaiting owner lock. Its historical surface
-- table is unchanged: the new receipt is explicitly inspected here instead.
-- A receipt is retry evidence, never a capability or an account lease.
create function ga_private.rm_a5b1_native_preflight(p_task uuid,p_suggestion text default null,p_request uuid default null) returns void
language plpgsql set search_path='' as $$
declare actor uuid:=auth.uid();r ga_private.roadmap_native_completion_receipts;
begin
 perform 1 from auth.users where id=actor and email_confirmed_at is not null and is_anonymous is false for share;
 if not found or coalesce(auth.jwt()->>'is_anonymous','false')<>'false'
 then raise exception 'RM_HOLD_REPLAY_READ_DENIED' using errcode='42501';end if;
 perform 1 from ga_private.roadmap_control where id and not paused for share;
 if not found then raise exception 'RM_NATIVE_COMPLETION_UNAVAILABLE' using errcode='42501';end if;
 perform ga_private.rm_hold_c3b3_preflight('native-completion',
  jsonb_build_object('task_id',p_task,'suggestion_id',p_suggestion),p_request);
 perform ga_private.rm_a5b1_native_assert_target(actor,p_task);
 if p_request is not null then
  select * into r from ga_private.roadmap_native_completion_receipts
   where auth_user_id=actor and request_id=p_request;
  if found then
   perform ga_private.rm_hold_c3b3_json(actor,to_jsonb(r));
   perform ga_private.rm_a5b1_native_assert_target(actor,r.task_id);
  end if;
 end if;
end $$;

-- Immutable full before/after history also stays protected through retained
-- definer paths. Check BOTH images before refusing every rewrite or deletion;
-- INSERT must describe the same verified actor and currently ordinary target.
-- No caller-set GUC acts as an insertion or rewrite capability.
create function ga_private.rm_a5b1_native_receipt_guard() returns trigger
language plpgsql security definer set search_path='' as $$
declare images jsonb[]:='{}';j jsonb;owner_id uuid;target_id uuid;
begin
 if tg_op='TRUNCATE' then raise exception 'RM_NATIVE_COMPLETION_HISTORY_IMMUTABLE' using errcode='42501';end if;
 if tg_op<>'INSERT' then images:=array_append(images,to_jsonb(old));end if;
 if tg_op<>'DELETE' then images:=array_append(images,to_jsonb(new));end if;
 foreach j in array images loop
  owner_id:=(j->>'auth_user_id')::uuid;target_id:=(j->>'task_id')::uuid;
  perform ga_private.rm_hold_lock(owner_id);
  perform ga_private.rm_hold_c3b3_json(owner_id,j);
  if j->'before_task'->>'id' is distinct from target_id::text
  or j->'after_task'->>'id' is distinct from target_id::text
  or j->'before_task'->>'user_id' is distinct from owner_id::text
  or j->'after_task'->>'user_id' is distinct from owner_id::text
  or (j->'before_suggestion'<>'null'::jsonb and (
   j->'before_suggestion'->>'user_id' is distinct from owner_id::text
   or j->'after_suggestion'->>'user_id' is distinct from owner_id::text
   or j->'before_suggestion'->>'id' is distinct from j->'after_suggestion'->>'id'))
  then raise exception 'RM_NATIVE_COMPLETION_HISTORY_IDENTITY_CONFLICT' using errcode='42501';end if;
 end loop;
 if tg_op<>'INSERT' then raise exception 'RM_NATIVE_COMPLETION_HISTORY_IMMUTABLE' using errcode='42501';end if;
 if new.auth_user_id is distinct from auth.uid()
 then raise exception 'RM_HOLD_REPLAY_READ_DENIED' using errcode='42501';end if;
 perform ga_private.rm_a5b1_native_preflight(new.task_id,new.before_suggestion->>'id',new.request_id);
 return new;
end $$;

-- The original rm_hold_direct_evidence_clear() intentionally retains its ten
-- historical relation inventory and its original return value. This separate
-- guard closes the actual preserve/release ledger mutation for the new history.
-- It scans the complete retained receipt, including UUID values AND keys, as
-- conservative possible dependencies. It does not infer source identity.
create function ga_private.rm_a5b1_native_hold_history_guard() returns trigger
language plpgsql security definer set search_path='' as $$
declare images jsonb[]:='{}';j jsonb;owner_id uuid;target_id uuid;
begin
 if tg_op='TRUNCATE' then raise exception 'RM_NATIVE_COMPLETION_HOLD_HISTORY_IMMUTABLE' using errcode='42501';end if;
 if tg_op<>'INSERT' then images:=array_append(images,to_jsonb(old));end if;
 if tg_op<>'DELETE' then images:=array_append(images,to_jsonb(new));end if;
 foreach j in array images loop
  owner_id:=(j->>'owner_id')::uuid;target_id:=(j->>'task_id')::uuid;
  perform ga_private.rm_hold_lock(owner_id);
  if ga_private.rm_hold_c2_unknown_fk() then
   raise exception 'RM_HOLD_REVIEW_STALE_OR_CONFLICT' using errcode='40001';end if;
  if exists(select from ga_private.roadmap_native_completion_receipts r
   where r.task_id=target_id or exists(
    select from ga_private.rm_hold_c3b3_refs(to_jsonb(r)) refs where refs.ref=target_id))
  then raise exception 'RM_NATIVE_COMPLETION_HISTORY_REVIEW_REQUIRED' using errcode='40001';end if;
 end loop;
 if tg_op='DELETE' then return old;end if;return new;
end $$;

create trigger aa_rm_a5b1_native_receipt before insert or update or delete
 on ga_private.roadmap_native_completion_receipts for each row
 execute function ga_private.rm_a5b1_native_receipt_guard();
create trigger aa_rm_a5b1_native_receipt_truncate before truncate
 on ga_private.roadmap_native_completion_receipts for each statement
 execute function ga_private.rm_a5b1_native_receipt_guard();
create trigger aa_rm_a5b1_native_hold_history before insert or update or delete
 on ga_private.rm_recovery_hold_decisions for each row
 execute function ga_private.rm_a5b1_native_hold_history_guard();
create trigger aa_rm_a5b1_native_hold_truncate before truncate
 on ga_private.rm_recovery_hold_decisions for each statement
 execute function ga_private.rm_a5b1_native_hold_history_guard();

revoke all on function ga_private.rm_a5b1_native_assert_target(uuid,uuid),
 ga_private.rm_a5b1_native_preflight(uuid,text,uuid),ga_private.rm_a5b1_native_receipt_guard(),
 ga_private.rm_a5b1_native_hold_history_guard() from public,anon,authenticated,service_role;
commit;
