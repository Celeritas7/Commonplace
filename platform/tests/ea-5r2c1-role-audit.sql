-- DISPOSABLE ONLY. Conservative role separation witness, not a live approval.
-- A nonempty result means HOLD. Empty is only the specific fixture ACL check.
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
 select 'role_count'::text kind,'fixture'::text principal,'expected four principals'::text object
 where (select count(*) from principals)<>4
 union all
 select 'role_flags',rolname,rolname from principals
 where rolcanlogin or rolinherit or rolsuper or rolbypassrls or rolcreatedb or rolcreaterole or rolreplication
 union all
 select 'role_membership',p.rolname,pg_get_userbyid(m.member)||':'||pg_get_userbyid(m.roleid)
 from principals p join pg_auth_members m on p.oid in (m.member,m.roleid)
 union all
 select 'foreign_schema',p.rolname,s.nspname from principals p cross join foreign_schemas s
 where has_schema_privilege(p.oid,s.oid,'USAGE') or has_schema_privilege(p.oid,s.oid,'CREATE')
 union all
 select 'private_schema',b.rolname,'ea_c1' from browser b
 where has_schema_privilege(b.oid,'ea_c1','USAGE') or has_schema_privilege(b.oid,'ea_c1','CREATE')
 union all
 select 'runtime_schema_create',r.rolname,'ea_c1' from runtime r
 where has_schema_privilege(r.oid,'ea_c1','CREATE')
 union all
 select 'private_relation',r.rolname,c.relname
 from (select oid,rolname from runtime union all select oid,rolname from browser) r
 cross join private_relations c
 where case when c.relkind='S' then has_sequence_privilege(r.oid,c.oid,'SELECT,USAGE,UPDATE')
 else has_table_privilege(r.oid,c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
 or has_any_column_privilege(r.oid,c.oid,'SELECT,INSERT,UPDATE,REFERENCES') end
 union all
 select 'unexpected_private_execute',r.rolname,p.proname||'('||oidvectortypes(p.proargtypes)||')'
 from (select oid,rolname from runtime union all select oid,rolname from browser) r
 cross join private_routines p
 where has_function_privilege(r.oid,p.oid,'EXECUTE')
 and not exists(select 1 from expected e where e.role_name=r.rolname and to_regprocedure(e.signature)=p.oid)
 union all
 select 'missing_private_execute',e.role_name,e.signature from expected e
 left join runtime r on r.rolname=e.role_name
 where r.oid is null or to_regprocedure(e.signature) is null
 or not coalesce(has_function_privilege(r.oid,to_regprocedure(e.signature),'EXECUTE'),false)
 union all
 select 'private_owner',pg_get_userbyid(c.relowner),c.relname from private_relations c
 where c.relowner<>(select oid from principals where rolname='ea_c1_owner')
 union all
 select 'routine_owner',pg_get_userbyid(p.proowner),p.proname from private_routines p
 where p.proowner<>(select oid from principals where rolname='ea_c1_owner')
)
select kind,principal,object from findings order by kind,principal,object;
