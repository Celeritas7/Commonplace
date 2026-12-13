-- Disposable C3B3 ordering bridge. Exact R068/R069/R064 bindings only.
-- Run after C1/C2/C3B2, never on General_apps.
begin;
set local search_path='';
lock table public.akatsuki_broadcasts,public.akatsuki_broadcast_rules in access exclusive mode;
do $reminder_order$
declare e record;p regprocedure;r regclass;
begin
 if current_user<>'postgres' or current_setting('server_version_num')::int/10000<>17
 or current_setting('rm_a4d2c.fixture',true) is distinct from 'synthetic-only'
 or to_regprocedure('ga_private.rm_hold_c3b2_history_guard()') is null
 then raise exception 'RM C3B3 reminder guards require disposable C3B2';end if;
 for e in select * from (values
 ('public.akatsuki_assign_task()','26947598329cc573263af276c2a2def3',true,'plpgsql','search_path=public',true),
 ('public.akatsuki_link_converted_task()','3930b7da04cb9e215f87261900c53cf5',true,'plpgsql','search_path=public',true),
 ('public.akatsuki_cleanup_converted_identity()','96aa02b75bf3252076d806fc9092cc18',true,'plpgsql','search_path=public',true),
 ('public.akatsuki_log_broadcast_action()','f589617f185a28158058639fcd6e8edc',true,'plpgsql','search_path=public',true),
 ('public.akatsuki_log_rule_action()','1e46f6894544d68b3c2e6cab9f456930',true,'plpgsql','search_path=public',true),
 ('public.akatsuki_broadcast_next_occurrence()','a2c7ae3d867348bffaf4bfef3a8368e5',false,'plpgsql','search_path=public',true),
 ('ga_private.rm_hold_c2_guard()','4d2c37f7ce696e9f5fe81f89f3390b4a',true,'plpgsql','search_path=""',false),
 ('ga_private.rm_hold_c2_catalog()','7d691ba023ec866a2942dbd366ddbfa5',false,'sql','search_path=""',false)
 ) v(signature,hash,definer,language,setting,service_allowed) loop
  p:=to_regprocedure(e.signature);
  if p is null or not exists(select from pg_proc f where f.oid=p and f.prokind='f'
   and f.pronargs=0 and f.prosecdef=e.definer and f.prolang=(select oid from pg_language where lanname=e.language)
   and pg_get_userbyid(f.proowner)='postgres' and f.proconfig=array[e.setting]
   and not f.proisstrict and not f.proleakproof
   and md5(replace(f.prosrc,chr(13),''))=e.hash)
  or has_function_privilege('anon',p,'EXECUTE') or has_function_privilege('authenticated',p,'EXECUTE')
  or (not e.service_allowed and has_function_privilege('service_role',p,'EXECUTE'))
  or exists(select from pg_proc f cross join lateral aclexplode(coalesce(f.proacl,acldefault('f',f.proowner))) a
   where f.oid=p and (a.grantor<>f.proowner or (a.grantee<>f.proowner and
    (not e.service_allowed or a.grantee<>(select oid from pg_roles where rolname='service_role') or a.is_grantable))))
  then raise exception 'RM C3B3 reminder routine or ACL changed: %',e.signature;end if;
 end loop;
 for e in select * from (values
 ('akatsuki_broadcasts','assign_shared_task','BEFORE INSERT','public.akatsuki_assign_task()',''),
 ('akatsuki_broadcasts','link_converted_task','BEFORE UPDATE OF request_id','public.akatsuki_link_converted_task()',''),
 ('akatsuki_broadcasts','cleanup_converted_identity','AFTER UPDATE OF request_id','public.akatsuki_cleanup_converted_identity()',''),
 ('akatsuki_broadcasts','aa_log_broadcast_action','AFTER INSERT OR UPDATE','public.akatsuki_log_broadcast_action()',''),
 ('akatsuki_broadcasts','akatsuki_broadcast_next','AFTER UPDATE OF state','public.akatsuki_broadcast_next_occurrence()',''),
 ('akatsuki_broadcast_rules','assign_shared_task','BEFORE INSERT','public.akatsuki_assign_task()',''),
 ('akatsuki_broadcast_rules','log_rule_action','AFTER INSERT OR UPDATE','public.akatsuki_log_rule_action()',''),
 ('akatsuki_broadcasts','aa_rm_hold_c2_row','BEFORE INSERT OR DELETE OR UPDATE','ga_private.rm_hold_c2_guard()',''),
 ('akatsuki_broadcast_rules','aa_rm_hold_c2_row','BEFORE INSERT OR DELETE OR UPDATE','ga_private.rm_hold_c2_guard()',''),
 ('akatsuki_broadcasts','aa_rm_hold_c2_truncate','BEFORE TRUNCATE','ga_private.rm_hold_c2_guard()','statement'),
 ('akatsuki_broadcast_rules','aa_rm_hold_c2_truncate','BEFORE TRUNCATE','ga_private.rm_hold_c2_guard()','statement')
 ) v(tbl,name,events,routine,kind) loop
  r:=to_regclass('public.'||e.tbl);
  if not exists(select from pg_trigger t where t.tgrelid=r and t.tgname=e.name and not t.tgisinternal
   and t.tgenabled='O' and t.tgfoid=to_regprocedure(e.routine) and t.tgnargs=0 and t.tgconstraint=0
   and t.tgparentid=0 and not t.tgdeferrable and not t.tginitdeferred and t.tgqual is null
   and t.tgoldtable is null and t.tgnewtable is null
   and pg_get_triggerdef(t.oid)='CREATE TRIGGER '||e.name||' '||e.events||' ON public.'||e.tbl||
    ' FOR EACH '||case when e.kind='statement' then 'STATEMENT' else 'ROW' end||' EXECUTE FUNCTION '||e.routine)
  then raise exception 'RM C3B3 reminder trigger changed: %.%',e.tbl,e.name;end if;
 end loop;
 if (select count(*) from pg_trigger where tgrelid='public.akatsuki_broadcasts'::regclass and not tgisinternal)<>7
 or (select count(*) from pg_trigger where tgrelid='public.akatsuki_broadcast_rules'::regclass and not tgisinternal)<>4
 then raise exception 'RM C3B3 unexpected reminder trigger';end if;
end $reminder_order$;

-- Both moves remain BEFORE ROW. Exact source assignment and conversion run
-- first; source AFTER action-history/cleanup/recurrence cannot run before hold
-- validation. Exclusive locks and this transaction leave no unguarded window.
alter trigger aa_rm_hold_c2_row on public.akatsuki_broadcasts rename to zz_rm_hold_c3b3_row;
alter trigger aa_rm_hold_c2_row on public.akatsuki_broadcast_rules rename to zz_rm_hold_c3b3_row;
alter function ga_private.rm_hold_c2_catalog() rename to rm_hold_c3b3_original_c2_catalog;
create function ga_private.rm_hold_c2_catalog() returns jsonb
language sql stable set search_path='' as $$
 select jsonb_agg(case when item->>'relation' in ('public.akatsuki_broadcasts','public.akatsuki_broadcast_rules')
  then jsonb_set(item,'{row_guard}',to_jsonb(exists(select from pg_trigger t where
   t.tgrelid=to_regclass(item->>'relation') and t.tgname='zz_rm_hold_c3b3_row' and not t.tgisinternal
   and t.tgenabled='O' and t.tgtype=31 and t.tgfoid='ga_private.rm_hold_c2_guard()'::regprocedure
   and t.tgnargs=0 and t.tgqual is null and t.tgattr::text='' and t.tgconstraint=0 and t.tgparentid=0
   and not t.tgdeferrable and not t.tginitdeferred and t.tgoldtable is null and t.tgnewtable is null)))
  else item end order by item->>'relation')
 from jsonb_array_elements(ga_private.rm_hold_c3b3_original_c2_catalog()) item
$$;
revoke all on function ga_private.rm_hold_c2_catalog(),ga_private.rm_hold_c3b3_original_c2_catalog()
 from public,anon,authenticated,service_role;

-- The only helper identity is an explicitly passed existing root owned by the
-- signed actor. Its reviewed source is checked before any new reminder writes.
create function ga_private.rm_hold_c3b3_reminder_root(p_id uuid) returns void
language plpgsql set search_path='' as $$
declare t public.akatsuki_tasks;owner uuid:=auth.uid();begin
 if owner is null or p_id is null then raise exception 'RM_HOLD_REMINDER_ROOT_UNAVAILABLE' using errcode='42501';end if;
 perform ga_private.rm_hold_lock(owner);
 select * into t from public.akatsuki_tasks where id=p_id and user_id=owner for share;
 if not found then raise exception 'RM_HOLD_REMINDER_ROOT_UNAVAILABLE' using errcode='42501';end if;
 perform ga_private.rm_hold_c2_reminder_source(owner,t.source_app,t.source_task_id);
end $$;
revoke all on function ga_private.rm_hold_c3b3_reminder_root(uuid) from public,anon,authenticated,service_role;

-- Exact-source private clones and public R074 adaptation are inserted here by
-- reminderProtectionPrototype(), after independently verifying their source pins.
-- RM_C3B3_NATIVE_CLONES
commit;
