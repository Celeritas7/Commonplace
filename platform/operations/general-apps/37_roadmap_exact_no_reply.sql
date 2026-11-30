-- C4-R-A REVIEW CANDIDATE ONLY. Follow reviewed candidate 22.
-- R022/R020 no-reply correction; preserve old event/receipt evidence.
-- Exclusive administrator change window. No hosted installation or enrollment.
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


-- Existing candidate 22 must be intact. No new grants or automatic receipt
-- conversion. Pin the old signatures, exact bodies, owners and settings.
do $$ declare e record;f regprocedure;r regclass;role_name text;begin
 if current_user<>'postgres' or current_setting('server_version_num')::integer/10000<>17
 then raise exception 'review C4-R installation owner/version';end if;
 if exists(select from pg_roles where rolname in ('anon','authenticated') and
  (rolsuper or rolbypassrls or rolcreaterole or rolcreatedb or rolreplication))
  or exists(select from pg_auth_members m join pg_roles p on p.oid=m.member where p.rolname in ('anon','authenticated'))
 then raise exception 'review C4-R browser role authority';end if;
 for e in select * from (values
  ('ga_private.roadmap_consumer_event(bigint,text)','bde32108a3dda6bee0bde628bca3ba33',false),
  ('public.ga_roadmap_answer_local_suggestion(jsonb,uuid)','824b83eed3ca71b146c793c2deca56b7',true),
  ('public.ga_roadmap_receive_suggestion_event(bigint,uuid,text)','2de8556fb9bd0d703c17b86a8fb9cc07',true),
  ('public.ga_roadmap_receive_study_event(bigint)','d8a701d51570d4f79a9810c2fe2472e5',true),
  ('public.ga_roadmap_ack_consumer_event(bigint)','1f68f6f358dac27a2289149ac6c537cd',true),
  ('public.ga_roadmap_consumer_status(bigint)','c17f2721683dc46c535b5a37c1e155a9',true)
 ) t(sig,body_hash,api) loop
  f:=to_regprocedure(e.sig);
  if f is null or not exists(select from pg_proc p where p.oid=f and pg_get_userbyid(p.proowner)='postgres'
   and p.prosecdef=e.api and p.provolatile='v'
   and p.proconfig=case when e.api then array['search_path=""','TimeZone=UTC'] else array['search_path=""'] end
   and md5(replace(p.prosrc,chr(13),''))=e.body_hash)
   or exists(select from pg_proc p cross join lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) x
    where p.oid=f and (x.grantor<>p.proowner or (x.grantee<>p.proowner and not(e.api and x.grantee='authenticated'::regrole and not x.is_grantable))))
  then raise exception 'review C4-R exact candidate 22 routine: %',e.sig;end if;
  foreach role_name in array array['anon','authenticated','service_role'] loop
   if has_function_privilege(role_name,f,'execute') is distinct from (e.api and role_name='authenticated')
   then raise exception 'review C4-R candidate 22 routine grants: %',e.sig;end if;
  end loop;
 end loop;
 foreach f in array array['public.ga_roadmap_answer_suggestion(jsonb,uuid)'::regprocedure,
   'public.ga_roadmap_receive_study_report(bigint)'::regprocedure,
   'ga_private.roadmap_hub_evidence(public.akatsuki_requests)'::regprocedure] loop
  if exists(select from pg_proc p cross join lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) x
   where p.oid=f and (x.grantee<>p.proowner or x.grantor<>p.proowner))
  then raise exception 'review C4-R private dependency grants';end if;
  foreach role_name in array array['anon','authenticated','service_role'] loop
   if has_function_privilege(role_name,f,'execute') then raise exception 'review C4-R private dependency execution';end if;
  end loop;
 end loop;
 for e in select * from (values
  ('roadmap_consumer_access','auth_user_id:uuid:true:|from_app:text:true:|kind:text:true:|enabled:boolean:true:false|review_ref:text:true:',
   array['CHECK ((kind = ANY (ARRAY[''suggestion.answered''::text, ''session.completed''::text])))','CHECK ((length(btrim(review_ref)) > 0))','PRIMARY KEY (auth_user_id, from_app, kind)']),
  ('roadmap_consumer_received','auth_user_id:uuid:true:|seq:bigint:true:|evidence:jsonb:true:|receipt_id:uuid:false:|outcome:text:true:|effect:jsonb:false:|received_at:timestamp with time zone:true:now()',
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
  then raise exception 'review C4-R exact private consumer catalog: %',e.name;end if;
  foreach role_name in array array['anon','authenticated','service_role'] loop
   if has_table_privilege(role_name,r,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN')
    or has_any_column_privilege(role_name,r,'SELECT,INSERT,UPDATE,REFERENCES')
   then raise exception 'review C4-R private consumer grants: %',e.name;end if;
  end loop;
 end loop;
end $$;
-- No default/backfill. Existing receive evidence remains intact. A pre-upgrade
-- suggestion receipt lacks the new normalized proof and is explicitly held.
alter table ga_private.roadmap_consumer_received add column normalized jsonb;

create or replace function ga_private.roadmap_consumer_event(p_seq bigint,p_kind text) returns public.akatsuki_requests
language plpgsql set search_path='' as $$
declare actor uuid:=auth.uid();event public.akatsuki_requests;received ga_private.roadmap_consumer_received;ack ga_private.roadmap_consumer_acknowledged;
begin
 perform from ga_private.roadmap_control where id and not paused for share;
 if not found then raise exception 'consumer access denied' using errcode='42501';end if;
 perform from auth.users where id=actor and email_confirmed_at is not null and is_anonymous is false
  and coalesce(auth.jwt()->>'is_anonymous','false')='false' for share;
 if not found then raise exception 'consumer access denied' using errcode='42501';end if;
 if p_seq is null or p_seq<1 or p_seq>9007199254740991 then raise exception 'invalid consumer sequence' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,15015));
 select * into event from public.akatsuki_requests where seq=p_seq and user_id=actor for update;
 if not found then raise exception 'consumer event unavailable' using errcode='42501';end if;
 if event.to_app<>'rm' or event.kind not in ('suggestion.answered','session.completed') or p_kind is not null and event.kind<>p_kind then
  raise exception 'unexpected consumer event contract' using errcode='22023';end if;
 perform from ga_private.roadmap_consumer_access where auth_user_id=actor and from_app=event.from_app and kind=event.kind and enabled for share;
 if not found then raise exception 'consumer source review required' using errcode='42501';end if;
 if event.kind='suggestion.answered' and event.from_app not in ('wf','cost','sukkiri','cal','scriptura','jlpt','cc') then
  raise exception 'unreviewed answer source' using errcode='40001';end if;
 if event.kind='session.completed' then
  perform from ga_private.roadmap_study_sources where auth_user_id=actor and from_app=event.from_app and enabled
   and from_app='jlpt' and source='japanese-study-app-advanced' for share;
  if not found then raise exception 'study caller review required' using errcode='42501';end if;
 end if;
 select * into received from ga_private.roadmap_consumer_received where auth_user_id=actor and seq=p_seq;
 if received.seq is not null then
  if received.evidence is distinct from ga_private.roadmap_hub_evidence(event) then raise exception 'consumer evidence changed' using errcode='40001';end if;
  if event.kind='suggestion.answered' and received.normalized is null then
   raise exception 'legacy normalized answer requires reconciliation' using errcode='40001';end if;
 end if;
 select * into ack from ga_private.roadmap_consumer_acknowledged where auth_user_id=actor and seq=p_seq for share;
 if found then
  -- Historical candidate-22 reply-bearing outcomes are never rewritten
  -- into new no-reply proof, even if their public delivery flag is valid.
  if received.seq is null or event.status<>'delivered' or event.reply is not null or event.reply_seq is not null
   or ack.result is distinct from jsonb_build_object('seq',p_seq,'kind',event.kind,'status','delivered','outcome',received.outcome,'replayed',false)
  then raise exception 'consumer acknowledgement changed or legacy reply requires reconciliation' using errcode='40001';end if;
 elsif event.status<>'pending' or event.reply is not null or event.reply_seq is not null then
  raise exception 'legacy consumer state requires reconciliation' using errcode='40001';
 end if;
 return event;
end $$;

create or replace function public.ga_roadmap_receive_suggestion_event(p_seq bigint,p_request_id uuid,p_day_key text) returns jsonb
language plpgsql security definer set search_path='' set timezone='UTC' as $$
declare actor uuid:=auth.uid();event public.akatsuki_requests;received ga_private.roadmap_consumer_received;
 payload jsonb;answer jsonb;result jsonb;vocabulary jsonb;reason_value text;stored ga_private.roadmap_answer_receipts;
begin
 event:=ga_private.roadmap_consumer_event(p_seq,'suggestion.answered');payload:=event.payload;
 select schema into vocabulary from public.akatsuki_vocab where user_id=actor and ns='kind' and id='suggestion.answered' for share;
 if vocabulary is distinct from '{"required":["suggestion_id","action","at","app"],"optional":["reason"]}'::jsonb then
  raise exception 'review suggestion vocabulary' using errcode='40001';end if;
 select schema into vocabulary from public.akatsuki_vocab where user_id=actor and ns='enum' and id='answer_action' for share;
 if vocabulary is distinct from '{"values":["start","skip","dismiss"]}'::jsonb then raise exception 'review suggestion actions' using errcode='40001';end if;
 if jsonb_typeof(payload)<>'object' or octet_length(payload::text)>16384 or not payload ?& array['suggestion_id','action','at','app']
  or exists(select from jsonb_object_keys(payload) k where k not in ('suggestion_id','action','at','app','reason'))
  or jsonb_typeof(event.src_addr)<>'object' or octet_length(event.src_addr::text)>4096
  or event.src_addr->'suggestion_id' is distinct from payload->'suggestion_id'
  or payload->>'app' is distinct from event.from_app or event.from_app='rm'
  or jsonb_typeof(payload->'at') is distinct from 'string'
  or event.idempotency_key is distinct from event.from_app||':ans:'||(payload->>'suggestion_id')
  or octet_length(event.idempotency_key)>280 or octet_length(event.src_clock)>200
  or payload ? 'reason' and (jsonb_typeof(payload->'reason') not in ('string','null') or octet_length(payload->>'reason')>4096) then
  raise exception 'invalid stored suggestion event' using errcode='22023';end if;
 -- Match ECMAScript trim used by the saved client, including Unicode spaces.
 reason_value:=nullif(btrim(payload->>'reason',E' \t\n\r\f\v\u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff'),'');
 answer:=jsonb_build_object('suggestion_id',payload->'suggestion_id','action',payload->'action','reason',reason_value,
  'from_app',event.from_app,'seq',p_seq,'day_key',p_day_key,'at',payload->'at');
 select * into received from ga_private.roadmap_consumer_received where auth_user_id=actor and seq=p_seq;
 if not found and exists(select from ga_private.roadmap_answer_receipts where auth_user_id=actor and (seq=p_seq or request_id=p_request_id)) then
  raise exception 'legacy answer receipt requires reconciliation' using errcode='40001';end if;
 result:=public.ga_roadmap_answer_suggestion(answer,p_request_id);
 select * into stored from ga_private.roadmap_answer_receipts where auth_user_id=actor and seq=p_seq and request_id=(result->>'receipt_id')::uuid;
 if not found or (stored.payload-'day_key') is distinct from (answer-'day_key')
  or stored.outcome is distinct from result->>'outcome' or stored.outcome not in ('applied','already_answered','unknown')
  or coalesce(stored.effect,'null'::jsonb) is distinct from result->'effect'
 then raise exception 'answer application receipt changed' using errcode='40001';end if;
 -- The first application fixes the logical day, even on another device.
 -- Do not echo the later device's proposed day as committed evidence.
 if received.seq is null then
  insert into ga_private.roadmap_consumer_received(auth_user_id,seq,evidence,receipt_id,outcome,effect,normalized)
   values(actor,p_seq,ga_private.roadmap_hub_evidence(event),stored.request_id,stored.outcome,result->'effect',stored.payload);
  if not found then raise exception 'consumer receive receipt not saved' using errcode='40001';end if;
 end if;
 select * into received from ga_private.roadmap_consumer_received where auth_user_id=actor and seq=p_seq;
 if not found or received.evidence is distinct from ga_private.roadmap_hub_evidence(event)
  or received.receipt_id is distinct from stored.request_id or received.outcome is distinct from stored.outcome
  or received.effect is distinct from result->'effect' or received.normalized is distinct from stored.payload
 then raise exception 'consumer answer receipt changed' using errcode='40001';end if;
 return result||jsonb_build_object('seq',p_seq,'kind',event.kind,'from_app',event.from_app,'to_app',event.to_app,'normalized',stored.payload);
end $$;

create or replace function public.ga_roadmap_receive_study_event(p_seq bigint) returns jsonb
language plpgsql security definer set search_path='' set timezone='UTC' as $$
declare actor uuid:=auth.uid();event public.akatsuki_requests;received ga_private.roadmap_consumer_received;result jsonb;stored ga_private.roadmap_study_report_receipts;
begin
 event:=ga_private.roadmap_consumer_event(p_seq,'session.completed');
 select * into received from ga_private.roadmap_consumer_received where auth_user_id=actor and seq=p_seq;
 if not found and exists(select from ga_private.roadmap_study_report_receipts where auth_user_id=actor and seq=p_seq) then
  raise exception 'legacy study receipt requires reconciliation' using errcode='40001';end if;
 result:=public.ga_roadmap_receive_study_report(p_seq);
 select * into stored from ga_private.roadmap_study_report_receipts where auth_user_id=actor and seq=p_seq;
 if not found or stored.event is distinct from jsonb_build_object('from_app',event.from_app,'to_app',event.to_app,'kind',event.kind,'address',event.src_addr,'payload',event.payload,'key',event.idempotency_key,'clock',event.src_clock)
  or stored.outcome not in ('reported','preserved','superseded')
  or to_jsonb(stored.task_id) is distinct from result->'task_id' or stored.day_key is distinct from result->>'day_key'
 then raise exception 'study application receipt changed' using errcode='40001';end if;
 if received.seq is null then
  insert into ga_private.roadmap_consumer_received(auth_user_id,seq,evidence,outcome)
   values(actor,p_seq,ga_private.roadmap_hub_evidence(event),stored.outcome);
  if not found then raise exception 'consumer receive receipt not saved' using errcode='40001';end if;
 end if;
 select * into received from ga_private.roadmap_consumer_received where auth_user_id=actor and seq=p_seq;
 if not found or received.evidence is distinct from ga_private.roadmap_hub_evidence(event) or received.outcome is distinct from stored.outcome
  or received.receipt_id is not null or received.effect is not null or received.normalized is not null
 then raise exception 'study consumer receipt changed' using errcode='40001';end if;
 -- Retain the current view outcome separately from the immutable outcome.
 return result||jsonb_build_object('kind',event.kind,'from_app',event.from_app,'to_app',event.to_app,'receipt_outcome',stored.outcome);
end $$;

create or replace function public.ga_roadmap_ack_consumer_event(p_seq bigint) returns jsonb
language plpgsql security definer set search_path='' set timezone='UTC' as $$
declare actor uuid:=auth.uid();event public.akatsuki_requests;after_event public.akatsuki_requests;outgoing public.akatsuki_requests;
 received ga_private.roadmap_consumer_received;prior ga_private.roadmap_consumer_acknowledged;
 answer ga_private.roadmap_answer_receipts;study ga_private.roadmap_study_report_receipts;
 result jsonb;cursor_seq bigint;task uuid;stored ga_private.roadmap_consumer_acknowledged;
begin
 event:=ga_private.roadmap_consumer_event(p_seq,null);
 select * into received from ga_private.roadmap_consumer_received where auth_user_id=actor and seq=p_seq;
 if not found then raise exception 'receive original event before acknowledgement' using errcode='40001';end if;
 select * into prior from ga_private.roadmap_consumer_acknowledged where auth_user_id=actor and seq=p_seq;
 if event.kind='suggestion.answered' then
  select * into answer from ga_private.roadmap_answer_receipts where auth_user_id=actor and seq=p_seq and request_id=received.receipt_id;
  if not found or answer.payload is distinct from received.normalized or answer.outcome is distinct from received.outcome
   or answer.outcome not in ('applied','already_answered','unknown') or coalesce(answer.effect,'null'::jsonb) is distinct from received.effect then
   raise exception 'answer application receipt changed' using errcode='40001';end if;
  -- A present suggestion/task must still belong to this owner. Missing rows are
  -- retained history; no acknowledgement ever recreates them.
  select rm_task_id into task from public.roadmap_suggestions where id=answer.payload->>'suggestion_id' and user_id=actor for share;
  if not found and answer.outcome<>'unknown' and exists(select from public.roadmap_suggestions where id=answer.payload->>'suggestion_id') then
   raise exception 'suggestion owner changed' using errcode='42501';end if;
  if task is not null then
   perform from public.roadmap_tasks where id=task and user_id=actor for share;
   if not found then raise exception 'suggestion task unavailable' using errcode='42501';end if;
  end if;
  if received.effect is distinct from 'null'::jsonb then
   select * into outgoing from public.akatsuki_requests where user_id=actor and idempotency_key=received.effect->>'idempotency_key' for share;
   if not found or ga_private.roadmap_hub_evidence(outgoing) is distinct from received.effect
    or prior.seq is null and (outgoing.status not in ('pending','delivered') or outgoing.reply is not null and
     (outgoing.status<>'delivered' or coalesce(outgoing.reply->>'status','') not in ('applied','already'))) then raise exception 'original follow-up publication not confirmed' using errcode='40001';end if;
  end if;
 else
  select * into study from ga_private.roadmap_study_report_receipts where auth_user_id=actor and seq=p_seq;
  if not found or study.outcome is distinct from received.outcome or study.outcome not in ('reported','preserved','superseded')
   or study.event is distinct from jsonb_build_object('from_app',event.from_app,'to_app',event.to_app,'kind',event.kind,'address',event.src_addr,'payload',event.payload,'key',event.idempotency_key,'clock',event.src_clock)
   or received.receipt_id is not null or received.effect is not null or received.normalized is not null then raise exception 'study application receipt changed' using errcode='40001';end if;
  perform from public.roadmap_tasks where id=study.task_id and user_id=actor for share;
  if not found then raise exception 'study task unavailable' using errcode='42501';end if;
 end if;
 if prior.seq is not null then return prior.result||jsonb_build_object('replayed',true);end if;
 -- R022 suggestion answers declare no_reply; R020 study completion has
 -- no reply schema. Leave both SQL NULLs intact and consume no sequence.
 update public.akatsuki_requests set status='delivered',delivered_at=now(),next_try_at=null
  where user_id=actor and seq=p_seq and status='pending' returning * into after_event;
 if not found or to_jsonb(after_event) is distinct from to_jsonb(event)||jsonb_build_object('status','delivered','delivered_at',now(),'next_try_at',null)
  or after_event.reply is not null or after_event.reply_seq is not null
  or ga_private.roadmap_hub_evidence(after_event) is distinct from received.evidence then raise exception 'consumer acknowledgement not saved' using errcode='40001';end if;
 insert into public.akatsuki_cursors(user_id,app,last_seq) values(actor,'rm',p_seq)
  on conflict(user_id,app) do update set last_seq=greatest(public.akatsuki_cursors.last_seq,excluded.last_seq),updated_at=now() returning last_seq into cursor_seq;
 if not found or cursor_seq<p_seq then raise exception 'consumer cursor not saved' using errcode='40001';end if;
 result:=jsonb_build_object('seq',p_seq,'kind',event.kind,'status','delivered','outcome',received.outcome,'replayed',false);
 insert into ga_private.roadmap_consumer_acknowledged(auth_user_id,seq,result) values(actor,p_seq,result);
 if not found then raise exception 'consumer acknowledgement receipt not saved' using errcode='40001';end if;
 select * into stored from ga_private.roadmap_consumer_acknowledged where auth_user_id=actor and seq=p_seq;
 if not found or stored.result is distinct from result
  or not exists(select from public.akatsuki_requests where user_id=actor and seq=p_seq and to_jsonb(akatsuki_requests)=to_jsonb(after_event))
  or not exists(select from public.akatsuki_cursors where user_id=actor and app='rm' and last_seq=cursor_seq)
 then raise exception 'consumer acknowledgement receipt not retained exactly' using errcode='40001';end if;
 return result;
end $$;

create or replace function public.ga_roadmap_consumer_status(p_seq bigint) returns jsonb
language plpgsql security definer set search_path='' set timezone='UTC' as $$
declare event public.akatsuki_requests;receipt ga_private.roadmap_consumer_acknowledged;
begin
 event:=ga_private.roadmap_consumer_event(p_seq,null);
 select * into receipt from ga_private.roadmap_consumer_acknowledged where auth_user_id=auth.uid() and seq=p_seq;
 -- Only a previously locked private receipt may use the read-only replay
 -- branch of ack. Revalidate application evidence, not only delivery flag.
 if found then return public.ga_roadmap_ack_consumer_event(p_seq);end if;
 return jsonb_build_object('seq',p_seq,'kind',event.kind,'status','pending');
end $$;
-- CREATE OR REPLACE retains the exact existing ACLs and signatures; verify
-- both private and public effective grants without granting new authority.
do $$ declare f regprocedure;role_name text;api boolean;begin
 foreach f in array array['ga_private.roadmap_consumer_event(bigint,text)'::regprocedure,
  'public.ga_roadmap_answer_local_suggestion(jsonb,uuid)'::regprocedure,
  'public.ga_roadmap_receive_suggestion_event(bigint,uuid,text)'::regprocedure,
  'public.ga_roadmap_receive_study_event(bigint)'::regprocedure,
  'public.ga_roadmap_ack_consumer_event(bigint)'::regprocedure,
  'public.ga_roadmap_consumer_status(bigint)'::regprocedure] loop
  api:=f<>'ga_private.roadmap_consumer_event(bigint,text)'::regprocedure;
  if not exists(select from pg_proc p where p.oid=f and p.prosecdef=api and pg_get_userbyid(p.proowner)='postgres'
   and p.proconfig=case when api then array['search_path=""','TimeZone=UTC'] else array['search_path=""'] end)
   or exists(select from pg_proc p cross join lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) x
   where p.oid=f and (x.grantor<>p.proowner or (x.grantee<>p.proowner and not(api and x.grantee='authenticated'::regrole and not x.is_grantable))))
  then raise exception 'review C4-R resulting routine ACL';end if;
  foreach role_name in array array['anon','authenticated','service_role'] loop
   if has_function_privilege(role_name,f,'execute') is distinct from (api and role_name='authenticated')
   then raise exception 'review C4-R resulting effective routine grants';end if;
  end loop;
 end loop;
end $$;
notify pgrst,'reload schema';
commit;
