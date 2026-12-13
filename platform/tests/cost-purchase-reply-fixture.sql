-- Disposable synthetic minimum of Cost R008 ownership and R013 bigint expense IDs.
-- Not a hosted catalog or migration; no real expense rows.
create table public.cost_management_expenses(id bigint primary key,user_id uuid not null default auth.uid(),shop text not null);
alter table public.cost_management_expenses enable row level security;
create policy cost_management_expenses_own on public.cost_management_expenses for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
grant select,insert,update,delete on public.cost_management_expenses to authenticated;
