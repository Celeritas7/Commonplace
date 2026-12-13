-- RM-A5B1 DISPOSABLE STOP ONLY. Never run on General_apps.
-- Additive to unchanged candidate90; affects only the two new callable routes.
-- Revocations commit even when the control pause cannot be completed.
begin;
set local search_path='';
set local lock_timeout='5s';
do $a5b1_stop_fixture$
begin
 if current_user<>'postgres' or session_user<>'postgres'
 or current_setting('server_version_num')::int/10000<>17
 or current_setting('rm_a5b1.fixture',true) is distinct from 'synthetic-only'
 then raise exception 'RM_A5B1_DISPOSABLE_STOP_REQUIRED';end if;
end $a5b1_stop_fixture$;
drop table if exists pg_temp.rm_a5b1_native_containment_result;
create temporary table rm_a5b1_native_containment_result(component text primary key,outcome text not null) on commit preserve rows;
do $a5b1_pause$
begin
 update ga_private.roadmap_control set paused=true where id;
 if not found or not exists(select from ga_private.roadmap_control where id and paused)
 then raise exception 'pause not confirmed';end if;
 insert into pg_temp.rm_a5b1_native_containment_result values('roadmap-control','stopped');
exception when others then
 insert into pg_temp.rm_a5b1_native_containment_result values('roadmap-control','check-required:'||sqlstate);
end $a5b1_pause$;
commit;

begin;
set local search_path='';
set local lock_timeout='5s';
do $a5b1_revoke$
declare signature text;routine regprocedure;role_name text;grantee record;closed boolean;
begin
 foreach signature in array array['public.ga_roadmap_native_completion_snapshot(uuid,text)',
  'public.ga_roadmap_set_native_completion(uuid,timestamptz,boolean,jsonb,uuid)'] loop
  begin
   routine:=to_regprocedure(signature);
   if routine is null then raise exception 'missing routine';end if;
   execute format('revoke all on function %s from public,anon,authenticated,service_role cascade',routine);
   -- Close an unexpected inherited EXECUTE grant on these exact new routines
   -- too. Never broaden this stop to an old routine or change a function body.
   for grantee in
    select distinct r.rolname from pg_catalog.pg_proc p
    cross join lateral pg_catalog.aclexplode(coalesce(p.proacl,pg_catalog.acldefault('f',p.proowner))) a
    join pg_catalog.pg_roles r on r.oid=a.grantee
    where p.oid=routine and a.grantee<>p.proowner
   loop execute format('revoke all on function %s from %I cascade',routine,grantee.rolname);end loop;
   closed:=true;
   foreach role_name in array array['anon','authenticated','service_role'] loop
    if has_function_privilege(role_name,routine,'EXECUTE') then closed:=false;end if;
   end loop;
   insert into pg_temp.rm_a5b1_native_containment_result values(signature,
    case when closed then 'stopped' else 'check-required:effective-execution' end);
  exception when others then
   insert into pg_temp.rm_a5b1_native_containment_result values(signature,'check-required:'||sqlstate);
  end;
 end loop;
end $a5b1_revoke$;
commit;
select component,outcome from pg_temp.rm_a5b1_native_containment_result order by component;
do $a5b1_report$
begin
 if exists(select from pg_temp.rm_a5b1_native_containment_result where outcome<>'stopped')
 then raise exception 'RM_A5B1_CONTAINMENT_INCOMPLETE' using errcode='55000';end if;
end $a5b1_report$;
