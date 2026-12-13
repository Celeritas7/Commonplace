-- Disposable-only R025 source excerpts. No seeds, pg_cron, backup or restore execution.
-- Celeritas7/Akatsuki fc1e57bbf6d29b8f09909710b27ecbe15ddf677b sql/akatsuki_health_R025.sql blob 324584718621c6d72be5bcfba133ea8d408de798
create table if not exists akatsuki_health_targets (
  user_id    uuid not null default auth.uid(),
  id         text not null,                      -- 'wf.task_tags'
  app        text not null,
  relation   text not null check (relation like 'akatsuki\_%'),
  group_cols text[] not null default '{}',       -- counted per group; '{}' = one total
  backup     boolean not null default false,     -- snapshot it daily too
  primary key (user_id, id)
);
alter table akatsuki_health_targets enable row level security;
drop policy if exists own_rows_read on akatsuki_health_targets;
create policy own_rows_read on akatsuki_health_targets for select to authenticated using (user_id = auth.uid());
revoke insert, update, delete on akatsuki_health_targets from authenticated, anon;
grant select on akatsuki_health_targets to authenticated;
create table if not exists akatsuki_health_counts (
  user_id uuid not null,
  target  text not null,
  grp     text not null,
  app     text not null,
  n       int  not null,
  at      timestamptz not null default now(),
  primary key (user_id, target, grp)
);
alter table akatsuki_health_counts enable row level security;
drop policy if exists own_rows_read on akatsuki_health_counts;
create policy own_rows_read on akatsuki_health_counts for select to authenticated using (user_id = auth.uid());
grant select on akatsuki_health_counts to authenticated;
create or replace function akatsuki_health_flag(p_user uuid, p_code text, p_app text, p_table text, p_path text,
                                                p_before jsonb, p_after jsonb, p_quiet interval default null)
returns int language plpgsql security definer set search_path = public as $$
begin
  if p_quiet is not null and exists (
       select 1 from akatsuki_violations v
        where v.user_id = p_user and v.code = p_code and v.actor = p_app and v.path = p_path and v.at > now() - p_quiet) then
    return 0;
  end if;
  insert into akatsuki_violations (user_id, actor, table_name, path, owner_app, addr, before_val, after_val, action, code)
  values (p_user, p_app, p_table, p_path, p_app, jsonb_build_object('code', p_code), p_before, p_after, 'warned', p_code);
  return 1;
end $$;
create or replace function akatsuki_health_check()
returns int language plpgsql security definer set search_path = public as $$
declare t record; r record; k int; total int := 0; grp_sql text;
begin
  create temp table if not exists _ak_now (user_id uuid, target text, grp text, app text, n int) on commit drop;
  create temp table if not exists _ak_ran (user_id uuid, target text) on commit drop;
  truncate _ak_now; truncate _ak_ran;

  -- hub tables
  insert into _ak_now select s.user_id, 'akatsuki_state', s.doc || '/' || s.path, max(s.owner_app), count(*)
    from akatsuki_state s where s.deleted_at is null group by s.user_id, s.doc, s.path;
  insert into _ak_now select l.user_id, 'akatsuki_links', l.kind, 'hub', count(*)
    from akatsuki_links l where l.orphaned_at is null group by l.user_id, l.kind;
  insert into _ak_ran select distinct a.user_id, x from akatsuki_apps a, unnest(array['akatsuki_state','akatsuki_links']) x;

  -- app tables behind akatsuki_* views
  for t in select * from akatsuki_health_targets loop
    grp_sql := case when cardinality(t.group_cols) = 0 then '''*'''
                    else 'concat_ws(''/'', ' || (select string_agg(format('%I::text', c), ', ') from unnest(t.group_cols) c) || ')' end;
    begin
      execute format('insert into _ak_now select %L::uuid, %L, %s, %L, count(*)::int from %I x where x.user_id = %L::uuid group by 3',
                     t.user_id, t.id, grp_sql, t.app, t.relation, t.user_id);
      insert into _ak_ran values (t.user_id, t.id);
    exception when others then
      total := total + akatsuki_health_flag(t.user_id, 'AK405', t.app, t.relation, t.id, null,
                                    jsonb_build_object('error', sqlerrm), interval '7 days');
    end;
  end loop;

  -- AK401 shrink: compare with last counts (a group that vanished counts as 0)
  select coalesce(sum(akatsuki_health_flag(p.user_id, 'AK401', p.app, p.target, p.grp,
           jsonb_build_object('n', p.n, 'at', p.at), jsonb_build_object('n', coalesce(c.n, 0)))), 0) into k
    from akatsuki_health_counts p
    join _ak_ran ran on ran.user_id = p.user_id and ran.target = p.target
    left join _ak_now c on c.user_id = p.user_id and c.target = p.target and c.grp = p.grp
   where p.n >= 5 and coalesce(c.n, 0) <= p.n * 0.7;
  total := total + k;

  delete from akatsuki_health_counts p using _ak_ran ran where ran.user_id = p.user_id and ran.target = p.target;
  insert into akatsuki_health_counts (user_id, target, grp, app, n) select user_id, target, grp, app, n from _ak_now;

  -- AK402 stuck pending (weekly per target)
  select coalesce(sum(akatsuki_health_flag(q.user_id, 'AK402', q.to_app, 'akatsuki_requests', q.to_app, null,
           jsonb_build_object('pending', q.c, 'oldest', q.oldest), interval '7 days')), 0) into k
    from (select user_id, to_app, count(*) c, min(created_at) oldest from akatsuki_requests
           where status = 'pending' and created_at < now() - interval '7 days' group by user_id, to_app) q;
  total := total + k;

  -- AK404 app reports: apply pending health.report rows, flag failed checks
  for r in select * from akatsuki_requests where to_app = 'hub' and kind = 'health.report' and status = 'pending' order by seq loop
    select coalesce(sum(akatsuki_health_flag(r.user_id, 'AK404', r.from_app, 'health.report', c->>'id',
             null, c || jsonb_build_object('build', r.payload->>'build', 'device', r.payload->>'device', 'seq', r.seq))), 0) into k
      from jsonb_array_elements(coalesce(r.payload->'checks', '[]')) c
     where (c->>'ok')::boolean is not true;
    total := total + k;
    update akatsuki_requests set status = 'delivered', delivered_at = now() where seq = r.seq;
  end loop;
  update akatsuki_routes ro set state = 'live', note = 'LIVE R025 — first report applied. ' || ro.note
   where ro.kind = 'health.report' and ro.to_app = 'hub' and ro.state = 'proposed'
     and exists (select 1 from akatsuki_requests q where q.user_id = ro.user_id and q.from_app = ro.from_app
                  and q.kind = 'health.report' and q.status = 'delivered');

  -- AK403 backup stale (daily)
  select coalesce(sum(akatsuki_health_flag(u.user_id, 'AK403', 'hub', 'akatsuki_backup', 'daily', null,
           jsonb_build_object('last', (select max(day) from akatsuki_backup b where b.user_id = u.user_id)), interval '20 hours')), 0) into k
    from (select distinct user_id from akatsuki_apps) u
   where coalesce((select max(day) from akatsuki_backup b where b.user_id = u.user_id), '1970-01-01') < current_date - 1;
  total := total + k;

  -- AK405 unchecked: no target and no report in 2 days (weekly)
  select coalesce(sum(akatsuki_health_flag(a.user_id, 'AK405', a.id, 'akatsuki_apps', 'storage', null,
           jsonb_build_object('health', a.health, 'backup', a.backup), interval '7 days')), 0) into k
    from akatsuki_apps a
   where a.role = 'app'
     and not exists (select 1 from akatsuki_health_targets ht where ht.user_id = a.user_id and ht.app = a.id)
     and not exists (select 1 from akatsuki_requests q where q.user_id = a.user_id and q.from_app = a.id
                      and q.kind = 'health.report' and q.created_at > now() - interval '2 days');
  total := total + k;

  return total;
end $$;
revoke execute on function akatsuki_health_flag(uuid,text,text,text,text,jsonb,jsonb,interval) from public,anon,authenticated;
revoke execute on function akatsuki_health_check() from public,anon,authenticated;
-- Synthetic broad default-table ACL positive control.
revoke all on public.akatsuki_health_targets,public.akatsuki_health_counts from public,anon,authenticated,service_role;
grant all on public.akatsuki_health_targets,public.akatsuki_health_counts to postgres,anon,authenticated,service_role;
revoke insert,update,delete on public.akatsuki_health_targets from anon,authenticated;
