-- EA-5R2A supplemental metadata inventory (PostgreSQL 17).
-- SELECT only; never a migration. No identity or application rows,
-- routine bodies, policy literals, credentials, or file bytes.
-- A SQL connection cannot attest project identity or exposed API schemas.
-- Use the approved exact target, read-only repeatable-read transaction,
-- and separate private operator evidence. This always reports HOLD.
with recursive
context as materialized (
 select current_user='postgres'
   and current_setting('transaction_read_only')='on'
   and current_setting('transaction_isolation') in ('repeatable read','serializable')
   and current_setting('server_version_num')::int>=160000 as valid
),
roots as (
 select oid,rolname from pg_roles
 where rolname in ('anon','authenticated','authenticator')
),
role_tree(oid) as (
 select oid from roots
 union
 select m.roleid from pg_auth_members m join role_tree t on t.oid=m.member
),
schemas as (
 select oid,nspname from pg_namespace
 where nspname !~ '^pg_' and nspname<>'information_schema'
),
relations as (
 select c.*,s.nspname from pg_class c join schemas s on s.oid=c.relnamespace
 where c.relkind in ('r','p','v','m','f','S')
),
routines as (
 select p.*,s.nspname from pg_proc p join schemas s on s.oid=p.pronamespace
),
inventory as (
 select 'scope'::text kind,'review'::text object,
 jsonb_build_object('status',case when valid then 'HOLD_REVIEW_ONLY'
   else 'HOLD_INVALID_CONTEXT' end,
   'gateway_configuration_verified',false,'authorization_verified',false,
   'roots_present',(select coalesce(jsonb_agg(rolname order by rolname),'[]'::jsonb) from roots),
   'scope','all non-system schemas; role graph and publications; no runtime authorization') details
 from context
 union all
 select 'role',r.rolname,jsonb_build_object('login',r.rolcanlogin,
   'inherit',r.rolinherit,'superuser',r.rolsuper,'bypass_rls',r.rolbypassrls,
   'create_role',r.rolcreaterole,'create_db',r.rolcreatedb,
   'replication',r.rolreplication)
 from pg_roles r join role_tree t on t.oid=r.oid
 union all
 select 'role_membership',format('%I:%I',a.rolname,b.rolname),
 jsonb_build_object('inherit',m.inherit_option,'set',m.set_option,'admin',m.admin_option,
   'grantor',pg_get_userbyid(m.grantor))
 from pg_auth_members m join role_tree t on t.oid=m.member
 join pg_roles a on a.oid=m.member join pg_roles b on b.oid=m.roleid
 union all
 select 'schema_access',format('%I:%I',s.nspname,r.rolname),
 jsonb_build_object('usage',has_schema_privilege(r.oid,s.oid,'USAGE'),
 'create',has_schema_privilege(r.oid,s.oid,'CREATE'))
 from schemas s cross join roots r
 union all
 select 'relation',format('%I.%I',nspname,relname),
 jsonb_build_object('kind',relkind,'owner',pg_get_userbyid(relowner),
 'rls',relrowsecurity,'force_rls',relforcerowsecurity,
 'security_invoker',coalesce('security_invoker=true'=any(reloptions),false),
 'partition',relispartition,'replica_identity',relreplident)
 from relations
 union all
 select 'relation_access',format('%I.%I:%I',c.nspname,c.relname,r.rolname),
 jsonb_build_object('table_privileges',(
   select coalesce(jsonb_agg(v order by v),'[]'::jsonb)
   from (values('SELECT'),('INSERT'),('UPDATE'),('DELETE'),('TRUNCATE'),
    ('REFERENCES'),('TRIGGER')) p(v)
   where has_table_privilege(r.oid,c.oid,v)),
   'any_column_privileges',(
   select coalesce(jsonb_agg(v order by v),'[]'::jsonb)
   from (values('SELECT'),('INSERT'),('UPDATE'),('REFERENCES')) p(v)
   where has_any_column_privilege(r.oid,c.oid,v)))
 from relations c cross join roots r where c.relkind<>'S'
 union all
 select 'column_acl',format('%I.%I.%I',c.nspname,c.relname,a.attname),
 jsonb_build_object('grants',a.attacl::text)
 from relations c join pg_attribute a on a.attrelid=c.oid
 where c.relkind<>'S' and a.attnum>0 and not a.attisdropped and a.attacl is not null
 union all
 select 'sequence_access',format('%I.%I:%I',c.nspname,c.relname,r.rolname),
 jsonb_build_object('privileges',(
 select coalesce(jsonb_agg(v order by v),'[]'::jsonb)
 from (values('SELECT'),('UPDATE'),('USAGE')) p(v)
 where has_sequence_privilege(r.oid,c.oid,v)))
 from relations c cross join roots r where c.relkind='S'
 union all
 select 'policy',format('%I.%I:%I',c.nspname,c.relname,p.polname),
 jsonb_build_object('permissive',p.polpermissive,'command',p.polcmd,
 'roles',(select coalesce(jsonb_agg(case when x=0 then 'PUBLIC' else pg_get_userbyid(x)::text end order by x),'[]'::jsonb)
 from unnest(p.polroles) x),
 'using_md5',md5(p.polqual::text),'check_md5',md5(p.polwithcheck::text))
 from pg_policy p join relations c on c.oid=p.polrelid
 union all
 select 'routine',format('%I.%I(%s):%I',p.nspname,p.proname,oidvectortypes(p.proargtypes),r.rolname),
 jsonb_build_object('kind',p.prokind,'owner',pg_get_userbyid(p.proowner),
 'definer',p.prosecdef,'execute',has_function_privilege(r.oid,p.oid,'EXECUTE'),
 'trigger',p.prorettype in ('trigger'::regtype,'event_trigger'::regtype),
 'body_md5',md5(p.prosrc),'configuration_md5',md5(p.proconfig::text),
 'extension',(select e.extname from pg_depend d join pg_extension e on e.oid=d.refobjid
   where d.classid='pg_proc'::regclass and d.objid=p.oid
    and d.refclassid='pg_extension'::regclass and d.deptype='e' limit 1))
 from routines p cross join roots r
 union all
 select 'default_acl',format('%I:%s:%s',pg_get_userbyid(d.defaclrole),
 coalesce(quote_ident(s.nspname),'<global>'),d.defaclobjtype),
 jsonb_build_object('grants',d.defaclacl::text)
 from pg_default_acl d left join pg_namespace s on s.oid=d.defaclnamespace
 union all
 select 'publication',p.pubname,jsonb_build_object('owner',pg_get_userbyid(p.pubowner),
 'all_tables',p.puballtables,'insert',p.pubinsert,'update',p.pubupdate,
 'delete',p.pubdelete,'truncate',p.pubtruncate,'via_root',p.pubviaroot)
 from pg_publication p
 union all
 select 'publication_relation',format('%I:%I.%I',p.pubname,n.nspname,c.relname),
 jsonb_build_object('filter_md5',md5(r.prqual::text),'attribute_numbers',r.prattrs::text)
 from pg_publication_rel r join pg_publication p on p.oid=r.prpubid
 join pg_class c on c.oid=r.prrelid join pg_namespace n on n.oid=c.relnamespace
 union all
 select 'publication_schema',format('%I:%I',p.pubname,n.nspname),'{}'::jsonb
 from pg_publication_namespace pn join pg_publication p on p.oid=pn.pnpubid
 join pg_namespace n on n.oid=pn.pnnspid
)
select kind,object,details from inventory
where kind='scope' or (select valid from context)
order by kind,object,details::text;
