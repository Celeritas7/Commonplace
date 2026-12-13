-- Review-only Step 3 addition. All submitted bytes and manual reviews are
-- private, retained and bound to the exact workbook/practice-file version.
create table cp_excel_private.workbook_submissions(
 id uuid primary key,
 member_id uuid not null references cp_excel_private.members(id),
 workbook_id uuid not null,
 workbook_version integer not null,
 practice_sha256 text not null check(practice_sha256~'^[a-f0-9]{64}$'),
 filename text not null check(filename~'^[A-Za-z0-9][A-Za-z0-9 ._-]{0,119}\.xlsx$'),
 data bytea not null check(octet_length(data) between 1 and 2097152),
 sha256 text not null check(sha256~'^[a-f0-9]{64}$' and sha256=encode(pg_catalog.sha256(data),'hex')),
 submitted_at timestamptz not null default clock_timestamp(),
 foreign key(workbook_id,workbook_version) references cp_excel_private.workbook_versions(id,version)
);
create index workbook_submissions_member_idx on cp_excel_private.workbook_submissions(member_id,submitted_at,id);
create table cp_excel_private.workbook_submission_reviews(
 submission_id uuid primary key references cp_excel_private.workbook_submissions(id),
 outcome text not null check(outcome in ('accepted','revision_requested')),
 note text not null check(length(note)<=500 and btrim(note)=note and replace(note,chr(10),'')!~'[[:cntrl:]]'),
 reviewed_at timestamptz not null default clock_timestamp()
);
alter table cp_excel_private.workbook_submissions enable row level security;
alter table cp_excel_private.workbook_submission_reviews enable row level security;
revoke all on cp_excel_private.workbook_submissions,cp_excel_private.workbook_submission_reviews
 from public,anon,authenticated,authenticator,service_role,cp_excel_admission,cp_excel_delivery,cp_excel_admin;

create function cp_excel_private.submission_record(s cp_excel_private.workbook_submissions,administrator boolean) returns jsonb
language sql stable set search_path=pg_catalog as $$
 select jsonb_build_object('id',s.id,'workbookId',s.workbook_id,'version',s.workbook_version,'title',v.title,
  'section',v.section,'packageId',v.package_id,'packageVersion',v.package_version,'practiceSha256',s.practice_sha256,
  'filename',s.filename,'bytes',octet_length(s.data),'sha256',s.sha256,'submittedAt',s.submitted_at,
  'review',case when r.submission_id is null then null else jsonb_build_object('outcome',r.outcome,'note',r.note,'reviewedAt',r.reviewed_at) end)
  ||case when administrator then jsonb_build_object('memberId',s.member_id,'email',m.email) else '{}'::jsonb end
 from cp_excel_private.workbook_versions v join cp_excel_private.members m on m.id=s.member_id
 left join cp_excel_private.workbook_submission_reviews r on r.submission_id=s.id
 where v.id=s.workbook_id and v.version=s.workbook_version
$$;
create function cp_excel_private.submission_file(s cp_excel_private.workbook_submissions) returns jsonb
language sql stable set search_path=pg_catalog as $$
 select jsonb_build_object('filename',s.filename,'mime','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
 'bytes',octet_length(s.data),'sha256',s.sha256,'data',replace(encode(s.data,'base64'),chr(10),''))
$$;

-- The verified signed admin dispatcher is the only caller. A review is
-- immutable; a revised learner workbook is submitted as a new history row.
create function cp_excel_private.admin_submission(q jsonb) returns jsonb
language plpgsql set search_path=pg_catalog as $$
declare s cp_excel_private.workbook_submissions%rowtype;
begin
 if cp_excel_private.content_keys(q,array['op']) and q->>'op'='list' then
  return jsonb_build_object('records',coalesce((select jsonb_agg(cp_excel_private.submission_record(x,true) order by x.submitted_at desc,x.id) from cp_excel_private.workbook_submissions x),'[]'::jsonb),
   'usedBytes',coalesce((select sum(octet_length(data)) from cp_excel_private.workbook_submissions),0),'limitBytes',8388608,'maxRecords',100,'fileLimit',2097152);
 end if;
 if not cp_excel_private.wb_uuid(q->'id') then raise exception 'Invalid submission identity' using errcode='22023';end if;
 if q->>'op'='file' and cp_excel_private.content_keys(q,array['op','id']) then
  select * into s from cp_excel_private.workbook_submissions where id=(q->>'id')::uuid;
  if not found then return null;end if;
  return cp_excel_private.submission_file(s);
 end if;
 if q->>'op'='review' and cp_excel_private.content_keys(q,array['op','id','expected','outcome','note'])
  and jsonb_typeof(q->'expected')='number' and q->>'expected'='0'
  and jsonb_typeof(q->'outcome')='string' and q->>'outcome' in ('accepted','revision_requested')
  and jsonb_typeof(q->'note')='string' and length(q->>'note')<=500 and btrim(q->>'note')=q->>'note'
  and replace(q->>'note',chr(10),'')!~'[[:cntrl:]]' then
  select * into s from cp_excel_private.workbook_submissions where id=(q->>'id')::uuid for update;
  if not found or exists(select 1 from cp_excel_private.workbook_submission_reviews where submission_id=s.id) then raise exception 'Submission review conflict' using errcode='40001';end if;
  insert into cp_excel_private.workbook_submission_reviews(submission_id,outcome,note) values(s.id,q->>'outcome',q->>'note');
  return cp_excel_private.submission_record(s,true);
 end if;
 raise exception 'Invalid submission command' using errcode='22023';
end$$;

-- Current verified learner session, exact assigned workbook version and
-- package/section permission are checked in the SAME transaction as upload.
-- Reading own past submissions does not grant any additional lesson access.
create function cp_excel_private.http_learner_submission(b text,d text,q jsonb) returns jsonb
language plpgsql set search_path=pg_catalog as $$
declare ident jsonb;target uuid;pkg uuid;pv integer;mask integer;
 s cp_excel_private.workbook_submissions%rowtype;practice_hash text;raw bytea;
begin
 ident:=cp_excel_private.performance_identity(b,d);
 if ident is null then return null;end if;
 target:=(ident->>'id')::uuid;pkg:=(ident->>'packageId')::uuid;pv:=(ident->>'packageVersion')::integer;mask:=(ident->>'mask')::integer;
 if cp_excel_private.content_keys(q,array['op']) and q->>'op'='list' then
  return coalesce((select jsonb_agg(cp_excel_private.submission_record(x,false) order by x.submitted_at desc,x.id)
   from cp_excel_private.workbook_submissions x join cp_excel_private.workbook_versions v on v.id=x.workbook_id and v.version=x.workbook_version
   where x.member_id=target and v.package_id=pkg and v.package_version=pv and (mask&(1<<(v.section-1)))<>0),'[]'::jsonb);
 end if;
 if q->>'op'='file' and cp_excel_private.content_keys(q,array['op','id']) and cp_excel_private.wb_uuid(q->'id') then
  select x.* into s from cp_excel_private.workbook_submissions x join cp_excel_private.workbook_versions v on v.id=x.workbook_id and v.version=x.workbook_version
   where x.id=(q->>'id')::uuid and x.member_id=target and v.package_id=pkg and v.package_version=pv and (mask&(1<<(v.section-1)))<>0;
  if not found then return null;end if;
  return cp_excel_private.submission_file(s);
 end if;
 if not cp_excel_private.content_keys(q,array['op','id','workbookId','version','filename','bytes','sha256','data'])
  or q->>'op' is distinct from 'submit' or not cp_excel_private.wb_uuid(q->'id') or not cp_excel_private.wb_uuid(q->'workbookId')
  or not cp_excel_private.wb_int(q->'version',false) or not cp_excel_private.wb_int(q->'bytes',false)
  or jsonb_typeof(q->'filename') is distinct from 'string' or (q->>'filename')!~'^[A-Za-z0-9][A-Za-z0-9 ._-]{0,119}\.xlsx$'
  or (q->>'bytes')::integer>2097152 or jsonb_typeof(q->'sha256') is distinct from 'string' or (q->>'sha256')!~'^[a-f0-9]{64}$'
  or jsonb_typeof(q->'data') is distinct from 'string' or length(q->>'data')>2796204 or (q->>'data')!~'^[A-Za-z0-9+/]+={0,2}$'
 then raise exception 'Invalid submission receipt' using errcode='22023';end if;
 -- Same lock order as durable workbook delivery/assignment.
 perform revision from cp_excel_private.workbook_control where singleton for share;
 select f.sha256 into practice_hash from cp_excel_private.workbook_assignments a
 join cp_excel_private.workbook_versions v on v.id=a.id and v.version=a.version
 join cp_excel_private.workbook_files f on f.id=v.id and f.version=v.version and f.kind='practice'
 where a.member_id=target and v.id=(q->>'workbookId')::uuid and v.version=(q->>'version')::integer
 and v.status='published' and v.package_id=pkg and v.package_version=pv and (mask&(1<<(v.section-1)))<>0;
 if not found then return null;end if;
 raw:=decode(q->>'data','base64');
 if octet_length(raw)<>(q->>'bytes')::integer or encode(sha256(raw),'hex')<>q->>'sha256' or replace(encode(raw,'base64'),chr(10),'')<>q->>'data'
 then raise exception 'Submission integrity mismatch' using errcode='22023';end if;
 lock table cp_excel_private.workbook_submissions in share row exclusive mode;
 select * into s from cp_excel_private.workbook_submissions where id=(q->>'id')::uuid;
 if found then
  if s.member_id<>target or s.workbook_id<>(q->>'workbookId')::uuid or s.workbook_version<>(q->>'version')::integer
   or s.practice_sha256<>practice_hash or s.filename<>q->>'filename' or s.sha256<>q->>'sha256' or s.data<>raw
  then raise exception 'Submission identity conflict' using errcode='40001';end if;
  return cp_excel_private.submission_record(s,false);
 end if;
 if (select count(*) from cp_excel_private.workbook_submissions)>=100 or
  (select coalesce(sum(octet_length(data)),0) from cp_excel_private.workbook_submissions)+octet_length(raw)>8388608
 then raise exception 'Submission retention limit; no records removed' using errcode='22023';end if;
 insert into cp_excel_private.workbook_submissions(id,member_id,workbook_id,workbook_version,practice_sha256,filename,data,sha256)
 values((q->>'id')::uuid,target,(q->>'workbookId')::uuid,(q->>'version')::integer,practice_hash,q->>'filename',raw,q->>'sha256') returning * into s;
 return cp_excel_private.submission_record(s,false);
end$$;
-- Owner-only functions; existing signed dispatcher performs authentication.
revoke all on function cp_excel_private.submission_record(cp_excel_private.workbook_submissions,boolean),
 cp_excel_private.submission_file(cp_excel_private.workbook_submissions),cp_excel_private.admin_submission(jsonb),
 cp_excel_private.http_learner_submission(text,text,jsonb)
 from public,anon,authenticated,authenticator,service_role,cp_excel_admission,cp_excel_delivery,cp_excel_admin;
