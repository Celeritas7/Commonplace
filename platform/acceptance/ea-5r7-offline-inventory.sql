-- Step 4 review-only inventory. No table writes, private file bytes or grades.
-- Called solely by the existing signed owner dispatcher. Reuse the incumbent
-- bound identity and member lock; never accept a caller-supplied learner ID.
create function cp_excel_private.http_learner_offline_inventory(b text,d text) returns jsonb
language plpgsql set search_path=pg_catalog as $$
declare ident jsonb; target uuid; pkg uuid; pv integer; allowed_mask integer;
 expiry timestamptz; result jsonb;
begin
 ident:=cp_excel_private.performance_identity(b,d);
 if ident is null then return null;end if;
 target:=(ident->>'id')::uuid;pkg:=(ident->>'packageId')::uuid;
 pv:=(ident->>'packageVersion')::integer;allowed_mask:=(ident->>'mask')::integer;
 if allowed_mask not between 1 and 127 then return null;end if;
 -- Keep existing legacy active learners; where Step 1A policy exists, require
 -- it to agree with the current grant and respect the earlier expiry.
 select least(m.approval_expires,coalesce(p.expires_at,m.approval_expires)) into expiry
 from cp_excel_private.members m left join cp_excel_private.access_policy p on p.member_id=m.id
 where m.id=target and m.status='active' and m.section='office.excel'
 and (p.member_id is null or p.state='enabled' and p.mask=allowed_mask);
 if expiry is null or not isfinite(expiry) or expiry<=clock_timestamp() then return null;end if;
 -- One statement snapshot for all versioned content and materials.
 -- Files and solutions are selected by the same current authorization
 -- predicates as the existing online routes. No bytes or answer keys returned.
 with visible_content as materialized (
  select c.* from cp_excel_private.content_versions c
  where c.status='published' and (allowed_mask&(1<<(c.section-1)))<>0
   and (c.package_id is null or c.package_id=pkg and c.package_version=pv)
 )
 select jsonb_build_object(
  'owner',target,'mask',allowed_mask,'package',to_jsonb(p),
  'approvalExpiresAt',floor(extract(epoch from expiry)*1000)::bigint,
  'records',coalesce((select jsonb_agg(cp_excel_private.content_record(c,true) order by c.section,c.lesson,c.kind,c.title,c.id) from visible_content c),'[]'::jsonb),
  'workbooks',coalesce((select jsonb_agg(cp_excel_private.wb_version_json(v,a.release_solution) order by v.section,v.title,v.id,v.version)
    from cp_excel_private.workbook_assignments a join cp_excel_private.workbook_versions v on v.id=a.id and v.version=a.version
    where a.member_id=target and v.status='published' and v.package_id=pkg and v.package_version=pv
     and (allowed_mask&(1<<(v.section-1)))<>0),'[]'::jsonb),
  'images',coalesce((select jsonb_agg(cp_excel_private.lesson_image_record(i) order by i.content_id,i.version,i.id)
    from cp_excel_private.lesson_images i join visible_content c on c.id=i.content_id and c.version=i.version
    where not i.retired),'[]'::jsonb)
 ) into result from cp_excel_private.package_versions p where p.id=pkg and p.version=pv;
 if expiry<=clock_timestamp() then return null;end if;
 return result;
end$$;
revoke all on function cp_excel_private.http_learner_offline_inventory(text,text)
 from public,anon,authenticated,authenticator,service_role,cp_excel_admission,cp_excel_delivery,cp_excel_admin;
