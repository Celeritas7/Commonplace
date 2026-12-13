-- EA-5R2 targeted preservation metadata. PostgreSQL 16+; never a migration.
-- No routine bodies, application/identity rows, password columns, credentials,
-- policy literals or application calls. Keep the entire result private.
-- Reuse the earlier C2/source review for routine/extension closure. This
-- supplement measures only the incumbent schema/database grant preservation.
with
context as materialized (
 select current_user='postgres'
  and current_setting('transaction_read_only')='on'
  and current_setting('transaction_isolation') in ('repeatable read','serializable')
  and current_setting('server_version_num')::integer>=160000 as valid
),
roles as materialized (
 select oid,rolname::text name,rolsuper as superuser,rolcanlogin as login,
  rolinherit as inherit,rolbypassrls as bypass_rls
 from pg_roles where (select valid from context)
),
objects as materialized (
 select 'schema'::text kind,n.oid,n.nspname::text name,n.nspowner owner_oid,
  n.nspacl is not null explicit_acl,
  coalesce(n.nspacl,acldefault('n',n.nspowner)) acl
 from pg_namespace n
 where (select valid from context) and n.nspname!~'^pg_' and n.nspname<>'information_schema'
 union all
 select 'database',d.oid,d.datname::text,d.datdba,d.datacl is not null,
  coalesce(d.datacl,acldefault('d',d.datdba))
 from pg_database d where (select valid from context) and d.datname=current_database()
),
grants as materialized (
 select o.kind,o.oid,a.grantor,a.grantee,a.privilege_type privilege,a.is_grantable grantable
 from objects o cross join lateral aclexplode(o.acl) a
),
targets as materialized (
 select o.*,g.privilege,g.grantor public_grantor,g.grantable public_grantable
 from objects o join grants g on g.kind=o.kind and g.oid=o.oid
 where g.grantee=0 and ((o.kind='schema' and g.privilege in ('USAGE','CREATE'))
 or (o.kind='database' and g.privilege in ('CREATE','TEMPORARY')))
),
matrix as (
 select t.kind,t.name,t.privilege,
 coalesce(jsonb_agg(jsonb_build_object('role',r.name,
  'effective',case when t.kind='schema' then has_schema_privilege(r.oid,t.oid,t.privilege)
   else has_database_privilege(r.oid,t.oid,t.privilege) end,
  -- A non-PUBLIC ACL grant to a role usable by this principal, or an
  -- existing superuser, witnesses an independent privilege. Special
  -- built-in role effects are not assumed. Final review must verify them.
  'independent',r.superuser or exists(
   select 1 from grants a where a.kind=t.kind and a.oid=t.oid
    and a.privilege=t.privilege and a.grantee<>0
    and case when a.grantee=0 then false else pg_has_role(r.oid,a.grantee,'USAGE') end)
 ) order by r.name),'[]'::jsonb) as principals
 from targets t cross join roles r
 group by t.kind,t.name,t.privilege
)
select case when not (select valid from context) then
 jsonb_build_object('version',1,'status','HOLD_INVALID_CONTEXT')
else jsonb_build_object('version',1,'status','HOLD_METADATA_ONLY',
 'database',current_database(),'server_version',current_setting('server_version_num')::integer,
 -- OID has a PostgreSQL-specific JSON representation. The portable capture
 -- contract requires an explicit numeric value, not a type-dependent string.
 'roles',(select coalesce(jsonb_agg(jsonb_build_object('oid',r.oid::bigint,
  'name',r.name,'superuser',r.superuser,'login',r.login,'inherit',r.inherit,
  'bypass_rls',r.bypass_rls) order by r.name),'[]'::jsonb) from roles r),
 'memberships',(select coalesce(jsonb_agg(jsonb_build_object(
  'role',pg_get_userbyid(m.roleid),'member',pg_get_userbyid(m.member),
  'grantor',pg_get_userbyid(m.grantor),'admin',m.admin_option,
  'inherit',m.inherit_option,'set',m.set_option)
  order by m.roleid,m.member,m.grantor),'[]'::jsonb) from pg_auth_members m),
 'schemas',(select coalesce(jsonb_agg(jsonb_build_object(
  'name',o.name,'owner',pg_get_userbyid(o.owner_oid),'explicit_acl',o.explicit_acl,
  'acl',(select coalesce(jsonb_agg(jsonb_build_object(
    'grantee',case when a.grantee=0 then null else pg_get_userbyid(a.grantee)::text end,
    'grantor',pg_get_userbyid(a.grantor),'privilege',a.privilege,'grantable',a.grantable)
   order by a.grantee,a.grantor,a.privilege),'[]'::jsonb)
   from grants a where a.kind=o.kind and a.oid=o.oid))
  order by o.name),'[]'::jsonb) from objects o where o.kind='schema'),
 'database_acl',(select jsonb_build_object(
  'name',o.name,'owner',pg_get_userbyid(o.owner_oid),'explicit_acl',o.explicit_acl,
  'acl',(select coalesce(jsonb_agg(jsonb_build_object(
    'grantee',case when a.grantee=0 then null else pg_get_userbyid(a.grantee)::text end,
    'grantor',pg_get_userbyid(a.grantor),'privilege',a.privilege,'grantable',a.grantable)
   order by a.grantee,a.grantor,a.privilege),'[]'::jsonb)
   from grants a where a.kind=o.kind and a.oid=o.oid))
   from objects o where o.kind='database'),
 'matrix',(select coalesce(jsonb_agg(to_jsonb(m) order by m.kind,m.name,m.privilege),'[]'::jsonb) from matrix m)
) end as capture;
