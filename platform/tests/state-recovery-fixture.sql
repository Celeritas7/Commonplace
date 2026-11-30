-- Synthetic R025 source-derived catalog. No hosted backup, rows or credentials.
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

create or replace function akatsuki_restore_state(p_user uuid, p_day date, p_doc text, p_path text default null)
returns int language plpgsql security definer set search_path = public as $$
declare k int;
begin
  insert into akatsuki_state (user_id, doc, path, item_key, owner_app, value, seq, updated_by, deleted_at, updated_at)
  select s.user_id, s.doc, s.path, s.item_key, s.owner_app, s.value, nextval('akatsuki_seq'),
         'hub:restore R025 ' || p_day, s.deleted_at, now()
    from akatsuki_backup b
    cross join lateral jsonb_populate_recordset(null::akatsuki_state, b.rows) s
   where b.user_id = p_user and b.day = p_day and b.tbl = 'akatsuki_state'
     and s.doc = p_doc and (p_path is null or s.path = p_path)
  on conflict (user_id, doc, path, item_key) do update
     set value = excluded.value, owner_app = excluded.owner_app, seq = excluded.seq,
         updated_by = excluded.updated_by, deleted_at = excluded.deleted_at, updated_at = excluded.updated_at;
  get diagnostics k = row_count;
  return k;
end $$;
revoke execute on function public.akatsuki_restore_state(uuid,date,text,text) from public,anon,authenticated;
grant execute on function public.akatsuki_restore_state(uuid,date,text,text) to service_role;
