-- READ ONLY inventory, not an installation candidate. No application rows read.
-- One SELECT so clients that retain only the last result do not lose evidence.
-- Includes effective inherited/PUBLIC and column grants. A privilege is not proof
-- of successful RLS admission. Trigger functions are not ordinary callable RPCs.
-- Text/dependency discovery is conservative, not a complete SQL call graph:
-- dynamic names, external jobs, uninspected schemas and deployed clients require
-- separate reconciliation. No output from this query authorizes activation.
with recursive
targets(name) as (values ('akatsuki_state'),('akatsuki_places'),('calendar_app_sukkiri')),
relations as (
  select c.*,n.nspname from pg_catalog.pg_class c
  join pg_catalog.pg_namespace n on n.oid=c.relnamespace
  join targets t on t.name=c.relname
  where n.nspname='public' and c.relkind in ('r','p')
),
roles as (select oid,rolname,rolsuper,rolbypassrls from pg_catalog.pg_roles
  where rolname in ('anon','authenticated','service_role')),
routines as (
  select p.*,n.nspname from pg_catalog.pg_proc p
  join pg_catalog.pg_namespace n on n.oid=p.pronamespace
  where p.prokind in ('f','p') and n.nspname not in ('pg_catalog','information_schema')
),
edges as (
  -- Lexical substrings include comments, partial names and all overloads
  -- deliberately; never claim dispatch proof. No identifier becomes a regex.
  select c.oid caller,d.oid callee from routines c join routines d
    on position(lower(d.proname) in lower(c.prosrc)) > 0
  union
  select dep.objid,dep.refobjid from pg_catalog.pg_depend dep
  join routines c on c.oid=dep.objid join routines d on d.oid=dep.refobjid
  where dep.classid='pg_catalog.pg_proc'::regclass and dep.refclassid='pg_catalog.pg_proc'::regclass
),
found(oid) as (
  select p.oid from routines p where p.prosrc ~* '\m(akatsuki_state|akatsuki_places|calendar_app_sukkiri)\M'
    or p.proname in ('akatsuki_actor','akatsuki_mode','akatsuki_sukkiri_owner_of','akatsuki_state_guard')
    or exists(select 1 from pg_catalog.pg_trigger t join relations r on r.oid=t.tgrelid where t.tgfoid=p.oid and not t.tgisinternal)
    or exists(select 1 from pg_catalog.pg_depend d join relations r on r.oid=d.refobjid
      where d.classid='pg_catalog.pg_proc'::regclass and d.refclassid='pg_catalog.pg_class'::regclass and d.objid=p.oid)
  union
  select e.caller from edges e join found f on f.oid=e.callee
),
table_evidence as (
  select r.nspname||'.'||r.relname relation,pg_catalog.pg_get_userbyid(r.relowner) owner,
    r.relrowsecurity rls,r.relforcerowsecurity force_rls,
    coalesce((select jsonb_object_agg(role.rolname,jsonb_build_object(
      'schema_usage',pg_catalog.has_schema_privilege(role.oid,r.relnamespace,'USAGE'),
      'select',pg_catalog.has_table_privilege(role.oid,r.oid,'SELECT'),
      'insert',pg_catalog.has_table_privilege(role.oid,r.oid,'INSERT'),
      'update',pg_catalog.has_table_privilege(role.oid,r.oid,'UPDATE'),
      'delete',pg_catalog.has_table_privilege(role.oid,r.oid,'DELETE'),
      'truncate',pg_catalog.has_table_privilege(role.oid,r.oid,'TRUNCATE'),
      'maintain',pg_catalog.has_table_privilege(role.oid,r.oid,'MAINTAIN'),
      'trigger',pg_catalog.has_table_privilege(role.oid,r.oid,'TRIGGER'),
      'references',pg_catalog.has_table_privilege(role.oid,r.oid,'REFERENCES'),
      'column_insert',pg_catalog.has_any_column_privilege(role.oid,r.oid,'INSERT'),
      'column_update',pg_catalog.has_any_column_privilege(role.oid,r.oid,'UPDATE'),
      'bypass_rls',role.rolbypassrls,'superuser',role.rolsuper)) from roles role),'{}'::jsonb) privileges
  from relations r
),
routine_evidence as (
  select p.nspname||'.'||p.proname||'('||pg_catalog.pg_get_function_identity_arguments(p.oid)||')' identity,
    pg_catalog.pg_get_userbyid(p.proowner) owner,p.prosecdef security_definer,
    p.prorettype='pg_catalog.trigger'::regtype trigger_function,p.proconfig settings,
    md5(replace(pg_catalog.pg_get_functiondef(p.oid),E'\r\n',E'\n')) definition_md5,
    p.prosrc ~* '\m(akatsuki_state|akatsuki_places|calendar_app_sukkiri)\M' direct_reference,
    p.prosrc ~* '\mexecute\M' dynamic_sql_hint,
    coalesce((select jsonb_object_agg(role.rolname,jsonb_build_object(
      'schema_usage',pg_catalog.has_schema_privilege(role.oid,p.pronamespace,'USAGE'),
      'execute',pg_catalog.has_function_privilege(role.oid,p.oid,'EXECUTE'))) from roles role),'{}'::jsonb) privileges
  from routines p join found f using(oid)
)
select jsonb_build_object(
  'format',1,'collected_at',current_timestamp,'activation','hold','application_rows_read',false,
  'missing_relations',(select coalesce(jsonb_agg(t.name order by t.name),'[]'::jsonb) from targets t where not exists(select 1 from relations r where r.relname=t.name)),
  'missing_roles',(select coalesce(jsonb_agg(v.name order by v.name),'[]'::jsonb) from (values ('anon'),('authenticated'),('service_role')) v(name) where not exists(select 1 from roles r where r.rolname=v.name)),
  'tables',(select coalesce(jsonb_agg(to_jsonb(t) order by relation),'[]'::jsonb) from table_evidence t),
  'policies',(select coalesce(jsonb_agg(to_jsonb(p) order by p.tablename,p.policyname),'[]'::jsonb) from pg_catalog.pg_policies p join targets t on t.name=p.tablename where p.schemaname='public'),
  'routines',(select coalesce(jsonb_agg(to_jsonb(p) order by identity),'[]'::jsonb) from routine_evidence p),
  'triggers',(select coalesce(jsonb_agg(jsonb_build_object('relation',t.tgrelid::regclass::text,'name',t.tgname,'enabled',t.tgenabled,'definition',pg_catalog.pg_get_triggerdef(t.oid)) order by t.tgrelid::regclass::text,t.tgname),'[]'::jsonb) from pg_catalog.pg_trigger t where not t.tgisinternal and (t.tgrelid in (select oid from relations) or t.tgfoid in (select oid from found))),
  'views',(select coalesce(jsonb_agg(jsonb_build_object('relation',v.schemaname||'.'||v.viewname,'definition_md5',md5(replace(v.definition,E'\r\n',E'\n'))) order by v.schemaname,v.viewname),'[]'::jsonb) from pg_catalog.pg_views v where v.schemaname not in ('pg_catalog','information_schema') and v.definition ~* '\m(akatsuki_state|akatsuki_places|calendar_app_sukkiri)\M'),
  'limits',jsonb_build_array('References include readers, comments and overloads; classify before revoking.','Dynamic SQL, foreign writers, job commands and deployed clients are not exhaustively discovered.','Effective grants include PUBLIC/inheritance; row authorization needs separate real JWT tests.','Missing objects, unreviewed routines or unmatched source keep activation on hold.')
) as shared_writer_catalog;
