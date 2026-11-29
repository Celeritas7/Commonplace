-- REVIEW CANDIDATE ONLY. Requires reviewed 01/03/09/18/23 and their dependencies.
-- Owner-authorized atomic suggestion publication. No hosted installation.
begin;
set local search_path=pg_catalog,public;
set local lock_timeout='5s';
set local statement_timeout='60s';
lock table public.roadmap_tasks,public.roadmap_suggestions,public.akatsuki_state in access exclusive mode;
lock table ga_private.roadmap_control,ga_private.roadmap_shared_access,ga_private.roadmap_shared_receipts,
 ga_private.roadmap_mirror_access,ga_private.roadmap_mirror_pairs in share mode;

do $$ declare expected record;relation regclass;role_name text;begin
 if not exists(select from ga_private.roadmap_control where id and not paused) then raise exception 'review Roadmap control';end if;
 for expected in select * from (values
  ('roadmap_tasks','eb99159acb9018231039d6f9a56099b8','7f5547fc577c69982d59b02eebde7def','6e5ad134423e598a1d667c79425df4ae'),
  ('roadmap_suggestions','b856cfbe3cc4fddc75f2f582a6263c89','f613f7151e3e3fc883fb847840533bc7','d41d8cd98f00b204e9800998ecf8427e'),
  ('akatsuki_state','5c2c406a954ce832af041de9b3b341c1','43b8d1d987d9604deb8208c9d3a2857b',null)
 ) t(tbl,columns_hash,constraints_hash,triggers_hash) loop
  relation:=format('public.%I',expected.tbl)::regclass;
  if not exists(select from pg_class where oid=relation and relkind='r' and relrowsecurity and pg_get_userbyid(relowner)='postgres')
   or (select md5(string_agg(a.attname||':'||format_type(a.atttypid,a.atttypmod)||':'||a.attnotnull::text||':'||coalesce(pg_get_expr(d.adbin,d.adrelid),''),'|' order by a.attnum))
    from pg_attribute a left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum where a.attrelid=relation and a.attnum>0 and not a.attisdropped) is distinct from expected.columns_hash
   or (select md5(string_agg(conname||':'||pg_get_constraintdef(oid)||':'||convalidated,E'\n' order by conname)) from pg_constraint where conrelid=relation) is distinct from expected.constraints_hash
   or expected.triggers_hash is not null and (select md5(coalesce(string_agg(tgname||':'||pg_get_triggerdef(oid)||':'||tgenabled::text,E'\n' order by tgname),'')) from pg_trigger where tgrelid=relation and not tgisinternal) is distinct from expected.triggers_hash
   or (select count(*) from pg_policies where schemaname='public' and tablename=expected.tbl)<>1
   or not exists(select from pg_policies where schemaname='public' and tablename=expected.tbl and cmd='ALL' and roles='{authenticated}'
    and permissive='PERMISSIVE' and qual='(user_id = auth.uid())' and with_check=qual)
   then raise exception 'review suggestion publication catalog: %',expected.tbl;end if;
 end loop;
 if (select count(*) from pg_trigger where tgrelid='public.akatsuki_state'::regclass and not tgisinternal)<>1
  or not exists(select from pg_trigger where tgrelid='public.akatsuki_state'::regclass and tgname='akatsuki_state_guard'
    and tgfoid='public.akatsuki_state_guard()'::regprocedure and tgtype=23 and tgenabled='O' and tgqual is null)
  or not exists(select from pg_proc where oid='public.akatsuki_state_guard()'::regprocedure and not prosecdef
    and pg_get_userbyid(proowner)='postgres' and proconfig=array['search_path=""'] and md5(replace(prosrc,chr(13),''))='8e83354731a30a550f8e58eb7de6d861')
  then raise exception 'review candidate 23 state trigger';end if;
 if not exists(select from pg_proc where oid='ga_private.roadmap_shared_snapshot(jsonb,boolean)'::regprocedure and not prosecdef
  and pg_get_userbyid(proowner)='postgres' and proconfig=array['search_path=""'] and md5(replace(prosrc,chr(13),''))='09a4d947e8fbd3b2efc2fc8c487e525d')
  or not exists(select from pg_proc where oid='public.ga_roadmap_shared_write(jsonb,text,jsonb,uuid)'::regprocedure and prosecdef
  and pg_get_userbyid(proowner)='postgres' and proconfig @> array['search_path=""','TimeZone=UTC','lock_timeout=5s','statement_timeout=15s']
  and cardinality(proconfig)=4 and md5(replace(prosrc,chr(13),''))='dee632c3cbe6d6d500148a07d91ebaac')
  then raise exception 'review candidate 23 shared writer';end if;
 foreach relation in array array['ga_private.roadmap_control'::regclass,'ga_private.roadmap_shared_access'::regclass,
   'ga_private.roadmap_shared_receipts'::regclass,'ga_private.roadmap_mirror_access'::regclass,'ga_private.roadmap_mirror_pairs'::regclass] loop
  if not exists(select from pg_class where oid=relation and relkind='r' and relrowsecurity and pg_get_userbyid(relowner)='postgres')
   or exists(select from pg_trigger where tgrelid=relation and not tgisinternal) or exists(select from pg_policy where polrelid=relation)
   or exists(select from pg_class c cross join lateral aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) x
    where c.oid=relation and (x.grantee<>c.relowner or x.grantor<>c.relowner))
   or exists(select from pg_attribute where attrelid=relation and attacl is not null and cardinality(attacl)>0)
   then raise exception 'review private publication dependency: %',relation;end if;
  foreach role_name in array array['anon','authenticated','service_role'] loop
   if has_table_privilege(role_name,relation,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    or has_any_column_privilege(role_name,relation,'SELECT,INSERT,UPDATE,REFERENCES')
    then raise exception 'review private publication grants: %',relation;end if;
  end loop;
 end loop;
end $$;

-- Keep the exact shared-writer implementation and receipts. Its old generic
-- public entry point no longer accepts the coupled suggestion path.
alter function public.ga_roadmap_shared_write(jsonb,text,jsonb,uuid) set schema ga_private;
revoke all on function ga_private.ga_roadmap_shared_write(jsonb,text,jsonb,uuid) from public,anon,authenticated,service_role restrict;
do $$ declare routine regprocedure;role_name text;begin
 foreach routine in array array['ga_private.ga_roadmap_shared_write(jsonb,text,jsonb,uuid)'::regprocedure,
  'ga_private.roadmap_shared_snapshot(jsonb,boolean)'::regprocedure] loop
  if exists(select from pg_proc p cross join lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) x
    where p.oid=routine and (x.grantee<>p.proowner or x.grantor<>p.proowner))
   then raise exception 'review private shared routine grants: %',routine;end if;
  foreach role_name in array array['anon','authenticated','service_role'] loop
   if has_function_privilege(role_name,routine,'execute') then raise exception 'review private shared routine execution: %',routine;end if;
  end loop;
 end loop;
end $$;
create function public.ga_roadmap_shared_write(p_target jsonb,p_expected_revision text,p_change jsonb,p_request_id uuid)
returns jsonb language plpgsql security definer set search_path='' set timezone='UTC' set lock_timeout='5s' set statement_timeout='15s' as $$
begin
 if p_target->>'doc'='roadmap_now' and p_target->>'path'='suggestion' then
  raise exception 'use coupled suggestion publication' using errcode='42501';end if;
 return ga_private.ga_roadmap_shared_write(p_target,p_expected_revision,p_change,p_request_id);
end $$;

create table ga_private.roadmap_publication_access(
 auth_user_id uuid primary key,enabled boolean not null default false,
 review_ref text not null check(length(btrim(review_ref))>0)
);
create table ga_private.roadmap_publication_receipts(
 auth_user_id uuid not null,request_id uuid not null,expected_revision text not null,change jsonb not null,
 applied_revision text not null,created_at timestamptz not null default now(),primary key(auth_user_id,request_id)
);
alter table ga_private.roadmap_publication_access enable row level security;
alter table ga_private.roadmap_publication_receipts enable row level security;
revoke all on ga_private.roadmap_publication_access,ga_private.roadmap_publication_receipts from public,anon,authenticated,service_role;

create function ga_private.roadmap_publication_snapshot(p_write boolean) returns jsonb
language plpgsql set search_path='' as $$
declare actor uuid:=auth.uid();latest jsonb;banner jsonb;state jsonb;begin
 perform from ga_private.roadmap_control where id and not paused for share;
 if not found then raise exception 'publication access denied' using errcode='42501';end if;
 perform from auth.users where id=actor and email_confirmed_at is not null and is_anonymous is false
  and coalesce(auth.jwt()->>'is_anonymous','false')='false' for share;
 if not found then raise exception 'publication access denied' using errcode='42501';end if;
 perform from ga_private.roadmap_publication_access where auth_user_id=actor and enabled for share;
 if not found then raise exception 'publication review required' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,15015));
 -- Legacy insert/update/delete paths do not take the owner lock. Lock the task
 -- and suggestion relations in structural-deletion order, then shared state.
 lock table public.roadmap_tasks in share mode;
 if p_write then lock table public.roadmap_suggestions in share row exclusive mode;
 else lock table public.roadmap_suggestions in share mode;end if;
 banner:=ga_private.roadmap_shared_snapshot('{"kind":"document","doc":"roadmap_now","path":"suggestion","key":""}'::jsonb,p_write);
 select to_jsonb(s) into latest from public.roadmap_suggestions s where user_id=actor order by made_at desc,id desc limit 1;
 state:=jsonb_build_object('suggestion',latest,'banner',banner);
 return state||jsonb_build_object('protocol','roadmap.publication.v1','owner',actor,'revision',md5(state::text));
end $$;

create function ga_private.roadmap_publication_live(s public.roadmap_suggestions,instant timestamptz) returns boolean
language sql immutable set search_path='' as $$
 select s.id is not null and s.done_at is null and s.missed is distinct from true
  and (s.answer is null or s.answer='start') and s.until>instant
$$;

-- Validate the exact target against a current owned task, and (for WF) the
-- checked private mirror pair; app names and headers do not attest a sender.
create function ga_private.roadmap_publication_task(p_actor uuid,p_task uuid,p_address jsonb,p_title text,p_updated timestamptz,p_check_version boolean)
returns void language plpgsql set search_path='' as $$
declare t public.roadmap_tasks;begin
 if jsonb_typeof(p_address) is distinct from 'object' or octet_length(p_address::text)>4096
  or not p_address ?& array['board_id','item_key','sub_id'] or exists(select from jsonb_each(p_address) e
   where e.key in ('board_id','item_key','sub_id') and (jsonb_typeof(e.value)<>'string' or e.value#>>'{}'!~'[^[:space:]]'))
  then raise exception 'invalid publication address' using errcode='22023';end if;
 select * into t from public.roadmap_tasks where id=p_task and user_id=p_actor;
 if not found then raise exception 'publication task unavailable' using errcode='42501';end if;
 if t.kind is distinct from 'task' or t.done is distinct from false or t.tags is null or t.tags && array['parked','orphaned']
  or t.title is distinct from p_title or p_check_version and (p_updated is null or t.updated_at is distinct from p_updated)
  then raise exception 'publication task changed' using errcode='40001';end if;
 if p_address->>'board_id'='rm' then
  if p_address->>'sub_id' is distinct from t.id::text or 'wf'=any(t.tags)
   or exists(select from ga_private.roadmap_mirror_pairs where auth_user_id=p_actor and task_id=t.id)
   then raise exception 'publication native address changed' using errcode='40001';end if;
 else
  perform from ga_private.roadmap_mirror_access where auth_user_id=p_actor and enabled for share;
  if not found then raise exception 'mirror review required for publication' using errcode='42501';end if;
  if not ('wf'=any(t.tags)) then raise exception 'publication mirror changed' using errcode='40001';end if;
  perform from ga_private.roadmap_mirror_pairs where auth_user_id=p_actor and task_id=t.id and address_hash=md5(p_address::text)
   and address=p_address and not suppressed and not source_deleted for share;
  if not found then raise exception 'publication mirror changed' using errcode='40001';end if;
 end if;
end $$;

create function public.ga_roadmap_publication_read() returns jsonb
language plpgsql security definer set search_path='' set timezone='UTC' set lock_timeout='5s' set statement_timeout='15s' as $$
begin return ga_private.roadmap_publication_snapshot(false);end $$;

create function public.ga_roadmap_publication_write(p_expected_revision text,p_change jsonb,p_request_id uuid) returns jsonb
language plpgsql security definer set search_path='' set timezone='UTC' set lock_timeout='5s' set statement_timeout='15s' as $$
declare actor uuid:=auth.uid();before_value jsonb;after_value jsonb;prior ga_private.roadmap_publication_receipts;
 prev public.roadmap_suggestions;current_row public.roadmap_suggestions;written public.roadmap_suggestions;
 original_row jsonb;expected_row jsonb;proposed jsonb;banner_value jsonb;banner_change jsonb;banner_result jsonb;
 instant timestamptz;until_value timestamptz;task_stamp timestamptz;task_id uuid;reason_value text;op text;live boolean;
 publication_target constant jsonb:='{"kind":"document","doc":"roadmap_now","path":"suggestion","key":""}'::jsonb;
begin
 before_value:=ga_private.roadmap_publication_snapshot(true);
 if p_request_id is null or p_expected_revision is null or p_expected_revision!~'^[0-9a-f]{32}$'
  or jsonb_typeof(p_change) is distinct from 'object' then raise exception 'invalid publication request' using errcode='22023';end if;
 select * into prior from ga_private.roadmap_publication_receipts where auth_user_id=actor and request_id=p_request_id;
 if found then
  if prior.expected_revision is distinct from p_expected_revision or prior.change is distinct from p_change
   then raise exception 'original publication request changed' using errcode='22023';end if;
  return jsonb_build_object('protocol','roadmap.publication.v1','owner',actor,'request_id',p_request_id,
   'expected_revision',p_expected_revision,'change',p_change,'status','saved','replayed',true,
   'applied_revision',prior.applied_revision,'current',before_value);
 end if;
 if exists(select from ga_private.roadmap_shared_receipts where auth_user_id=actor and request_id=p_request_id)
  then raise exception 'publication request requires receipt reconciliation' using errcode='40001';end if;
 if octet_length(p_change::text)>16384 or exists(
  with recursive nodes(v,depth) as (select p_change,0 union all
   select child.v,n.depth+1 from nodes n cross join lateral(
    select a.value v from jsonb_array_elements(case when jsonb_typeof(n.v)='array' then n.v else '[]'::jsonb end) a
    union all select e.value v from jsonb_each(case when jsonb_typeof(n.v)='object' then n.v else '{}'::jsonb end) e
   ) child where n.depth<21) select from nodes where depth>20)
  then raise exception 'invalid publication input bounds' using errcode='22023';end if;
 op:=p_change->>'op';
 if op='publish' then
  if (select count(*) from jsonb_object_keys(p_change))<>3 or not p_change ?& array['op','suggestion','replace_reason']
   or jsonb_typeof(p_change->'suggestion') is distinct from 'object' then raise exception 'invalid publish operation' using errcode='22023';end if;
 elsif op='clear' then
  if (select count(*) from jsonb_object_keys(p_change))<>2 or not p_change ? 'replace_reason'
   then raise exception 'invalid clear operation' using errcode='22023';end if;
 elsif op='sync' then
  if (select count(*) from jsonb_object_keys(p_change))<>1 then raise exception 'invalid sync operation' using errcode='22023';end if;
 else raise exception 'invalid publication operation' using errcode='22023';end if;
 if op<>'sync' then
  if jsonb_typeof(p_change->'replace_reason') not in ('string','null') or
   p_change->>'replace_reason' is not null and p_change->>'replace_reason' not in ('not doable here','not enough time')
   then raise exception 'invalid replacement reason' using errcode='22023';end if;
  reason_value:=p_change->>'replace_reason';
 end if;
 if before_value->>'revision' is distinct from p_expected_revision then
  return jsonb_build_object('protocol','roadmap.publication.v1','owner',actor,'request_id',p_request_id,
   'expected_revision',p_expected_revision,'change',p_change,'status','conflict','replayed',false,'current',before_value);
 end if;
 instant:=clock_timestamp();
 select * into prev from public.roadmap_suggestions where user_id=actor order by made_at desc,id desc limit 1;
 original_row:=case when prev.id is null then null else to_jsonb(prev) end;
 current_row:=prev;
 live:=coalesce(ga_private.roadmap_publication_live(prev,instant),false);
 -- Never silently adopt an unrecognized legacy live banner. A private
 -- coupled receipt still identifies its exact banner after suggestion deletion.
 if before_value->'banner'->'record'->>'deleted_at' is null
  and before_value->'banner'->'record' is distinct from 'null'::jsonb then
  banner_value:=before_value->'banner'->'record'->'value';
  if jsonb_typeof(banner_value) is distinct from 'object' or not exists(
   select from public.roadmap_suggestions s where s.user_id=actor and s.id=banner_value->>'id'
    and s.task=banner_value->'task' and s.task->>'board_id'<>'rm')
   and not exists(select from ga_private.roadmap_publication_receipts p
    join ga_private.roadmap_shared_receipts r on r.auth_user_id=p.auth_user_id and r.request_id=p.request_id
    where p.auth_user_id=actor and r.target=publication_target and r.change=jsonb_build_object('op','put','value',banner_value))
   then raise exception 'existing banner requires reconciliation' using errcode='40001';end if;
 end if;
 if op='publish' then
  proposed:=p_change->'suggestion';
  if (select count(*) from jsonb_object_keys(proposed))<>10 or not proposed ?& array['id','task','rm_task_id','task_updated_at','title','level','ctx','tone_step','say','until']
   or jsonb_typeof(proposed->'id') is distinct from 'string' or octet_length(proposed->>'id') not between 1 and 200
   or jsonb_typeof(proposed->'rm_task_id') is distinct from 'string' or jsonb_typeof(proposed->'task_updated_at') is distinct from 'string'
   or jsonb_typeof(proposed->'title') is distinct from 'string' or octet_length(proposed->>'title') not between 1 and 4096
   or jsonb_typeof(proposed->'say') is distinct from 'string' or octet_length(proposed->>'say') not between 1 and 4096
   or jsonb_typeof(proposed->'ctx') is distinct from 'object'
   or jsonb_typeof(proposed->'tone_step') is distinct from 'number' or proposed->>'tone_step'!~'^[0-5]$'
   or jsonb_typeof(proposed->'until') is distinct from 'string'
   or jsonb_typeof(proposed->'level') not in ('string','null')
   or proposed->>'level' is not null and proposed->>'level' not in ('defender','midplayer','attacker')
   then raise exception 'invalid new suggestion' using errcode='22023';end if;
  begin
   task_id:=(proposed->>'rm_task_id')::uuid;task_stamp:=(proposed->>'task_updated_at')::timestamptz;until_value:=(proposed->>'until')::timestamptz;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow then
   raise exception 'invalid suggestion identity or time' using errcode='22023';end;
  if not isfinite(task_stamp) or not isfinite(until_value) or until_value<=instant or until_value>instant+interval '90 minutes'
   or prev.id is not null and prev.made_at>=instant
   then raise exception 'suggestion time requires review' using errcode='22023';end if;
  perform ga_private.roadmap_publication_task(actor,task_id,proposed->'task',proposed->>'title',task_stamp,true);
  if exists(select from public.roadmap_suggestions where id=proposed->>'id') then raise exception 'suggestion identity already used' using errcode='40001';end if;
 end if;
 if op='sync' then
  if not live then raise exception 'no live suggestion to synchronize' using errcode='40001';end if;
  perform ga_private.roadmap_publication_task(actor,prev.rm_task_id,prev.task,prev.title,null,false);
 else
  if reason_value is not null then
   if not live or prev.answer is not null or prev.answered_at is not null
    then raise exception 'original suggestion cannot be replaced' using errcode='40001';end if;
   update public.roadmap_suggestions set answer='skip',reason=reason_value,answered_at=instant,answer_app='rm',missed=false
    where user_id=actor and id=prev.id returning * into written;
   expected_row:=original_row||jsonb_build_object('answer','skip','reason',reason_value,'answered_at',instant,'answer_app','rm','missed',false);
   if not found or to_jsonb(written) is distinct from expected_row then raise exception 'replacement was not saved' using errcode='40001';end if;
   current_row:=written;live:=false;
  elsif live and (op='publish' or prev.task->>'board_id' is distinct from 'rm') then
   raise exception 'live suggestion must be retained or explicitly replaced' using errcode='40001';
  elsif prev.id is not null and not live and prev.until<=instant and prev.answer is null and prev.answered_at is null and prev.done_at is null and prev.missed is null then
   update public.roadmap_suggestions set missed=true where user_id=actor and id=prev.id returning * into written;
   if not found or to_jsonb(written) is distinct from original_row||'{"missed":true}'::jsonb then raise exception 'expired suggestion was not saved' using errcode='40001';end if;
   current_row:=written;
  end if;
 end if;
 if op='publish' then
  insert into public.roadmap_suggestions(id,user_id,task,rm_task_id,title,level,ctx,tone_step,say,made_at,until)
   values(proposed->>'id',actor,proposed->'task',task_id,proposed->>'title',proposed->>'level',proposed->'ctx',(proposed->>'tone_step')::smallint,proposed->>'say',instant,until_value)
   returning * into current_row;
  expected_row:=jsonb_build_object('id',proposed->>'id','user_id',actor,'task',proposed->'task','rm_task_id',task_id,
   'title',proposed->>'title','level',proposed->>'level','ctx',proposed->'ctx','tone_step',(proposed->>'tone_step')::smallint,
   'say',proposed->>'say','made_at',instant,'until',until_value,'answer',null,'reason',null,'answer_app',null,'answered_at',null,'missed',null,'done_at',null);
  if not found or to_jsonb(current_row) is distinct from expected_row then raise exception 'new suggestion was not saved' using errcode='40001';end if;
 end if;
 -- The public document is derived from the saved row, never browser-supplied
 -- banner bytes. Native tasks and clearing produce a retained tombstone.
 if op in ('publish','sync') and current_row.task->>'board_id'<>'rm' then
  banner_value:=jsonb_build_object('id',current_row.id,'task',current_row.task,'title',current_row.title,'level',current_row.level,
   'say',current_row.say,'tone_step',current_row.tone_step,'made_at',current_row.made_at,'until',current_row.until);
  banner_change:=jsonb_build_object('op','put','value',banner_value);
 else banner_change:='{"op":"remove"}'::jsonb;end if;
 if not (banner_change->>'op'='put' and before_value->'banner'->'record'->>'deleted_at' is null
      and before_value->'banner'->'record'->'value' is not distinct from banner_value
   or banner_change->>'op'='remove' and before_value->'banner'->'record'->>'deleted_at' is not null) then
  banner_result:=ga_private.ga_roadmap_shared_write(publication_target,before_value->'banner'->>'revision',banner_change,p_request_id);
  if banner_result->>'status' is distinct from 'saved' or banner_result->>'replayed' is distinct from 'false'
   then raise exception 'coupled banner was not saved' using errcode='40001';end if;
 end if;
 after_value:=ga_private.roadmap_publication_snapshot(true);
 if after_value->'suggestion' is distinct from coalesce(case when current_row.id is null then null else to_jsonb(current_row) end,'null'::jsonb)
  or banner_change->>'op'='put' and (after_value->'banner'->'record'->'value' is distinct from banner_value or after_value->'banner'->'record'->>'deleted_at' is not null)
  or banner_change->>'op'='remove' and after_value->'banner'->'record'->>'deleted_at' is null
  then raise exception 'coupled publication result changed' using errcode='40001';end if;
 insert into ga_private.roadmap_publication_receipts(auth_user_id,request_id,expected_revision,change,applied_revision)
  values(actor,p_request_id,p_expected_revision,p_change,after_value->>'revision');
 if not found then raise exception 'publication receipt was not saved' using errcode='40001';end if;
 return jsonb_build_object('protocol','roadmap.publication.v1','owner',actor,'request_id',p_request_id,
  'expected_revision',p_expected_revision,'change',p_change,'status','saved','replayed',false,
  'applied_revision',after_value->>'revision','current',after_value);
end $$;
revoke all on function ga_private.roadmap_publication_snapshot(boolean),ga_private.roadmap_publication_live(public.roadmap_suggestions,timestamptz),
 ga_private.roadmap_publication_task(uuid,uuid,jsonb,text,timestamptz,boolean),
 public.ga_roadmap_publication_read(),public.ga_roadmap_publication_write(text,jsonb,uuid),
 public.ga_roadmap_shared_write(jsonb,text,jsonb,uuid) from public,anon,authenticated,service_role;
grant execute on function public.ga_roadmap_publication_read(),public.ga_roadmap_publication_write(text,jsonb,uuid),
 public.ga_roadmap_shared_write(jsonb,text,jsonb,uuid) to authenticated;
notify pgrst,'reload schema';
commit;
