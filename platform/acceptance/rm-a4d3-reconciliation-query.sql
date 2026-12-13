-- SELECT-only reviewed-scope report; never execute without separate approval.
-- Every value in the approved scope is private. No title, raw address, payload or foreign row image is emitted.
with input as (select /*D3:APPROVED_INPUT*/ as value),
scope as (
 select (i.value->>'owner_id')::uuid owner_id,i.value->>'mode' mode,i.value
 from input i join auth.users u on u.id=(i.value->>'owner_id')::uuid
 where current_user='postgres' and current_setting('server_version_num')::int/10000=17
 and current_setting('transaction_read_only')='on'
 and current_setting('transaction_isolation')='repeatable read'
 and u.email_confirmed_at is not null and u.is_anonymous is false
 and (/*D3:LEDGER_MODE*/)
), owner_links as materialized (
 select l.* from public.akatsuki_links l join scope s on s.owner_id=l.user_id
 where l.a_app='wf' and l.b_app='rm' order by l.id limit 242
), owner_tasks as materialized (
 select t.* from public.roadmap_tasks t join scope s on s.owner_id=t.user_id order by t.id limit 20001
), owner_events as materialized (
 select e.* from public.akatsuki_requests e join scope s on s.owner_id=e.user_id
 where (e.from_app='wf' and e.to_app='rm' and e.kind='task.upsert')
    or (e.from_app='rm' and e.to_app='wf' and e.kind='task.done')
 order by e.seq limit 20001
), candidates as (
 select t.id from owner_tasks t where coalesce(t.tags,'{}')&&array['wf','orphaned','wf-orphan']
 and not exists(select 1 from owner_links l where l.b_addr=jsonb_build_object('id',t.id))
), roots as (
 select t.id from owner_tasks t join scope s on true
 where s.value->'folder_ids' ? t.id::text and t.kind='group' and t.parent_id is null
), coverage as (
 select s.* from scope s
 where (select count(*) from owner_links)=241
 and (select count(*) from owner_tasks)<=20000 and (select count(*) from owner_events)<=20000
 and (select count(*) from candidates)=69 and (select count(*) from roots)=4
 and not exists(select 1 from owner_links l where not(s.value->'link_ids' ? l.id::text))
 and not exists(select 1 from candidates c where not(s.value->'candidate_ids' ? c.id::text))
 and (/*D3:PRIVATE_BOUNDS*/)
), facts as (
 select l.id link_id,t.id task_id,l.seq::text source_seq,
 /*D3:LINK_HASH*/ link_sha256,/*D3:ADDRESS_HASH*/ address_sha256,
 case when t.id is not null then /*D3:TASK_HASH*/ end task_sha256,
 case when e.seq is not null then /*D3:EVENT_HASH*/ end event_sha256,
 coalesce(jsonb_typeof(l.a_addr)='object' and octet_length(l.a_addr::text)<=4096
  and l.a_addr ?& array['board_id','item_key','sub_id']
  and not exists(select 1 from jsonb_each(case when jsonb_typeof(l.a_addr)='object' then l.a_addr else '{}'::jsonb end) a
   where a.key in ('board_id','item_key','sub_id') and (jsonb_typeof(a.value)<>'string' or a.value#>>'{}'!~'[^[:space:]]')),false) source_shape,
 coalesce(t.kind='task' and 'wf'=any(coalesce(t.tags,'{}')) and l.b_addr=jsonb_build_object('id',t.id),false) owned_target,
 coalesce(l.kind='task.upsert' and l.source='wf' and l.orphaned_at is null,false) active_route,
 coalesce(e.seq between 1 and 9007199254740991 and e.from_app='wf' and e.to_app='rm' and e.kind='task.upsert'
  and e.src_addr=l.a_addr and e.src_clock is not distinct from l.a_clock
  and e.status='delivered' and e.reply is null and e.reply_seq is null and e.error is null
  and e.delivered_at>=e.created_at and jsonb_typeof(e.payload)='object' and octet_length(e.payload::text)<=16384
  and not e.payload?'deleted' and (not e.payload?'del' or e.payload->'del'='false'::jsonb)
  and not exists(select 1 from jsonb_each(case when jsonb_typeof(e.payload)='object' then e.payload else '{}'::jsonb end) p
    where (p.key in ('done','del','lat') and jsonb_typeof(p.value)<>'boolean')
       or (p.key in ('title','t') and (jsonb_typeof(p.value)<>'string' or octet_length(p.value#>>'{}')>4096)))
  and btrim(coalesce(e.payload->>'title',e.payload->>'t',''))~'[^[:space:]]',false) exact_event,
 (select count(*) from owner_links x where x.a_addr=l.a_addr) source_links,
 (select count(*) from public.akatsuki_links x where t.id is not null and
   ((x.b_app='rm' and regexp_replace(lower(x.b_addr->>'id'),'[{}-]','','g')=replace(t.id::text,'-',''))
    or (x.a_app='rm' and regexp_replace(lower(x.a_addr->>'id'),'[{}-]','','g')=replace(t.id::text,'-','')))) all_target_links,
 (select count(*) from owner_events x where x.from_app='wf' and x.src_addr=l.a_addr and x.seq>l.seq) newer_events,
 (select count(*) from owner_events x where x.from_app='wf' and x.src_addr=l.a_addr and x.status='pending') pending_events,
 (select count(*) from owner_events x where x.src_addr is distinct from l.a_addr
   and x.src_addr->>'board_id'=l.a_addr->>'board_id' and x.src_addr->>'item_key'=l.a_addr->>'item_key' and x.src_addr->>'sub_id'=l.a_addr->>'sub_id')
 + (select count(*) from owner_links x where x.a_addr is distinct from l.a_addr
   and x.a_addr->>'board_id'=l.a_addr->>'board_id' and x.a_addr->>'item_key'=l.a_addr->>'item_key' and x.a_addr->>'sub_id'=l.a_addr->>'sub_id') tuple_variants,
 (select count(*) from owner_events x where x.from_app='rm' and x.src_addr=l.a_addr) completion_events,
 (select max(x.reply_seq)::text from owner_events x where x.from_app='rm' and x.src_addr=l.a_addr) observed_max_reply_seq,
 (select count(*) from owner_events x where x.from_app='rm' and x.src_addr=l.a_addr and
   (x.status is distinct from 'delivered' or x.error is not null or x.reply_seq is null
   or x.reply_seq<=x.seq or x.reply_seq>9007199254740991 or x.seq<1 or jsonb_typeof(x.reply) is distinct from 'object'
   or coalesce(x.reply->>'status','') not in ('applied','already','unknown','stale')
   or jsonb_typeof(x.payload) is distinct from 'object' or not(x.payload @> l.a_addr))) completion_incomplete,
 p.*
 from coverage s join owner_links l on true
 left join owner_tasks t on l.b_addr=jsonb_build_object('id',t.id)
 left join owner_events e on e.seq=l.seq
 cross join lateral (/*D3:PRIVATE_REVIEW*/) p
), labeled as (
 select f.*,
 case when not(source_shape and owned_target and active_route and exact_event) or source_links<>1 or all_target_links<>1 then 'IDENTITY_CONFLICT_REVIEW'
 when newer_events<>0 or pending_events<>0 or tuple_variants<>0 then 'SOURCE_HISTORY_REVIEW'
 when completion_events<>0 or coalesce(completion_requests,0)<>0 or coalesce(unverified_completion_events,0)<>0 then 'COMPLETION_HISTORY_REVIEW'
 when pair_count is null then 'LEGACY_LINK_ONLY_REVIEW'
 when pair_count=0 then 'MISSING_CHECKED_PAIR_REVIEW'
 when pair_count<>1 or not coalesce(exact_pair and mirror_receipt_matches and receive_matches and ack_matches and effect_evidence,false)
  or coalesce(holds,0)<>0 then 'CHECKED_EVIDENCE_CONFLICT_REVIEW'
 else 'EXACT_CHECKED_HISTORY_REVIEW' end label
 from facts f
)
select 'RM_D3_REPORT:'||(case when exists(select 1 from coverage) then jsonb_build_object(
 'protocol','rm.a4d3.reconciliation.v1','status','HOLD_REVIEW_ONLY','productionQualified',false,
 'pairAdmissionAuthorized',false,'receiptCreationAuthorized',false,
 'mode',(select mode from coverage),
 'counts',jsonb_build_object('links',(select count(*) from owner_links),'unlinked',(select count(*) from candidates),'reviewed_roots',(select count(*) from roots)),
 'unmatched_private_pairs',(select /*D3:PRIVATE_ORPHANS*/ from coverage s),
 'links',(select jsonb_agg(to_jsonb(r) order by link_id) from labeled r)
 ) else jsonb_build_object('protocol','rm.a4d3.reconciliation.v1','status','HOLD_SCOPE_OR_COVERAGE',
 'productionQualified',false,'pairAdmissionAuthorized',false,'receiptCreationAuthorized',false) end)::text;
