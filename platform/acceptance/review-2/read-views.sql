-- REVIEW 2 disposable fixture only. R018 coordinate-free views; minimal synthetic anchor relation.
create table public.akatsuki_anchors(user_id uuid not null,id text not null,label text not null,primary key(user_id,id));
alter table public.akatsuki_anchors enable row level security;
create policy review2_anchor_owner on public.akatsuki_anchors for select to authenticated using(user_id=auth.uid());
grant select on public.akatsuki_anchors,public.akatsuki_vocab to authenticated;

-- ═══ C · views for consumers — no coordinates (waist rule) ═════════════════
create or replace view akatsuki_where_now with (security_invoker = on) as
select v.device, v.since, v.last_seen_at, v.anchor_id, n.label anchor_label, v.place_id, p.label place_label, p.class
  from akatsuki_visits v
  left join akatsuki_anchors n on n.user_id = v.user_id and n.id = v.anchor_id
  left join akatsuki_places p on p.user_id = v.user_id and p.id = v.place_id
 where v.until is null and v.merged_into is null and v.last_seen_at > now() - interval '10 minutes';

create or replace view akatsuki_visits_recent with (security_invoker = on) as
select v.device, v.since, v.until, v.until - v.since as dur, v.end_reason, v.anchor_id, n.label anchor_label,
       v.place_id, p.label place_label, p.class, v.source_app, v.seq
  from akatsuki_visits v
  left join akatsuki_anchors n on n.user_id = v.user_id and n.id = v.anchor_id
  left join akatsuki_places p on p.user_id = v.user_id and p.id = v.place_id
 where v.merged_into is null and v.since > now() - interval '30 days';
grant select on akatsuki_where_now, akatsuki_visits_recent to authenticated;
notify pgrst,'reload schema';
