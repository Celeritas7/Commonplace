-- Disposable-only R025 read dependency. Table definition only: no actual archive,
-- backup job, restore function or scheduled action.
-- Celeritas7/Akatsuki fc1e57bbf6d29b8f09909710b27ecbe15ddf677b sql/akatsuki_health_R025.sql blob 324584718621c6d72be5bcfba133ea8d408de798
create table if not exists akatsuki_backup (
  user_id uuid not null,
  day     date not null,
  tbl     text not null,                         -- 'akatsuki_state' · 'view:akatsuki_task_tags'
  n       int  not null,
  rows    jsonb not null,
  at      timestamptz not null default now(),
  primary key (user_id, day, tbl)
);
alter table akatsuki_backup enable row level security;
drop policy if exists own_rows_read on akatsuki_backup;
create policy own_rows_read on akatsuki_backup for select to authenticated using (user_id = auth.uid());
grant select on akatsuki_backup to authenticated;
