-- EA-2 candidate for a NEW, isolated learner-only database, after exactly U1/U2/U3/U6/U8/U9.
-- Never execute against General_apps, Technical, or an existing learner database.
-- No owner, real identity, project configuration or enabled signup is seeded.
begin;
set local search_path=pg_catalog,public;
set local lock_timeout='5s';
set local statement_timeout='30s';
-- Cheap refusal before taking any Auth locks; the full guard repeats it below.
do $early_guard$
begin
 if current_user<>'postgres' or to_regnamespace('ga_private') is not null or exists(select from auth.users)
 or exists(select from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relkind in ('r','p','v','m','f')
   and c.relname not in ('cp_memberships','cp_sections','cp_section_grants','cp_study_state','cp_audit',
     'cp_learning_profiles','cp_profile_groups','cp_profile_group_members','cp_materials','cp_material_versions','cp_material_assignments'))
 then raise exception 'EA-2 refuses an existing or shared database' using errcode='55000';end if;
end $early_guard$;
lock table auth.users,auth.identities,auth.sessions in share row exclusive mode;
do $guard$
declare t record; nonempty boolean;
begin
 if current_user<>'postgres' or to_regnamespace('ga_private') is not null
  or exists(select from auth.users) or exists(select from auth.identities)
  or exists(select from auth.sessions)
  or exists(select from pg_trigger where tgrelid='auth.users'::regclass and not tgisinternal)
  or exists(select from pg_class c join pg_namespace n on n.oid=c.relnamespace
     where n.nspname='public' and c.relkind in ('r','p','v','m','f')
     and c.relname not in ('cp_memberships','cp_sections','cp_section_grants','cp_study_state','cp_audit',
       'cp_learning_profiles','cp_profile_groups','cp_profile_group_members','cp_materials','cp_material_versions','cp_material_assignments'))
  or exists(select from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where n.nspname='public' and p.proname not in ('cp_set_learner','cp_set_section_grant','cp_admin_directory','cp_admin_register','cp_admin_save','cp_admin_profile','cp_admin_save_profile','cp_admin_save_profile_group','cp_admin_material_library','cp_admin_material_detail','cp_admin_material_save','cp_admin_material_copy','cp_admin_material_transition','cp_admin_material_assign','cp_learner_materials','cp_read_material','cp_admin_material_begin_upload','cp_service_material_finish_upload','cp_sync_read','cp_sync_write','cp_offline_snapshot'))
  or (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public')<>21
  or exists(select from storage.objects) or exists(select from storage.buckets where id<>'cp-materials')
  or not exists(select from storage.buckets where id='cp-materials' and not public)
  or not exists(select from public.cp_sections where id='office.excel' and parent_id='office' and kind='section')
  or not exists(select from cp_private.mutation_lock where id)
 then raise exception 'EA-2 requires a fresh isolated six-migration platform' using errcode='55000';end if;
 for t in select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname='public' and c.relkind='r' and c.relname like 'cp\_%' and c.relname<>'cp_sections'
 loop
  execute format('select exists(select from public.%I)',t.relname) into nonempty;
  if nonempty then raise exception 'EA-2 platform is not empty' using errcode='55000';end if;
 end loop;
 -- Fail closed if an existing signup contract or unsupported Auth shape is present.
 if to_regclass('cp_private.signup_control') is not null or to_regclass('cp_private.signup_admissions') is not null
  or to_regprocedure('auth.jwt()') is null
  or to_regprocedure('public.cp_admin_save(uuid,bigint,text,text,text[])') is null
  or to_regprocedure('public.cp_sync_write(uuid,uuid,text,text,text,bigint,uuid,jsonb)') is null
 then raise exception 'EA-2 requires reviewed base contracts' using errcode='55000';end if;
end $guard$;

create table cp_private.signup_control(
 id boolean primary key check(id),enabled boolean not null, enabled_until timestamptz,
 expected_issuer text,
 check(enabled=(enabled_until is not null)),
 check(expected_issuer is null or expected_issuer='http://127.0.0.1:54321/auth/v1'
  or (expected_issuer~'^https://[a-z]{20}\.supabase\.co/auth/v1
create table cp_private.signup_admissions(
 id uuid primary key default gen_random_uuid(),
 email text not null unique check(email=lower(btrim(email)) and length(email) between 3 and 254),
 purpose text not null check(purpose in ('owner','learner')),
 expires_at timestamptz not null,
 created_by uuid references public.cp_memberships(user_id) on delete restrict,
 created_at timestamptz not null default now(),
 revision integer not null default 1,
 revoked_at timestamptz,
 completed_at timestamptz,
 claimed_user_id uuid unique references auth.users(id) on delete restrict deferrable initially deferred,
 claimed_at timestamptz,
 identity_id text,
 provider_subject text,
 check((purpose='owner')=(created_by is null)),
 check((claimed_user_id is null)=(claimed_at is null)),
 check((identity_id is null)=(provider_subject is null)),
 check((completed_at is null)=(identity_id is null)),
 check(completed_at is null or (claimed_user_id is not null and revoked_at is null))
);
create unique index ea_single_owner_request on cp_private.signup_admissions(purpose) where purpose='owner';
alter table cp_private.signup_control enable row level security;
alter table cp_private.signup_admissions enable row level security;
revoke all on cp_private.signup_control,cp_private.signup_admissions from public,anon,authenticated,service_role;

-- Identity data is read from the Auth server's tables, never user_metadata,
-- email submitted by a browser, or a claimed role. Exactly one Google identity.
-- Provider shape and email verification must be proven with real Google at EA-5.
create function cp_private.ea_google_identity(target uuid,mailbox text)
returns table(identity_id text,provider_subject text)
language sql stable security definer set search_path='' as $identity$
 select i.id::text,i.provider_id
 from auth.users u join auth.identities i on i.user_id=u.id
 where u.id=target and u.is_anonymous is false and u.email_confirmed_at is not null
 and u.last_sign_in_at is not null and u.deleted_at is null
 and (u.banned_until is null or u.banned_until<=statement_timestamp())
 and lower(btrim(u.email))=mailbox
 and u.raw_app_meta_data->>'provider'='google'
 and u.raw_app_meta_data->'providers'='["google"]'::jsonb
 and i.provider='google' and length(i.provider_id) between 1 and 512
 and lower(btrim(i.identity_data->>'email'))=mailbox
 and i.identity_data->'email_verified'='true'::jsonb
 and (select count(*) from auth.identities x where x.user_id=u.id)=1
$identity$;
create function cp_private.ea_identity_ok(target uuid) returns boolean
language sql stable security definer set search_path='' as $identity_ok$
 select exists(select from cp_private.signup_admissions a
 cross join lateral cp_private.ea_google_identity(a.claimed_user_id,a.email) i
 where a.claimed_user_id=target and a.completed_at is not null and a.revoked_at is null
 and a.identity_id=i.identity_id and a.provider_subject=i.provider_subject)
$identity_ok$;
create function cp_private.ea_session_ok() returns boolean
language sql stable security definer set search_path='' as $session_ok$
 select exists(select from auth.sessions s cross join cp_private.signup_control c
 where s.user_id=auth.uid() and c.id and c.expected_issuer=auth.jwt()->>'iss'
 and auth.jwt()->>'role'='authenticated' and auth.jwt()->'is_anonymous'='false'::jsonb
 and auth.jwt()->'amr' @> '[{"method":"oauth"}]'::jsonb
 and s.id::text=auth.jwt()->>'session_id'
 and (s.not_after is null or s.not_after>statement_timestamp()))
$session_ok$;
-- Reuse U1 authorization functions; this release deliberately connects ONE leaf.
create or replace function cp_private.is_admin() returns boolean
language sql stable security definer set search_path='' as $admin$
 select cp_private.ea_session_ok() and cp_private.ea_identity_ok(auth.uid())
 and exists(select from public.cp_memberships where user_id=auth.uid() and role='administrator' and status='active')
$admin$;
create or replace function cp_private.can_study(section text) returns boolean
language sql stable security definer set search_path='' as $study$
 select coalesce(section='office.excel',false) and cp_private.ea_session_ok() and cp_private.ea_identity_ok(auth.uid())
 and exists(select from public.cp_memberships m join public.cp_sections s on s.id=section
 where m.user_id=auth.uid() and m.status='active' and s.kind='section'
 and (m.role='administrator' or exists(select from public.cp_section_grants g
  where g.user_id=m.user_id and g.section_id=s.id and g.decision='allow')))
$study$;
create or replace function cp_private.can_see_section(section text) returns boolean
language sql stable security definer set search_path='' as $see$
 select coalesce(section in ('office','office.excel'),false) and
 (cp_private.is_admin() or cp_private.can_study('office.excel'))
$see$;

create function cp_private.ea_self() returns boolean
language sql stable security definer set search_path='' as $self$
 select cp_private.ea_session_ok() and cp_private.ea_identity_ok(auth.uid())
$self$;
alter policy membership_read on public.cp_memberships using
 ((user_id=(select auth.uid()) and cp_private.ea_self()) or cp_private.is_admin());
alter policy grant_read on public.cp_section_grants using
 ((user_id=(select auth.uid()) and cp_private.ea_self()) or cp_private.is_admin());

-- Set the exact reviewed target issuer once, before the first reservation.
-- No project selector from a browser and no assumption that a URL proves isolation.
create function cp_private.ea_configure_issuer(issuer text) returns void
language plpgsql security definer set search_path='' as $issuer$
begin
 update cp_private.mutation_lock set revision=revision+1 where id;
 if issuer is null or exists(select from auth.users) or exists(select from cp_private.signup_admissions)
 then raise exception 'issuer configuration requires unused target' using errcode='55000';end if;
 update cp_private.signup_control set expected_issuer=issuer where id and expected_issuer is null and not enabled;
 if not found then raise exception 'issuer already configured' using errcode='55000';end if;
end $issuer$;

-- Operator-only bounded enrollment window. Preparing requests never opens it.
create function cp_private.ea_set_signup_window(valid_hours integer) returns void
language plpgsql security definer set search_path='' as $window$
begin
 update cp_private.mutation_lock set revision=revision+1 where id;
 if valid_hours is null or valid_hours not between 0 and 24 then raise exception 'invalid signup window' using errcode='22023';end if;
 if valid_hours>0 and not exists(select from public.cp_memberships m where m.role='administrator'
  and cp_private.ea_identity_ok(m.user_id)) then raise exception 'verified owner required' using errcode='55000';end if;
 update cp_private.signup_control set enabled=(valid_hours>0),
  enabled_until=case when valid_hours>0 then clock_timestamp()+make_interval(hours=>valid_hours) end
 where id and expected_issuer is not null;
 if not found then raise exception 'issuer not configured' using errcode='55000';end if;
 insert into public.cp_audit(actor_id,target_id,action,detail)
 select null,a.id,'ea.signup.window',jsonb_build_object('hours',valid_hours)
 from cp_private.signup_admissions a where a.purpose='owner';
end $window$;

-- First owner: a separate, exact, time-bounded OPERATOR reservation. No first-user
-- promotion, no publicly callable bootstrap, no general learner signup window.
create function cp_private.ea_prepare_owner(login_email text,valid_hours integer default 24) returns uuid
language plpgsql security definer set search_path='' as $owner_prepare$
declare normalized text:=lower(btrim(login_email)); result uuid;
begin
 update cp_private.mutation_lock set revision=revision+1 where id;
 if exists(select from public.cp_memberships) or exists(select from auth.users)
  or exists(select from cp_private.signup_admissions)
  or not exists(select from cp_private.signup_control where id and expected_issuer is not null and not enabled)
  then raise exception 'owner setup already started; review separately' using errcode='55000';end if;
 if normalized is null or length(normalized)>254 or normalized!~'^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  or valid_hours is null or valid_hours not between 1 and 24
  then raise exception 'invalid owner request' using errcode='22023';end if;
 insert into cp_private.signup_admissions(email,purpose,expires_at)
 values(normalized,'owner',clock_timestamp()+make_interval(hours=>valid_hours)) returning id into result;
 insert into public.cp_audit(actor_id,target_id,action,detail) values(null,result,'ea.owner.prepare','{}');
 return result;
end $owner_prepare$;

-- Operator can renew only the same unused/claimed owner reservation after expiry.
-- The expected UUID (including NULL before claim) and mailbox are checked.
create function cp_private.ea_renew_owner(admission uuid,expected_revision integer,expected_mailbox text,expected_uuid uuid,valid_hours integer) returns void
language plpgsql security definer set search_path='' as $owner_renew$
declare a cp_private.signup_admissions;
begin
 update cp_private.mutation_lock set revision=revision+1 where id;
 select * into a from cp_private.signup_admissions where id=admission and purpose='owner' for update;
 if not found or a.revision is distinct from expected_revision or a.email is distinct from lower(btrim(expected_mailbox))
  or a.claimed_user_id is distinct from expected_uuid or a.completed_at is not null
  or a.expires_at>clock_timestamp() or a.revoked_at is not null
  or exists(select from public.cp_memberships) or valid_hours is null or valid_hours not between 1 and 24
  or exists(select from auth.users where id is distinct from a.claimed_user_id)
  or (a.claimed_user_id is not null and not exists(select from auth.users where id=a.claimed_user_id and lower(btrim(email))=a.email))
 then raise exception 'owner recovery requires exact unused or same claimed identity' using errcode='55000';end if;
 update cp_private.signup_admissions set expires_at=clock_timestamp()+make_interval(hours=>valid_hours),revision=revision+1 where id=admission;
 insert into public.cp_audit(actor_id,target_id,action,detail) values(null,admission,'ea.owner.renew',jsonb_build_object('previous_revision',expected_revision));
end $owner_renew$;

-- The only creation path: transactional BEFORE INSERT on the isolated Auth table.
-- Supabase Auth is the trusted producer of raw_app_meta_data; Google identity
-- rows are created later, so final identity verification is NOT done here.
-- The deferred FK makes the exact UUID reservation atomic with Auth insertion.
create function cp_private.ea_claim_signup() returns trigger
language plpgsql security definer set search_path='' as $claim$
declare a cp_private.signup_admissions; gate boolean; claim_time timestamptz;
begin
 if new.is_anonymous is distinct from false or new.email is null
  or new.raw_app_meta_data->>'provider' is distinct from 'google'
  or new.raw_app_meta_data->'providers' is distinct from '["google"]'::jsonb
  then raise exception 'This account is not approved for signup' using errcode='42501';end if;
 select enabled and enabled_until>clock_timestamp() into gate from cp_private.signup_control where id and expected_issuer is not null for share;
 if not found then raise exception 'This account is not approved for signup' using errcode='42501';end if;
 select * into a from cp_private.signup_admissions where email=lower(btrim(new.email)) for update;
 claim_time:=clock_timestamp();
 if a.id is null or a.claimed_user_id is not null or a.completed_at is not null or a.revoked_at is not null
  or a.expires_at<=claim_time or (a.purpose='learner' and gate is distinct from true)
  or (a.purpose='owner' and exists(select from public.cp_memberships where role='administrator'))
  or exists(select from auth.users u where lower(btrim(u.email))=a.email)
  then raise exception 'This account is not approved for signup' using errcode='42501';end if;
 update cp_private.signup_admissions set claimed_user_id=new.id,claimed_at=claim_time,revision=revision+1 where id=a.id;
 return new;
end $claim$;
create trigger ea_claim_signup before insert on auth.users for each row execute function cp_private.ea_claim_signup();

-- Guard both legacy CP setters and future callers: no alternate member insert,
-- no activation after mailbox/provider drift, no role/UUID reassignment.
create function cp_private.ea_membership_guard() returns trigger
language plpgsql security definer set search_path='' as $member_guard$
begin
 if tg_op='UPDATE' and (new.user_id is distinct from old.user_id or new.role is distinct from old.role)
 then raise exception 'membership identity is immutable' using errcode='42501';end if;
 if tg_op='INSERT' then
  if not exists(select from cp_private.signup_admissions a where a.claimed_user_id=new.user_id
   and a.completed_at is not null and a.purpose=case when new.role='administrator' then 'owner' else 'learner' end)
   or not cp_private.ea_identity_ok(new.user_id)
   or (new.role='learner' and new.status<>'suspended')
  then raise exception 'complete the verified signup request' using errcode='CP001';end if;
 end if;
 if new.status='active' and not cp_private.ea_identity_ok(new.user_id)
 then raise exception 'verified original identity required' using errcode='42501';end if;
 return new;
end $member_guard$;
create trigger ea_membership_guard before insert or update on public.cp_memberships for each row execute function cp_private.ea_membership_guard();
create function cp_private.ea_grant_guard() returns trigger
language plpgsql security definer set search_path='' as $grant_guard$
begin
 if new.section_id<>'office.excel' or not exists(select from public.cp_memberships m where m.user_id=new.user_id and m.role='learner')
 then raise exception 'only the connected Excel leaf is available' using errcode='22023';end if;
 return new;
end $grant_guard$;
create trigger ea_grant_guard before insert or update on public.cp_section_grants for each row execute function cp_private.ea_grant_guard();

-- Bind the verified owner or learner to the original UUID and Google identity.
-- The Auth row is locked through registration; any later identity drift denies use.
create function cp_private.ea_bind_admission(admission uuid,expected_revision integer,expected_purpose text) returns uuid
language plpgsql security definer set search_path='' as $bind$
declare a cp_private.signup_admissions; i record;
begin
 select * into a from cp_private.signup_admissions where id=admission for update;
 if not found or a.revision is distinct from expected_revision then raise exception 'reload signup request' using errcode='40001';end if;
 if a.purpose is distinct from expected_purpose or a.completed_at is not null or a.revoked_at is not null
  or a.expires_at<=clock_timestamp() or a.claimed_user_id is null
  or exists(select from public.cp_memberships where user_id=a.claimed_user_id)
 then raise exception 'admission not open for completion' using errcode='22023';end if;
 perform 1 from auth.users where id=a.claimed_user_id for share;
 perform 1 from auth.identities where user_id=a.claimed_user_id for share;
 select * into i from cp_private.ea_google_identity(a.claimed_user_id,a.email);
 if not found then raise exception 'verified original Google identity required' using errcode='22023';end if;
 update cp_private.signup_admissions set identity_id=i.identity_id,provider_subject=i.provider_subject,
 completed_at=clock_timestamp(),revision=revision+1 where id=admission;
 return a.claimed_user_id;
end $bind$;
create function cp_private.ea_complete_owner(admission uuid,expected_revision integer,expected_owner uuid) returns uuid
language plpgsql security definer set search_path='' as $owner_complete$
declare target uuid;
begin
 update cp_private.mutation_lock set revision=revision+1 where id;
 if exists(select from public.cp_memberships) then raise exception 'owner already bootstrapped' using errcode='55000';end if;
 target:=cp_private.ea_bind_admission(admission,expected_revision,'owner');
 if target is distinct from expected_owner then raise exception 'owner identity mismatch' using errcode='22023';end if;
 perform cp_private.bootstrap_owner(target);
 return target;
end $owner_complete$;

-- Reuse U9 admin mutation serialization, access revisions and audit. The old
-- generic direct setter is now INTERNAL; admin_save still calls it.
-- Existing inactive records can be suspended/revoked even after identity drift.
create or replace function public.cp_set_learner(target uuid,new_status text,new_name text) returns void
language plpgsql security definer set search_path='' as $setter$
begin
 update cp_private.mutation_lock set revision=revision+1 where id;
 if not cp_private.is_admin() then raise exception 'administrator required' using errcode='42501';end if;
 if exists(select from public.cp_memberships where user_id=target and role='administrator')
 then raise exception 'designated owner cannot be changed' using errcode='42501';end if;
 update public.cp_memberships set status=new_status,display_name=new_name where user_id=target and role='learner';
 if not found then
  insert into public.cp_memberships(user_id,role,status,display_name) values(target,'learner',new_status,new_name);
 end if;
 insert into public.cp_audit(actor_id,target_id,action,detail)
 values(auth.uid(),target,'learner.set',jsonb_build_object('status',new_status));
end $setter$;
create or replace function public.cp_admin_register(login_email text,learner_name text) returns uuid
language plpgsql security definer set search_path='' as $register$
begin
 if not cp_private.is_admin() then raise exception 'administrator required' using errcode='42501';end if;
 raise exception 'complete the verified signup request' using errcode='CP001';
end $register$;

-- Preserve the existing Admin Studio API signatures. No separate role registry.
create function public.cp_admin_prepare_signup(login_email text,valid_hours integer default 24) returns uuid
language plpgsql security definer set search_path='' as $prepare$
declare normalized text:=lower(btrim(login_email)); result uuid;
begin
 perform cp_private.material_admin_lock();
 if normalized is null or length(normalized)>254 or normalized!~'^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  or valid_hours is null or valid_hours not between 1 and 168 then raise exception 'invalid signup request' using errcode='22023';end if;
 if exists(select from auth.users where lower(btrim(email))=normalized) then raise exception 'account already exists; review its identity' using errcode='22023';end if;
 insert into cp_private.signup_admissions(email,purpose,expires_at,created_by)
 values(normalized,'learner',clock_timestamp()+make_interval(hours=>valid_hours),auth.uid())
 on conflict(email) do nothing returning id into result;
 if result is null then raise exception 'review existing admission' using errcode='40001';end if;
 insert into public.cp_audit(actor_id,target_id,action,detail) values(auth.uid(),result,'signup.prepare',jsonb_build_object('valid_hours',valid_hours));
 return result;
end $prepare$;
create function public.cp_admin_review_signup(admission uuid,expected_revision integer,decision text,valid_hours integer default 24) returns void
language plpgsql security definer set search_path='' as $review$
declare a cp_private.signup_admissions; t timestamptz;
begin
 perform cp_private.material_admin_lock();
 select * into a from cp_private.signup_admissions where id=admission and purpose='learner' for update;
 if not found or a.revision is distinct from expected_revision then raise exception 'reload signup request' using errcode='40001';end if;
 t:=clock_timestamp();
 if a.completed_at is not null then raise exception 'admission already closed; edit membership' using errcode='22023';end if;
 case decision
 when 'withdraw' then
  if a.revoked_at is not null then raise exception 'already withdrawn' using errcode='22023';end if;
  update cp_private.signup_admissions set revoked_at=t,revision=revision+1 where id=admission;
 when 'renew' then
  if valid_hours is null or valid_hours not between 1 and 168 then raise exception 'invalid expiry' using errcode='22023';end if;
  if exists(select from auth.users where lower(btrim(email))=a.email and id is distinct from a.claimed_user_id)
   or (a.claimed_user_id is not null and not exists(select from auth.users where id=a.claimed_user_id and lower(btrim(email))=a.email))
  then raise exception 'identity conflict requires review' using errcode='22023';end if;
  update cp_private.signup_admissions set revoked_at=null,expires_at=t+make_interval(hours=>valid_hours),revision=revision+1 where id=admission;
 else raise exception 'unknown signup decision' using errcode='22023';
 end case;
 insert into public.cp_audit(actor_id,target_id,action,detail) values(auth.uid(),admission,'signup.'||decision,jsonb_build_object('previous_revision',a.revision));
end $review$;
create function public.cp_admin_complete_signup(admission uuid,expected_revision integer,learner_name text) returns uuid
language plpgsql security definer set search_path='' as $complete$
declare target uuid;
begin
 perform cp_private.material_admin_lock();
 target:=cp_private.ea_bind_admission(admission,expected_revision,'learner');
 perform public.cp_set_learner(target,'suspended',learner_name);
 insert into public.cp_audit(actor_id,target_id,action,detail) values(auth.uid(),admission,'signup.complete',jsonb_build_object('previous_revision',expected_revision));
 return target;
end $complete$;
create function public.cp_admin_signup_status() returns jsonb
language plpgsql stable security definer set search_path='' as $status$
declare gate boolean;
begin
 if not cp_private.is_admin() then raise exception 'administrator required' using errcode='42501';end if;
 select enabled and coalesce(enabled_until>statement_timestamp(),false) into gate from cp_private.signup_control where id and expected_issuer is not null;
 return jsonb_build_object('status',case when gate then 'enabled' when gate=false then 'paused' else 'unavailable' end);
end $status$;
create function public.cp_admin_signup_directory() returns jsonb
language plpgsql stable security definer set search_path='' as $signup_directory$
begin
 if not cp_private.is_admin() then raise exception 'administrator required' using errcode='42501';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'email',a.email,'expires_at',a.expires_at,
  'revision',a.revision,'claimed_user_id',a.claimed_user_id,'last_sign_in_at',u.last_sign_in_at,
  'identity_verified',case when a.completed_at is not null then cp_private.ea_identity_ok(a.claimed_user_id)
    else exists(select from cp_private.ea_google_identity(a.claimed_user_id,a.email)) end,
  'state',case when a.completed_at is not null then 'completed'
   when a.revoked_at is not null then 'withdrawn' when a.expires_at<=statement_timestamp() then 'expired'
   when a.claimed_user_id is null then 'pending'
   when lower(btrim(u.email)) is distinct from a.email then 'identity_changed'
   when not exists(select from cp_private.ea_google_identity(a.claimed_user_id,a.email)) then 'awaiting_confirmation'
   else 'verified' end) order by a.created_at desc,a.id)
  from cp_private.signup_admissions a left join auth.users u on u.id=a.claimed_user_id where a.purpose='learner'),'[]'::jsonb);
end $signup_directory$;
create or replace function public.cp_admin_directory() returns jsonb
language plpgsql stable security definer set search_path='' as $directory$
begin
 if not cp_private.is_admin() then raise exception 'administrator required' using errcode='42501';end if;
 return jsonb_build_object('mode','excel-online-v1',
  'members',coalesce((select jsonb_agg(jsonb_build_object('user_id',m.user_id,'email',u.email,'display_name',m.display_name,
   'role',m.role,'status',m.status,'revision',m.access_revision::text,'last_sign_in_at',u.last_sign_in_at,
   'identity_verified',cp_private.ea_identity_ok(m.user_id),
   'allowed',coalesce((select jsonb_agg(g.section_id order by g.section_id) from public.cp_section_grants g
    where g.user_id=m.user_id and g.decision='allow'),'[]'::jsonb)) order by m.user_id)
   from public.cp_memberships m join auth.users u on u.id=m.user_id),'[]'::jsonb),
  'sections',(select jsonb_agg(to_jsonb(s) order by s.id) from public.cp_sections s where s.id in ('office','office.excel')));
end $directory$;

-- Only an authorized current session returns a workspace role/section.
-- Login UI and the future EA-3 gateway both use this minimal authoritative RPC.
create function public.cp_ea_access() returns jsonb
language sql stable security definer set search_path='' as $access$
 select coalesce((select jsonb_build_object('state','ready','user_id',m.user_id,'role',m.role,'section','office.excel')
 from public.cp_memberships m where m.user_id=auth.uid() and cp_private.can_study('office.excel')),'{"state":"unassigned"}'::jsonb)
$access$;

-- Clean-project capability closure. The exact base is separately pinned and
-- reviewed. No unused profile, materials, sync, lease, direct writes, or service
-- upload RPC is callable by browser roles, including the administrator.
revoke all on all tables in schema public from public,anon,authenticated,service_role;
revoke all on all sequences in schema public from public,anon,authenticated,service_role;
revoke all on all functions in schema public from public,anon,authenticated,service_role;
revoke all on all tables in schema cp_private from public,anon,authenticated,service_role;
revoke all on all functions in schema cp_private from public,anon,authenticated,service_role;
grant select on public.cp_memberships,public.cp_sections,public.cp_section_grants to authenticated;
grant usage on schema cp_private to authenticated;
grant execute on function cp_private.is_admin(),cp_private.can_study(text),cp_private.can_see_section(text),cp_private.ea_self() to authenticated;
grant execute on function public.cp_admin_directory(),public.cp_admin_register(text,text),
 public.cp_admin_save(uuid,bigint,text,text,text[]),public.cp_admin_prepare_signup(text,integer),
 public.cp_admin_review_signup(uuid,integer,text,integer),public.cp_admin_complete_signup(uuid,integer,text),
 public.cp_admin_signup_status(),public.cp_admin_signup_directory(),public.cp_ea_access() to authenticated;
-- The pilot serves no Storage content. Retain the empty private U6 bucket;
-- restrict all browser objects/buckets, including if another policy is added.
create policy ea_no_storage_objects on storage.objects as restrictive for all to anon,authenticated using(false) with check(false);
create policy ea_no_storage_buckets on storage.buckets as restrictive for all to anon,authenticated using(false) with check(false);
revoke all on storage.objects,storage.buckets from public,anon,authenticated;

-- Verify effective privileges, including inherited/column grants. Abort the
-- entire transaction if the actual target has unexpected privileges.
do $acl$
declare t record; actor text;
begin
 for actor in select unnest(array['anon','authenticated','service_role']) loop
  for t in select c.oid,c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname in ('public','cp_private') and c.relkind in ('r','p','v','m','f')
  loop
   if has_table_privilege(actor,t.oid,'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    or has_any_column_privilege(actor,t.oid,'INSERT,UPDATE,REFERENCES')
    or ((actor<>'authenticated' or t.relname not in ('cp_memberships','cp_sections','cp_section_grants'))
      and (has_table_privilege(actor,t.oid,'SELECT') or has_any_column_privilege(actor,t.oid,'SELECT')))
   then raise exception 'EA-2 effective table privilege drift' using errcode='55000';end if;
  end loop;
  for t in select p.oid,p.proname,n.nspname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where n.nspname in ('public','cp_private')
  loop
   if has_function_privilege(actor,t.oid,'EXECUTE') and not(actor='authenticated' and (
    (t.nspname='public' and t.proname in ('cp_admin_directory','cp_admin_register','cp_admin_save','cp_admin_prepare_signup',
     'cp_admin_review_signup','cp_admin_complete_signup','cp_admin_signup_status','cp_admin_signup_directory','cp_ea_access'))
    or (t.nspname='cp_private' and t.proname in ('is_admin','can_study','can_see_section','ea_self'))))
   then raise exception 'EA-2 effective routine privilege drift' using errcode='55000';end if;
  end loop;
 end loop;
end $acl$;
commit;

  and expected_issuer not in ('https://wylxvmkcrexwfpjpbhyy.supabase.co/auth/v1','https://ulgrfumbwjovbjzjiems.supabase.co/auth/v1')))
);
insert into cp_private.signup_control(id,enabled) values(true,false);
create table cp_private.signup_admissions(
 id uuid primary key default gen_random_uuid(),
 email text not null unique check(email=lower(btrim(email)) and length(email) between 3 and 254),
 purpose text not null check(purpose in ('owner','learner')),
 expires_at timestamptz not null,
 created_by uuid references public.cp_memberships(user_id) on delete restrict,
 created_at timestamptz not null default now(),
 revision integer not null default 1,
 revoked_at timestamptz,
 completed_at timestamptz,
 claimed_user_id uuid unique references auth.users(id) on delete restrict deferrable initially deferred,
 claimed_at timestamptz,
 identity_id text,
 provider_subject text,
 check((purpose='owner')=(created_by is null)),
 check((claimed_user_id is null)=(claimed_at is null)),
 check((identity_id is null)=(provider_subject is null)),
 check((completed_at is null)=(identity_id is null)),
 check(completed_at is null or (claimed_user_id is not null and revoked_at is null))
);
create unique index ea_single_owner_request on cp_private.signup_admissions(purpose) where purpose='owner';
alter table cp_private.signup_control enable row level security;
alter table cp_private.signup_admissions enable row level security;
revoke all on cp_private.signup_control,cp_private.signup_admissions from public,anon,authenticated,service_role;

-- Identity data is read from the Auth server's tables, never user_metadata,
-- email submitted by a browser, or a claimed role. Exactly one Google identity.
-- Provider shape and email verification must be proven with real Google at EA-5.
create function cp_private.ea_google_identity(target uuid,mailbox text)
returns table(identity_id text,provider_subject text)
language sql stable security definer set search_path='' as $identity$
 select i.id::text,i.provider_id
 from auth.users u join auth.identities i on i.user_id=u.id
 where u.id=target and u.is_anonymous is false and u.email_confirmed_at is not null
 and u.last_sign_in_at is not null and u.deleted_at is null
 and (u.banned_until is null or u.banned_until<=statement_timestamp())
 and lower(btrim(u.email))=mailbox
 and u.raw_app_meta_data->>'provider'='google'
 and u.raw_app_meta_data->'providers'='["google"]'::jsonb
 and i.provider='google' and length(i.provider_id) between 1 and 512
 and lower(btrim(i.identity_data->>'email'))=mailbox
 and i.identity_data->'email_verified'='true'::jsonb
 and (select count(*) from auth.identities x where x.user_id=u.id)=1
$identity$;
create function cp_private.ea_identity_ok(target uuid) returns boolean
language sql stable security definer set search_path='' as $identity_ok$
 select exists(select from cp_private.signup_admissions a
 cross join lateral cp_private.ea_google_identity(a.claimed_user_id,a.email) i
 where a.claimed_user_id=target and a.completed_at is not null and a.revoked_at is null
 and a.identity_id=i.identity_id and a.provider_subject=i.provider_subject)
$identity_ok$;
create function cp_private.ea_session_ok() returns boolean
language sql stable security definer set search_path='' as $session_ok$
 select exists(select from auth.sessions s where s.user_id=auth.uid()
 and s.id::text=auth.jwt()->>'session_id'
 and (s.not_after is null or s.not_after>statement_timestamp()))
$session_ok$;
-- Reuse U1 authorization functions; this release deliberately connects ONE leaf.
create or replace function cp_private.is_admin() returns boolean
language sql stable security definer set search_path='' as $admin$
 select cp_private.ea_session_ok() and cp_private.ea_identity_ok(auth.uid())
 and exists(select from public.cp_memberships where user_id=auth.uid() and role='administrator' and status='active')
$admin$;
create or replace function cp_private.can_study(section text) returns boolean
language sql stable security definer set search_path='' as $study$
 select coalesce(section='office.excel',false) and cp_private.ea_session_ok() and cp_private.ea_identity_ok(auth.uid())
 and exists(select from public.cp_memberships m join public.cp_sections s on s.id=section
 where m.user_id=auth.uid() and m.status='active' and s.kind='section'
 and (m.role='administrator' or exists(select from public.cp_section_grants g
  where g.user_id=m.user_id and g.section_id=s.id and g.decision='allow')))
$study$;
create or replace function cp_private.can_see_section(section text) returns boolean
language sql stable security definer set search_path='' as $see$
 select coalesce(section in ('office','office.excel'),false) and
 (cp_private.is_admin() or cp_private.can_study('office.excel'))
$see$;

-- First owner: a separate, exact, time-bounded OPERATOR reservation. No first-user
-- promotion, no publicly callable bootstrap, no general learner signup window.
create function cp_private.ea_prepare_owner(login_email text,valid_hours integer default 24) returns uuid
language plpgsql security definer set search_path='' as $owner_prepare$
declare normalized text:=lower(btrim(login_email)); result uuid;
begin
 update cp_private.mutation_lock set revision=revision+1 where id;
 if exists(select from public.cp_memberships) or exists(select from auth.users)
  or exists(select from cp_private.signup_admissions)
  then raise exception 'owner setup already started; review separately' using errcode='55000';end if;
 if normalized is null or length(normalized)>254 or normalized!~'^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  or valid_hours is null or valid_hours not between 1 and 24
  then raise exception 'invalid owner request' using errcode='22023';end if;
 insert into cp_private.signup_admissions(email,purpose,expires_at)
 values(normalized,'owner',clock_timestamp()+make_interval(hours=>valid_hours)) returning id into result;
 insert into public.cp_audit(actor_id,target_id,action,detail) values(null,result,'ea.owner.prepare','{}');
 return result;
end $owner_prepare$;

-- The only creation path: transactional BEFORE INSERT on the isolated Auth table.
-- Supabase Auth is the trusted producer of raw_app_meta_data; Google identity
-- rows are created later, so final identity verification is NOT done here.
-- The deferred FK makes the exact UUID reservation atomic with Auth insertion.
create function cp_private.ea_claim_signup() returns trigger
language plpgsql security definer set search_path='' as $claim$
declare a cp_private.signup_admissions; gate boolean; claim_time timestamptz;
begin
 if new.is_anonymous is distinct from false or new.email is null
  or new.raw_app_meta_data->>'provider' is distinct from 'google'
  or new.raw_app_meta_data->'providers' is distinct from '["google"]'::jsonb
  then raise exception 'This account is not approved for signup' using errcode='42501';end if;
 select enabled into gate from cp_private.signup_control where id for share;
 if not found then raise exception 'This account is not approved for signup' using errcode='42501';end if;
 select * into a from cp_private.signup_admissions where email=lower(btrim(new.email)) for update;
 claim_time:=clock_timestamp();
 if a.id is null or a.claimed_user_id is not null or a.completed_at is not null or a.revoked_at is not null
  or a.expires_at<=claim_time or (a.purpose='learner' and gate is distinct from true)
  or (a.purpose='owner' and exists(select from public.cp_memberships where role='administrator'))
  or exists(select from auth.users u where lower(btrim(u.email))=a.email)
  then raise exception 'This account is not approved for signup' using errcode='42501';end if;
 update cp_private.signup_admissions set claimed_user_id=new.id,claimed_at=claim_time,revision=revision+1 where id=a.id;
 return new;
end $claim$;
create trigger ea_claim_signup before insert on auth.users for each row execute function cp_private.ea_claim_signup();

-- Guard both legacy CP setters and future callers: no alternate member insert,
-- no activation after mailbox/provider drift, no role/UUID reassignment.
create function cp_private.ea_membership_guard() returns trigger
language plpgsql security definer set search_path='' as $member_guard$
begin
 if tg_op='UPDATE' and (new.user_id is distinct from old.user_id or new.role is distinct from old.role)
 then raise exception 'membership identity is immutable' using errcode='42501';end if;
 if tg_op='INSERT' then
  if not exists(select from cp_private.signup_admissions a where a.claimed_user_id=new.user_id
   and a.completed_at is not null and a.purpose=case when new.role='administrator' then 'owner' else 'learner' end)
   or not cp_private.ea_identity_ok(new.user_id)
   or (new.role='learner' and new.status<>'suspended')
  then raise exception 'complete the verified signup request' using errcode='CP001';end if;
 end if;
 if new.status='active' and not cp_private.ea_identity_ok(new.user_id)
 then raise exception 'verified original identity required' using errcode='42501';end if;
 return new;
end $member_guard$;
create trigger ea_membership_guard before insert or update on public.cp_memberships for each row execute function cp_private.ea_membership_guard();
create function cp_private.ea_grant_guard() returns trigger
language plpgsql security definer set search_path='' as $grant_guard$
begin
 if new.section_id<>'office.excel' or not exists(select from public.cp_memberships m where m.user_id=new.user_id and m.role='learner')
 then raise exception 'only the connected Excel leaf is available' using errcode='22023';end if;
 return new;
end $grant_guard$;
create trigger ea_grant_guard before insert or update on public.cp_section_grants for each row execute function cp_private.ea_grant_guard();

-- Bind the verified owner or learner to the original UUID and Google identity.
-- The Auth row is locked through registration; any later identity drift denies use.
create function cp_private.ea_bind_admission(admission uuid,expected_revision integer,expected_purpose text) returns uuid
language plpgsql security definer set search_path='' as $bind$
declare a cp_private.signup_admissions; i record;
begin
 select * into a from cp_private.signup_admissions where id=admission for update;
 if not found or a.revision is distinct from expected_revision then raise exception 'reload signup request' using errcode='40001';end if;
 if a.purpose is distinct from expected_purpose or a.completed_at is not null or a.revoked_at is not null
  or a.expires_at<=clock_timestamp() or a.claimed_user_id is null
  or exists(select from public.cp_memberships where user_id=a.claimed_user_id)
 then raise exception 'admission not open for completion' using errcode='22023';end if;
 perform 1 from auth.users where id=a.claimed_user_id for share;
 perform 1 from auth.identities where user_id=a.claimed_user_id for share;
 select * into i from cp_private.ea_google_identity(a.claimed_user_id,a.email);
 if not found then raise exception 'verified original Google identity required' using errcode='22023';end if;
 update cp_private.signup_admissions set identity_id=i.identity_id,provider_subject=i.provider_subject,
 completed_at=clock_timestamp(),revision=revision+1 where id=admission;
 return a.claimed_user_id;
end $bind$;
create function cp_private.ea_complete_owner(admission uuid,expected_revision integer,expected_owner uuid) returns uuid
language plpgsql security definer set search_path='' as $owner_complete$
declare target uuid;
begin
 update cp_private.mutation_lock set revision=revision+1 where id;
 if exists(select from public.cp_memberships) then raise exception 'owner already bootstrapped' using errcode='55000';end if;
 target:=cp_private.ea_bind_admission(admission,expected_revision,'owner');
 if target is distinct from expected_owner then raise exception 'owner identity mismatch' using errcode='22023';end if;
 perform cp_private.bootstrap_owner(target);
 return target;
end $owner_complete$;

-- Reuse U9 admin mutation serialization, access revisions and audit. The old
-- generic direct setter is now INTERNAL; admin_save still calls it.
-- Existing inactive records can be suspended/revoked even after identity drift.
create or replace function public.cp_set_learner(target uuid,new_status text,new_name text) returns void
language plpgsql security definer set search_path='' as $setter$
begin
 update cp_private.mutation_lock set revision=revision+1 where id;
 if not cp_private.is_admin() then raise exception 'administrator required' using errcode='42501';end if;
 if exists(select from public.cp_memberships where user_id=target and role='administrator')
 then raise exception 'designated owner cannot be changed' using errcode='42501';end if;
 update public.cp_memberships set status=new_status,display_name=new_name where user_id=target and role='learner';
 if not found then
  insert into public.cp_memberships(user_id,role,status,display_name) values(target,'learner',new_status,new_name);
 end if;
 insert into public.cp_audit(actor_id,target_id,action,detail)
 values(auth.uid(),target,'learner.set',jsonb_build_object('status',new_status));
end $setter$;
create or replace function public.cp_admin_register(login_email text,learner_name text) returns uuid
language plpgsql security definer set search_path='' as $register$
begin
 if not cp_private.is_admin() then raise exception 'administrator required' using errcode='42501';end if;
 raise exception 'complete the verified signup request' using errcode='CP001';
end $register$;

-- Preserve the existing Admin Studio API signatures. No separate role registry.
create function public.cp_admin_prepare_signup(login_email text,valid_hours integer default 24) returns uuid
language plpgsql security definer set search_path='' as $prepare$
declare normalized text:=lower(btrim(login_email)); result uuid;
begin
 perform cp_private.material_admin_lock();
 if normalized is null or length(normalized)>254 or normalized!~'^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  or valid_hours is null or valid_hours not between 1 and 168 then raise exception 'invalid signup request' using errcode='22023';end if;
 if exists(select from auth.users where lower(btrim(email))=normalized) then raise exception 'account already exists; review its identity' using errcode='22023';end if;
 insert into cp_private.signup_admissions(email,purpose,expires_at,created_by)
 values(normalized,'learner',clock_timestamp()+make_interval(hours=>valid_hours),auth.uid())
 on conflict(email) do nothing returning id into result;
 if result is null then raise exception 'review existing admission' using errcode='40001';end if;
 insert into public.cp_audit(actor_id,target_id,action,detail) values(auth.uid(),result,'signup.prepare',jsonb_build_object('valid_hours',valid_hours));
 return result;
end $prepare$;
create function public.cp_admin_review_signup(admission uuid,expected_revision integer,decision text,valid_hours integer default 24) returns void
language plpgsql security definer set search_path='' as $review$
declare a cp_private.signup_admissions; t timestamptz;
begin
 perform cp_private.material_admin_lock();
 select * into a from cp_private.signup_admissions where id=admission and purpose='learner' for update;
 if not found or a.revision is distinct from expected_revision then raise exception 'reload signup request' using errcode='40001';end if;
 t:=clock_timestamp();
 if a.completed_at is not null then raise exception 'admission already closed; edit membership' using errcode='22023';end if;
 case decision
 when 'withdraw' then
  if a.revoked_at is not null then raise exception 'already withdrawn' using errcode='22023';end if;
  update cp_private.signup_admissions set revoked_at=t,revision=revision+1 where id=admission;
 when 'renew' then
  if valid_hours is null or valid_hours not between 1 and 168 then raise exception 'invalid expiry' using errcode='22023';end if;
  if exists(select from auth.users where lower(btrim(email))=a.email and id is distinct from a.claimed_user_id)
   or (a.claimed_user_id is not null and not exists(select from auth.users where id=a.claimed_user_id and lower(btrim(email))=a.email))
  then raise exception 'identity conflict requires review' using errcode='22023';end if;
  update cp_private.signup_admissions set revoked_at=null,expires_at=t+make_interval(hours=>valid_hours),revision=revision+1 where id=admission;
 else raise exception 'unknown signup decision' using errcode='22023';
 end case;
 insert into public.cp_audit(actor_id,target_id,action,detail) values(auth.uid(),admission,'signup.'||decision,jsonb_build_object('previous_revision',a.revision));
end $review$;
create function public.cp_admin_complete_signup(admission uuid,expected_revision integer,learner_name text) returns uuid
language plpgsql security definer set search_path='' as $complete$
declare target uuid;
begin
 perform cp_private.material_admin_lock();
 target:=cp_private.ea_bind_admission(admission,expected_revision,'learner');
 perform public.cp_set_learner(target,'suspended',learner_name);
 insert into public.cp_audit(actor_id,target_id,action,detail) values(auth.uid(),admission,'signup.complete',jsonb_build_object('previous_revision',expected_revision));
 return target;
end $complete$;
create function public.cp_admin_signup_status() returns jsonb
language plpgsql stable security definer set search_path='' as $status$
declare gate boolean;
begin
 if not cp_private.is_admin() then raise exception 'administrator required' using errcode='42501';end if;
 select enabled into gate from cp_private.signup_control where id;
 return jsonb_build_object('status',case when gate then 'enabled' when gate=false then 'paused' else 'unavailable' end);
end $status$;
create function public.cp_admin_signup_directory() returns jsonb
language plpgsql stable security definer set search_path='' as $signup_directory$
begin
 if not cp_private.is_admin() then raise exception 'administrator required' using errcode='42501';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'email',a.email,'expires_at',a.expires_at,
  'revision',a.revision,'claimed_user_id',a.claimed_user_id,'last_sign_in_at',u.last_sign_in_at,
  'identity_verified',case when a.completed_at is not null then cp_private.ea_identity_ok(a.claimed_user_id)
    else exists(select from cp_private.ea_google_identity(a.claimed_user_id,a.email)) end,
  'state',case when a.completed_at is not null then 'completed'
   when a.revoked_at is not null then 'withdrawn' when a.expires_at<=statement_timestamp() then 'expired'
   when a.claimed_user_id is null then 'pending'
   when lower(btrim(u.email)) is distinct from a.email then 'identity_changed'
   when not exists(select from cp_private.ea_google_identity(a.claimed_user_id,a.email)) then 'awaiting_confirmation'
   else 'verified' end) order by a.created_at desc,a.id)
  from cp_private.signup_admissions a left join auth.users u on u.id=a.claimed_user_id where a.purpose='learner'),'[]'::jsonb);
end $signup_directory$;
create or replace function public.cp_admin_directory() returns jsonb
language plpgsql stable security definer set search_path='' as $directory$
begin
 if not cp_private.is_admin() then raise exception 'administrator required' using errcode='42501';end if;
 return jsonb_build_object('mode','excel-online-v1',
  'members',coalesce((select jsonb_agg(jsonb_build_object('user_id',m.user_id,'email',u.email,'display_name',m.display_name,
   'role',m.role,'status',m.status,'revision',m.access_revision::text,'last_sign_in_at',u.last_sign_in_at,
   'identity_verified',cp_private.ea_identity_ok(m.user_id),
   'allowed',coalesce((select jsonb_agg(g.section_id order by g.section_id) from public.cp_section_grants g
    where g.user_id=m.user_id and g.decision='allow'),'[]'::jsonb)) order by m.user_id)
   from public.cp_memberships m join auth.users u on u.id=m.user_id),'[]'::jsonb),
  'sections',(select jsonb_agg(to_jsonb(s) order by s.id) from public.cp_sections s where s.id in ('office','office.excel')));
end $directory$;

-- Only an authorized current session returns a workspace role/section.
-- Login UI and the future EA-3 gateway both use this minimal authoritative RPC.
create function public.cp_ea_access() returns jsonb
language sql stable security definer set search_path='' as $access$
 select coalesce((select jsonb_build_object('state','ready','user_id',m.user_id,'role',m.role,'section','office.excel')
 from public.cp_memberships m where m.user_id=auth.uid() and cp_private.can_study('office.excel')),'{"state":"unassigned"}'::jsonb)
$access$;

-- Clean-project capability closure. The exact base is separately pinned and
-- reviewed. No unused profile, materials, sync, lease, direct writes, or service
-- upload RPC is callable by browser roles, including the administrator.
revoke all on all tables in schema public from public,anon,authenticated,service_role;
revoke all on all sequences in schema public from public,anon,authenticated,service_role;
revoke all on all functions in schema public from public,anon,authenticated,service_role;
revoke all on all tables in schema cp_private from public,anon,authenticated,service_role;
revoke all on all functions in schema cp_private from public,anon,authenticated,service_role;
grant select on public.cp_memberships,public.cp_sections,public.cp_section_grants to authenticated;
grant usage on schema cp_private to authenticated;
grant execute on function cp_private.is_admin(),cp_private.can_study(text),cp_private.can_see_section(text) to authenticated;
grant execute on function public.cp_admin_directory(),public.cp_admin_register(text,text),
 public.cp_admin_save(uuid,bigint,text,text,text[]),public.cp_admin_prepare_signup(text,integer),
 public.cp_admin_review_signup(uuid,integer,text,integer),public.cp_admin_complete_signup(uuid,integer,text),
 public.cp_admin_signup_status(),public.cp_admin_signup_directory(),public.cp_ea_access() to authenticated;
-- The pilot serves no Storage content. Retain the empty private U6 bucket;
-- restrict all browser objects/buckets, including if another policy is added.
create policy ea_no_storage_objects on storage.objects as restrictive for all to anon,authenticated using(false) with check(false);
create policy ea_no_storage_buckets on storage.buckets as restrictive for all to anon,authenticated using(false) with check(false);
revoke all on storage.objects,storage.buckets from public,anon,authenticated;
commit;
