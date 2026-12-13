-- REVIEW CANDIDATE ONLY: after candidate 39. No hosted job or SQL execution.
-- Exact original R025 bodies and request/violation catalog. Preserve prior
-- grants and rows; no new schedule, receipt conversion or backup/recovery work.
begin;
set local search_path=pg_catalog,public;
set local lock_timeout='5s';
set local statement_timeout='30s';
lock table public.akatsuki_health_targets,public.akatsuki_health_counts,public.akatsuki_requests,public.akatsuki_violations in access exclusive mode;
do $guard$
declare
 e record;r regclass;role_name text;routine regprocedure;
 tables regclass[]:=array['public.akatsuki_health_targets'::regclass,'public.akatsuki_health_counts'::regclass];
 prior jsonb;after_acl jsonb;
begin
 if current_user<>'postgres' or current_setting('server_version_num')::integer/10000<>17 then
  raise exception 'review health job: PostgreSQL 17 and postgres required';
 end if;
 if (select count(*) from pg_roles where rolname in ('anon','authenticated')
   and not rolsuper and not rolbypassrls and not rolcreaterole and not rolcreatedb
   and not rolreplication and not rolcanlogin)<>2
  or exists(select from pg_auth_members m join pg_roles p on p.oid=m.member where p.rolname in ('anon','authenticated'))
  or not exists(select from pg_roles where rolname='service_role' and rolbypassrls
   and not rolsuper and not rolcreaterole and not rolcreatedb and not rolreplication and not rolcanlogin)
 then raise exception 'review health job: role authority changed';end if;
 for e in select * from (values
  ('akatsuki_health_targets','user_id:uuid:true:auth.uid()|id:text:true:|app:text:true:|relation:text:true:|group_cols:text[]:true:''{}''::text[]|backup:boolean:true:false','PRIMARY KEY (user_id, id)',2),
  ('akatsuki_health_counts','user_id:uuid:true:|target:text:true:|grp:text:true:|app:text:true:|n:integer:true:|at:timestamp with time zone:true:now()','PRIMARY KEY (user_id, target, grp)',1)
 ) t(name,cols,pk,nconstraints) loop
  r:=format('public.%I',e.name)::regclass;
  if not exists(select from pg_class where oid=r and relkind='r' and not relispartition
   and relrowsecurity and not relforcerowsecurity and pg_get_userbyid(relowner)='postgres')
   or exists(select from pg_inherits where inhrelid=r or inhparent=r)
   or (select string_agg(a.attname||':'||format_type(a.atttypid,a.atttypmod)||':'||a.attnotnull::text||':'||coalesce(pg_get_expr(d.adbin,d.adrelid),'') ,'|' order by a.attnum)
    from pg_attribute a left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum
    where a.attrelid=r and a.attnum>0 and not a.attisdropped) is distinct from e.cols
   or (select count(*) from pg_constraint where conrelid=r)<>e.nconstraints
   or not exists(select from pg_constraint where conrelid=r and contype='p' and pg_get_constraintdef(oid)=e.pk)
   or exists(select from pg_constraint where conrelid=r and (not convalidated or condeferrable))
   or (e.name='akatsuki_health_targets' and not exists(select from pg_constraint where conrelid=r and contype='c'
    and pg_get_expr(conbin,conrelid) in (
     '(relation ~~ ''akatsuki'||chr(92)||'_%''::text)',
     '(relation ~~ E''akatsuki'||chr(92)||chr(92)||'_%''::text)')))
   or (select count(*) from pg_policy where polrelid=r)<>1
   or not exists(select from pg_policies where schemaname='public' and tablename=e.name
    and policyname='own_rows_read' and roles='{authenticated}' and permissive='PERMISSIVE'
    and cmd='SELECT' and qual='(user_id = auth.uid())' and with_check is null)
   or exists(select from pg_trigger where tgrelid=r and not tgisinternal)
   or exists(select from pg_attribute where attrelid=r and attacl is not null and cardinality(attacl)>0)
  then raise exception 'review health job: catalog or column ACL changed on %',e.name;end if;
  if not has_table_privilege('authenticated',r,'SELECT')
   or exists(select from pg_class c cross join lateral aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) x
    where c.oid=r and (x.grantor<>c.relowner or x.grantee not in (c.relowner,'service_role'::regrole,'anon'::regrole,'authenticated'::regrole)
     or (x.grantee<>c.relowner and x.is_grantable)))
  then raise exception 'review health job: unexpected table ACL on %',e.name;end if;
 end loop;
 -- Pin the legitimate source job and helper without changing their bodies.
 -- Dynamic targets and indirect privileged wrappers require later review.
 for e in select * from (values
  ('public.akatsuki_health_check()','ca4b28d6b1136665e364f5fc672b5de5'),
  ('public.akatsuki_health_flag(uuid,text,text,text,text,jsonb,jsonb,interval)','a2143e8e8e49f102c14a8730fa727367')
 ) t(signature,body_hash) loop
  routine:=to_regprocedure(e.signature);
  if routine is null or not exists(select from pg_proc p where p.oid=routine
   and p.prokind='f' and p.prosecdef and p.provolatile='v' and not p.proretset
   and p.prorettype='integer'::regtype and p.prolang=(select oid from pg_language where lanname='plpgsql')
   and pg_get_userbyid(p.proowner)='postgres' and p.proconfig=array['search_path=public']
   and md5(replace(p.prosrc,chr(13),''))=e.body_hash)
   or has_function_privilege('anon',routine,'execute') or has_function_privilege('authenticated',routine,'execute')
   or exists(select from pg_proc p cross join lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) x
    where p.oid=routine and (x.grantor<>p.proowner or
    (x.grantee<>p.proowner and (x.grantee<>'service_role'::regrole or x.is_grantable))))
  then raise exception 'review health job: exact privileged routine or ACL %',e.signature;end if;
 end loop;
 if exists(select from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'
  and p.proname in ('akatsuki_health_check','akatsuki_health_flag')
  and p.oid not in ('public.akatsuki_health_check()'::regprocedure,'public.akatsuki_health_flag(uuid,text,text,text,text,jsonb,jsonb,interval)'::regprocedure))
 then raise exception 'review health job: unexpected health routine overload';end if;
 if exists(select from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname not in ('pg_catalog','information_schema') and p.prokind in ('f','p')
   and p.prosrc ~* '\m(insert[[:space:]]+into|update|delete[[:space:]]+from|truncate([[:space:]]+table)?|merge[[:space:]]+into)[[:space:]]+(only[[:space:]]+)?(public\.)?(akatsuki_health_targets|akatsuki_health_counts)\M'
   and p.oid<>'public.akatsuki_health_check()'::regprocedure)
 then raise exception 'review health job: unclassified direct writer';end if;
 if exists(with recursive deps(oid) as (
  select unnest(tables)::oid
  union select rw.ev_class from deps d join pg_depend x on x.refclassid='pg_class'::regclass and x.refobjid=d.oid and x.classid='pg_rewrite'::regclass
   join pg_rewrite rw on rw.oid=x.objid join pg_class v on v.oid=rw.ev_class where v.relkind='v'
 ) select from deps d join pg_class v on v.oid=d.oid where v.relkind='v' and pg_relation_is_updatable(v.oid,true)<>0
  and exists(select from unnest(array['anon','authenticated']) br(role_name) where
   has_table_privilege(br.role_name,v.oid,'INSERT,UPDATE,DELETE') or has_any_column_privilege(br.role_name,v.oid,'INSERT,UPDATE')))
 then raise exception 'review health job: writable dependent view';end if;

 -- Require candidate 39's closed browser mutation boundary; never reopen it.
 foreach r in array tables loop
  foreach role_name in array array['anon','authenticated'] loop
   if has_table_privilege(role_name,r,'INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES,MAINTAIN')
    or has_any_column_privilege(role_name,r,'INSERT,UPDATE,REFERENCES')
   then raise exception 'review health job: candidate 39 required';end if;
  end loop;
 end loop;
 -- Exact original request contract already pinned in candidates 21/37/38.
 r:='public.akatsuki_requests'::regclass;
 if not exists(select from pg_class where oid=r and relkind='r' and not relispartition and relrowsecurity
   and not relforcerowsecurity and pg_get_userbyid(relowner)='postgres')
  or exists(select from pg_inherits where inhrelid=r or inhparent=r)
  or (select md5(string_agg(a.attname||':'||format_type(a.atttypid,a.atttypmod)||':'||a.attnotnull::text||':'||coalesce(pg_get_expr(d.adbin,d.adrelid),''),'|' order by a.attnum))
   from pg_attribute a left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum where a.attrelid=r and a.attnum>0 and not a.attisdropped) is distinct from 'd859af562b848ed64ed6deeaf3900a6b'
  or (select md5(string_agg(conname||':'||pg_get_constraintdef(oid)||':'||convalidated,E'\n' order by conname)) from pg_constraint where conrelid=r) is distinct from 'bdd73d58944c8fa9175cb65555163bad'
  or exists(select from pg_trigger where tgrelid=r and not tgisinternal)
  or (select count(*) from pg_policy where polrelid=r)<>1
  or not exists(select from pg_policies where schemaname='public' and tablename='akatsuki_requests' and cmd='ALL' and roles='{authenticated}'
    and permissive='PERMISSIVE' and qual='(user_id = auth.uid())' and with_check=qual)
 then raise exception 'review health job: exact hub request catalog';end if;
 -- R009 violations with R025 code; optional R026 resolution fields.
 r:='public.akatsuki_violations'::regclass;
 if not exists(select from pg_class where oid=r and relkind='r' and not relispartition and relrowsecurity and not relforcerowsecurity and pg_get_userbyid(relowner)='postgres')
  or exists(select from pg_inherits where inhrelid=r or inhparent=r)
  or (select string_agg(attname||':'||format_type(atttypid,atttypmod)||':'||attnotnull::text,'|' order by attnum)
   from pg_attribute where attrelid=r and attnum>0 and not attisdropped) not in
   ('seq:bigint:true|user_id:uuid:true|at:timestamp with time zone:true|actor:text:true|table_name:text:true|path:text:true|owner_app:text:true|addr:jsonb:false|before_val:jsonb:false|after_val:jsonb:false|action:text:true|code:text:false',
    'seq:bigint:true|user_id:uuid:true|at:timestamp with time zone:true|actor:text:true|table_name:text:true|path:text:true|owner_app:text:true|addr:jsonb:false|before_val:jsonb:false|after_val:jsonb:false|action:text:true|code:text:false|resolved_at:timestamp with time zone:false|resolved_by:text:false')
  or not exists(select from pg_constraint where conrelid=r and contype='p' and convalidated and not condeferrable and pg_get_constraintdef(oid)='PRIMARY KEY (seq)')
  or exists(select from pg_trigger where tgrelid=r and not tgisinternal)
 then raise exception 'review health job: violation catalog';end if;
 if exists(select from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='ga_private' and p.proname='health_report_drain')
 then raise exception 'review health job: unexpected private helper';end if;
end
$guard$;

-- Preserve exact existing routine identities, argument defaults and ACLs.
create temporary table ga_health40_authority on commit drop as
 select oid,proacl,proowner,pg_get_function_arguments(oid) as arguments,proargnames,prorettype,prosecdef,provolatile
 from pg_proc where oid in ('public.akatsuki_health_check()'::regprocedure,'public.akatsuki_health_flag(uuid,text,text,text,text,jsonb,jsonb,interval)'::regprocedure);
create or replace function public.akatsuki_health_flag(p_user uuid, p_code text, p_app text, p_table text, p_path text,
                                                p_before jsonb, p_after jsonb, p_quiet interval default null)
returns int language plpgsql security definer set search_path='' set lock_timeout='5s' as $flag$
declare written public.akatsuki_violations;
begin
  if ((session_user='postgres' and current_setting('role',true) in ('none','postgres'))
    or (current_setting('role',true)='service_role' and (has_function_privilege('service_role','public.akatsuki_health_check()','execute')
      or has_function_privilege('service_role','public.akatsuki_health_flag(uuid,text,text,text,text,jsonb,jsonb,interval)','execute')))) is not true then
    raise exception 'Privileged health job required' using errcode='42501';
  end if;
  if p_quiet is not null and exists (
       select 1 from public.akatsuki_violations v
        where v.user_id = p_user and v.code = p_code and v.actor = p_app and v.path = p_path and v.at > now() - p_quiet) then
    return 0;
  end if;
  insert into public.akatsuki_violations (user_id, actor, table_name, path, owner_app, addr, before_val, after_val, action, code)
  values (p_user, p_app, p_table, p_path, p_app, jsonb_build_object('code', p_code), p_before, p_after, 'warned', p_code) returning * into written;
  if not found or written.user_id is distinct from p_user or written.actor is distinct from p_app
    or written.table_name is distinct from p_table or written.path is distinct from p_path
    or written.owner_app is distinct from p_app or written.addr is distinct from jsonb_build_object('code',p_code)
    or written.before_val is distinct from p_before or written.after_val is distinct from p_after
    or written.action is distinct from 'warned' or written.code is distinct from p_code
    or not exists(select from public.akatsuki_violations v where v.seq=written.seq and to_jsonb(v)=to_jsonb(written))
  then raise exception 'Health finding did not retain exact evidence' using errcode='40001';end if;
  return 1;
end $flag$;

-- Private implementation: no browser, PUBLIC or service-role EXECUTE grant.
-- The existing privileged health job invokes this inside its own transaction.
create function ga_private.health_report_drain() returns integer
language plpgsql security invoker set search_path='' set lock_timeout='5s' as $drain$
declare r public.akatsuki_requests; written public.akatsuki_requests;
  expected jsonb; stamp timestamptz; k integer; total integer:=0; held integer:=0;
begin
  if current_user<>'postgres' then
    raise exception 'Privileged health job required' using errcode='42501';
  end if;
  if ((session_user='postgres' and current_setting('role',true) in ('none','postgres'))
    or (current_setting('role',true)='service_role' and (has_function_privilege('service_role','public.akatsuki_health_check()','execute')))) is not true then
    raise exception 'Privileged health job required' using errcode='42501';
  end if;
  perform pg_advisory_xact_lock(7399,40);
  -- Lock the actual pending row, rechecking eligibility after a committed
  -- competing writer. Never process a stale cursor snapshot by sequence alone.
  for r in select q.* from public.akatsuki_requests q
    where q.to_app='hub' and q.kind='health.report' and q.status='pending'
      and (q.next_try_at is null or q.next_try_at<=now())
    order by q.seq for update of q
  loop
    -- A malformed or inconsistent legacy event is a hold, not a rejected,
    -- delivered, deleted, normalized or silently replaced event.
    if r.reply is not null or r.reply_seq is not null or r.delivered_at is not null
      or jsonb_typeof(r.payload) is distinct from 'object'
      or jsonb_typeof(r.payload->'checks') is distinct from 'array' then
      held:=held+1; continue;
    end if;
    if exists(select from jsonb_array_elements(r.payload->'checks') c(value)
      where jsonb_typeof(c.value) is distinct from 'object'
        or jsonb_typeof(c.value->'id') is distinct from 'string'
        or jsonb_typeof(c.value->'ok') is distinct from 'boolean') then
      held:=held+1; continue;
    end if;
    select coalesce(sum(public.akatsuki_health_flag(r.user_id,'AK404',r.from_app,'health.report',c.value->>'id',
      null,c.value||jsonb_build_object('build',r.payload->>'build','device',r.payload->>'device','seq',r.seq))),0) into k
      from jsonb_array_elements(r.payload->'checks') c(value) where c.value->'ok'='false'::jsonb;
    stamp:=now();
    expected:=to_jsonb(r)||jsonb_build_object('status','delivered','delivered_at',stamp,'next_try_at',null);
    update public.akatsuki_requests q set status='delivered',delivered_at=stamp,next_try_at=null
      where q.seq=r.seq and q.user_id=r.user_id and to_jsonb(q)=to_jsonb(r)
      returning q.* into written;
    if not found or to_jsonb(written) is distinct from expected or not exists(
      select from public.akatsuki_requests q where q.seq=r.seq and to_jsonb(q)=expected)
    then raise exception 'Health report acknowledgement did not retain exact event' using errcode='40001';end if;
    total:=total+k;
  end loop;
  if held>0 then raise warning '% pending health report(s) retained for review',held;end if;
  return total;
end
$drain$;
revoke all on function ga_private.health_report_drain() from public,anon,authenticated,service_role;

create or replace function public.akatsuki_health_check()
returns int language plpgsql security definer set search_path='' set lock_timeout='5s' as $job$
declare t record; k int; total int := 0; grp_sql text;
begin
  if ((session_user='postgres' and current_setting('role',true) in ('none','postgres'))
    or (current_setting('role',true)='service_role' and (has_function_privilege('service_role','public.akatsuki_health_check()','execute')))) is not true then
    raise exception 'Privileged health job required' using errcode='42501';
  end if;
  perform pg_advisory_xact_lock(7399,40);
  -- Never reuse or truncate a pre-existing scratch relation.
  create temp table _ak_now (user_id uuid, target text, grp text, app text, n int) on commit drop;
  create temp table _ak_ran (user_id uuid, target text) on commit drop;

  -- hub tables
  insert into pg_temp._ak_now select s.user_id, 'akatsuki_state', s.doc || '/' || s.path, max(s.owner_app), count(*)
    from public.akatsuki_state s where s.deleted_at is null group by s.user_id, s.doc, s.path;
  insert into pg_temp._ak_now select l.user_id, 'akatsuki_links', l.kind, 'hub', count(*)
    from public.akatsuki_links l where l.orphaned_at is null group by l.user_id, l.kind;
  insert into pg_temp._ak_ran select distinct a.user_id, x from public.akatsuki_apps a, unnest(array['akatsuki_state','akatsuki_links']) x;

  -- app tables behind akatsuki_* views
  for t in select * from public.akatsuki_health_targets loop
    grp_sql := case when cardinality(t.group_cols) = 0 then '''*'''
                    else 'concat_ws(''/'', ' || (select string_agg(format('%I::text', c), ', ') from unnest(t.group_cols) c) || ')' end;
    begin
      execute format('insert into pg_temp._ak_now select %L::uuid, %L, %s, %L, count(*)::int from public.%I x where x.user_id = %L::uuid group by 3',
                     t.user_id, t.id, grp_sql, t.app, t.relation, t.user_id);
      insert into pg_temp._ak_ran values (t.user_id, t.id);
    exception when others then
      total := total + public.akatsuki_health_flag(t.user_id, 'AK405', t.app, t.relation, t.id, null,
                                    jsonb_build_object('error', sqlerrm), interval '7 days');
    end;
  end loop;

  -- AK401 shrink: compare with last counts (a group that vanished counts as 0)
  select coalesce(sum(public.akatsuki_health_flag(p.user_id, 'AK401', p.app, p.target, p.grp,
           jsonb_build_object('n', p.n, 'at', p.at), jsonb_build_object('n', coalesce(c.n, 0)))), 0) into k
    from public.akatsuki_health_counts p
    join pg_temp._ak_ran ran on ran.user_id = p.user_id and ran.target = p.target
    left join pg_temp._ak_now c on c.user_id = p.user_id and c.target = p.target and c.grp = p.grp
   where p.n >= 5 and coalesce(c.n, 0) <= p.n * 0.7;
  total := total + k;

  delete from public.akatsuki_health_counts p using pg_temp._ak_ran ran where ran.user_id = p.user_id and ran.target = p.target;
  insert into public.akatsuki_health_counts (user_id, target, grp, app, n) select user_id, target, grp, app, n from pg_temp._ak_now;

  -- AK402 stuck pending (weekly per target)
  select coalesce(sum(public.akatsuki_health_flag(q.user_id, 'AK402', q.to_app, 'akatsuki_requests', q.to_app, null,
           jsonb_build_object('pending', q.c, 'oldest', q.oldest), interval '7 days')), 0) into k
    from (select user_id, to_app, count(*) c, min(created_at) oldest from public.akatsuki_requests
           where status = 'pending' and created_at < now() - interval '7 days' group by user_id, to_app) q;
  total := total + k;

  -- AK404: locked original-event handling; malformed/deferred work stays pending.
  total := total + ga_private.health_report_drain();
  update public.akatsuki_routes ro set state = 'live', note = 'LIVE R025 — first report applied. ' || ro.note
   where ro.kind = 'health.report' and ro.to_app = 'hub' and ro.state = 'proposed'
     and exists (select 1 from public.akatsuki_requests q where q.user_id = ro.user_id and q.from_app = ro.from_app
                  and q.to_app = 'hub' and q.kind = 'health.report' and q.status = 'delivered');

  -- AK403 backup stale (daily)
  select coalesce(sum(public.akatsuki_health_flag(u.user_id, 'AK403', 'hub', 'akatsuki_backup', 'daily', null,
           jsonb_build_object('last', (select max(day) from public.akatsuki_backup b where b.user_id = u.user_id)), interval '20 hours')), 0) into k
    from (select distinct user_id from public.akatsuki_apps) u
   where coalesce((select max(day) from public.akatsuki_backup b where b.user_id = u.user_id), '1970-01-01') < current_date - 1;
  total := total + k;

  -- AK405 unchecked: no target and no report in 2 days (weekly)
  select coalesce(sum(public.akatsuki_health_flag(a.user_id, 'AK405', a.id, 'akatsuki_apps', 'storage', null,
           jsonb_build_object('health', a.health, 'backup', a.backup), interval '7 days')), 0) into k
    from public.akatsuki_apps a
   where a.role = 'app'
     and not exists (select 1 from public.akatsuki_health_targets ht where ht.user_id = a.user_id and ht.app = a.id)
     and not exists (select 1 from public.akatsuki_requests q where q.user_id = a.user_id and q.from_app = a.id
                      and q.kind = 'health.report' and q.created_at > now() - interval '2 days');
  total := total + k;

  drop table pg_temp._ak_now,pg_temp._ak_ran;
  return total;
end $job$;
do $verify$ declare role_name text; f regprocedure;begin
 if exists(select from pg_temp.ga_health40_authority a left join pg_proc p using(oid)
  where p.oid is null or p.proacl is distinct from a.proacl or p.proowner is distinct from a.proowner
   or pg_get_function_arguments(p.oid) is distinct from a.arguments or p.proargnames is distinct from a.proargnames
   or p.prorettype is distinct from a.prorettype or p.prosecdef is distinct from a.prosecdef or p.provolatile is distinct from a.provolatile
   or p.proconfig is distinct from array['search_path=""','lock_timeout=5s'])
 then raise exception 'review health job: replacement authority changed';end if;
 f:='ga_private.health_report_drain()'::regprocedure;
 if not exists(select from pg_proc where oid=f and not prosecdef and pg_get_userbyid(proowner)='postgres'
  and provolatile='v' and prorettype='integer'::regtype and proconfig=array['search_path=""','lock_timeout=5s'])
  or exists(select from pg_proc p cross join lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
   where p.oid=f and (a.grantee<>p.proowner or a.grantor<>p.proowner))
 then raise exception 'review health job: private helper authority changed';end if;
 foreach role_name in array array['anon','authenticated','service_role'] loop
  if has_function_privilege(role_name,f,'execute') then raise exception 'review health job: private helper execution';end if;
 end loop;
end $verify$;
notify pgrst,'reload schema';
commit;
