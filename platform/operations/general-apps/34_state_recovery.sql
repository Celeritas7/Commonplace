-- N8 REVIEW CANDIDATE ONLY. R025 state snapshot compatibility, after candidate 23.
-- No automatic restore, backup job change, new public write API or hosted action.
begin;
set local search_path=pg_catalog,public;
set local lock_timeout='5s';
set local statement_timeout='60s';
lock table ga_private.roadmap_control in share mode;
lock table public.akatsuki_backup,public.akatsuki_state in access exclusive mode;
do $$ declare r regclass;f regprocedure:='public.akatsuki_restore_state(uuid,date,text,text)'::regprocedure;control regclass:='ga_private.roadmap_control'::regclass;role_name text;begin
 if current_user<>'postgres' or session_user<>'postgres' then raise exception 'review recovery installation owner';end if;
 r:='public.akatsuki_state'::regclass;
 if not exists(select from pg_class where oid=r and relkind='r' and relrowsecurity and pg_get_userbyid(relowner)='postgres')
  or (select md5(string_agg(a.attname||':'||format_type(a.atttypid,a.atttypmod)||':'||a.attnotnull::text||':'||coalesce(pg_get_expr(d.adbin,d.adrelid),''),'|' order by a.attnum))
    from pg_attribute a left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum where a.attrelid=r and a.attnum>0 and not a.attisdropped) is distinct from '5c2c406a954ce832af041de9b3b341c1'
  or (select md5(string_agg(conname||':'||pg_get_constraintdef(oid)||':'||convalidated,E'\n' order by conname)) from pg_constraint where conrelid=r) is distinct from '43b8d1d987d9604deb8208c9d3a2857b'
  or (select count(*) from pg_policy where polrelid=r)<>1
  or not exists(select from pg_policies where schemaname='public' and tablename='akatsuki_state' and cmd='ALL' and roles='{authenticated}'
    and permissive='PERMISSIVE' and qual='(user_id = auth.uid())' and with_check=qual)
  or (select count(*) from pg_trigger where tgrelid=r and not tgisinternal)<>1
  or not exists(select from pg_trigger where tgrelid=r and tgname='akatsuki_state_guard'
    and tgfoid='public.akatsuki_state_guard()'::regprocedure and tgtype=23 and tgenabled='O' and tgqual is null)
  or not exists(select from pg_proc where oid='public.akatsuki_state_guard()'::regprocedure and not prosecdef
    and pg_get_userbyid(proowner)='postgres' and proconfig=array['search_path=""'] and md5(replace(prosrc,chr(13),''))='8e83354731a30a550f8e58eb7de6d861')
 then raise exception 'review candidate 23 recovery target catalog';end if;
 r:='public.akatsuki_backup'::regclass;
 if not exists(select from pg_class where oid=r and relkind='r' and relrowsecurity and not relforcerowsecurity and pg_get_userbyid(relowner)='postgres')
  or (select string_agg(attname||':'||format_type(atttypid,atttypmod)||':'||attnotnull::text,'|' order by attnum) from pg_attribute where attrelid=r and attnum>0 and not attisdropped)
    is distinct from 'user_id:uuid:true|day:date:true|tbl:text:true|n:integer:true|rows:jsonb:true|at:timestamp with time zone:true'
  or (select count(*) from pg_constraint where conrelid=r)<>1
  or not exists(select from pg_constraint where conrelid=r and contype='p' and convalidated and not condeferrable and pg_get_constraintdef(oid)='PRIMARY KEY (user_id, day, tbl)')
  or (select count(*) from pg_policy where polrelid=r)<>1
  or not exists(select from pg_policies where schemaname='public' and tablename='akatsuki_backup' and cmd='SELECT' and roles='{authenticated}'
    and permissive='PERMISSIVE' and qual='(user_id = auth.uid())' and with_check is null)
  or exists(select from pg_trigger where tgrelid=r and not tgisinternal)
 then raise exception 'review R025 backup catalog';end if;
 if (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='akatsuki_restore_state')<>1
  or not exists(select from pg_proc where oid=f and prokind='f' and prorettype='integer'::regtype and not proretset and prosecdef
    and pg_get_userbyid(proowner)='postgres' and proconfig=array['search_path=public']
    and proargnames=array['p_user','p_day','p_doc','p_path'] and pronargdefaults=1
    and pg_get_expr(proargdefaults,0)='NULL::text' and replace(prosrc,chr(13),'')=$r025$
declare k int;
begin
  insert into akatsuki_state (user_id, doc, path, item_key, owner_app, value, seq, updated_by, deleted_at, updated_at)
  select s.user_id, s.doc, s.path, s.item_key, s.owner_app, s.value, nextval('akatsuki_seq'),
         'hub:restore R025 ' || p_day, s.deleted_at, now()
    from akatsuki_backup b
    cross join lateral jsonb_populate_recordset(null::akatsuki_state, b.rows) s
   where b.user_id = p_user and b.day = p_day and b.tbl = 'akatsuki_state'
     and s.doc = p_doc and (p_path is null or s.path = p_path)
  on conflict (user_id, doc, path, item_key) do update
     set value = excluded.value, owner_app = excluded.owner_app, seq = excluded.seq,
         updated_by = excluded.updated_by, deleted_at = excluded.deleted_at, updated_at = excluded.updated_at;
  get diagnostics k = row_count;
  return k;
end $r025$)
  or has_function_privilege('anon',f,'execute') or has_function_privilege('authenticated',f,'execute')
  or not has_function_privilege('service_role',f,'execute')
  or exists(select from pg_proc p cross join lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
     where p.oid=f and (a.grantee not in (p.proowner,'service_role'::regrole) or a.grantor<>p.proowner))
 then raise exception 'review original R025 restore signature, definition and ACL';end if;
 if not exists(select from ga_private.roadmap_control where id)
  or not exists(select from pg_class where oid=control and relkind='r' and relrowsecurity and pg_get_userbyid(relowner)='postgres')
  or exists(select from pg_trigger where tgrelid=control and not tgisinternal)
  or exists(select from pg_policy where polrelid=control)
  or exists(select from pg_class c cross join lateral aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) a where c.oid=control and (a.grantee<>c.relowner or a.grantor<>c.relowner))
  or exists(select from pg_attribute where attrelid=control and attacl is not null and cardinality(attacl)>0)
 then raise exception 'review recovery shared pause control';end if;
 foreach role_name in array array['anon','authenticated','service_role'] loop
  -- Candidate 01 deliberately grants authenticated USAGE for the two
  -- legacy identity helpers. Namespace lookup is not recovery authority.
  -- Preserve that exact boundary; reject unexpected USAGE or CREATE and
  -- retain independent denial of every protected table/function privilege.
  if has_schema_privilege(role_name,'ga_private','USAGE') is distinct from (role_name='authenticated')
   or has_schema_privilege(role_name,'ga_private','USAGE WITH GRANT OPTION')
   or has_schema_privilege(role_name,'ga_private','CREATE')
  then raise exception 'review recovery schema authority for role %',role_name;end if;
  if has_table_privilege(role_name,control,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
   or has_any_column_privilege(role_name,control,'SELECT,INSERT,UPDATE,REFERENCES')
  then raise exception 'review recovery private authority for role %',role_name;end if;
 end loop;
end $$;

-- Keep the old signature and existing callers' ACL, but do not retain an
-- unreviewed write fallback. The old owner-label bypass is not repaired by
-- weakening the state trigger or by impersonating an application.
create or replace function public.akatsuki_restore_state(p_user uuid,p_day date,p_doc text,p_path text default null)
returns int language plpgsql security invoker set search_path='' as $$
begin
 raise exception 'R025 blind restore unavailable; use explicit operator recovery review' using errcode='42501';
end $$;

-- Explicit approval of an independently reviewed, UNCOORDINATED owner/path.
-- No default grants or wildcard enrollment. Known coordinated documents
-- must be reconciled through their own contracts, never this generic path.
create table ga_private.state_recovery_access(
 auth_user_id uuid not null,doc text not null,path text not null,enabled boolean not null default false,
 review_ref text not null check(length(btrim(review_ref)) between 1 and 200),
 primary key(auth_user_id,doc,path),
 check(length(btrim(doc)) between 1 and 160 and length(btrim(path)) between 1 and 160
  and doc!~'[[:cntrl:]]' and path!~'[[:cntrl:]]'
  and doc not in ('task_tags','roadmap_now','calapp_sukkiri','purchase_plan'))
);
create table ga_private.state_recovery_receipts(
 auth_user_id uuid not null,request_id uuid not null,target jsonb not null,
 expected_revision text not null check(expected_revision~'^[0-9a-f]{32}$'),
 applied_revision text not null check(applied_revision~'^[0-9a-f]{32}$'),
 source_revision text not null check(source_revision~'^[0-9a-f]{32}$'),
 review_ref text not null,inserted jsonb not null check(jsonb_typeof(inserted)='array' and jsonb_array_length(inserted) between 1 and 1024),
 created_at timestamptz not null default now(),primary key(auth_user_id,request_id),
 check(octet_length(target::text)<=4096 and octet_length(inserted::text)<=1310720)
);
alter table ga_private.state_recovery_access enable row level security;
alter table ga_private.state_recovery_receipts enable row level security;
revoke all on ga_private.state_recovery_access,ga_private.state_recovery_receipts from public,anon,authenticated,service_role;

create function ga_private.state_recovery_snapshot(p_user uuid,p_day date,p_doc text,p_path text,p_write boolean)
returns jsonb language plpgsql security invoker set search_path='' set timezone='UTC' set lock_timeout='5s' as $$
declare b public.akatsuki_backup;has_backup boolean;is_paused boolean;approval text;
 target jsonb;source_revision text;source_rows jsonb:='[]';current_rows jsonb:='[]';missing_keys jsonb:='[]';
 changed_keys jsonb:='[]';ambiguous_keys jsonb:='[]';x jsonb;y jsonb;s jsonb;availability text;projected jsonb;
begin
 if current_user<>'postgres' or session_user<>'postgres' then raise exception 'direct reviewed operator required' using errcode='42501';end if;
 if p_user is null or p_day is null or not isfinite(p_day) or p_doc is null or p_path is null
  or length(btrim(p_doc)) not between 1 and 160 or length(btrim(p_path)) not between 1 and 160
  or p_doc~'[[:cntrl:]]' or p_path~'[[:cntrl:]]' then raise exception 'exact recovery owner, date, document and path required' using errcode='22023';end if;
 select paused into is_paused from ga_private.roadmap_control where id for share;
 if not found then raise exception 'recovery control unavailable' using errcode='42501';end if;
 perform from auth.users where id=p_user and email_confirmed_at is not null and is_anonymous is false for share;
 if not found then raise exception 'verified original recovery owner required' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_user::text,15015));
 lock table ga_private.state_recovery_access in share mode;
 select review_ref into approval from ga_private.state_recovery_access where auth_user_id=p_user and doc=p_doc and path=p_path and enabled;
 lock table public.akatsuki_backup in share mode;
 if p_write then lock table public.akatsuki_state in share row exclusive mode;
 else lock table public.akatsuki_state in share mode;end if;
 target:=jsonb_build_object('owner',p_user,'day',p_day,'doc',p_doc,'path',p_path);
 if octet_length(target::text)>4096 then raise exception 'recovery target too large' using errcode='22023';end if;
 select * into b from public.akatsuki_backup where user_id=p_user and day=p_day and tbl='akatsuki_state';
 has_backup:=found;
 if has_backup then
  if jsonb_typeof(b.rows) is distinct from 'array' or b.n not between 0 and 8192 or not isfinite(b.at) or octet_length(b.rows::text)>8388608
   then raise exception 'backup requires bounded reconciliation' using errcode='22023';end if;
  if jsonb_array_length(b.rows)<>b.n or exists(select from jsonb_array_elements(b.rows) q(v)
   where jsonb_typeof(v) is distinct from 'object' or v->>'user_id' is distinct from p_user::text
    or jsonb_typeof(v->'doc') is distinct from 'string' or jsonb_typeof(v->'path') is distinct from 'string')
   then raise exception 'backup count or embedded owner identity mismatch' using errcode='22023';end if;
  source_revision:=md5(to_jsonb(b)::text);
  select coalesce(jsonb_agg(v order by (v->>'item_key') collate "C"),'[]') into source_rows
   from jsonb_array_elements(b.rows) q(v) where v->>'doc'=p_doc and v->>'path'=p_path;
  if jsonb_array_length(source_rows)>1024 or octet_length(source_rows::text)>1048576
   then raise exception 'recovery source path requires capacity review' using errcode='22023';end if;
  for x in select value from jsonb_array_elements(source_rows) loop
   if (select count(*) from jsonb_object_keys(x))<>10 or not x ?& array['user_id','doc','path','item_key','owner_app','value','seq','updated_by','deleted_at','updated_at']
    or jsonb_typeof(x->'item_key') is distinct from 'string' or octet_length(x->>'item_key')>1024 or (x->>'item_key')~'[[:cntrl:]]'
    or jsonb_typeof(x->'owner_app') is distinct from 'string' or length(btrim(x->>'owner_app')) not between 1 and 160 or (x->>'owner_app')~'[[:cntrl:]]'
    or jsonb_typeof(x->'updated_by') not in ('string','null') or jsonb_typeof(x->'seq') is distinct from 'number'
    or (x->>'seq')!~'^[0-9]+$' or (x->>'seq')::numeric not between 1 and 9007199254740991
    or jsonb_typeof(x->'updated_at') is distinct from 'string' or (x->>'updated_at')!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}([.][0-9]{1,6})?(Z|[+-][0-9]{2}:[0-9]{2})$'
    or jsonb_typeof(x->'deleted_at') not in ('string','null')
    or (x->>'deleted_at' is not null and (x->>'deleted_at')!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}([.][0-9]{1,6})?(Z|[+-][0-9]{2}:[0-9]{2})$')
   then raise exception 'backup row shape requires reconciliation' using errcode='22023';end if;
   if not isfinite((x->>'updated_at')::timestamptz) or (x->>'deleted_at' is not null and not isfinite((x->>'deleted_at')::timestamptz))
   then raise exception 'backup timestamp requires reconciliation' using errcode='22023';end if;
  end loop;
  if (select count(distinct v->>'item_key') from jsonb_array_elements(source_rows) q(v))<>jsonb_array_length(source_rows)
   then raise exception 'duplicate backup row identity' using errcode='22023';end if;
 end if;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.item_key collate "C"),'[]') into current_rows
  from (select * from public.akatsuki_state where user_id=p_user and doc=p_doc and path=p_path order by item_key collate "C" limit 1025) q;
 if jsonb_array_length(current_rows)>1024 or octet_length(current_rows::text)>1048576
  then raise exception 'current recovery path requires capacity review' using errcode='22023';end if;
 for x in select value from jsonb_array_elements(source_rows) loop
  select value into y from jsonb_array_elements(current_rows) where value->>'item_key'=x->>'item_key';
  if not found then
   -- JSON snapshots cannot distinguish SQL NULL from JSONB null. Do not
   -- reconstruct an ambiguous missing value or silently discard it.
   if x->'value'='null'::jsonb then ambiguous_keys:=ambiguous_keys||jsonb_build_array(x->>'item_key');
   else missing_keys:=missing_keys||jsonb_build_array(x->>'item_key');end if;
  elsif y->>'owner_app' is distinct from x->>'owner_app' or y->'value' is distinct from x->'value'
    or (y->>'deleted_at')::timestamptz is distinct from (x->>'deleted_at')::timestamptz
   then changed_keys:=changed_keys||jsonb_build_array(x->>'item_key');
  end if;
 end loop;
 -- Size the complete after-image before consuming any sequence value.
 select current_rows||coalesce(jsonb_agg(v||jsonb_build_object('seq',9007199254740991::bigint,
  'updated_by',v->>'owner_app','updated_at',now(),'deleted_at',(v->>'deleted_at')::timestamptz)),'[]') into projected
 from jsonb_array_elements(source_rows) q(v) where missing_keys ? (v->>'item_key');
 availability:=case
  when p_doc in ('task_tags','roadmap_now','calapp_sukkiri','purchase_plan') then 'coordinated'
  when not has_backup then 'archive_missing'
  when approval is null then 'review_required'
  when not is_paused then 'pause_required'
  when jsonb_array_length(changed_keys)>0 or jsonb_array_length(ambiguous_keys)>0 then 'reconcile'
  when jsonb_array_length(projected)>1024 or octet_length(projected::text)>1048576 then 'capacity_review'
  when jsonb_array_length(missing_keys)=0 then 'nothing_to_restore'
  else 'ready' end;
 s:=jsonb_build_object('protocol','state.recovery.v1','target',target,'availability',availability,'paused',is_paused,'review_ref',approval,
  'source_revision',source_revision,'source_at',case when has_backup then b.at else null end,'archive_count',case when has_backup then b.n else null end,
  'source_rows',source_rows,'current_rows',current_rows,'missing_keys',missing_keys,'changed_keys',changed_keys,'ambiguous_keys',ambiguous_keys);
 return s||jsonb_build_object('revision',md5(s::text));
end $$;
create function ga_private.state_recovery_preview(p_user uuid,p_day date,p_doc text,p_path text)
returns jsonb language plpgsql security invoker set search_path='' set timezone='UTC' set lock_timeout='5s' as $$
begin return ga_private.state_recovery_snapshot(p_user,p_day,p_doc,p_path,false);end $$;

create function ga_private.state_recovery_apply(p_user uuid,p_day date,p_doc text,p_path text,p_expected_revision text,p_request_id uuid)
returns jsonb language plpgsql security invoker set search_path='' set timezone='UTC' set lock_timeout='5s' as $$
declare before_s jsonb;after_s jsonb;prior ga_private.state_recovery_receipts;stored ga_private.state_recovery_receipts;
 x jsonb;actual jsonb;expected jsonb;new_rows jsonb:='[]';inserted jsonb:='[]';expected_rows jsonb;
 baseline bigint;seq_last bigint;called boolean;env jsonb;
begin
 if p_request_id is null or p_expected_revision is null or p_expected_revision!~'^[0-9a-f]{32}$'
 then raise exception 'exact recovery revision and request UUID required' using errcode='22023';end if;
 before_s:=ga_private.state_recovery_snapshot(p_user,p_day,p_doc,p_path,true);
 if p_doc in ('task_tags','roadmap_now','calapp_sukkiri','purchase_plan') or before_s->>'review_ref' is null or not (before_s->>'paused')::boolean
 then raise exception 'recovery path not explicitly approved and paused' using errcode='42501';end if;
 env:=jsonb_build_object('protocol','state.recovery.v1','target',before_s->'target','request_id',p_request_id,'expected_revision',p_expected_revision);
 select * into prior from ga_private.state_recovery_receipts where auth_user_id=p_user and request_id=p_request_id;
 if found then
  if prior.target is distinct from before_s->'target' or prior.expected_revision is distinct from p_expected_revision
   then raise exception 'recovery request UUID reused' using errcode='22023';end if;
  return env||jsonb_build_object('status','saved','replayed',true,'applied_revision',prior.applied_revision,'source_revision',prior.source_revision,'inserted',prior.inserted,'current',before_s);
 end if;
 if before_s->>'revision'<>p_expected_revision then return env||jsonb_build_object('status','conflict','replayed',false,'current',before_s);end if;
 if before_s->>'availability'<>'ready' then raise exception 'recovery requires reconciliation: %',before_s->>'availability' using errcode='22023';end if;
 select greatest(coalesce((select max(seq) from public.akatsuki_state),0),coalesce((select max((v->>'seq')::bigint) from jsonb_array_elements(before_s->'source_rows') q(v)),0)) into baseline;
 select last_value,is_called into seq_last,called from public.akatsuki_seq;
 if seq_last<baseline or (seq_last=baseline and not called) or seq_last>9007199254740991-jsonb_array_length(before_s->'missing_keys')
 then raise exception 'recovery sequence requires reconciliation' using errcode='22023';end if;
 for x in select value from jsonb_array_elements(before_s->'source_rows') where (before_s->'missing_keys') ? (value->>'item_key') loop
  insert into public.akatsuki_state(user_id,doc,path,item_key,owner_app,value,updated_by,deleted_at)
   values(p_user,p_doc,p_path,x->>'item_key',x->>'owner_app',x->'value',x->>'owner_app',(x->>'deleted_at')::timestamptz)
   returning to_jsonb(akatsuki_state) into actual;
  if not found then raise exception 'recovery row not inserted' using errcode='40001';end if;
  expected:=x||jsonb_build_object('seq',actual->'seq','updated_by',x->>'owner_app','updated_at',actual->'updated_at','deleted_at',(x->>'deleted_at')::timestamptz);
  if actual is distinct from expected or (actual->>'seq')::bigint not between baseline+1 and 9007199254740991
   or (actual->>'updated_at')::timestamptz is distinct from now()
  then raise exception 'recovery row not retained exactly' using errcode='40001';end if;
  baseline:=(actual->>'seq')::bigint;
  new_rows:=new_rows||jsonb_build_array(actual);
  inserted:=inserted||jsonb_build_array(jsonb_build_object('item_key',actual->'item_key','seq',actual->'seq'));
 end loop;
 select coalesce(jsonb_agg(v order by (v->>'item_key') collate "C"),'[]') into expected_rows
  from jsonb_array_elements((before_s->'current_rows')||new_rows) q(v);
 after_s:=ga_private.state_recovery_snapshot(p_user,p_day,p_doc,p_path,true);
 if after_s->'current_rows' is distinct from expected_rows or after_s->'source_revision' is distinct from before_s->'source_revision'
  or after_s->'review_ref' is distinct from before_s->'review_ref' or after_s->>'availability'<>'nothing_to_restore'
  or jsonb_array_length(inserted)<>jsonb_array_length(before_s->'missing_keys') or after_s->>'revision'=p_expected_revision
 then raise exception 'recovery changed unreviewed rows or dependencies' using errcode='40001';end if;
 insert into ga_private.state_recovery_receipts(auth_user_id,request_id,target,expected_revision,applied_revision,source_revision,review_ref,inserted)
 values(p_user,p_request_id,before_s->'target',p_expected_revision,after_s->>'revision',before_s->>'source_revision',before_s->>'review_ref',inserted)
 returning * into stored;
 if not found or stored.auth_user_id is distinct from p_user or stored.request_id is distinct from p_request_id or stored.target is distinct from before_s->'target'
  or stored.expected_revision is distinct from p_expected_revision or stored.applied_revision is distinct from after_s->>'revision'
  or stored.source_revision is distinct from before_s->>'source_revision' or stored.review_ref is distinct from before_s->>'review_ref' or stored.inserted is distinct from inserted
  or not exists(select from ga_private.state_recovery_receipts r where r.auth_user_id=p_user and r.request_id=p_request_id and to_jsonb(r)=to_jsonb(stored))
  or ga_private.state_recovery_snapshot(p_user,p_day,p_doc,p_path,true) is distinct from after_s
 then raise exception 'recovery receipt or rows not retained exactly' using errcode='40001';end if;
 return env||jsonb_build_object('status','saved','replayed',false,'applied_revision',stored.applied_revision,'source_revision',stored.source_revision,'inserted',stored.inserted,'current',after_s);
end $$;
revoke all on function ga_private.state_recovery_snapshot(uuid,date,text,text,boolean),ga_private.state_recovery_preview(uuid,date,text,text),ga_private.state_recovery_apply(uuid,date,text,text,text,uuid) from public,anon,authenticated,service_role;
do $$ declare r regclass;f regprocedure;role_name text;begin
 foreach r in array array['ga_private.state_recovery_access'::regclass,'ga_private.state_recovery_receipts'::regclass] loop
  if not exists(select from pg_class where oid=r and relrowsecurity and pg_get_userbyid(relowner)='postgres')
   or exists(select from pg_policy where polrelid=r) or exists(select from pg_trigger where tgrelid=r and not tgisinternal)
   or exists(select from pg_class c cross join lateral aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) a where c.oid=r and (a.grantee<>c.relowner or a.grantor<>c.relowner))
  then raise exception 'review private recovery registry';end if;
  foreach role_name in array array['anon','authenticated','service_role'] loop
   if has_table_privilege(role_name,r,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') or has_any_column_privilege(role_name,r,'SELECT,INSERT,UPDATE,REFERENCES')
   then raise exception 'review recovery registry grants';end if;
  end loop;
 end loop;
 foreach f in array array['ga_private.state_recovery_snapshot(uuid,date,text,text,boolean)'::regprocedure,'ga_private.state_recovery_preview(uuid,date,text,text)'::regprocedure,'ga_private.state_recovery_apply(uuid,date,text,text,text,uuid)'::regprocedure] loop
  if not exists(select from pg_proc where oid=f and not prosecdef and pg_get_userbyid(proowner)='postgres')
   or exists(select from pg_proc p cross join lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a where p.oid=f and (a.grantee<>p.proowner or a.grantor<>p.proowner))
  then raise exception 'review private recovery routine';end if;
  foreach role_name in array array['anon','authenticated','service_role'] loop
   if has_function_privilege(role_name,f,'execute') then raise exception 'review recovery routine grants';end if;
  end loop;
 end loop;
end $$;
commit;
