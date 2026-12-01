-- Full shared incident only. Execute standalone in one session, without a wrapper
-- transaction. Each section commits independently and can be run separately.
create temporary table if not exists ga_containment_result(component text primary key,outcome text not null);
truncate pg_temp.ga_containment_result;

begin;
do $$ begin
 update cp_private.signup_control set enabled=false where id;
 if not found then raise exception 'missing signup control'; end if;
 insert into pg_temp.ga_containment_result values('signup','stopped');
exception when others then
 insert into pg_temp.ga_containment_result values('signup','check required: '||sqlstate);
end $$;
commit;

begin;
do $$ declare route text; begin
 foreach route in array array['claude-proxy','code-exec'] loop
  begin
   update ga_private.edge_routes set paused=true where function_name=route;
   if not found then raise exception 'missing route'; end if;
   insert into pg_temp.ga_containment_result values(route,'stopped');
  exception when others then
   insert into pg_temp.ga_containment_result values(route,'check required: '||sqlstate);
  end;
 end loop;
end $$;
commit;

-- Candidate 34 is optional. Close operator recovery approvals BEFORE
-- the shared maintenance pause; a pause must never activate recovery.
-- Commit this stop independently even if the pause control is unavailable.
begin;
set local lock_timeout='5s';
do $$ begin
 if to_regclass('ga_private.state_recovery_access') is not null then
  lock table ga_private.state_recovery_access in share row exclusive mode;
  update ga_private.state_recovery_access set enabled=false where enabled;
  -- A suppressed UPDATE is not a successful stop.
  if exists(select from ga_private.state_recovery_access where enabled) then
   raise exception 'recovery approvals remain enabled';
  end if;
  insert into pg_temp.ga_containment_result values('state recovery approvals','stopped');
 elsif to_regclass('ga_private.state_recovery_receipts') is not null
   or to_regprocedure('ga_private.state_recovery_snapshot(uuid,date,text,text,boolean)') is not null
   or to_regprocedure('ga_private.state_recovery_preview(uuid,date,text,text)') is not null
   or to_regprocedure('ga_private.state_recovery_apply(uuid,date,text,text,text,uuid)') is not null then
  raise exception 'partial recovery installation: missing approval registry';
 end if;
exception when others then
 insert into pg_temp.ga_containment_result values('state recovery approvals','check required: '||sqlstate);
end $$;
commit;

-- Recheck recovery under locks before changing the pause. Candidate 34 takes
-- the control row lock before the approval table; use the same lock order.
-- A failed earlier stop, or a reapproval between commits, holds the pause
-- while the independent RPC revocation section below still runs.
begin;
set local lock_timeout='5s';
do $$ declare recovery_present boolean;begin
 perform from ga_private.roadmap_control where id for update;
 if not found then raise exception 'missing Roadmap control';end if;
 recovery_present:=to_regclass('ga_private.state_recovery_access') is not null;
 if exists(select from pg_temp.ga_containment_result where component='state recovery approvals' and outcome<>'stopped') then
  insert into pg_temp.ga_containment_result values('roadmap pause','check required: recovery approval stop failed');
  return;
 end if;
 if recovery_present then
  lock table ga_private.state_recovery_access in share mode;
  if not exists(select from pg_temp.ga_containment_result where component='state recovery approvals' and outcome='stopped')
   or exists(select from ga_private.state_recovery_access where enabled) then
   insert into pg_temp.ga_containment_result values('roadmap pause','check required: recovery approvals not stopped');
   return;
  end if;
 elsif to_regclass('ga_private.state_recovery_receipts') is not null
   or to_regprocedure('ga_private.state_recovery_snapshot(uuid,date,text,text,boolean)') is not null
   or to_regprocedure('ga_private.state_recovery_preview(uuid,date,text,text)') is not null
   or to_regprocedure('ga_private.state_recovery_apply(uuid,date,text,text,text,uuid)') is not null then
  insert into pg_temp.ga_containment_result values('roadmap pause','check required: partial recovery installation');
  return;
 end if;
 update ga_private.roadmap_control set paused=true where id;
 if not found or not exists(select from ga_private.roadmap_control where id and paused) then
  raise exception 'Roadmap pause not saved';
 end if;
 if recovery_present then
  -- Also catch an unexpected same-transaction side effect of the pause update.
  if exists(select from ga_private.state_recovery_access where enabled) then
   raise exception 'Roadmap pause would enable recovery';
  end if;
 end if;
 insert into pg_temp.ga_containment_result values('roadmap pause','stopped');
exception when others then
 insert into pg_temp.ga_containment_result values('roadmap pause','check required: '||sqlstate);
end $$;
commit;

begin;
do $$ declare signature text; routine regprocedure; role_name text;
begin
 foreach signature in array array['public.roadmap_start_session(uuid,text,text)',
  'public.roadmap_complete_session(uuid,text,text,integer,jsonb,text)',
  'public.ga_roadmap_set_daily_task(uuid,timestamptz,boolean,text,uuid)',
  'public.ga_roadmap_edit_comparison(uuid,timestamptz,jsonb,uuid)',
  'public.ga_roadmap_preview_import(uuid)',
  'public.ga_roadmap_import_comparison(uuid,uuid,text,jsonb,uuid)',
  'public.ga_roadmap_reset_daily_tasks(jsonb,text,text,uuid)',
  'public.ga_roadmap_edit_tasks(jsonb,uuid)',
  'public.ga_roadmap_add_log(uuid,jsonb,uuid)',
  'public.ga_roadmap_create_tasks(jsonb,uuid)','public.ga_roadmap_structure(jsonb,uuid)','public.ga_roadmap_answer_suggestion(jsonb,uuid)','public.ga_roadmap_receive_task(jsonb,jsonb,bigint)',
  'public.ga_roadmap_prepare_done(uuid,uuid,text)','public.ga_roadmap_reconcile_done(uuid)','public.ga_roadmap_done_recovery()','public.ga_roadmap_receive_study_report(bigint)','public.ga_roadmap_receive_task_event(bigint)','public.ga_roadmap_ack_task_event(bigint)','public.ga_roadmap_answer_local_suggestion(jsonb,uuid)','public.ga_roadmap_receive_suggestion_event(bigint,uuid,text)','public.ga_roadmap_receive_study_event(bigint)','public.ga_roadmap_ack_consumer_event(bigint)','public.ga_roadmap_consumer_status(bigint)','public.ga_roadmap_study_status(bigint,jsonb)','public.ga_roadmap_shared_read(jsonb)','public.ga_roadmap_shared_write(jsonb,text,jsonb,uuid)','public.ga_roadmap_publication_read()','public.ga_roadmap_publication_write(text,jsonb,uuid)','public.ga_calendar_shared_read(jsonb)','public.ga_calendar_shared_list(text,text)','public.ga_calendar_shared_write(jsonb,text,jsonb,uuid)','public.ga_calendar_collection_read(text,text)','public.ga_wf_purchase_plan_read(jsonb)','public.ga_wf_purchase_plan_write(jsonb,text,jsonb,uuid)','public.ga_place_visit_read(jsonb)','public.ga_place_visit_write(jsonb,text,jsonb,uuid)','public.ga_cost_purchase_reply_read(bigint)','public.ga_cost_purchase_reply_apply(bigint,jsonb,jsonb,uuid)'] loop
  begin
   routine:=to_regprocedure(signature);
   -- Candidates 08/10/11/12/13/14/15/16/17/18/19/20/21/22/23/26/27/28/32/33/38/42 are optional until their separate installation windows.
   if routine is null and signature in ('public.ga_roadmap_set_daily_task(uuid,timestamptz,boolean,text,uuid)',
    'public.ga_roadmap_edit_comparison(uuid,timestamptz,jsonb,uuid)',
    'public.ga_roadmap_preview_import(uuid)','public.ga_roadmap_import_comparison(uuid,uuid,text,jsonb,uuid)',
    'public.ga_roadmap_reset_daily_tasks(jsonb,text,text,uuid)',
    'public.ga_roadmap_edit_tasks(jsonb,uuid)','public.ga_roadmap_add_log(uuid,jsonb,uuid)',
    'public.ga_roadmap_create_tasks(jsonb,uuid)','public.ga_roadmap_structure(jsonb,uuid)','public.ga_roadmap_answer_suggestion(jsonb,uuid)','public.ga_roadmap_receive_task(jsonb,jsonb,bigint)',
  'public.ga_roadmap_prepare_done(uuid,uuid,text)','public.ga_roadmap_reconcile_done(uuid)','public.ga_roadmap_done_recovery()','public.ga_roadmap_receive_study_report(bigint)','public.ga_roadmap_receive_task_event(bigint)','public.ga_roadmap_ack_task_event(bigint)','public.ga_roadmap_answer_local_suggestion(jsonb,uuid)','public.ga_roadmap_receive_suggestion_event(bigint,uuid,text)','public.ga_roadmap_receive_study_event(bigint)','public.ga_roadmap_ack_consumer_event(bigint)','public.ga_roadmap_consumer_status(bigint)','public.ga_roadmap_study_status(bigint,jsonb)','public.ga_roadmap_shared_read(jsonb)','public.ga_roadmap_shared_write(jsonb,text,jsonb,uuid)','public.ga_roadmap_publication_read()','public.ga_roadmap_publication_write(text,jsonb,uuid)','public.ga_calendar_shared_read(jsonb)','public.ga_calendar_shared_list(text,text)','public.ga_calendar_shared_write(jsonb,text,jsonb,uuid)','public.ga_calendar_collection_read(text,text)','public.ga_wf_purchase_plan_read(jsonb)','public.ga_wf_purchase_plan_write(jsonb,text,jsonb,uuid)','public.ga_place_visit_read(jsonb)','public.ga_place_visit_write(jsonb,text,jsonb,uuid)','public.ga_cost_purchase_reply_read(bigint)','public.ga_cost_purchase_reply_apply(bigint,jsonb,jsonb,uuid)') then continue; end if;
   if routine is null then raise exception 'missing routine'; end if;
   execute format('revoke execute on function %s from public,anon,authenticated,service_role',routine);
   foreach role_name in array array['anon','authenticated','service_role'] loop
    if has_function_privilege(role_name,routine,'execute') then
     insert into pg_temp.ga_containment_result values(signature,'inherited execution requires review');
     exit;
    end if;
   end loop;
   insert into pg_temp.ga_containment_result values(signature,'stopped') on conflict do nothing;
  exception when others then
   insert into pg_temp.ga_containment_result values(signature,'check required: '||sqlstate);
  end;
 end loop;
end $$;
commit;

select component,outcome from pg_temp.ga_containment_result order by component;
do $$ declare incomplete text; begin
 select string_agg(component||' ('||outcome||')',', ' order by component) into incomplete
 from pg_temp.ga_containment_result where outcome<>'stopped';
 if incomplete is not null then raise exception 'Containment incomplete: %',incomplete; end if;
end $$;
