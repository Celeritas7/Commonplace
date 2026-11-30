-- Synthetic minimal Cost shop dependency, not a hosted catalog dump.
-- user_id/name and owner-only RLS from Cost 008; R016 view copied exactly
-- from Akatsuki 974c0616517ec736474231705b5469ea4e9a2646, source blob 258ec1082ef4a9151cefbdd3da0393576a48fc8a.
create table public.cost_management_shops(id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid(),name text not null);
alter table public.cost_management_shops enable row level security;
create policy cost_management_shops_owner on public.cost_management_shops for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
grant select,insert,update,delete on public.cost_management_shops to authenticated;
create or replace view akatsuki_purchases with (security_invoker = on) as
select r.seq, r.user_id, r.from_app, r.src_addr, r.payload, r.reply, r.reply_seq, r.created_at,
       r.from_app || ':' || (r.payload->>'id')   as plan_key,
       s.value->>'shop'                          as plan_shop,
       s.seq                                     as plan_seq
from akatsuki_requests r
left join akatsuki_state s
  on s.user_id = r.user_id and s.doc = 'purchase_plan' and s.path = 'shop'
 and s.item_key = r.from_app || ':' || (r.payload->>'id') and s.deleted_at is null
where r.to_app = 'cost' and r.kind = 'purchase_request';
create view public.akatsuki_shops with (security_invoker=on) as select id,user_id,name from public.cost_management_shops;
grant select on public.akatsuki_purchases,public.akatsuki_shops to authenticated;
