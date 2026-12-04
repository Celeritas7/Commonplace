-- RM-A5B1 DISPOSABLE PROTOTYPE ONLY. Never run on General_apps.
-- Install only AFTER complete unchanged C3C qualification has returned.
-- Then install the separate A5B1 protection/catalog additions before any call.
-- This does not install a production contract, wire a client or grant admission.
begin;
set local search_path='';
set local timezone='UTC';
set local lock_timeout='5s';
set local statement_timeout='60s';
do $a5b1_install$
declare evidence jsonb;
begin
 if current_user<>'postgres' or session_user<>'postgres'
 or current_setting('server_version_num')::int/10000<>17
 or current_setting('rm_a5b1.fixture',true) is distinct from 'synthetic-only'
 or to_regprocedure('ga_private.rm_hold_c3b3_catalog()') is null
 or to_regprocedure('ga_private.rm_hold_c2_unknown_fk()') is null
 or to_regprocedure('ga_private.rm_hold_c3b3_preflight(text,jsonb,uuid,uuid)') is null
 then raise exception 'RM_A5B1_DISPOSABLE_PREDECESSOR_REQUIRED';end if;
 evidence:=ga_private.rm_hold_c3b3_catalog();
 if evidence->>'routine_count' is distinct from '24'
 or evidence->>'preserved' is distinct from 'true'
 or evidence->>'intact' is distinct from 'true'
 or ga_private.rm_hold_c2_unknown_fk()
 or not exists(select from pg_catalog.pg_proc p
  where p.oid='ga_private.rm_hold_c3b3_preflight(text,jsonb,uuid,uuid)'::regprocedure
  and pg_catalog.pg_get_userbyid(p.proowner)='postgres' and not p.prosecdef
  and p.proconfig=array['search_path=""'] and p.prokind='f'
  and pg_catalog.md5(pg_catalog.replace(p.prosrc,pg_catalog.chr(13),''))='d08c7cef95018bb6ff242bf02694db04')
 then raise exception 'RM_A5B1_DISPOSABLE_PREDECESSOR_CHANGED';end if;
 if to_regclass('ga_private.roadmap_native_completion_receipts') is not null
 or to_regprocedure('public.ga_roadmap_native_completion_snapshot(uuid,text)') is not null
 or to_regprocedure('public.ga_roadmap_set_native_completion(uuid,timestamptz,boolean,jsonb,uuid)') is not null
 then raise exception 'RM_A5B1_ALREADY_PRESENT';end if;
end $a5b1_install$;

-- Full immutable evidence, with no FK that deletes it with a live target.
-- Protection of this new history is additive; the original ten-history list
-- and its exact dependency inventory are never rewritten by this prototype.
create table ga_private.roadmap_native_completion_receipts (
 auth_user_id uuid not null,
 request_id uuid not null,
 task_id uuid not null,
 payload jsonb not null,
 before_task jsonb not null,
 after_task jsonb not null,
 before_suggestion jsonb,
 after_suggestion jsonb,
 task_changed boolean not null,
 suggestion_changed boolean not null,
 created_at timestamptz not null default clock_timestamp(),
 primary key(auth_user_id,request_id),
 constraint rm_a5b1_native_receipt_images check (
  jsonb_typeof(payload)='object' and jsonb_typeof(before_task)='object' and jsonb_typeof(after_task)='object'
  and ((before_suggestion is null and after_suggestion is null)
   or (before_suggestion is not null and after_suggestion is not null
    and jsonb_typeof(before_suggestion)='object' and jsonb_typeof(after_suggestion)='object')))
);
alter table ga_private.roadmap_native_completion_receipts enable row level security;
revoke all on ga_private.roadmap_native_completion_receipts from public,anon,authenticated,service_role;

-- An exact owned snapshot, never a latest-suggestion lookup or capability grant.
-- The full PostgreSQL text and hash preserve nullable/opaque suggestion values.
create function public.ga_roadmap_native_completion_snapshot(p_task_id uuid,p_suggestion_id text)
returns jsonb language plpgsql security definer set search_path='' set timezone='UTC' as $native_snapshot$
declare actor uuid:=auth.uid();task public.roadmap_tasks;suggestion public.roadmap_suggestions;
 suggestion_result jsonb:=null;
begin
 -- Current identity is locked BEFORE any owner/request advisory wait.
 perform from auth.users where id=actor and email_confirmed_at is not null and is_anonymous is false for share;
 if not found or coalesce(auth.jwt()->>'is_anonymous','false')<>'false'
 then raise exception 'RM_NATIVE_COMPLETION_ACCESS_DENIED' using errcode='42501';end if;
 perform from ga_private.roadmap_control where id and not paused for share;
 if not found then raise exception 'RM_NATIVE_COMPLETION_ACCESS_DENIED' using errcode='42501';end if;
 if p_task_id is null or (p_suggestion_id is not null and
  (octet_length(p_suggestion_id) not between 1 and 200 or p_suggestion_id!~'[^[:space:]]'))
 then raise exception 'RM_NATIVE_COMPLETION_INVALID_INPUT' using errcode='22023';end if;
 perform ga_private.rm_a5b1_native_preflight(p_task_id,p_suggestion_id,null);
 select * into task from public.roadmap_tasks where id=p_task_id and user_id=actor for share;
 if not found then raise exception 'RM_NATIVE_COMPLETION_TARGET_UNAVAILABLE' using errcode='42501';end if;
 perform ga_private.rm_a5b1_native_assert_target(actor,p_task_id);
 if task.kind is distinct from 'task' or task.done is null or task.updated_at is null or not isfinite(task.updated_at)
 or task.tags is null or array_position(task.tags,null) is not null
 or task.tags&&array['daily-routine','wf','orphaned','wf-orphan']
 or octet_length(to_jsonb(task)::text)>65536
 then raise exception 'RM_NATIVE_COMPLETION_TARGET_UNAVAILABLE' using errcode='42501';end if;
 if p_suggestion_id is not null then
  select * into suggestion from public.roadmap_suggestions where id=p_suggestion_id and user_id=actor for share;
  if not found then raise exception 'RM_NATIVE_COMPLETION_SUGGESTION_UNAVAILABLE' using errcode='42501';end if;
  if suggestion.rm_task_id is distinct from p_task_id
   or jsonb_typeof(suggestion.task) is distinct from 'object'
   or suggestion.task->>'board_id' is distinct from 'rm'
   or suggestion.task->>'sub_id' is distinct from p_task_id::text
   or jsonb_typeof(suggestion.task->'item_key') is distinct from 'string'
   or suggestion.task->>'item_key'!~'[^[:space:]]'
   or octet_length(to_jsonb(suggestion)::text)>65536
  then raise exception 'RM_NATIVE_COMPLETION_SUGGESTION_IDENTITY_CONFLICT' using errcode='42501';end if;
  -- item_key and any extra address fields remain exact historical evidence.
  -- No parent/category/folder identity is inferred from this address.
  perform ga_private.rm_hold_c2_suggestion_row(actor,suggestion.rm_task_id,suggestion.task);
  suggestion_result:=jsonb_build_object('id',suggestion.id,
   'revision',encode(sha256(convert_to(to_jsonb(suggestion)::text,'UTF8')),'hex'),
   'before_image',to_jsonb(suggestion)::text);
 end if;
 return jsonb_build_object('protocol','rm-a5b1-native-completion-v1',
  'task',to_jsonb(task)-'user_id','suggestion',suggestion_result);
end $native_snapshot$;

create function public.ga_roadmap_set_native_completion(p_task_id uuid,p_expected_updated_at timestamptz,
 p_done boolean,p_suggestion jsonb,p_request_id uuid)
returns jsonb language plpgsql security definer set search_path='' set timezone='UTC' as $native_completion$
declare actor uuid:=auth.uid();task public.roadmap_tasks;written public.roadmap_tasks;
 suggestion public.roadmap_suggestions;written_suggestion public.roadmap_suggestions;
 prior ga_private.roadmap_native_completion_receipts;saved ga_private.roadmap_native_completion_receipts;
 mode text;sid text;request jsonb;replayed boolean;task_changed boolean;suggestion_changed boolean:=false;
 before_task jsonb;after_task jsonb;before_suggestion jsonb:=null;after_suggestion jsonb:=null;
 saved_expected jsonb;receipt_time timestamptz;suggestion_time timestamptz;suggestion_result jsonb:=null;
begin
 perform from auth.users where id=actor and email_confirmed_at is not null and is_anonymous is false for share;
 if not found or coalesce(auth.jwt()->>'is_anonymous','false')<>'false'
 then raise exception 'RM_NATIVE_COMPLETION_ACCESS_DENIED' using errcode='42501';end if;
 perform from ga_private.roadmap_control where id and not paused for share;
 if not found then raise exception 'RM_NATIVE_COMPLETION_ACCESS_DENIED' using errcode='42501';end if;
 if p_task_id is null or p_expected_updated_at is null or not isfinite(p_expected_updated_at)
 or p_done is null or p_request_id is null or jsonb_typeof(p_suggestion) is distinct from 'object'
 or octet_length(p_suggestion::text)>2048
 then raise exception 'RM_NATIVE_COMPLETION_INVALID_INPUT' using errcode='22023';end if;
 mode:=p_suggestion->>'mode';
 if mode='none' then
  if p_suggestion is distinct from '{"mode":"none"}'::jsonb
  then raise exception 'RM_NATIVE_COMPLETION_INVALID_INPUT' using errcode='22023';end if;
 elsif mode='exact' then
  if not p_done or p_suggestion-array['mode','id','expected_revision']<>'{}'::jsonb
   or jsonb_typeof(p_suggestion->'id') is distinct from 'string'
   or octet_length(p_suggestion->>'id') not between 1 and 200 or p_suggestion->>'id'!~'[^[:space:]]'
   or jsonb_typeof(p_suggestion->'expected_revision') is distinct from 'string'
   or p_suggestion->>'expected_revision'!~'^[0-9a-f]{64}$'
  then raise exception 'RM_NATIVE_COMPLETION_INVALID_INPUT' using errcode='22023';end if;
  sid:=p_suggestion->>'id';
 else raise exception 'RM_NATIVE_COMPLETION_INVALID_INPUT' using errcode='22023';
 end if;
 -- The successor checks current input AND retained original receipt identities.
 -- Its unchanged C3C predecessor owns the current-identity/owner-lock ordering.
 perform ga_private.rm_a5b1_native_preflight(p_task_id,sid,p_request_id);
 select * into task from public.roadmap_tasks where id=p_task_id and user_id=actor for update;
 if not found then raise exception 'RM_NATIVE_COMPLETION_TARGET_UNAVAILABLE' using errcode='42501';end if;
 perform ga_private.rm_a5b1_native_assert_target(actor,p_task_id);
 if task.kind is distinct from 'task' or task.done is null or task.updated_at is null or not isfinite(task.updated_at)
 or task.tags is null or array_position(task.tags,null) is not null
 or task.tags&&array['daily-routine','wf','orphaned','wf-orphan']
 or octet_length(to_jsonb(task)::text)>65536
 then raise exception 'RM_NATIVE_COMPLETION_TARGET_UNAVAILABLE' using errcode='42501';end if;
 if mode='exact' then
  select * into suggestion from public.roadmap_suggestions where id=sid and user_id=actor for update;
  if not found then raise exception 'RM_NATIVE_COMPLETION_SUGGESTION_UNAVAILABLE' using errcode='42501';end if;
  if suggestion.rm_task_id is distinct from p_task_id
   or jsonb_typeof(suggestion.task) is distinct from 'object'
   or suggestion.task->>'board_id' is distinct from 'rm'
   or suggestion.task->>'sub_id' is distinct from p_task_id::text
   or jsonb_typeof(suggestion.task->'item_key') is distinct from 'string'
   or suggestion.task->>'item_key'!~'[^[:space:]]'
   or octet_length(to_jsonb(suggestion)::text)>65536
  then raise exception 'RM_NATIVE_COMPLETION_SUGGESTION_IDENTITY_CONFLICT' using errcode='42501';end if;
  perform ga_private.rm_hold_c2_suggestion_row(actor,suggestion.rm_task_id,suggestion.task);
 end if;
 request:=jsonb_build_object('task_id',p_task_id,'expected_updated_at',extract(epoch from p_expected_updated_at),
  'done',p_done,'suggestion',p_suggestion);
 select * into prior from ga_private.roadmap_native_completion_receipts
  where auth_user_id=actor and request_id=p_request_id for update;
 replayed:=found;
 if replayed then
  if prior.payload is distinct from request
  then raise exception 'RM_NATIVE_COMPLETION_REQUEST_REUSED' using errcode='22023';end if;
  -- A receipt is evidence of the original request, never authority to repeat it.
  if prior.task_id is distinct from p_task_id
   or prior.before_task->>'id' is distinct from p_task_id::text or prior.after_task->>'id' is distinct from p_task_id::text
   or prior.before_task->>'user_id' is distinct from actor::text or prior.after_task->>'user_id' is distinct from actor::text
   or prior.after_task->'done' is distinct from to_jsonb(p_done)
   or prior.task_changed is distinct from (prior.before_task->'done' is distinct from prior.after_task->'done')
   or (prior.before_task-array['done','updated_at']) is distinct from (prior.after_task-array['done','updated_at'])
   or (not prior.task_changed and prior.before_task is distinct from prior.after_task)
   or (mode='none' and (prior.before_suggestion is not null or prior.after_suggestion is not null or prior.suggestion_changed))
   or (mode='exact' and (prior.before_suggestion is null or prior.after_suggestion is null or not prior.suggestion_changed
    or prior.before_suggestion->>'id' is distinct from sid or prior.after_suggestion->>'id' is distinct from sid
    or prior.before_suggestion->>'user_id' is distinct from actor::text or prior.after_suggestion->>'user_id' is distinct from actor::text
    or encode(sha256(convert_to(prior.before_suggestion::text,'UTF8')),'hex') is distinct from p_suggestion->>'expected_revision'
    or prior.before_suggestion->'done_at' is distinct from 'null'::jsonb
    or prior.after_suggestion->'done_at' is null or prior.after_suggestion->'done_at'='null'::jsonb
    or (prior.before_suggestion-'done_at') is distinct from (prior.after_suggestion-'done_at')))
  then raise exception 'RM_NATIVE_COMPLETION_HISTORY_NOT_CONFIRMED' using errcode='40001';end if;
  task_changed:=prior.task_changed;suggestion_changed:=prior.suggestion_changed;
 else
  if task.updated_at is distinct from p_expected_updated_at
  then raise exception 'RM_NATIVE_COMPLETION_TASK_CHANGED' using errcode='40001';end if;
  before_task:=to_jsonb(task);after_task:=before_task;task_changed:=task.done is distinct from p_done;
  if mode='exact' then
   before_suggestion:=to_jsonb(suggestion);
   if encode(sha256(convert_to(before_suggestion::text,'UTF8')),'hex') is distinct from p_suggestion->>'expected_revision'
   then raise exception 'RM_NATIVE_COMPLETION_SUGGESTION_CHANGED' using errcode='40001';end if;
   -- Check real current time AFTER any row-lock wait. No cached/latest-row path.
   if suggestion.done_at is not null or coalesce(suggestion.missed,false)
    or suggestion.answer is not null and suggestion.answer not in ('start')
    or suggestion.until is null or not isfinite(suggestion.until) or suggestion.until<=clock_timestamp()
   then raise exception 'RM_NATIVE_COMPLETION_SUGGESTION_NOT_LIVE' using errcode='40001';end if;
  end if;
  if task_changed then
   update public.roadmap_tasks set done=p_done where id=p_task_id and user_id=actor returning * into written;
   if not found or written.updated_at is null or not isfinite(written.updated_at)
    or written.updated_at is not distinct from task.updated_at
    or (to_jsonb(written)-'updated_at') is distinct from ((before_task||jsonb_build_object('done',p_done))-'updated_at')
   then raise exception 'RM_NATIVE_COMPLETION_WRITE_NOT_CONFIRMED' using errcode='40001';end if;
   task:=written;after_task:=to_jsonb(task);
  end if;
  if mode='exact' then
   suggestion_time:=clock_timestamp();
   update public.roadmap_suggestions set done_at=suggestion_time where id=sid and user_id=actor returning * into written_suggestion;
   if not found or to_jsonb(written_suggestion) is distinct from (before_suggestion||jsonb_build_object('done_at',suggestion_time))
   then raise exception 'RM_NATIVE_COMPLETION_WRITE_NOT_CONFIRMED' using errcode='40001';end if;
   suggestion:=written_suggestion;after_suggestion:=to_jsonb(suggestion);suggestion_changed:=true;
  end if;
  receipt_time:=clock_timestamp();
  saved_expected:=jsonb_build_object('auth_user_id',actor,'request_id',p_request_id,'task_id',p_task_id,'payload',request,
   'before_task',before_task,'after_task',after_task,'before_suggestion',before_suggestion,'after_suggestion',after_suggestion,
   'task_changed',task_changed,'suggestion_changed',suggestion_changed,'created_at',receipt_time);
  insert into ga_private.roadmap_native_completion_receipts(auth_user_id,request_id,task_id,payload,
   before_task,after_task,before_suggestion,after_suggestion,task_changed,suggestion_changed,created_at)
  values(actor,p_request_id,p_task_id,request,before_task,after_task,before_suggestion,after_suggestion,task_changed,suggestion_changed,receipt_time)
  returning * into saved;
  if not found or to_jsonb(saved) is distinct from saved_expected
  then raise exception 'RM_NATIVE_COMPLETION_HISTORY_NOT_CONFIRMED' using errcode='40001';end if;
  -- RETURNING alone cannot detect an AFTER-trigger mutation or deletion.
  select * into saved from ga_private.roadmap_native_completion_receipts where auth_user_id=actor and request_id=p_request_id;
  if not found or to_jsonb(saved) is distinct from saved_expected
  then raise exception 'RM_NATIVE_COMPLETION_HISTORY_NOT_CONFIRMED' using errcode='40001';end if;
  select * into task from public.roadmap_tasks where id=p_task_id and user_id=actor;
  if not found or to_jsonb(task) is distinct from after_task
  then raise exception 'RM_NATIVE_COMPLETION_WRITE_NOT_CONFIRMED' using errcode='40001';end if;
  if mode='exact' then
   select * into suggestion from public.roadmap_suggestions where id=sid and user_id=actor;
   if not found or to_jsonb(suggestion) is distinct from after_suggestion
   then raise exception 'RM_NATIVE_COMPLETION_WRITE_NOT_CONFIRMED' using errcode='40001';end if;
  end if;
 end if;
 if mode='exact' then
  suggestion_result:=jsonb_build_object('id',suggestion.id,
   'revision',encode(sha256(convert_to(to_jsonb(suggestion)::text,'UTF8')),'hex'),
   'before_image',to_jsonb(suggestion)::text);
 end if;
 -- Later task/suggestion changes are returned as CURRENT state on replay.
 -- Unticking never reopens a suggestion; none never selects one implicitly.
 return jsonb_build_object('protocol','rm-a5b1-native-completion-v1','request_id',p_request_id,'replayed',replayed,
  'original_task_changed',task_changed,'original_suggestion_changed',suggestion_changed,'suggestion_mode',mode,
  'task',to_jsonb(task)-'user_id','suggestion',suggestion_result);
end $native_completion$;
revoke all on function public.ga_roadmap_native_completion_snapshot(uuid,text),
 public.ga_roadmap_set_native_completion(uuid,timestamptz,boolean,jsonb,uuid) from public,anon,authenticated,service_role;
grant execute on function public.ga_roadmap_native_completion_snapshot(uuid,text),
 public.ga_roadmap_set_native_completion(uuid,timestamptz,boolean,jsonb,uuid) to authenticated;
notify pgrst,'reload schema';
commit;
