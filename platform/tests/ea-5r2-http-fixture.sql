-- DISPOSABLE ONLY. Layer over the unchanged C1 fixture. Never install live.
set role ea_c1_owner;
create table ea_c1.oauth_flows(
 state_digest text primary key check(state_digest~'^[0-9a-f]{64}$'),
 browser_digest text unique not null check(browser_digest~'^[0-9a-f]{64}$'),
 nonce text not null check(nonce~'^[0-9a-f]{64}$'),
 verifier text not null check(verifier~'^[0-9a-f]{64}$'),
 purpose text not null check(purpose in ('learner','admin')),
 expires_at timestamptz not null
);
create table ea_c1.admin_session(
 singleton boolean primary key check(singleton),
 digest text unique not null check(digest~'^[0-9a-f]{64}$'),
 expires_at timestamptz not null
);
alter table ea_c1.oauth_flows enable row level security;
alter table ea_c1.admin_session enable row level security;
create function ea_c1.flow_start(s text,b text,n text,v text,p text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if s is null or s!~'^[0-9a-f]{64}$' or b is null or b!~'^[0-9a-f]{64}$'
 or n is null or n!~'^[0-9a-f]{64}$' or v is null or v!~'^[0-9a-f]{64}$'
 or p is null or p not in ('learner','admin') then return false; end if;
 perform singleton from ea_c1.control where singleton for update;
 if not found then return false; end if;
 delete from ea_c1.oauth_flows where expires_at<=clock_timestamp();
 if (select count(*) from ea_c1.oauth_flows)>=128 then return false; end if;
 insert into ea_c1.oauth_flows values(s,b,n,v,p,clock_timestamp()+interval '5 minutes');
 return true;
exception when unique_violation then return false;
end$$;
create function ea_c1.flow_take(s text,b text) returns jsonb
language sql volatile security definer set search_path=pg_catalog as $$
 with consumed as (
  delete from ea_c1.oauth_flows where state_digest=s and browser_digest=b
   and expires_at>clock_timestamp() returning nonce,verifier,purpose
 )
 select jsonb_build_object('nonce',nonce,'verifier',verifier,'purpose',purpose) from consumed
$$;
create function ea_c1.flow_cancel(b text) returns void
language sql security definer set search_path=pg_catalog as $$
 delete from ea_c1.oauth_flows where browser_digest=b
$$;
create function ea_c1.admin_open(d text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if d is null or d!~'^[0-9a-f]{64}$' then return false; end if;
 insert into ea_c1.admin_session values(true,d,clock_timestamp()+interval '15 minutes')
 on conflict(singleton) do update set digest=excluded.digest,expires_at=excluded.expires_at;
 return true;
end$$;
create function ea_c1.admin_check(d text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
begin
 -- Hold the row lock through the fixed admin operation in the same transaction.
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
revoke all on function ea_c1.flow_start(text,text,text,text,text),ea_c1.flow_take(text,text),
 ea_c1.flow_cancel(text),ea_c1.admin_open(text),ea_c1.admin_check(text),ea_c1.admin_close(text),
 ea_c1.signup_window(integer) from public,anon,authenticated,authenticator,service_role;
grant execute on function ea_c1.flow_start(text,text,text,text,text),ea_c1.flow_take(text,text),
 ea_c1.flow_cancel(text) to ea_c1_admission;
grant execute on function ea_c1.admin_open(text),ea_c1.admin_check(text),ea_c1.admin_close(text),
 ea_c1.signup_window(integer) to ea_c1_admin;
reset role;
