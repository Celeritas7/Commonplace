-- Review-only additive upgrade; run only in the approved private namespace.
-- No existing table, role, personal record, curriculum or enrollment policy is replaced.
create table cp_excel_private.package_versions(
 id uuid not null,
 version integer not null check(version>0),
 title text not null check(length(title) between 1 and 100 and title=btrim(title) and title!~'[[:cntrl:]]'),
 description text not null check(length(description)<=300 and description=btrim(description) and description!~'[[:cntrl:]]'),
 templates text[] not null check(cardinality(templates)=7 and array_ndims(templates)=1
   and array_position(templates,null) is null and templates<@array['general-office','jp-ph-trade','ph-customer-quote','mechanical-engineering','monthly-expenses']::text[]),
 primary key(id,version)
);
create table cp_excel_private.package_assignments(
 member_id uuid primary key references cp_excel_private.members(id),
 package_id uuid not null,
 version integer not null,
 foreign key(package_id,version) references cp_excel_private.package_versions(id,version)
);
alter table cp_excel_private.package_versions enable row level security;
alter table cp_excel_private.package_assignments enable row level security;
revoke all on table cp_excel_private.package_versions,cp_excel_private.package_assignments from public,anon,authenticated,authenticator,service_role,cp_excel_admission,cp_excel_delivery,cp_excel_admin;
insert into cp_excel_private.package_versions values
 ('00000000-0000-4000-8000-000000000001',1,'General office','Reviewed general office examples',array_fill('general-office'::text,array[7])),
 ('00000000-0000-4000-8000-000000000002',1,'Japan–Philippines second-hand trading','Reviewed trading examples',array_fill('jp-ph-trade'::text,array[7])),
 ('00000000-0000-4000-8000-000000000003',1,'Philippines customer quotation','Reviewed quotation examples',array_fill('ph-customer-quote'::text,array[7])),
 ('00000000-0000-4000-8000-000000000004',1,'Mechanical engineering','Reviewed engineering examples',array_fill('mechanical-engineering'::text,array[7])),
 ('00000000-0000-4000-8000-000000000005',1,'Finance and expenses','Reviewed finance examples',array_fill('monthly-expenses'::text,array[7]));

create function cp_excel_private.package_snapshot() returns jsonb
language sql volatile security definer set search_path=pg_catalog as $$
 select jsonb_build_object('versions',coalesce((select jsonb_agg(to_jsonb(v) order by v.title,v.id,v.version desc) from cp_excel_private.package_versions v),'[]'::jsonb),
 'assignments',coalesce((select jsonb_agg(jsonb_build_object('id',a.member_id,'packageId',a.package_id,'version',a.version) order by a.member_id) from cp_excel_private.package_assignments a),'[]'::jsonb))
$$;

create function cp_excel_private.package_publish(target text,expected integer,new_title text,new_description text,template_csv text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare package uuid; latest integer; next_version integer; selected text[]; saved cp_excel_private.package_versions%rowtype;
begin
 if target is null or expected is null or new_title is null or new_description is null or template_csv is null
  or length(new_title) not between 1 and 100 or new_title<>btrim(new_title) or new_title~'[[:cntrl:]]'
  or length(new_description)>300 or new_description<>btrim(new_description) or new_description~'[[:cntrl:]]' or length(template_csv)>180 then
  raise exception 'Invalid package fields' using errcode='22023';
 end if;
 selected:=string_to_array(template_csv,',');
 if cardinality(selected)<>7 or not(selected<@array['general-office','jp-ph-trade','ph-customer-quote','mechanical-engineering','monthly-expenses']::text[]) then
  raise exception 'Invalid reviewed scenario' using errcode='22023';
 end if;
 -- Existing admin-session validation serializes admin mutations. This lock also
 -- prevents competing owner calls from issuing the same version.
 lock table cp_excel_private.package_versions in share row exclusive mode;
 if (select count(*) from cp_excel_private.package_versions)>=200 then raise exception 'Package catalog limit' using errcode='22023'; end if;
 if target='' and expected=0 then package:=gen_random_uuid();next_version:=1;
 else
  if target!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' then raise exception 'Invalid package ID' using errcode='22023'; end if;
  package:=target::uuid;
  select max(version) into latest from cp_excel_private.package_versions where id=package;
  if latest is null or latest<>expected then raise exception 'Package version conflict' using errcode='40001'; end if;
  next_version:=latest+1;
 end if;
 insert into cp_excel_private.package_versions values(package,next_version,new_title,new_description,selected) returning * into saved;
 return to_jsonb(saved);
end$$;

create function cp_excel_private.package_assign(target uuid,expected_revision integer,package uuid,selected_version integer) returns integer
language plpgsql security definer set search_path=pg_catalog as $$
declare next_revision integer;
begin
 perform 1 from cp_excel_private.package_versions v where v.id=package and v.version=selected_version;
 if not found then raise exception 'Package version unavailable' using errcode='22023'; end if;
 update cp_excel_private.members set revision=revision+1
  where id=target and revision=expected_revision and status in ('active','suspended')
  returning revision into next_revision;
 if not found then raise exception 'Learner revision conflict' using errcode='40001'; end if;
 insert into cp_excel_private.package_assignments(member_id,package_id,version) values(target,package,selected_version)
  on conflict(member_id) do update set package_id=excluded.package_id,version=excluded.version;
 delete from cp_excel_private.sessions where member_id=target;
 insert into cp_excel_private.events(member_id,action,revision) values(target,'package_assigned',next_revision);
 return next_revision;
end$$;

create function cp_excel_private.http_learner_package(b text,d text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare result jsonb;
begin
 if not cp_excel_private.flow_bound(b,d,'learner') then return null; end if;
 select jsonb_build_object('mask',g.mask,'package',to_jsonb(v)) into result
 from cp_excel_private.sessions s join cp_excel_private.members m on m.id=s.member_id
 join cp_excel_private.section_grants g on g.member_id=m.id
 left join cp_excel_private.package_assignments a on a.member_id=m.id
 join cp_excel_private.package_versions v on v.id=coalesce(a.package_id,'00000000-0000-4000-8000-000000000001'::uuid) and v.version=coalesce(a.version,1)
 where s.digest=d and s.expires_at>clock_timestamp() and m.status='active' and m.section='office.excel';
 return result;
end$$;
revoke all on function cp_excel_private.package_snapshot(),cp_excel_private.package_publish(text,integer,text,text,text),cp_excel_private.package_assign(uuid,integer,uuid,integer),cp_excel_private.http_learner_package(text,text) from public,anon,authenticated,authenticator,service_role,cp_excel_admission,cp_excel_delivery,cp_excel_admin;
grant execute on function cp_excel_private.package_snapshot(),cp_excel_private.package_publish(text,integer,text,text,text),cp_excel_private.package_assign(uuid,integer,uuid,integer) to cp_excel_admin;
grant execute on function cp_excel_private.http_learner_package(text,text) to cp_excel_delivery;
