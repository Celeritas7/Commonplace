-- READ ONLY: shape and trigger fingerprints used by candidate 25.
begin read only;
set local search_path=pg_catalog,public;
select jsonb_build_object(
 'collected_at',current_timestamp,
 'roles',(select jsonb_agg(jsonb_build_object('name',rolname,'super',rolsuper,'bypass',rolbypassrls,'create_role',rolcreaterole,'create_db',rolcreatedb,'replication',rolreplication,'login',rolcanlogin,'inherit',rolinherit) order by rolname) from pg_roles where rolname in ('anon','authenticated','service_role')),
 'tables',(select jsonb_agg(jsonb_build_object(
  'name',c.relname,
  'columns',(select jsonb_agg(jsonb_build_object('name',a.attname,'type',format_type(a.atttypid,a.atttypmod),'not_null',a.attnotnull,'default',pg_get_expr(d.adbin,d.adrelid)) order by a.attnum) from pg_attribute a left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum where a.attrelid=c.oid and a.attnum>0 and not a.attisdropped),
  'columns_hash',(select md5(string_agg(a.attname||':'||format_type(a.atttypid,a.atttypmod)||':'||a.attnotnull::text||':'||coalesce(pg_get_expr(d.adbin,d.adrelid),''),'|' order by a.attnum)) from pg_attribute a left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum where a.attrelid=c.oid and a.attnum>0 and not a.attisdropped),
  'constraints',(select jsonb_agg(jsonb_build_object('name',conname,'definition',pg_get_constraintdef(oid),'validated',convalidated) order by conname) from pg_constraint where conrelid=c.oid),
  'constraints_hash',(select md5(string_agg(conname||':'||pg_get_constraintdef(oid)||':'||convalidated,E'\n' order by conname)) from pg_constraint where conrelid=c.oid),
  'triggers',(select jsonb_agg(jsonb_build_object('name',tgname,'definition',pg_get_triggerdef(oid),'enabled',tgenabled,'function',tgfoid::regprocedure::text) order by tgname) from pg_trigger where tgrelid=c.oid and not tgisinternal)
 ) order by c.relname) from pg_class c where c.oid in ('public.akatsuki_state'::regclass,'public.akatsuki_places'::regclass,'public.calendar_app_sukkiri'::regclass)),
 'functions',(select jsonb_agg(jsonb_build_object('signature',oid::regprocedure::text,'body_md5',md5(replace(prosrc,chr(13),''))) order by proname) from pg_proc where oid in ('public.akatsuki_state_guard()'::regprocedure,'public.akatsuki_sukkiri_shred()'::regprocedure))
) evidence;
rollback;
