-- REVIEW CANDIDATE ONLY. N6A follows the reviewed candidate-23 state guard.
-- No hosted installation, shop/request changes or caller activation.
begin;
set local search_path=pg_catalog,public;
set local lock_timeout='5s';
set local statement_timeout='60s';
lock table ga_private.roadmap_control in share mode;
lock table public.akatsuki_requests,public.cost_management_shops in share mode;
lock table public.akatsuki_state in access exclusive mode;
do $$ declare relation regclass:='public.akatsuki_state'::regclass;control regclass:='ga_private.roadmap_control'::regclass;role_name text; begin
 if not exists(select from pg_class where oid=relation and relkind='r' and relrowsecurity and pg_get_userbyid(relowner)='postgres')
 or (select md5(string_agg(a.attname||':'||format_type(a.atttypid,a.atttypmod)||':'||a.attnotnull::text||':'||coalesce(pg_get_expr(d.adbin,d.adrelid),''),'|' order by a.attnum))
 from pg_attribute a left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum where a.attrelid=relation and a.attnum>0 and not a.attisdropped) is distinct from '5c2c406a954ce832af041de9b3b341c1'
 or (select md5(string_agg(conname||':'||pg_get_constraintdef(oid)||':'||convalidated,E'\n' order by conname)) from pg_constraint where conrelid=relation) is distinct from '43b8d1d987d9604deb8208c9d3a2857b'
 or (select count(*) from pg_policies where schemaname='public' and tablename='akatsuki_state')<>1
 or not exists(select from pg_policies where schemaname='public' and tablename='akatsuki_state' and cmd='ALL' and roles='{authenticated}'
 and permissive='PERMISSIVE' and qual='(user_id = auth.uid())' and with_check=qual)
 then raise exception 'review purchase shared state catalog'; end if;
 if (select count(*) from pg_trigger where tgrelid=relation and not tgisinternal)<>1
 or not exists(select from pg_trigger where tgrelid=relation and tgname='akatsuki_state_guard'
 and tgfoid='public.akatsuki_state_guard()'::regprocedure and tgtype=23 and tgenabled='O' and tgqual is null)
 or not exists(select from pg_proc where oid='public.akatsuki_state_guard()'::regprocedure and not prosecdef
 and pg_get_userbyid(proowner)='postgres' and proconfig=array['search_path=""'] and md5(replace(prosrc,chr(13),''))='8e83354731a30a550f8e58eb7de6d861')
 then raise exception 'review candidate 23 state trigger'; end if;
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
end $$;




-- The R016 board derives its plan key from the source request. Do not
-- trust a view row supplied by the browser, or an app-identifying header.
-- Require the reviewed owner-only base-table dependencies, not a
-- fabricated shop catalog or a replacement view.
do $$ declare dep record;relation regclass;begin
 if current_user<>'postgres' then raise exception 'review purchase installation owner';end if;
 for dep in select * from (values ('akatsuki_requests'),('cost_management_shops')) t(name) loop
  relation:=format('public.%I',dep.name)::regclass;
  if not exists(select from pg_class where oid=relation and relkind='r' and relrowsecurity and pg_get_userbyid(relowner)='postgres')
   or (select count(*) from pg_policy where polrelid=relation)<>1
   or not exists(select from pg_policies where schemaname='public' and tablename=dep.name
    and cmd='ALL' and roles='{authenticated}' and permissive='PERMISSIVE'
    and qual='(user_id = auth.uid())' and with_check=qual)
  then raise exception 'review purchase dependency ownership: %',dep.name;end if;
 end loop;
 if exists(select from (values
  ('akatsuki_requests','seq','bigint'),('akatsuki_requests','user_id','uuid'),
  ('akatsuki_requests','from_app','text'),('akatsuki_requests','to_app','text'),
  ('akatsuki_requests','kind','text'),('akatsuki_requests','src_addr','jsonb'),
  ('akatsuki_requests','payload','jsonb'),('akatsuki_requests','idempotency_key','text'),
  ('akatsuki_requests','status','text'),('akatsuki_requests','reply','jsonb'),
  ('akatsuki_requests','reply_seq','bigint'),('cost_management_shops','user_id','uuid'),
  ('cost_management_shops','name','text')
 ) t(tbl,col,typ) where not exists(select from pg_attribute where attrelid=format('public.%I',t.tbl)::regclass
  and attname=t.col and not attisdropped and format_type(atttypid,atttypmod)=t.typ))
 or not exists(select from pg_constraint where conrelid='public.akatsuki_requests'::regclass and contype='p'
  and convalidated and not condeferrable and pg_get_constraintdef(oid)='PRIMARY KEY (seq)')
 or not exists(select from pg_constraint where conrelid='public.akatsuki_requests'::regclass and contype='u'
  and convalidated and not condeferrable and pg_get_constraintdef(oid)='UNIQUE (user_id, idempotency_key)')
 then raise exception 'review purchase dependency columns or keys';end if;
end $$;

create table ga_private.wf_purchase_plan_access(
 auth_user_id uuid primary key,enabled boolean not null default false,
 review_ref text not null check(length(btrim(review_ref))>0)
);
create table ga_private.wf_purchase_plan_outcomes(
 auth_user_id uuid not null,request_id uuid not null,
 target jsonb not null,expected_revision text not null check(expected_revision~'^[0-9a-f]{32}$'),
 change jsonb not null,outcome text not null check(outcome in ('saved','rejected')),
 applied_revision text,rejection_code text,created_at timestamptz not null default now(),
 primary key(auth_user_id,request_id),
 check(octet_length(target::text)<=4096 and octet_length(change::text)<=32768),
 check((outcome='saved' and applied_revision is not null and applied_revision~'^[0-9a-f]{32}$' and rejection_code is null)
  or (outcome='rejected' and applied_revision is null and rejection_code is not null and rejection_code in
   ('purchase_missing','purchase_ambiguous','purchase_closed','legacy_reconciliation','invalid_change','shop_unavailable','not_live_plan')))
);
alter table ga_private.wf_purchase_plan_access enable row level security;
alter table ga_private.wf_purchase_plan_outcomes enable row level security;
revoke all on ga_private.wf_purchase_plan_access,ga_private.wf_purchase_plan_outcomes from public,anon,authenticated,service_role;

create function ga_private.wf_purchase_plan_snapshot(p_target jsonb,p_write boolean) returns jsonb
language plpgsql set search_path='' as $$
declare actor uuid:=auth.uid();n bigint;k text;r jsonb;plan jsonb;state_name text:='missing';snapshot jsonb;
begin
 perform from ga_private.roadmap_control where id and not paused for share;
 if not found then raise exception 'purchase plan access denied' using errcode='42501';end if;
 perform from auth.users where id=actor and email_confirmed_at is not null and is_anonymous is false
  and coalesce(auth.jwt()->>'is_anonymous','false')='false' for share;
 if not found then raise exception 'purchase plan access denied' using errcode='42501';end if;
 perform from ga_private.wf_purchase_plan_access where auth_user_id=actor and enabled for share;
 if not found then raise exception 'purchase plan review required' using errcode='42501';end if;
 if jsonb_typeof(p_target) is distinct from 'object' or octet_length(p_target::text)>4096 then
  raise exception 'invalid purchase target' using errcode='22023';end if;
 if (select count(*) from jsonb_object_keys(p_target))<>2 or not p_target ?& array['seq','key']
  or jsonb_typeof(p_target->'seq') is distinct from 'number' or (p_target->>'seq')!~'^[1-9][0-9]{0,15}$'
  or jsonb_typeof(p_target->'key') is distinct from 'string' or octet_length(p_target->>'key')>1024
  or p_target->>'key'!~'^[^:]+:.+$' or p_target->>'key'~'[[:cntrl:]]'
 then raise exception 'invalid purchase target' using errcode='22023';end if;
 if (p_target->>'seq')::numeric>9007199254740991 then raise exception 'unsafe purchase identity' using errcode='22023';end if;
 n:=(p_target->>'seq')::bigint;k:=p_target->>'key';
 perform pg_advisory_xact_lock(hashtextextended(actor::text,15015));
 -- Serialize the entire request/plan snapshot with old Cost replies,
 -- sender changes and shop edits, including absent and duplicate keys.
 -- Any timeout/deadlock is uncertainty, never a definitive rejection.
 lock table public.akatsuki_requests,public.cost_management_shops in share mode;
 if p_write then lock table public.akatsuki_state in share row exclusive mode;
 else lock table public.akatsuki_state in share mode;end if;
 select to_jsonb(x) into r from public.akatsuki_requests x
 where x.user_id=actor and x.seq=n and x.to_app='cost' and x.kind='purchase_request'
  and jsonb_typeof(x.payload->'id')='string' and length(x.payload->>'id')>0
  and length(x.from_app)>0 and strpos(x.from_app,':')=0
  and x.from_app||':'||(x.payload->>'id')=k;
 if r is not null then
  -- All matching legacy join keys count, even a closed row or a
  -- malformed numeric ID that R016 would stringify to the same key.
  if (select count(*) from public.akatsuki_requests x where x.user_id=actor and x.to_app='cost'
   and x.kind='purchase_request' and x.from_app||':'||(x.payload->>'id')=k)<>1 then state_name:='ambiguous';
  elsif r->>'status' not in ('pending','delivered')
   or (r->'reply'<>'null'::jsonb and jsonb_typeof(r->'reply') is distinct from 'object')
   or r->'reply'->>'status' is not null then state_name:='closed';
  else state_name:='open';end if;
  select to_jsonb(s) into plan from public.akatsuki_state s where s.user_id=actor and s.doc='purchase_plan'
   and s.path='shop' and s.item_key=k;
  if plan is not null and plan->>'owner_app' is distinct from 'wf' then
   raise exception 'purchase plan belongs to a different writer' using errcode='42501';end if;
  if (r->>'reply_seq')::bigint not between 0 and 9007199254740991
   or (plan->>'seq')::bigint not between 0 and 9007199254740991
   or octet_length(r::text)>131072 or octet_length(coalesce(plan::text,''))>131072 then
   raise exception 'purchase snapshot requires reconciliation' using errcode='22023';end if;
 end if;
 snapshot:=jsonb_build_object('protocol','wf.purchase.plan.v1','owner',actor,'target',p_target,
  'availability',state_name,'purchase',r,'plan',plan);
 return snapshot||jsonb_build_object('revision',md5(snapshot::text));
end $$;

create function public.ga_wf_purchase_plan_read(p_target jsonb) returns jsonb
language plpgsql security definer set search_path='' set timezone='UTC' set lock_timeout='5s' set statement_timeout='15s' as $$
begin return ga_private.wf_purchase_plan_snapshot(p_target,false);end $$;

create function public.ga_wf_purchase_plan_write(p_target jsonb,p_expected_revision text,p_change jsonb,p_request_id uuid) returns jsonb
language plpgsql security definer set search_path='' set timezone='UTC' set lock_timeout='5s' set statement_timeout='15s' as $$
declare actor uuid:=auth.uid();before_value jsonb;after_value jsonb;plan jsonb;v jsonb;new_value jsonb;
 prior ga_private.wf_purchase_plan_outcomes;inserted ga_private.wf_purchase_plan_outcomes;
 op text:=p_change->>'op';shop_name text;at_value text;rejection text;applied text;n integer;envelope jsonb;
begin
 before_value:=ga_private.wf_purchase_plan_snapshot(p_target,true);
 if p_request_id is null or p_expected_revision is null or p_expected_revision!~'^[0-9a-f]{32}$'
  or jsonb_typeof(p_change) is distinct from 'object' then raise exception 'invalid purchase request envelope' using errcode='22023';end if;
 envelope:=jsonb_build_object('protocol','wf.purchase.plan.v1','owner',actor,'target',p_target,
  'expected_revision',p_expected_revision,'change',p_change,'request_id',p_request_id);
 select * into prior from ga_private.wf_purchase_plan_outcomes where auth_user_id=actor and request_id=p_request_id;
 if found then
  if prior.target is distinct from p_target or prior.expected_revision is distinct from p_expected_revision or prior.change is distinct from p_change
   then raise exception 'original purchase request changed' using errcode='22023';end if;
  return envelope||jsonb_build_object('status',prior.outcome,'replayed',true,'current',before_value)||
   case when prior.outcome='saved' then jsonb_build_object('applied_revision',prior.applied_revision)
    else jsonb_build_object('rejection_code',prior.rejection_code,'rejected_revision',prior.expected_revision) end;
 end if;
 if octet_length(p_change::text)>32768 or exists(
  with recursive nodes(v,depth) as (
   select p_change,0 union all
   select child.v,nodes.depth+1 from nodes cross join lateral (
    select a.value v from jsonb_array_elements(case when jsonb_typeof(nodes.v)='array' then nodes.v else '[]'::jsonb end) a
    union all select o.value v from jsonb_each(case when jsonb_typeof(nodes.v)='object' then nodes.v else '{}'::jsonb end) o
   ) child where nodes.depth<21) select from nodes where depth>20)
 then raise exception 'purchase input bounds rejected' using errcode='22023';end if;
 if before_value->>'revision' is distinct from p_expected_revision then
  return envelope||jsonb_build_object('status','conflict','replayed',false,'current',before_value);
 end if;
 -- Exact definitive refusal is decided solely before state DML.
 plan:=before_value->'plan';
 if before_value->>'availability'='missing' then rejection:='purchase_missing';
 elsif before_value->>'availability'='ambiguous' then rejection:='purchase_ambiguous';
 elsif before_value->>'availability'='closed' then rejection:='purchase_closed';
 elsif op='put' then
  v:=p_change->'value';
  if (select count(*) from jsonb_object_keys(p_change))<>2 or jsonb_typeof(v) is distinct from 'object' then
   rejection:='invalid_change';
  elsif (select count(*) from jsonb_object_keys(v))<>2 or not v ?& array['shop','at']
   or jsonb_typeof(v->'shop') is distinct from 'string' or jsonb_typeof(v->'at') is distinct from 'string' then
   rejection:='invalid_change';
  else
   shop_name:=v->>'shop';at_value:=v->>'at';
   if length(btrim(shop_name))=0 or octet_length(shop_name)>512 or shop_name~'[[:cntrl:]]'
    or at_value!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}[.][0-9]{3}Z$'
   then rejection:='invalid_change';
   else
    begin
     if to_char(at_value::timestamptz at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') is distinct from at_value
      then rejection:='invalid_change';end if;
    exception when datetime_field_overflow or invalid_datetime_format then rejection:='invalid_change';end;
   end if;
   if rejection is null then
    if plan<>'null'::jsonb and jsonb_typeof(plan->'value') is distinct from 'object' then rejection:='legacy_reconciliation';
    elsif (select count(*) from public.cost_management_shops s where s.user_id=actor and s.name=shop_name)<>1
     then rejection:='shop_unavailable';
    else
     -- Only these two reviewed R016 fields may change. Preserve opaque
     -- existing object fields, never accept a caller-supplied replacement.
     new_value:=(case when plan='null'::jsonb then '{}'::jsonb else plan->'value' end)||v;
     if octet_length(new_value::text)>131072 then rejection:='legacy_reconciliation';end if;
    end if;
   end if;
  end if;
 elsif op='remove' then
  if (select count(*) from jsonb_object_keys(p_change))<>1 then rejection:='invalid_change';
  elsif plan='null'::jsonb or plan->>'deleted_at' is not null then rejection:='not_live_plan';
  elsif jsonb_typeof(plan->'value') is distinct from 'object' then rejection:='legacy_reconciliation';
  else new_value:=plan->'value';end if;
 else rejection:='invalid_change';end if;
 if rejection is null then
  if op='put' then
   insert into public.akatsuki_state(user_id,doc,path,item_key,owner_app,updated_by,value,deleted_at)
    values(actor,'purchase_plan','shop',p_target->>'key','wf','wf',new_value,null)
    on conflict(user_id,doc,path,item_key) do update set value=excluded.value,updated_by='wf',deleted_at=null;
  else
   update public.akatsuki_state set deleted_at=now(),updated_by='wf'
    where user_id=actor and doc='purchase_plan' and path='shop' and item_key=p_target->>'key' and owner_app='wf';
  end if;
  get diagnostics n=row_count;
  if n<>1 then raise exception 'purchase plan write not confirmed' using errcode='40001';end if;
  after_value:=ga_private.wf_purchase_plan_snapshot(p_target,true);
  applied:=after_value->>'revision';
  if applied is null or applied=p_expected_revision
   or after_value->>'availability' is distinct from 'open'
   or after_value->'purchase' is distinct from before_value->'purchase'
   or after_value->'plan'->'value' is distinct from new_value
   or after_value->'plan'->>'updated_by' is distinct from 'wf'
   or (after_value->'plan'->>'deleted_at' is null) is distinct from (op='put')
   or op='put' and (select count(*) from public.cost_management_shops s where s.user_id=actor and s.name=shop_name)<>1
  then raise exception 'purchase plan mutation changed reviewed dependencies' using errcode='40001';end if;
 else after_value:=before_value;end if;
 insert into ga_private.wf_purchase_plan_outcomes(auth_user_id,request_id,target,expected_revision,change,outcome,applied_revision,rejection_code)
 values(actor,p_request_id,p_target,p_expected_revision,p_change,
  case when rejection is null then 'saved' else 'rejected' end,applied,rejection) returning * into inserted;
 if not found or inserted.auth_user_id is distinct from actor or inserted.request_id is distinct from p_request_id
  or inserted.target is distinct from p_target or inserted.expected_revision is distinct from p_expected_revision
  or inserted.change is distinct from p_change or inserted.outcome is distinct from (case when rejection is null then 'saved' else 'rejected' end)
  or inserted.applied_revision is distinct from applied or inserted.rejection_code is distinct from rejection
  or not exists(select from ga_private.wf_purchase_plan_outcomes x where x.auth_user_id=actor and x.request_id=p_request_id and to_jsonb(x)=to_jsonb(inserted))
  or ga_private.wf_purchase_plan_snapshot(p_target,true) is distinct from after_value
  or rejection is null and op='put' and (select count(*) from public.cost_management_shops s where s.user_id=actor and s.name=shop_name)<>1
 then raise exception 'purchase outcome or reviewed dependencies not retained exactly' using errcode='40001';end if;
 return envelope||jsonb_build_object('status',inserted.outcome,'replayed',false,'current',after_value)||
  case when rejection is null then jsonb_build_object('applied_revision',applied)
   else jsonb_build_object('rejection_code',rejection,'rejected_revision',p_expected_revision) end;
end $$;

revoke all on function ga_private.wf_purchase_plan_snapshot(jsonb,boolean) from public,anon,authenticated,service_role;
revoke all on function public.ga_wf_purchase_plan_read(jsonb),public.ga_wf_purchase_plan_write(jsonb,text,jsonb,uuid) from public,anon,authenticated,service_role;
grant execute on function public.ga_wf_purchase_plan_read(jsonb),public.ga_wf_purchase_plan_write(jsonb,text,jsonb,uuid) to authenticated;
do $$ declare r regclass;f regprocedure;role_name text;is_public boolean;begin
 foreach r in array array['ga_private.wf_purchase_plan_access'::regclass,'ga_private.wf_purchase_plan_outcomes'::regclass] loop
  if not exists(select from pg_class where oid=r and relkind='r' and relrowsecurity and pg_get_userbyid(relowner)='postgres')
   or exists(select from pg_policy where polrelid=r) or exists(select from pg_trigger where tgrelid=r and not tgisinternal)
   or exists(select from pg_class c cross join lateral aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) x
    where c.oid=r and (x.grantee<>c.relowner or x.grantor<>c.relowner))
   or exists(select from pg_attribute where attrelid=r and attacl is not null and cardinality(attacl)>0)
   then raise exception 'review private purchase registry';end if;
  foreach role_name in array array['anon','authenticated','service_role'] loop
   if has_table_privilege(role_name,r,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    or has_any_column_privilege(role_name,r,'SELECT,INSERT,UPDATE,REFERENCES') then raise exception 'review purchase registry grants';end if;
   if current_setting('server_version_num')::integer>=170000 then
    if has_table_privilege(role_name,r,'MAINTAIN') then raise exception 'review purchase registry maintenance grant';end if;
   end if;
  end loop;
 end loop;
 foreach f in array array['ga_private.wf_purchase_plan_snapshot(jsonb,boolean)'::regprocedure,
 'public.ga_wf_purchase_plan_read(jsonb)'::regprocedure,'public.ga_wf_purchase_plan_write(jsonb,text,jsonb,uuid)'::regprocedure] loop
  is_public:=f<>'ga_private.wf_purchase_plan_snapshot(jsonb,boolean)'::regprocedure;
  if not exists(select from pg_proc p where p.oid=f and p.prosecdef=is_public and pg_get_userbyid(p.proowner)='postgres' and 'search_path=""'=any(p.proconfig))
   or exists(select from pg_proc p cross join lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) x
    where p.oid=f and (x.grantor<>p.proowner or (x.grantee<>p.proowner and not
     (is_public and x.grantee=(select oid from pg_roles where rolname='authenticated') and not x.is_grantable))))
  then raise exception 'review purchase routine ownership or grants';end if;
  foreach role_name in array array['anon','authenticated','service_role'] loop
   if has_function_privilege(role_name,f,'execute') is distinct from (is_public and role_name='authenticated')
    then raise exception 'review purchase routine grants';end if;
  end loop;
 end loop;
end $$;
notify pgrst,'reload schema';
commit;
