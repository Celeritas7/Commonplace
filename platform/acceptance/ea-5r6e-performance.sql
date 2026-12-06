-- EA-5R6E private restricted-learner record ledger. No incumbent table writes.
-- Self-marked reading/material completion is deliberately not assessed mastery.
create table cp_excel_private.performance_events(
 member_id uuid not null references cp_excel_private.members(id),
 seq integer not null check(seq>0),
 event_id uuid not null,
 kind text not null check(kind in ('reading','material','quiz')),
 section integer not null, lesson text not null,
 page_revision text not null check(page_revision~'^[a-f0-9]{64}$'),
 package_id uuid not null, package_version integer not null,
 content_id uuid, content_version integer,
 title text not null,
 command jsonb not null,
 answers jsonb not null, correct jsonb not null,
 score integer not null check(score>=0), total integer not null check(total between 0 and 12 and score<=total),
 recorded_at timestamptz not null default clock_timestamp(),
 primary key(member_id,event_id), unique(member_id,seq),
 foreign key(package_id,package_version) references cp_excel_private.package_versions(id,version),
 foreign key(content_id,content_version) references cp_excel_private.content_versions(id,version) match full,
 check(cp_excel_private.content_target(section,lesson) and lesson<>''),
 check((kind='reading')=(content_id is null)),
 check((kind='quiz')=(total>0)),
 check(jsonb_typeof(answers)='array' and jsonb_typeof(correct)='array' and jsonb_array_length(answers)=total and jsonb_array_length(correct)=total)
);
alter table cp_excel_private.performance_events enable row level security;
revoke all on cp_excel_private.performance_events from public,anon,authenticated,authenticator,service_role,cp_excel_admission,cp_excel_delivery,cp_excel_admin;

-- Resolve identity from the existing verified flow and session, never request
-- JSON. Lock order: flow -> member -> session -> section grant. The member lock
-- also serializes package assignment and account lifecycle with record writes.
create function cp_excel_private.performance_identity(b text,d text) returns jsonb
language plpgsql set search_path=pg_catalog as $$
declare target uuid; result jsonb;
begin
 if not cp_excel_private.flow_bound(b,d,'learner') then return null; end if;
 select member_id into target from cp_excel_private.sessions where digest=d;
 if target is null then return null; end if;
 perform id from cp_excel_private.members where id=target and status='active' and section='office.excel' for update;
 if not found then return null; end if;
 perform digest from cp_excel_private.sessions where digest=d and member_id=target and expires_at>clock_timestamp() for share;
 if not found then return null; end if;
 select jsonb_build_object('id',target,'mask',g.mask,'packageId',v.id,'packageVersion',v.version) into result
 from cp_excel_private.section_grants g
 left join cp_excel_private.package_assignments a on a.member_id=g.member_id
 join cp_excel_private.package_versions v on v.id=coalesce(a.package_id,'00000000-0000-4000-8000-000000000001'::uuid) and v.version=coalesce(a.version,1)
 where g.member_id=target;
 return result;
end$$;
create function cp_excel_private.performance_receipt(v cp_excel_private.performance_events) returns jsonb
language sql stable set search_path=pg_catalog as $$
 select jsonb_build_object('seq',v.seq,'eventId',v.event_id,'kind',v.kind,'section',v.section,'lesson',v.lesson,'pageRevision',v.page_revision,
 'packageId',v.package_id,'packageVersion',v.package_version,'contentId',coalesce(v.content_id::text,''),'contentVersion',coalesce(v.content_version,0),
 'title',v.title,'answers',v.answers,'correct',v.correct,'score',v.score,'total',v.total,'recordedAt',v.recorded_at)
$$;
-- Each history request has a fixed high-water mark; the caller iterates pages
-- without silently truncating or accepting a stale cursor from another user.
-- Learners only see own current package and allowed sections. Admins can read
-- all retained versions for one explicit member, including suspended/revoked.
create function cp_excel_private.performance_query(target uuid,allowed_mask integer,pkg uuid,pv integer,q jsonb) returns jsonb
language plpgsql set search_path=pg_catalog as $$
declare high integer; cursor_after integer; cursor_through integer; result jsonb;
begin
 if cp_excel_private.content_keys(q,array['op']) and q->>'op'='summary' then
  select coalesce(max(seq),0) into high from cp_excel_private.performance_events where member_id=target;
  with permitted as (
   select * from cp_excel_private.performance_events e where e.member_id=target and (allowed_mask & (1<<(e.section-1)))<>0
    and (pkg is null or e.package_id=pkg and e.package_version=pv)
  ), recent_quiz as (
   select distinct on(section,lesson,package_id,package_version,content_id,content_version) * from permitted where kind='quiz'
    order by section,lesson,package_id,package_version,content_id,content_version,seq desc
  ), metrics as (
   select n as section,
    (select count(distinct e.lesson) from permitted e where e.section=n and e.kind='reading') as readings,
    (select count(distinct (e.content_id,e.content_version)) from permitted e where e.section=n and e.kind='material') as materials,
    (select count(*) from permitted e where e.section=n and e.kind='quiz') as attempts,
    (select coalesce(sum(e.score),0) from recent_quiz e where e.section=n) as correct,
    (select coalesce(sum(e.total),0) from recent_quiz e where e.section=n) as total
   from generate_series(1,7) n where (allowed_mask & (1<<(n-1)))<>0
  )
  select jsonb_build_object('scope',case when pkg is null then 'all-packages' else 'current-package' end,
   'packageId',coalesce(pkg::text,''),'packageVersion',coalesce(pv,0),'mask',allowed_mask,'through',high,
   'count',(select count(*) from permitted),'sections',coalesce((select jsonb_agg(to_jsonb(m) order by section) from metrics m),'[]'::jsonb)) into result;
  return result;
 end if;
 if not cp_excel_private.content_keys(q,array['op','after','through']) or jsonb_typeof(q->'op') is distinct from 'string' or q->>'op'<>'history' or
  jsonb_typeof(q->'after') is distinct from 'number' or (q->>'after')!~'^[0-9]{1,10}$' or
  jsonb_typeof(q->'through') is distinct from 'number' or (q->>'through')!~'^[0-9]{1,10}$' then
  raise exception 'Invalid performance query' using errcode='22023';
 end if;
 cursor_after:=(q->>'after')::integer;cursor_through:=(q->>'through')::integer;
 select coalesce(max(seq),0) into high from cp_excel_private.performance_events where member_id=target;
 if cursor_after>cursor_through or cursor_through>high then raise exception 'Invalid performance cursor' using errcode='22023'; end if;
 with selected as (
  select e.seq,cp_excel_private.performance_receipt(e) as receipt from cp_excel_private.performance_events e where e.member_id=target and e.seq>cursor_after and e.seq<=cursor_through
   and (allowed_mask & (1<<(e.section-1)))<>0 and (pkg is null or e.package_id=pkg and e.package_version=pv)
  order by e.seq limit 51
 ), first_page as (select * from selected order by seq limit 50)
 select jsonb_build_object('through',cursor_through,'events',coalesce((select jsonb_agg(e.receipt order by e.seq) from first_page e),'[]'::jsonb),
  'nextAfter',case when (select count(*) from selected)>50 then (select max(seq) from first_page) else null end) into result;
 return result;
end$$;

create function cp_excel_private.http_learner_performance(b text,d text,q jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare identity jsonb; target uuid; pkg uuid; pv integer; mask integer; n integer; target_lesson text; cid uuid; cv integer;
 eid uuid; k text; name text; content cp_excel_private.content_versions%rowtype; prior cp_excel_private.performance_events%rowtype;
 saved cp_excel_private.performance_events%rowtype; questions jsonb; corrects jsonb:='[]'::jsonb; points integer:=0; amount integer:=0;
 choice jsonb; question jsonb; i integer; next_seq integer;
begin
 identity:=cp_excel_private.performance_identity(b,d);
 if identity is null then return null; end if;
 target:=(identity->>'id')::uuid;pkg:=(identity->>'packageId')::uuid;pv:=(identity->>'packageVersion')::integer;mask:=(identity->>'mask')::integer;
 if q->>'op' in ('summary','history') then return cp_excel_private.performance_query(target,mask,pkg,pv,q); end if;
 if not cp_excel_private.content_keys(q,array['op','eventId','kind','section','lesson','pageRevision','contentId','contentVersion','answers']) or
  jsonb_typeof(q->'op') is distinct from 'string' or q->>'op'<>'record' or jsonb_typeof(q->'eventId') is distinct from 'string' or
  (q->>'eventId')!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' or
  jsonb_typeof(q->'kind') is distinct from 'string' or q->>'kind' not in ('reading','material','quiz') or
  jsonb_typeof(q->'section') is distinct from 'number' or (q->>'section')!~'^[1-7]$' or
  jsonb_typeof(q->'lesson') is distinct from 'string' or jsonb_typeof(q->'pageRevision') is distinct from 'string' or (q->>'pageRevision')!~'^[a-f0-9]{64}$' or
  jsonb_typeof(q->'contentId') is distinct from 'string' or jsonb_typeof(q->'contentVersion') is distinct from 'number' or (q->>'contentVersion')!~'^[0-9]{1,10}$' or
  jsonb_typeof(q->'answers') is distinct from 'array' then raise exception 'Invalid performance record' using errcode='22023'; end if;
 n:=(q->>'section')::integer;target_lesson:=q->>'lesson';eid:=(q->>'eventId')::uuid;k:=q->>'kind';cv:=(q->>'contentVersion')::integer;
 if not cp_excel_private.content_target(n,target_lesson) or target_lesson='' or (mask & (1<<(n-1)))=0 then return null; end if;
 if k='reading' then
  if q->>'contentId'<>'' or cv<>0 or jsonb_array_length(q->'answers')<>0 then raise exception 'Invalid reading fact' using errcode='22023'; end if;
  cid:=null;cv:=null;name:=target_lesson;
 else
  if (q->>'contentId')!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' or cv<=0 then raise exception 'Invalid material identity' using errcode='22023'; end if;
  cid:=(q->>'contentId')::uuid;
 end if;
 -- One immutable receipt per client operation. A lost response can be retried
 -- exactly, even after archival; changed payloads cannot overwrite a receipt.
 select * into prior from cp_excel_private.performance_events where member_id=target and event_id=eid;
 if found then
  if prior.command<>q or prior.package_id<>pkg or prior.package_version<>pv then raise exception 'Performance operation collision' using errcode='40001'; end if;
  return cp_excel_private.performance_receipt(prior);
 end if;
 if k<>'reading' then
  select * into content from cp_excel_private.content_versions v where v.id=cid and v.version=cv and v.status='published' and v.section=n and
   (v.lesson='' or v.lesson=target_lesson) and (v.package_id is null or v.package_id=pkg and v.package_version=pv) for share;
  if not found then return null; end if;
  name:=content.title;
  if k='material' then
   if content.kind not in ('explanation','example','dataset','guided','assignment') or jsonb_array_length(q->'answers')<>0 then
    raise exception 'Not an eligible self-marked material' using errcode='22023';
   end if;
  else
   if content.kind<>'quiz' then raise exception 'Not a quiz' using errcode='22023'; end if;
   select jsonb_agg(value order by ord) into questions from jsonb_array_elements(content.blocks) with ordinality as j(value,ord) where value->>'kind'='question';
   amount:=jsonb_array_length(questions);
   if amount is null or amount not between 1 and 12 or jsonb_array_length(q->'answers')<>amount then raise exception 'Incomplete quiz responses' using errcode='22023'; end if;
   for i in 0..amount-1 loop
    choice:=q->'answers'->i;question:=questions->i;
    if jsonb_typeof(choice) is distinct from 'number' or choice::text!~'^[0-5]$' or (choice::text)::integer>=jsonb_array_length(question->'choices') then
     raise exception 'Invalid quiz response' using errcode='22023';
    end if;
    corrects:=corrects||jsonb_build_array(choice=question->'answer');
    if choice=question->'answer' then points:=points+1; end if;
   end loop;
  end if;
 end if;
 -- No silent pruning. The reviewed caps bound Free-plan use; reaching a cap
 -- fails before changing any saved record. Global lock also covers direct
 -- narrow-role fixture calls, not just serialized signed delivery.
 lock table cp_excel_private.performance_events in share row exclusive mode;
 select coalesce(max(seq),0)+1 into next_seq from cp_excel_private.performance_events where member_id=target;
 if next_seq>2000 or (select count(*) from cp_excel_private.performance_events)>=10000 then raise exception 'Performance retention limit; no record removed' using errcode='22023'; end if;
 insert into cp_excel_private.performance_events(member_id,seq,event_id,kind,section,lesson,page_revision,package_id,package_version,content_id,content_version,title,command,answers,correct,score,total)
 values(target,next_seq,eid,k,n,target_lesson,q->>'pageRevision',pkg,pv,cid,cv,name,q,q->'answers',corrects,points,amount) returning * into saved;
 return cp_excel_private.performance_receipt(saved);
end$$;
create function cp_excel_private.admin_performance(target uuid,q jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
begin
 perform id from cp_excel_private.members where id=target for share;
 if not found then raise exception 'Unknown learner' using errcode='22023'; end if;
 return cp_excel_private.performance_query(target,127,null,null,q);
end$$;
revoke all on function cp_excel_private.performance_identity(text,text),cp_excel_private.performance_receipt(cp_excel_private.performance_events),
 cp_excel_private.performance_query(uuid,integer,uuid,integer,jsonb),cp_excel_private.http_learner_performance(text,text,jsonb),cp_excel_private.admin_performance(uuid,jsonb)
 from public,anon,authenticated,authenticator,service_role,cp_excel_admission,cp_excel_delivery,cp_excel_admin;
grant execute on function cp_excel_private.http_learner_performance(text,text,jsonb) to cp_excel_delivery;
grant execute on function cp_excel_private.admin_performance(uuid,jsonb) to cp_excel_admin;
