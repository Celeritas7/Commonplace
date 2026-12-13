-- READ ONLY: reviewed target ACL, column, default and role membership evidence.
begin read only;
with targets as(select c.* from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname in ('akatsuki_state','akatsuki_places','calendar_app_sukkiri'))
select jsonb_build_object(
'collected_at',current_timestamp,
'server_version',current_setting('server_version_num'),
'table_acl',(select jsonb_agg(jsonb_build_object('table',c.relname,'owner',pg_get_userbyid(c.relowner),'acl',coalesce((select jsonb_agg(jsonb_build_object('grantor',pg_get_userbyid(a.grantor),'grantee',case when a.grantee=0 then 'PUBLIC' else pg_get_userbyid(a.grantee) end,'privilege',a.privilege_type,'grantable',a.is_grantable) order by a.grantor,a.grantee,a.privilege_type) from aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) a),'[]'))) from targets c),
'column_acl',(select coalesce(jsonb_agg(jsonb_build_object('table',c.relname,'column',a.attname,'acl',a.attacl) order by c.relname,a.attnum),'[]') from targets c join pg_attribute a on a.attrelid=c.oid where a.attnum>0 and not a.attisdropped and a.attacl is not null),
'role_memberships',(select coalesce(jsonb_agg(jsonb_build_object('role',r.rolname,'member',m.rolname,'grantor',g.rolname,'admin',am.admin_option,'inherit',am.inherit_option,'set',am.set_option) order by r.rolname,m.rolname),'[]') from pg_auth_members am join pg_roles r on r.oid=am.roleid join pg_roles m on m.oid=am.member join pg_roles g on g.oid=am.grantor where am.member in (select oid from pg_roles where rolname in ('anon','authenticated','service_role')) or am.roleid in (select oid from pg_roles where rolname in ('anon','authenticated','service_role'))),
'default_acl',(select coalesce(jsonb_agg(jsonb_build_object('owner',pg_get_userbyid(d.defaclrole),'schema',n.nspname,'kind',d.defaclobjtype,'acl',d.defaclacl) order by d.defaclrole,n.nspname,d.defaclobjtype),'[]') from pg_default_acl d left join pg_namespace n on n.oid=d.defaclnamespace where d.defaclobjtype in ('r','S','f') and (d.defaclnamespace=0 or n.nspname='public'))
) report;
rollback;
