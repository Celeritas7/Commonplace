-- REVIEW CANDIDATE ONLY: R025 health registry/count authority.
-- Exclusive PostgreSQL 17 administrator/ACL window. No hosted execution.
-- Not a Commonplace migration. Preserve rows, health routines, privileged
-- custody, backups, restoration and schedules. Do not execute any job.
begin;
set local search_path=pg_catalog,public;
set local lock_timeout='5s';
set local statement_timeout='30s';
lock table public.akatsuki_health_targets,public.akatsuki_health_counts in access exclusive mode;
do $guard$
declare
 e record;r regclass;role_name text;routine regprocedure;
 tables regclass[]:=array['public.akatsuki_health_targets'::regclass,'public.akatsuki_health_counts'::regclass];
 prior jsonb;after_acl jsonb;defaults_before jsonb;memberships_before jsonb;
begin
 if current_user<>'postgres' or current_setting('server_version_num')::integer/10000<>17 then
  raise exception 'review health registry: PostgreSQL 17 and postgres required';
 end if;
 if (select count(*) from pg_roles where rolname in ('anon','authenticated')
   and not rolsuper and not rolbypassrls and not rolcreaterole and not rolcreatedb
   and not rolreplication and not rolcanlogin)<>2
  or exists(select from pg_auth_members m join pg_roles p on p.oid=m.member where p.rolname in ('anon','authenticated'))
  or not exists(select from pg_roles where rolname='service_role' and rolbypassrls
   and not rolsuper and not rolcreaterole and not rolcreatedb and not rolreplication and not rolcanlogin)
 then raise exception 'review health registry: role authority changed';end if;
 for e in select * from (values
  ('akatsuki_health_targets','user_id:uuid:true:auth.uid()|id:text:true:|app:text:true:|relation:text:true:|group_cols:text[]:true:''{}''::text[]|backup:boolean:true:false','PRIMARY KEY (user_id, id)',2),
  ('akatsuki_health_counts','user_id:uuid:true:|target:text:true:|grp:text:true:|app:text:true:|n:integer:true:|at:timestamp with time zone:true:now()','PRIMARY KEY (user_id, target, grp)',1)
 ) t(name,cols,pk,nconstraints) loop
  r:=format('public.%I',e.name)::regclass;
  if not exists(select from pg_class where oid=r and relkind='r' and not relispartition
   and relrowsecurity and not relforcerowsecurity and pg_get_userbyid(relowner)='postgres')
   or exists(select from pg_inherits where inhrelid=r or inhparent=r)
   or (select string_agg(a.attname||':'||format_type(a.atttypid,a.atttypmod)||':'||a.attnotnull::text||':'||coalesce(pg_get_expr(d.adbin,d.adrelid),'') ,'|' order by a.attnum)
    from pg_attribute a left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum
    where a.attrelid=r and a.attnum>0 and not a.attisdropped) is distinct from e.cols
   or (select count(*) from pg_constraint where conrelid=r)<>e.nconstraints
   or not exists(select from pg_constraint where conrelid=r and contype='p' and pg_get_constraintdef(oid)=e.pk)
   or exists(select from pg_constraint where conrelid=r and (not convalidated or condeferrable))
   or (e.name='akatsuki_health_targets' and not exists(select from pg_constraint where conrelid=r and contype='c'
    and pg_get_expr(conbin,conrelid) in (
     '(relation ~~ ''akatsuki'||chr(92)||'_%''::text)',
     '(relation ~~ E''akatsuki'||chr(92)||chr(92)||'_%''::text)')))
   or (select count(*) from pg_policy where polrelid=r)<>1
   or not exists(select from pg_policies where schemaname='public' and tablename=e.name
    and policyname='own_rows_read' and roles='{authenticated}' and permissive='PERMISSIVE'
    and cmd='SELECT' and qual='(user_id = auth.uid())' and with_check is null)
   or exists(select from pg_trigger where tgrelid=r and not tgisinternal)
   or exists(select from pg_attribute where attrelid=r and attacl is not null and cardinality(attacl)>0)
  then raise exception 'review health registry: catalog or column ACL changed on %',e.name;end if;
  if not has_table_privilege('authenticated',r,'SELECT')
   or exists(select from pg_class c cross join lateral aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) x
    where c.oid=r and (x.grantor<>c.relowner or x.grantee not in (c.relowner,'service_role'::regrole,'anon'::regrole,'authenticated'::regrole)
     or (x.grantee<>c.relowner and x.is_grantable)))
  then raise exception 'review health registry: unexpected table ACL on %',e.name;end if;
 end loop;
 -- Pin the legitimate source job and helper without changing their bodies.
 -- Dynamic targets and indirect privileged wrappers require later review.
 for e in select * from (values
  ('public.akatsuki_health_check()','ca4b28d6b1136665e364f5fc672b5de5'),
  ('public.akatsuki_health_flag(uuid,text,text,text,text,jsonb,jsonb,interval)','a2143e8e8e49f102c14a8730fa727367')
 ) t(signature,body_hash) loop
  routine:=to_regprocedure(e.signature);
  if routine is null or not exists(select from pg_proc p where p.oid=routine
   and p.prokind='f' and p.prosecdef and p.provolatile='v' and not p.proretset
   and p.prorettype='integer'::regtype and p.prolang=(select oid from pg_language where lanname='plpgsql')
   and pg_get_userbyid(p.proowner)='postgres' and p.proconfig=array['search_path=public']
   and md5(replace(p.prosrc,chr(13),''))=e.body_hash)
   or has_function_privilege('anon',routine,'execute') or has_function_privilege('authenticated',routine,'execute')
   or exists(select from pg_proc p cross join lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) x
    where p.oid=routine and (x.grantor<>p.proowner or
    (x.grantee<>p.proowner and (x.grantee<>'service_role'::regrole or x.is_grantable))))
  then raise exception 'review health registry: exact privileged routine or ACL %',e.signature;end if;
 end loop;
 if exists(select from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'
  and p.proname in ('akatsuki_health_check','akatsuki_health_flag')
  and p.oid not in ('public.akatsuki_health_check()'::regprocedure,'public.akatsuki_health_flag(uuid,text,text,text,text,jsonb,jsonb,interval)'::regprocedure))
 then raise exception 'review health registry: unexpected health routine overload';end if;
 if exists(select from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname not in ('pg_catalog','information_schema') and p.prokind in ('f','p')
   and p.prosrc ~* '\m(insert[[:space:]]+into|update|delete[[:space:]]+from|truncate([[:space:]]+table)?|merge[[:space:]]+into)[[:space:]]+(only[[:space:]]+)?(public\.)?(akatsuki_health_targets|akatsuki_health_counts)\M'
   and p.oid<>'public.akatsuki_health_check()'::regprocedure)
 then raise exception 'review health registry: unclassified direct writer';end if;
 if exists(with recursive deps(oid) as (
  select unnest(tables)::oid
  union select rw.ev_class from deps d join pg_depend x on x.refclassid='pg_class'::regclass and x.refobjid=d.oid and x.classid='pg_rewrite'::regclass
   join pg_rewrite rw on rw.oid=x.objid join pg_class v on v.oid=rw.ev_class where v.relkind='v'
 ) select from deps d join pg_class v on v.oid=d.oid where v.relkind='v' and pg_relation_is_updatable(v.oid,true)<>0
  and exists(select from unnest(array['anon','authenticated']) br(role_name) where
   has_table_privilege(br.role_name,v.oid,'INSERT,UPDATE,DELETE') or has_any_column_privilege(br.role_name,v.oid,'INSERT,UPDATE')))
 then raise exception 'review health registry: writable dependent view';end if;
 select coalesce(jsonb_agg(to_jsonb(d) order by d.oid),'[]') into defaults_before from pg_default_acl d;
 select coalesce(jsonb_agg(to_jsonb(m) order by m.oid),'[]') into memberships_before from pg_auth_members m;
 select coalesce(jsonb_agg(jsonb_build_array(c.oid,x.grantee,x.grantor,x.privilege_type,x.is_grantable)
  order by c.oid,x.grantee,x.privilege_type),'[]') into prior
 from pg_class c cross join lateral aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) x where c.oid=any(tables)
  and (x.grantee not in (0::oid,'anon'::regrole,'authenticated'::regrole) or x.privilege_type='SELECT');
 revoke insert,update,delete,truncate,trigger,references,maintain
 on public.akatsuki_health_targets,public.akatsuki_health_counts from public,anon,authenticated restrict;
 foreach r in array tables loop
  foreach role_name in array array['anon','authenticated'] loop
   if has_table_privilege(role_name,r,'INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES,MAINTAIN')
    or has_any_column_privilege(role_name,r,'INSERT,UPDATE,REFERENCES')
   then raise exception 'review health registry: effective mutation remains % %',role_name,r;end if;
  end loop;
 end loop;
 select coalesce(jsonb_agg(jsonb_build_array(c.oid,x.grantee,x.grantor,x.privilege_type,x.is_grantable)
  order by c.oid,x.grantee,x.privilege_type),'[]') into after_acl
 from pg_class c cross join lateral aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) x where c.oid=any(tables);
 if after_acl is distinct from prior
  or defaults_before is distinct from (select coalesce(jsonb_agg(to_jsonb(d) order by d.oid),'[]') from pg_default_acl d)
  or memberships_before is distinct from (select coalesce(jsonb_agg(to_jsonb(m) order by m.oid),'[]') from pg_auth_members m)
 then raise exception 'review health registry: unexpected authority change';end if;
end
$guard$;
notify pgrst,'reload schema';
commit;
