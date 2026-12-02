-- EA-5R2C2, metadata only; PostgreSQL 16+. NOT a migration or role validator.
-- Never creates a role, invokes a foreign routine, or reads application rows.
-- Output is private. A hypothetical new unprivileged role receives PUBLIC
-- grants regardless of NOINHERIT; ACL leads are not exploit findings.
with
context as materialized (
 select current_user='postgres'
 and current_setting('transaction_read_only')='on'
 and current_setting('transaction_isolation') in ('repeatable read','serializable')
 and current_setting('server_version_num')::int>=160000 as valid
),
schemas as (
 select n.*, exists(select 1 from aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) a
 where a.grantee=0 and a.privilege_type='USAGE') as public_usage
 from pg_namespace n where n.nspname !~ '^pg_(temp|toast)'
),
relations as (
 select c.*,s.nspname,s.public_usage
 from pg_class c join schemas s on s.oid=c.relnamespace
 where c.relkind in ('r','p','v','m','f','S')
),
routines as (
 select p.*,s.nspname,s.public_usage,l.lanname,
 (select e.extname from pg_depend d join pg_extension e on e.oid=d.refobjid
 where d.classid='pg_proc'::regclass and d.objid=p.oid
 and d.refclassid='pg_extension'::regclass and d.deptype='e' limit 1) extension_name
 from pg_proc p join schemas s on s.oid=p.pronamespace
 join pg_language l on l.oid=p.prolang
),
routine_grants as (
 select p.*,a.is_grantable
 from routines p cross join lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
 where a.grantee=0 and a.privilege_type='EXECUTE'
),
inventory as (
 select 'scope'::text kind,'review'::text object,
 jsonb_build_object('status',case when valid then 'HOLD_REVIEW_ONLY' else 'HOLD_INVALID_CONTEXT' end,
 'connection_verified',false,'gateway_verified',false,'authorization_verified',false,
 'scope','PUBLIC ACLs, existing role-name collisions, database privileges, extensions and recorded cross-schema dependencies') details
 from context
 union all
 select 'database_public',current_database(),jsonb_build_object('privilege',a.privilege_type,
 'grantable',a.is_grantable,'explicit_acl',d.datacl is not null)
 from pg_database d cross join lateral aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) a
 where d.datname=current_database() and a.grantee=0
 union all
 select 'schema_public',s.nspname,jsonb_build_object('privilege',a.privilege_type,'grantable',a.is_grantable,
 'explicit_acl',s.nspacl is not null,'owner',pg_get_userbyid(s.nspowner))
 from schemas s cross join lateral aclexplode(coalesce(s.nspacl,acldefault('n',s.nspowner))) a where a.grantee=0
 union all
 select 'relation_public',format('%I.%I',c.nspname,c.relname),
 jsonb_build_object('kind',c.relkind,'privilege',a.privilege_type,'grantable',a.is_grantable,
 'schema_public_usage',c.public_usage,'rls',c.relrowsecurity,'force_rls',c.relforcerowsecurity,
 'owner',pg_get_userbyid(c.relowner),'explicit_acl',c.relacl is not null)
 from relations c cross join lateral aclexplode(coalesce(c.relacl,
 acldefault(case when c.relkind='S' then 's'::"char" else 'r'::"char" end,c.relowner))) a
 where a.grantee=0
 union all
 select 'column_public',format('%I.%I.%I',c.nspname,c.relname,b.attname),
 jsonb_build_object('privilege',a.privilege_type,'grantable',a.is_grantable,
 'schema_public_usage',c.public_usage,'rls',c.relrowsecurity)
 from relations c join pg_attribute b on b.attrelid=c.oid
 cross join lateral aclexplode(b.attacl) a
 where b.attnum>0 and not b.attisdropped and a.grantee=0
 union all
 select 'routine_public',format('%I.%I(%s)',p.nspname,p.proname,oidvectortypes(p.proargtypes)),
 jsonb_build_object('schema_public_usage',p.public_usage,'definer',p.prosecdef,'kind',p.prokind,
 'volatility',p.provolatile,'language',p.lanname,'extension',p.extension_name,
 'owner',pg_get_userbyid(p.proowner),'grantable',p.is_grantable,'explicit_acl',p.proacl is not null,
 'body_md5',md5(p.prosrc),'config_md5',md5(p.proconfig::text))
 from routine_grants p where p.nspname not in ('pg_catalog','information_schema')
 or p.prosecdef or p.extension_name is not null
 union all
 -- Core built-ins are grouped, not declared harmless. Exact system effects
 -- and extension call chains still require review; no production calls.
 select 'core_routine_public',p.nspname,
 jsonb_build_object('kind',p.prokind,'volatility',p.provolatile,'language',p.lanname,
 'schema_public_usage',p.public_usage,'count',count(*),
 'fingerprint',md5(string_agg(jsonb_build_array(p.proname,oidvectortypes(p.proargtypes),
 p.proowner,p.proacl::text,p.is_grantable,md5(p.prosrc),md5(p.proconfig::text))::text,
 E'\\n' order by p.proname,oidvectortypes(p.proargtypes),p.oid)))
 from routine_grants p where p.nspname in ('pg_catalog','information_schema')
 and not p.prosecdef and p.extension_name is null
 group by p.nspname,p.prokind,p.provolatile,p.lanname,p.public_usage
 union all
 select 'default_acl',format('%I:%s:%s',pg_get_userbyid(d.defaclrole),
 coalesce(quote_ident(s.nspname),'<global>'),d.defaclobjtype),
 jsonb_build_object('fingerprint',md5(d.defaclacl::text),'public_privileges',
 (select coalesce(jsonb_agg(a.privilege_type order by a.privilege_type),'[]'::jsonb)
 from aclexplode(d.defaclacl) a where a.grantee=0))
 from pg_default_acl d left join schemas s on s.oid=d.defaclnamespace
 union all
 select 'extension',e.extname,jsonb_build_object('schema',s.nspname,'version',e.extversion,
 'owner',pg_get_userbyid(e.extowner))
 from pg_extension e left join schemas s on s.oid=e.extnamespace
 union all
 select 'foreign_key_cross_schema',format('%I.%I:%I',a.nspname,a.relname,k.conname),
 jsonb_build_object('target',format('%I.%I',b.nspname,b.relname),'on_update',k.confupdtype,'on_delete',k.confdeltype)
 from pg_constraint k join relations a on a.oid=k.conrelid join relations b on b.oid=k.confrelid
 where k.contype='f' and a.relnamespace<>b.relnamespace
 union all
 select 'trigger_cross_schema',format('%I.%I:%I',a.nspname,a.relname,t.tgname),
 jsonb_build_object('routine',format('%I.%I(%s)',p.nspname,p.proname,oidvectortypes(p.proargtypes)),
 'enabled',t.tgenabled,'internal',t.tgisinternal,'definer',p.prosecdef)
 from pg_trigger t join relations a on a.oid=t.tgrelid join routines p on p.oid=t.tgfoid
 where a.relnamespace<>p.pronamespace and (not t.tgisinternal or a.nspname not in ('pg_catalog','information_schema'))
 union all
 select 'routine_relation_dependency',format('%I.%I(%s)',p.nspname,p.proname,oidvectortypes(p.proargtypes)),
 jsonb_build_object('target',format('%I.%I',c.nspname,c.relname),'dependency_type',d.deptype,'column_number',d.refobjsubid)
 from pg_depend d join routines p on p.oid=d.objid join relations c on c.oid=d.refobjid
 where d.classid='pg_proc'::regclass and d.refclassid='pg_class'::regclass
 and p.pronamespace<>c.relnamespace
 union all
 select 'routine_routine_dependency',format('%I.%I(%s)',p.nspname,p.proname,oidvectortypes(p.proargtypes)),
 jsonb_build_object('target',format('%I.%I(%s)',q.nspname,q.proname,oidvectortypes(q.proargtypes)),'dependency_type',d.deptype)
 from pg_depend d join routines p on p.oid=d.objid join routines q on q.oid=d.refobjid
 where d.classid='pg_proc'::regclass and d.refclassid='pg_proc'::regclass and p.pronamespace<>q.pronamespace
 union all
 select 'foreign_server_public',s.srvname,jsonb_build_object('privilege',a.privilege_type,'grantable',a.is_grantable)
 from pg_foreign_server s cross join lateral aclexplode(s.srvacl) a where a.grantee=0
 union all
 -- Count ACL metadata only, never large object IDs or bytes.
 select 'large_object_public','aggregate',jsonb_build_object('privilege',a.privilege_type,'count',count(*))
 from pg_largeobject_metadata m cross join lateral aclexplode(m.lomacl) a where a.grantee=0
 group by a.privilege_type
 union all
 -- Proposed names are collision sentinels, not installation instructions.
 select 'proposed_role_collision',r.rolname,jsonb_build_object('login',r.rolcanlogin,'inherit',r.rolinherit,
 'superuser',r.rolsuper,'bypass_rls',r.rolbypassrls,
 'membership_count',(select count(*) from pg_auth_members m where r.oid in (m.member,m.roleid)))
 from pg_roles r where r.rolname in ('cp_excel_owner','cp_excel_admission','cp_excel_delivery','cp_excel_admin')
)
select kind,object,details from inventory where kind='scope' or (select valid from context)
order by kind,object,details::text;
