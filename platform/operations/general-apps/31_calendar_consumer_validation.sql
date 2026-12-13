-- REVIEW CANDIDATE ONLY. R1R-B1 follows 30; no hosted installation or caller activation.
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
  ('ga_private.calendar_shared_value_checked(text,text,text,jsonb,jsonb)'::regprocedure,'f8dee3ada5d557738d0f508f78765c83',false),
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
create temporary table r1rb_rejection_shape(
 auth_user_id uuid not null,request_id uuid not null,target jsonb not null,expected_revision text,
 change jsonb not null,reason text not null check(reason in ('invalid_value','invalid_put','duplicate_cycle','not_live_item','legacy_reconciliation','invalid_operation',
 'replacement_required','replacement_changed')),
 created_at timestamptz not null default now(),primary key(auth_user_id,request_id),
 check(expected_revision is null or expected_revision~'^[0-9a-f]{32}$'),
 check(octet_length(target::text)<=4096 and octet_length(change::text)<=32768)
) on commit drop;

do $$ declare actual regclass:='ga_private.calendar_shared_rejections'::regclass;
 expected regclass:='pg_temp.r1rb_rejection_shape'::regclass;begin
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

-- Extend only the private value validator; candidate 30's public writer
-- already catches P2901 before DML and replays immutable outcomes first.
create or replace function ga_private.calendar_shared_value_checked(p_app text,p_path text,p_key text,v jsonb,old_record jsonb) returns void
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
 -- Match the actual reviewed Calendar consumer (N5R-C) for Sukkiri
 -- home cycles and garbage. Apply only to fresh validated values, not
 -- reads, historical receipts, tombstones, or an in-place data rewrite.
 -- Existing target/key identity rules and legacy aliases are unchanged.
 if p_app='sukkiri' and p_path in ('cycles','garbage') then
  if ident !~ '^[A-Za-z0-9_-]{1,200}$'
   or (v ? 'color' and v->'color'<>'null'::jsonb
    and (jsonb_typeof(v->'color') is distinct from 'string'
     or v->>'color' !~* '^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$')) then
   raise exception 'calendar consumer cannot render item identity or color' using errcode='P2901';end if;
  if p_path='cycles' then
   if (v->>'every')::numeric>36500 then
    raise exception 'calendar consumer cycle interval exceeds 36500 days' using errcode='P2901';end if;
  else
   if (v ? 'short' and jsonb_typeof(v->'short') is distinct from 'string')
    or (v ? 'icon' and v->'icon'<>'null'::jsonb
     and (jsonb_typeof(v->'icon') is distinct from 'string'
      or v->>'icon' not in ('','flame','recycle','bottle','can','paper','trash','leaf','box','battery','glass'))) then
    raise exception 'calendar consumer cannot render garbage fields' using errcode='P2901';end if;
  end if;
 end if;
end $$;

-- The private validator retains its original ACL. Public writer,
-- reader, ledger schema and containment signatures are unchanged.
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
