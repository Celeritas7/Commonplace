-- Review-only, no direct grants. Reuse the authored performance ledger.
create function cp_excel_private.http_learner_offline_supplemental_sync(b text,d text,q jsonb) returns jsonb
language plpgsql set search_path=pg_catalog as $$
declare ident jsonb; target_member uuid; allowed_mask integer; expiry timestamptz;
begin
 if not cp_excel_private.content_keys(q,array['scope','event']) or jsonb_typeof(q->'event') is distinct from 'object'
  or q->'event'->>'op' is distinct from 'record' then return null;end if;
 ident:=cp_excel_private.original_context(b,d);
 if ident is null then return null;end if;
 target_member:=(ident->>'learnerId')::uuid;allowed_mask:=(ident->>'mask')::integer;
 if q->'scope' is distinct from jsonb_build_object('learnerId',target_member,'packageId',ident->'packageId','packageVersion',ident->'packageVersion')
  or allowed_mask not between 1 and 127 then return null;end if;
 select least(m.approval_expires,coalesce(p.expires_at,m.approval_expires)) into expiry
 from cp_excel_private.members m left join cp_excel_private.access_policy p on p.member_id=m.id
 where m.id=target_member and m.status='active' and m.section='office.excel'
 and (p.member_id is null or p.state='enabled' and p.mask=allowed_mask);
 if expiry is null or not isfinite(expiry) or expiry<=clock_timestamp() then return null;end if;
 return cp_excel_private.http_learner_performance(b,d,q->'event');
end$$;
revoke all on function cp_excel_private.http_learner_offline_supplemental_sync(text,text,jsonb)
 from public,anon,authenticated,authenticator,service_role,cp_excel_admission,cp_excel_delivery,cp_excel_admin;
