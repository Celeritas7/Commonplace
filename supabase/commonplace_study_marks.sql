-- Account copy of the study layer's highlights, notes and reading bookmarks (_lib/study-sync.js).
-- For the Commonplace project (wylxvmkcrexwfpjpbhyy). Adds one table; touches nothing else.
-- A removed mark stays as a row with deleted = true, so other devices learn of the removal.

create table public.commonplace_study_marks (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  kind       text        not null check (kind in ('mark', 'resume')),
  mark_id    text        not null check (char_length(mark_id) between 1 and 80),
  page       text        not null check (char_length(page) <= 1000),
  data       jsonb       not null check (octet_length(data::text) <= 100000),
  deleted    boolean     not null default false,
  rev        integer     not null default 1,
  updated_at timestamptz not null default now(),
  primary key (user_id, kind, mark_id)
);

alter table public.commonplace_study_marks enable row level security;

revoke all on public.commonplace_study_marks from anon, authenticated;
grant select, insert, update on public.commonplace_study_marks to authenticated;

create policy "read own marks" on public.commonplace_study_marks
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "add own marks" on public.commonplace_study_marks
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "change own marks" on public.commonplace_study_marks
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
