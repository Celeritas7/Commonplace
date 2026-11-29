-- REVIEW CANDIDATE ONLY. N5R-E follows 27/28; no hosted installation or caller activation.
begin;
set local search_path=pg_catalog,public;
set local lock_timeout='5s';
set local statement_timeout='60s';
lock table public.akatsuki_state in access exclusive mode;
lock table ga_private.roadmap_control in share mode;
lock table ga_private.calendar_shared_access in share mode;
lock table ga_private.calendar_shared_receipts in share mode;
lock table ga_private.calendar_collection_access in share mode;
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
  ('public.ga_calendar_shared_write(jsonb,text,jsonb,uuid)'::regprocedure,'5901329a4d11a3877fc29824f3cfed86',true),
  ('public.ga_calendar_collection_read(text,text)'::regprocedure,'021b6e402de165de234b4340b492055a',true)
 ) as pins(routine,source_hash,definer) loop
  if not exists(select from pg_proc p where p.oid=pin.routine and pg_get_userbyid(p.proowner)='postgres'
   and p.prosecdef=pin.definer and p.prorettype=(case when p.proname in ('calendar_shared_scope','calendar_shared_target','calendar_shared_value') then 'void'::regtype else 'jsonb'::regtype end)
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
 foreach r in array array['ga_private.calendar_shared_access'::regclass,'ga_private.calendar_shared_receipts'::regclass,'ga_private.calendar_collection_access'::regclass] loop
  if not exists(select from pg_class where oid=r and relkind='r' and relrowsecurity and pg_get_userbyid(relowner)='postgres')
   or exists(select from pg_policy where polrelid=r)
   or exists(select from pg_trigger where tgrelid=r and not tgisinternal)
   or (select count(*) from pg_constraint where conrelid=r and contype='p' and convalidated and conkey=case when r='ga_private.calendar_shared_receipts'::regclass then array[1,2]::smallint[] else array[1,2,3]::smallint[] end)<>1
   or exists(select from pg_class c cross join lateral aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) x
    where c.oid=r and (x.grantee<>c.relowner or x.grantor<>c.relowner))
   or exists(select from pg_attribute where attrelid=r and attacl is not null and cardinality(attacl)>0)
  then raise exception 'review private calendar candidate catalog';end if;
  foreach role_name in array array['anon','authenticated','service_role'] loop
   if has_table_privilege(role_name,r,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    or has_any_column_privilege(role_name,r,'SELECT,INSERT,UPDATE,REFERENCES')
   then raise exception 'review private calendar candidate grants';end if;
  end loop;
 end loop;
end $$;

-- Separate terminal rejection evidence. A successful receipt remains in
-- the original immutable table; rejected requests cannot later become saved.
create table ga_private.calendar_shared_rejections(
 auth_user_id uuid not null,request_id uuid not null,target jsonb not null,expected_revision text,
 change jsonb not null,reason text not null check(reason in ('invalid_value','invalid_put','duplicate_cycle','not_live_item','legacy_reconciliation','invalid_operation')),
 created_at timestamptz not null default now(),primary key(auth_user_id,request_id),
 check(expected_revision is null or expected_revision~'^[0-9a-f]{32}$'),
 check(octet_length(target::text)<=4096 and octet_length(change::text)<=32768)
);
alter table ga_private.calendar_shared_rejections enable row level security;
revoke all on ga_private.calendar_shared_rejections from public,anon,authenticated,service_role;

-- Exact original validator, with a private validation-only SQLSTATE.
-- Never interpret an arbitrary 22023 from DML, triggers or transport as
-- a definitive refusal. No writes occur in this helper.
create function ga_private.calendar_shared_value_checked(p_app text,p_path text,p_key text,v jsonb,old_record jsonb) returns void
language plpgsql set search_path='' as $$
declare ident text:=v->>'id';field text;day_value text;
begin
 if p_path in ('show','wm') then
  if jsonb_typeof(v) is distinct from 'boolean' then raise exception 'invalid calendar flag' using errcode='P2901';end if;
 elsif p_path='away' then
  if jsonb_typeof(v) is distinct from 'array' then raise exception 'invalid away days' using errcode='P2901';end if;
  if exists(select from jsonb_array_elements(v) x where jsonb_typeof(x) is distinct from 'string' or x#>>'{}' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$') then
   raise exception 'invalid away day' using errcode='P2901';end if;
  for day_value in select value from jsonb_array_elements_text(v) loop
   begin perform day_value::date; exception when datetime_field_overflow or invalid_datetime_format then
    raise exception 'invalid away date' using errcode='P2901';end;
  end loop;
 elsif p_path in ('done','overrides','block') then
  if jsonb_typeof(v) is distinct from 'object' then raise exception 'invalid calendar map' using errcode='P2901';end if;
  if exists(select from jsonb_each(v) e where
   (p_path in ('done','block') and jsonb_typeof(e.value) is distinct from 'boolean') or
   (p_path='overrides' and (jsonb_typeof(e.value) is distinct from 'string' or e.value#>>'{}' not in ('due','before','after','skip')))) then
   raise exception 'invalid calendar map value' using errcode='P2901';end if;
 elsif p_path in ('cycles','garbage') then
  if jsonb_typeof(v) is distinct from 'object' or jsonb_typeof(v->'id') is distinct from 'string'
  or length(ident)=0 or octet_length(ident)>1024 or ident~'[[:cntrl:]]' then
   raise exception 'invalid calendar item identity' using errcode='P2901';end if;
  if p_path='cycles' then
   if (p_app='cal' and (v->>'kind' is distinct from 'digital' or p_key is distinct from 'sk_'||ident))
   or (p_app='sukkiri' and (v->>'kind' is distinct from 'home' or not (
     (left(ident,3)='sk_' and p_key=ident) or
     (old_record is not null and old_record<>'null'::jsonb and p_key='sk_'||ident))))
   or (old_record is not null and old_record<>'null'::jsonb and old_record->'value'->>'id' is distinct from ident)
   then raise exception 'calendar cycle identity or kind changed' using errcode='P2901';end if;
   if jsonb_typeof(v->'name') is distinct from 'string' or jsonb_typeof(v->'every') is distinct from 'number'
   or (v->>'every')!~'^[1-9][0-9]{0,15}$' or jsonb_typeof(v->'anchor') is distinct from 'string'
   or (v->>'anchor'<>'' and v->>'anchor'!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
   or (v ? 'wk' and jsonb_typeof(v->'wk') is distinct from 'boolean')
   then raise exception 'invalid calendar cycle fields' using errcode='P2901';end if;
   if (v->>'every')::numeric>9007199254740991 then raise exception 'unsafe cycle interval' using errcode='P2901';end if;
   if v->>'anchor'<>'' then begin perform (v->>'anchor')::date; exception when datetime_field_overflow or invalid_datetime_format then
    raise exception 'invalid cycle anchor' using errcode='P2901';end;end if;
  else
   if p_key is distinct from ident or jsonb_typeof(v->'label') is distinct from 'string' then
    raise exception 'invalid garbage item identity' using errcode='P2901';end if;
   foreach field in array array['days','weeks'] loop
    if jsonb_typeof(v->field) is distinct from 'array' then raise exception 'invalid garbage schedule' using errcode='P2901';end if;
    if exists(select from jsonb_array_elements(v->field) x where jsonb_typeof(x) is distinct from 'number'
     or (field='days' and x::text!~'^[0-6]$') or (field='weeks' and x::text!~'^[1-5]$')) then
     raise exception 'invalid garbage schedule value' using errcode='P2901';end if;
   end loop;
  end if;
 else raise exception 'unreviewed calendar path' using errcode='P2901';end if;
end $$;

create or replace function public.ga_calendar_shared_write(p_target jsonb,p_expected_revision text,p_change jsonb,p_request_id uuid) returns jsonb
language plpgsql security definer set search_path='' set timezone='UTC' set lock_timeout='5s' set statement_timeout='15s' as $$
declare actor uuid:=auth.uid();app text:=p_target->>'app';path_name text:=p_target->>'path';k text:=p_target->>'key';
 op text:=p_change->>'op';before_value jsonb;after_value jsonb;old_record jsonb;v jsonb;entry jsonb;item_target jsonb;item_result jsonb;
 applied_items jsonb:='[]';applied text;prior ga_private.calendar_shared_receipts;inserted ga_private.calendar_shared_receipts;n integer;
 rejected ga_private.calendar_shared_rejections;rejection_reason text;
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
  if (select count(*) from jsonb_object_keys(p_change))<>1 or path_name not in ('cycles','garbage') or k='' or old_record='null'::jsonb or old_record->>'deleted_at' is not null then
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
 exception
  when sqlstate 'P2901' then rejection_reason:='invalid_value';
  when sqlstate 'P2902' then rejection_reason:='invalid_put';
  when sqlstate 'P2903' then rejection_reason:='duplicate_cycle';
  when sqlstate 'P2904' then rejection_reason:='not_live_item';
  when sqlstate 'P2905' then rejection_reason:='legacy_reconciliation';
  when sqlstate 'P2906' then rejection_reason:='invalid_operation';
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

revoke all on function ga_private.calendar_shared_value_checked(text,text,text,jsonb,jsonb) from public,anon,authenticated,service_role;
-- Existing writer ACLs are retained by CREATE OR REPLACE. No new public
-- RPC or containment signature is introduced.
do $$ declare role_name text;r regclass:='ga_private.calendar_shared_rejections'::regclass;
 f regprocedure:='ga_private.calendar_shared_value_checked(text,text,text,jsonb,jsonb)'::regprocedure;begin
 if not exists(select from pg_class where oid=r and relkind='r' and relrowsecurity and pg_get_userbyid(relowner)='postgres')
 or exists(select from pg_policy where polrelid=r)
 or exists(select from pg_trigger where tgrelid=r and not tgisinternal)
 or exists(select from pg_class c cross join lateral aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) x
  where c.oid=r and (x.grantee<>c.relowner or x.grantor<>c.relowner))
 or exists(select from pg_attribute where attrelid=r and attacl is not null and cardinality(attacl)>0)
 then raise exception 'review calendar rejection registry ownership or ACL';end if;
 if not exists(select from pg_proc where oid=f and not prosecdef and pg_get_userbyid(proowner)='postgres' and proconfig=array['search_path=""'])
 or exists(select from pg_proc p cross join lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) x
 where p.oid=f and (x.grantor<>p.proowner or x.grantee<>p.proowner))
 then raise exception 'review calendar rejection validator ownership or ACL';end if;
 foreach role_name in array array['anon','authenticated','service_role'] loop
  if has_table_privilege(role_name,r,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
   or has_any_column_privilege(role_name,r,'SELECT,INSERT,UPDATE,REFERENCES')
  then raise exception 'review private calendar rejection grants';end if;
  if current_setting('server_version_num')::integer>=170000 then
   if has_table_privilege(role_name,r,'MAINTAIN') then raise exception 'review private calendar rejection maintenance grant';end if;
  end if;
  if has_function_privilege(role_name,f,'execute') or
   has_function_privilege(role_name,'public.ga_calendar_shared_write(jsonb,text,jsonb,uuid)'::regprocedure,'execute') is distinct from (role_name='authenticated')
  then raise exception 'review calendar rejection function grants';end if;
 end loop;
end $$;
notify pgrst,'reload schema';
commit;
