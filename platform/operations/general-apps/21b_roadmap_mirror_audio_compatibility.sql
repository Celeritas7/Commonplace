-- REVIEW ALTERNATIVE ONLY: RM-A3B / candidate 21B replaces (does not follow) candidate 21.
-- Requires 01/03/09/15/18/19 and exact R019 audio trigger; coordinated cutover only.
-- No hosted execution, admission, cleanup, activation or independent sender attestation.
begin;
set local search_path=pg_catalog,public;
set local lock_timeout='5s';
set local statement_timeout='60s';
lock table public.roadmap_tasks,public.akatsuki_requests,public.akatsuki_links,public.akatsuki_cursors in access exclusive mode;
lock table ga_private.roadmap_control,ga_private.roadmap_mirror_pairs in share mode;
do $$ declare expected record; relation regclass; begin
 if not exists(select from ga_private.roadmap_control where id and not paused) then raise exception 'review Roadmap control';end if;
 for expected in select * from (values
  ('akatsuki_requests','d859af562b848ed64ed6deeaf3900a6b','bdd73d58944c8fa9175cb65555163bad'),
  ('akatsuki_links','e58a695eede985cd1f0ad56c17444446','85a91168f3879ed50aab83c7d32ac69e'),
  ('akatsuki_cursors','14420495a085b480fcfe1dc9450a060a','029578ea1976d38c3982c17a0a0e6d8a')
 ) t(tbl,columns_hash,constraints_hash) loop
  relation:=format('public.%I',expected.tbl)::regclass;
  if not exists(select from pg_class where oid=relation and relkind='r' and relrowsecurity and pg_get_userbyid(relowner)='postgres')
   or (select md5(string_agg(a.attname||':'||format_type(a.atttypid,a.atttypmod)||':'||a.attnotnull::text||':'||coalesce(pg_get_expr(d.adbin,d.adrelid),''),'|' order by a.attnum))
    from pg_attribute a left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum where a.attrelid=relation and a.attnum>0 and not a.attisdropped) is distinct from expected.columns_hash
   or (select md5(string_agg(conname||':'||pg_get_constraintdef(oid)||':'||convalidated,E'\n' order by conname)) from pg_constraint where conrelid=relation) is distinct from expected.constraints_hash
   or (select count(*) from pg_policies where schemaname='public' and tablename=expected.tbl)<>1
   or not exists(select from pg_policies where schemaname='public' and tablename=expected.tbl and cmd='ALL' and roles='{authenticated}'
    and permissive='PERMISSIVE' and qual='(user_id = auth.uid())' and with_check=qual) then raise exception 'review hub protocol baseline: %',expected.tbl;end if;
  -- Require the actual reviewed R019 binding, not arbitrary extra triggers.
  if expected.tbl='akatsuki_requests' then
   if (select count(*) from pg_trigger where tgrelid=relation and not tgisinternal)<>1
    or not exists(select from pg_trigger t join pg_proc p on p.oid=t.tgfoid
     where t.tgrelid=relation and t.tgname='akatsuki_audio_enqueue' and not t.tgisinternal
     and t.tgenabled='O' and t.tgtype=5 and t.tgnargs=0 and t.tgconstraint=0
     and t.tgattr::text='' and t.tgoldtable is null and t.tgnewtable is null
     and replace(pg_get_triggerdef(t.oid,false),'public.','')=
      'CREATE TRIGGER akatsuki_audio_enqueue AFTER INSERT ON akatsuki_requests FOR EACH ROW WHEN ((new.kind = ''audio.wanted''::text)) EXECUTE FUNCTION akatsuki_audio_enqueue()'
     and p.oid=to_regprocedure('public.akatsuki_audio_enqueue()')
     and p.prorettype='trigger'::regtype and p.prokind='f' and p.pronargs=0
     and p.prolang=(select oid from pg_language where lanname='plpgsql')
     and p.prosecdef and p.provolatile='v' and not p.proisstrict and not p.proleakproof
     and pg_get_userbyid(p.proowner)='postgres' and p.proconfig=array['search_path=public, pg_temp']
     and replace(p.prosrc,chr(13),'')=$r019body$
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
end $r019body$)
   then raise exception 'review RM-A3B exact R019 audio trigger';end if;
  elsif exists(select from pg_trigger where tgrelid=relation and not tgisinternal)
  then raise exception 'review hub protocol baseline: %',expected.tbl;end if;
 end loop;
 -- Retain the task baseline from 18/19 and refuse bypassing browser roles.
 relation:='public.roadmap_tasks'::regclass;
 if current_user<>'postgres' or current_setting('server_version_num')::integer/10000<>17
  or not exists(select from pg_class where oid=relation and relkind='r' and relpersistence='p'
   and not relispartition and relrowsecurity and not relforcerowsecurity and pg_get_userbyid(relowner)='postgres')
  or (select md5(string_agg(a.attname||':'||format_type(a.atttypid,a.atttypmod)||':'||a.attnotnull::text||':'||
   coalesce(pg_get_expr(d.adbin,d.adrelid),''),'|' order by a.attnum))
   from pg_attribute a left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum where a.attrelid=relation and a.attnum>0 and not a.attisdropped)
   is distinct from 'eb99159acb9018231039d6f9a56099b8'
  or (select md5(string_agg(conname||':'||pg_get_constraintdef(oid)||':'||convalidated,E'\n' order by conname))
   from pg_constraint where conrelid=relation) is distinct from '7f5547fc577c69982d59b02eebde7def'
  or (select md5(coalesce(string_agg(tgname||':'||pg_get_triggerdef(oid)||':'||tgenabled::text,E'\n' order by tgname),'')) from pg_trigger where tgrelid=relation and not tgisinternal)
   is distinct from '6e5ad134423e598a1d667c79425df4ae'
  or (select count(*) from pg_policies where schemaname='public' and tablename='roadmap_tasks')<>1
  or not exists(select from pg_policies where schemaname='public' and tablename='roadmap_tasks' and cmd='ALL' and roles='{authenticated}'
   and permissive='PERMISSIVE' and qual='(user_id = auth.uid())' and with_check=qual)
  or not exists(select from pg_proc where oid='public.roadmap_set_updated_at()'::regprocedure and not prosecdef
   and pg_get_userbyid(proowner)='postgres' and md5(replace(prosrc,chr(13),''))='9b1889f56258bf9d6554213c05019c76')
  or (select count(*) from pg_roles where rolname in ('anon','authenticated') and not rolsuper and not rolbypassrls
   and not rolcreaterole and not rolcreatedb and not rolreplication and not rolcanlogin)<>2
  or exists(select from pg_auth_members m join pg_roles p on p.oid=m.member where p.rolname in ('anon','authenticated'))
 then raise exception 'review RM-A3B task or browser authority baseline';end if;
 if exists(select from pg_class c where c.oid in ('public.akatsuki_requests'::regclass,'public.akatsuki_links'::regclass,'public.akatsuki_cursors'::regclass)
  and (c.relkind<>'r' or c.relpersistence<>'p' or c.relispartition or c.relforcerowsecurity))
  or exists(select from pg_inherits where inhrelid in ('public.roadmap_tasks'::regclass,'public.akatsuki_requests'::regclass,'public.akatsuki_links'::regclass,'public.akatsuki_cursors'::regclass)
   or inhparent in ('public.roadmap_tasks'::regclass,'public.akatsuki_requests'::regclass,'public.akatsuki_links'::regclass,'public.akatsuki_cursors'::regclass))
  or exists(select from pg_rewrite where ev_class in ('public.roadmap_tasks'::regclass,'public.akatsuki_requests'::regclass,'public.akatsuki_links'::regclass,'public.akatsuki_cursors'::regclass))
 then raise exception 'review RM-A3B protected table routing';end if;

 if not exists(select from pg_proc where oid='public.ga_roadmap_receive_task(jsonb,jsonb,bigint)'::regprocedure and prosecdef and pg_get_userbyid(proowner)='postgres'
  and proconfig=array['search_path=""','TimeZone=UTC'] and md5(replace(prosrc,chr(13),''))='6ef7a17f8bbe57eeb6f349f0f1fb2856') then raise exception 'review candidate 19 receiver';end if;
end $$;


-- Route-wide cutover fence, independent of admission/revocation.
-- INVOKER triggers see direct browser DML as the browser role, reviewed
-- postgres-owned definer DML as postgres. No app header grants authority.
create function ga_private.rm_a3b_legacy_fence() returns trigger
language plpgsql security invoker set search_path='' as $fence$
declare blocked boolean:=false;
begin
 if current_user='postgres' then
  if tg_op='TRUNCATE' then return null;elsif tg_op='DELETE' then return old;else return new;end if;
 end if;
 if tg_op='TRUNCATE' then
  raise exception 'RM-A3B protected table cannot be truncated by a legacy role' using errcode='42501';
 end if;
 if tg_relid='public.roadmap_tasks'::regclass then
  if tg_op<>'INSERT' then blocked:=coalesce(old.tags,'{}')&&array['wf','orphaned','wf-orphan'];end if;
  if tg_op<>'DELETE' then blocked:=blocked or coalesce(new.tags,'{}')&&array['wf','orphaned','wf-orphan'];end if;
 elsif tg_relid='public.akatsuki_links'::regclass then
  -- Link uniqueness excludes kind, so protect both old/new route identities.
  if tg_op<>'INSERT' then blocked:=old.a_app='wf' and old.b_app='rm';end if;
  if tg_op<>'DELETE' then blocked:=blocked or (new.a_app='wf' and new.b_app='rm');end if;
 elsif tg_relid='public.akatsuki_requests'::regclass then
  if tg_op<>'INSERT' then blocked:=old.from_app='wf' and old.to_app='rm' and old.kind='task.upsert';end if;
  if tg_op='UPDATE' then blocked:=blocked or (new.from_app='wf' and new.to_app='rm' and new.kind='task.upsert');end if;
  if tg_op='INSERT' and new.from_app='wf' and new.to_app='rm' and new.kind='task.upsert' then
   blocked:=new.status is distinct from 'pending' or new.reply is not null or new.reply_seq is not null
    or new.delivered_at is not null or new.error is not null or new.attempts is distinct from 0 or new.next_try_at is not null;
  end if;
 else
  raise exception 'RM-A3B unexpected fence relation' using errcode='42501';
 end if;
 if blocked then raise exception 'RM-A3B checked mirror contract required' using errcode='42501';end if;
 if tg_op='DELETE' then return old;end if;
 return new;
end
$fence$;
revoke all on function ga_private.rm_a3b_legacy_fence() from public,anon,authenticated,service_role;
create trigger rm_a3b_legacy_task_fence before insert or update or delete on public.roadmap_tasks
 for each row execute function ga_private.rm_a3b_legacy_fence();
create trigger rm_a3b_legacy_link_fence before insert or update or delete on public.akatsuki_links
 for each row execute function ga_private.rm_a3b_legacy_fence();
create trigger rm_a3b_legacy_event_fence before insert or update or delete on public.akatsuki_requests
 for each row execute function ga_private.rm_a3b_legacy_fence();
-- RLS cannot stop TRUNCATE; keep existing table grants but deny this bypass.
create trigger rm_a3b_task_truncate_fence before truncate on public.roadmap_tasks
 for each statement execute function ga_private.rm_a3b_legacy_fence();
create trigger rm_a3b_link_truncate_fence before truncate on public.akatsuki_links
 for each statement execute function ga_private.rm_a3b_legacy_fence();
create trigger rm_a3b_event_truncate_fence before truncate on public.akatsuki_requests
 for each statement execute function ga_private.rm_a3b_legacy_fence();
create trigger rm_a3b_cursor_truncate_fence before truncate on public.akatsuki_cursors
 for each statement execute function ga_private.rm_a3b_legacy_fence();

-- A preexisting link without its exact reviewed pair holds before RECEIVE.
create function ga_private.rm_a3b_require_existing_pair(p_actor uuid,p_address jsonb) returns void
language plpgsql set search_path='' as $existing_pair$
declare link public.akatsuki_links;pair ga_private.roadmap_mirror_pairs;
begin
 select * into link from public.akatsuki_links where user_id=p_actor and a_app='wf' and a_addr=p_address and b_app='rm' for share;
 if not found then return;end if;
 select * into pair from ga_private.roadmap_mirror_pairs where auth_user_id=p_actor and address_hash=md5(p_address::text) for share;
 if not found or pair.address is distinct from p_address or pair.task_id is null
  or link.kind is distinct from 'task.upsert' or link.b_addr is distinct from jsonb_build_object('id',pair.task_id)
  or link.seq is null or link.seq not between 1 and 9007199254740991
  or link.seq>greatest(pair.last_seq,pair.effect_seq)
 then raise exception 'RM-A3B existing mirror link requires exact pair reconciliation' using errcode='40001';end if;
end $existing_pair$;
revoke all on function ga_private.rm_a3b_require_existing_pair(uuid,jsonb) from public,anon,authenticated,service_role;

-- Empty operator-only gate. Review original hub rows, links and pending receipts
-- before enabling an owner; declarations/headers do not authenticate an app.
create table ga_private.roadmap_hub_access(auth_user_id uuid primary key,enabled boolean not null default false,review_ref text not null check(length(btrim(review_ref))>0));
create table ga_private.roadmap_hub_received(
 auth_user_id uuid not null,seq bigint not null,evidence jsonb not null,received_at timestamptz not null default now(),primary key(auth_user_id,seq)
);
create table ga_private.roadmap_hub_acknowledged(
 auth_user_id uuid not null,seq bigint not null,result jsonb not null,acknowledged_at timestamptz not null default now(),primary key(auth_user_id,seq),
 foreign key(auth_user_id,seq) references ga_private.roadmap_hub_received(auth_user_id,seq)
);
alter table ga_private.roadmap_hub_access enable row level security;
alter table ga_private.roadmap_hub_received enable row level security;
alter table ga_private.roadmap_hub_acknowledged enable row level security;
revoke all on ga_private.roadmap_hub_access,ga_private.roadmap_hub_received,ga_private.roadmap_hub_acknowledged from public,anon,authenticated,service_role;

create function ga_private.roadmap_hub_actor() returns uuid language plpgsql set search_path='' as $$
declare actor uuid:=auth.uid();begin
 perform from ga_private.roadmap_control where id and not paused for share;
 if not found then raise exception 'hub mirror access denied' using errcode='42501';end if;
 perform from auth.users where id=actor and email_confirmed_at is not null and is_anonymous is false and coalesce(auth.jwt()->>'is_anonymous','false')='false' for share;
 if not found then raise exception 'hub mirror access denied' using errcode='42501';end if;
 perform from ga_private.roadmap_mirror_access where auth_user_id=actor and enabled for share;
 if not found then raise exception 'mirror reconciliation required' using errcode='42501';end if;
 perform from ga_private.roadmap_hub_access where auth_user_id=actor and enabled for share;
 if not found then raise exception 'hub protocol review required' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,15015));return actor;
end $$;
create function ga_private.roadmap_hub_event(p_actor uuid,p_seq bigint) returns public.akatsuki_requests language plpgsql set search_path='' as $$
declare event public.akatsuki_requests;begin
 if p_seq is null or p_seq<1 or p_seq>9007199254740991 then raise exception 'invalid hub sequence' using errcode='22023';end if;
 select * into event from public.akatsuki_requests where user_id=p_actor and seq=p_seq for update;
 if not found then raise exception 'hub event unavailable' using errcode='42501';end if;
 if event.from_app<>'wf' or event.to_app<>'rm' or event.kind<>'task.upsert' or event.payload ? 'deleted' then
  raise exception 'unexpected mirror event contract' using errcode='22023';end if;
 if event.status not in ('pending','delivered') or event.reply is not null or event.reply_seq is not null then
  raise exception 'hub event state requires review' using errcode='40001';end if;
 return event;
end $$;
create function ga_private.roadmap_hub_evidence(event public.akatsuki_requests) returns jsonb language sql immutable set search_path='' as $$
 select jsonb_build_object('from_app',event.from_app,'to_app',event.to_app,'kind',event.kind,'src_addr',event.src_addr,
  'src_clock',event.src_clock,'payload',event.payload,'idempotency_key',event.idempotency_key)
$$;
revoke all on function ga_private.roadmap_hub_actor(),ga_private.roadmap_hub_event(uuid,bigint),ga_private.roadmap_hub_evidence(public.akatsuki_requests) from public,anon,authenticated,service_role;

create function public.ga_roadmap_receive_task_event(p_seq bigint) returns jsonb language plpgsql security definer set search_path='' set timezone='UTC' as $$
declare actor uuid:=ga_private.roadmap_hub_actor();event public.akatsuki_requests;prior ga_private.roadmap_hub_received;evidence jsonb;result jsonb;begin
 event:=ga_private.roadmap_hub_event(actor,p_seq);evidence:=ga_private.roadmap_hub_evidence(event);
 select * into prior from ga_private.roadmap_hub_received where auth_user_id=actor and seq=p_seq for update;
 if found then
  if prior.evidence<>evidence then raise exception 'stored hub evidence changed' using errcode='40001';end if;
 elsif event.status<>'pending' then raise exception 'legacy delivered event requires reconciliation' using errcode='40001';end if;
 -- Check the existing authoritative link before the receiver can insert.
 perform ga_private.rm_a3b_require_existing_pair(actor,event.src_addr);
 -- Candidate 19 retains original sequence ordering and prevents resurrection.
 result:=public.ga_roadmap_receive_task(event.src_addr,event.payload,p_seq);
 if prior.seq is null then
  insert into ga_private.roadmap_hub_received(auth_user_id,seq,evidence) values(actor,p_seq,evidence);
  if not found then raise exception 'hub receive receipt not saved' using errcode='40001';end if;
 end if;
 return result||jsonb_build_object('payload',event.payload,'from_app','wf','to_app','rm','kind','task.upsert');
end $$;

-- The browser supplies only the original sequence after it has applied the
-- receive result to its view. Target IDs/addresses and deletion state come from
-- private server receipts and the current owned mirror, never ack parameters.
create function public.ga_roadmap_ack_task_event(p_seq bigint) returns jsonb language plpgsql security definer set search_path='' set timezone='UTC' as $$
declare actor uuid:=ga_private.roadmap_hub_actor();event public.akatsuki_requests;after_event public.akatsuki_requests;
 received ga_private.roadmap_hub_received;applied ga_private.roadmap_mirror_receipts;prior ga_private.roadmap_hub_acknowledged;
 pair ga_private.roadmap_mirror_pairs;link public.akatsuki_links;target public.roadmap_tasks;target_addr jsonb;result jsonb;
 evidence jsonb;outcome text;orphaned boolean;cursor_seq bigint;link_exists boolean;
begin
 event:=ga_private.roadmap_hub_event(actor,p_seq);evidence:=ga_private.roadmap_hub_evidence(event);
 select * into received from ga_private.roadmap_hub_received where auth_user_id=actor and seq=p_seq for share;
 if not found or received.evidence<>evidence then raise exception 'receive original event before acknowledgement' using errcode='40001';end if;
 select * into applied from ga_private.roadmap_mirror_receipts where auth_user_id=actor and seq=p_seq for share;
 if not found or applied.address<>event.src_addr or applied.payload<>event.payload then raise exception 'applied mirror receipt requires review' using errcode='40001';end if;
 select * into prior from ga_private.roadmap_hub_acknowledged where auth_user_id=actor and seq=p_seq;
 if found then
  if event.status<>'delivered' then raise exception 'acknowledged hub state changed' using errcode='40001';end if;
  return prior.result||jsonb_build_object('replayed',true);
 end if;
 if event.status<>'pending' then raise exception 'legacy acknowledgement requires reconciliation' using errcode='40001';end if;
 select * into pair from ga_private.roadmap_mirror_pairs where auth_user_id=actor and address_hash=md5(event.src_addr::text) for update;
 if not found or pair.address<>event.src_addr or pair.last_seq<p_seq then raise exception 'mirror pairing requires review' using errcode='40001';end if;
 if pair.task_id is not null then
  select * into target from public.roadmap_tasks where id=pair.task_id and user_id=actor for share;
  if not found then
   if exists(select from public.roadmap_tasks where id=pair.task_id) then raise exception 'mirror task unavailable' using errcode='42501';end if;
   if not pair.suppressed then raise exception 'reload mirror before acknowledgement' using errcode='40001';end if;
  elsif target.kind<>'task' then raise exception 'mirror target changed' using errcode='40001';end if;
  target_addr:=jsonb_build_object('id',pair.task_id);
 end if;
 select * into link from public.akatsuki_links where user_id=actor and a_app='wf' and a_addr=event.src_addr and b_app='rm' for update;
 link_exists:=found;
 if link_exists and (link.b_addr is distinct from target_addr or link.kind<>'task.upsert' or link.seq is null) then raise exception 'existing hub link requires reconciliation' using errcode='40001';end if;
 orphaned:=pair.source_deleted or pair.suppressed;
 if greatest(pair.last_seq,pair.effect_seq)>p_seq or link_exists and link.seq>p_seq then outcome:='superseded';
 elsif target_addr is null or pair.suppressed and not link_exists then outcome:='unpaired';
 else
  outcome:=case when orphaned then 'orphaned' else 'paired' end;
  if link_exists then
   update public.akatsuki_links set a_clock=event.src_clock,seq=p_seq,source='wf',last_synced_at=now(),
    orphaned_at=case when orphaned then coalesce(link.orphaned_at,now()) else null end
    where id=link.id and user_id=actor;
  else
   insert into public.akatsuki_links(user_id,a_app,a_addr,a_clock,b_app,b_addr,kind,seq,source,orphaned_at)
    values(actor,'wf',event.src_addr,event.src_clock,'rm',target_addr,'task.upsert',p_seq,'wf',case when orphaned then now() else null end)
    on conflict(user_id,a_app,a_addr,b_app) do nothing;
  end if;
  if not found then raise exception 'hub link changed; retry original acknowledgement' using errcode='40001';end if;
 end if;
 update public.akatsuki_requests set status='delivered',delivered_at=now(),next_try_at=null where user_id=actor and seq=p_seq and status='pending' returning * into after_event;
 if not found or after_event.status<>'delivered' or ga_private.roadmap_hub_evidence(after_event)<>evidence then raise exception 'hub acknowledgement not saved' using errcode='40001';end if;
 insert into public.akatsuki_cursors(user_id,app,last_seq) values(actor,'rm',p_seq)
  on conflict(user_id,app) do update set last_seq=greatest(public.akatsuki_cursors.last_seq,excluded.last_seq),updated_at=now() returning last_seq into cursor_seq;
 if not found or cursor_seq<p_seq then raise exception 'hub cursor not saved' using errcode='40001';end if;
 result:=jsonb_build_object('seq',p_seq,'address',event.src_addr,'status','delivered','outcome',outcome,'replayed',false);
 insert into ga_private.roadmap_hub_acknowledged(auth_user_id,seq,result) values(actor,p_seq,result);
 if not found then raise exception 'hub acknowledgement receipt not saved' using errcode='40001';end if;
 return result;
end $$;
-- Retain the old implementation for the checked wrapper; close browser calls to
-- its former caller-supplied payload interface in the same installation window.
revoke all on function public.ga_roadmap_receive_task(jsonb,jsonb,bigint) from public,anon,authenticated,service_role;
revoke all on function public.ga_roadmap_receive_task_event(bigint),public.ga_roadmap_ack_task_event(bigint) from public,anon,authenticated,service_role;
grant execute on function public.ga_roadmap_receive_task_event(bigint),public.ga_roadmap_ack_task_event(bigint) to authenticated;
commit;
