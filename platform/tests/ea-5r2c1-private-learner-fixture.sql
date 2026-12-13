-- DISPOSABLE TEST FIXTURE ONLY. Never apply to a hosted database.
-- Separate trusted server roles; no real login, provider, password or Auth JWT.
-- The initial foreign-schema ACLs below are synthetic, NOT a proposed live fix.
create role anon;
create role authenticated;
create role authenticator;
create role service_role;
create role ea_c1_owner nologin noinherit;
create role ea_c1_admission nologin noinherit;
create role ea_c1_delivery nologin noinherit;
create role ea_c1_admin nologin noinherit;

revoke all on schema public from public;
grant usage on schema public to anon,authenticated;
create table public.legacy_records(id integer primary key, note text not null);
insert into public.legacy_records values(1,'SYNTHETIC_INCUMBENT_RECORD');
alter table public.legacy_records enable row level security;
create policy legacy_existing on public.legacy_records to authenticated using(true) with check(true);
grant select,update on public.legacy_records to authenticated;
-- Illustrates a pre-existing PUBLIC routine ACL; schema USAGE matters too.
create function public.legacy_read() returns text language sql security definer
 set search_path=pg_catalog as $$select note from public.legacy_records where id=1$$;
create schema auth;
create table auth.users(id uuid primary key);
insert into auth.users values('00000000-0000-4000-8000-000000000001');
create schema storage;
create table storage.objects(id integer primary key);
insert into storage.objects values(1);

create schema ea_c1 authorization ea_c1_owner;
revoke all on schema ea_c1 from public;
grant usage on schema ea_c1 to ea_c1_admission,ea_c1_delivery,ea_c1_admin;
set role ea_c1_owner;
alter default privileges revoke execute on functions from public;
create table ea_c1.control(singleton boolean primary key check(singleton),open_until timestamptz);
insert into ea_c1.control values(true,null);
create table ea_c1.members(
 id uuid primary key default gen_random_uuid(),
 email text unique not null check(email=lower(btrim(email))),
 subject text unique,
 approval_expires timestamptz not null,
 last_sign_in timestamptz,
 revision integer not null default 1 check(revision>0),
 status text not null default 'pending' check(status in ('pending','suspended','active','revoked')),
 section text check(section='office.excel'),
 check(status='active' or section is null),
 check(status='pending' or subject is not null)
);
create table ea_c1.sessions(
 digest text primary key check(digest~'^[a-f0-9]{64}$'),
 member_id uuid unique not null references ea_c1.members(id),
 expires_at timestamptz not null
);
create table ea_c1.events(
 member_id uuid not null references ea_c1.members(id),
 action text not null,
 revision integer not null,
 recorded_at timestamptz not null default clock_timestamp()
);
alter table ea_c1.control enable row level security;
alter table ea_c1.members enable row level security;
alter table ea_c1.sessions enable row level security;
alter table ea_c1.events enable row level security;
-- No direct table grants/policies for runtime or browser roles.
-- Owner-controlled functions intentionally access their own private tables.
-- Only the separately authenticated admin server may use these functions.
create function ea_c1.prepare_signup(mailbox text) returns uuid
language plpgsql security definer set search_path=pg_catalog as $$
declare target uuid;
begin
 if mailbox is null or length(mailbox)>254 or lower(btrim(mailbox))!~'^[^@[:space:]]+@[^@[:space:]]+$' then
  raise exception 'Invalid mailbox' using errcode='22023';
 end if;
 insert into ea_c1.members(email,approval_expires)
 values(lower(btrim(mailbox)),clock_timestamp()+interval '24 hours') returning id into target;
 insert into ea_c1.events(member_id,action,revision) values(target,'prepared',1);
 return target;
end$$;

-- Only a future trusted server-side OIDC verifier may call this adapter.
-- These are already verified fixture claims, NOT a Google token verifier.
-- Never supply email/subject directly from browser JSON.
create function ea_c1.observe_google(mailbox text,provider_subject text,session_digest text) returns text
language plpgsql security definer set search_path=pg_catalog as $$
declare m ea_c1.members%rowtype; window_end timestamptz;
begin
 if mailbox is null or provider_subject is null or length(provider_subject) not between 1 and 255
    or session_digest is null or session_digest!~'^[a-f0-9]{64}$' then return 'denied'; end if;
 select * into m from ea_c1.members where email=lower(btrim(mailbox)) for update;
 if not found or m.status='revoked' then return 'denied'; end if;
 if m.subject is not null and m.subject<>provider_subject then return 'denied'; end if;
 if m.status='pending' then
  select open_until into window_end from ea_c1.control where singleton for share;
  if window_end is null or window_end<=clock_timestamp() or m.approval_expires<=clock_timestamp() then
   return 'denied';
  end if;
  if m.subject is null then
   update ea_c1.members set subject=provider_subject,revision=revision+1 where id=m.id returning * into m;
   insert into ea_c1.events(member_id,action,revision) values(m.id,'claimed',m.revision);
  end if;
 end if;
 update ea_c1.members set last_sign_in=clock_timestamp() where id=m.id;
 if m.status<>'active' or m.section is distinct from 'office.excel' then return 'unassigned'; end if;
 -- Single delivery session per member; collisions abort without replacing another identity.
 delete from ea_c1.sessions where member_id=m.id;
 insert into ea_c1.sessions(digest,member_id,expires_at)
 values(session_digest,m.id,clock_timestamp()+interval '1 hour');
 return 'ready';
exception when unique_violation then
 return 'denied';
end$$;

create function ea_c1.complete_signup(target uuid,expected_revision integer) returns integer
language plpgsql security definer set search_path=pg_catalog as $$
declare next_revision integer;
begin
 update ea_c1.members set status='suspended',revision=revision+1
 where id=target and revision=expected_revision and status='pending'
   and subject is not null and last_sign_in is not null returning revision into next_revision;
 if not found then raise exception 'Signup conflict' using errcode='40001'; end if;
 insert into ea_c1.events(member_id,action,revision) values(target,'registered',next_revision);
 return next_revision;
end$$;

create function ea_c1.save_access(target uuid,expected_revision integer,next_status text,next_section text) returns integer
language plpgsql security definer set search_path=pg_catalog as $$
declare next_revision integer;
begin
 if next_status is null or next_status not in ('active','suspended','revoked')
   or (next_section is not null and next_section<>'office.excel')
   or (next_status<>'active' and next_section is not null) then
  raise exception 'Invalid learner access' using errcode='22023';
 end if;
 update ea_c1.members set status=next_status,section=next_section,revision=revision+1
 where id=target and revision=expected_revision and status in ('active','suspended')
 returning revision into next_revision;
 if not found then raise exception 'Access conflict' using errcode='40001'; end if;
 delete from ea_c1.sessions where member_id=target;
 insert into ea_c1.events(member_id,action,revision) values(target,'access_saved',next_revision);
 return next_revision;
end$$;

create function ea_c1.directory() returns jsonb language sql stable security definer set search_path=pg_catalog as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'email',email,'status',status,
 'revision',revision,'section',section,'identity_bound',subject is not null,'last_sign_in_at',last_sign_in)
 order by email),'[]'::jsonb) from ea_c1.members
$$;

-- The delivery role receives only a yes/no decision, never identity or table data.
create function ea_c1.check_excel(session_digest text) returns boolean
language sql volatile security definer set search_path=pg_catalog as $$
 select exists(select 1 from ea_c1.sessions s join ea_c1.members m on m.id=s.member_id
  where s.digest=session_digest and s.expires_at>clock_timestamp()
   and m.status='active' and m.section='office.excel')
$$;
create function ea_c1.close_session(session_digest text) returns void
language sql security definer set search_path=pg_catalog as $$
 delete from ea_c1.sessions where digest=session_digest
$$;
revoke all on all functions in schema ea_c1 from public,anon,authenticated,authenticator,service_role;
grant execute on function ea_c1.observe_google(text,text,text) to ea_c1_admission;
grant execute on function ea_c1.check_excel(text),ea_c1.close_session(text) to ea_c1_delivery;
grant execute on function ea_c1.prepare_signup(text),ea_c1.complete_signup(uuid,integer),
 ea_c1.save_access(uuid,integer,text,text),ea_c1.directory() to ea_c1_admin;
reset role;
