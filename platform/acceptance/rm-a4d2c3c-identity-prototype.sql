-- Disposable C3C current-identity correction only. Never run on General_apps.
-- The two exact B3 bodies are replaced in place; no new callable copy exists.
begin;
set local search_path='';
do $c3c_identity$
declare e record;p pg_proc;after_row pg_proc;before_catalog jsonb;replacement text;ddl text;
 old_check text:=$old_check$ if not exists(select from auth.users where id=actor and email_confirmed_at is not null and is_anonymous is false)
 or (p_surface<>'recovery' and coalesce(auth.jwt()->>'is_anonymous','false')<>'false')
 then raise exception 'RM_HOLD_REPLAY_READ_DENIED' using errcode='42501';end if;$old_check$;
 new_check text:=$new_check$ -- Lock the current verified identity before any owner/request advisory wait.
 -- FOR SHARE conflicts with confirmation or anonymity revocation until commit.
 perform 1 from auth.users where id=actor and email_confirmed_at is not null and is_anonymous is false for share;
 if not found or (p_surface<>'recovery' and coalesce(auth.jwt()->>'is_anonymous','false')<>'false')
 then raise exception 'RM_HOLD_REPLAY_READ_DENIED' using errcode='42501';end if;$new_check$;
 replay_before jsonb;
begin
 if current_user<>'postgres' or session_user<>'postgres'
 or current_setting('server_version_num')::int/10000<>17
 or current_setting('rm_a4d2c.fixture',true) is distinct from 'synthetic-only'
 or to_regprocedure('ga_private.rm_hold_c3b3_catalog()') is null
 then raise exception 'RM C3C identity requires the disposable PostgreSQL 17 B3 fixture';end if;
 replay_before:=ga_private.rm_hold_c3b3_catalog();
 if replay_before->>'routine_count'<>'24' or replay_before->>'preserved'<>'true' or replay_before->>'intact'<>'true'
 then raise exception 'RM C3C identity requires the intact B3 replay catalog';end if;
 for e in select * from (values
  ('ga_private.rm_hold_c3b3_preflight(text,jsonb,uuid,uuid)','71434efb2e340886d4d19bce12daee61','d08c7cef95018bb6ff242bf02694db04',false,'search_path=""',2,'void'),
  ('public.akatsuki_app_task_save(text,text,text,text,text,text,timestamp with time zone,text,integer,text,uuid,jsonb,uuid)','deaf3154b975f2725f3c3044e3d63b34','bc9b8e6547da915c7d83109d36aeb6d0',true,'search_path=public',1,'uuid')
 ) v(signature,original_hash,installed_hash,definer,setting,defaults,result_type) loop
  select * into p from pg_proc where oid=to_regprocedure(e.signature);
  if not found or p.prokind<>'f' or pg_get_userbyid(p.proowner)<>'postgres'
   or p.prolang<>(select oid from pg_language where lanname='plpgsql')
   or p.prosecdef is distinct from e.definer or p.proconfig is distinct from array[e.setting]
   or p.provolatile<>'v' or p.proparallel<>'u' or p.proisstrict or p.proleakproof or p.proretset
   or p.pronargdefaults<>e.defaults or p.prorettype<>to_regtype(e.result_type)
   or md5(replace(p.prosrc,chr(13),''))<>e.original_hash
  then raise exception 'RM C3C identity exact original source/metadata changed: %',e.signature;end if;
  if has_function_privilege('anon',p.oid,'EXECUTE')
   or has_function_privilege('authenticated',p.oid,'EXECUTE') is distinct from e.definer
   or (not e.definer and has_function_privilege('service_role',p.oid,'EXECUTE'))
   or exists(select from aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
    where a.grantor<>p.proowner or a.is_grantable
     or (a.grantee<>p.proowner and (not e.definer or a.grantee not in
      (select oid from pg_roles where rolname in ('authenticated','service_role')))))
  then raise exception 'RM C3C identity exact original authority changed: %',e.signature;end if;
  before_catalog:=to_jsonb(p)-'prosrc';
  if not e.definer then
   if length(p.prosrc)-length(replace(p.prosrc,old_check,''))<>length(old_check)
   then raise exception 'RM C3C identity exact verified-user check changed';end if;
   replacement:=replace(p.prosrc,old_check,new_check);
  else
   -- This gate takes auth-row SHARE, then the existing owner advisory lock,
   -- before R074 can upsert task metadata or return a retained occurrence.
   replacement:=E'\nbegin\n perform ga_private.rm_hold_c3b3_preflight(''reminder'',''{}''::jsonb,p_request_id);\n'
    ||p.prosrc||case when right(rtrim(p.prosrc),1)=';' then '' else ';' end||E'\nend\n';
  end if;
  if md5(replace(replacement,chr(13),''))<>e.installed_hash
  then raise exception 'RM C3C identity exact adapted source changed: %',e.signature;end if;
  ddl:=pg_get_functiondef(p.oid);
  if length(ddl)-length(replace(ddl,p.prosrc,''))<>length(p.prosrc)
  then raise exception 'RM C3C identity body replacement is not unique: %',e.signature;end if;
  execute replace(ddl,p.prosrc,replacement);
  select * into after_row from pg_proc where oid=to_regprocedure(e.signature);
  if (to_jsonb(after_row)-'prosrc') is distinct from before_catalog
   or md5(replace(after_row.prosrc,chr(13),''))<>e.installed_hash
  then raise exception 'RM C3C identity changed original OID/signature/default/ACL/config: %',e.signature;end if;
 end loop;
 if ga_private.rm_hold_c3b3_catalog() is distinct from replay_before
 then raise exception 'RM C3C identity changed the original 24-routine replay evidence';end if;
end $c3c_identity$;
commit;
