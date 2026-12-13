-- RM-A4D2C3B2 DISPOSABLE PROTOTYPE ONLY, after full native and stream rehearsal.
-- Never execute on General_apps. Do not use this to infer source or authorize holds.
begin;
set local search_path=pg_catalog,public;
do $$ begin
 if current_user<>'postgres' or current_setting('rm_a4d2c.fixture',true) is distinct from 'synthetic-only'
 or to_regprocedure('ga_private.rm_hold_c2_unknown_fk()') is null
 then raise exception 'RM C3B2 requires disposable C2 fixture';end if;
end $$;

-- Exact inbound relation/constraint definition multiset, including the two
-- retained single-column FKs and the real 08/10 receipt composite FKs.
-- Compare from the empty search_path so the referenced schema is explicit.
create or replace function ga_private.rm_hold_c2_unknown_fk() returns boolean
language sql stable set search_path='' as $$
 with expected(source_table,target_table,definition) as (values
 ('public.roadmap_tasks','public.roadmap_tasks','FOREIGN KEY (parent_id) REFERENCES public.roadmap_tasks(id) ON DELETE CASCADE'),
 ('public.roadmap_tasks','public.roadmap_tasks','FOREIGN KEY (parent_id, user_id) REFERENCES public.roadmap_tasks(id, user_id) ON DELETE CASCADE'),
 ('public.roadmap_study_sessions','public.roadmap_tasks','FOREIGN KEY (task_id) REFERENCES public.roadmap_tasks(id) ON DELETE CASCADE'),
 ('public.roadmap_study_sessions','public.roadmap_tasks','FOREIGN KEY (task_id, user_id) REFERENCES public.roadmap_tasks(id, user_id) ON DELETE CASCADE'),
 ('public.roadmap_daily_logs','public.roadmap_tasks','FOREIGN KEY (task_id, user_id) REFERENCES public.roadmap_tasks(id, user_id) ON DELETE SET NULL (task_id)'),
 ('public.roadmap_comparisons','public.roadmap_tasks','FOREIGN KEY (task_id, user_id) REFERENCES public.roadmap_tasks(id, user_id) ON DELETE SET NULL (task_id)'),
 ('public.roadmap_suggestions','public.roadmap_tasks','FOREIGN KEY (rm_task_id, user_id) REFERENCES public.roadmap_tasks(id, user_id) ON DELETE SET NULL (rm_task_id)'),
 ('public.roadmap_task_resources','public.roadmap_tasks','FOREIGN KEY (task_id, user_id) REFERENCES public.roadmap_tasks(id, user_id) ON DELETE CASCADE'),
 ('ga_private.roadmap_daily_receipts','public.roadmap_tasks','FOREIGN KEY (task_id, auth_user_id) REFERENCES public.roadmap_tasks(id, user_id) ON DELETE CASCADE'),
 ('public.roadmap_comparison_items','public.roadmap_comparisons','FOREIGN KEY (comparison_id, user_id) REFERENCES public.roadmap_comparisons(id, user_id) ON DELETE CASCADE'),
 ('ga_private.roadmap_comparison_receipts','public.roadmap_comparisons','FOREIGN KEY (comparison_id, auth_user_id) REFERENCES public.roadmap_comparisons(id, user_id) ON DELETE CASCADE'),
 ('public.roadmap_comparisons','public.roadmap_comparison_items','FOREIGN KEY (chosen_item, id, user_id) REFERENCES public.roadmap_comparison_items(id, comparison_id, user_id) ON DELETE SET NULL (chosen_item)'),
 ('public.akatsuki_broadcasts','public.akatsuki_tasks','FOREIGN KEY (user_id, task_id) REFERENCES public.akatsuki_tasks(user_id, id)'),
 ('public.akatsuki_broadcast_rules','public.akatsuki_tasks','FOREIGN KEY (user_id, task_id) REFERENCES public.akatsuki_tasks(user_id, id)'),
 ('public.akatsuki_task_conditions','public.akatsuki_tasks','FOREIGN KEY (user_id, task_id) REFERENCES public.akatsuki_tasks(user_id, id)'),
 ('public.akatsuki_task_events','public.akatsuki_tasks','FOREIGN KEY (user_id, task_id) REFERENCES public.akatsuki_tasks(user_id, id)')
 ), actual as (
  select c.conrelid::regclass::text source_table,c.confrelid::regclass::text target_table,
   pg_get_constraintdef(c.oid) definition
  from pg_constraint c where c.contype='f' and c.confrelid in
   ('public.roadmap_tasks'::regclass,'public.roadmap_comparisons'::regclass,
    'public.roadmap_comparison_items'::regclass,'public.akatsuki_tasks'::regclass)
 )
 select exists((select * from actual except all select * from expected)
  union all (select * from expected except all select * from actual))
$$;

create function ga_private.rm_hold_c3b2_history_relations() returns table(name text)
language sql immutable set search_path='' as $$
 values ('roadmap_daily_receipts'),('roadmap_comparison_receipts'),('roadmap_import_receipts'),
 ('roadmap_reset_receipts'),('roadmap_task_edit_receipts'),('roadmap_log_receipts'),
 ('roadmap_creation_receipts'),('roadmap_creation_ids'),('roadmap_structure_receipts'),('roadmap_shared_receipts')
$$;
-- These are conservative *possible references*, never pairing evidence.
-- Exact UUID scalar values and object keys in reviewed receipt rows are
-- sufficient to refuse a hold. No fuzzy titles, substring search or source guessing.
create function ga_private.rm_hold_c3b2_refs(p_value jsonb) returns table(ref uuid)
language sql immutable set search_path='' as $$
 with recursive nodes(v) as (
  select p_value
  union all
  select child.v from nodes n cross join lateral(
   select a.value v from jsonb_array_elements(case when jsonb_typeof(n.v)='array' then n.v else '[]'::jsonb end) a
   union all
   select o.value v from jsonb_each(case when jsonb_typeof(n.v)='object' then n.v else '{}'::jsonb end) o
   union all
   select to_jsonb(k.key) v from jsonb_object_keys(case when jsonb_typeof(n.v)='object' then n.v else '{}'::jsonb end) k(key)
  ) child
 ), ids as (
  select case when jsonb_typeof(v)='string' and length(v#>>'{}') between 32 and 40
   then ga_private.rm_hold_c2_uuid(v#>>'{}') end as id from nodes
 )
 select distinct id from ids where id is not null
$$;
-- Only the reviewed native board rm key format is resolved. A WF source key
-- is not a local task UUID. The final segment follows rmHub.addrKey/tagAddr.
create function ga_private.rm_hold_c3b2_native_tag(p_doc text,p_path text,p_key text) returns uuid
language sql immutable set search_path='' as $$
 select case when p_doc='task_tags' and p_path='rm' and p_key like 'rm/%/%'
  then ga_private.rm_hold_c2_uuid(split_part(p_key,'/',-1)) end
$$;

alter function ga_private.rm_hold_direct_evidence_clear(uuid) rename to rm_hold_c3b2_base_evidence_clear;
create function ga_private.rm_hold_direct_evidence_clear(p_id uuid) returns boolean
language plpgsql volatile set search_path='' as $$
declare rel text; found_ref boolean;
begin
 if not ga_private.rm_hold_c3b2_base_evidence_clear(p_id) then return false;end if;
 for rel in select name from ga_private.rm_hold_c3b2_history_relations() loop
  if to_regclass(format('ga_private.%I',rel)) is null then return false;end if;
  execute format('select exists(select from ga_private.%I h cross join lateral ga_private.rm_hold_c3b2_refs(to_jsonb(h)) r where r.ref=$1)',rel)
    into found_ref using p_id;
  if found_ref then return false;end if;
 end loop;
 if exists(select from public.akatsuki_state s where ga_private.rm_hold_c3b2_native_tag(s.doc,s.path,s.item_key)=p_id)
 or exists(select from ga_private.roadmap_shared_receipts r where
  ga_private.rm_hold_c3b2_native_tag(r.target->>'doc',r.target->>'path',r.target->>'key')=p_id)
 then return false;end if;
 return true;
end $$;

-- Protect old/new history and native tag identities even on definer paths.
-- Existing C1/C2 guards still own direct target and suggestion/event checks.
-- New history referring to a protected or foreign tagged target refuses;
-- removed ordinary targets remain permitted in legitimate historical receipts.
create function ga_private.rm_hold_c3b2_history_guard() returns trigger
language plpgsql security definer set search_path='' as $$
declare j jsonb; refs jsonb[]:='{}'; own uuid; id uuid; k text;
begin
 if tg_op='TRUNCATE' then raise exception 'RM_HOLD_HISTORY_TRUNCATE_DENIED' using errcode='42501';end if;
 if tg_op<>'INSERT' then refs:=array_append(refs,to_jsonb(old));end if;
 if tg_op<>'DELETE' then refs:=array_append(refs,to_jsonb(new));end if;
 foreach j in array refs loop
  if tg_relid='public.akatsuki_state'::regclass then
   if j->>'doc'='task_tags' and j->>'path'='rm' and j->>'item_key' like 'rm/%' then
    own:=(j->>'user_id')::uuid;
    id:=ga_private.rm_hold_c3b2_native_tag(j->>'doc',j->>'path',j->>'item_key');
    perform ga_private.rm_hold_c2_target(own,id);
   end if;
  else
   own:=(j->>'auth_user_id')::uuid;
   perform ga_private.rm_hold_lock(own);
   for id in select r.ref from ga_private.rm_hold_c3b2_refs(j) r
    where ga_private.rm_hold_active(r.ref) or exists(select from public.roadmap_tasks t
     where t.id=r.ref and coalesce(t.tags,'{}')&&array['wf','orphaned','wf-orphan'])
   loop
    perform ga_private.rm_hold_assert_target(own,id,true);
   end loop;
   if tg_relid='ga_private.roadmap_shared_receipts'::regclass and
    j->'target'->>'doc'='task_tags' and j->'target'->>'path'='rm' and j->'target'->>'key' like 'rm/%' then
    id:=ga_private.rm_hold_c3b2_native_tag(j->'target'->>'doc',j->'target'->>'path',j->'target'->>'key');
    perform ga_private.rm_hold_c2_target(own,id);
   end if;
  end if;
 end loop;
 if tg_op='DELETE' then return old;end if;return new;
end $$;
do $$ declare n text;rel regclass;begin
 for n in select name from ga_private.rm_hold_c3b2_history_relations() loop
  rel:=to_regclass(format('ga_private.%I',n));
  if rel is null then raise exception 'RM C3B2 required receipt relation missing: %',n;end if;
  execute format('create trigger aa_rm_hold_c3b2_history before insert or update or delete on %s for each row execute function ga_private.rm_hold_c3b2_history_guard()',rel);
  execute format('create trigger aa_rm_hold_c3b2_truncate before truncate on %s for each statement execute function ga_private.rm_hold_c3b2_history_guard()',rel);
 end loop;
end $$;
create trigger aa_rm_hold_c3b2_native_tag before insert or update or delete on public.akatsuki_state
 for each row execute function ga_private.rm_hold_c3b2_history_guard();
revoke all on function ga_private.rm_hold_c2_unknown_fk(),ga_private.rm_hold_c3b2_history_relations(),
 ga_private.rm_hold_c3b2_refs(jsonb),ga_private.rm_hold_c3b2_native_tag(text,text,text),
 ga_private.rm_hold_c3b2_base_evidence_clear(uuid),ga_private.rm_hold_direct_evidence_clear(uuid),
 ga_private.rm_hold_c3b2_history_guard() from public,anon,authenticated,service_role;
commit;
