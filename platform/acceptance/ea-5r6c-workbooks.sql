-- EA-5R6C review-only, additive private workbook library. No public API/grants or existing data mutations.
-- The signed gateway is the only caller. Files are bounded BYTEA, not public objects.
create table cp_excel_private.workbook_versions(
 workbook_id uuid not null, version integer not null check(version>0), revision integer not null check(revision>0),
 status text not null check(status in ('draft','published','archived')),
 section integer not null check(section between 1 and 7),
 lesson text not null check(lesson='' or lesson in (
 'Section_1_Study.html','Section_2_Study.html','Section_3_Study.html','Section_4_Study.html',
 'Section_5_Study.html','Section_5_Conditional_Formatting.html','Section_5_Lookups.html',
 'Section_6_Study.html','Section_6_PivotTables.html','Section_6_Charts.html',
 'Section_7_Study.html','Section_7_Transform.html','Section_7_Combine.html','Section_7_Refresh.html')),
 check(lesson='' or split_part(lesson,'_',2)=section::text),
 title text not null check(length(title) between 1 and 100 and title=btrim(title) and title!~'[[:cntrl:]]'),
 description text not null check(length(description)<=300 and description!~'[[:cntrl:]]'),
 instructions text not null check(length(instructions)<=600 and instructions!~'[[:cntrl:]]'),
 practice_name text not null check(practice_name~'^[A-Za-z0-9][A-Za-z0-9 ._-]{0,119}\.xlsx$'),
 practice bytea not null check(octet_length(practice) between 1 and 262144),
 solution_name text check(solution_name~'^[A-Za-z0-9][A-Za-z0-9 ._-]{0,119}\.xlsx$'),
 solution bytea check(octet_length(solution) between 1 and 262144),
 check((solution_name is null)=(solution is null)),
 primary key(workbook_id,version)
);
create table cp_excel_private.workbook_package_links(
 package_id uuid not null, package_version integer not null, workbook_id uuid not null,
 workbook_version integer not null, release_solution boolean not null, revision integer not null check(revision>0),
 primary key(package_id,package_version,workbook_id),
 foreign key(package_id,package_version) references cp_excel_private.package_versions(id,version),
 foreign key(workbook_id,workbook_version) references cp_excel_private.workbook_versions(workbook_id,version)
);
create table cp_excel_private.workbook_learner_links(
 member_id uuid not null references cp_excel_private.members(id), workbook_id uuid not null,
 workbook_version integer not null, release_solution boolean not null, revision integer not null check(revision>0),
 primary key(member_id,workbook_id),
 foreign key(workbook_id,workbook_version) references cp_excel_private.workbook_versions(workbook_id,version)
);
alter table cp_excel_private.workbook_versions enable row level security;
alter table cp_excel_private.workbook_package_links enable row level security;
alter table cp_excel_private.workbook_learner_links enable row level security;
revoke all on table cp_excel_private.workbook_versions,cp_excel_private.workbook_package_links,cp_excel_private.workbook_learner_links
 from public,anon,authenticated,authenticator,service_role,cp_excel_admission,cp_excel_delivery,cp_excel_admin;

create function cp_excel_private.workbook_metadata(v cp_excel_private.workbook_versions) returns jsonb
language sql stable set search_path=pg_catalog as $$
 select jsonb_build_object('id',v.workbook_id,'version',v.version,'revision',v.revision,'status',v.status,
 'section',v.section,'lesson',v.lesson,'title',v.title,'description',v.description,'instructions',v.instructions,
 'practiceName',v.practice_name,'practiceBytes',octet_length(v.practice),'solutionName',v.solution_name,'solutionBytes',coalesce(octet_length(v.solution),0))
$$;
create function cp_excel_private.workbook_file(v cp_excel_private.workbook_versions,kind text) returns jsonb
language sql stable set search_path=pg_catalog as $$
 select case when kind='practice' then jsonb_build_object('filename',v.practice_name,'data',replace(encode(v.practice,'base64'),chr(10),''),'sha256',encode(sha256(v.practice),'hex'))
 when kind='solution' and v.solution is not null then jsonb_build_object('filename',v.solution_name,'data',replace(encode(v.solution,'base64'),chr(10),''),'sha256',encode(sha256(v.solution),'hex')) else null end
$$;

-- All writes are serialized by the signed admin dispatcher and by the library lock.
-- Draft updates have a revision CAS. Published/archived bytes and metadata are immutable.
create function cp_excel_private.workbook_admin(b text,d text,action text,p jsonb) returns jsonb
language plpgsql volatile set search_path=pg_catalog as $$
declare v cp_excel_private.workbook_versions%rowtype; wid uuid; ver integer; rev integer; expected integer;
 practice_bytes bytea; solution_bytes bytea; pn text; sn text; next_status text; current_rev integer;
 pkg uuid; pkgver integer; mid uuid; release boolean; total bigint;
begin
 if not cp_excel_private.http_admin_check(b,d) then return null; end if;
 if jsonb_typeof(p) is distinct from 'object' then raise exception 'Invalid workbook request' using errcode='22023'; end if;
 if action='snapshot' then
  return jsonb_build_object(
   'versions',coalesce((select jsonb_agg(cp_excel_private.workbook_metadata(w) order by w.title,w.workbook_id,w.version desc) from cp_excel_private.workbook_versions w),'[]'::jsonb),
   'links',coalesce((select jsonb_agg(jsonb_build_object('packageId',l.package_id,'packageVersion',l.package_version,'id',l.workbook_id,'version',l.workbook_version,'releaseSolution',l.release_solution,'revision',l.revision) order by l.package_id,l.package_version,l.workbook_id) from cp_excel_private.workbook_package_links l),'[]'::jsonb),
   'assignments',coalesce((select jsonb_agg(jsonb_build_object('memberId',l.member_id,'id',l.workbook_id,'version',l.workbook_version,'releaseSolution',l.release_solution,'revision',l.revision) order by l.member_id,l.workbook_id) from cp_excel_private.workbook_learner_links l),'[]'::jsonb),
   'usageBytes',coalesce((select sum(octet_length(w.practice)+coalesce(octet_length(w.solution),0)) from cp_excel_private.workbook_versions w),0),
   'limitBytes',33554432);
 end if;
 if action='preview' then
  select * into v from cp_excel_private.workbook_versions w where w.workbook_id=(p->>'id')::uuid and w.version=(p->>'version')::integer;
  if not found then return null; end if;
  return cp_excel_private.workbook_file(v,p->>'kind');
 end if;
 lock table cp_excel_private.workbook_versions in share row exclusive mode;
 ver:=(p->>'version')::integer;
 expected:=(p->>'expected')::integer;
 if action='save' then
  if p->>'mode'='new' and p->>'id'='' and ver=0 and expected=0 then
   wid:=gen_random_uuid();ver:=1;rev:=1;
  elsif p->>'mode' in ('edit','revise') then
   wid:=(p->>'id')::uuid;
   select * into v from cp_excel_private.workbook_versions w where w.workbook_id=wid and w.version=ver and w.revision=expected;
   if not found then raise exception 'Workbook revision conflict' using errcode='40001'; end if;
   if p->>'mode'='edit' and v.status='draft' then rev:=v.revision+1;
   elsif p->>'mode'='revise' and v.status in ('published','archived') then
    select max(w.version)+1 into ver from cp_excel_private.workbook_versions w where w.workbook_id=wid;rev:=1;
   else raise exception 'Workbook state conflict' using errcode='40001'; end if;
  else raise exception 'Invalid workbook mode' using errcode='22023'; end if;
  if p->>'practice'<>'' then pn:=p->>'practiceName';practice_bytes:=decode(p->>'practice','base64');
  else pn:=v.practice_name;practice_bytes:=v.practice;end if;
  if (p->>'clearSolution')::boolean then sn:=null;solution_bytes:=null;
  elsif p->>'solution'<>'' then sn:=p->>'solutionName';solution_bytes:=decode(p->>'solution','base64');
  else sn:=v.solution_name;solution_bytes:=v.solution;end if;
  if practice_bytes is null then raise exception 'Practice file required' using errcode='22023';end if;
  if p->>'mode'='edit' then
   update cp_excel_private.workbook_versions w set revision=rev,section=(p->>'section')::integer,lesson=p->>'lesson',
    title=p->>'title',description=p->>'description',instructions=p->>'instructions',practice_name=pn,practice=practice_bytes,solution_name=sn,solution=solution_bytes
    where w.workbook_id=wid and w.version=ver returning * into v;
  else
   if (select count(*) from cp_excel_private.workbook_versions)>=120 then raise exception 'Workbook version limit' using errcode='22023';end if;
   insert into cp_excel_private.workbook_versions values(wid,ver,rev,'draft',(p->>'section')::integer,p->>'lesson',p->>'title',p->>'description',p->>'instructions',pn,practice_bytes,sn,solution_bytes) returning * into v;
  end if;
  select coalesce(sum(octet_length(w.practice)+coalesce(octet_length(w.solution),0)),0) into total from cp_excel_private.workbook_versions w;
  if total>33554432 then raise exception 'Workbook byte budget exceeded' using errcode='22023';end if;
  return cp_excel_private.workbook_metadata(v);
 end if;
 wid:=(p->>'id')::uuid;
 if action='state' then
  select * into v from cp_excel_private.workbook_versions w where w.workbook_id=wid and w.version=ver and w.revision=expected;
  if not found then raise exception 'Workbook revision conflict' using errcode='40001';end if;
  next_status:=p->>'status';
  if not ((v.status='draft' and next_status='published') or (v.status='published' and next_status='archived') or (v.status='archived' and next_status='published')) then
   raise exception 'Workbook state conflict' using errcode='40001';
  end if;
  update cp_excel_private.workbook_versions w set status=next_status,revision=w.revision+1 where w.workbook_id=wid and w.version=ver returning * into v;
  return cp_excel_private.workbook_metadata(v);
 end if;
 if action not in ('link','assign') or ver<0 or expected<0 then raise exception 'Invalid workbook action' using errcode='22023';end if;
 release:=(p->>'releaseSolution')::boolean;
 if ver>0 then
  perform 1 from cp_excel_private.workbook_versions w where w.workbook_id=wid and w.version=ver and w.status='published' and (not release or w.solution is not null);
  if not found then raise exception 'Published workbook required' using errcode='22023';end if;
 end if;
 if action='link' then
  pkg:=(p->>'packageId')::uuid;pkgver:=(p->>'packageVersion')::integer;
  perform 1 from cp_excel_private.package_versions q where q.id=pkg and q.version=pkgver;
  if not found then raise exception 'Package version unavailable' using errcode='22023';end if;
  select l.revision into current_rev from cp_excel_private.workbook_package_links l where l.package_id=pkg and l.package_version=pkgver and l.workbook_id=wid;
  if coalesce(current_rev,0)<>expected then raise exception 'Workbook association conflict' using errcode='40001';end if;
  if ver=0 then
   if current_rev is null then raise exception 'No association' using errcode='22023';end if;
   delete from cp_excel_private.workbook_package_links l where l.package_id=pkg and l.package_version=pkgver and l.workbook_id=wid;
  else
   if current_rev is null and (select count(*) from cp_excel_private.workbook_package_links)>=1000 then raise exception 'Association limit' using errcode='22023';end if;
   insert into cp_excel_private.workbook_package_links values(pkg,pkgver,wid,ver,release,expected+1)
   on conflict(package_id,package_version,workbook_id) do update set workbook_version=excluded.workbook_version,release_solution=excluded.release_solution,revision=excluded.revision;
  end if;
 else
  mid:=(p->>'memberId')::uuid;
  perform 1 from cp_excel_private.members m where m.id=mid and m.revision=(p->>'memberRevision')::integer and (ver=0 or m.status in ('active','suspended'));
  if not found then raise exception 'Learner revision conflict' using errcode='40001';end if;
  select l.revision into current_rev from cp_excel_private.workbook_learner_links l where l.member_id=mid and l.workbook_id=wid;
  if coalesce(current_rev,0)<>expected then raise exception 'Workbook assignment conflict' using errcode='40001';end if;
  if ver=0 then
   if current_rev is null then raise exception 'No assignment' using errcode='22023';end if;
   delete from cp_excel_private.workbook_learner_links l where l.member_id=mid and l.workbook_id=wid;
  else
   if current_rev is null and (select count(*) from cp_excel_private.workbook_learner_links)>=1000 then raise exception 'Assignment limit' using errcode='22023';end if;
   insert into cp_excel_private.workbook_learner_links values(mid,wid,ver,release,expected+1)
   on conflict(member_id,workbook_id) do update set workbook_version=excluded.workbook_version,release_solution=excluded.release_solution,revision=excluded.revision;
  end if;
 end if;
 return 'true'::jsonb;
end$$;

-- A direct pinned assignment overrides the package's pinned version of the SAME exercise.
-- Archived versions are not substituted with a newer version; restoration re-enables the existing pin.
create function cp_excel_private.workbook_effective(b text,d text) returns table(id uuid,version integer,release_solution boolean)
language plpgsql volatile set search_path=pg_catalog as $$
begin
 if not cp_excel_private.flow_bound(b,d,'learner') then return;end if;
 return query
 with ctx as (
  select m.id member_id,g.mask,coalesce(a.package_id,'00000000-0000-4000-8000-000000000001'::uuid) package_id,coalesce(a.version,1) package_version
  from cp_excel_private.sessions s join cp_excel_private.members m on m.id=s.member_id
  join cp_excel_private.section_grants g on g.member_id=m.id
  left join cp_excel_private.package_assignments a on a.member_id=m.id
  where s.digest=d and s.expires_at>clock_timestamp() and m.status='active' and m.section='office.excel'
 ), pins as (
  select l.workbook_id,l.workbook_version,l.release_solution,c.mask from ctx c join cp_excel_private.workbook_learner_links l on l.member_id=c.member_id
  union all
  select l.workbook_id,l.workbook_version,l.release_solution,c.mask from ctx c join cp_excel_private.workbook_package_links l on l.package_id=c.package_id and l.package_version=c.package_version
   where not exists(select 1 from cp_excel_private.workbook_learner_links i where i.member_id=c.member_id and i.workbook_id=l.workbook_id)
 )
 select w.workbook_id,w.version,p.release_solution from pins p join cp_excel_private.workbook_versions w on w.workbook_id=p.workbook_id and w.version=p.workbook_version
 where w.status='published' and (p.mask & (1 << (w.section-1)))<>0;
end$$;
create function cp_excel_private.workbook_learner(b text,d text,action text,p jsonb) returns jsonb
language plpgsql volatile set search_path=pg_catalog as $$
declare v cp_excel_private.workbook_versions%rowtype; allow_solution boolean;
begin
 if jsonb_typeof(p) is distinct from 'object' then return null;end if;
 if action='list' then
  return coalesce((select jsonb_agg(jsonb_build_object('id',w.workbook_id,'version',w.version,'title',w.title,'description',w.description,
   'instructions',w.instructions,'practiceName',w.practice_name,'solutionName',case when e.release_solution then w.solution_name else null end) order by w.title,w.workbook_id)
   from cp_excel_private.workbook_effective(b,d) e join cp_excel_private.workbook_versions w on w.workbook_id=e.id and w.version=e.version
   where w.section=(p->>'section')::integer and (w.lesson='' or w.lesson=p->>'lesson')),'[]'::jsonb);
 elsif action='download' then
  select w.* into v from cp_excel_private.workbook_effective(b,d) e join cp_excel_private.workbook_versions w on w.workbook_id=e.id and w.version=e.version
   where w.workbook_id=(p->>'id')::uuid and w.version=(p->>'version')::integer and (p->>'kind'='practice' or p->>'kind'='solution' and e.release_solution);
  if not found then return null;end if;
  return cp_excel_private.workbook_file(v,p->>'kind');
 end if;
 return null;
end$$;
revoke all on function cp_excel_private.workbook_metadata(cp_excel_private.workbook_versions),
 cp_excel_private.workbook_file(cp_excel_private.workbook_versions,text),cp_excel_private.workbook_admin(text,text,text,jsonb),
 cp_excel_private.workbook_effective(text,text),cp_excel_private.workbook_learner(text,text,text,jsonb)
 from public,anon,authenticated,authenticator,service_role,cp_excel_admission,cp_excel_delivery,cp_excel_admin;
