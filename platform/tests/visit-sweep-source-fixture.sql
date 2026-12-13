-- Disposable source-derived fixture only; no pg_cron installation or job run.
-- Celeritas7/Akatsuki fc1e57bbf6d29b8f09909710b27ecbe15ddf677b
-- sql/akatsuki_location_R018_B2_sweep.sql blob f2122dc975eddf4570d866de548b732e526e9f46
-- sql/akatsuki_location_R018_B.sql blob 6d3a1cea4b3bfeaff01dd387013d0d2b28ef7828
-- sql/akatsuki_location_R018_A.sql blob f69aef72227cdc99ecbf4122582f50f52a30177d
create table if not exists akatsuki_stop_settings (
  user_id        uuid primary key default auth.uid(),
  enabled        boolean not null default true,
  radius_m       int not null default 70,
  dwell_s        int not null default 240,
  accuracy_max_m int not null default 150,
  stale_s        int not null default 120,
  heartbeat_s    int not null default 120,
  readopt_s      int not null default 600,
  tick_s         int not null default 20,
  updated_at     timestamptz not null default now()
);
alter table public.akatsuki_stop_settings enable row level security;
create policy akatsuki_stop_settings_owner on public.akatsuki_stop_settings for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select on public.akatsuki_stop_settings to authenticated;
create or replace function akatsuki_distance_m(a_lat double precision, a_lng double precision, b_lat double precision, b_lng double precision)
returns double precision language sql immutable as $$
  select 6371000 * 2 * asin(sqrt(power(sin(radians(b_lat - a_lat) / 2), 2)
       + cos(radians(a_lat)) * cos(radians(b_lat)) * power(sin(radians(b_lng - a_lng) / 2), 2)))
$$;
create or replace function akatsuki_visit_sweep()
returns int language plpgsql security definer set search_path = public as $$
declare r record; v_other bigint; n int := 0;
begin
  for r in
    update akatsuki_visits v
       set until = greatest(v.since, v.last_seen_at), end_reason = 'gap', updated_seq = nextval('akatsuki_seq')
      from (select v2.user_id, v2.device, v2.since from akatsuki_visits v2
              left join akatsuki_stop_settings s on s.user_id = v2.user_id
             where v2.until is null
               and v2.last_seen_at < now() - make_interval(secs => coalesce(s.readopt_s, 600))) x
     where v.user_id = x.user_id and v.device = x.device and v.since = x.since
    returning v.user_id, v.device, v.since, v.until, v.lat, v.lng
  loop
    n := n + 1;
    -- same hub-merge step as akatsuki_visit_close, scoped to the row's own user (service caller scopes user_id itself)
    select o.seq into v_other from akatsuki_visits o
     where o.user_id = r.user_id and o.device <> r.device and o.merged_into is null
       and o.since <= r.since and coalesce(o.until, o.last_seen_at) >= r.since
       and akatsuki_distance_m(o.lat, o.lng, r.lat, r.lng) <= 100
     order by o.since limit 1;
    if v_other is not null then
      update akatsuki_visits set merged_into = v_other
       where user_id = r.user_id and device = r.device and since = r.since;
    end if;
  end loop;
  return n;
end $$;
revoke execute on function public.akatsuki_visit_sweep() from public,anon,authenticated;
-- Preserve the source-compatible privileged execution already used by this
-- synthetic role catalog; the candidate also accepts its absence.
