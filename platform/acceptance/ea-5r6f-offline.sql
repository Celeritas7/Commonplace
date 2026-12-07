-- EA-5R6F review-only, additive restricted learner offline snapshot/sync.
-- No owner pack, public storage, incumbent data, or new client role grant.
create function cp_excel_private.http_learner_offline_snapshot(b text,d text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare identity jsonb; result jsonb; mask integer; pkg uuid; pv integer;
begin
 identity:=cp_excel_private.performance_identity(b,d);
 if identity is null then return null; end if;
 mask:=(identity->>'mask')::integer;pkg:=(identity->>'packageId')::uuid;pv:=(identity->>'packageVersion')::integer;
 select jsonb_build_object('owner',identity->>'id','mask',mask,'package',to_jsonb(p),
 'records',coalesce((select jsonb_agg(cp_excel_private.content_record(c,true) order by c.section,c.lesson,c.kind,c.title,c.id)
 from cp_excel_private.content_versions c where c.status='published' and (mask & (1<<(c.section-1)))<>0
 and (c.package_id is null or c.package_id=pkg and c.package_version=pv)),'[]'::jsonb))
 into result from cp_excel_private.package_versions p where p.id=pkg and p.version=pv;
 return result;
end$$;
-- The server verifies the signed offline identity token before dispatch.
-- Recheck the current verified account and package in the SAME transaction
-- as the existing server-graded/idempotent record operation.
create function cp_excel_private.http_learner_offline_sync(b text,d text,owner uuid,pkg uuid,pv integer,q jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare identity jsonb;
begin
 identity:=cp_excel_private.performance_identity(b,d);
 if identity is null or (identity->>'id')::uuid is distinct from owner or (identity->>'packageId')::uuid is distinct from pkg
  or (identity->>'packageVersion')::integer is distinct from pv then return null; end if;
 if jsonb_typeof(q->'op') is distinct from 'string' or q->>'op'<>'record' then return null; end if;
 return cp_excel_private.http_learner_performance(b,d,q);
end$$;
revoke all on function cp_excel_private.http_learner_offline_snapshot(text,text),cp_excel_private.http_learner_offline_sync(text,text,uuid,uuid,integer,jsonb)
 from public,anon,authenticated,authenticator,service_role,cp_excel_admission,cp_excel_delivery,cp_excel_admin;
grant execute on function cp_excel_private.http_learner_offline_snapshot(text,text),cp_excel_private.http_learner_offline_sync(text,text,uuid,uuid,integer,jsonb) to cp_excel_delivery;
