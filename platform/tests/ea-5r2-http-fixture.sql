-- DISPOSABLE ONLY. Layer over the unchanged C1 fixture. Never install live.
set role ea_c1_owner;
create table ea_c1.oauth_gate(singleton boolean primary key check(singleton));
insert into ea_c1.oauth_gate values(true);
create table ea_c1.oauth_flows(
 state_digest text primary key check(state_digest~'^[0-9a-f]{64}$'),
 browser_digest text unique not null check(browser_digest~'^[0-9a-f]{64}$'),
 nonce text check(nonce~'^[0-9a-f]{64}$'),
 verifier text check(verifier~'^[0-9a-f]{64}$'),
 purpose text not null check(purpose in ('learner','admin')),
 expires_at timestamptz not null,
 stage text not null check(stage in ('pending','exchanging','finished')),
 session_digest text check(session_digest~'^[0-9a-f]{64}$'),
 check((stage='finished' and nonce is null and verifier is null)
    or (stage in ('pending','exchanging') and nonce is not null and verifier is not null and session_digest is null))
);
create table ea_c1.admin_session(
 singleton boolean primary key check(singleton),
 digest text unique not null check(digest~'^[0-9a-f]{64}$'),
 expires_at timestamptz not null
);
alter table ea_c1.oauth_gate enable row level security;
alter table ea_c1.oauth_flows enable row level security;
alter table ea_c1.admin_session enable row level security;
-- Private section grants and approval review state exist only in this overlay.
create table ea_c1.section_grants(member_id uuid primary key references ea_c1.members(id), mask integer not null check(mask between 1 and 127));
alter table ea_c1.section_grants enable row level security;
insert into ea_c1.section_grants select id,127 from ea_c1.members where status='active' and section='office.excel';
alter table ea_c1.members add column approval_withdrawn boolean not null default false,
 add column approval_verified boolean not null default false;

-- Internal owner-only operation. Caller holds the private flow gate.
-- Revokes only the session issued for this browser generation, not a role,
-- identity, supplied session digest or another browser's current session.
create function ea_c1.flow_forget(b text) returns void
language plpgsql set search_path=pg_catalog as $$
declare prior ea_c1.oauth_flows%rowtype;
begin
 delete from ea_c1.oauth_flows where browser_digest=b returning * into prior;
 if prior.session_digest is not null then
  if prior.purpose='learner' then
   delete from ea_c1.sessions where digest=prior.session_digest;
  elsif prior.purpose='admin' then
   delete from ea_c1.admin_session where digest=prior.session_digest;
  end if;
 end if;
end$$;

create function ea_c1.flow_start(s text,b text,n text,v text,p text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if s is null or s!~'^[0-9a-f]{64}$' or b is null or b!~'^[0-9a-f]{64}$'
 or n is null or n!~'^[0-9a-f]{64}$' or v is null or v!~'^[0-9a-f]{64}$'
 or p is null or p not in ('learner','admin') then return false; end if;
 -- Separate gate: do not lock the original learner signup control while
 -- waiting on a flow/session row. All flow mutations take this gate first.
 perform singleton from ea_c1.oauth_gate where singleton for update;
 if not found then return false; end if;
 -- Completed bindings outlive the session they reference. Expiry cleanup
 -- cannot remove a still-valid session binding.
 delete from ea_c1.oauth_flows where expires_at<=clock_timestamp();
 if exists(select 1 from ea_c1.oauth_flows where state_digest=s) then return false; end if;
 if not exists(select 1 from ea_c1.oauth_flows where browser_digest=b)
    and (select count(*) from ea_c1.oauth_flows)>=128 then return false; end if;
 perform ea_c1.flow_forget(b);
 insert into ea_c1.oauth_flows(state_digest,browser_digest,nonce,verifier,purpose,expires_at,stage)
 values(s,b,n,v,p,clock_timestamp()+interval '5 minutes','pending');
 return true;
exception when unique_violation then return false;
end$$;

-- Claim the generation once, but keep it durable through the external exchange.
-- The transaction commits before exchange; logout or a replacement can now
-- invalidate it without holding a DB connection across a provider call.
create function ea_c1.flow_take(s text,b text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare result jsonb;
begin
 perform singleton from ea_c1.oauth_gate where singleton for update;
 if not found then return null; end if;
 update ea_c1.oauth_flows set stage='exchanging'
 where state_digest=s and browser_digest=b and stage='pending' and expires_at>clock_timestamp()
 returning jsonb_build_object('nonce',nonce,'verifier',verifier,'purpose',purpose) into result;
 return result;
end$$;

create function ea_c1.flow_cancel(b text) returns void
language plpgsql security definer set search_path=pg_catalog as $$
begin
 perform singleton from ea_c1.oauth_gate where singleton for update;
 if found then perform ea_c1.flow_forget(b); end if;
end$$;

-- Retire only the claimed generation, never a replacement or finished session.
create function ea_c1.flow_abandon(s text,b text) returns void
language plpgsql security definer set search_path=pg_catalog as $$
begin
 perform singleton from ea_c1.oauth_gate where singleton for update;
 if found then
  delete from ea_c1.oauth_flows where state_digest=s and browser_digest=b and stage='exchanging';
 end if;
end$$;

-- Owner-only generation check. The lock spans finalization and session mint.
create function ea_c1.flow_can_finish(s text,b text,p text) returns boolean
language plpgsql set search_path=pg_catalog as $$
begin
 perform singleton from ea_c1.oauth_gate where singleton for update;
 if not found then return false; end if;
 perform state_digest from ea_c1.oauth_flows where state_digest=s and browser_digest=b
  and purpose=p and stage='exchanging' and expires_at>clock_timestamp() for update;
 return found;
end$$;

create function ea_c1.flow_finish_learner(s text,b text,mailbox text,subject text,d text) returns text
language plpgsql security definer set search_path=pg_catalog as $$
declare result text;
begin
 if d is null or d!~'^[0-9a-f]{64}$' or not ea_c1.flow_can_finish(s,b,'learner') then return 'denied'; end if;
 result:=ea_c1.observe_google(mailbox,subject,d);
 -- Only this generation-fenced, provider-verified observation can qualify
 -- a pending approval. Renewal never reuses an earlier observation.
 if result='unassigned' then
  update ea_c1.members m set approval_verified=true where m.email=lower(btrim($3)) and m.subject=$4
   and m.status='pending' and not m.approval_withdrawn and m.approval_expires>clock_timestamp();
 end if;
 update ea_c1.oauth_flows set stage='finished',nonce=null,verifier=null,
  session_digest=case when result='ready' then d else null end,
  expires_at=case when result='ready' then clock_timestamp()+interval '1 hour' else expires_at end
 where state_digest=s and browser_digest=b;
 return result;
end$$;

create function ea_c1.flow_finish_admin(s text,b text,d text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if d is null or d!~'^[0-9a-f]{64}$' or not ea_c1.flow_can_finish(s,b,'admin') then return false; end if;
 insert into ea_c1.admin_session values(true,d,clock_timestamp()+interval '15 minutes')
 on conflict(singleton) do update set digest=excluded.digest,expires_at=excluded.expires_at;
 update ea_c1.oauth_flows set stage='finished',nonce=null,verifier=null,
  session_digest=d,expires_at=clock_timestamp()+interval '15 minutes'
 where state_digest=s and browser_digest=b;
 return true;
end$$;

-- The browser binding is checked on EVERY protected request; a late response
-- with an obsolete session cookie cannot authenticate against a new binding.
create function ea_c1.flow_bound(b text,d text,p text) returns boolean
language plpgsql set search_path=pg_catalog as $$
begin
 perform state_digest from ea_c1.oauth_flows where browser_digest=b and session_digest=d
  and purpose=p and stage='finished' and expires_at>clock_timestamp() for share;
 return found;
end$$;
create function ea_c1.http_learner_sections(b text,d text) returns integer
language plpgsql security definer set search_path=pg_catalog as $$
declare result integer;
begin
 if not ea_c1.flow_bound(b,d,'learner') then return 0; end if;
 select g.mask into result from ea_c1.sessions s join ea_c1.members m on m.id=s.member_id
 join ea_c1.section_grants g on g.member_id=m.id
 where s.digest=d and s.expires_at>clock_timestamp() and m.status='active' and m.section='office.excel';
 return coalesce(result,0);
end$$;
-- Old full-bundle route may never deliver a partial learner's content.
create function ea_c1.http_learner_check(b text,d text) returns boolean
language sql volatile security definer set search_path=pg_catalog as $$
 select ea_c1.http_learner_sections(b,d)=127
$$;
create function ea_c1.http_admin_check(b text,d text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if not ea_c1.flow_bound(b,d,'admin') then return false; end if;
 -- Same transaction as the administrator action, with both locks retained.
 perform singleton from ea_c1.admin_session where singleton and digest=d
  and expires_at>clock_timestamp() for update;
 return found;
end$$;
create function ea_c1.admin_close(d text) returns void
language sql security definer set search_path=pg_catalog as $$
 delete from ea_c1.admin_session where singleton and digest=d
$$;
create function ea_c1.signup_window(minutes integer) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if minutes is null or minutes<0 or minutes>15 then return false; end if;
 update ea_c1.control set open_until=case when minutes=0 then null
  else clock_timestamp()+make_interval(mins=>minutes) end where singleton;
 return found;
end$$;
-- Revision-checked grant changes and enrollment review. The original C1
-- routines remain owner-only while this overlay is installed.
create function ea_c1.save_sections(target uuid,expected_revision integer,next_status text,mask integer) returns integer
language plpgsql security definer set search_path=pg_catalog as $$
declare next_revision integer;
begin
 if mask is null or mask not between 0 and 127 or next_status is null
   or next_status not in ('active','suspended','revoked') or (next_status<>'active' and mask<>0) then
  raise exception 'Invalid section grant' using errcode='22023';
 end if;
 next_revision:=ea_c1.save_access(target,expected_revision,next_status,case when mask>0 then 'office.excel' else null end);
 delete from ea_c1.section_grants where member_id=target;
 if mask>0 then insert into ea_c1.section_grants values(target,mask); end if;
 return next_revision;
end$$;
create function ea_c1.complete_reviewed_signup(target uuid,expected_revision integer) returns integer
language plpgsql security definer set search_path=pg_catalog as $$
begin
 perform id from ea_c1.members where id=target and revision=expected_revision and status='pending'
  and not approval_withdrawn and approval_expires>clock_timestamp() and subject is not null
  and approval_verified and last_sign_in is not null for update;
 if not found then raise exception 'Approval is not current' using errcode='40001'; end if;
 return ea_c1.complete_signup(target,expected_revision);
end$$;
create function ea_c1.review_signup(target uuid,expected_revision integer,decision text) returns integer
language plpgsql security definer set search_path=pg_catalog as $$
declare next_revision integer;
begin
 if decision is null or decision not in ('withdraw','renew') then raise exception 'Invalid approval review' using errcode='22023'; end if;
 update ea_c1.members set approval_withdrawn=(decision='withdraw'),approval_verified=false,
  approval_expires=case when decision='withdraw' then clock_timestamp() else clock_timestamp()+interval '24 hours' end,
  revision=revision+1
 where id=target and revision=expected_revision and status='pending'
  and ((decision='withdraw' and not approval_withdrawn) or
       (decision='renew' and (approval_withdrawn or approval_expires<=clock_timestamp())))
 returning revision into next_revision;
 if not found then raise exception 'Approval conflict' using errcode='40001'; end if;
 insert into ea_c1.events(member_id,action,revision) values(target,case when decision='withdraw' then 'withdrawn' else 'renewed' end,next_revision);
 return next_revision;
end$$;
-- Narrow Admin Studio readback; no provider subject, token, session or legacy row.
create function ea_c1.studio_snapshot() returns jsonb
language sql volatile security definer set search_path=pg_catalog as $$
 select jsonb_build_object('window_open',coalesce(c.open_until>clock_timestamp(),false),
  'open_until',c.open_until,'members',coalesce((select jsonb_agg(jsonb_build_object(
   'id',m.id,'email',m.email,'status',m.status,'revision',m.revision,'section',m.section,
   'identity_bound',m.subject is not null,'last_sign_in_at',m.last_sign_in,
   'approval_expires',m.approval_expires,'section_mask',coalesce(g.mask,0),
   'approval_state',case when m.status<>'pending' then 'registered' when m.approval_withdrawn then 'withdrawn'
    when m.approval_expires<=clock_timestamp() then 'expired'
    when m.subject is not null and m.approval_verified and m.last_sign_in is not null then 'verified' else 'pending' end)
    order by m.email) from ea_c1.members m left join ea_c1.section_grants g on g.member_id=m.id),'[]'::jsonb))
 from ea_c1.control c where c.singleton
$$;
-- Explicit new capability grants. Internal helpers never belong to runtime roles.
revoke all on function ea_c1.flow_forget(text),ea_c1.flow_can_finish(text,text,text),ea_c1.flow_bound(text,text,text),
 ea_c1.flow_start(text,text,text,text,text),ea_c1.flow_take(text,text),ea_c1.flow_cancel(text),ea_c1.flow_abandon(text,text),
 ea_c1.flow_finish_learner(text,text,text,text,text),ea_c1.flow_finish_admin(text,text,text),
 ea_c1.http_learner_check(text,text),ea_c1.http_admin_check(text,text),ea_c1.admin_close(text),
 ea_c1.signup_window(integer),ea_c1.studio_snapshot(),ea_c1.http_learner_sections(text,text),
 ea_c1.save_sections(uuid,integer,text,integer),ea_c1.complete_reviewed_signup(uuid,integer),ea_c1.review_signup(uuid,integer,text)
 from public,anon,authenticated,authenticator,service_role;
-- Do not leave direct unfenced mint/check capabilities in this HTTP overlay.
revoke execute on function ea_c1.observe_google(text,text,text) from ea_c1_admission;
revoke execute on function ea_c1.check_excel(text) from ea_c1_delivery;
grant execute on function ea_c1.flow_start(text,text,text,text,text),ea_c1.flow_take(text,text),
 ea_c1.flow_cancel(text),ea_c1.flow_abandon(text,text),ea_c1.flow_finish_learner(text,text,text,text,text) to ea_c1_admission;
revoke execute on function ea_c1.save_access(uuid,integer,text,text),ea_c1.complete_signup(uuid,integer) from ea_c1_admin;
grant execute on function ea_c1.http_learner_check(text,text),ea_c1.http_learner_sections(text,text) to ea_c1_delivery;
grant execute on function ea_c1.flow_finish_admin(text,text,text),ea_c1.http_admin_check(text,text),
 ea_c1.admin_close(text),ea_c1.signup_window(integer),ea_c1.studio_snapshot(),
 ea_c1.save_sections(uuid,integer,text,integer),ea_c1.complete_reviewed_signup(uuid,integer),ea_c1.review_signup(uuid,integer,text) to ea_c1_admin;
reset role;
