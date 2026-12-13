-- EA-5R4 disposable HTTPS bridge candidate. Never apply to hosted systems.
-- Requires the source-pinned private schema candidate in the SAME disposable
-- database. No changes to incumbent ACLs, role memberships or managed schemas.
-- All four existing private roles stay NOLOGIN; no secrets seeded by this file.
create schema cp_excel_rpc_private authorization cp_excel_owner;
revoke all on schema cp_excel_rpc_private from public,anon,authenticated,authenticator,service_role;
grant usage on schema cp_excel_rpc_private to anon;

set role cp_excel_owner;
create table cp_excel_rpc_private.capability_keys(
 capability text primary key check(capability in ('admission','delivery','admin')),
 key_bytes bytea unique not null check(octet_length(key_bytes)=32)
);
create table cp_excel_rpc_private.nonces(
 capability text not null references cp_excel_rpc_private.capability_keys(capability) on delete cascade,
 nonce text not null check(nonce~'^[a-f0-9]{64}$'),
 expires_at bigint not null,
 primary key(capability,nonce)
);
alter table cp_excel_rpc_private.capability_keys enable row level security;
alter table cp_excel_rpc_private.nonces enable row level security;
revoke all on table cp_excel_rpc_private.capability_keys,cp_excel_rpc_private.nonces from public,anon,authenticated,authenticator,service_role;

-- RFC 2104 HMAC-SHA256, fixed 32-byte key, using PostgreSQL's built-in SHA256.
-- No dependency on an extension in a managed schema. Compare fixed-length
-- MACs without an early mismatch return. Node crypto supplies independent tests.
create function cp_excel_rpc_private.valid_mac(key_bytes bytea,message text,proof text) returns boolean
language plpgsql immutable strict set search_path=pg_catalog,pg_temp as $$
declare inner_pad bytea:=decode(repeat('36',64),'hex');
 outer_pad bytea:=decode(repeat('5c',64),'hex');
 expected bytea; supplied bytea; diff integer:=0; i integer;
begin
 if octet_length(key_bytes)<>32 or proof!~'^[a-f0-9]{64}$' then return false; end if;
 for i in 0..31 loop
  inner_pad:=set_byte(inner_pad,i,get_byte(inner_pad,i)#get_byte(key_bytes,i));
  outer_pad:=set_byte(outer_pad,i,get_byte(outer_pad,i)#get_byte(key_bytes,i));
 end loop;
 expected:=sha256(outer_pad||sha256(inner_pad||convert_to(message,'UTF8')));
 supplied:=decode(proof,'hex');
 for i in 0..31 loop diff:=diff | (get_byte(expected,i)#get_byte(supplied,i)); end loop;
 return diff=0;
end$$;
revoke all on function cp_excel_rpc_private.valid_mac(bytea,text,text) from public,anon,authenticated,authenticator,service_role;

-- Only fixed calls, with a per-capability proof, bounded freshness and replay
-- protection. No dynamic SQL or caller-supplied identity/role/search path.
-- The owner owns only the new private application objects, is NOLOGIN and
-- has no superuser or bypass-RLS flag. Public invoker below never elevates.
create function cp_excel_rpc_private.invoke(capability text,issued_at bigint,nonce text,request text,proof text) returns jsonb
language plpgsql volatile security definer set search_path=pg_catalog,pg_temp as $$
declare now_s bigint:=floor(extract(epoch from clock_timestamp()))::bigint;
 k bytea; p jsonb; a jsonb; op text; action text; action_args jsonb; result jsonb;
 denied constant jsonb:='{"accepted":false}'::jsonb;
begin
 if capability is null or capability not in ('admission','delivery','admin') or issued_at is null or
  issued_at<now_s-30 or issued_at>now_s+5 or nonce is null or nonce!~'^[a-f0-9]{64}$' or
  request is null or octet_length(request)>8192 or proof is null or proof!~'^[a-f0-9]{64}$' then return denied; end if;
 select x.key_bytes into k from cp_excel_rpc_private.capability_keys x where x.capability=$1;
 if not found or not cp_excel_rpc_private.valid_mac(k,'cp-excel-rpc-v1'||chr(10)||capability||chr(10)||issued_at::text||chr(10)||nonce||chr(10)||request,proof) then return denied; end if;
 -- Serialize only accepted calls for this capability; key rotation is fenced
 -- and an unsigned request cannot reserve a nonce or mutate any record.
 perform 1 from cp_excel_rpc_private.capability_keys x where x.capability=$1 and x.key_bytes=k for update;
 if not found then return denied; end if;
 now_s:=floor(extract(epoch from clock_timestamp()))::bigint;
 if issued_at<now_s-30 or issued_at>now_s+5 then return denied; end if;
 delete from cp_excel_rpc_private.nonces n where n.capability=$1 and n.expires_at<now_s;
 if (select count(*) from cp_excel_rpc_private.nonces n where n.capability=$1)>=512 then return denied; end if;
 insert into cp_excel_rpc_private.nonces(capability,nonce,expires_at) values($1,$3,issued_at+30) on conflict do nothing;
 if not found then return denied; end if;
 p:=request::jsonb;
 if jsonb_typeof(p) is distinct from 'object' or (p-array['op','args'])<>'{}'::jsonb or
  jsonb_typeof(p->'op') is distinct from 'string' or jsonb_typeof(p->'args') is distinct from 'array' then return denied; end if;
 a:=p->'args'; op:=p->>'op';
 case
 when capability='admission' and op='flow_start' and jsonb_array_length(a)=5 and jsonb_typeof(a->0)='string' and jsonb_typeof(a->1)='string' and jsonb_typeof(a->2)='string' and jsonb_typeof(a->3)='string' and jsonb_typeof(a->4)='string' then
  result:=to_jsonb(cp_excel_private.flow_start((a->>0)::text,(a->>1)::text,(a->>2)::text,(a->>3)::text,(a->>4)::text));
 when capability='admission' and op='flow_take' and jsonb_array_length(a)=2 and jsonb_typeof(a->0)='string' and jsonb_typeof(a->1)='string' then
  result:=to_jsonb(cp_excel_private.flow_take((a->>0)::text,(a->>1)::text));
 when capability='admission' and op='flow_cancel' and jsonb_array_length(a)=1 and jsonb_typeof(a->0)='string' then
  perform cp_excel_private.flow_cancel((a->>0)::text); result:='null'::jsonb;
 when capability='admission' and op='flow_abandon' and jsonb_array_length(a)=2 and jsonb_typeof(a->0)='string' and jsonb_typeof(a->1)='string' then
  perform cp_excel_private.flow_abandon((a->>0)::text,(a->>1)::text); result:='null'::jsonb;
 when capability='admission' and op='flow_finish_learner' and jsonb_array_length(a)=5 and jsonb_typeof(a->0)='string' and jsonb_typeof(a->1)='string' and jsonb_typeof(a->2)='string' and jsonb_typeof(a->3)='string' and jsonb_typeof(a->4)='string' then
  result:=to_jsonb(cp_excel_private.flow_finish_learner((a->>0)::text,(a->>1)::text,(a->>2)::text,(a->>3)::text,(a->>4)::text));
 when capability='delivery' and op='http_learner_check' and jsonb_array_length(a)=2 and jsonb_typeof(a->0)='string' and jsonb_typeof(a->1)='string' then
  result:=to_jsonb(cp_excel_private.http_learner_check((a->>0)::text,(a->>1)::text));
 when capability='delivery' and op='http_learner_sections' and jsonb_array_length(a)=2 and jsonb_typeof(a->0)='string' and jsonb_typeof(a->1)='string' then
  result:=to_jsonb(cp_excel_private.http_learner_sections((a->>0)::text,(a->>1)::text));
 when capability='delivery' and op='close_session' and jsonb_array_length(a)=1 and jsonb_typeof(a->0)='string' then
  perform cp_excel_private.close_session((a->>0)::text); result:='null'::jsonb;
 when capability='admin' and op='flow_finish_admin' and jsonb_array_length(a)=3 and jsonb_typeof(a->0)='string' and jsonb_typeof(a->1)='string' and jsonb_typeof(a->2)='string' then
  result:=to_jsonb(cp_excel_private.flow_finish_admin((a->>0)::text,(a->>1)::text,(a->>2)::text));
 when capability='admin' and op='admin_close' and jsonb_array_length(a)=1 and jsonb_typeof(a->0)='string' then
  perform cp_excel_private.admin_close((a->>0)::text); result:='null'::jsonb;
 when capability='admin' and op='admin_action' and jsonb_array_length(a)=4 and
  jsonb_typeof(a->0)='string' and jsonb_typeof(a->1)='string' and jsonb_typeof(a->2)='string' and jsonb_typeof(a->3)='array' then
  if not cp_excel_private.http_admin_check(a->>0,a->>1) then
   return jsonb_build_object('accepted',true,'value',jsonb_build_object('allowed',false));
  end if;
  action:=a->>2; action_args:=a->3;
  -- Session validation and the action share one database transaction and locks.
  case
   when action='directory' and jsonb_array_length(action_args)=0 then result:=jsonb_build_object('allowed',true,'value',cp_excel_private.directory());
   when action='studioCheck' and jsonb_array_length(action_args)=0 then result:=jsonb_build_object('allowed',true,'value',true);
   when action='studioSnapshot' and jsonb_array_length(action_args)=0 then result:=jsonb_build_object('allowed',true,'value',cp_excel_private.studio_snapshot());
   when action='prepare' and jsonb_array_length(action_args)=1 and jsonb_typeof(action_args->0)='string' then result:=jsonb_build_object('allowed',true,'value',cp_excel_private.prepare_signup((action_args->>0)::text));
   when action='complete' and jsonb_array_length(action_args)=2 and jsonb_typeof(action_args->0)='string' and (action_args->>0)~'^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' and jsonb_typeof(action_args->1)='number' and (action_args->>1)~'^-?[0-9]{1,10}$' then result:=jsonb_build_object('allowed',true,'value',cp_excel_private.complete_reviewed_signup((action_args->>0)::uuid,(action_args->>1)::integer));
   when action='review' and jsonb_array_length(action_args)=3 and jsonb_typeof(action_args->0)='string' and (action_args->>0)~'^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' and jsonb_typeof(action_args->1)='number' and (action_args->>1)~'^-?[0-9]{1,10}$' and jsonb_typeof(action_args->2)='string' then result:=jsonb_build_object('allowed',true,'value',cp_excel_private.review_signup((action_args->>0)::uuid,(action_args->>1)::integer,(action_args->>2)::text));
   when action='sections' and jsonb_array_length(action_args)=4 and jsonb_typeof(action_args->0)='string' and (action_args->>0)~'^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' and jsonb_typeof(action_args->1)='number' and (action_args->>1)~'^-?[0-9]{1,10}$' and jsonb_typeof(action_args->2)='string' and jsonb_typeof(action_args->3)='number' and (action_args->>3)~'^-?[0-9]{1,10}$' then result:=jsonb_build_object('allowed',true,'value',cp_excel_private.save_sections((action_args->>0)::uuid,(action_args->>1)::integer,(action_args->>2)::text,(action_args->>3)::integer));
   when action='window' and jsonb_array_length(action_args)=1 and jsonb_typeof(action_args->0)='number' and (action_args->>0)~'^-?[0-9]{1,10}$' then result:=jsonb_build_object('allowed',true,'value',cp_excel_private.signup_window((action_args->>0)::integer));
   else return denied;
  end case;
 else return denied;
 end case;
 return jsonb_build_object('accepted',true,'value',result);
end$$;
revoke all on function cp_excel_rpc_private.invoke(text,bigint,text,text,text) from public,anon,authenticated,authenticator,service_role;
grant execute on function cp_excel_rpc_private.invoke(text,bigint,text,text,text) to anon;
reset role;

-- Exposed schema contains ONLY a security-invoker forwarding function.
-- It provides no table access or shared administrator identity. The private
-- verifier independently authenticates every request before dispatch.
create function public.cp_excel_https_v1(capability text,issued_at bigint,nonce text,request text,proof text) returns jsonb
language plpgsql volatile security invoker set search_path=pg_catalog,pg_temp as $cp_excel_rpc$
begin
 -- Resolve the private call under the invoker at execution, not under the
 -- non-inheriting installation operator during SQL-body validation.
 return cp_excel_rpc_private.invoke($1,$2,$3,$4,$5);
end$cp_excel_rpc$;
revoke all on function public.cp_excel_https_v1(text,bigint,text,text,text) from public,anon,authenticated,authenticator,service_role;
grant execute on function public.cp_excel_https_v1(text,bigint,text,text,text) to anon;
