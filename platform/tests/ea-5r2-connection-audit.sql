-- DISPOSABLE metadata-only audit of the exact direct-Postgres LOGIN fixture.
-- Empty findings prove only these fixture predicates, never hosted closure.
with
principals as (
 select * from pg_roles where rolname in ('ea_c1_owner','ea_c1_admission','ea_c1_delivery','ea_c1_admin')
),
runtime as (select * from principals where rolname<>'ea_c1_owner'),
browser as (select * from pg_roles where rolname in ('anon','authenticated','authenticator','service_role')),
foreign_schemas as (
 select * from pg_namespace where nspname!~'^pg_' and nspname not in ('information_schema','ea_c1')
),
expected(role_name,signature) as (values
 ('ea_c1_admission','ea_c1.observe_google(text,text,text)'),
 ('ea_c1_delivery','ea_c1.check_excel(text)'),
 ('ea_c1_delivery','ea_c1.close_session(text)'),
 ('ea_c1_admin','ea_c1.prepare_signup(text)'),
 ('ea_c1_admin','ea_c1.complete_signup(uuid,integer)'),
 ('ea_c1_admin','ea_c1.save_access(uuid,integer,text,text)'),
 ('ea_c1_admin','ea_c1.directory()')
),
private_relations as (
 select c.* from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='ea_c1' and c.relkind in ('r','p','v','m','f','S')
),
private_routines as (
 select p.* from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='ea_c1'
),
findings as (
 select 'role_count'::text kind where (select count(*) from principals)<>4
 union all select 'role_flags' from principals
 where rolcanlogin is distinct from (rolname<>'ea_c1_owner')
 or rolinherit or rolsuper or rolbypassrls or rolcreatedb or rolcreaterole or rolreplication
 or (rolname<>'ea_c1_owner' and rolconnlimit<>2)
 union all select 'role_membership' from principals p join pg_auth_members m on p.oid in(m.member,m.roleid)
 union all select 'role_settings' from runtime
 where rolconfig is null or array_length(rolconfig,1)<>4
 or not (rolconfig @> array['search_path=pg_catalog','statement_timeout=3s','lock_timeout=1s','idle_in_transaction_session_timeout=5s'])
 union all select 'database_privilege' from runtime r
 where not has_database_privilege(r.oid,current_database(),'CONNECT')
 or has_database_privilege(r.oid,current_database(),'CREATE,TEMPORARY')
 union all select 'foreign_database_privilege' from runtime r cross join pg_database d
 where d.datname<>current_database() and d.datallowconn
 and has_database_privilege(r.oid,d.oid,'CONNECT,CREATE,TEMPORARY')
 union all select 'database_public_privilege' from pg_database d,
 lateral aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) a
 where d.datname=current_database() and a.grantee=0
 union all select 'foreign_schema' from principals p cross join foreign_schemas s
 where has_schema_privilege(p.oid,s.oid,'USAGE,CREATE')
 union all select 'private_schema' from browser b
 where has_schema_privilege(b.oid,'ea_c1','USAGE,CREATE')
 union all select 'runtime_schema' from runtime r
 where has_schema_privilege(r.oid,'ea_c1','CREATE') or not has_schema_privilege(r.oid,'ea_c1','USAGE')
 union all select 'private_relation' from
 (select oid from runtime union all select oid from browser) r cross join private_relations c
 where case when c.relkind='S' then has_sequence_privilege(r.oid,c.oid,'SELECT,USAGE,UPDATE')
 else has_table_privilege(r.oid,c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
 or has_any_column_privilege(r.oid,c.oid,'SELECT,INSERT,UPDATE,REFERENCES') end
 union all select 'unexpected_execute' from
 (select oid,rolname from runtime union all select oid,rolname from browser) r cross join private_routines p
 where has_function_privilege(r.oid,p.oid,'EXECUTE')
 and not exists(select 1 from expected e where e.role_name=r.rolname and to_regprocedure(e.signature)=p.oid)
 union all select 'missing_execute' from expected e left join runtime r on r.rolname=e.role_name
 where r.oid is null or to_regprocedure(e.signature) is null
 or not coalesce(has_function_privilege(r.oid,to_regprocedure(e.signature),'EXECUTE'),false)
 union all select 'unexpected_routine' from private_routines p
 where not exists(select 1 from expected e where to_regprocedure(e.signature)=p.oid)
 union all select 'private_owner' from private_relations c
 where c.relowner<>(select oid from principals where rolname='ea_c1_owner')
 union all select 'routine_contract' from private_routines p
 where p.proowner<>(select oid from principals where rolname='ea_c1_owner')
 or not p.prosecdef or p.proconfig is distinct from array['search_path=pg_catalog']
 union all select 'private_rls' from private_relations c where c.relkind in ('r','p') and not c.relrowsecurity
)
select kind,count(*)::integer count from findings group by kind order by kind;
