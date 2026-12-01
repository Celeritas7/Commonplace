-- REVIEW CANDIDATE ONLY. Shared stream whole-table and sequence reset privileges.
-- PostgreSQL 17; exclusive administrator/role/ACL window. No hosted execution.
-- Source catalog pins are the retained candidate-21/37/38 request/link/cursor
-- baseline. Preserve every existing row, owner policy, DML grant, routine,
-- private receipt, clock and privileged grant. No global legacy caller cutover.
begin;
set local search_path=pg_catalog,public;
set local lock_timeout='5s';
set local statement_timeout='30s';
lock table public.akatsuki_requests,public.akatsuki_links,public.akatsuki_cursors in access exclusive mode;

do $guard$
declare
 e record;r regclass;role_name text;
 tables regclass[]:=array['public.akatsuki_requests'::regclass,'public.akatsuki_links'::regclass,'public.akatsuki_cursors'::regclass];
 seq regclass:='public.akatsuki_seq'::regclass;
 targets regclass[];prior jsonb;after_acl jsonb;defaults_before jsonb;memberships_before jsonb;
begin
 targets:=tables||seq;
 if current_user<>'postgres' or current_setting('server_version_num')::integer/10000<>17
 then raise exception 'review hub stream authority: PostgreSQL 17 and postgres required';end if;
 if (select count(*) from pg_roles where rolname in ('anon','authenticated')
  and not rolsuper and not rolbypassrls and not rolcreaterole and not rolcreatedb
  and not rolreplication and not rolcanlogin)<>2
  or exists(select from pg_auth_members m join pg_roles p on p.oid=m.member where p.rolname in ('anon','authenticated'))
  or not exists(select from pg_roles where rolname='service_role' and rolbypassrls
   and not rolsuper and not rolcreaterole and not rolcreatedb and not rolreplication and not rolcanlogin)
 then raise exception 'review hub stream authority: role authority changed';end if;
 for e in select * from (values
  ('akatsuki_requests','d859af562b848ed64ed6deeaf3900a6b','bdd73d58944c8fa9175cb65555163bad'),
  ('akatsuki_links','e58a695eede985cd1f0ad56c17444446','85a91168f3879ed50aab83c7d32ac69e'),
  ('akatsuki_cursors','14420495a085b480fcfe1dc9450a060a','029578ea1976d38c3982c17a0a0e6d8a')
 ) t(tbl,columns_hash,constraints_hash) loop
  r:=format('public.%I',e.tbl)::regclass;
  if not exists(select from pg_class where oid=r and relkind='r' and relpersistence='p'
    and not relispartition and relrowsecurity and not relforcerowsecurity and pg_get_userbyid(relowner)='postgres')
   or exists(select from pg_inherits where inhrelid=r or inhparent=r)
   or (select md5(string_agg(a.attname||':'||format_type(a.atttypid,a.atttypmod)||':'||a.attnotnull::text||':'||coalesce(pg_get_expr(d.adbin,d.adrelid),''),'|' order by a.attnum))
    from pg_attribute a left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum where a.attrelid=r and a.attnum>0 and not a.attisdropped) is distinct from e.columns_hash
   or (select md5(string_agg(conname||':'||pg_get_constraintdef(oid)||':'||convalidated,E'\n' order by conname)) from pg_constraint where conrelid=r) is distinct from e.constraints_hash
   or exists(select from pg_trigger where tgrelid=r and not tgisinternal)
   or exists(select from pg_attribute where attrelid=r and attacl is not null and cardinality(attacl)>0)
   or (select count(*) from pg_policy where polrelid=r)<>1
   or not exists(select from pg_policies where schemaname='public' and tablename=e.tbl and cmd='ALL' and roles='{authenticated}'
     and permissive='PERMISSIVE' and qual='(user_id = auth.uid())' and with_check=qual)
  then raise exception 'review hub stream authority: catalog or column ACL changed on %',e.tbl;end if;
  -- The currently retained legacy invoker paths need these grants.
  -- Missing authority is a HOLD, not permission to regrant it.
  if not has_table_privilege('authenticated',r,'SELECT') or not has_table_privilege('authenticated',r,'INSERT')
   or not has_table_privilege('authenticated',r,'UPDATE')
  then raise exception 'review hub stream authority: existing caller grant missing on %',e.tbl;end if;
 end loop;

 -- R001 defines a standalone, ascending bigint shared clock. Do not modify
 -- sequence parameters, ownership, or current value. Sequence operations
 -- are not governed by RLS and setval effects are nontransactional.
 if not exists(select from pg_class c join pg_sequence s on s.seqrelid=c.oid
   where c.oid=seq and c.relkind='S' and c.relpersistence='p' and pg_get_userbyid(c.relowner)='postgres'
   and s.seqtypid='bigint'::regtype and s.seqstart=1 and s.seqincrement=1
   and s.seqmin=1 and s.seqmax=9223372036854775807 and s.seqcache=1 and not s.seqcycle)
  or exists(select from pg_depend d where d.classid='pg_class'::regclass and d.objid=seq
    and d.refclassid='pg_class'::regclass and d.deptype in ('a','i'))
 then raise exception 'review hub stream authority: shared sequence catalog changed';end if;
 if not has_sequence_privilege('authenticated',seq,'USAGE')
 then raise exception 'review hub stream authority: existing sequence usage missing';end if;
 -- Conservative known-role ACL boundary. Do not remove PUBLIC or an
 -- unknown/inherited grant chain silently; reconcile it first.
 foreach r in array targets loop
  if exists(select from pg_class c cross join lateral
    aclexplode(coalesce(c.relacl,acldefault(case when c.relkind='S' then 's'::"char" else 'r'::"char" end,c.relowner))) x
    where c.oid=r and (x.grantor<>c.relowner or
     x.grantee not in (c.relowner,'anon'::regrole,'authenticated'::regrole,'service_role'::regrole)
     or (x.grantee<>c.relowner and x.is_grantable)))
  then raise exception 'review hub stream authority: unexpected ACL on %',r;end if;
 end loop;
 select coalesce(jsonb_agg(to_jsonb(d) order by d.oid),'[]') into defaults_before from pg_default_acl d;
 select coalesce(jsonb_agg(to_jsonb(m) order by m.oid),'[]') into memberships_before from pg_auth_members m;
 select coalesce(jsonb_agg(jsonb_build_array(c.oid,x.grantee,x.grantor,x.privilege_type,x.is_grantable)
   order by c.oid,x.grantee,x.privilege_type),'[]') into prior
 from pg_class c cross join lateral
  aclexplode(coalesce(c.relacl,acldefault(case when c.relkind='S' then 's'::"char" else 'r'::"char" end,c.relowner))) x
 where c.oid=any(targets) and (
  x.grantee not in ('anon'::regrole,'authenticated'::regrole)
  or (c.relkind='S' and x.privilege_type<>'UPDATE')
  or (c.relkind<>'S' and x.privilege_type in ('SELECT','INSERT','UPDATE','DELETE')));

 revoke truncate,references,trigger,maintain on public.akatsuki_requests,public.akatsuki_links,public.akatsuki_cursors
  from public,anon,authenticated restrict;
 revoke update on sequence public.akatsuki_seq from public,anon,authenticated restrict;

 foreach role_name in array array['anon','authenticated'] loop
  foreach r in array tables loop
   if has_table_privilege(role_name,r,'TRUNCATE,REFERENCES,TRIGGER,MAINTAIN')
    or has_any_column_privilege(role_name,r,'REFERENCES')
   then raise exception 'review hub stream authority: whole-table authority remains % %',role_name,r;end if;
  end loop;
  if has_sequence_privilege(role_name,seq,'UPDATE')
  then raise exception 'review hub stream authority: sequence reset authority remains %',role_name;end if;
 end loop;
 select coalesce(jsonb_agg(jsonb_build_array(c.oid,x.grantee,x.grantor,x.privilege_type,x.is_grantable)
  order by c.oid,x.grantee,x.privilege_type),'[]') into after_acl
 from pg_class c cross join lateral
  aclexplode(coalesce(c.relacl,acldefault(case when c.relkind='S' then 's'::"char" else 'r'::"char" end,c.relowner))) x
 where c.oid=any(targets);
 if after_acl is distinct from prior
  or defaults_before is distinct from (select coalesce(jsonb_agg(to_jsonb(d) order by d.oid),'[]') from pg_default_acl d)
  or memberships_before is distinct from (select coalesce(jsonb_agg(to_jsonb(m) order by m.oid),'[]') from pg_auth_members m)
 then raise exception 'review hub stream authority: unexpected authority change';end if;
end
$guard$;
notify pgrst,'reload schema';
commit;
