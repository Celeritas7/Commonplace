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
begin;
do $$ begin
 if to_regclass('ga_private.state_recovery_access') is not null then
  update ga_private.state_recovery_access set enabled=false where enabled;
  insert into pg_temp.ga_containment_result values('state recovery approvals','stopped');
 end if;
exception when others then
 insert into pg_temp.ga_containment_result values('state recovery approvals','check required: '||sqlstate);
end $$;
commit;

begin;
do $$ begin
 update ga_private.roadmap_control set paused=true where id;
 if not found then raise exception 'missing Roadmap control'; end if;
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
  'public.ga_roadmap_prepare_done(uuid,uuid,text)','public.ga_roadmap_reconcile_done(uuid)','public.ga_roadmap_done_recovery()','public.ga_roadmap_receive_study_report(bigint)','public.ga_roadmap_receive_task_event(bigint)','public.ga_roadmap_ack_task_event(bigint)','public.ga_roadmap_answer_local_suggestion(jsonb,uuid)','public.ga_roadmap_receive_suggestion_event(bigint,uuid,text)','public.ga_roadmap_receive_study_event(bigint)','public.ga_roadmap_ack_consumer_event(bigint)','public.ga_roadmap_consumer_status(bigint)','public.ga_roadmap_study_status(bigint,jsonb)','public.ga_roadmap_shared_read(jsonb)','public.ga_roadmap_shared_write(jsonb,text,jsonb,uuid)','public.ga_roadmap_publication_read()','public.ga_roadmap_publication_write(text,jsonb,uuid)','public.ga_calendar_shared_read(jsonb)','public.ga_calendar_shared_list(text,text)','public.ga_calendar_shared_write(jsonb,text,jsonb,uuid)','public.ga_calendar_collection_read(text,text)','public.ga_wf_purchase_plan_read(jsonb)','public.ga_wf_purchase_plan_write(jsonb,text,jsonb,uuid)','public.ga_place_visit_read(jsonb)','public.ga_place_visit_write(jsonb,text,jsonb,uuid)'] loop
  begin
   routine:=to_regprocedure(signature);
   -- Candidates 08/10/11/12/13/14/15/16/17/18/19/20/21/22/23/26/27/28/32/33/38 are optional until their separate installation windows.
   if routine is null and signature in ('public.ga_roadmap_set_daily_task(uuid,timestamptz,boolean,text,uuid)',
    'public.ga_roadmap_edit_comparison(uuid,timestamptz,jsonb,uuid)',
    'public.ga_roadmap_preview_import(uuid)','public.ga_roadmap_import_comparison(uuid,uuid,text,jsonb,uuid)',
    'public.ga_roadmap_reset_daily_tasks(jsonb,text,text,uuid)',
    'public.ga_roadmap_edit_tasks(jsonb,uuid)','public.ga_roadmap_add_log(uuid,jsonb,uuid)',
    'public.ga_roadmap_create_tasks(jsonb,uuid)','public.ga_roadmap_structure(jsonb,uuid)','public.ga_roadmap_answer_suggestion(jsonb,uuid)','public.ga_roadmap_receive_task(jsonb,jsonb,bigint)',
  'public.ga_roadmap_prepare_done(uuid,uuid,text)','public.ga_roadmap_reconcile_done(uuid)','public.ga_roadmap_done_recovery()','public.ga_roadmap_receive_study_report(bigint)','public.ga_roadmap_receive_task_event(bigint)','public.ga_roadmap_ack_task_event(bigint)','public.ga_roadmap_answer_local_suggestion(jsonb,uuid)','public.ga_roadmap_receive_suggestion_event(bigint,uuid,text)','public.ga_roadmap_receive_study_event(bigint)','public.ga_roadmap_ack_consumer_event(bigint)','public.ga_roadmap_consumer_status(bigint)','public.ga_roadmap_study_status(bigint,jsonb)','public.ga_roadmap_shared_read(jsonb)','public.ga_roadmap_shared_write(jsonb,text,jsonb,uuid)','public.ga_roadmap_publication_read()','public.ga_roadmap_publication_write(text,jsonb,uuid)','public.ga_calendar_shared_read(jsonb)','public.ga_calendar_shared_list(text,text)','public.ga_calendar_shared_write(jsonb,text,jsonb,uuid)','public.ga_calendar_collection_read(text,text)','public.ga_wf_purchase_plan_read(jsonb)','public.ga_wf_purchase_plan_write(jsonb,text,jsonb,uuid)','public.ga_place_visit_read(jsonb)','public.ga_place_visit_write(jsonb,text,jsonb,uuid)') then continue; end if;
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
