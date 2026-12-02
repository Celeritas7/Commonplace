-- RM-A4D2C1 DISPOSABLE PROTOTYPE ONLY; not a General_apps installation candidate.
-- Keep candidate 21B and candidate 19 admission checks unchanged.
begin;
set local search_path=pg_catalog,public;
do $$ begin
 if current_user<>'postgres' or current_setting('rm_a4d2c.fixture',true) is distinct from 'synthetic-only'
 then raise exception 'RM hold prototype requires explicit disposable fixture'; end if;
 if to_regprocedure('public.ga_roadmap_receive_task_event(bigint)') is null
 or to_regprocedure('ga_private.rm_a3b_legacy_fence()') is null
 then raise exception 'RM hold prototype requires 21B'; end if;
end $$;

create table ga_private.rm_recovery_hold_decisions(
 decision_id uuid primary key, owner_id uuid not null, task_id uuid not null,
 row_digest text not null check(row_digest ~ '^[0-9a-f]{64}$'),
 before_image jsonb not null, review_ref text not null check(length(btrim(review_ref)) between 1 and 512),
 held_at timestamptz not null default now(),
 release_id uuid unique, release_ref text, released_at timestamptz,
 check((release_id is null and release_ref is null and released_at is null)
 or (release_id is not null and length(btrim(release_ref)) between 1 and 512 and released_at is not null))
);
create unique index rm_hold_one_active_task on ga_private.rm_recovery_hold_decisions(task_id) where release_id is null;
alter table ga_private.rm_recovery_hold_decisions enable row level security;
revoke all on ga_private.rm_recovery_hold_decisions from public,anon,authenticated,service_role;

-- UTC and full JSON row, not title/tag similarity. These fingerprints carry no source identity.
create function ga_private.rm_hold_digest(t public.roadmap_tasks) returns text
language sql stable set search_path='' set timezone='UTC' as $$
 select encode(sha256(convert_to(to_jsonb(t)::text,'UTF8')),'hex')
$$;
create function ga_private.rm_hold_active(p_id uuid) returns boolean
language sql volatile set search_path='' as $$
 select exists(select from ga_private.rm_recovery_hold_decisions h where h.task_id=p_id and h.release_id is null)
$$;
-- Checked RPCs acquire control/owner locks before row locks. A row trigger might
-- already own a row lock: never WAIT for this advisory lock in a trigger.
-- Reject older transaction snapshots. A failed lock is retryable, never success.
create function ga_private.rm_hold_lock(p_owner uuid) returns void
language plpgsql set search_path='' as $$ begin
 if p_owner is null or current_setting('transaction_isolation')<>'read committed'
 or not pg_try_advisory_xact_lock(hashtextextended(p_owner::text,15015))
 then raise exception 'RM_HOLD_RETRY_CURRENT_OWNER' using errcode='40001';end if;
end $$;
create function ga_private.rm_hold_direct_evidence_clear(p_id uuid) returns boolean
language sql volatile set search_path='' as $$
 select not (
 exists(select from public.roadmap_tasks where parent_id=p_id)
 or exists(select from public.roadmap_study_sessions where task_id=p_id)
 or exists(select from public.roadmap_daily_logs where task_id=p_id)
 or exists(select from public.roadmap_task_resources where task_id=p_id)
 or exists(select from public.roadmap_comparisons where task_id=p_id)
 or exists(select from public.roadmap_suggestions where rm_task_id=p_id)
 or exists(select from ga_private.roadmap_done_requests where task_id=p_id)
 or exists(select from ga_private.roadmap_mirror_pairs where task_id=p_id)
 or exists(select from public.akatsuki_links l where
 (l.a_app='rm' and lower(l.a_addr->>'id')=p_id::text) or
 (l.b_app='rm' and lower(l.b_addr->>'id')=p_id::text))
 or exists(select from public.akatsuki_requests q where q.to_app='rm' and q.kind='session.completed'
 and (lower(q.payload->>'task_id')=p_id::text or lower(q.payload->>'taskId')=p_id::text)))
$$;
create function ga_private.rm_hold_preserve(p_owner uuid,p_task uuid,p_decision uuid,p_digest text,p_review text) returns void
language plpgsql set search_path='' set timezone='UTC' as $$
declare t public.roadmap_tasks;
begin
 if current_user<>'postgres' or p_decision is null or p_digest is null or p_digest!~'^[0-9a-f]{64}$'
 or p_review is null or length(btrim(p_review)) not between 1 and 512
 then raise exception 'RM_HOLD_EXACT_REVIEW_REQUIRED' using errcode='42501';end if;
 perform from ga_private.roadmap_control where id for share;
 if not found then raise exception 'RM_HOLD_CONTROL_MISSING' using errcode='40001';end if;
 perform ga_private.rm_hold_lock(p_owner);
 select * into t from public.roadmap_tasks where id=p_task and user_id=p_owner for update;
 if not found or t.kind is distinct from 'task' or not(coalesce(t.tags,'{}')&&array['wf','orphaned','wf-orphan'])
 or t.done is distinct from false or t.streak<>0 or t.streak_day is not null
 or ga_private.rm_hold_digest(t) is distinct from p_digest
 or ga_private.rm_hold_active(p_task) or not ga_private.rm_hold_direct_evidence_clear(p_task)
 then raise exception 'RM_HOLD_REVIEW_STALE_OR_CONFLICT' using errcode='40001';end if;
 insert into ga_private.rm_recovery_hold_decisions(decision_id,owner_id,task_id,row_digest,before_image,review_ref)
 values(p_decision,p_owner,p_task,p_digest,to_jsonb(t),p_review);
end $$;
create function ga_private.rm_hold_release(p_owner uuid,p_task uuid,p_decision uuid,p_release uuid,p_digest text,p_review text) returns void
language plpgsql set search_path='' as $$
declare t public.roadmap_tasks;
begin
 if current_user<>'postgres' or p_release is null or p_release=p_decision or p_review is null
 or length(btrim(p_review)) not between 1 and 512
 then raise exception 'RM_HOLD_RELEASE_REVIEW_REQUIRED' using errcode='42501';end if;
 perform from ga_private.roadmap_control where id for share;
 if not found then raise exception 'RM_HOLD_CONTROL_MISSING' using errcode='40001';end if;
 perform ga_private.rm_hold_lock(p_owner);
 select * into t from public.roadmap_tasks where id=p_task and user_id=p_owner for update;
 if not found or ga_private.rm_hold_digest(t) is distinct from p_digest
 or not ga_private.rm_hold_direct_evidence_clear(p_task)
 then raise exception 'RM_HOLD_RELEASE_STALE' using errcode='40001';end if;
 update ga_private.rm_recovery_hold_decisions set release_id=p_release,release_ref=p_review,released_at=now()
 where decision_id=p_decision and owner_id=p_owner and task_id=p_task and release_id is null and row_digest=p_digest;
 if not found then raise exception 'RM_HOLD_RELEASE_STALE' using errcode='40001';end if;
end $$;

-- This guard is additional to existing RLS, checked writers and candidate 21B.
-- It is deliberately SECURITY DEFINER to see private ledger and foreign references.
-- It is a trigger/internal helper only, not an authenticated RPC.
create function ga_private.rm_hold_assert_target(p_owner uuid,p_id uuid,p_unpaired boolean) returns void
language plpgsql set search_path='' as $$
declare t public.roadmap_tasks;
begin
 if p_id is null then return;end if;
 select * into t from public.roadmap_tasks where id=p_id;
 if found and t.user_id is distinct from p_owner then
  raise exception 'RM_HOLD_TARGET_UNAVAILABLE' using errcode='42501';end if;
 perform ga_private.rm_hold_lock(p_owner);
 if ga_private.rm_hold_active(p_id) or (p_unpaired and coalesce(t.tags,'{}')&&array['wf','orphaned','wf-orphan']
 and not exists(select from ga_private.roadmap_mirror_pairs p where p.task_id=p_id and p.auth_user_id=p_owner))
 then raise exception 'RM_HOLD_TARGET_PROTECTED' using errcode='42501';end if;
end $$;
create function ga_private.rm_hold_task_guard() returns trigger
language plpgsql security definer set search_path='' as $$
declare d record;
begin
 if tg_op='TRUNCATE' then raise exception 'RM_HOLD_TRUNCATE_DENIED' using errcode='42501';end if;
 if tg_op<>'INSERT' then
  perform ga_private.rm_hold_assert_target(old.user_id,old.id,true);
  -- Protect ancestor mutations that move/delete protected descendants.
  if tg_op='DELETE' or (tg_op='UPDATE' and new.parent_id is distinct from old.parent_id) then
   for d in with recursive tree(id,user_id) as (
    select t.id,t.user_id from public.roadmap_tasks t where t.parent_id=old.id
    union select t.id,t.user_id from public.roadmap_tasks t join tree x on t.parent_id=x.id
   ) select * from tree loop
    perform ga_private.rm_hold_assert_target(old.user_id,d.id,true);
   end loop;
  end if;
 end if;
 if tg_op<>'DELETE' then
  if tg_op='UPDATE' and (new.user_id is distinct from old.user_id or new.id is distinct from old.id) then
   raise exception 'RM_HOLD_IDENTITY_CHANGE_DENIED' using errcode='42501';end if;
  perform ga_private.rm_hold_lock(new.user_id);
  perform ga_private.rm_hold_assert_target(new.user_id,new.parent_id,true);
  if ga_private.rm_hold_active(new.id) then raise exception 'RM_HOLD_TARGET_PROTECTED' using errcode='42501';end if;
  return new;
 end if;
 return old;
end $$;

-- Old and new references, not just INSERT. Both directions of link identities.
-- Pair/link creation for a new legitimate checked mirror is left to candidate 21B;
-- an active hold is never allowed to overlap a pair or a link.
create function ga_private.rm_hold_reference_guard() returns trigger
language plpgsql security definer set search_path='' as $$
declare j jsonb; refs jsonb[]:='{}'; own uuid; target text; col text;
begin
 if tg_op='TRUNCATE' then raise exception 'RM_HOLD_TRUNCATE_DENIED' using errcode='42501';end if;
 if tg_op<>'INSERT' then refs:=array_append(refs,to_jsonb(old));end if;
 if tg_op<>'DELETE' then refs:=array_append(refs,to_jsonb(new));end if;
 foreach j in array refs loop
  if tg_relid='ga_private.roadmap_mirror_pairs'::regclass then
   own:=(j->>'auth_user_id')::uuid;
   perform ga_private.rm_hold_lock(own);
   perform ga_private.rm_hold_assert_target(own,(j->>'task_id')::uuid,false);
  elsif tg_relid='public.akatsuki_links'::regclass then
   own:=(j->>'user_id')::uuid;
   if j->>'a_app'='rm' or j->>'b_app'='rm' then
    perform ga_private.rm_hold_lock(own);
    foreach col in array array['a','b'] loop
     if j->>(col||'_app')='rm' then
      target:=j->(col||'_addr')->>'id';
      if target~*'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
       perform ga_private.rm_hold_assert_target(own,target::uuid,false);
      end if;
     end if;
    end loop;
   end if;
  else
   own:=(j->>'user_id')::uuid;
   perform ga_private.rm_hold_lock(own);
   col:=case when tg_relid='public.roadmap_suggestions'::regclass then 'rm_task_id' else 'task_id' end;
   perform ga_private.rm_hold_assert_target(own,(j->>col)::uuid,true);
  end if;
 end loop;
 if tg_op='DELETE' then return old;end if;
 return new;
end $$;
create trigger rm_hold_task_guard before insert or update or delete on public.roadmap_tasks
 for each row execute function ga_private.rm_hold_task_guard();
create trigger rm_hold_task_truncate before truncate on public.roadmap_tasks
 for each statement execute function ga_private.rm_hold_task_guard();
do $$ declare rel regclass;begin
 foreach rel in array array['public.roadmap_study_sessions'::regclass,'public.roadmap_daily_logs'::regclass,
 'public.roadmap_task_resources'::regclass,'public.roadmap_comparisons'::regclass,'public.roadmap_suggestions'::regclass,
 'public.akatsuki_links'::regclass,'ga_private.roadmap_mirror_pairs'::regclass] loop
  execute format('create trigger rm_hold_reference_guard before insert or update or delete on %s for each row execute function ga_private.rm_hold_reference_guard()',rel);
  execute format('create trigger rm_hold_reference_truncate before truncate on %s for each statement execute function ga_private.rm_hold_reference_guard()',rel);
 end loop;
end $$;

-- Owner-scoped, minimal read-only projection. No before images, evidence refs,
-- decision IDs, source addresses or other owners. A digest describes this
-- snapshot only; it is not an authorization token. Always unqualified in C1.
create function public.ga_roadmap_recovery_hold_projection() returns jsonb
language plpgsql stable security definer set search_path='' set timezone='UTC' as $$
declare actor uuid:=auth.uid(); items jsonb;
begin
 if not exists(select from auth.users where id=actor and email_confirmed_at is not null and is_anonymous is false)
 or coalesce(auth.jwt()->>'is_anonymous','false')<>'false'
 then raise exception 'RM_HOLD_READ_DENIED' using errcode='42501';end if;
 select coalesce(jsonb_agg(jsonb_build_object('task_id',t.id,'state',
  case when h.decision_id is not null then
   case when h.owner_id=actor and h.row_digest=ga_private.rm_hold_digest(t) then 'held' else 'conflict' end
   when exists(select from ga_private.roadmap_mirror_pairs p where p.task_id=t.id and p.auth_user_id=actor) then 'paired-review-required'
   else 'unresolved' end,'row_digest',ga_private.rm_hold_digest(t)) order by t.id),'[]')
 into items from public.roadmap_tasks t
 left join ga_private.rm_recovery_hold_decisions h on h.task_id=t.id and h.release_id is null
 where t.user_id=actor and (h.decision_id is not null or coalesce(t.tags,'{}')&&array['wf','orphaned','wf-orphan']);
 return jsonb_build_object('owner_id',actor,'qualified',false,'revision',encode(sha256(convert_to(items::text,'UTF8')),'hex'),'records',items);
end $$;
revoke all on function ga_private.rm_hold_digest(public.roadmap_tasks),ga_private.rm_hold_active(uuid),
 ga_private.rm_hold_lock(uuid),ga_private.rm_hold_direct_evidence_clear(uuid),ga_private.rm_hold_preserve(uuid,uuid,uuid,text,text),
 ga_private.rm_hold_release(uuid,uuid,uuid,uuid,text,text),ga_private.rm_hold_assert_target(uuid,uuid,boolean),
 ga_private.rm_hold_task_guard(),ga_private.rm_hold_reference_guard(),public.ga_roadmap_recovery_hold_projection()
 from public,anon,authenticated,service_role;
grant execute on function public.ga_roadmap_recovery_hold_projection() to authenticated;
commit;
