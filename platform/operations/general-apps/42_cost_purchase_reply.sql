-- REVIEW CANDIDATE ONLY. Exact Cost purchase replies after candidate 41.
-- No expense creation, legacy writer retirement, hosted execution or rollout.
begin;
set local search_path=pg_catalog,public;
set local lock_timeout='5s';
set local statement_timeout='60s';
lock table ga_private.roadmap_control in share mode;
lock table public.akatsuki_requests in access exclusive mode;
lock table public.cost_management_expenses in share mode;

do $guard$
declare r regclass:='public.akatsuki_requests'::regclass;
 e regclass:='public.cost_management_expenses'::regclass;
 seq regclass:='public.akatsuki_seq'::regclass;
 control regclass:='ga_private.roadmap_control'::regclass;
 role_name text;
begin
 if current_user<>'postgres' or current_setting('server_version_num')::integer/10000<>17
 then raise exception 'review Cost installation owner/version';end if;
 if not exists(select from pg_class where oid=r and relkind='r' and relpersistence='p' and not relispartition
  and relrowsecurity and not relforcerowsecurity and pg_get_userbyid(relowner)='postgres')
  or exists(select from pg_inherits where inhrelid=r or inhparent=r)
  or (select md5(string_agg(a.attname||':'||format_type(a.atttypid,a.atttypmod)||':'||a.attnotnull::text||':'||coalesce(pg_get_expr(d.adbin,d.adrelid),''),'|' order by a.attnum))
   from pg_attribute a left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum where a.attrelid=r and a.attnum>0 and not a.attisdropped) is distinct from 'd859af562b848ed64ed6deeaf3900a6b'
  or (select md5(string_agg(conname||':'||pg_get_constraintdef(oid)||':'||convalidated,E'\n' order by conname)) from pg_constraint where conrelid=r) is distinct from 'bdd73d58944c8fa9175cb65555163bad'
  or exists(select from pg_trigger where tgrelid=r and not tgisinternal)
  or exists(select from pg_rewrite where ev_class=r)
  or exists(select from pg_attribute where attrelid=r and attacl is not null and cardinality(attacl)>0)
  or (select count(*) from pg_policy where polrelid=r)<>1
  or not exists(select from pg_policies where schemaname='public' and tablename='akatsuki_requests' and cmd='ALL' and roles='{authenticated}'
    and permissive='PERMISSIVE' and qual='(user_id = auth.uid())' and with_check=qual)
 then raise exception 'review Cost exact request catalog';end if;
 if not exists(select from pg_class c join pg_sequence s on s.seqrelid=c.oid where c.oid=seq and c.relkind='S' and c.relpersistence='p'
  and pg_get_userbyid(c.relowner)='postgres' and s.seqtypid='bigint'::regtype and s.seqstart=1 and s.seqincrement=1
  and s.seqmin=1 and s.seqmax=9223372036854775807 and s.seqcache=1 and not s.seqcycle)
  or exists(select from pg_depend d where d.classid='pg_class'::regclass and d.objid=seq and d.refclassid='pg_class'::regclass and d.deptype in ('a','i'))
 then raise exception 'review Cost shared clock';end if;
 if (select count(*) from pg_roles where rolname in ('anon','authenticated') and not rolsuper and not rolbypassrls and not rolcreaterole
  and not rolcreatedb and not rolreplication and not rolcanlogin)<>2
  or exists(select from pg_auth_members m join pg_roles p on p.oid=m.member where p.rolname in ('anon','authenticated'))
 then raise exception 'review Cost browser roles';end if;
 foreach role_name in array array['anon','authenticated'] loop
  if has_table_privilege(role_name,r,'TRUNCATE,REFERENCES,TRIGGER,MAINTAIN') or has_any_column_privilege(role_name,r,'REFERENCES')
   or has_sequence_privilege(role_name,seq,'UPDATE') then raise exception 'review candidate 41 before Cost reply';end if;
 end loop;
 -- R008 ownership and R013 bigint expense IDs are the source evidence.
 -- This deliberately does not assert equivalence to a hosted expense catalog.
 if not exists(select from pg_class where oid=e and relkind='r' and relpersistence='p' and not relispartition
  and relrowsecurity and not relforcerowsecurity and pg_get_userbyid(relowner)='postgres')
  or exists(select from pg_inherits where inhrelid=e or inhparent=e)
  or (select count(*) from pg_policy where polrelid=e)<>1
  or not exists(select from pg_policies where schemaname='public' and tablename='cost_management_expenses' and cmd='ALL' and roles='{authenticated}'
   and permissive='PERMISSIVE' and qual='(user_id = auth.uid())' and with_check=qual)
  or not exists(select from pg_constraint where conrelid=e and contype='p' and convalidated and not condeferrable and pg_get_constraintdef(oid)='PRIMARY KEY (id)')
  or not exists(select from pg_attribute where attrelid=e and attname='id' and atttypid='bigint'::regtype and attnotnull and not attisdropped)
  or not exists(select from pg_attribute where attrelid=e and attname='user_id' and atttypid='uuid'::regtype and attnotnull and not attisdropped)
 then raise exception 'review Cost expense ownership dependency';end if;
 if not exists(select from ga_private.roadmap_control where id and not paused)
 or not exists(select from pg_class where oid=control and relkind='r' and relrowsecurity and pg_get_userbyid(relowner)='postgres')
 or exists(select from pg_trigger where tgrelid=control and not tgisinternal)
 or exists(select from pg_policy where polrelid=control)
 or exists(select from pg_class c cross join lateral aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) x
 where c.oid=control and (x.grantee<>c.relowner or x.grantor<>c.relowner))
 or exists(select from pg_attribute where attrelid=control and attacl is not null and cardinality(attacl)>0)
 then raise exception 'review shared pause control'; end if;
 foreach role_name in array array['anon','authenticated','service_role'] loop
  if has_table_privilege(role_name,control,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
  or has_any_column_privilege(role_name,control,'SELECT,INSERT,UPDATE,REFERENCES') then
   raise exception 'review shared pause grants';end if;
 end loop;
end
$guard$;

create table ga_private.cost_purchase_reply_access(
 auth_user_id uuid primary key,enabled boolean not null default false,
 review_ref text not null check(length(btrim(review_ref))>0)
);
create table ga_private.cost_purchase_reply_receipts(
 auth_user_id uuid not null,request_id uuid not null,seq bigint not null,
 expected jsonb not null,change jsonb not null,result jsonb not null,
 created_at timestamptz not null default now(),
 primary key(auth_user_id,request_id),
 check(octet_length(expected::text)<=131072 and octet_length(change::text)<=16384 and octet_length(result::text)<=32768)
);
alter table ga_private.cost_purchase_reply_access enable row level security;
alter table ga_private.cost_purchase_reply_receipts enable row level security;
revoke all on ga_private.cost_purchase_reply_access,ga_private.cost_purchase_reply_receipts from public,anon,authenticated,service_role;

create function ga_private.cost_purchase_reply_actor() returns uuid
language plpgsql set search_path='' as $$
declare actor uuid:=auth.uid();begin
 perform from ga_private.roadmap_control where id and not paused for share;
 if not found then raise exception 'Cost purchase reply access denied' using errcode='42501';end if;
 perform from auth.users where id=actor and email_confirmed_at is not null and is_anonymous is false
  and coalesce(auth.jwt()->>'is_anonymous','false')='false' for share;
 if not found then raise exception 'Cost purchase reply access denied' using errcode='42501';end if;
 perform from ga_private.cost_purchase_reply_access where auth_user_id=actor and enabled for share;
 if not found then raise exception 'Cost purchase reply review required' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,15015));return actor;
end $$;

-- Exact evidence comes from the owned source row, not a browser-supplied sender.
-- Only the two source-reviewed R013/R014 address shapes are admitted here.
create function ga_private.cost_purchase_reply_event(p_actor uuid,p_seq bigint) returns jsonb
language plpgsql set search_path='' as $$
declare event public.akatsuki_requests;v jsonb;begin
 if p_seq is null or p_seq not between 1 and 9007199254740991 then raise exception 'invalid Cost event identity' using errcode='22023';end if;
 select * into event from public.akatsuki_requests where seq=p_seq and user_id=p_actor and to_app='cost' and kind='purchase_request' for share;
 if not found then raise exception 'Cost purchase event unavailable' using errcode='42501';end if;
 if event.from_app not in ('sukkiri','wf') or jsonb_typeof(event.src_addr) is distinct from 'object'
  or jsonb_typeof(event.payload) is distinct from 'object' or jsonb_typeof(event.payload->'id') is distinct from 'string'
  or length(event.payload->>'id')=0 or octet_length(event.payload->>'id')>1024
  or (case when event.from_app='sukkiri' then event.src_addr->'id' else event.src_addr->'sub_id' end) is distinct from event.payload->'id'
  or (event.from_app='wf' and (jsonb_typeof(event.src_addr->'board_id') is distinct from 'string' or jsonb_typeof(event.src_addr->'item_key') is distinct from 'string'))
  or event.reply_seq not between 1 and 9007199254740991
 then raise exception 'Cost purchase source requires reconciliation' using errcode='40001';end if;
 v:=to_jsonb(event);
 if octet_length(v::text)>131072 then raise exception 'Cost purchase snapshot requires reconciliation' using errcode='22023';end if;
 return v;
end $$;

create function public.ga_cost_purchase_reply_read(p_seq bigint) returns jsonb
language plpgsql security definer set search_path='' set timezone='UTC' set lock_timeout='5s' set statement_timeout='15s' as $$
declare actor uuid:=ga_private.cost_purchase_reply_actor();begin
 return ga_private.cost_purchase_reply_event(actor,p_seq);
end $$;

create function public.ga_cost_purchase_reply_apply(p_seq bigint,p_expected jsonb,p_change jsonb,p_request_id uuid) returns jsonb
language plpgsql security definer set search_path='' set timezone='UTC' set lock_timeout='5s' set statement_timeout='15s' as $$
declare actor uuid:=ga_private.cost_purchase_reply_actor();current_value jsonb;prior ga_private.cost_purchase_reply_receipts;
 mutable_fields text[]:=array['status','reply','reply_seq','error','attempts','next_try_at','delivered_at'];
 decision text;previous text;ids jsonb;entry jsonb;expense_id bigint;new_reply jsonb;new_seq bigint;result_value jsonb;saved jsonb;
begin
 if p_request_id is null or jsonb_typeof(p_expected) is distinct from 'object' or octet_length(p_expected::text)>131072
  or jsonb_typeof(p_change) is distinct from 'object' or octet_length(p_change::text)>16384
 then raise exception 'invalid Cost reply envelope' using errcode='22023';end if;
 -- Coordinate duplicate/absence checks with all legacy row writers.
 -- Lock timeout/deadlock is uncertainty; never convert it into a final reply.
 lock table public.akatsuki_requests in share row exclusive mode;
 current_value:=ga_private.cost_purchase_reply_event(actor,p_seq);
 select * into prior from ga_private.cost_purchase_reply_receipts where auth_user_id=actor and request_id=p_request_id;
 if found then
  if prior.seq<>p_seq or prior.expected is distinct from p_expected or prior.change is distinct from p_change
   then raise exception 'original Cost reply intent changed' using errcode='22023';end if;
  if current_value-mutable_fields is distinct from prior.expected-mutable_fields
   then raise exception 'original Cost source evidence changed' using errcode='40001';end if;
  return prior.result||jsonb_build_object('replayed',true);
 end if;
 if current_value is distinct from p_expected then raise exception 'Cost purchase review changed' using errcode='40001';end if;
 if (select count(*) from public.akatsuki_requests r where r.user_id=actor and r.to_app='cost' and r.kind='purchase_request'
  and r.from_app=current_value->>'from_app'
  and (r.src_addr=current_value->'src_addr' or r.payload->>'id'=current_value->'payload'->>'id'))<>1
 then raise exception 'ambiguous Cost purchase source' using errcode='40001';end if;
 if current_value->>'status' not in ('pending','delivered') then raise exception 'Cost purchase delivery requires reconciliation' using errcode='40001';end if;
 if current_value->'reply'='null'::jsonb and current_value->'reply_seq'='null'::jsonb then previous:='pending';
 elsif jsonb_typeof(current_value->'reply')='object' and current_value->'reply'->'id'=current_value->'payload'->'id'
  and current_value->'reply'->>'status' in ('pending','approved')
  and current_value->'reply_seq'<>'null'::jsonb
  and (not (current_value->'reply' ? 'expense_ids') or current_value->'reply'->'expense_ids'='[]'::jsonb)
 then previous:=current_value->'reply'->>'status';
 else raise exception 'Cost purchase reply terminal or requires reconciliation' using errcode='40001';end if;

 decision:=p_change->>'status';ids:=p_change->'expense_ids';
 if p_change-array['status','expense_ids','shop','category']<>'{}'::jsonb
  or jsonb_typeof(p_change->'status') is distinct from 'string' or decision not in ('approved','rejected','logged')
  or jsonb_typeof(ids) is distinct from 'array'
 then raise exception 'invalid Cost reply change' using errcode='22023';end if;
 if previous='approved' and decision='approved' then raise exception 'Cost approval already recorded' using errcode='40001';end if;
 if decision<>'logged' then
  if ids<>'[]'::jsonb or p_change ?| array['shop','category'] then raise exception 'invalid Cost decision evidence' using errcode='22023';end if;
 else
  if jsonb_array_length(ids) not between 1 and 128
   or jsonb_typeof(p_change->'shop') is distinct from 'string' or length(btrim(p_change->>'shop'))=0 or octet_length(p_change->>'shop')>1024
   or (p_change ? 'category' and (jsonb_typeof(p_change->'category') is distinct from 'string' or octet_length(p_change->>'category')>1024))
  then raise exception 'incomplete Cost expense references' using errcode='22023';end if;
  for entry in select value from jsonb_array_elements(ids) loop
   if jsonb_typeof(entry) is distinct from 'number' or entry::text!~'^[1-9][0-9]{0,15}$'
   then raise exception 'invalid Cost expense identity' using errcode='22023';end if;
   if entry::text::numeric>9007199254740991 then raise exception 'unsafe Cost expense identity' using errcode='22023';end if;
  end loop;
  if (select count(distinct value) from jsonb_array_elements(ids))<>jsonb_array_length(ids)
  then raise exception 'duplicate Cost expense identity' using errcode='22023';end if;
  -- Verify only the exact, submitted existing references and owner. This is
  -- not proof of a complete logging batch or provenance from this purchase.
  for expense_id in select value::text::bigint from jsonb_array_elements(ids) order by 1 loop
   perform from public.cost_management_expenses where id=expense_id and user_id=actor for share;
   if not found then raise exception 'Cost expense reference unavailable' using errcode='42501';end if;
  end loop;
 end if;

 new_reply:=p_change||jsonb_build_object('id',current_value->'payload'->'id','at',now());
 new_seq:=nextval('public.akatsuki_seq'::regclass);
 if new_seq not between 1 and 9007199254740991 or new_seq<=greatest(p_seq,coalesce((current_value->>'reply_seq')::bigint,0))
 then raise exception 'Cost shared clock requires reconciliation' using errcode='40001';end if;
 update public.akatsuki_requests q set reply=new_reply,reply_seq=new_seq
  where q.user_id=actor and q.seq=p_seq and to_jsonb(q)=current_value returning to_jsonb(q) into saved;
 if not found or saved is distinct from current_value||jsonb_build_object('reply',new_reply,'reply_seq',new_seq)
 then raise exception 'Cost exact reply not saved' using errcode='40001';end if;
 result_value:=jsonb_build_object('protocol','cost.purchase.reply.v1','owner',actor,'seq',p_seq,'request_id',p_request_id,
  'reply_seq',new_seq,'reply',new_reply,'replayed',false);
 insert into ga_private.cost_purchase_reply_receipts(auth_user_id,request_id,seq,expected,change,result)
  values(actor,p_request_id,p_seq,p_expected,p_change,result_value);
 if not found then raise exception 'Cost reply receipt not saved' using errcode='40001';end if;
 return result_value;
end $$;

revoke all on function ga_private.cost_purchase_reply_actor(),ga_private.cost_purchase_reply_event(uuid,bigint),
 public.ga_cost_purchase_reply_read(bigint),public.ga_cost_purchase_reply_apply(bigint,jsonb,jsonb,uuid) from public,anon,authenticated,service_role;
grant execute on function public.ga_cost_purchase_reply_read(bigint),public.ga_cost_purchase_reply_apply(bigint,jsonb,jsonb,uuid) to authenticated;
notify pgrst,'reload schema';
commit;
