-- N9 REVIEW CANDIDATE ONLY. After 25/26/27/31/32/33/34/35.
-- Exclusive administrator/role/grant/DDL window; no hosted installation.
-- One atomic, intentionally one-shot closure. Do not re-grant blind writers
-- as rollback. Retain all old data, scopes, clocks, receipts and reads.
begin;
set local search_path=pg_catalog,public;
set local lock_timeout='5s';
set local statement_timeout='60s';
lock table public.akatsuki_places,public.akatsuki_state,public.calendar_app_sukkiri,public.akatsuki_visits in access exclusive mode;
lock table ga_private.roadmap_control in share mode;

-- Reuse the exact candidate-25 contained table/role/catalog guard, with
-- the candidate-23 qualified trigger required. No baseline grants restored.
do $$
declare
 expected record; relation regclass; pass integer; contained boolean;
 all_privileges constant text[]:=array['DELETE','INSERT','MAINTAIN','REFERENCES','SELECT','TRIGGER','TRUNCATE','UPDATE'];
 dml constant text[]:=array['DELETE','INSERT','SELECT','UPDATE'];
 actual_acl text[]; expected_acl text[]; role_name text; privilege_name text;
 defaults_before jsonb; memberships_before jsonb;
begin
 if current_setting('server_version_num')::integer/10000<>17 or current_user<>'postgres' then
  raise exception 'review shared table privileges: PostgreSQL 17 and postgres required';
 end if;
 select coalesce(jsonb_agg(to_jsonb(d) order by d.oid),'[]') into defaults_before from pg_default_acl d;
 select coalesce(jsonb_agg(to_jsonb(m) order by m.oid),'[]') into memberships_before from pg_auth_members m;
 -- Accept only the complete reviewed baseline or the complete final ACL state.
 -- A partially applied or otherwise changed grant set requires fresh review.
 contained:=not has_table_privilege('authenticated','public.akatsuki_places','TRUNCATE');
 if not contained then raise exception 'N9 requires candidate 25 contained ACL';end if;
 for pass in 1..1 loop
  if not exists(select from pg_roles where rolname='service_role' and rolbypassrls
    and not rolsuper and not rolcreaterole and not rolcreatedb and not rolreplication and not rolcanlogin) then
   raise exception 'review shared table privileges: privileged role authority changed';
  end if;
  if (select count(*) from pg_roles where rolname in ('anon','authenticated') and not rolsuper
    and not rolbypassrls and not rolcreaterole and not rolcreatedb and not rolreplication and not rolcanlogin)<>2
   or exists(select from pg_auth_members m join pg_roles r on r.oid=m.member where r.rolname in ('anon','authenticated')) then
   -- Reject even NOINHERIT / SET-only membership. Never revoke a shared parent role.
   raise exception 'review shared table privileges: browser role authority changed';
  end if;
  for expected in select * from (values
   ('akatsuki_places','69fd33ce01167246d1adea1cbd163f16','fedf5fb730f278376b9abaffd0ee888f','akatsuki_places_read','SELECT','(user_id = auth.uid())',null::text),
   ('akatsuki_state','5c2c406a954ce832af041de9b3b341c1','43b8d1d987d9604deb8208c9d3a2857b','akatsuki_state_owner','ALL','(user_id = auth.uid())','(user_id = auth.uid())'),
   ('calendar_app_sukkiri','089c0db5a37bd7becbc02c9a027abcd8','96d6ec9c82236852fc46112d073f25d8','own_rows','ALL','((auth.uid())::text = (user_id)::text)','((auth.uid())::text = (user_id)::text)')
  ) t(tbl,columns_hash,constraints_hash,policy,command,qual,check_expr) loop
   relation:=format('public.%I',expected.tbl)::regclass;
   if not exists(select from pg_class where oid=relation and relkind='r' and not relispartition
      and relrowsecurity and not relforcerowsecurity and pg_get_userbyid(relowner)='postgres')
    or exists(select from pg_inherits where inhrelid=relation or inhparent=relation)
    or (select md5(string_agg(a.attname||':'||format_type(a.atttypid,a.atttypmod)||':'||a.attnotnull::text||':'||coalesce(pg_get_expr(d.adbin,d.adrelid),''),'|' order by a.attnum))
     from pg_attribute a left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum where a.attrelid=relation and a.attnum>0 and not a.attisdropped) is distinct from expected.columns_hash
    or (select md5(string_agg(conname||':'||pg_get_constraintdef(oid)||':'||convalidated,E'\n' order by conname)) from pg_constraint where conrelid=relation) is distinct from expected.constraints_hash
    or (select count(*) from pg_policies where schemaname='public' and tablename=expected.tbl)<>1
    or not exists(select from pg_policies where schemaname='public' and tablename=expected.tbl and policyname=expected.policy
      and cmd=expected.command and roles='{authenticated}' and permissive='PERMISSIVE' and qual=expected.qual and with_check is not distinct from expected.check_expr)
    or exists(select from pg_attribute where attrelid=relation and attacl is not null and cardinality(attacl)>0) then
    raise exception 'review shared table privileges: catalog or column ACL changed on %',expected.tbl;
   end if;
   select array_agg(pg_get_userbyid(x.grantee)||':'||x.privilege_type||':'||pg_get_userbyid(x.grantor)||':'||x.is_grantable order by x.grantee,x.privilege_type)
    into actual_acl from pg_class c cross join lateral aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) x where c.oid=relation;
   select array_agg(r.rolname||':'||p||':postgres:false' order by r.oid,p) into expected_acl
    from pg_roles r cross join lateral unnest(case when r.rolname in ('postgres','service_role') or not contained then all_privileges else dml end) p
    where r.rolname in ('postgres','service_role','authenticated') or expected.tbl='calendar_app_sukkiri' and r.rolname='anon';
   if actual_acl is distinct from expected_acl then
    raise exception 'review shared table privileges: unexpected table ACL on %',expected.tbl;
   end if;
   foreach role_name in array array['anon','authenticated'] loop
    foreach privilege_name in array all_privileges loop
     if has_table_privilege(role_name,relation,privilege_name) is distinct from
       ((role_name='authenticated' or expected.tbl='calendar_app_sukkiri') and (not contained or privilege_name=any(dml))) then
      raise exception 'review shared table privileges: effective privilege changed on %',expected.tbl;
     end if;
    end loop;
   end loop;
  end loop;
  if (select count(*) from pg_trigger where tgrelid in ('public.akatsuki_state'::regclass,'public.akatsuki_places'::regclass,'public.calendar_app_sukkiri'::regclass) and not tgisinternal)<>2
   or not exists(select from pg_trigger where tgrelid='public.akatsuki_state'::regclass and tgname='akatsuki_state_guard' and tgenabled='O'
     and pg_get_triggerdef(oid)='CREATE TRIGGER akatsuki_state_guard BEFORE INSERT OR UPDATE ON public.akatsuki_state FOR EACH ROW EXECUTE FUNCTION akatsuki_state_guard()')
   or not exists(select from pg_trigger where tgrelid='public.calendar_app_sukkiri'::regclass and tgname='akatsuki_sukkiri_shred' and tgenabled='O'
     and pg_get_triggerdef(oid)='CREATE TRIGGER akatsuki_sukkiri_shred BEFORE INSERT OR UPDATE ON public.calendar_app_sukkiri FOR EACH ROW EXECUTE FUNCTION akatsuki_sukkiri_shred()')
   or not exists(select from pg_proc where oid='public.akatsuki_sukkiri_shred()'::regprocedure and not prosecdef and proconfig is null and pg_get_userbyid(proowner)='postgres'
     and md5(replace(prosrc,chr(13),''))='63cfd74d5c59036cb55038f6b2e17a7c')
   or not exists(select from pg_proc where oid='public.akatsuki_state_guard()'::regprocedure and not prosecdef and pg_get_userbyid(proowner)='postgres'
     and proconfig=array['search_path=""'] and md5(replace(prosrc,chr(13),''))='8e83354731a30a550f8e58eb7de6d861') then
   raise exception 'review shared table privileges: trigger changed';
  end if;
 end loop;
 if defaults_before is distinct from (select coalesce(jsonb_agg(to_jsonb(d) order by d.oid),'[]') from pg_default_acl d)
  or memberships_before is distinct from (select coalesce(jsonb_agg(to_jsonb(m) order by m.oid),'[]') from pg_auth_members m) then
  raise exception 'review shared table privileges: global authority changed during installation';
 end if;
end $$;

-- Pin the reviewed successors and original legacy definitions before
-- touching any authority. The legacy functions keep identity and defaults.
do $$ declare p record; f regprocedure; role_name text; rel regclass:='public.akatsuki_visits'::regclass;begin
 if not exists(select from ga_private.roadmap_control where id and not paused) then raise exception 'review N9 shared pause';end if;
 for p in select * from (values
  ('ga_private.ga_roadmap_shared_write(jsonb,text,jsonb,uuid)','dee632c3cbe6d6d500148a07d91ebaac',true,false),
  ('public.ga_roadmap_shared_read(jsonb)','85d7822721ddeb9653239e0b69fd41ce',true,true),
  ('public.ga_roadmap_shared_write(jsonb,text,jsonb,uuid)','6f8bececb8122c38df79950577b543e8',true,true),
  ('public.ga_roadmap_publication_read()','143a969da4018d021de09d7ed3b540db',true,true),
  ('public.ga_roadmap_publication_write(text,jsonb,uuid)','0d79ddaf590ca9d8a9387bb9f800ab22',true,true),
  ('public.ga_calendar_shared_read(jsonb)','ce96de8b566b9f8d9395ee01274cf808',true,true),
  ('public.ga_calendar_shared_list(text,text)','e4f84bd639ac71be6e9a20ef67a86cab',true,true),
  ('public.ga_calendar_shared_write(jsonb,text,jsonb,uuid)','552f11c86cf4712c3b5015ffa24ac29a',true,true),
  ('public.ga_calendar_collection_read(text,text)','85b4ca4584d15a614e948d95c9519468',true,true),
  ('public.ga_wf_purchase_plan_read(jsonb)','18251c9cd863bae1c8703f8103196ebe',true,true),
  ('public.ga_wf_purchase_plan_write(jsonb,text,jsonb,uuid)','679cefbecffa505551e5081c10ce1601',true,true),
  ('public.ga_place_visit_read(jsonb)','24e2c7b2ce9f336ba11904be91e78bd2',true,true),
  ('public.ga_place_visit_write(jsonb,text,jsonb,uuid)','e8c98b16505d77e20c18845ca4d05fc0',true,true),
  ('ga_private.state_recovery_apply(uuid,date,text,text,text,uuid)','3c4c4fec2b3415f3f798a37b5c7ae3cd',false,false),
  ('ga_private.state_recovery_preview(uuid,date,text,text)','af50396e02a6ba2d7c590912fa98e355',false,false)
 ) t(signature,body_hash,definer,api) loop
  f:=to_regprocedure(p.signature);
  if f is null or not exists(select from pg_proc q where q.oid=f and pg_get_userbyid(q.proowner)='postgres'
   and q.prosecdef=p.definer and q.prorettype='jsonb'::regtype and q.provolatile='v'
   and 'search_path=""'=any(q.proconfig) and md5(replace(q.prosrc,chr(13),''))=p.body_hash)
   or exists(select from pg_proc q cross join lateral aclexplode(coalesce(q.proacl,acldefault('f',q.proowner))) x where q.oid=f
    and (x.grantor<>q.proowner or (x.grantee<>q.proowner and not(p.api and x.grantee='authenticated'::regrole and not x.is_grantable))))
  then raise exception 'review N9 exact successor %',p.signature;end if;
  foreach role_name in array array['anon','authenticated','service_role'] loop
   if has_function_privilege(role_name,f,'execute') is distinct from (p.api and role_name='authenticated')
   then raise exception 'review N9 successor grants %',p.signature;end if;
  end loop;
 end loop;
 f:=to_regprocedure('public.akatsuki_restore_state(uuid,date,text,text)');
 if f is null or not exists(select from pg_proc q where q.oid=f and pg_get_userbyid(q.proowner)='postgres'
  and not q.prosecdef and q.proconfig=array['search_path=""'] and md5(replace(q.prosrc,chr(13),''))='5d0d4d78fb5f2e3db762633d53670873')
  or has_function_privilege('anon',f,'execute') or has_function_privilege('authenticated',f,'execute')
 then raise exception 'review N9 candidate 34 restore closure';end if;
 if (select count(*) from pg_proc q join pg_namespace n on n.oid=q.pronamespace where n.nspname='public'
  and q.proname in ('akatsuki_place_add','akatsuki_place_edit','akatsuki_place_retire','akatsuki_place_here','akatsuki_place_restore'))<>5
 then raise exception 'review N9 unexpected legacy place overload';end if;
 for p in select * from (values
  ('public.akatsuki_place_add(text,text,text)','68066c939ff3a376e4f0ab5a8c8ed662',true),
  ('public.akatsuki_place_edit(text,jsonb,text)','93990f56ebd2a15c9f36b88c8f7de3b7',true),
  ('public.akatsuki_place_retire(text,text)','976002d63bfc7407c6d79d2924def583',true),
  ('public.akatsuki_place_here(text,timestamptz,text,text,text,boolean,text)','dedb16d37a39fe5877e8148e6ddad1b8',false),
  ('public.akatsuki_place_restore(text,text)','7feaf6ff2293286f94d358e84ee6d0f0',false)
 ) t(signature,body_hash,public_execute) loop
  f:=to_regprocedure(p.signature);
  if f is null or not exists(select from pg_proc q where q.oid=f and pg_get_userbyid(q.proowner)='postgres'
   and q.prosecdef and q.provolatile='v' and q.proconfig=array['search_path=public']
   and md5(replace(q.prosrc,chr(13),''))=p.body_hash)
   or not has_function_privilege('authenticated',f,'execute') or not has_function_privilege('service_role',f,'execute')
   or has_function_privilege('anon',f,'execute') is distinct from p.public_execute
   or exists(select from pg_proc q cross join lateral aclexplode(coalesce(q.proacl,acldefault('f',q.proowner))) x where q.oid=f
    and (x.grantor<>q.proowner or x.is_grantable or x.grantee not in (q.proowner,'authenticated'::regrole,'service_role'::regrole,0::oid)))
  then raise exception 'review N9 exact legacy place routine or ACL %',p.signature;end if;
 end loop;
 -- N7's visit table is a second direct bypass of exact place assignment.
 -- The source-derived shape is reviewed separately from candidate 25.
 if not exists(select from pg_class where oid=rel and relkind='r' and not relispartition and relrowsecurity and not relforcerowsecurity and pg_get_userbyid(relowner)='postgres')
  or exists(select from pg_inherits where inhrelid=rel or inhparent=rel)
  or (select string_agg(attname||':'||format_type(atttypid,atttypmod)||':'||attnotnull::text,'|' order by attnum) from pg_attribute where attrelid=rel and attnum>0 and not attisdropped) is distinct from
 'user_id:uuid:true|device:text:true|since:timestamp with time zone:true|until:timestamp with time zone:false|last_seen_at:timestamp with time zone:true|lat:double precision:true|lng:double precision:true|radius_m:integer:true|acc_m:integer:false|anchor_id:text:false|place_id:text:false|end_reason:text:false|merged_into:bigint:false|source_app:text:true|seq:bigint:true|updated_seq:bigint:true'
  or not exists(select from pg_constraint where conrelid=rel and contype='p' and convalidated and not condeferrable and pg_get_constraintdef(oid)='PRIMARY KEY (user_id, device, since)')
  or exists(select from pg_constraint where conrelid=rel and (not convalidated or condeferrable))
  or (select count(*) from pg_policy where polrelid=rel)<>1
  or not exists(select from pg_policies where schemaname='public' and tablename='akatsuki_visits' and cmd='ALL' and roles='{authenticated}' and permissive='PERMISSIVE' and qual='(user_id = auth.uid())' and with_check=qual)
  or exists(select from pg_trigger where tgrelid=rel and not tgisinternal)
  or exists(select from pg_attribute where attrelid=rel and attacl is not null and cardinality(attacl)>0)
  or exists(select from pg_class c cross join lateral aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) x where c.oid=rel
   and (x.grantor<>c.relowner or x.is_grantable or x.grantee not in (c.relowner,'anon'::regrole,'authenticated'::regrole,'service_role'::regrole)))
  or not has_table_privilege('authenticated',rel,'SELECT')
 then raise exception 'review N9 visit catalog or ACL';end if;
 -- Detector signatures are distinct from the retired place assignment.
 -- If present they must be exact reviewed source bodies; a heartbeat is
 -- mandatory for the source-derived positive control.
 for p in select * from (values
  ('public.akatsuki_visit_resume(text,double precision,double precision,integer)','ddfb22f5fce3c9d6cd8f73e39b733fa0'),
  ('public.akatsuki_visit_open(text,timestamptz,timestamptz,double precision,double precision,integer,integer,text)','56b2ff10182d8f7f6a4e83532f7bc7f7'),
  ('public.akatsuki_visit_seen(text,timestamptz,timestamptz,integer)','bf3257472fdf0c86e2fd08e0833db005'),
  ('public.akatsuki_visit_close(text,timestamptz,timestamptz,text)','96a8bd3ea666288d48f57bf6387a87aa'),
  ('public.akatsuki_ping(text,double precision,double precision,integer,timestamptz)','0f77b6df37337298fc0435cec705e09b')
 ) t(signature,body_hash) loop
  f:=to_regprocedure(p.signature);
  if f is null and p.signature<>'public.akatsuki_visit_seen(text,timestamptz,timestamptz,integer)' then continue;end if;
  if f is null or not exists(select from pg_proc q where q.oid=f and pg_get_userbyid(q.proowner)='postgres'
   and q.prosecdef and md5(replace(q.prosrc,chr(13),''))=p.body_hash)
  then raise exception 'review N9 detector definition %',p.signature;end if;
 end loop;

 -- Review 3: optional source-derived R018 B2 scheduled visit sweep.
 -- It is a privileged global job, not a browser mutation contract.
 f:=to_regprocedure('public.akatsuki_visit_sweep()');
 if exists(select from pg_proc q join pg_namespace n on n.oid=q.pronamespace
  where n.nspname='public' and q.proname='akatsuki_visit_sweep' and q.oid is distinct from f)
 then raise exception 'review N9 visit sweep overload';end if;
 if f is not null then
  if not exists(select from pg_proc q where q.oid=f and pg_get_userbyid(q.proowner)='postgres'
   and q.prokind='f' and q.prolang=(select oid from pg_language where lanname='plpgsql')
   and q.prosecdef and q.provolatile='v' and not q.proretset and q.prorettype='integer'::regtype
   and q.proconfig=array['search_path=public'] and md5(replace(q.prosrc,chr(13),''))='ca334f56018e231ca297314d668796df')
   or has_function_privilege('anon',f,'execute') or has_function_privilege('authenticated',f,'execute')
   or exists(select from pg_proc q cross join lateral aclexplode(coalesce(q.proacl,acldefault('f',q.proowner))) x
    where q.oid=f and (x.grantor<>q.proowner or (x.grantee<>q.proowner and (x.grantee<>'service_role'::regrole or x.is_grantable))))
   or has_function_privilege('service_role',f,'execute') is distinct from exists(
    select from pg_proc q cross join lateral aclexplode(coalesce(q.proacl,acldefault('f',q.proowner))) x
     where q.oid=f and x.grantee='service_role'::regrole and x.privilege_type='EXECUTE')
  then raise exception 'review N9 exact visit sweep definition or ACL';end if;
  lock table public.akatsuki_stop_settings in share mode;
  if not exists(select from pg_class where oid='public.akatsuki_stop_settings'::regclass and relkind='r' and not relispartition
   and relrowsecurity and not relforcerowsecurity and pg_get_userbyid(relowner)='postgres')
   or exists(select from pg_inherits where inhrelid='public.akatsuki_stop_settings'::regclass or inhparent='public.akatsuki_stop_settings'::regclass)
   or (select string_agg(attname||':'||format_type(atttypid,atttypmod)||':'||attnotnull::text,'|' order by attnum)
    from pg_attribute where attrelid='public.akatsuki_stop_settings'::regclass and attnum>0 and not attisdropped) is distinct from
    'user_id:uuid:true|enabled:boolean:true|radius_m:integer:true|dwell_s:integer:true|accuracy_max_m:integer:true|stale_s:integer:true|heartbeat_s:integer:true|readopt_s:integer:true|tick_s:integer:true|updated_at:timestamp with time zone:true'
   or not exists(select from pg_constraint where conrelid='public.akatsuki_stop_settings'::regclass and contype='p'
    and convalidated and not condeferrable and pg_get_constraintdef(oid)='PRIMARY KEY (user_id)')
   or (select count(*) from pg_policy where polrelid='public.akatsuki_stop_settings'::regclass)<>1
   or not exists(select from pg_policies where schemaname='public' and tablename='akatsuki_stop_settings'
    and cmd='ALL' and roles='{authenticated}' and permissive='PERMISSIVE' and qual='(user_id = auth.uid())' and with_check=qual)
  then raise exception 'review N9 visit sweep settings catalog';end if;
  if not exists(select from pg_proc q where q.oid=to_regprocedure('public.akatsuki_distance_m(double precision,double precision,double precision,double precision)')
   and pg_get_userbyid(q.proowner)='postgres' and not q.prosecdef and q.provolatile='i' and not q.proretset
   and q.prolang=(select oid from pg_language where lanname='sql') and q.prorettype='double precision'::regtype
   and q.proconfig is null and md5(replace(q.prosrc,chr(13),''))='bbf492279ddad1bf230ba498efa020ba')
  then raise exception 'review N9 visit sweep distance dependency';end if;
 end if;
 -- Reject unclassified direct writer bodies (including private wrappers).
 -- This lexical/catalog guard is not proof against dynamic SQL or external jobs.
 for p in select q.oid::regprocedure as routine from pg_proc q join pg_namespace n on n.oid=q.pronamespace
  where n.nspname not in ('pg_catalog','information_schema') and q.prokind in ('f','p')
   and q.prosrc ~* '\m(insert[[:space:]]+into|update|delete[[:space:]]+from|truncate([[:space:]]+table)?|merge[[:space:]]+into)[[:space:]]+(only[[:space:]]+)?(public\.)?(akatsuki_state|akatsuki_places|calendar_app_sukkiri|akatsuki_visits)\M'
 loop
  if (p.routine=any(array[to_regprocedure('ga_private.ga_roadmap_shared_write(jsonb,text,jsonb,uuid)'),
   to_regprocedure('public.ga_roadmap_shared_read(jsonb)'),
   to_regprocedure('public.ga_roadmap_shared_write(jsonb,text,jsonb,uuid)'),
   to_regprocedure('public.ga_roadmap_publication_read()'),
   to_regprocedure('public.ga_roadmap_publication_write(text,jsonb,uuid)'),
   to_regprocedure('public.ga_calendar_shared_read(jsonb)'),
   to_regprocedure('public.ga_calendar_shared_list(text,text)'),
   to_regprocedure('public.ga_calendar_shared_write(jsonb,text,jsonb,uuid)'),
   to_regprocedure('public.ga_calendar_collection_read(text,text)'),
   to_regprocedure('public.ga_wf_purchase_plan_read(jsonb)'),
   to_regprocedure('public.ga_wf_purchase_plan_write(jsonb,text,jsonb,uuid)'),
   to_regprocedure('public.ga_place_visit_read(jsonb)'),
   to_regprocedure('public.ga_place_visit_write(jsonb,text,jsonb,uuid)'),
   to_regprocedure('ga_private.state_recovery_apply(uuid,date,text,text,text,uuid)'),
   to_regprocedure('ga_private.state_recovery_preview(uuid,date,text,text)'),
   to_regprocedure('public.akatsuki_place_add(text,text,text)'),
   to_regprocedure('public.akatsuki_place_edit(text,jsonb,text)'),
   to_regprocedure('public.akatsuki_place_retire(text,text)'),
   to_regprocedure('public.akatsuki_place_here(text,timestamptz,text,text,text,boolean,text)'),
   to_regprocedure('public.akatsuki_place_restore(text,text)'),
   to_regprocedure('public.akatsuki_visit_resume(text,double precision,double precision,integer)'),
   to_regprocedure('public.akatsuki_visit_open(text,timestamptz,timestamptz,double precision,double precision,integer,integer,text)'),
   to_regprocedure('public.akatsuki_visit_seen(text,timestamptz,timestamptz,integer)'),
   to_regprocedure('public.akatsuki_visit_close(text,timestamptz,timestamptz,text)'),
   to_regprocedure('public.akatsuki_ping(text,double precision,double precision,integer,timestamptz)'),
   to_regprocedure('public.akatsuki_visit_sweep()'),
   to_regprocedure('public.akatsuki_sukkiri_shred()')])) is not true
  then raise exception 'review N9 unclassified writer %',p.routine;end if;
 end loop;
 -- A definer view or an INSTEAD OF trigger/rule must not retain a direct
 -- write route. Recursively find dependent views, not just their names.
 if exists(with recursive deps(oid) as (
  select unnest(array['public.akatsuki_state'::regclass,'public.akatsuki_places'::regclass,'public.calendar_app_sukkiri'::regclass,'public.akatsuki_visits'::regclass])::oid
  union select rw.ev_class from deps d join pg_depend x on x.refclassid='pg_class'::regclass and x.refobjid=d.oid and x.classid='pg_rewrite'::regclass
   join pg_rewrite rw on rw.oid=x.objid join pg_class v on v.oid=rw.ev_class where v.relkind='v'
 ) select from deps d join pg_class v on v.oid=d.oid where v.relkind='v' and pg_relation_is_updatable(v.oid,true)<>0
  and exists(select from unnest(array['anon','authenticated']) r(role_name) where
   has_table_privilege(r.role_name,v.oid,'INSERT,UPDATE,DELETE') or has_any_column_privilege(r.role_name,v.oid,'INSERT,UPDATE')))
 then raise exception 'review N9 writable dependent view';end if;
end $$;


-- Correct only the exact optional job qualified above. CREATE OR REPLACE
-- preserves the function identity and ACL. No cron job is created or run.
do $$ declare f regprocedure:=to_regprocedure('public.akatsuki_visit_sweep()'); prior_acl aclitem[]; begin
 if f is null then return;end if;
 select proacl into prior_acl from pg_proc where oid=f;
 execute $sweep$
 create or replace function public.akatsuki_visit_sweep() returns int
 language plpgsql security definer set search_path='' set lock_timeout='5s' as $body$
declare r record; v_other bigint; n int := 0;
begin
  -- A browser-role definer wrapper must not acquire the global job's authority.
  -- Keep the direct postgres scheduler and any already granted service role.
  if ((session_user='postgres' and current_setting('role',true) in ('none','postgres'))
    or (current_setting('role',true)='service_role'
      and has_function_privilege('service_role','public.akatsuki_visit_sweep()','execute'))) is not true then
    raise exception 'Privileged visit sweep required' using errcode='42501';
  end if;
  -- Re-read after any preceding heartbeat/place assignment commits. A bounded
  -- lock failure is an explicit job failure, never permission to close stale rows.
  lock table public.akatsuki_visits in share row exclusive mode;
  lock table public.akatsuki_stop_settings in share mode;
  for r in
    update public.akatsuki_visits v
       set until=greatest(v.since,v.last_seen_at),end_reason='gap',updated_seq=nextval('public.akatsuki_seq')
     where v.until is null
       and v.last_seen_at < now()-make_interval(secs=>coalesce((select s.readopt_s from public.akatsuki_stop_settings s where s.user_id=v.user_id),600))
    returning v.user_id,v.device,v.since,v.until,v.lat,v.lng
  loop
    n:=n+1;
    select o.seq into v_other from public.akatsuki_visits o
     where o.user_id=r.user_id and o.device<>r.device and o.merged_into is null
       and o.since<=r.since and coalesce(o.until,o.last_seen_at)>=r.since
       and public.akatsuki_distance_m(o.lat,o.lng,r.lat,r.lng)<=100
     order by o.since limit 1;
    if v_other is not null then
      update public.akatsuki_visits set merged_into=v_other
       where user_id=r.user_id and device=r.device and since=r.since;
    end if;
  end loop;
  return n;
end
$body$;
 $sweep$;
 if not exists(select from pg_proc q where q.oid=f and q.proacl is not distinct from prior_acl
  and pg_get_userbyid(q.proowner)='postgres' and q.prosecdef and q.proconfig=array['search_path=""','lock_timeout=5s']
  and md5(replace(q.prosrc,chr(13),''))='6076c90b669188310837bfb9b668df37')
  or has_function_privilege('anon',f,'execute') or has_function_privilege('authenticated',f,'execute')
 then raise exception 'review N9 resulting visit sweep definition or authority';end if;
end $$;

-- Remove only browser mutation authority; preserve existing SELECT,
-- privileged custody, policies, triggers, sequences, default privileges.
-- The broad service-role credential remains a separate operator boundary.
do $$ declare t regclass; r text; prior jsonb; retained jsonb; defaults jsonb; memberships jsonb;
 targets regclass[]:=array['public.akatsuki_places'::regclass,'public.akatsuki_state'::regclass,'public.calendar_app_sukkiri'::regclass,'public.akatsuki_visits'::regclass];begin
 select coalesce(jsonb_agg(to_jsonb(d) order by d.oid),'[]') into defaults from pg_default_acl d;
 select coalesce(jsonb_agg(to_jsonb(m) order by m.oid),'[]') into memberships from pg_auth_members m;
 select jsonb_agg(jsonb_build_array(c.oid,x.grantee,x.grantor,x.privilege_type,x.is_grantable) order by c.oid,x.grantee,x.privilege_type) into prior
 from pg_class c cross join lateral aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) x where c.oid=any(targets)
 and (x.grantee not in (0::oid,'anon'::regrole,'authenticated'::regrole) or x.privilege_type='SELECT');
 revoke insert,update,delete,truncate,trigger,references,maintain on public.akatsuki_places,public.akatsuki_state,public.calendar_app_sukkiri,public.akatsuki_visits from public,anon,authenticated restrict;
 foreach t in array targets loop
  foreach r in array array['anon','authenticated'] loop
   if has_table_privilege(r,t,'INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES,MAINTAIN')
    or has_any_column_privilege(r,t,'INSERT,UPDATE,REFERENCES') then raise exception 'N9 effective legacy mutation remains: %, %',r,t;end if;
  end loop;
 end loop;
 select jsonb_agg(jsonb_build_array(c.oid,x.grantee,x.grantor,x.privilege_type,x.is_grantable) order by c.oid,x.grantee,x.privilege_type) into retained
 from pg_class c cross join lateral aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) x where c.oid=any(targets);
 if retained is distinct from prior or defaults is distinct from (select coalesce(jsonb_agg(to_jsonb(d) order by d.oid),'[]') from pg_default_acl d)
  or memberships is distinct from (select coalesce(jsonb_agg(to_jsonb(m) order by m.oid),'[]') from pg_auth_members m)
 then raise exception 'N9 unexpected authority change';end if;
end $$;

-- Keep exact old signatures, but deny even calls through owner-powered
-- wrappers; removing PUBLIC/inherited execution alone would not do this.
create or replace function public.akatsuki_place_add(p_label text,p_class text,p_app text) returns table(id text,label text,class text,status text)
language plpgsql security invoker set search_path='' as $$
begin
 raise exception 'Legacy place writer retired; use the exact reviewed G0 request' using errcode='42501';
end $$;
create or replace function public.akatsuki_place_edit(p_id text,p jsonb,p_app text) returns void
language plpgsql security invoker set search_path='' as $$
begin
 raise exception 'Legacy place writer retired; use the exact reviewed G0 request' using errcode='42501';
end $$;
create or replace function public.akatsuki_place_retire(p_id text,p_app text) returns void
language plpgsql security invoker set search_path='' as $$
begin
 raise exception 'Legacy place writer retired; use the exact reviewed G0 request' using errcode='42501';
end $$;
create or replace function public.akatsuki_place_here(p_device text,p_since timestamptz,p_place_id text default null,p_label text default null,p_class text default null,p_move boolean default false,p_app text default 'akatsuki') returns table(id text,label text,class text,status text,renamed integer)
language plpgsql security invoker set search_path='' as $$
begin
 raise exception 'Legacy place writer retired; use the exact reviewed G0 request' using errcode='42501';
end $$;
create or replace function public.akatsuki_place_restore(p_id text,p_app text) returns table(id text,label text,class text,status text)
language plpgsql security invoker set search_path='' as $$
begin
 raise exception 'Legacy place writer retired; use the exact reviewed G0 request' using errcode='42501';
end $$;
revoke all on function public.akatsuki_place_add(text,text,text),
 public.akatsuki_place_edit(text,jsonb,text),
 public.akatsuki_place_retire(text,text),
 public.akatsuki_place_here(text,timestamptz,text,text,text,boolean,text),
 public.akatsuki_place_restore(text,text) from public,anon,authenticated,service_role restrict;
do $$ declare f regprocedure;r text;begin
 foreach f in array array['public.akatsuki_place_add(text,text,text)'::regprocedure,
 'public.akatsuki_place_edit(text,jsonb,text)'::regprocedure,
 'public.akatsuki_place_retire(text,text)'::regprocedure,
 'public.akatsuki_place_here(text,timestamptz,text,text,text,boolean,text)'::regprocedure,
 'public.akatsuki_place_restore(text,text)'::regprocedure] loop
  if not exists(select from pg_proc q where q.oid=f and pg_get_userbyid(q.proowner)='postgres' and not q.prosecdef
   and q.proconfig=array['search_path=""'] and md5(replace(q.prosrc,chr(13),''))='f0b3fb49b5aeba183f1d9c227c8a7b09')
   or exists(select from pg_proc q cross join lateral aclexplode(coalesce(q.proacl,acldefault('f',q.proowner))) x where q.oid=f and (x.grantee<>q.proowner or x.grantor<>q.proowner))
  then raise exception 'review N9 retirement failed %',f;end if;
  foreach r in array array['anon','authenticated','service_role'] loop
   if has_function_privilege(r,f,'execute') then raise exception 'N9 legacy execution remains %',f;end if;
  end loop;
 end loop;
end $$;
notify pgrst,'reload schema';
commit;
