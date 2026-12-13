-- Checked mode only. Missing relations abort; no legacy fallback, no fabricated receipts.
-- Read exact owner-scoped private evidence without emitting any private ledger body.
select
 (select count(*) from ga_private.roadmap_mirror_pairs x where x.auth_user_id=s.owner_id and
   (x.address=l.a_addr or x.task_id=t.id or x.address_hash=md5(l.a_addr::text))) pair_count,
 coalesce(pair.task_id=t.id and pair.address=l.a_addr and pair.address_hash=md5(l.a_addr::text)
  and pair.project=case when split_part(l.a_addr->>'item_key',':',1)='study' then 'lang' else 'dx' end
  and pair.last_seq=l.seq and pair.last_payload=e.payload and not pair.suppressed and not pair.source_deleted
  and pair.effect_seq>=pair.last_seq and pair.effect_seq<=9007199254740991,false) exact_pair,
 exists(select 1 from ga_private.roadmap_mirror_receipts r where r.auth_user_id=s.owner_id and r.seq=l.seq
   and r.address=l.a_addr and r.payload=e.payload) mirror_receipt_matches,
 exists(select 1 from ga_private.roadmap_hub_received r where r.auth_user_id=s.owner_id and r.seq=l.seq
   and r.evidence=jsonb_build_object('from_app',e.from_app,'to_app',e.to_app,'kind',e.kind,'src_addr',e.src_addr,
   'src_clock',e.src_clock,'payload',e.payload,'idempotency_key',e.idempotency_key)) receive_matches,
 exists(select 1 from ga_private.roadmap_hub_acknowledged r where r.auth_user_id=s.owner_id and r.seq=l.seq
   and r.result=jsonb_build_object('seq',l.seq,'address',l.a_addr,'status','delivered','outcome','paired','replayed',false)) ack_matches,
 pair.last_seq::text last_seq,pair.effect_seq::text effect_seq,
 (select count(*) from ga_private.roadmap_done_requests d where d.auth_user_id=s.owner_id and
   (d.task_id=t.id or d.effect->'src_addr'=l.a_addr)) completion_requests,
 (select count(*) from owner_events x where x.from_app='rm' and x.src_addr=l.a_addr
   and not exists(select 1 from ga_private.roadmap_done_requests d
    join ga_private.roadmap_done_receipts r on r.auth_user_id=d.auth_user_id and r.request_id=d.request_id
    where d.auth_user_id=s.owner_id and d.task_id=t.id and d.closed
     and d.effect->>'idempotency_key'=x.idempotency_key and d.effect->'src_addr'=x.src_addr and d.effect->'payload'=x.payload
     and d.last_reply_seq=x.reply_seq and d.last_reply=x.reply and r.hub_seq=x.seq and r.reply_seq=x.reply_seq
     and r.reply=x.reply and r.outcome=d.outcome
     and exists(select 1 from ga_private.roadmap_done_aliases a where a.auth_user_id=d.auth_user_id and a.canonical_id=d.request_id
      and a.request_id=d.request_id and a.task_id=d.task_id and a.suggestion_id is not distinct from d.suggestion_id))) unverified_completion_events,
 coalesce(pair.effect_seq=pair.last_seq or exists(
   select 1 from ga_private.roadmap_done_requests d
   join ga_private.roadmap_done_receipts r on r.auth_user_id=d.auth_user_id and r.request_id=d.request_id
   join owner_events x on x.seq=r.hub_seq and x.reply_seq=r.reply_seq
   where d.auth_user_id=s.owner_id and d.task_id=t.id and d.closed and d.last_reply_seq=r.reply_seq
    and d.last_reply=r.reply and d.outcome=r.outcome and r.reply_seq=pair.effect_seq and r.outcome in ('applied','already','unknown')
    and x.from_app='rm' and x.src_addr=l.a_addr and x.status='delivered' and x.error is null
    and x.reply_seq>x.seq and x.reply=r.reply and d.effect->>'idempotency_key'=x.idempotency_key
    and d.effect->'src_addr'=x.src_addr and d.effect->'payload'=x.payload
    and r.outcome=x.reply->>'status'
    and exists(select 1 from ga_private.roadmap_done_aliases a where a.auth_user_id=d.auth_user_id and a.canonical_id=d.request_id
      and a.request_id=d.request_id and a.task_id=d.task_id and a.suggestion_id is not distinct from d.suggestion_id)
 ),false) effect_evidence,
 (select count(*) from ga_private.rm_recovery_hold_decisions h where h.owner_id=s.owner_id and h.task_id=t.id) holds
from (select 1) sentinel left join lateral (
 select x.* from ga_private.roadmap_mirror_pairs x where x.auth_user_id=s.owner_id and
   (x.address=l.a_addr or x.task_id=t.id or x.address_hash=md5(l.a_addr::text))
 order by x.address_hash limit 1
) pair on true
