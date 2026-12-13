-- REVIEW CANDIDATE ONLY. R1R-CAP-A follows 31; no hosted installation or caller activation.
begin;
set local search_path=pg_catalog,public;
set local lock_timeout='5s';
set local statement_timeout='60s';
lock table public.akatsuki_state in access exclusive mode;
lock table ga_private.roadmap_control in share mode;
lock table ga_private.calendar_shared_access in share mode;
lock table ga_private.calendar_shared_receipts in share mode;
lock table ga_private.calendar_collection_access in share mode;
lock table ga_private.calendar_shared_rejections in access exclusive mode;
do $$ declare relation regclass:='public.akatsuki_state'::regclass;control regclass:='ga_private.roadmap_control'::regclass;role_name text; begin
 if not exists(select from pg_class where oid=relation and relkind='r' and relrowsecurity and pg_get_userbyid(relowner)='postgres')
 or (select md5(string_agg(a.attname||':'||format_type(a.atttypid,a.atttypmod)||':'||a.attnotnull::text||':'||coalesce(pg_get_expr(d.adbin,d.adrelid),''),'|' order by a.attnum))
 from pg_attribute a left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum where a.attrelid=relation and a.attnum>0 and not a.attisdropped) is distinct from '5c2c406a954ce832af041de9b3b341c1'
 or (select md5(string_agg(conname||':'||pg_get_constraintdef(oid)||':'||convalidated,E'\n' order by conname)) from pg_constraint where conrelid=relation) is distinct from '43b8d1d987d9604deb8208c9d3a2857b'
 or (select count(*) from pg_policies where schemaname='public' and tablename='akatsuki_state')<>1
 or not exists(select from pg_policies where schemaname='public' and tablename='akatsuki_state' and cmd='ALL' and roles='{authenticated}'
 and permissive='PERMISSIVE' and qual='(user_id = auth.uid())' and with_check=qual)
 then raise exception 'review calendar shared state catalog'; end if;
 if (select count(*) from pg_trigger where tgrelid=relation and not tgisinternal)<>1
 or not exists(select from pg_trigger where tgrelid=relation and tgname='akatsuki_state_guard'
 and tgfoid='public.akatsuki_state_guard()'::regprocedure and tgtype=23 and tgenabled='O' and tgqual is null)
 or not exists(select from pg_proc where oid='public.akatsuki_state_guard()'::regprocedure and not prosecdef
 and pg_get_userbyid(proowner)='postgres' and proconfig=array['search_path=""'] and md5(replace(prosrc,chr(13),''))='8e83354731a30a550f8e58eb7de6d861')
 then raise exception 'review candidate 23 state trigger'; end if;
 if not exists(select from ga_private.roadmap_control where id and not paused)
 or not exists(select from pg_class where oid=control and relkind='r' and relrowsecurity and pg_get_userbyid(relowner)='postgres')
 or exists(select from pg_trigger where tgrelid=control and not tgisinternal)
 or exists(select from pg_policy where polrelid=control)
 or exists(select from pg_class c cross join lateral aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) x
 where c.oid=control and (x.grantee<>c.relowner or x.grantor<>c.relowner))
 or exists(select from pg_attribute where attrelid=control and attacl is not null and cardinality(attacl)>0)
 then raise exception 'review shared pause control'; end if;
 foreach role_name in array array['anon','authenticated','service_role'] loop
  if has_table_privilege(role_name,control,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
  or has_any_column_privilege(role_name,control,'SELECT,INSERT,UPDATE,REFERENCES') then
   raise exception 'review shared pause grants';end if;
 end loop;
end $$;



-- Require the precise reviewed candidates and effective privilege boundaries.
do $$ declare pin record;r regclass;role_name text;begin
 if current_user<>'postgres' then raise exception 'review calendar installation owner';end if;
 for pin in select * from (values
  ('ga_private.calendar_shared_scope(text,text,boolean)'::regprocedure,'27841fb8a91138d3bba5c502ccaa990a',false),
  ('ga_private.calendar_shared_target(jsonb)'::regprocedure,'977d4cf70470ed8521a286c9e63492c6',false),
  ('ga_private.calendar_shared_snapshot(jsonb)'::regprocedure,'c344fae2dde850bb2d10e2223973bcef',false),
  ('ga_private.calendar_shared_value(text,text,text,jsonb,jsonb)'::regprocedure,'454fd01bad28678142b867d2a6b9ec41',false),
  ('public.ga_calendar_shared_read(jsonb)'::regprocedure,'ce96de8b566b9f8d9395ee01274cf808',true),
  ('public.ga_calendar_shared_list(text,text)'::regprocedure,'e4f84bd639ac71be6e9a20ef67a86cab',true),
  ('ga_private.calendar_shared_value_checked(text,text,text,jsonb,jsonb)'::regprocedure,'cf56acb1ecf24c5e902b363771833245',false),
  ('public.ga_calendar_shared_write(jsonb,text,jsonb,uuid)'::regprocedure,'7ee045a3871d62f209a224069417d464',true),
  ('public.ga_calendar_collection_read(text,text)'::regprocedure,'021b6e402de165de234b4340b492055a',true)
 ) as pins(routine,source_hash,definer) loop
  if not exists(select from pg_proc p where p.oid=pin.routine and pg_get_userbyid(p.proowner)='postgres'
   and p.prosecdef=pin.definer and p.prorettype=(case when p.proname in ('calendar_shared_scope','calendar_shared_target','calendar_shared_value','calendar_shared_value_checked') then 'void'::regtype else 'jsonb'::regtype end)
   and p.provolatile='v' and p.prolang=(select oid from pg_language where lanname='plpgsql')
   and (select array_agg(lower(setting) order by lower(setting)) from unnest(p.proconfig) setting)=(case when pin.definer then array['lock_timeout=5s','search_path=""','statement_timeout=15s','timezone=utc'] else array['search_path=""'] end)
   and md5(replace(p.prosrc,chr(13),''))=pin.source_hash)
  or exists(select from pg_proc p cross join lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) x
   where p.oid=pin.routine and (x.grantor<>p.proowner or (x.grantee<>p.proowner and not
    (pin.definer and x.grantee=(select oid from pg_roles where rolname='authenticated') and not x.is_grantable))))
  then raise exception 'review exact calendar candidate routine: %',pin.routine;end if;
  foreach role_name in array array['anon','authenticated','service_role'] loop
   if has_function_privilege(role_name,pin.routine,'execute') is distinct from (pin.definer and role_name='authenticated')
   then raise exception 'review calendar candidate routine grants';end if;
  end loop;
 end loop;
 foreach r in array array['ga_private.calendar_shared_access'::regclass,'ga_private.calendar_shared_receipts'::regclass,'ga_private.calendar_collection_access'::regclass,'ga_private.calendar_shared_rejections'::regclass] loop
  if not exists(select from pg_class where oid=r and relkind='r' and relrowsecurity and pg_get_userbyid(relowner)='postgres')
   or exists(select from pg_policy where polrelid=r)
   or exists(select from pg_trigger where tgrelid=r and not tgisinternal)
   or (select count(*) from pg_constraint where conrelid=r and contype='p' and convalidated and conkey=case when r in ('ga_private.calendar_shared_receipts'::regclass,'ga_private.calendar_shared_rejections'::regclass) then array[1,2]::smallint[] else array[1,2,3]::smallint[] end)<>1
   or exists(select from pg_class c cross join lateral aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) x
    where c.oid=r and (x.grantee<>c.relowner or x.grantor<>c.relowner))
   or exists(select from pg_attribute where attrelid=r and attacl is not null and cardinality(attacl)>0)
  then raise exception 'review private calendar candidate catalog';end if;
  foreach role_name in array array['anon','authenticated','service_role'] loop
   if has_table_privilege(role_name,r,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    or has_any_column_privilege(role_name,r,'SELECT,INSERT,UPDATE,REFERENCES')
   then raise exception 'review private calendar candidate grants';end if;
   if current_setting('server_version_num')::integer>=170000 then
    if has_table_privilege(role_name,r,'MAINTAIN') then raise exception 'review private calendar candidate maintenance grant';end if;
   end if;
  end loop;
 end loop;
end $$;


-- Pin the exact candidate 30 rejection registry; no ledger alteration.
-- Temporary reference contains no rows and is dropped at commit.
create temporary table r1rcap_rejection_shape(
 auth_user_id uuid not null,request_id uuid not null,target jsonb not null,expected_revision text,
 change jsonb not null,reason text not null check(reason in ('invalid_value','invalid_put','duplicate_cycle','not_live_item','legacy_reconciliation','invalid_operation',
 'replacement_required','replacement_changed')),
 created_at timestamptz not null default now(),primary key(auth_user_id,request_id),
 check(expected_revision is null or expected_revision~'^[0-9a-f]{32}$'),
 check(octet_length(target::text)<=4096 and octet_length(change::text)<=32768)
) on commit drop;

do $$ declare actual regclass:='ga_private.calendar_shared_rejections'::regclass;
 expected regclass:='pg_temp.r1rcap_rejection_shape'::regclass;begin
 if (select jsonb_agg(jsonb_build_array(a.attname,format_type(a.atttypid,a.atttypmod),a.attnotnull,
  a.attidentity,a.attgenerated,coalesce(pg_get_expr(d.adbin,d.adrelid),'')) order by a.attnum)
  from pg_attribute a left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum
  where a.attrelid=actual and a.attnum>0 and not a.attisdropped)
 is distinct from
 (select jsonb_agg(jsonb_build_array(a.attname,format_type(a.atttypid,a.atttypmod),a.attnotnull,
  a.attidentity,a.attgenerated,coalesce(pg_get_expr(d.adbin,d.adrelid),'')) order by a.attnum)
  from pg_attribute a left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum
  where a.attrelid=expected and a.attnum>0 and not a.attisdropped)
 or (select jsonb_agg(jsonb_build_array(pg_get_constraintdef(oid),convalidated,condeferrable,condeferred)
  order by pg_get_constraintdef(oid)) from pg_constraint where conrelid=actual)
 is distinct from
 (select jsonb_agg(jsonb_build_array(pg_get_constraintdef(oid),convalidated,condeferrable,condeferred)
  order by pg_get_constraintdef(oid)) from pg_constraint where conrelid=expected)
 or (select count(*) from pg_index where indrelid=actual)<>1
 or not exists(select from pg_constraint where conrelid=actual and conname='calendar_shared_rejections_reason_check'
  and contype='c' and conkey=array[6]::smallint[] and convalidated)
 then raise exception 'review exact candidate 30 rejection ledger shape';end if;
end $$;


-- No row, receipt or clock mutation at installation. The exact former ledger
-- shape was checked above. Expand its reason vocabulary without rewriting it.
alter table ga_private.calendar_shared_rejections drop constraint calendar_shared_rejections_reason_check;
alter table ga_private.calendar_shared_rejections add constraint calendar_shared_rejections_reason_check
 check(reason in ('invalid_value','invalid_put','duplicate_cycle','not_live_item','legacy_reconciliation','invalid_operation',
 'replacement_required','replacement_changed','collection_capacity'));

-- Existing 1024 retained rows and 2 MiB raw row JSONB stay bounded. Also
-- budget the complete snapshot array including duplicated target/key and
-- revision metadata. Reserve 1024 bytes for the fixed outer collection
-- and owner/path cache-slot wrappers (including punctuation).
-- The current callers independently enforce the exact 2400000-byte
-- canonical slot limit; a server budget cannot guarantee device quota.
create function ga_private.calendar_collection_fits(p_count bigint,p_raw_bytes bigint,p_snapshot_bytes bigint)
returns boolean language sql immutable set search_path='' as $$
 select p_count between 0 and 1024 and p_raw_bytes between 0 and 2097152
 and p_snapshot_bytes between 0 and 2398976
$$;

-- Called ONLY by the reviewed writer after authorization, locks, exact
-- receipt/rejection replay, CAS, and all per-operation validations.
-- Project the complete retained collection before DML: no nextval(),
-- no trial writes, no deletion or compaction. Use the exact transaction
-- timestamp (the pinned trigger uses now()) and reserve the largest safe
-- sequence representation for each changed row. No aggregate array of
-- projected records is built; stop as soon as any bound is exceeded.
create function ga_private.calendar_collection_projected_fits(p_actor uuid,p_app text,p_path text,p_key text,
 p_op text,p_value jsonb,p_old jsonb) returns boolean
language plpgsql set search_path='' as $$
declare row_json jsonb;total bigint:=0;raw_bytes bigint:=0;snapshot_bytes bigint:=2;
begin
 for row_json in
  select to_jsonb(s) from public.akatsuki_state s
   where s.user_id=p_actor and s.doc='calapp_sukkiri' and s.path=p_path
    and s.owner_app=p_app and s.item_key<>p_key
  union all
  select case when p_op='put' then jsonb_build_object(
   'user_id',p_actor,'doc','calapp_sukkiri','path',p_path,'item_key',p_key,
   'owner_app',p_app,'value',p_value,'seq',9007199254740991::bigint,
   'updated_by',p_app,'deleted_at',null,'updated_at',now())
   else p_old||jsonb_build_object('seq',9007199254740991::bigint,
   'updated_by',p_app,'deleted_at',now(),'updated_at',now()) end
  union all
  select jsonb_build_object('user_id',p_actor,'doc','calapp_sukkiri','path',p_path,
   'item_key',e.entry->>'id','owner_app',p_app,'value',e.entry,'seq',9007199254740991::bigint,
   'updated_by',p_app,'deleted_at',null,'updated_at',now())
  from jsonb_array_elements(case when p_op='migrate_garbage' then p_value else '[]'::jsonb end) e(entry)
 loop
  total:=total+1;
  raw_bytes:=raw_bytes+octet_length(row_json::text);
  if not ga_private.calendar_collection_fits(total,raw_bytes,snapshot_bytes) then return false;end if;
  snapshot_bytes:=snapshot_bytes+case when total=1 then 0 else 2 end+
   octet_length(jsonb_build_object('protocol','calendar.shared.v1','owner',p_actor,
    'target',jsonb_build_object('doc','calapp_sukkiri','app',p_app,'path',p_path,'key',row_json->>'item_key'),
    'revision',repeat('0',32),'record',row_json)::text);
  if not ga_private.calendar_collection_fits(total,raw_bytes,snapshot_bytes) then return false;end if;
 end loop;
 return true;
end $$;
revoke all on function ga_private.calendar_collection_fits(bigint,bigint,bigint),
 ga_private.calendar_collection_projected_fits(uuid,text,text,text,text,jsonb,jsonb) from public,anon,authenticated,service_role;

create or replace function public.ga_calendar_collection_read(p_consumer text,p_path text) returns jsonb
language plpgsql security definer set search_path='' set timezone='UTC' set lock_timeout='5s' set statement_timeout='15s' as $$
declare actor uuid:=auth.uid();source_app text;n_total bigint;n_live bigint;n_scalar_live bigint;n_items bigint;n_bad bigint;
 max_seq bigint;min_seq bigint;payload_bytes bigint;records jsonb;state_name text;
begin
 if p_consumer is null or p_path is null or not (
 (p_consumer='cal' and p_path in ('cycles','garbage')) or
 (p_consumer='sukkiri' and p_path in ('away','done','overrides','block','show','wm','garbage'))) then
  raise exception 'unreviewed calendar collection scope' using errcode='22023';
 end if;
 source_app:=case when p_consumer='cal' then 'sukkiri' else 'cal' end;
 perform from ga_private.roadmap_control where id and not paused for share;
 if not found then raise exception 'calendar collection access denied' using errcode='42501';end if;
 perform from auth.users where id=actor and email_confirmed_at is not null and is_anonymous is false
 and coalesce(auth.jwt()->>'is_anonymous','false')='false' for share;
 if not found then raise exception 'calendar collection access denied' using errcode='42501';end if;
 perform from ga_private.calendar_collection_access g where g.auth_user_id=actor
 and g.consumer_app=p_consumer and g.path=p_path and g.enabled for share;
 if not found then raise exception 'calendar collection review required' using errcode='42501';end if;
 -- Match candidate 27's owner and relation lock order. A legacy DML transaction
 -- or scalar conversion must commit before either the count or the rows is read.
 perform pg_advisory_xact_lock(hashtextextended(actor::text,15015));
 lock table public.akatsuki_state in share mode;
 select count(*),count(*) filter(where s.deleted_at is null),
  count(*) filter(where s.item_key='' and s.deleted_at is null),
  count(*) filter(where s.item_key<>''),
  count(*) filter(where octet_length(s.item_key)>1024 or s.item_key~'[[:cntrl:]]'
   or (p_path in ('away','done','overrides','block','show','wm') and s.item_key<>'')
   or (p_path='cycles' and (left(s.item_key,3)<>'sk_' or length(s.item_key)<=3))),
  min(s.seq),max(s.seq),coalesce(sum(octet_length(to_jsonb(s)::text)),0)
 into n_total,n_live,n_scalar_live,n_items,n_bad,min_seq,max_seq,payload_bytes
 from public.akatsuki_state s
 where s.user_id=actor and s.doc='calapp_sukkiri' and s.path=p_path and s.owner_app=source_app;
 -- Refuse the entire read, not an apparent empty or truncated inventory.
 if not ga_private.calendar_collection_fits(n_total,payload_bytes,0) then
  raise exception 'calendar collection exceeds review limit' using errcode='22023';
 end if;
 if min_seq<0 or max_seq>9007199254740991 then
  raise exception 'unsafe calendar collection sequence' using errcode='22023';
 end if;
 select coalesce(jsonb_agg(jsonb_build_object(
  'protocol','calendar.shared.v1','owner',actor,
  'target',jsonb_build_object('doc','calapp_sukkiri','app',source_app,'path',p_path,'key',s.item_key),
  'revision',md5(to_jsonb(s)::text),'record',to_jsonb(s))
  order by s.item_key collate "C"),'[]'::jsonb)
 into records
 from public.akatsuki_state s
 where s.user_id=actor and s.doc='calapp_sukkiri' and s.path=p_path and s.owner_app=source_app;
 -- Raw row bytes alone do not bound the consumer's full cached envelope.
 if not ga_private.calendar_collection_fits(n_total,payload_bytes,octet_length(records::text)) then
  raise exception 'calendar collection exceeds review limit' using errcode='22023';
 end if;
 state_name:=case
  when n_total=0 then 'absent'
  when n_bad>0 then 'unreviewed'
  -- Live scalar plus ANY retained item row, even a tombstone, is a hold.
  when n_scalar_live>0 and n_items>0 then 'mixed'
  when n_live=0 then 'deleted'
  when n_scalar_live>0 then 'scalar'
  else 'items' end;
 return jsonb_build_object('protocol','calendar.shared.collection.v1','owner',actor,
  'consumer',p_consumer,'source_app',source_app,'doc','calapp_sukkiri','path',p_path,
  'status',state_name,'revision',case when n_total=0 then null else md5(records::text) end,
  'max_seq',max_seq,'records',records);
end $$;

create or replace function public.ga_calendar_shared_write(p_target jsonb,p_expected_revision text,p_change jsonb,p_request_id uuid) returns jsonb
language plpgsql security definer set search_path='' set timezone='UTC' set lock_timeout='5s' set statement_timeout='15s' as $$
declare actor uuid:=auth.uid();app text:=p_target->>'app';path_name text:=p_target->>'path';k text:=p_target->>'key';
 op text:=p_change->>'op';before_value jsonb;after_value jsonb;old_record jsonb;v jsonb;entry jsonb;item_target jsonb;item_result jsonb;
 applied_items jsonb:='[]';applied text;prior ga_private.calendar_shared_receipts;inserted ga_private.calendar_shared_receipts;n integer;
 rejected ga_private.calendar_shared_rejections;rejection_reason text;
 guard jsonb;replacement_target jsonb;replacement_before jsonb;replacement_value jsonb;replacement_key text;replacement_revision text;
begin
 perform ga_private.calendar_shared_target(p_target);
 perform ga_private.calendar_shared_scope(app,path_name,true);
 before_value:=ga_private.calendar_shared_snapshot(p_target);
 old_record:=before_value->'record';
 if p_request_id is null or (p_expected_revision is not null and p_expected_revision!~'^[0-9a-f]{32}$')
 or jsonb_typeof(p_change) is distinct from 'object' then raise exception 'invalid calendar change' using errcode='22023';end if;
 select * into prior from ga_private.calendar_shared_receipts where auth_user_id=actor and request_id=p_request_id;
 if found then
  if exists(select from ga_private.calendar_shared_rejections where auth_user_id=actor and request_id=p_request_id) then
   raise exception 'calendar outcome evidence inconsistent' using errcode='40001';end if;
  if prior.target is distinct from p_target or prior.expected_revision is distinct from p_expected_revision or prior.change is distinct from p_change then
   raise exception 'original calendar request changed' using errcode='22023';end if;
  return jsonb_build_object('protocol','calendar.shared.v1','owner',actor,'target',p_target,'request_id',p_request_id,
   'expected_revision',p_expected_revision,'change',p_change,'status','saved','replayed',true,'applied_revision',prior.applied_revision,
   'applied_items',prior.applied_items,'current',before_value);
 end if;
 select * into rejected from ga_private.calendar_shared_rejections where auth_user_id=actor and request_id=p_request_id;
 if found then
  if rejected.target is distinct from p_target or rejected.expected_revision is distinct from p_expected_revision or rejected.change is distinct from p_change then
   raise exception 'original calendar request changed' using errcode='22023';end if;
  return jsonb_build_object('protocol','calendar.shared.v1','owner',actor,'target',p_target,'request_id',p_request_id,
   'expected_revision',p_expected_revision,'change',p_change,'status','rejected','replayed',true,
   'rejection_code',rejected.reason,'rejected_revision',rejected.expected_revision,'current',before_value);
 end if;
 -- Same JSONB wire bounds and ordering of deterministic rejection as candidate 23.
 if octet_length(p_change::text)>32768 or exists(
 with recursive nodes(v,depth) as (
 select p_change,0 union all
 select child.v,n.depth+1 from nodes n cross join lateral (
 select a.value v from jsonb_array_elements(case when jsonb_typeof(n.v)='array' then n.v else '[]'::jsonb end) a
 union all select o.value v from jsonb_each(case when jsonb_typeof(n.v)='object' then n.v else '{}'::jsonb end) o
 ) child where n.depth<21) select from nodes where depth>20)
 then raise exception 'calendar input bounds rejected' using errcode='22023';end if;
 if before_value->>'revision' is distinct from p_expected_revision then
  return jsonb_build_object('protocol','calendar.shared.v1','owner',actor,'target',p_target,'request_id',p_request_id,
  'expected_revision',p_expected_revision,'change',p_change,'status','conflict','replayed',false,'current',before_value);
 end if;
 -- The only terminal rejection path is this explicit pre-DML validation
 -- block. Neither successful receipt insertion nor state triggers are caught.
 begin
 if op='put' then
  if (select count(*) from jsonb_object_keys(p_change))<>2 or not p_change ? 'value' or (path_name='garbage' and k='') then
   raise exception 'invalid calendar put' using errcode='P2902';end if;
  v:=p_change->'value';
  perform ga_private.calendar_shared_value_checked(app,path_name,k,v,old_record);
  if path_name='cycles' and exists(select from public.akatsuki_state s where user_id=actor and doc='calapp_sukkiri'
   and path='cycles' and item_key<>k and s.value->>'id'=v->>'id'
   and (deleted_at is null or old_record='null'::jsonb)) then
   raise exception 'calendar cycle duplicate identity requires review' using errcode='P2903';end if;
 elsif op='remove' then
  -- No implicit collection clearing, scalar removal or absent cycle reservation.
  if (path_name='cycles' and (select count(*) from jsonb_object_keys(p_change))<>1)
   or path_name not in ('cycles','garbage') or k='' or old_record='null'::jsonb or old_record->>'deleted_at' is not null then
   raise exception 'review an existing live calendar item for removal' using errcode='P2904';end if;
 elsif op='migrate_garbage' then
  -- Explicit exact conversion, not a collection replacement. Mixed representations, even tombstones, require manual reconciliation.
  if path_name<>'garbage' or k<>'' or (select count(*) from jsonb_object_keys(p_change))<>1
   or old_record='null'::jsonb or old_record->>'deleted_at' is not null then
   raise exception 'review a live legacy garbage scalar' using errcode='P2905';end if;
  if exists(select from public.akatsuki_state s where user_id=actor and doc='calapp_sukkiri' and path='garbage' and item_key<>'') then
   raise exception 'mixed legacy garbage requires reconciliation' using errcode='P2905';end if;
  v:=old_record->'value';
  if v='null'::jsonb then v:='[]';end if;
  if jsonb_typeof(v) is distinct from 'array' or octet_length(v::text)>32768 then
   raise exception 'legacy garbage requires reconciliation' using errcode='P2905';end if;
  if jsonb_array_length(v)>256 or exists(
   with recursive nodes(val,depth) as (
   select v,0 union all
   select child.val,n.depth+1 from nodes n cross join lateral (
    select a.value val from jsonb_array_elements(case when jsonb_typeof(n.val)='array' then n.val else '[]'::jsonb end) a
    union all select o.value val from jsonb_each(case when jsonb_typeof(n.val)='object' then n.val else '{}'::jsonb end) o
   ) child where n.depth<21) select from nodes where depth>20) then
   raise exception 'legacy garbage requires reconciliation' using errcode='P2905';end if;
  for entry in select value from jsonb_array_elements(v) loop
   perform ga_private.calendar_shared_value_checked(app,'garbage',entry->>'id',entry,null);
  end loop;
  if jsonb_array_length(v)>0 and not exists(select from jsonb_array_elements(v) e where jsonb_array_length(e->'days')>0) then
   raise exception 'unscheduled legacy garbage requires reconciliation' using errcode='P2905';end if;
  if (select count(distinct e->>'id') from jsonb_array_elements(v) e)<>jsonb_array_length(v) then
   raise exception 'duplicate legacy garbage identity requires reconciliation' using errcode='P2905';end if;
 else raise exception 'invalid calendar operation' using errcode='P2906';end if;
 if path_name='garbage' and k<>'' and exists(select from public.akatsuki_state s where user_id=actor and doc='calapp_sukkiri'
 and path='garbage' and item_key='' and deleted_at is null) then
  raise exception 'live legacy garbage requires reconciliation' using errcode='P2905';end if;
 -- Candidate 29's unguarded remove cannot distinguish a held deletion from
 -- another deletion. Every fresh garbage item remove must now bind its
 -- distinct, configured replacement to this exact request. Historical
 -- receipts/rejections were already checked above and replay unchanged.
 -- The existing owner advisory lock and state SHARE ROW EXCLUSIVE lock
 -- cover both row snapshots, validation, target mutation and receipt.
 if op='remove' and path_name='garbage' then
  guard:=p_change->'replacement';
  if (select count(*) from jsonb_object_keys(p_change))<>2 or jsonb_typeof(guard) is distinct from 'object' then
   raise exception 'review an exact garbage replacement before removal' using errcode='P3001';end if;
  if (select count(*) from jsonb_object_keys(guard))<>2 or not guard ?& array['key','revision']
   or jsonb_typeof(guard->'key') is distinct from 'string' or jsonb_typeof(guard->'revision') is distinct from 'string' then
   raise exception 'review an exact garbage replacement before removal' using errcode='P3001';end if;
  replacement_key:=guard->>'key';replacement_revision:=guard->>'revision';
  if replacement_key !~ '^[A-Za-z0-9_-]{1,200}$' or replacement_key=k
   or replacement_revision !~ '^[0-9a-f]{32}$' then
   raise exception 'review a different garbage replacement with its exact revision' using errcode='P3001';end if;
  -- No caller-controlled owner, path, app or document can be substituted.
  replacement_target:=jsonb_build_object('doc','calapp_sukkiri','app','sukkiri','path','garbage','key',replacement_key);
  replacement_before:=ga_private.calendar_shared_snapshot(replacement_target);
  if replacement_before->>'revision' is distinct from replacement_revision
   or replacement_before->'record'='null'::jsonb or replacement_before->'record'->>'deleted_at' is not null then
   raise exception 'reviewed garbage replacement changed or is not live' using errcode='P3002';end if;
  replacement_value:=replacement_before->'record'->'value';
  -- Use candidate 29's exact shape validator, plus the consumer's reviewed
  -- renderable garbage fields. A live row alone is not a configured rule.
  begin
   perform ga_private.calendar_shared_value_checked('sukkiri','garbage',replacement_key,replacement_value,null);
  exception when sqlstate 'P2901' then
   raise exception 'reviewed garbage replacement is not renderable' using errcode='P3002';
  end;
  if jsonb_array_length(replacement_value->'days')=0
   or (replacement_value ? 'short' and jsonb_typeof(replacement_value->'short') is distinct from 'string')
   or (replacement_value ? 'icon' and replacement_value->'icon'<>'null'::jsonb
    and (jsonb_typeof(replacement_value->'icon') is distinct from 'string'
     or replacement_value->>'icon' not in ('','flame','recycle','bottle','can','paper','trash','leaf','box','battery','glass')))
   or (replacement_value ? 'color' and replacement_value->'color'<>'null'::jsonb
    and (jsonb_typeof(replacement_value->'color') is distinct from 'string'
     or replacement_value->>'color' !~* '^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$')) then
   raise exception 'reviewed garbage replacement is not configured or renderable' using errcode='P3002';end if;
 end if;
 -- Calendar's digital cycles have no cross-app collection consumer.
 -- Every reviewed cross-app writer must leave its complete collection
 -- within the same bounds as the reader, including retained tombstones.
 if (app='sukkiri' or app='cal' and path_name<>'cycles') and not
  ga_private.calendar_collection_projected_fits(actor,app,path_name,k,op,v,old_record) then
  raise exception 'calendar collection capacity requires reconciliation' using errcode='P3501';
 end if;
 exception
  when sqlstate 'P2901' then rejection_reason:='invalid_value';
  when sqlstate 'P2902' then rejection_reason:='invalid_put';
  when sqlstate 'P2903' then rejection_reason:='duplicate_cycle';
  when sqlstate 'P2904' then rejection_reason:='not_live_item';
  when sqlstate 'P2905' then rejection_reason:='legacy_reconciliation';
  when sqlstate 'P2906' then rejection_reason:='invalid_operation';
  when sqlstate 'P3001' then rejection_reason:='replacement_required';
  when sqlstate 'P3002' then rejection_reason:='replacement_changed';
  when sqlstate 'P3501' then rejection_reason:='collection_capacity';
 end;
 if rejection_reason is not null then
  insert into ga_private.calendar_shared_rejections(auth_user_id,request_id,target,expected_revision,change,reason)
  values(actor,p_request_id,p_target,p_expected_revision,p_change,rejection_reason) returning * into rejected;
  if not found or rejected.auth_user_id is distinct from actor or rejected.request_id is distinct from p_request_id
   or rejected.target is distinct from p_target or rejected.expected_revision is distinct from p_expected_revision
   or rejected.change is distinct from p_change or rejected.reason is distinct from rejection_reason
   or exists(select from ga_private.calendar_shared_receipts where auth_user_id=actor and request_id=p_request_id)
  then raise exception 'calendar rejection evidence was not saved exactly' using errcode='40001';end if;
  if not exists(select from ga_private.calendar_shared_rejections x where x.auth_user_id=actor and x.request_id=p_request_id and to_jsonb(x)=to_jsonb(rejected))
  then raise exception 'calendar rejection evidence was not retained exactly' using errcode='40001';end if;
  return jsonb_build_object('protocol','calendar.shared.v1','owner',actor,'target',p_target,'request_id',p_request_id,
   'expected_revision',p_expected_revision,'change',p_change,'status','rejected','replayed',false,
   'rejection_code',rejected.reason,'rejected_revision',rejected.expected_revision,'current',before_value);
 end if;


 if op='migrate_garbage' then
  for entry in select value from jsonb_array_elements(v) loop
   insert into public.akatsuki_state(user_id,doc,path,item_key,owner_app,updated_by,value,deleted_at)
   values(actor,'calapp_sukkiri','garbage',entry->>'id',app,app,entry,null);
   get diagnostics n=row_count;
   if n<>1 then raise exception 'calendar item was not saved' using errcode='40001';end if;
   item_target:=jsonb_build_object('doc','calapp_sukkiri','app',app,'path','garbage','key',entry->>'id');
   item_result:=ga_private.calendar_shared_snapshot(item_target);
   if item_result->>'revision' is null or item_result->'record'->'value' is distinct from entry
   or item_result->'record'->>'deleted_at' is not null or item_result->'record'->>'updated_by' is distinct from app then
    raise exception 'calendar migrated item changed' using errcode='40001';end if;
   applied_items:=applied_items||jsonb_build_array(item_result);
  end loop;
 end if;
 if op='put' then
  insert into public.akatsuki_state(user_id,doc,path,item_key,owner_app,updated_by,value,deleted_at)
  values(actor,'calapp_sukkiri',path_name,k,app,app,v,null)
  on conflict(user_id,doc,path,item_key) do update set value=excluded.value,deleted_at=null,updated_by=excluded.updated_by;
 else
  update public.akatsuki_state set deleted_at=now(),updated_by=app
  where user_id=actor and doc='calapp_sukkiri' and path=path_name and item_key=k and owner_app=app;
 end if;
 get diagnostics n=row_count;
 if n<>1 then raise exception 'calendar change was not saved' using errcode='40001';end if;
 after_value:=ga_private.calendar_shared_snapshot(p_target);
 applied:=after_value->>'revision';
 if applied is null or applied is not distinct from p_expected_revision
 or after_value->'record'->'value' is distinct from (case when op='put' then v else old_record->'value' end)
 or (after_value->'record'->>'deleted_at' is null) is distinct from (op='put')
 or after_value->'record'->>'updated_by' is distinct from app then
  raise exception 'calendar result changed' using errcode='40001';end if;
 -- A trigger or unexpected same-transaction change must roll back, not
 -- produce definitive pre-DML rejection evidence or a successful receipt.
 if replacement_target is not null and ga_private.calendar_shared_snapshot(replacement_target) is distinct from replacement_before then
  raise exception 'calendar replacement changed during mutation' using errcode='40001';end if;
 insert into ga_private.calendar_shared_receipts(auth_user_id,request_id,target,expected_revision,change,applied_revision,applied_items)
 values(actor,p_request_id,p_target,p_expected_revision,p_change,applied,applied_items) returning * into inserted;
 if not found or inserted.auth_user_id is distinct from actor or inserted.request_id is distinct from p_request_id
 or inserted.target is distinct from p_target or inserted.expected_revision is distinct from p_expected_revision or inserted.change is distinct from p_change
 or inserted.applied_revision is distinct from applied or inserted.applied_items is distinct from applied_items then
  raise exception 'calendar receipt was not saved exactly' using errcode='40001';end if;
 if replacement_target is not null and ga_private.calendar_shared_snapshot(replacement_target) is distinct from replacement_before then
  raise exception 'calendar replacement changed during receipt recording' using errcode='40001';end if;
 return jsonb_build_object('protocol','calendar.shared.v1','owner',actor,'target',p_target,'request_id',p_request_id,
 'expected_revision',p_expected_revision,'change',p_change,'status','saved','replayed',false,'applied_revision',applied,
 'applied_items',applied_items,'current',after_value);
end $$;

-- The two public signatures and their existing ACLs are unchanged. Neither
-- sizing helper is callable by API roles, directly or through inheritance.
do $$ declare f regprocedure;role_name text;public_api boolean;begin
 foreach f in array array[
  'ga_private.calendar_collection_fits(bigint,bigint,bigint)'::regprocedure,
  'ga_private.calendar_collection_projected_fits(uuid,text,text,text,text,jsonb,jsonb)'::regprocedure,
  'public.ga_calendar_collection_read(text,text)'::regprocedure,
  'public.ga_calendar_shared_write(jsonb,text,jsonb,uuid)'::regprocedure] loop
  public_api:=f in ('public.ga_calendar_collection_read(text,text)'::regprocedure,
   'public.ga_calendar_shared_write(jsonb,text,jsonb,uuid)'::regprocedure);
  if not exists(select from pg_proc p where p.oid=f and pg_get_userbyid(p.proowner)='postgres'
   and p.prosecdef=public_api and 'search_path=""'=any(p.proconfig))
   or exists(select from pg_proc p cross join lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) x
    where p.oid=f and (x.grantor<>p.proowner or (x.grantee<>p.proowner and not
    (public_api and x.grantee=(select oid from pg_roles where rolname='authenticated') and not x.is_grantable))))
  then raise exception 'review calendar capacity routine ACL: %',f;end if;
  foreach role_name in array array['anon','authenticated','service_role'] loop
   if has_function_privilege(role_name,f,'execute') is distinct from (public_api and role_name='authenticated')
   then raise exception 'review calendar capacity effective grants';end if;
  end loop;
 end loop;
end $$;
notify pgrst,'reload schema';
commit;
