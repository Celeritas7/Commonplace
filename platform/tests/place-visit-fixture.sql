-- Synthetic source-derived R018 visit catalog, not a hosted dump.
create table if not exists akatsuki_visits (
  user_id      uuid not null default auth.uid(),
  device       text not null,
  since        timestamptz not null,
  until        timestamptz,                   -- null while open; on close = last fix inside (D1)
  last_seen_at timestamptz not null,
  lat          double precision not null,     -- eased centre, 4 dp
  lng          double precision not null,
  radius_m     int not null default 70,
  acc_m        int,
  anchor_id    text,
  place_id     text,
  end_reason   text check (end_reason in ('left','gap','app_closed','superseded')),
  merged_into  bigint,
  source_app   text not null,
  seq          bigint not null default nextval('akatsuki_seq'),
  updated_seq  bigint not null default nextval('akatsuki_seq'),
  primary key (user_id, device, since)
);
create index if not exists akatsuki_visits_open on akatsuki_visits (user_id, device) where until is null;
create index if not exists akatsuki_visits_time on akatsuki_visits (user_id, since desc);

alter table public.akatsuki_visits enable row level security;
create policy akatsuki_visits_owner on public.akatsuki_visits for all to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());
grant select on public.akatsuki_visits to authenticated;
