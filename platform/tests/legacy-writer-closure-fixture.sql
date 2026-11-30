-- Disposable source-derived definitions only, no hosted rows.
-- Akatsuki 5de523c69602b065eb8d6616ab4704d3c1859034
-- sql/akatsuki_live_snapshot_2026-10-21.sql blob a7b531c72a14ae0f7a381931488266bd3f331dcc
-- sql/akatsuki_location_R018_B.sql blob 6d3a1cea4b3bfeaff01dd387013d0d2b28ef7828
CREATE OR REPLACE FUNCTION public.akatsuki_place_here(p_device text, p_since timestamp with time zone, p_place_id text DEFAULT NULL::text, p_label text DEFAULT NULL::text, p_class text DEFAULT NULL::text, p_move boolean DEFAULT false, p_app text DEFAULT 'akatsuki'::text)
 RETURNS TABLE(id text, label text, class text, status text, renamed integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare u uuid := auth.uid(); v_lat double precision; v_lng double precision; v_pid text; v_st text;
        pl akatsuki_places; d double precision; n int;
begin
  if u is null then perform akatsuki_fail('42501', 'not_signed_in', 'place_here needs a signed-in user'); end if;
  select x.lat, x.lng into v_lat, v_lng from akatsuki_visits x
   where x.user_id = u and x.device = p_device and x.since = p_since and x.merged_into is null;
  if v_lat is null then perform akatsuki_fail('AK117', 'visit_unknown', format('no visit %s @ %s with a spot', p_device, p_since)); end if;

  if p_place_id is null then
    select a.id, a.status into v_pid, v_st from akatsuki_place_add(p_label, coalesce(p_class, 'out'), p_app) a;
  else v_pid := p_place_id; v_st := 'exists'; end if;
  select * into pl from akatsuki_places p where p.user_id = u and p.id = v_pid and p.retired_at is null;
  if pl.id is null then perform akatsuki_fail('AK113', 'place_unknown', format('no place %s', v_pid)); end if;

  if pl.lat is not null then
    d := akatsuki_distance_m(pl.lat, pl.lng, v_lat, v_lng);
    if d > coalesce(pl.radius_m, 100) and not p_move then
      perform akatsuki_fail('AK116', 'place_far', format('%s is already set %s m from here', pl.label, round(d)::int)); end if;
  end if;
  if pl.lat is null or p_move then
    update akatsuki_places p set lat = v_lat, lng = v_lng, radius_m = coalesce(p.radius_m, 100),
           seq = nextval('akatsuki_seq'), updated_at = now()
     where p.user_id = u and p.id = v_pid;
    if v_st = 'exists' then v_st := case when pl.lat is null then 'pinned' else 'moved' end; end if;
  end if;

  update akatsuki_visits x set place_id = v_pid, updated_seq = nextval('akatsuki_seq')
   where x.user_id = u and x.merged_into is null and x.since > now() - interval '30 days'
     and ((x.device = p_device and x.since = p_since)
          or (x.place_id is null and x.lat is not null and akatsuki_distance_m(x.lat, x.lng, v_lat, v_lng) <= 100));
  get diagnostics n = row_count;
  return query select v_pid, pl.label, pl.class, v_st, n;
end $function$;
CREATE OR REPLACE FUNCTION public.akatsuki_place_restore(p_id text, p_app text)
 RETURNS TABLE(id text, label text, class text, status text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_uid uuid := auth.uid(); pl akatsuki_places; v_clash text;
begin
  if v_uid is null then perform akatsuki_fail('42501', 'not_signed_in', 'place_restore needs a signed-in user'); end if;
  select * into pl from akatsuki_places p where p.user_id = v_uid and p.id = p_id;
  if pl.id is null then perform akatsuki_fail('AK113', 'place_unknown', format('no place %s', p_id)); end if;
  if pl.retired_at is null then return query select pl.id, pl.label, pl.class, 'live'::text; return; end if;

  select p.label into v_clash from akatsuki_places p
   where p.user_id = v_uid and p.retired_at is null and p.id <> pl.id
     and (akatsuki_place_slug(p.label) = akatsuki_place_slug(pl.label)
          or exists (select 1 from unnest(p.aliases) a where akatsuki_place_slug(a) = akatsuki_place_slug(pl.label)))
   limit 1;
  if v_clash is not null then
    perform akatsuki_fail('AK118', 'place_taken', format('live place "%s" already answers to "%s" — rename or retire it first', v_clash, pl.label)); end if;

  update akatsuki_places x set retired_at = null, seq = nextval('akatsuki_seq'), updated_at = now()
   where x.user_id = v_uid and x.id = pl.id;
  return query select pl.id, pl.label, pl.class, 'restored'::text;
end $function$;
create or replace function akatsuki_visit_seen(p_device text, p_since timestamptz, p_last_seen timestamptz, p_acc_m int default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then perform akatsuki_fail('42501', 'not_signed_in', 'visit_seen needs a signed-in user'); end if;
  update akatsuki_visits set last_seen_at = greatest(last_seen_at, p_last_seen),
         acc_m = least(coalesce(acc_m, p_acc_m), coalesce(p_acc_m, acc_m)), updated_seq = nextval('akatsuki_seq')
   where user_id = auth.uid() and device = p_device and since = p_since and until is null;
end $$;
-- Match the dated legacy RPC effective browser/service authority.
revoke all on function public.akatsuki_place_here(text,timestamptz,text,text,text,boolean,text),public.akatsuki_place_restore(text,text) from public,anon,authenticated,service_role;
grant execute on function public.akatsuki_place_here(text,timestamptz,text,text,text,boolean,text),public.akatsuki_place_restore(text,text) to authenticated,service_role;
grant execute on function public.akatsuki_visit_seen(text,timestamptz,timestamptz,integer) to authenticated;
