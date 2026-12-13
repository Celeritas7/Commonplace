-- REVIEW CANDIDATE ONLY. Requires reviewed 01/03/23 and the candidate-23 state guard.
-- N5A: no caller cutover, legacy grant closure, enrollment or hosted installation.
begin;
set local search_path=pg_catalog,public;
set local lock_timeout='5s';
set local statement_timeout='60s';
lock table public.akatsuki_state in access exclusive mode;
lock table ga_private.roadmap_control in share mode;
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

-- Independent per-owner, per-path capabilities; neither app labels nor headers authenticate an app.
create table ga_private.calendar_shared_access(
 auth_user_id uuid not null,owner_app text not null,path text not null,
 enabled boolean not null default false,review_ref text not null check(length(btrim(review_ref))>0),
 primary key(auth_user_id,owner_app,path),
 check((owner_app='cal' and path in ('away','done','overrides','block','show','wm','cycles'))
    or (owner_app='sukkiri' and path in ('cycles','garbage')))
);
create table ga_private.calendar_shared_receipts(
 auth_user_id uuid not null,request_id uuid not null,target jsonb not null,expected_revision text,
 change jsonb not null,applied_revision text not null,applied_items jsonb not null,
 created_at timestamptz not null default now(),primary key(auth_user_id,request_id)
);
alter table ga_private.calendar_shared_access enable row level security;
alter table ga_private.calendar_shared_receipts enable row level security;
revoke all on ga_private.calendar_shared_access,ga_private.calendar_shared_receipts from public,anon,authenticated,service_role;

create function ga_private.calendar_shared_scope(p_app text,p_path text,p_write boolean) returns void
language plpgsql set search_path='' as $$
declare actor uuid:=auth.uid();
begin
 if p_app is null or p_path is null or not (
 (p_app='cal' and p_path in ('away','done','overrides','block','show','wm','cycles')) or
 (p_app='sukkiri' and p_path in ('cycles','garbage'))) then
 raise exception 'unreviewed calendar scope' using errcode='22023';end if;
 perform from ga_private.roadmap_control where id and not paused for share;
 if not found then raise exception 'calendar shared access denied' using errcode='42501';end if;
 perform from auth.users where id=actor and email_confirmed_at is not null and is_anonymous is false
 and coalesce(auth.jwt()->>'is_anonymous','false')='false' for share;
 if not found then raise exception 'calendar shared access denied' using errcode='42501';end if;
 perform from ga_private.calendar_shared_access g where g.auth_user_id=actor and g.owner_app=p_app and g.path=p_path and g.enabled for share;
 if not found then raise exception 'calendar shared review required' using errcode='42501';end if;
 -- Same owner lock as candidate 23, plus relation locks to serialize with legacy DML/shredding.
 perform pg_advisory_xact_lock(hashtextextended(actor::text,15015));
 if p_write then lock table public.akatsuki_state in share row exclusive mode;
 else lock table public.akatsuki_state in share mode;end if;
end $$;

create function ga_private.calendar_shared_target(p_target jsonb) returns void
language plpgsql set search_path='' as $$
declare k text:=p_target->>'key';p text:=p_target->>'path';
begin
 if jsonb_typeof(p_target) is distinct from 'object' or octet_length(p_target::text)>4096 then
 raise exception 'invalid calendar target' using errcode='22023';end if;
 if (select count(*) from jsonb_object_keys(p_target))<>4 or not p_target ?& array['doc','app','path','key']
 or exists(select from jsonb_each(p_target) e where jsonb_typeof(e.value) is distinct from 'string')
 or p_target->>'doc' is distinct from 'calapp_sukkiri' or octet_length(k)>1024 or k~'[[:cntrl:]]'
 or (p in ('away','done','overrides','block','show','wm') and k<>'')
 or (p='cycles' and (left(k,3)<>'sk_' or length(k)<=3)) then
 raise exception 'invalid calendar target' using errcode='22023';end if;
end $$;

create function ga_private.calendar_shared_snapshot(p_target jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare actor uuid:=auth.uid();r jsonb;
begin
 select to_jsonb(s) into r from public.akatsuki_state s where user_id=actor and doc='calapp_sukkiri'
 and path=p_target->>'path' and item_key=p_target->>'key';
 if r is not null and r->>'owner_app' is distinct from p_target->>'app' then
 raise exception 'calendar document belongs to a different writer' using errcode='42501';end if;
 if r is not null and ((r->>'seq')::bigint<0 or (r->>'seq')::bigint>9007199254740991) then
 raise exception 'unsafe calendar sequence' using errcode='22023';end if;
 return jsonb_build_object('protocol','calendar.shared.v1','owner',actor,'target',p_target,
 'revision',case when r is null then null else md5(r::text) end,'record',r);
end $$;

-- Validate the source adapters' shapes without normalizing or dropping optional fields.
create function ga_private.calendar_shared_value(p_app text,p_path text,p_key text,v jsonb,old_record jsonb) returns void
language plpgsql set search_path='' as $$
declare ident text:=v->>'id';field text;day_value text;
begin
 if p_path in ('show','wm') then
  if jsonb_typeof(v) is distinct from 'boolean' then raise exception 'invalid calendar flag' using errcode='22023';end if;
 elsif p_path='away' then
  if jsonb_typeof(v) is distinct from 'array' then raise exception 'invalid away days' using errcode='22023';end if;
  if exists(select from jsonb_array_elements(v) x where jsonb_typeof(x) is distinct from 'string' or x#>>'{}' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$') then
   raise exception 'invalid away day' using errcode='22023';end if;
  for day_value in select value from jsonb_array_elements_text(v) loop
   begin perform day_value::date; exception when datetime_field_overflow or invalid_datetime_format then
    raise exception 'invalid away date' using errcode='22023';end;
  end loop;
 elsif p_path in ('done','overrides','block') then
  if jsonb_typeof(v) is distinct from 'object' then raise exception 'invalid calendar map' using errcode='22023';end if;
  if exists(select from jsonb_each(v) e where
   (p_path in ('done','block') and jsonb_typeof(e.value) is distinct from 'boolean') or
   (p_path='overrides' and (jsonb_typeof(e.value) is distinct from 'string' or e.value#>>'{}' not in ('due','before','after','skip')))) then
   raise exception 'invalid calendar map value' using errcode='22023';end if;
 elsif p_path in ('cycles','garbage') then
  if jsonb_typeof(v) is distinct from 'object' or jsonb_typeof(v->'id') is distinct from 'string'
  or length(ident)=0 or octet_length(ident)>1024 or ident~'[[:cntrl:]]' then
   raise exception 'invalid calendar item identity' using errcode='22023';end if;
  if p_path='cycles' then
   if (p_app='cal' and (v->>'kind' is distinct from 'digital' or p_key is distinct from 'sk_'||ident))
   or (p_app='sukkiri' and (v->>'kind' is distinct from 'home' or not (
     (left(ident,3)='sk_' and p_key=ident) or
     (old_record is not null and old_record<>'null'::jsonb and p_key='sk_'||ident))))
   or (old_record is not null and old_record<>'null'::jsonb and old_record->'value'->>'id' is distinct from ident)
   then raise exception 'calendar cycle identity or kind changed' using errcode='22023';end if;
   if jsonb_typeof(v->'name') is distinct from 'string' or jsonb_typeof(v->'every') is distinct from 'number'
   or (v->>'every')!~'^[1-9][0-9]{0,15}$' or jsonb_typeof(v->'anchor') is distinct from 'string'
   or (v->>'anchor'<>'' and v->>'anchor'!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
   or (v ? 'wk' and jsonb_typeof(v->'wk') is distinct from 'boolean')
   then raise exception 'invalid calendar cycle fields' using errcode='22023';end if;
   if (v->>'every')::numeric>9007199254740991 then raise exception 'unsafe cycle interval' using errcode='22023';end if;
   if v->>'anchor'<>'' then begin perform (v->>'anchor')::date; exception when datetime_field_overflow or invalid_datetime_format then
    raise exception 'invalid cycle anchor' using errcode='22023';end;end if;
  else
   if p_key is distinct from ident or jsonb_typeof(v->'label') is distinct from 'string' then
    raise exception 'invalid garbage item identity' using errcode='22023';end if;
   foreach field in array array['days','weeks'] loop
    if jsonb_typeof(v->field) is distinct from 'array' then raise exception 'invalid garbage schedule' using errcode='22023';end if;
    if exists(select from jsonb_array_elements(v->field) x where jsonb_typeof(x) is distinct from 'number'
     or (field='days' and x::text!~'^[0-6]$') or (field='weeks' and x::text!~'^[1-5]$')) then
     raise exception 'invalid garbage schedule value' using errcode='22023';end if;
   end loop;
  end if;
 else raise exception 'unreviewed calendar path' using errcode='22023';end if;
end $$;

create function public.ga_calendar_shared_read(p_target jsonb) returns jsonb
language plpgsql security definer set search_path='' set timezone='UTC' set lock_timeout='5s' set statement_timeout='15s' as $$
begin
 perform ga_private.calendar_shared_target(p_target);
 perform ga_private.calendar_shared_scope(p_target->>'app',p_target->>'path',false);
 return ga_private.calendar_shared_snapshot(p_target);
end $$;

-- Discover reviewed versions (including tombstones); do not infer missing/deleted keys from a local hash cache.
create function public.ga_calendar_shared_list(p_app text,p_path text) returns jsonb
language plpgsql security definer set search_path='' set timezone='UTC' set lock_timeout='5s' set statement_timeout='15s' as $$
declare actor uuid:=auth.uid();rows jsonb;
begin
 perform ga_private.calendar_shared_scope(p_app,p_path,false);
 select coalesce(jsonb_agg(ga_private.calendar_shared_snapshot(jsonb_build_object(
 'doc','calapp_sukkiri','app',p_app,'path',p_path,'key',s.item_key)) order by s.item_key),'[]'::jsonb) into rows
 from public.akatsuki_state s where user_id=actor and doc='calapp_sukkiri' and path=p_path and owner_app=p_app;
 return jsonb_build_object('protocol','calendar.shared.v1','owner',actor,'app',p_app,'path',p_path,'records',rows);
end $$;

create function public.ga_calendar_shared_write(p_target jsonb,p_expected_revision text,p_change jsonb,p_request_id uuid) returns jsonb
language plpgsql security definer set search_path='' set timezone='UTC' set lock_timeout='5s' set statement_timeout='15s' as $$
declare actor uuid:=auth.uid();app text:=p_target->>'app';path_name text:=p_target->>'path';k text:=p_target->>'key';
 op text:=p_change->>'op';before_value jsonb;after_value jsonb;old_record jsonb;v jsonb;entry jsonb;item_target jsonb;item_result jsonb;
 applied_items jsonb:='[]';applied text;prior ga_private.calendar_shared_receipts;inserted ga_private.calendar_shared_receipts;n integer;
begin
 perform ga_private.calendar_shared_target(p_target);
 perform ga_private.calendar_shared_scope(app,path_name,true);
 before_value:=ga_private.calendar_shared_snapshot(p_target);
 old_record:=before_value->'record';
 if p_request_id is null or (p_expected_revision is not null and p_expected_revision!~'^[0-9a-f]{32}$')
 or jsonb_typeof(p_change) is distinct from 'object' then raise exception 'invalid calendar change' using errcode='22023';end if;
 select * into prior from ga_private.calendar_shared_receipts where auth_user_id=actor and request_id=p_request_id;
 if found then
  if prior.target is distinct from p_target or prior.expected_revision is distinct from p_expected_revision or prior.change is distinct from p_change then
   raise exception 'original calendar request changed' using errcode='22023';end if;
  return jsonb_build_object('protocol','calendar.shared.v1','owner',actor,'target',p_target,'request_id',p_request_id,
   'expected_revision',p_expected_revision,'change',p_change,'status','saved','replayed',true,'applied_revision',prior.applied_revision,
   'applied_items',prior.applied_items,'current',before_value);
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
 if op='put' then
  if (select count(*) from jsonb_object_keys(p_change))<>2 or not p_change ? 'value' or (path_name='garbage' and k='') then
   raise exception 'invalid calendar put' using errcode='22023';end if;
  v:=p_change->'value';
  perform ga_private.calendar_shared_value(app,path_name,k,v,old_record);
  if path_name='cycles' and exists(select from public.akatsuki_state s where user_id=actor and doc='calapp_sukkiri'
   and path='cycles' and item_key<>k and s.value->>'id'=v->>'id'
   and (deleted_at is null or old_record='null'::jsonb)) then
   raise exception 'calendar cycle duplicate identity requires review' using errcode='22023';end if;
 elsif op='remove' then
  -- No implicit collection clearing, scalar removal or absent cycle reservation.
  if (select count(*) from jsonb_object_keys(p_change))<>1 or path_name not in ('cycles','garbage') or k='' or old_record='null'::jsonb then
   raise exception 'review an existing calendar item for removal' using errcode='22023';end if;
 elsif op='migrate_garbage' then
  -- Explicit exact conversion, not a collection replacement. Mixed representations, even tombstones, require manual reconciliation.
  if path_name<>'garbage' or k<>'' or (select count(*) from jsonb_object_keys(p_change))<>1
   or old_record='null'::jsonb or old_record->>'deleted_at' is not null then
   raise exception 'review a live legacy garbage scalar' using errcode='22023';end if;
  if exists(select from public.akatsuki_state s where user_id=actor and doc='calapp_sukkiri' and path='garbage' and item_key<>'') then
   raise exception 'mixed legacy garbage requires reconciliation' using errcode='22023';end if;
  v:=old_record->'value';
  if v='null'::jsonb then v:='[]';end if;
  if jsonb_typeof(v) is distinct from 'array' or octet_length(v::text)>32768 then
   raise exception 'legacy garbage requires reconciliation' using errcode='22023';end if;
  if jsonb_array_length(v)>256 or exists(
   with recursive nodes(val,depth) as (
   select v,0 union all
   select child.val,n.depth+1 from nodes n cross join lateral (
    select a.value val from jsonb_array_elements(case when jsonb_typeof(n.val)='array' then n.val else '[]'::jsonb end) a
    union all select o.value val from jsonb_each(case when jsonb_typeof(n.val)='object' then n.val else '{}'::jsonb end) o
   ) child where n.depth<21) select from nodes where depth>20) then
   raise exception 'legacy garbage requires reconciliation' using errcode='22023';end if;
  for entry in select value from jsonb_array_elements(v) loop
   perform ga_private.calendar_shared_value(app,'garbage',entry->>'id',entry,null);
  end loop;
  if jsonb_array_length(v)>0 and not exists(select from jsonb_array_elements(v) e where jsonb_array_length(e->'days')>0) then
   raise exception 'unscheduled legacy garbage requires reconciliation' using errcode='22023';end if;
  if (select count(distinct e->>'id') from jsonb_array_elements(v) e)<>jsonb_array_length(v) then
   raise exception 'duplicate legacy garbage identity requires reconciliation' using errcode='22023';end if;
 else raise exception 'invalid calendar operation' using errcode='22023';end if;
 if path_name='garbage' and k<>'' and exists(select from public.akatsuki_state s where user_id=actor and doc='calapp_sukkiri'
 and path='garbage' and item_key='' and deleted_at is null) then
  raise exception 'live legacy garbage requires reconciliation' using errcode='22023';end if;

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
 insert into ga_private.calendar_shared_receipts(auth_user_id,request_id,target,expected_revision,change,applied_revision,applied_items)
 values(actor,p_request_id,p_target,p_expected_revision,p_change,applied,applied_items) returning * into inserted;
 if not found or inserted.auth_user_id is distinct from actor or inserted.request_id is distinct from p_request_id
 or inserted.target is distinct from p_target or inserted.expected_revision is distinct from p_expected_revision or inserted.change is distinct from p_change
 or inserted.applied_revision is distinct from applied or inserted.applied_items is distinct from applied_items then
  raise exception 'calendar receipt was not saved exactly' using errcode='40001';end if;
 return jsonb_build_object('protocol','calendar.shared.v1','owner',actor,'target',p_target,'request_id',p_request_id,
 'expected_revision',p_expected_revision,'change',p_change,'status','saved','replayed',false,'applied_revision',applied,
 'applied_items',applied_items,'current',after_value);
end $$;

revoke all on function ga_private.calendar_shared_scope(text,text,boolean),ga_private.calendar_shared_target(jsonb),
 ga_private.calendar_shared_snapshot(jsonb),ga_private.calendar_shared_value(text,text,text,jsonb,jsonb),
 public.ga_calendar_shared_read(jsonb),public.ga_calendar_shared_list(text,text),public.ga_calendar_shared_write(jsonb,text,jsonb,uuid)
 from public,anon,authenticated,service_role;
grant execute on function public.ga_calendar_shared_read(jsonb),public.ga_calendar_shared_list(text,text),
 public.ga_calendar_shared_write(jsonb,text,jsonb,uuid) to authenticated;
-- Refuse inherited privileges, rather than silently relying on a direct REVOKE.
do $$ declare role_name text;r regclass;f regprocedure;begin
 foreach r in array array['ga_private.calendar_shared_access'::regclass,'ga_private.calendar_shared_receipts'::regclass] loop
  if not exists(select from pg_class where oid=r and relkind='r' and relrowsecurity and pg_get_userbyid(relowner)='postgres')
  or exists(select from pg_policy where polrelid=r)
  or exists(select from pg_class c cross join lateral aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) x
  where c.oid=r and (x.grantee<>c.relowner or x.grantor<>c.relowner))
  or exists(select from pg_attribute where attrelid=r and attacl is not null and cardinality(attacl)>0) then
   raise exception 'review calendar private table ownership or ACL';end if;
 end loop;
 foreach f in array array['ga_private.calendar_shared_scope(text,text,boolean)'::regprocedure,
  'ga_private.calendar_shared_target(jsonb)'::regprocedure,'ga_private.calendar_shared_snapshot(jsonb)'::regprocedure,
  'ga_private.calendar_shared_value(text,text,text,jsonb,jsonb)'::regprocedure,
  'public.ga_calendar_shared_read(jsonb)'::regprocedure,'public.ga_calendar_shared_list(text,text)'::regprocedure,
  'public.ga_calendar_shared_write(jsonb,text,jsonb,uuid)'::regprocedure] loop
  if not exists(select from pg_proc where oid=f and pg_get_userbyid(proowner)='postgres')
  or exists(select from pg_proc p cross join lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) x
  where p.oid=f and (x.grantor<>p.proowner or (x.grantee<>p.proowner and
   not (p.pronamespace='public'::regnamespace and x.grantee=(select oid from pg_roles where rolname='authenticated') and not x.is_grantable))))
  then raise exception 'review calendar routine ownership or ACL';end if;
 end loop;
 foreach role_name in array array['anon','authenticated','service_role'] loop
  foreach r in array array['ga_private.calendar_shared_access'::regclass,'ga_private.calendar_shared_receipts'::regclass] loop
   if has_table_privilege(role_name,r,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') or
   has_any_column_privilege(role_name,r,'SELECT,INSERT,UPDATE,REFERENCES') then
    raise exception 'review private calendar grants';end if;
  end loop;
  foreach f in array array['ga_private.calendar_shared_scope(text,text,boolean)'::regprocedure,
   'ga_private.calendar_shared_target(jsonb)'::regprocedure,'ga_private.calendar_shared_snapshot(jsonb)'::regprocedure,
   'ga_private.calendar_shared_value(text,text,text,jsonb,jsonb)'::regprocedure,
   'public.ga_calendar_shared_read(jsonb)'::regprocedure,'public.ga_calendar_shared_list(text,text)'::regprocedure,
   'public.ga_calendar_shared_write(jsonb,text,jsonb,uuid)'::regprocedure] loop
   if has_function_privilege(role_name,f,'execute') is distinct from
     (role_name='authenticated' and (select pronamespace='public'::regnamespace from pg_proc where oid=f)) then
    raise exception 'review calendar function grants';end if;
  end loop;
 end loop;
end $$;
notify pgrst,'reload schema';
commit;
