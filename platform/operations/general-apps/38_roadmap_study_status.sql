-- Review 3 REVIEW CANDIDATE ONLY. Requires the reviewed candidate 37.
-- Add evidence-bound status for the prepared Japanese-study sender. No hosted execution.
-- No historical receipt conversion, legacy RPC change, cutover or enrollment.
begin;
set local search_path=pg_catalog,public;
set local lock_timeout='5s';
set local statement_timeout='60s';
lock table public.akatsuki_requests,public.akatsuki_links,public.akatsuki_cursors,
 public.roadmap_suggestions,public.roadmap_suggestion_answers,public.roadmap_study_sessions in access exclusive mode;
lock table ga_private.roadmap_control,ga_private.roadmap_answer_receipts,
 ga_private.roadmap_study_report_receipts,ga_private.roadmap_study_report_pairs,ga_private.roadmap_study_sources in share mode;
lock table ga_private.roadmap_consumer_access,ga_private.roadmap_consumer_received,ga_private.roadmap_consumer_acknowledged in access exclusive mode;
do $$ declare expected record; relation regclass; begin
 if not exists(select from ga_private.roadmap_control where id and not paused) then raise exception 'review Roadmap control';end if;
 for expected in select * from (values
  ('akatsuki_requests','d859af562b848ed64ed6deeaf3900a6b','bdd73d58944c8fa9175cb65555163bad'),
  ('akatsuki_links','e58a695eede985cd1f0ad56c17444446','85a91168f3879ed50aab83c7d32ac69e'),
  ('akatsuki_cursors','14420495a085b480fcfe1dc9450a060a','029578ea1976d38c3982c17a0a0e6d8a'),
  ('roadmap_suggestions','b856cfbe3cc4fddc75f2f582a6263c89','f613f7151e3e3fc883fb847840533bc7'),
  ('roadmap_suggestion_answers','79d191986811090160fe2205d778e889','1f0bff451b876cbb35e5eb283609c54c'),
  ('roadmap_study_sessions','dde0138728990ecc7a2196e0d43ced68','3f4cb5667abe460795f38b6ae091375b')
 ) t(tbl,columns_hash,constraints_hash) loop
  relation:=format('public.%I',expected.tbl)::regclass;
  if not exists(select from pg_class where oid=relation and relkind='r' and relrowsecurity and pg_get_userbyid(relowner)='postgres')
   or (select md5(string_agg(a.attname||':'||format_type(a.atttypid,a.atttypmod)||':'||a.attnotnull::text||':'||coalesce(pg_get_expr(d.adbin,d.adrelid),''),'|' order by a.attnum))
    from pg_attribute a left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum where a.attrelid=relation and a.attnum>0 and not a.attisdropped) is distinct from expected.columns_hash
   or (select md5(string_agg(conname||':'||pg_get_constraintdef(oid)||':'||convalidated,E'\n' order by conname)) from pg_constraint where conrelid=relation) is distinct from expected.constraints_hash
   or exists(select from pg_trigger where tgrelid=relation and not tgisinternal)
   or (select count(*) from pg_policies where schemaname='public' and tablename=expected.tbl)<>1
   or not exists(select from pg_policies where schemaname='public' and tablename=expected.tbl and cmd='ALL' and roles='{authenticated}'
    and permissive='PERMISSIVE' and qual='(user_id = auth.uid())' and with_check=qual) then raise exception 'review hub protocol baseline: %',expected.tbl;end if;
 end loop;
 for expected in select * from (values
  ('public.ga_roadmap_answer_suggestion(jsonb,uuid)','1fa15e20dcfa7904309936a7f142117e'),
  ('public.ga_roadmap_receive_study_report(bigint)','91110bf2f842397f2895e5cd6baf4e81')
 ) t(signature,body_hash) loop
  if not exists(select from pg_proc where oid=expected.signature::regprocedure and prosecdef and pg_get_userbyid(proowner)='postgres'
   and proconfig=array['search_path=""','TimeZone=UTC'] and md5(replace(prosrc,chr(13),''))=expected.body_hash) then
   raise exception 'review consumer dependency: %',expected.signature;end if;
 end loop;
 if not exists(select from pg_proc where oid='ga_private.roadmap_hub_evidence(public.akatsuki_requests)'::regprocedure
  and not prosecdef and pg_get_userbyid(proowner)='postgres' and proconfig=array['search_path=""']
  and md5(replace(prosrc,chr(13),''))='d25a403fa4be670ca191e86a3dc8b081') then raise exception 'review candidate 21 evidence';end if;
end $$;

-- These private records are the authority for application/replay. Refuse new
-- policies, triggers, client grants or schema drift before relying on them.
do $$ declare expected record;relation regclass;role_name text;begin
 for expected in select * from (values
  ('roadmap_answer_receipts','5d29b9bc15ef0eb62fbf1ab6f457d58f','7537efa9f306b99962756c61d7a91751'),
  ('roadmap_study_report_receipts','4a98444a77a8aeb2b97aa53d7c469106','939fc7e156a88c305b4678fb729f097a'),
  ('roadmap_study_report_pairs','1cb2168274850006cb69fcc38de34455','a4cc0619fd7e7570c49cce04405bad7e'),
  ('roadmap_study_sources','334d87a8928e3968d10cf28f54e95cfa','a80ba117a4116ba6dce2c0d4c7c08de4')
 ) t(tbl,columns_hash,constraints_hash) loop
  relation:=format('ga_private.%I',expected.tbl)::regclass;
  if not exists(select from pg_class where oid=relation and relkind='r' and relrowsecurity and pg_get_userbyid(relowner)='postgres')
   or (select md5(string_agg(a.attname||':'||format_type(a.atttypid,a.atttypmod)||':'||a.attnotnull::text||':'||coalesce(pg_get_expr(d.adbin,d.adrelid),''),'|' order by a.attnum))
    from pg_attribute a left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum where a.attrelid=relation and a.attnum>0 and not a.attisdropped) is distinct from expected.columns_hash
   or (select md5(string_agg(conname||':'||pg_get_constraintdef(oid)||':'||convalidated,E'\n' order by conname)) from pg_constraint where conrelid=relation) is distinct from expected.constraints_hash
   or exists(select from pg_trigger where tgrelid=relation and not tgisinternal)
   or exists(select from pg_policy where polrelid=relation) then raise exception 'review private consumer receipt: %',expected.tbl;end if;
  -- Private receipt/source relations are owner-only. Inspect raw ACLs as well
  -- as effective rights: PUBLIC, unrelated/parent roles and grant options
  -- must not be hidden by role inheritance or by a table-only inquiry.
  if exists(select from pg_class c cross join lateral
     aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) x
     where c.oid=relation and (x.grantee<>c.relowner or x.grantor<>c.relowner))
   or exists(select from pg_attribute where attrelid=relation
     and attacl is not null and cardinality(attacl)>0) then
   raise exception 'review private consumer grant: %',expected.tbl;end if;
  foreach role_name in array array['anon','authenticated','service_role'] loop
   -- PostgreSQL 17 includes MAINTAIN; column privileges are independent of
   -- table-level grants. Grant options imply the corresponding privilege.
   if has_table_privilege(role_name,relation,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN')
    or has_any_column_privilege(role_name,relation,'SELECT,INSERT,UPDATE,REFERENCES') then
    raise exception 'review private consumer grant: %',expected.tbl;end if;
  end loop;
 end loop;
 if not exists(select from pg_proc where oid='public.roadmap_start_session(uuid,text,text)'::regprocedure and prosecdef
  and pg_get_userbyid(proowner)='postgres' and proconfig=array['search_path=""']
  and md5(replace(prosrc,chr(13),''))='e50d41426322e7c7d727cd5ad4f8b12b') then raise exception 'review candidate 03 session routine';end if;
end $$;


-- Candidate 37 must be intact. No change to existing grants or receipts.
-- Pin the exact signatures, bodies, owners and settings.
do $$ declare e record;f regprocedure;r regclass;role_name text;begin
 if current_user<>'postgres' or current_setting('server_version_num')::integer/10000<>17
 then raise exception 'review Review 3 installation owner/version';end if;
 if exists(select from pg_roles where rolname in ('anon','authenticated') and
  (rolsuper or rolbypassrls or rolcreaterole or rolcreatedb or rolreplication))
  or exists(select from pg_auth_members m join pg_roles p on p.oid=m.member where p.rolname in ('anon','authenticated'))
 then raise exception 'review Review 3 browser role authority';end if;
 for e in select * from (values
  ('ga_private.roadmap_consumer_event(bigint,text)','15b664d13062ab37da464619e808e9f3',false),
  ('public.ga_roadmap_answer_local_suggestion(jsonb,uuid)','824b83eed3ca71b146c793c2deca56b7',true),
  ('public.ga_roadmap_receive_suggestion_event(bigint,uuid,text)','8484e02cd15618603c95ea9d02c82230',true),
  ('public.ga_roadmap_receive_study_event(bigint)','5295d87475cbfc4d54727f538622d40f',true),
  ('public.ga_roadmap_ack_consumer_event(bigint)','c2d8d389e0b5ebbfdfc91ea91f0417e9',true),
  ('public.ga_roadmap_consumer_status(bigint)','7c9eaa3a40d5894bca2cdd6ddbbcb5bf',true)
 ) t(sig,body_hash,api) loop
  f:=to_regprocedure(e.sig);
  if f is null or not exists(select from pg_proc p where p.oid=f and pg_get_userbyid(p.proowner)='postgres'
   and p.prosecdef=e.api and p.provolatile='v'
   and p.proconfig=case when e.api then array['search_path=""','TimeZone=UTC'] else array['search_path=""'] end
   and md5(replace(p.prosrc,chr(13),''))=e.body_hash)
   or exists(select from pg_proc p cross join lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) x
    where p.oid=f and (x.grantor<>p.proowner or (x.grantee<>p.proowner and not(e.api and x.grantee='authenticated'::regrole and not x.is_grantable))))
  then raise exception 'review Review 3 exact candidate 37 routine: %',e.sig;end if;
  foreach role_name in array array['anon','authenticated','service_role'] loop
   if has_function_privilege(role_name,f,'execute') is distinct from (e.api and role_name='authenticated')
   then raise exception 'review Review 3 candidate 37 routine grants: %',e.sig;end if;
  end loop;
 end loop;
 foreach f in array array['public.ga_roadmap_answer_suggestion(jsonb,uuid)'::regprocedure,
   'public.ga_roadmap_receive_study_report(bigint)'::regprocedure,
   'ga_private.roadmap_hub_evidence(public.akatsuki_requests)'::regprocedure] loop
  if exists(select from pg_proc p cross join lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) x
   where p.oid=f and (x.grantee<>p.proowner or x.grantor<>p.proowner))
  then raise exception 'review Review 3 private dependency grants';end if;
  foreach role_name in array array['anon','authenticated','service_role'] loop
   if has_function_privilege(role_name,f,'execute') then raise exception 'review Review 3 private dependency execution';end if;
  end loop;
 end loop;
 for e in select * from (values
  ('roadmap_consumer_access','auth_user_id:uuid:true:|from_app:text:true:|kind:text:true:|enabled:boolean:true:false|review_ref:text:true:',
   array['CHECK ((kind = ANY (ARRAY[''suggestion.answered''::text, ''session.completed''::text])))','CHECK ((length(btrim(review_ref)) > 0))','PRIMARY KEY (auth_user_id, from_app, kind)']),
  ('roadmap_consumer_received','auth_user_id:uuid:true:|seq:bigint:true:|evidence:jsonb:true:|receipt_id:uuid:false:|outcome:text:true:|effect:jsonb:false:|received_at:timestamp with time zone:true:now()|normalized:jsonb:false:',
   array['PRIMARY KEY (auth_user_id, seq)']),
  ('roadmap_consumer_acknowledged','auth_user_id:uuid:true:|seq:bigint:true:|result:jsonb:true:|acknowledged_at:timestamp with time zone:true:now()',
   array['FOREIGN KEY (auth_user_id, seq) REFERENCES ga_private.roadmap_consumer_received(auth_user_id, seq)','PRIMARY KEY (auth_user_id, seq)'])
 ) t(name,cols,keys) loop
  r:=format('ga_private.%I',e.name)::regclass;
  if not exists(select from pg_class where oid=r and relkind='r' and not relispartition and relrowsecurity
   and not relforcerowsecurity and pg_get_userbyid(relowner)='postgres')
   or exists(select from pg_inherits where inhrelid=r or inhparent=r)
   or (select string_agg(a.attname||':'||format_type(a.atttypid,a.atttypmod)||':'||a.attnotnull::text||':'||coalesce(pg_get_expr(d.adbin,d.adrelid),''),'|' order by a.attnum)
    from pg_attribute a left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum where a.attrelid=r and a.attnum>0 and not a.attisdropped) is distinct from e.cols
   or (select array_agg(pg_get_constraintdef(oid) order by pg_get_constraintdef(oid)) from pg_constraint where conrelid=r) is distinct from e.keys
   or exists(select from pg_constraint where conrelid=r and (not convalidated or condeferrable))
   or exists(select from pg_trigger where tgrelid=r and not tgisinternal)
   or exists(select from pg_policy where polrelid=r)
   or exists(select from pg_class c cross join lateral aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) x
    where c.oid=r and (x.grantee<>c.relowner or x.grantor<>c.relowner))
   or exists(select from pg_attribute where attrelid=r and attacl is not null and cardinality(attacl)>0)
  then raise exception 'review Review 3 exact private consumer catalog: %',e.name;end if;
  foreach role_name in array array['anon','authenticated','service_role'] loop
   if has_table_privilege(role_name,r,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN')
    or has_any_column_privilege(role_name,r,'SELECT,INSERT,UPDATE,REFERENCES')
   then raise exception 'review Review 3 private consumer grants: %',e.name;end if;
  end loop;
 end loop;
end $$;

do $$begin
 if exists(select from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='public' and p.proname='ga_roadmap_study_status') then
  raise exception 'review 38: study status already exists or unexpected overload';
 end if;
end$$;

-- The public lookup is a precheck, not immutable proof. Compare the exact saved
-- effect while the same original event row remains locked through status replay.
create function public.ga_roadmap_study_status(p_seq bigint,p_expected jsonb) returns jsonb
language plpgsql security definer set search_path='' set timezone='UTC' as $$
declare event public.akatsuki_requests;
begin
 if jsonb_typeof(p_expected) is distinct from 'object' or octet_length(p_expected::text)>24576 then
  raise exception 'invalid original study evidence' using errcode='22023';
 end if;
 event:=ga_private.roadmap_consumer_event(p_seq,'session.completed');
 if ga_private.roadmap_hub_evidence(event) is distinct from p_expected then
  raise exception 'study original event evidence differs' using errcode='40001';
 end if;
 -- Candidate 37 retains the exact pending/delivered shape and revalidates
 -- private application evidence. Its locks are reentrant in this transaction.
 return public.ga_roadmap_consumer_status(p_seq);
end$$;
revoke all on function public.ga_roadmap_study_status(bigint,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.ga_roadmap_study_status(bigint,jsonb) to authenticated;
do $$declare f regprocedure:='public.ga_roadmap_study_status(bigint,jsonb)'::regprocedure;r text;begin
 if not exists(select from pg_proc p where p.oid=f and p.prosecdef and p.provolatile='v'
   and p.prorettype='jsonb'::regtype and pg_get_userbyid(p.proowner)='postgres'
   and p.proconfig=array['search_path=""','TimeZone=UTC'])
   or exists(select from pg_proc p cross join lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) x
    where p.oid=f and (x.grantor<>p.proowner or (x.grantee<>p.proowner and not(x.grantee='authenticated'::regrole and not x.is_grantable))))
 then raise exception 'review 38: resulting study status routine ACL';end if;
 foreach r in array array['anon','authenticated','service_role'] loop
  if has_function_privilege(r,f,'execute') is distinct from (r='authenticated')
  then raise exception 'review 38: resulting study status effective grant';end if;
 end loop;
end$$;
notify pgrst,'reload schema';
commit;
