-- REVIEW CANDIDATE ONLY. N5R-B after 01/03/23/27; no caller activation or hosted installation.
begin;
set local search_path=pg_catalog,public;
set local lock_timeout='5s';
set local statement_timeout='60s';
lock table public.akatsuki_state in access exclusive mode;
lock table ga_private.roadmap_control in share mode;
lock table ga_private.calendar_shared_access in share mode;
do $$ declare relation regclass:='public.akatsuki_state'::regclass;control regclass:='ga_private.roadmap_control'::regclass;role_name text; begin
 if not exists(select from pg_class where oid=relation and relkind='r' and relrowsecurity and pg_get_userbyid(relowner)='postgres')
 or (select md5(string_agg(a.attname||':'||format_type(a.atttypid,a.atttypmod)||':'||a.attnotnull::text||':'||coalesce(pg_get_expr(d.adbin,d.adrelid),''),'|' order by a.attnum))
 from pg_attribute a left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum where a.attrelid=relation and a.attnum>0 and not a.attisdropped) is distinct from '5c2c406a954ce832af041de9b3b341c1'
 or (select md5(string_agg(conname||':'||pg_get_constraintdef(oid)||':'||convalidated,E'\n' order by conname)) from pg_constraint where conrelid=relation) is distinct from '43b8d1d987d9604deb8208c9d3a2857b'
 or (select count(*) from pg_policies where schemaname='public' and tablename='akatsuki_state')<>1
 or not exists(select from pg_policies where schemaname='public' and tablename='akatsuki_state' and cmd='ALL' and roles='{authenticated}'
 and permissive='PERMISSIVE' and qual='(user_id = auth.uid())' and with_check=qual)
 then raise exception 'review calendar shared state catalog'; end if;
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


-- Read review is independent of the other app's writer capability. The consumer
-- string selects a reviewed resource; it is not proof of application identity.
create table ga_private.calendar_collection_access(
 auth_user_id uuid not null,consumer_app text not null,path text not null,
 enabled boolean not null default false,review_ref text not null check(length(btrim(review_ref))>0),
 primary key(auth_user_id,consumer_app,path),
 check((consumer_app='cal' and path in ('cycles','garbage'))
    or (consumer_app='sukkiri' and path in ('away','done','overrides','block','show','wm','garbage')))
);
alter table ga_private.calendar_collection_access enable row level security;
revoke all on ga_private.calendar_collection_access from public,anon,authenticated,service_role;

create function public.ga_calendar_collection_read(p_consumer text,p_path text) returns jsonb
language plpgsql security definer set search_path='' set timezone='UTC' set lock_timeout='5s' set statement_timeout='15s' as $$
declare actor uuid:=auth.uid();source_app text;n_total bigint;n_live bigint;n_scalar_live bigint;n_items bigint;n_bad bigint;
 max_seq bigint;min_seq bigint;payload_bytes bigint;records jsonb;state_name text;
begin
 if p_consumer is null or p_path is null or not (
 (p_consumer='cal' and p_path in ('cycles','garbage')) or
 (p_consumer='sukkiri' and p_path in ('away','done','overrides','block','show','wm','garbage'))) then
  raise exception 'unreviewed calendar collection scope' using errcode='22023';
 end if;
 source_app:=case when p_consumer='cal' then 'sukkiri' else 'cal' end;
 perform from ga_private.roadmap_control where id and not paused for share;
 if not found then raise exception 'calendar collection access denied' using errcode='42501';end if;
 perform from auth.users where id=actor and email_confirmed_at is not null and is_anonymous is false
 and coalesce(auth.jwt()->>'is_anonymous','false')='false' for share;
 if not found then raise exception 'calendar collection access denied' using errcode='42501';end if;
 perform from ga_private.calendar_collection_access g where g.auth_user_id=actor
 and g.consumer_app=p_consumer and g.path=p_path and g.enabled for share;
 if not found then raise exception 'calendar collection review required' using errcode='42501';end if;
 -- Match candidate 27's owner and relation lock order. A legacy DML transaction
 -- or scalar conversion must commit before either the count or the rows is read.
 perform pg_advisory_xact_lock(hashtextextended(actor::text,15015));
 lock table public.akatsuki_state in share mode;
 select count(*),count(*) filter(where s.deleted_at is null),
  count(*) filter(where s.item_key='' and s.deleted_at is null),
  count(*) filter(where s.item_key<>''),
  count(*) filter(where octet_length(s.item_key)>1024 or s.item_key~'[[:cntrl:]]'
   or (p_path in ('away','done','overrides','block','show','wm') and s.item_key<>'')
   or (p_path='cycles' and (left(s.item_key,3)<>'sk_' or length(s.item_key)<=3))),
  min(s.seq),max(s.seq),coalesce(sum(octet_length(to_jsonb(s)::text)),0)
 into n_total,n_live,n_scalar_live,n_items,n_bad,min_seq,max_seq,payload_bytes
 from public.akatsuki_state s
 where s.user_id=actor and s.doc='calapp_sukkiri' and s.path=p_path and s.owner_app=source_app;
 -- Refuse the entire read, not an apparent empty or truncated inventory.
 if n_total>1024 or payload_bytes>2097152 then
  raise exception 'calendar collection exceeds review limit' using errcode='22023';
 end if;
 if min_seq<0 or max_seq>9007199254740991 then
  raise exception 'unsafe calendar collection sequence' using errcode='22023';
 end if;
 select coalesce(jsonb_agg(jsonb_build_object(
  'protocol','calendar.shared.v1','owner',actor,
  'target',jsonb_build_object('doc','calapp_sukkiri','app',source_app,'path',p_path,'key',s.item_key),
  'revision',md5(to_jsonb(s)::text),'record',to_jsonb(s))
  order by s.item_key collate "C"),'[]'::jsonb)
 into records
 from public.akatsuki_state s
 where s.user_id=actor and s.doc='calapp_sukkiri' and s.path=p_path and s.owner_app=source_app;
 state_name:=case
  when n_total=0 then 'absent'
  when n_bad>0 then 'unreviewed'
  -- Live scalar plus ANY retained item row, even a tombstone, is a hold.
  when n_scalar_live>0 and n_items>0 then 'mixed'
  when n_live=0 then 'deleted'
  when n_scalar_live>0 then 'scalar'
  else 'items' end;
 return jsonb_build_object('protocol','calendar.shared.collection.v1','owner',actor,
  'consumer',p_consumer,'source_app',source_app,'doc','calapp_sukkiri','path',p_path,
  'status',state_name,'revision',case when n_total=0 then null else md5(records::text) end,
  'max_seq',max_seq,'records',records);
end $$;
revoke all on function public.ga_calendar_collection_read(text,text) from public,anon,authenticated,service_role;
grant execute on function public.ga_calendar_collection_read(text,text) to authenticated;
-- Reject effective/inherited grants and unexpected owners, including default
-- grants on the private registry. No existing ACLs are relaxed.
do $$ declare role_name text;r regclass:='ga_private.calendar_collection_access'::regclass;
 f regprocedure:='public.ga_calendar_collection_read(text,text)'::regprocedure;begin
 if not exists(select from pg_class where oid=r and relkind='r' and relrowsecurity and pg_get_userbyid(relowner)='postgres')
 or exists(select from pg_policy where polrelid=r)
 or exists(select from pg_trigger where tgrelid=r and not tgisinternal)
 or exists(select from pg_class c cross join lateral aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) x
  where c.oid=r and (x.grantee<>c.relowner or x.grantor<>c.relowner))
 or exists(select from pg_attribute where attrelid=r and attacl is not null and cardinality(attacl)>0)
 then raise exception 'review calendar collection registry ownership or ACL';end if;
 if not exists(select from pg_proc where oid=f and prosecdef and pg_get_userbyid(proowner)='postgres'
  and 'search_path=""'=any(proconfig))
 or exists(select from pg_proc p cross join lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) x
  where p.oid=f and (x.grantor<>p.proowner or (x.grantee<>p.proowner and
   not (x.grantee=(select oid from pg_roles where rolname='authenticated') and not x.is_grantable))))
 then raise exception 'review calendar collection routine ownership or ACL';end if;
 foreach role_name in array array['anon','authenticated','service_role'] loop
  if has_table_privilege(role_name,r,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
  or has_any_column_privilege(role_name,r,'SELECT,INSERT,UPDATE,REFERENCES')
  then raise exception 'review private calendar collection grants';end if;
  if current_setting('server_version_num')::integer>=170000 then
   if has_table_privilege(role_name,r,'MAINTAIN') then raise exception 'review private calendar collection maintenance grant';end if;
  end if;
  if has_function_privilege(role_name,f,'execute') is distinct from (role_name='authenticated')
  then raise exception 'review calendar collection function grants';end if;
 end loop;
end $$;
notify pgrst,'reload schema';
commit;
