-- Disposable synthetic fixture. No hosted rows or identity seeds.
-- Source: Celeritas7/Akatsuki 902a6670676db8ae1cad282cb81f1ad83373038c
-- R009 helper/violation definitions and R026 shred body, copied without changes.
-- Calendar table/own_rows policy match the 2026-11-29 read-only live catalog.
create table public.calendar_app_sukkiri (
 user_id uuid primary key references auth.users(id) on delete cascade,
 payload jsonb not null default '{}'::jsonb,
 updated_at timestamptz not null default now()
);
alter table public.calendar_app_sukkiri enable row level security;
create policy own_rows on public.calendar_app_sukkiri for all to authenticated
 using ((auth.uid())::text = (user_id)::text) with check ((auth.uid())::text = (user_id)::text);


create table if not exists akatsuki_violations (
  seq        bigint primary key default nextval('akatsuki_seq'),
  user_id    uuid not null default auth.uid(),
  at         timestamptz not null default now(),
  actor      text not null,              -- app id, or 'unknown' when unidentified
  table_name text not null,
  path       text not null,              -- the owned path that was written
  owner_app  text not null,              -- who should have written it
  addr       jsonb,                      -- enough to find the row again
  before_val jsonb,
  after_val  jsonb,
  action     text not null               -- 'warned' | 'restored' | 'blocked'
    check (action in ('warned','restored','blocked'))
);

alter table akatsuki_violations enable row level security;
drop policy if exists own_rows on akatsuki_violations;
create policy own_rows on akatsuki_violations for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on akatsuki_violations to authenticated;
revoke all on akatsuki_violations from anon;

create index if not exists akatsuki_violations_recent
  on akatsuki_violations (user_id, at desc);

-- Enforcement mode, one row.  'warn' logs.  'block' also repairs (documents) or
-- raises (foreign writes).  Start warn; promote when the log is quiet.
create table if not exists akatsuki_policy (
  user_id uuid not null default auth.uid(),
  key     text not null,
  value   text not null,
  primary key (user_id, key)
);
alter table akatsuki_policy enable row level security;
drop policy if exists own_rows on akatsuki_policy;
create policy own_rows on akatsuki_policy for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on akatsuki_policy to authenticated;
revoke all on akatsuki_policy from anon;



create or replace function akatsuki_actor() returns text
language sql stable as $$
  select coalesce(
    nullif(current_setting('request.headers', true)::json ->> 'x-akatsuki-app', ''),
    nullif(current_setting('akatsuki.app', true), ''),
    'unknown')
$$;

create or replace function akatsuki_mode(p_user uuid) returns text
language sql stable as $$
  select coalesce((select value from akatsuki_policy
                    where user_id = p_user and key = 'enforcement'), 'warn')
$$;

create or replace function akatsuki_sukkiri_owner_of(p_path text, p_val jsonb)
returns text language sql immutable as $$
  select case
    when p_path in ('away','done','overrides','block','show','wm') then 'cal'
    when p_path = 'garbage' then 'sukkiri'
    when p_path = 'cycles'  then
      case when coalesce(p_val->>'kind','home') = 'digital' then 'cal' else 'sukkiri' end
    else 'cal'
  end
$$;

create or replace function akatsuki_sukkiri_shred() returns trigger
language plpgsql security invoker as $$
declare
  actor text := akatsuki_actor();
  mode  text := akatsuki_mode(new.user_id);
  p     text;
  owner text;
  cur   jsonb;
  inc   jsonb;
  c     jsonb;
  ckey  text;
  rebuilt jsonb;
  noid  int := 0;
begin
  foreach p in array array['away','done','overrides','block','show','wm','garbage'] loop
    owner := akatsuki_sukkiri_owner_of(p, null);
    inc   := new.payload -> p;
    select value into cur from akatsuki_state
      where user_id = new.user_id and doc = 'calapp_sukkiri' and path = p and item_key = '';

    if actor = owner then
      if cur is distinct from inc then
        insert into akatsuki_state (user_id, doc, path, item_key, owner_app, value, updated_by, seq)
        values (new.user_id, 'calapp_sukkiri', p, '', owner, inc, actor, nextval('akatsuki_seq'))
        on conflict (user_id, doc, path, item_key) do update
          set value = excluded.value, updated_by = excluded.updated_by, seq = excluded.seq, updated_at = now();
      end if;
    elsif cur is not null and cur is distinct from inc then
      -- R026: unknown (no header) is logged too; it is never blocked
      insert into akatsuki_violations
        (user_id, actor, table_name, path, owner_app, addr, before_val, after_val, action)
      values (new.user_id, actor, 'calendar_app_sukkiri', p, owner,
              jsonb_build_object('doc','calapp_sukkiri'), cur, inc,
              case when mode = 'block' and actor <> 'unknown' then 'restored' else 'warned' end);
      if mode = 'block' and actor <> 'unknown' then
        new.payload := jsonb_set(new.payload, array[p], cur);
      end if;
    end if;
  end loop;

  if new.payload ? 'cycles' then
    for c in select value from jsonb_array_elements(coalesce(new.payload->'cycles','[]'::jsonb)) loop
      if coalesce(c->>'id', '') = '' then noid := noid + 1; continue; end if;   -- R026: no md5 keys
      ckey  := 'sk_' || (c->>'id');
      owner := akatsuki_sukkiri_owner_of('cycles', c);
      select value into cur from akatsuki_state
        where user_id = new.user_id and doc = 'calapp_sukkiri' and path = 'cycles' and item_key = ckey;

      if actor = owner and cur is distinct from c then
        insert into akatsuki_state (user_id, doc, path, item_key, owner_app, value, updated_by, seq)
        values (new.user_id, 'calapp_sukkiri', 'cycles', ckey, owner, c, actor, nextval('akatsuki_seq'))
        on conflict (user_id, doc, path, item_key) do update
          set value = excluded.value, updated_by = excluded.updated_by, seq = excluded.seq, updated_at = now();
      elsif actor <> owner and cur is not null and cur is distinct from c then
        insert into akatsuki_violations
          (user_id, actor, table_name, path, owner_app, addr, before_val, after_val, action)
        values (new.user_id, actor, 'calendar_app_sukkiri', 'cycles', owner,
                jsonb_build_object('doc','calapp_sukkiri','item_key',ckey), cur, c,
                case when mode = 'block' and actor <> 'unknown' then 'restored' else 'warned' end);
      end if;
    end loop;

    if noid > 0 then
      insert into akatsuki_violations (user_id, actor, table_name, path, owner_app, addr, after_val, action)
      values (new.user_id, actor, 'calendar_app_sukkiri', 'cycles[].id', actor,
              jsonb_build_object('doc','calapp_sukkiri'), jsonb_build_object('cycles_without_id', noid), 'warned');
    end if;

    if mode = 'block' and actor <> 'unknown' then
      select coalesce(jsonb_agg(value order by item_key), '[]'::jsonb) into rebuilt
        from akatsuki_state
       where user_id = new.user_id and doc = 'calapp_sukkiri' and path = 'cycles'
         and deleted_at is null and value is not null;
      if jsonb_array_length(rebuilt) > 0 then
        new.payload := jsonb_set(new.payload, '{cycles}', rebuilt ||
          (select coalesce(jsonb_agg(x), '[]'::jsonb) from jsonb_array_elements(new.payload->'cycles') x
            where coalesce(x->>'id', '') = ''));
      end if;
    end if;
  end if;

  return new;
end $$;

create trigger akatsuki_sukkiri_shred before insert or update on public.calendar_app_sukkiri
 for each row execute function akatsuki_sukkiri_shred();
