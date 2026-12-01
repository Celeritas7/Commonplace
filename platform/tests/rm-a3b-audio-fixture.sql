-- Exact R019 section B. No real identities, Storage, cron, Edge calls or seeds.
-- Akatsuki fc1e57bbf6d29b8f09909710b27ecbe15ddf677b blob d38a3fbf8e0971df54428cff2744b6de709fb1bb.
create table if not exists akatsuki_audio (
  lang       text not null,
  key        text not null,                        -- keyOf(text)
  text       text not null,                        -- NFC
  kind       text not null default 'word' check (kind in ('letter','word')),
  voice      text not null,
  rate       text not null default '-15%',
  format     text not null default 'audio-24khz-48kbitrate-mono-mp3',
  path       text generated always as (lang || '/' || key || '.mp3') stored,
  v          int  not null default 0,              -- 0 = never made · bumps on every successful make
  status     text not null default 'wanted' check (status in ('wanted','making','ready','failed')),
  attempts   int  not null default 0,
  error      text,
  bytes      int,
  user_id    uuid not null,
  req_seq    bigint,                               -- last request that wanted it (diagnosis only)
  claimed_at timestamptz,
  made_at    timestamptz,
  updated_at timestamptz not null default now(),
  primary key (lang, key)
);
create index if not exists akatsuki_audio_todo on akatsuki_audio (status, updated_at) where status in ('wanted','making');

alter table akatsuki_audio enable row level security;
drop policy if exists akatsuki_audio_read on akatsuki_audio;
create policy akatsuki_audio_read on akatsuki_audio for select to authenticated using (user_id = auth.uid());

-- Enqueue: the request is applied at insert.  Only what differs becomes wanted —
-- same text + voice + rate + format already ready is left alone (no re-spend).
create or replace function akatsuki_audio_enqueue() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_voice text; v_rate text; v_fmt text; v_n int;
begin
  if new.kind <> 'audio.wanted' or new.to_app <> 'tts' then return new; end if;
  v_n := jsonb_array_length(coalesce(new.payload->'items','[]'));
  if v_n > 2000 then perform akatsuki_fail('AK110','too_large', format('audio.wanted has %s items — max 2000 per request', v_n)); end if;

  select coalesce(new.payload->>'voice', vo.schema->'values'->(new.payload->>'lang')->>'default')
    into v_voice from akatsuki_vocab vo where vo.user_id = new.user_id and vo.ns = 'enum' and vo.id = 'tts_voice';
  if v_voice is null then perform akatsuki_fail('AK102','missing_field', format('no voice for lang %s', new.payload->>'lang')); end if;
  v_rate := coalesce(new.payload->>'rate', '-15%');
  v_fmt  := coalesce(new.payload->>'format', 'audio-24khz-48kbitrate-mono-mp3');

  insert into akatsuki_audio as a (lang, key, text, kind, voice, rate, format, user_id, req_seq)
  select new.payload->>'lang', i->>'key', normalize(i->>'text', NFC), coalesce(i->>'kind','word'), v_voice, v_rate, v_fmt, new.user_id, new.seq
    from jsonb_array_elements(new.payload->'items') i
   where coalesce(i->>'key','') <> '' and coalesce(i->>'text','') <> ''
  on conflict (lang, key) do update set
    text = excluded.text, kind = excluded.kind, voice = excluded.voice, rate = excluded.rate, format = excluded.format,
    req_seq = excluded.req_seq, status = 'wanted', attempts = 0, error = null, updated_at = now()
  where a.status = 'failed'
     or (a.text, a.voice, a.rate, a.format) is distinct from (excluded.text, excluded.voice, excluded.rate, excluded.format);

  update akatsuki_requests set status = 'delivered', delivered_at = now() where seq = new.seq;
  return new;
end $$;

drop trigger if exists akatsuki_audio_enqueue on akatsuki_requests;
create trigger akatsuki_audio_enqueue after insert on akatsuki_requests
  for each row when (new.kind = 'audio.wanted') execute function akatsuki_audio_enqueue();

-- Claim: N wanted rows, plus 'making' rows stuck > 10 min.  SKIP LOCKED — two runs never share a clip.
create or replace function akatsuki_audio_claim(p_n int default 20)
returns setof akatsuki_audio
language sql security definer set search_path = public, pg_temp as $$
  update akatsuki_audio a set status = 'making', claimed_at = now(), attempts = a.attempts + 1, updated_at = now()
   where (a.lang, a.key) in (
     select lang, key from akatsuki_audio
      where status = 'wanted' or (status = 'making' and claimed_at < now() - interval '10 minutes')
      order by updated_at limit greatest(1, least(p_n, 200))
      for update skip locked)
  returning a.*;
$$;

-- Done: one call per clip.  ok → ready, v+1.  fail → wanted again, failed after 3 attempts.
create or replace function akatsuki_audio_done(p_lang text, p_key text, p_ok boolean, p_bytes int default null, p_error text default null)
returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_v int;
begin
  update akatsuki_audio set
    status  = case when p_ok then 'ready' when attempts >= 3 then 'failed' else 'wanted' end,
    v       = case when p_ok then v + 1 else v end,
    bytes   = case when p_ok then p_bytes else bytes end,
    made_at = case when p_ok then now() else made_at end,
    error   = case when p_ok then null else left(p_error, 500) end,
    updated_at = now()
  where lang = p_lang and key = p_key and status = 'making'
  returning v into v_v;
  return v_v;
end $$;

-- Index: what a learner reads.  {key: v} for every ready clip of one language.
create or replace function akatsuki_audio_index(p_lang text)
returns jsonb
language sql security definer set search_path = public, pg_temp stable as $$
  select coalesce(jsonb_object_agg(key, v), '{}') from akatsuki_audio where lang = p_lang and status = 'ready';
$$;

-- Settle: recompute the reply for every open request.  Writes (and moves reply_seq)
-- only when the reply actually changed — never publish what did not change.
create or replace function akatsuki_audio_settle()
returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare r record; v_new jsonb; n int := 0;
begin
  for r in
    select q.seq, q.reply, q.payload from akatsuki_requests q
     where q.kind = 'audio.wanted' and q.to_app = 'tts'
       and coalesce(q.reply->>'status','queued') <> 'ready'
  loop
    select jsonb_build_object(
      'total',  count(*),
      'ready',  count(*) filter (where a.status = 'ready'),
      'making', count(*) filter (where a.status in ('wanted','making')),
      'failed', count(*) filter (where a.status = 'failed'),
      'status', case when count(*) filter (where a.status = 'ready') = count(*) then 'ready'
                     when count(*) filter (where a.status in ('wanted','making')) = 0 then 'partial'
                     when count(*) filter (where a.status in ('ready','failed')) = 0
                          and count(*) filter (where a.status = 'making') = 0 then 'queued'
                     else 'making' end)
      into v_new
      from jsonb_array_elements(r.payload->'items') i
      join akatsuki_audio a on a.lang = r.payload->>'lang' and a.key = i->>'key';
    if (r.reply - 'at') is distinct from v_new then
      update akatsuki_requests set reply = v_new || jsonb_build_object('at', now()), reply_seq = nextval('akatsuki_seq')
       where seq = r.seq;
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;

revoke all on function akatsuki_audio_claim(int), akatsuki_audio_done(text,text,boolean,int,text),
                       akatsuki_audio_index(text), akatsuki_audio_settle() from public, anon, authenticated;
grant execute on function akatsuki_audio_claim(int), akatsuki_audio_done(text,text,boolean,int,text),
                          akatsuki_audio_index(text), akatsuki_audio_settle() to service_role;
