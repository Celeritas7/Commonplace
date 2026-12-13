-- REVIEW CANDIDATE ONLY. PostgreSQL 17; no hosted installation authorized.
-- Independently usable with the reviewed legacy state guard or candidate 23.
-- Requires an exclusive administrator change window (including role/ACL DDL).
-- Existing DML, RPCs, policies, defaults, rows and sequences are left intact.
begin;
set local search_path=pg_catalog,public;
set local lock_timeout='5s';
set local statement_timeout='30s';
lock table public.akatsuki_places,public.akatsuki_state,public.calendar_app_sukkiri in access exclusive mode;
do $$
declare
 expected record; relation regclass; pass integer; contained boolean;
 all_privileges constant text[]:=array['DELETE','INSERT','MAINTAIN','REFERENCES','SELECT','TRIGGER','TRUNCATE','UPDATE'];
 dml constant text[]:=array['DELETE','INSERT','SELECT','UPDATE'];
 actual_acl text[]; expected_acl text[]; role_name text; privilege_name text;
 defaults_before jsonb; memberships_before jsonb;
begin
 if current_setting('server_version_num')::integer/10000<>17 or current_user<>'postgres' then
  raise exception 'review shared table privileges: PostgreSQL 17 and postgres required';
 end if;
 select coalesce(jsonb_agg(to_jsonb(d) order by d.oid),'[]') into defaults_before from pg_default_acl d;
 select coalesce(jsonb_agg(to_jsonb(m) order by m.oid),'[]') into memberships_before from pg_auth_members m;
 -- Accept only the complete reviewed baseline or the complete final ACL state.
 -- A partially applied or otherwise changed grant set requires fresh review.
 contained:=not has_table_privilege('authenticated','public.akatsuki_places','TRUNCATE');
 for pass in 1..2 loop
  if not exists(select from pg_roles where rolname='service_role' and rolbypassrls
    and not rolsuper and not rolcreaterole and not rolcreatedb and not rolreplication and not rolcanlogin) then
   raise exception 'review shared table privileges: privileged role authority changed';
  end if;
  if (select count(*) from pg_roles where rolname in ('anon','authenticated') and not rolsuper
    and not rolbypassrls and not rolcreaterole and not rolcreatedb and not rolreplication and not rolcanlogin)<>2
   or exists(select from pg_auth_members m join pg_roles r on r.oid=m.member where r.rolname in ('anon','authenticated')) then
   -- Reject even NOINHERIT / SET-only membership. Never revoke a shared parent role.
   raise exception 'review shared table privileges: browser role authority changed';
  end if;
  for expected in select * from (values
   ('akatsuki_places','69fd33ce01167246d1adea1cbd163f16','fedf5fb730f278376b9abaffd0ee888f','akatsuki_places_read','SELECT','(user_id = auth.uid())',null::text),
   ('akatsuki_state','5c2c406a954ce832af041de9b3b341c1','43b8d1d987d9604deb8208c9d3a2857b','akatsuki_state_owner','ALL','(user_id = auth.uid())','(user_id = auth.uid())'),
   ('calendar_app_sukkiri','089c0db5a37bd7becbc02c9a027abcd8','96d6ec9c82236852fc46112d073f25d8','own_rows','ALL','((auth.uid())::text = (user_id)::text)','((auth.uid())::text = (user_id)::text)')
  ) t(tbl,columns_hash,constraints_hash,policy,command,qual,check_expr) loop
   relation:=format('public.%I',expected.tbl)::regclass;
   if not exists(select from pg_class where oid=relation and relkind='r' and not relispartition
      and relrowsecurity and not relforcerowsecurity and pg_get_userbyid(relowner)='postgres')
    or exists(select from pg_inherits where inhrelid=relation or inhparent=relation)
    or (select md5(string_agg(a.attname||':'||format_type(a.atttypid,a.atttypmod)||':'||a.attnotnull::text||':'||coalesce(pg_get_expr(d.adbin,d.adrelid),''),'|' order by a.attnum))
     from pg_attribute a left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum where a.attrelid=relation and a.attnum>0 and not a.attisdropped) is distinct from expected.columns_hash
    or (select md5(string_agg(conname||':'||pg_get_constraintdef(oid)||':'||convalidated,E'\n' order by conname)) from pg_constraint where conrelid=relation) is distinct from expected.constraints_hash
    or (select count(*) from pg_policies where schemaname='public' and tablename=expected.tbl)<>1
    or not exists(select from pg_policies where schemaname='public' and tablename=expected.tbl and policyname=expected.policy
      and cmd=expected.command and roles='{authenticated}' and permissive='PERMISSIVE' and qual=expected.qual and with_check is not distinct from expected.check_expr)
    or exists(select from pg_attribute where attrelid=relation and attacl is not null and cardinality(attacl)>0) then
    raise exception 'review shared table privileges: catalog or column ACL changed on %',expected.tbl;
   end if;
   select array_agg(pg_get_userbyid(x.grantee)||':'||x.privilege_type||':'||pg_get_userbyid(x.grantor)||':'||x.is_grantable order by x.grantee,x.privilege_type)
    into actual_acl from pg_class c cross join lateral aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) x where c.oid=relation;
   select array_agg(r.rolname||':'||p||':postgres:false' order by r.oid,p) into expected_acl
    from pg_roles r cross join lateral unnest(case when r.rolname in ('postgres','service_role') or not contained then all_privileges else dml end) p
    where r.rolname in ('postgres','service_role','authenticated') or expected.tbl='calendar_app_sukkiri' and r.rolname='anon';
   if actual_acl is distinct from expected_acl then
    raise exception 'review shared table privileges: unexpected table ACL on %',expected.tbl;
   end if;
   foreach role_name in array array['anon','authenticated'] loop
    foreach privilege_name in array all_privileges loop
     if has_table_privilege(role_name,relation,privilege_name) is distinct from
       ((role_name='authenticated' or expected.tbl='calendar_app_sukkiri') and (not contained or privilege_name=any(dml))) then
      raise exception 'review shared table privileges: effective privilege changed on %',expected.tbl;
     end if;
    end loop;
   end loop;
  end loop;
  if (select count(*) from pg_trigger where tgrelid in ('public.akatsuki_state'::regclass,'public.akatsuki_places'::regclass,'public.calendar_app_sukkiri'::regclass) and not tgisinternal)<>2
   or not exists(select from pg_trigger where tgrelid='public.akatsuki_state'::regclass and tgname='akatsuki_state_guard' and tgenabled='O'
     and pg_get_triggerdef(oid)='CREATE TRIGGER akatsuki_state_guard BEFORE INSERT OR UPDATE ON public.akatsuki_state FOR EACH ROW EXECUTE FUNCTION akatsuki_state_guard()')
   or not exists(select from pg_trigger where tgrelid='public.calendar_app_sukkiri'::regclass and tgname='akatsuki_sukkiri_shred' and tgenabled='O'
     and pg_get_triggerdef(oid)='CREATE TRIGGER akatsuki_sukkiri_shred BEFORE INSERT OR UPDATE ON public.calendar_app_sukkiri FOR EACH ROW EXECUTE FUNCTION akatsuki_sukkiri_shred()')
   or not exists(select from pg_proc where oid='public.akatsuki_sukkiri_shred()'::regprocedure and not prosecdef and proconfig is null and pg_get_userbyid(proowner)='postgres'
     and md5(replace(prosrc,chr(13),''))='63cfd74d5c59036cb55038f6b2e17a7c')
   or not exists(select from pg_proc where oid='public.akatsuki_state_guard()'::regprocedure and not prosecdef and pg_get_userbyid(proowner)='postgres'
     and (proconfig is null and md5(replace(prosrc,chr(13),''))='ad74bb809b996347e3f19d422a9ae082'
       or proconfig=array['search_path=""'] and md5(replace(prosrc,chr(13),''))='8e83354731a30a550f8e58eb7de6d861')) then
   raise exception 'review shared table privileges: trigger changed';
  end if;
  if pass=1 then
   -- RESTRICT deliberately rejects dependent grant chains; never use CASCADE.
   revoke truncate,references,trigger,maintain on table public.akatsuki_places,public.akatsuki_state,public.calendar_app_sukkiri from public,anon,authenticated restrict;
   contained:=true;
  end if;
 end loop;
 if defaults_before is distinct from (select coalesce(jsonb_agg(to_jsonb(d) order by d.oid),'[]') from pg_default_acl d)
  or memberships_before is distinct from (select coalesce(jsonb_agg(to_jsonb(m) order by m.oid),'[]') from pg_auth_members m) then
  raise exception 'review shared table privileges: global authority changed during installation';
 end if;
end $$;
commit;
