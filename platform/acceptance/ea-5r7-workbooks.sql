-- EA-5R7 private durable workbook candidate. No owner/legacy tables changed.
-- Small bounded database-backed XLSX store; no shared Storage/service-role key.
create table cp_excel_private.workbook_control(singleton boolean primary key check(singleton),revision integer not null check(revision>=0));
insert into cp_excel_private.workbook_control values(true,0);
create table cp_excel_private.workbook_versions(
 id uuid not null,version integer not null check(version>0),
 title text not null check(length(title) between 1 and 100 and title=btrim(title) and title!~'[[:cntrl:]]'),
 description text not null check(length(description)<=300 and description=btrim(description) and description!~'[[:cntrl:]]'),
 instructions text not null check(length(instructions)<=1000 and instructions=btrim(instructions,E' \n\t\r') and replace(instructions,chr(10),'')!~'[[:cntrl:]]'),
 section integer not null,lesson text not null,
 package_id uuid not null,package_version integer not null,
 status text not null check(status in ('draft','published','archived')),
 primary key(id,version),
 foreign key(package_id,package_version) references cp_excel_private.package_versions(id,version),
 check(cp_excel_private.content_target(section,lesson))
);
create table cp_excel_private.workbook_files(
 id uuid not null,version integer not null,kind text not null check(kind in ('practice','solution')),
 filename text not null check(filename~'^[A-Za-z0-9][A-Za-z0-9 ._-]{0,119}\.xlsx$'),
 data bytea not null check(octet_length(data) between 1 and 2097152),
 sha256 text not null check(sha256~'^[a-f0-9]{64}$' and sha256=encode(pg_catalog.sha256(data),'hex')),
 primary key(id,version,kind),
 foreign key(id,version) references cp_excel_private.workbook_versions(id,version)
);
create table cp_excel_private.workbook_assignments(
 member_id uuid not null references cp_excel_private.members(id),id uuid not null,version integer not null,
 release_solution boolean not null,primary key(member_id,id),
 foreign key(id,version) references cp_excel_private.workbook_versions(id,version)
);
alter table cp_excel_private.workbook_control enable row level security;
alter table cp_excel_private.workbook_versions enable row level security;
alter table cp_excel_private.workbook_files enable row level security;
alter table cp_excel_private.workbook_assignments enable row level security;
revoke all on cp_excel_private.workbook_control,cp_excel_private.workbook_versions,cp_excel_private.workbook_files,cp_excel_private.workbook_assignments
 from public,anon,authenticated,authenticator,service_role,cp_excel_admission,cp_excel_delivery,cp_excel_admin;

create function cp_excel_private.wb_file_json(f cp_excel_private.workbook_files,include_data boolean) returns jsonb
language sql stable set search_path=pg_catalog as $$
 select jsonb_build_object('filename',f.filename,'mime','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
 'bytes',octet_length(f.data),'sha256',f.sha256) ||
 case when include_data then jsonb_build_object('data',replace(encode(f.data,'base64'),chr(10),'')) else '{}'::jsonb end
$$;
create function cp_excel_private.wb_version_json(v cp_excel_private.workbook_versions,solution boolean) returns jsonb
language sql stable set search_path=pg_catalog as $$
 select jsonb_build_object('id',v.id,'version',v.version,'title',v.title,'description',v.description,'instructions',v.instructions,
 'section',v.section,'lesson',v.lesson,'packageId',v.package_id,'packageVersion',v.package_version,'status',v.status,
 'files',coalesce((select jsonb_object_agg(f.kind,cp_excel_private.wb_file_json(f,false)) from cp_excel_private.workbook_files f
 where f.id=v.id and f.version=v.version and (f.kind='practice' or solution)),'{}'::jsonb))
$$;
create function cp_excel_private.wb_snapshot() returns jsonb
language sql volatile set search_path=pg_catalog as $$
 select jsonb_build_object('revision',c.revision,
 'versions',coalesce((select jsonb_agg(cp_excel_private.wb_version_json(v,true) order by v.title,v.id,v.version desc) from cp_excel_private.workbook_versions v),'[]'::jsonb),
 'assignments',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'version',a.version,'memberId',a.member_id,'releaseSolution',a.release_solution) order by a.member_id,a.id) from cp_excel_private.workbook_assignments a),'[]'::jsonb),
 'usedBytes',coalesce((select sum(octet_length(f.data)) from cp_excel_private.workbook_files f),0),
 'limitBytes',16777216,'fileLimit',2097152)
 from cp_excel_private.workbook_control c where c.singleton
$$;
create function cp_excel_private.wb_uuid(v jsonb) returns boolean
language sql immutable set search_path=pg_catalog as $$
 select coalesce(jsonb_typeof(v)='string' and (v#>>'{}')~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$',false)
$$;
create function cp_excel_private.wb_int(v jsonb,allow_zero boolean) returns boolean
language sql immutable set search_path=pg_catalog as $$
 select case when jsonb_typeof(v)='number' and (v#>>'{}')~'^(0|[1-9][0-9]{0,9})$'
 then (v#>>'{}')::numeric between (case when allow_zero then 0 else 1 end) and 2147483647 else false end
$$;
create function cp_excel_private.wb_file_target(q jsonb) returns boolean
language sql immutable set search_path=pg_catalog as $$
 select cp_excel_private.content_keys(q,array['op','id','version','kind']) and
 cp_excel_private.wb_uuid(q->'id') and cp_excel_private.wb_int(q->'version',false)
 and coalesce(q->>'kind' in ('practice','solution'),false)
$$;

-- Admin authorization is checked by the signed RPC before dispatch. The
-- catalog lock makes all mutations atomic and revision-checked, even for
-- independently restarted gateway instances. No operation deletes published bytes.
create function cp_excel_private.admin_workbook(q jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare op text:=q->>'op';target uuid;ver integer;expected integer;cur integer;n integer;pkg uuid;pv integer;
 old cp_excel_private.workbook_versions%rowtype;member cp_excel_private.members%rowtype;
 member_target uuid;mask integer;current_pkg uuid;current_pv integer;upload_item jsonb;raw bytea;filekind text;seen text[]:=array[]::text[];
begin
 if jsonb_typeof(q) is distinct from 'object' or jsonb_typeof(q->'op') is distinct from 'string' then raise exception 'Invalid workbook request' using errcode='22023';end if;
 if op='snapshot' and cp_excel_private.content_keys(q,array['op']) then return cp_excel_private.wb_snapshot();end if;
 if op='file' then
  if not cp_excel_private.wb_file_target(q) then raise exception 'Invalid file request' using errcode='22023';end if;
  return (select cp_excel_private.wb_file_json(f,true) from cp_excel_private.workbook_files f where f.id=(q->>'id')::uuid and f.version=(q->>'version')::integer and f.kind=q->>'kind');
 end if;
 if op not in ('create','edit','publish','archive','restore','assign','unassign','put') or
  not cp_excel_private.wb_int(q->'expected',true) or not cp_excel_private.wb_int(q->'version',op='create') or
  jsonb_typeof(q->'id') is distinct from 'string' then raise exception 'Invalid workbook mutation' using errcode='22023';end if;
 ver:=(q->>'version')::integer;expected:=(q->>'expected')::integer;
 if op='create' and q->>'id'='' and ver=0 then target:=null;
 elsif cp_excel_private.wb_uuid(q->'id') and ver>0 then target:=(q->>'id')::uuid;
 else raise exception 'Invalid workbook identity' using errcode='22023';end if;
 -- Match lifecycle/learner lock order: member first, then workbook catalog.
 if op in ('assign','unassign') then
  if not cp_excel_private.wb_uuid(q->'memberId') or not cp_excel_private.wb_int(q->'memberRevision',false) then raise exception 'Invalid learner target' using errcode='22023';end if;
  member_target:=(q->>'memberId')::uuid;
  select * into member from cp_excel_private.members m where m.id=member_target and m.revision=(q->>'memberRevision')::integer for update;
  if not found then raise exception 'Learner revision conflict' using errcode='40001';end if;
 end if;
 select c.revision into cur from cp_excel_private.workbook_control c where c.singleton for update;
 if not found or cur<>expected then raise exception 'Workbook catalog revision conflict' using errcode='40001';end if;
 if target is not null then
  select * into old from cp_excel_private.workbook_versions v where v.id=target and v.version=ver;
  if not found then raise exception 'Workbook version unavailable' using errcode='22023';end if;
 end if;
 if op in ('create','edit') then
  if not cp_excel_private.content_keys(q,array['op','expected','id','version','title','description','instructions','section','lesson','packageId','packageVersion']) or
   not cp_excel_private.content_text(q->'title',100,false) or not cp_excel_private.content_text(q->'description',300,true) or
   not cp_excel_private.content_text(q->'instructions',1000,true) or
   not cp_excel_private.wb_int(q->'section',false) or jsonb_typeof(q->'lesson') is distinct from 'string' or
   not cp_excel_private.wb_uuid(q->'packageId') or not cp_excel_private.wb_int(q->'packageVersion',false) then raise exception 'Invalid workbook metadata' using errcode='22023';end if;
  n:=(q->>'section')::integer;pkg:=(q->>'packageId')::uuid;pv:=(q->>'packageVersion')::integer;
  if not cp_excel_private.content_target(n,q->>'lesson') or not exists(select 1 from cp_excel_private.package_versions p where p.id=pkg and p.version=pv) then raise exception 'Invalid lesson or package' using errcode='22023';end if;
  if target is not null and (old.section<>n or old.lesson<>q->>'lesson') then raise exception 'Workbook lesson identity cannot change' using errcode='40001';end if;
  if op='create' then
   if (select count(*) from cp_excel_private.workbook_versions)>=100 then raise exception 'Workbook version limit; no record removed' using errcode='22023';end if;
   if target is null then target:=gen_random_uuid();ver:=1;
   else
    if ver<>(select max(v.version) from cp_excel_private.workbook_versions v where v.id=target) then raise exception 'Use latest version' using errcode='40001';end if;
    ver:=ver+1;
   end if;
   insert into cp_excel_private.workbook_versions values(target,ver,q->>'title',q->>'description',q->>'instructions',n,q->>'lesson',pkg,pv,'draft');
  else
   if old.status<>'draft' or ((old.package_id<>pkg or old.package_version<>pv) and exists(select 1 from cp_excel_private.workbook_files f where f.id=target and f.version=ver)) then raise exception 'Only empty draft may change package' using errcode='40001';end if;
   update cp_excel_private.workbook_versions v set title=q->>'title',description=q->>'description',instructions=q->>'instructions',package_id=pkg,package_version=pv where v.id=target and v.version=ver;
  end if;
 elsif op='put' then
  if not cp_excel_private.content_keys(q,array['op','expected','id','version','files']) or old.status<>'draft' or jsonb_typeof(q->'files') is distinct from 'array' then raise exception 'Invalid draft upload' using errcode='22023';end if;
  if jsonb_array_length(q->'files') not between 1 and 2 then raise exception 'Invalid file count' using errcode='22023';end if;
  for upload_item in select value from jsonb_array_elements(q->'files') loop
   filekind:=upload_item->>'kind';
   if not cp_excel_private.content_keys(upload_item,array['kind','filename','bytes','sha256','data']) or
    filekind is null or filekind not in ('practice','solution') or filekind=any(seen) or
    jsonb_typeof(upload_item->'filename') is distinct from 'string' or (upload_item->>'filename')!~'^[A-Za-z0-9][A-Za-z0-9 ._-]{0,119}\.xlsx$' or
    not cp_excel_private.wb_int(upload_item->'bytes',false) or (upload_item->>'bytes')::integer>2097152 or
    jsonb_typeof(upload_item->'sha256') is distinct from 'string' or (upload_item->>'sha256')!~'^[a-f0-9]{64}$' or
    jsonb_typeof(upload_item->'data') is distinct from 'string' or length(upload_item->>'data')>2796204 or
    (upload_item->>'data')!~'^[A-Za-z0-9+/]+={0,2}$' then raise exception 'Invalid XLSX receipt' using errcode='22023';end if;
   raw:=decode(upload_item->>'data','base64');seen:=array_append(seen,filekind);
   if octet_length(raw)<>(upload_item->>'bytes')::integer or encode(sha256(raw),'hex')<>upload_item->>'sha256' or replace(encode(raw,'base64'),chr(10),'')<>upload_item->>'data' then raise exception 'Workbook integrity mismatch' using errcode='22023';end if;
   insert into cp_excel_private.workbook_files values(target,ver,filekind,upload_item->>'filename',raw,upload_item->>'sha256')
    on conflict(id,version,kind) do update set filename=excluded.filename,data=excluded.data,sha256=excluded.sha256;
  end loop;
  if (select coalesce(sum(octet_length(data)),0) from cp_excel_private.workbook_files)>16777216 then raise exception 'Workbook capacity limit; no record removed' using errcode='22023';end if;
 elsif op in ('publish','archive','restore') then
  if not cp_excel_private.content_keys(q,array['op','expected','id','version']) then raise exception 'Invalid transition' using errcode='22023';end if;
  if op='publish' and old.status='draft' and exists(select 1 from cp_excel_private.workbook_files f where f.id=target and f.version=ver and f.kind='practice') then
   update cp_excel_private.workbook_versions v set status='published' where v.id=target and v.version=ver;
  elsif op='archive' and old.status='published' then update cp_excel_private.workbook_versions v set status='archived' where v.id=target and v.version=ver;
  elsif op='restore' and old.status='archived' then update cp_excel_private.workbook_versions v set status='published' where v.id=target and v.version=ver;
  else raise exception 'Workbook transition conflict' using errcode='40001';end if;
 elsif op='assign' then
  if not cp_excel_private.content_keys(q,array['op','expected','id','version','memberId','memberRevision','releaseSolution']) or
   jsonb_typeof(q->'releaseSolution') is distinct from 'boolean' or old.status<>'published' or member.status not in ('active','suspended') then raise exception 'Invalid assignment' using errcode='22023';end if;
  select g.mask into mask from cp_excel_private.section_grants g where g.member_id=member_target;
  select a.package_id,a.version into current_pkg,current_pv from cp_excel_private.package_assignments a where a.member_id=member_target;
  current_pkg:=coalesce(current_pkg,'00000000-0000-4000-8000-000000000001'::uuid);current_pv:=coalesce(current_pv,1);
  if old.package_id<>current_pkg or old.package_version<>current_pv or
   (member.status='active' and (coalesce(mask,0)&(1<<(old.section-1)))=0) or
   ((q->>'releaseSolution')::boolean and not exists(select 1 from cp_excel_private.workbook_files f where f.id=target and f.version=ver and f.kind='solution')) then raise exception 'Assignment outside current access' using errcode='22023';end if;
  if not exists(select 1 from cp_excel_private.workbook_assignments a where a.member_id=member_target and a.id=target) and
   (select count(*) from cp_excel_private.workbook_assignments)>=500 then raise exception 'Workbook assignment limit' using errcode='22023';end if;
  insert into cp_excel_private.workbook_assignments values(member_target,target,ver,(q->>'releaseSolution')::boolean)
   on conflict(member_id,id) do update set version=excluded.version,release_solution=excluded.release_solution;
 elsif op='unassign' then
  if not cp_excel_private.content_keys(q,array['op','expected','id','version','memberId','memberRevision']) then raise exception 'Invalid unassignment' using errcode='22023';end if;
  delete from cp_excel_private.workbook_assignments a where a.member_id=member_target and a.id=target and a.version=ver;
 end if;
 update cp_excel_private.workbook_control set revision=revision+1 where singleton;
 return cp_excel_private.wb_snapshot();
end$$;

-- Identity, current package, section and exact version/solution assignment
-- are evaluated in the same database transaction as the private bytes.
create function cp_excel_private.http_learner_workbook(b text,d text,q jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare ident jsonb;target uuid;pkg uuid;pv integer;mask integer;n integer;
begin
 ident:=cp_excel_private.performance_identity(b,d);
 if ident is null then return null;end if;
 target:=(ident->>'id')::uuid;pkg:=(ident->>'packageId')::uuid;pv:=(ident->>'packageVersion')::integer;mask:=(ident->>'mask')::integer;
 perform revision from cp_excel_private.workbook_control where singleton for share;
 if q->>'op'='list' and cp_excel_private.content_keys(q,array['op','section']) and cp_excel_private.wb_int(q->'section',true) then
  n:=(q->>'section')::integer;
  if n>7 or (n>0 and (mask&(1<<(n-1)))=0) then return null;end if;
  return (select coalesce(jsonb_agg(cp_excel_private.wb_version_json(v,a.release_solution) order by v.section,v.title,v.id,v.version),'[]'::jsonb)
   from cp_excel_private.workbook_assignments a join cp_excel_private.workbook_versions v on v.id=a.id and v.version=a.version
   where a.member_id=target and v.status='published' and v.package_id=pkg and v.package_version=pv and (mask&(1<<(v.section-1)))<>0 and (n=0 or v.section=n));
 elsif q->>'op'='file' and cp_excel_private.wb_file_target(q) then
  return (select cp_excel_private.wb_file_json(f,true) from cp_excel_private.workbook_assignments a
   join cp_excel_private.workbook_versions v on v.id=a.id and v.version=a.version
   join cp_excel_private.workbook_files f on f.id=v.id and f.version=v.version
   where a.member_id=target and v.id=(q->>'id')::uuid and v.version=(q->>'version')::integer and f.kind=q->>'kind'
    and v.status='published' and v.package_id=pkg and v.package_version=pv and (mask&(1<<(v.section-1)))<>0
    and (f.kind='practice' or a.release_solution));
 end if;
 return null;
end$$;
revoke all on function cp_excel_private.wb_file_json(cp_excel_private.workbook_files,boolean),
 cp_excel_private.wb_version_json(cp_excel_private.workbook_versions,boolean),cp_excel_private.wb_snapshot(),
 cp_excel_private.wb_uuid(jsonb),cp_excel_private.wb_int(jsonb,boolean),cp_excel_private.wb_file_target(jsonb),
 cp_excel_private.admin_workbook(jsonb),cp_excel_private.http_learner_workbook(text,text,jsonb)
 from public,anon,authenticated,authenticator,service_role,cp_excel_admission,cp_excel_delivery,cp_excel_admin;
grant execute on function cp_excel_private.admin_workbook(jsonb) to cp_excel_admin;
grant execute on function cp_excel_private.http_learner_workbook(text,text,jsonb) to cp_excel_delivery;
