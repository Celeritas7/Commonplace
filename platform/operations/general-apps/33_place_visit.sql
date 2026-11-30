-- N7A REVIEW CANDIDATE ONLY. Explicit place/visit naming, no detector changes.
-- R018_B + R023 + R035 snapshot; no live application rows or enrollment.
begin;
set local search_path=pg_catalog,public;
set local lock_timeout='5s';
set local statement_timeout='60s';
lock table ga_private.roadmap_control in share mode;
lock table public.akatsuki_places,public.akatsuki_visits,public.akatsuki_vocab in share mode;
do $$ declare dep record;r regclass;role_name text;control regclass:='ga_private.roadmap_control'::regclass;begin
 if current_user<>'postgres' then raise exception 'review location installation owner';end if;
 for dep in select * from (values ('akatsuki_places','SELECT'),('akatsuki_visits','ALL'),('akatsuki_vocab','ALL')) t(name,cmd) loop
  r:=format('public.%I',dep.name)::regclass;
  if not exists(select from pg_class where oid=r and relkind='r' and relrowsecurity and pg_get_userbyid(relowner)='postgres')
   or (select count(*) from pg_policy where polrelid=r)<>1
   or not exists(select from pg_policies where schemaname='public' and tablename=dep.name and cmd=dep.cmd
    and roles='{authenticated}' and permissive='PERMISSIVE' and qual='(user_id = auth.uid())'
    and (case when dep.cmd='ALL' then with_check=qual else with_check is null end))
   or exists(select from pg_trigger where tgrelid=r and not tgisinternal)
  then raise exception 'review location dependency ownership or triggers: %',dep.name;end if;
 end loop;
 r:='public.akatsuki_places'::regclass;
 if (select md5(string_agg(a.attname||':'||format_type(a.atttypid,a.atttypmod)||':'||a.attnotnull::text||':'||coalesce(pg_get_expr(d.adbin,d.adrelid),''),'|' order by a.attnum))
  from pg_attribute a left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum where a.attrelid=r and a.attnum>0 and not a.attisdropped) is distinct from '69fd33ce01167246d1adea1cbd163f16'
  or (select md5(string_agg(conname||':'||pg_get_constraintdef(oid)||':'||convalidated,E'\n' order by conname)) from pg_constraint where conrelid=r) is distinct from 'fedf5fb730f278376b9abaffd0ee888f'
  or not exists(select from pg_proc where oid='public.akatsuki_place_slug(text)'::regprocedure and not prosecdef and pg_get_userbyid(proowner)='postgres' and proconfig is null and md5(replace(prosrc,chr(13),''))='13900d7e6f74e91a26c1d09a7ef17c06')
 then raise exception 'review candidate 23 place catalog';end if;
 r:='public.akatsuki_visits'::regclass;
 if (select string_agg(attname||':'||format_type(atttypid,atttypmod)||':'||attnotnull::text,'|' order by attnum) from pg_attribute where attrelid=r and attnum>0 and not attisdropped) is distinct from
 'user_id:uuid:true|device:text:true|since:timestamp with time zone:true|until:timestamp with time zone:false|last_seen_at:timestamp with time zone:true|lat:double precision:true|lng:double precision:true|radius_m:integer:true|acc_m:integer:false|anchor_id:text:false|place_id:text:false|end_reason:text:false|merged_into:bigint:false|source_app:text:true|seq:bigint:true|updated_seq:bigint:true'
 or not exists(select from pg_constraint where conrelid=r and contype='p' and convalidated and not condeferrable and pg_get_constraintdef(oid)='PRIMARY KEY (user_id, device, since)')
 or exists(select from pg_constraint where conrelid=r and (not convalidated or condeferrable))
 or not exists(select from pg_constraint where conrelid='public.akatsuki_vocab'::regclass and contype='p' and convalidated and not condeferrable and pg_get_constraintdef(oid)='PRIMARY KEY (user_id, ns, id)')
 or not exists(select from pg_attribute where attrelid='public.akatsuki_vocab'::regclass and attname='schema' and atttypid='jsonb'::regtype and not attisdropped)
 then raise exception 'review R018 visit/vocab catalog';end if;
 if not exists(select from ga_private.roadmap_control where id and not paused)
  or not exists(select from pg_class where oid=control and relkind='r' and relrowsecurity and pg_get_userbyid(relowner)='postgres')
  or exists(select from pg_trigger where tgrelid=control and not tgisinternal)
  or exists(select from pg_policy where polrelid=control)
  or exists(select from pg_class c cross join lateral aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) x where c.oid=control and (x.grantee<>c.relowner or x.grantor<>c.relowner))
  or exists(select from pg_attribute where attrelid=control and attacl is not null and cardinality(attacl)>0)
 then raise exception 'review shared pause control';end if;
 foreach role_name in array array['anon','authenticated','service_role'] loop
  if has_table_privilege(role_name,control,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
   or has_any_column_privilege(role_name,control,'SELECT,INSERT,UPDATE,REFERENCES')
  then raise exception 'review shared pause grants';end if;
 end loop;
end $$;
create table ga_private.place_visit_access(
 auth_user_id uuid primary key,enabled boolean not null default false,
 review_ref text not null check(length(btrim(review_ref))>0)
);
create table ga_private.place_visit_outcomes(
 auth_user_id uuid not null,request_id uuid not null,target jsonb not null,
 expected_revision text not null check(expected_revision~'^[0-9a-f]{32}$'),
 change jsonb not null,outcome text not null check(outcome in ('saved','rejected')),
 applied_revision text,rejection_code text,labelled jsonb,created_at timestamptz not null default now(),
 primary key(auth_user_id,request_id),
 check(octet_length(target::text)<=4096 and octet_length(change::text)<=8192),
 check((outcome='saved' and applied_revision is not null and applied_revision~'^[0-9a-f]{32}$' and rejection_code is null and jsonb_typeof(labelled)='array')
  or (outcome='rejected' and applied_revision is null and labelled is null and rejection_code is not null and rejection_code in
    ('visit_missing','visit_closed','invalid_change','place_missing','place_exists','place_retired','place_live','coordinate_review','place_far','name_collision','class_unavailable')))
);
alter table ga_private.place_visit_access enable row level security;
alter table ga_private.place_visit_outcomes enable row level security;
revoke all on ga_private.place_visit_access,ga_private.place_visit_outcomes from public,anon,authenticated,service_role;

-- R018 distance formula, bounded to its mathematical domain at antipodes.
create function ga_private.place_visit_distance(a double precision,b double precision,c double precision,d double precision)
returns double precision language sql immutable strict set search_path='' as $$
 select 6371000 * 2 * asin(sqrt(least(1::double precision,greatest(0::double precision,
 power(sin(radians(c-a)/2),2)+cos(radians(a))*cos(radians(c))*power(sin(radians(d-b)/2),2)))))
$$;
create function ga_private.place_visit_snapshot(p_target jsonb,p_write boolean) returns jsonb
language plpgsql set search_path='' set timezone='UTC' as $$
declare actor uuid:=auth.uid();stamp timestamptz;v public.akatsuki_visits;place jsonb;classes jsonb;affected jsonb:='[]';s jsonb;availability text:='missing';
begin
 perform from ga_private.roadmap_control where id and not paused for share;
 if not found then raise exception 'place visit access denied' using errcode='42501';end if;
 perform from auth.users where id=actor and email_confirmed_at is not null and is_anonymous is false
  and coalesce(auth.jwt()->>'is_anonymous','false')='false' for share;
 if not found then raise exception 'place visit access denied' using errcode='42501';end if;
 perform from ga_private.place_visit_access where auth_user_id=actor and enabled for share;
 if not found then raise exception 'place visit review required' using errcode='42501';end if;
 if jsonb_typeof(p_target) is distinct from 'object' or octet_length(p_target::text)>4096 then raise exception 'invalid location target' using errcode='22023';end if;
 if (select count(*) from jsonb_object_keys(p_target))<>3 or not p_target ?& array['device','since','place_id']
  or exists(select from jsonb_each(p_target) x where jsonb_typeof(x.value)<>'string')
  or length(btrim(p_target->>'device')) not between 1 and 160 or (p_target->>'device')~'[[:cntrl:]]'
  or length(btrim(p_target->>'place_id')) not between 1 and 160 or (p_target->>'place_id')~'[[:cntrl:]]'
  or (p_target->>'since')!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}([.][0-9]{1,6})?(Z|[+-][0-9]{2}:[0-9]{2})$'
 then raise exception 'invalid location target' using errcode='22023';end if;
 begin stamp:=(p_target->>'since')::timestamptz;
 exception when datetime_field_overflow or invalid_datetime_format then raise exception 'invalid visit time' using errcode='22023';end;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,15015));
 -- Serializes candidate 23 and also legacy row writers, including creation
 -- of a new nearby visit, retirement and name-collision races.
 if p_write then lock table public.akatsuki_places,public.akatsuki_visits in share row exclusive mode;
 else lock table public.akatsuki_places,public.akatsuki_visits in share mode;end if;
 lock table public.akatsuki_vocab in share mode;
 select * into v from public.akatsuki_visits where user_id=actor and device=p_target->>'device' and since=stamp;
 if found then
  if v.seq not between 1 and 9007199254740991 or v.updated_seq not between 1 and 9007199254740991
   or v.lat not between -90 and 90 or v.lng not between -180 and 180
   or not isfinite(v.since) or not isfinite(v.last_seen_at)
  then raise exception 'legacy visit requires reconciliation' using errcode='22023';end if;
  select to_jsonb(p) into place from public.akatsuki_places p where user_id=actor and id=p_target->>'place_id';
  if place is not null and ((place->>'seq')::bigint not between 1 and 9007199254740991 or octet_length(place::text)>131072)
   then raise exception 'legacy place requires reconciliation' using errcode='22023';end if;
  select schema into classes from public.akatsuki_vocab where user_id=actor and ns='enum' and id='place_class';
  if v.until is not null or v.merged_into is not null or v.since<=now()-interval '30 days' then availability:='closed';
  else
   availability:='open';
   select coalesce(jsonb_agg(to_jsonb(x) order by x.device,x.since),'[]') into affected from (
    select q.* from public.akatsuki_visits q where q.user_id=actor and q.merged_into is null and q.since>now()-interval '30 days'
     and ((q.device=v.device and q.since=v.since) or (q.place_id is null and q.lat between -90 and 90 and q.lng between -180 and 180
      and ga_private.place_visit_distance(q.lat,q.lng,v.lat,v.lng)<=100))
    order by q.device,q.since limit 1025) x;
   if jsonb_array_length(affected)>1024 or octet_length(affected::text)>524288 or exists(select from jsonb_array_elements(affected) x
    where (x->>'seq')::bigint not between 1 and 9007199254740991 or (x->>'updated_seq')::bigint not between 1 and 9007199254740991)
   then raise exception 'visit collection requires reconciliation' using errcode='22023';end if;
  end if;
 end if;
 s:=jsonb_build_object('protocol','place.visit.v1','owner',actor,'target',p_target,'availability',availability,
  'visit',case when availability='missing' then null else to_jsonb(v) end,'place',place,'classes',classes,'affected',affected);
 if octet_length(s::text)>786432 then raise exception 'place visit review too large' using errcode='22023';end if;
 return s||jsonb_build_object('revision',md5(s::text));
end $$;
create function public.ga_place_visit_read(p_target jsonb) returns jsonb
language plpgsql security definer set search_path='' set timezone='UTC' as $$
begin return ga_private.place_visit_snapshot(p_target,false);end $$;
create function public.ga_place_visit_write(p_target jsonb,p_expected_revision text,p_change jsonb,p_request_id uuid) returns jsonb
language plpgsql security definer set search_path='' set timezone='UTC' as $$
declare actor uuid:=auth.uid();before_s jsonb;after_s jsonb;prior ga_private.place_visit_outcomes;stored ga_private.place_visit_outcomes;
 op text:=p_change->>'op';reason text;env jsonb;applied text;old_place public.akatsuki_places;desired public.akatsuki_places;
 actual jsonb;old_v jsonb;want_v jsonb;changed jsonb:='[]';labels jsonb:='[]';names text[];lat double precision;lng double precision;
 move_pin boolean;restore_place boolean;new_seq bigint;
begin
 before_s:=ga_private.place_visit_snapshot(p_target,true);
 if p_request_id is null or p_expected_revision is null or p_expected_revision!~'^[0-9a-f]{32}$'
  or jsonb_typeof(p_change) is distinct from 'object' or octet_length(p_change::text)>8192
 then raise exception 'invalid place visit envelope' using errcode='22023';end if;
 env:=jsonb_build_object('protocol','place.visit.v1','owner',actor,'target',p_target,'expected_revision',p_expected_revision,'change',p_change,'request_id',p_request_id);
 select * into prior from ga_private.place_visit_outcomes where auth_user_id=actor and request_id=p_request_id;
 if found then
  if prior.target is distinct from p_target or prior.expected_revision is distinct from p_expected_revision or prior.change is distinct from p_change
   then raise exception 'place visit UUID reused for different request' using errcode='22023';end if;
  return env||jsonb_build_object('status',prior.outcome,'replayed',true,'current',before_s)||
    case when prior.outcome='saved' then jsonb_build_object('applied_revision',prior.applied_revision,'labelled',prior.labelled)
    else jsonb_build_object('rejection_code',prior.rejection_code,'rejected_revision',prior.expected_revision) end;
 end if;
 if before_s->>'revision'<>p_expected_revision then return env||jsonb_build_object('status','conflict','replayed',false,'current',before_s);end if;
 -- Only bounded, exact pre-DML refusals are terminal. Unexpected SQL errors
 -- retain uncertainty; no exception handler turns attempted DML into rejection.
 if before_s->>'availability'='missing' then reason:='visit_missing';
 elsif before_s->>'availability'='closed' then reason:='visit_closed';
 elsif jsonb_typeof(p_change->'op') is distinct from 'string' or op not in ('create','assign','pin','move','restore','restore_pin','restore_move')
   or (op<>'create' and (select count(*) from jsonb_object_keys(p_change))<>1)
 then reason:='invalid_change';end if;
 select * into old_place from public.akatsuki_places where user_id=actor and id=p_target->>'place_id';
 desired:=old_place;
 lat:=(before_s->'visit'->>'lat')::double precision;lng:=(before_s->'visit'->>'lng')::double precision;
 move_pin:=op in ('pin','move','restore_pin','restore_move','create');
 restore_place:=op in ('restore','restore_pin','restore_move');
 if reason is null then
  if op='create' then
   if old_place.id is not null then reason:='place_exists';
   elsif (select count(*) from jsonb_object_keys(p_change))<>3 or not p_change ?& array['op','label','class']
    or jsonb_typeof(p_change->'label') is distinct from 'string' or length(btrim(p_change->>'label')) not between 1 and 160
    or p_change->>'label'<>btrim(p_change->>'label') or (p_change->>'label')~'[[:cntrl:]]'
    or jsonb_typeof(p_change->'class') is distinct from 'string' then reason:='invalid_change';
   elsif p_change->>'class' not in ('home','office','transit','cafe','out')
    or not coalesce(jsonb_typeof(before_s->'classes'->'values')='array' and (before_s->'classes'->'values') ? (p_change->>'class'),false)
    then reason:='class_unavailable';
   else desired.user_id:=actor;desired.id:=p_target->>'place_id';desired.label:=p_change->>'label';desired.class:=p_change->>'class';
    desired.aliases:='{}';desired.ord:=100;desired.added_by:='akatsuki';desired.created_at:=now();
   end if;
  elsif old_place.id is null then reason:='place_missing';
  elsif old_place.retired_at is not null and not restore_place then reason:='place_retired';
  elsif old_place.retired_at is null and restore_place then reason:='place_live';
  elsif (old_place.lat is null) is distinct from (old_place.lng is null)
    or (old_place.lat is not null and (old_place.lat not between -90 and 90 or old_place.lng not between -180 and 180))
    or (old_place.radius_m is not null and old_place.radius_m<=0) then reason:='coordinate_review';
  elsif op in ('pin','restore_pin') and old_place.lat is not null
     or op in ('assign','move','restore','restore_move') and old_place.lat is null then reason:='coordinate_review';
  elsif op in ('assign','restore') and ga_private.place_visit_distance(old_place.lat,old_place.lng,lat,lng)>coalesce(old_place.radius_m,100)
   then reason:='place_far';
  end if;
 end if;
 if reason is null and (op='create' or restore_place) then
  names:=desired.aliases||array[desired.label,desired.id];
  if exists(select from public.akatsuki_places p cross join lateral unnest(p.aliases||array[p.label,p.id]) theirs cross join unnest(names) ours
   where p.user_id=actor and p.id<>desired.id and p.retired_at is null and
    (lower(btrim(theirs))=lower(btrim(ours)) or public.akatsuki_place_slug(ours)<>'' and public.akatsuki_place_slug(theirs)=public.akatsuki_place_slug(ours)))
  then reason:='name_collision';end if;
 end if;
 if reason is null then
  if move_pin then desired.lat:=lat;desired.lng:=lng;desired.radius_m:=coalesce(desired.radius_m,100);end if;
  if restore_place then desired.retired_at:=null;end if;
  if op='create' or move_pin or restore_place then
   desired.seq:=nextval('public.akatsuki_seq');desired.updated_at:=now();
   if op='create' then
    insert into public.akatsuki_places(user_id,id,label,class,aliases,ord,lat,lng,radius_m,added_by,seq,created_at,updated_at,retired_at)
      values(desired.user_id,desired.id,desired.label,desired.class,desired.aliases,desired.ord,desired.lat,desired.lng,desired.radius_m,desired.added_by,desired.seq,desired.created_at,desired.updated_at,desired.retired_at)
      returning to_jsonb(akatsuki_places) into actual;
   else
    update public.akatsuki_places p set lat=desired.lat,lng=desired.lng,radius_m=desired.radius_m,retired_at=desired.retired_at,seq=desired.seq,updated_at=desired.updated_at
     where p.user_id=actor and p.id=desired.id returning to_jsonb(p) into actual;
   end if;
   if not found or actual is distinct from to_jsonb(desired) then raise exception 'place save not retained exactly' using errcode='40001';end if;
  end if;
  for old_v in select value from jsonb_array_elements(before_s->'affected') loop
   new_seq:=nextval('public.akatsuki_seq');
   want_v:=old_v||jsonb_build_object('place_id',desired.id,'updated_seq',new_seq);
   update public.akatsuki_visits v set place_id=desired.id,updated_seq=new_seq
    where v.user_id=actor and v.device=old_v->>'device' and v.since=(old_v->>'since')::timestamptz
    returning to_jsonb(v) into actual;
   if not found or actual is distinct from want_v then raise exception 'visit label not retained exactly' using errcode='40001';end if;
   changed:=changed||jsonb_build_array(want_v);
   labels:=labels||jsonb_build_array(jsonb_build_object('device',actual->'device','since',actual->'since','seq',actual->'seq','updated_seq',actual->'updated_seq'));
  end loop;
  after_s:=ga_private.place_visit_snapshot(p_target,true);applied:=after_s->>'revision';
  if applied is null or applied=p_expected_revision or after_s->>'availability'<>'open'
   or after_s->'place' is distinct from to_jsonb(desired) or jsonb_array_length(labels)=0
   or after_s->'classes' is distinct from before_s->'classes'
   or jsonb_array_length(after_s->'affected')<>1
   then raise exception 'location mutation changed reviewed dependencies' using errcode='40001';end if;
 else after_s:=before_s;end if;
 insert into ga_private.place_visit_outcomes(auth_user_id,request_id,target,expected_revision,change,outcome,applied_revision,rejection_code,labelled)
 values(actor,p_request_id,p_target,p_expected_revision,p_change,case when reason is null then 'saved' else 'rejected' end,applied,reason,case when reason is null then labels else null end)
 returning * into stored;
 if not found or stored.auth_user_id is distinct from actor or stored.request_id is distinct from p_request_id
  or stored.target is distinct from p_target or stored.expected_revision is distinct from p_expected_revision or stored.change is distinct from p_change
  or stored.outcome is distinct from (case when reason is null then 'saved' else 'rejected' end)
  or stored.applied_revision is distinct from applied or stored.rejection_code is distinct from reason
  or stored.labelled is distinct from (case when reason is null then labels else null end)
  or not exists(select from ga_private.place_visit_outcomes x where x.auth_user_id=actor and x.request_id=p_request_id and to_jsonb(x)=to_jsonb(stored))
  or ga_private.place_visit_snapshot(p_target,true) is distinct from after_s
  or exists(select from jsonb_array_elements(changed) q where not exists(select from public.akatsuki_visits v
    where v.user_id=actor and v.device=q->>'device' and v.since=(q->>'since')::timestamptz and to_jsonb(v)=q))
 then raise exception 'location outcome or dependencies not retained exactly' using errcode='40001';end if;
 return env||jsonb_build_object('status',stored.outcome,'replayed',false,'current',after_s)||
  case when reason is null then jsonb_build_object('applied_revision',applied,'labelled',labels)
  else jsonb_build_object('rejection_code',reason,'rejected_revision',p_expected_revision) end;
end $$;
revoke all on function ga_private.place_visit_distance(double precision,double precision,double precision,double precision),ga_private.place_visit_snapshot(jsonb,boolean) from public,anon,authenticated,service_role;
revoke all on function public.ga_place_visit_read(jsonb),public.ga_place_visit_write(jsonb,text,jsonb,uuid) from public,anon,authenticated,service_role;
grant execute on function public.ga_place_visit_read(jsonb),public.ga_place_visit_write(jsonb,text,jsonb,uuid) to authenticated;
do $$ declare r regclass;f regprocedure;role_name text;is_public boolean;begin
 foreach r in array array['ga_private.place_visit_access'::regclass,'ga_private.place_visit_outcomes'::regclass] loop
  if not exists(select from pg_class where oid=r and relkind='r' and relrowsecurity and pg_get_userbyid(relowner)='postgres')
   or exists(select from pg_policy where polrelid=r) or exists(select from pg_trigger where tgrelid=r and not tgisinternal)
   or exists(select from pg_class c cross join lateral aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) x
    where c.oid=r and (x.grantee<>c.relowner or x.grantor<>c.relowner))
   or exists(select from pg_attribute where attrelid=r and attacl is not null and cardinality(attacl)>0)
   then raise exception 'review private location registry';end if;
  foreach role_name in array array['anon','authenticated','service_role'] loop
   if has_table_privilege(role_name,r,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    or has_any_column_privilege(role_name,r,'SELECT,INSERT,UPDATE,REFERENCES') then raise exception 'review location registry grants';end if;
   if current_setting('server_version_num')::integer>=170000 then
    if has_table_privilege(role_name,r,'MAINTAIN') then raise exception 'review location registry maintenance grant';end if;
   end if;
  end loop;
 end loop;
 foreach f in array array['ga_private.place_visit_distance(double precision,double precision,double precision,double precision)'::regprocedure,'ga_private.place_visit_snapshot(jsonb,boolean)'::regprocedure,
 'public.ga_place_visit_read(jsonb)'::regprocedure,'public.ga_place_visit_write(jsonb,text,jsonb,uuid)'::regprocedure] loop
  is_public:=f in ('public.ga_place_visit_read(jsonb)'::regprocedure,'public.ga_place_visit_write(jsonb,text,jsonb,uuid)'::regprocedure);
  if not exists(select from pg_proc p where p.oid=f and p.prosecdef=is_public and pg_get_userbyid(p.proowner)='postgres' and 'search_path=""'=any(p.proconfig))
   or exists(select from pg_proc p cross join lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) x
    where p.oid=f and (x.grantor<>p.proowner or (x.grantee<>p.proowner and not
     (is_public and x.grantee=(select oid from pg_roles where rolname='authenticated') and not x.is_grantable))))
  then raise exception 'review location routine ownership or grants';end if;
  foreach role_name in array array['anon','authenticated','service_role'] loop
   if has_function_privilege(role_name,f,'execute') is distinct from (is_public and role_name='authenticated')
    then raise exception 'review location routine grants';end if;
  end loop;
 end loop;
end $$;
notify pgrst,'reload schema';
commit;
