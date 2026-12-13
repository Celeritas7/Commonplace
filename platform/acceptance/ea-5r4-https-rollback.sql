-- PRE-ACTIVATION REVIEW ONLY. Requires separate approval and exact installed inventory.
-- Stop the learner function first. No CASCADE, no incumbent ACL changes, no shared-role drops.
-- After actual learner records exist, require their own recovery/export approval.
begin;
do $guard$
begin
 if not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='public' and p.proname='cp_excel_https_v1' and p.oid=to_regprocedure('public.cp_excel_https_v1(text,bigint,text,text,text)') and p.proowner=(select oid from pg_roles where rolname=current_user))
 or (select count(*) from pg_namespace n join pg_roles r on r.oid=n.nspowner where n.nspname in ('cp_excel_private','cp_excel_rpc_private') and r.rolname='cp_excel_owner')<>2
 or (select count(*) from pg_roles where rolname in ('cp_excel_owner','cp_excel_admission','cp_excel_delivery','cp_excel_admin') and not rolcanlogin and not rolsuper and not rolcreaterole and not rolcreatedb and not rolreplication and not rolbypassrls)<>4
 then raise exception 'Exact candidate ownership required'; end if;
end
$guard$;
drop function public.cp_excel_https_v1(text,bigint,text,text,text) restrict;
set local role cp_excel_owner;
drop function cp_excel_rpc_private.invoke(text,bigint,text,text,text) restrict;
drop function cp_excel_rpc_private.valid_mac(bytea,text,text) restrict;
drop table cp_excel_rpc_private.nonces restrict;
drop table cp_excel_rpc_private.capability_keys restrict;
drop schema cp_excel_rpc_private restrict;
drop function cp_excel_private.studio_snapshot() restrict;
drop function cp_excel_private.review_signup(uuid,integer,text) restrict;
drop function cp_excel_private.complete_reviewed_signup(uuid,integer) restrict;
drop function cp_excel_private.save_sections(uuid,integer,text,integer) restrict;
drop function cp_excel_private.signup_window(integer) restrict;
drop function cp_excel_private.admin_close(text) restrict;
drop function cp_excel_private.http_admin_check(text,text) restrict;
drop function cp_excel_private.http_learner_check(text,text) restrict;
drop function cp_excel_private.http_learner_sections(text,text) restrict;
drop function cp_excel_private.flow_bound(text,text,text) restrict;
drop function cp_excel_private.flow_finish_admin(text,text,text) restrict;
drop function cp_excel_private.flow_finish_learner(text,text,text,text,text) restrict;
drop function cp_excel_private.flow_can_finish(text,text,text) restrict;
drop function cp_excel_private.flow_abandon(text,text) restrict;
drop function cp_excel_private.flow_cancel(text) restrict;
drop function cp_excel_private.flow_take(text,text) restrict;
drop function cp_excel_private.flow_start(text,text,text,text,text) restrict;
drop function cp_excel_private.flow_forget(text) restrict;
drop function cp_excel_private.close_session(text) restrict;
drop function cp_excel_private.check_excel(text) restrict;
drop function cp_excel_private.directory() restrict;
drop function cp_excel_private.save_access(uuid,integer,text,text) restrict;
drop function cp_excel_private.complete_signup(uuid,integer) restrict;
drop function cp_excel_private.observe_google(text,text,text) restrict;
drop function cp_excel_private.prepare_signup(text) restrict;
drop table cp_excel_private.section_grants restrict;
drop table cp_excel_private.admin_session restrict;
drop table cp_excel_private.oauth_flows restrict;
drop table cp_excel_private.oauth_gate restrict;
drop table cp_excel_private.events restrict;
drop table cp_excel_private.sessions restrict;
drop table cp_excel_private.members restrict;
drop table cp_excel_private.control restrict;
drop schema cp_excel_private restrict;
alter default privileges grant execute on functions to public;
reset role;
drop role cp_excel_admission, cp_excel_delivery, cp_excel_admin, cp_excel_owner;
commit;
