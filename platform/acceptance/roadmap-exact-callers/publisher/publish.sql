create function akatsuki_publish(p jsonb)
returns table (seq bigint, status text, code text, delivery text, reply jsonb)
language plpgsql security invoker as $$
#variable_conflict use_column
declare
  v_from text := p->>'from_app';  v_to text := p->>'to_app';  v_kind text := p->>'kind';
  v_key  text := coalesce(p->>'idempotency_key', v_from || ':' || md5((p->'src_addr')::text || (p->'payload')::text));
  v_schema jsonb;  v_meta jsonb;  v_missing text[];  v_seq bigint;  v_row akatsuki_requests;
begin
  if v_from is null or v_to is null or v_kind is null or p->'src_addr' is null or p->'payload' is null then
    perform akatsuki_fail('AK106','bad_input','publish needs from_app, to_app, kind, src_addr, payload');
  end if;

  perform pg_advisory_xact_lock(hashtext('akatsuki:' || auth.uid()::text || ':' || v_from));

  select v.schema, v.meta into v_schema, v_meta from akatsuki_vocab v
   where v.user_id = auth.uid() and v.ns = 'kind' and v.id = v_kind;
  if not found then perform akatsuki_fail('AK101','unknown_kind', format('unknown kind %s — add it to akatsuki_vocab first', v_kind)); end if;

  select array_agg(x) into v_missing from jsonb_array_elements_text(coalesce(v_schema->'required','[]')) x where not (p->'payload') ? x;
  if v_missing is not null then perform akatsuki_fail('AK102','missing_field', format('%s payload missing required %s', v_kind, v_missing)); end if;

  if not exists (select 1 from akatsuki_apps a where a.user_id = auth.uid() and a.id = v_from and v_kind = any(a.emits)) then
    perform akatsuki_fail('AK103','not_emitter', format('%s does not declare it emits %s', v_from, v_kind)); end if;
  if not exists (select 1 from akatsuki_apps a where a.user_id = auth.uid() and a.id = v_to and v_kind = any(a.accepts)) then
    perform akatsuki_fail('AK104','not_acceptor', format('%s does not declare it accepts %s', v_to, v_kind)); end if;
  if not exists (select 1 from akatsuki_routes rt where rt.user_id = auth.uid() and rt.from_app = v_from and rt.to_app = v_to
                   and rt.kind = v_kind and rt.state <> 'retired') then
    perform akatsuki_fail('AK105','no_route', format('no route %s → %s for %s', v_from, v_to, v_kind)); end if;

  insert into akatsuki_requests (from_app, to_app, kind, src_addr, src_clock, payload, idempotency_key)
  values (v_from, v_to, v_kind, p->'src_addr', p->>'src_clock', p->'payload', v_key)
  on conflict (user_id, idempotency_key) do nothing
  returning akatsuki_requests.seq into v_seq;

  if v_seq is not null then
    seq := v_seq; status := 'pending'; delivery := 'pending'; return next; return;
  end if;

  -- Same key already there.  Failure is skipping — never an abort.
  select * into v_row from akatsuki_requests r where r.user_id = auth.uid() and r.idempotency_key = v_key;
  seq := v_row.seq; delivery := v_row.status; reply := v_row.reply;
  if v_row.reply->>'status' is not null
     and coalesce(v_meta->'closed_statuses','[]'::jsonb) ? (v_row.reply->>'status') then
    status := 'closed';  code := 'AK202';
  else
    status := 'skipped'; code := case when v_row.payload is distinct from p->'payload' then 'AK201' end;
  end if;
  return next;
end $$;
