-- EA-5R6D additive private catalog; install only through the guarded review packet.
-- Existing lesson engines, membership and learning records are not modified.
create function cp_excel_private.content_target(n integer,lesson text) returns boolean
language sql immutable strict set search_path=pg_catalog as $$
 select n between 1 and 7 and (lesson='' or lesson=any(case n
 when 1 then array['Section_1_Study.html'] when 2 then array['Section_2_Study.html']
 when 3 then array['Section_3_Study.html'] when 4 then array['Section_4_Study.html']
 when 5 then array['Section_5_Study.html','Section_5_Conditional_Formatting.html','Section_5_Lookups.html']
 when 6 then array['Section_6_Study.html','Section_6_PivotTables.html','Section_6_Charts.html']
 when 7 then array['Section_7_Study.html','Section_7_Transform.html','Section_7_Combine.html','Section_7_Refresh.html']
 else array[]::text[] end))
$$;
create function cp_excel_private.content_text(v jsonb,max_len integer,allow_empty boolean) returns boolean
language sql immutable set search_path=pg_catalog as $$
 select coalesce(jsonb_typeof(v)='string' and char_length(v#>>'{}')<=max_len and
 (allow_empty or length(btrim(v#>>'{}',E' \n\t\r'))>0) and
 regexp_replace(v#>>'{}',E'[\n\t]','','g')!~'[[:cntrl:]]',false)
$$;
create function cp_excel_private.content_keys(v jsonb,fields text[]) returns boolean
language plpgsql immutable set search_path=pg_catalog as $$
begin
 if jsonb_typeof(v) is distinct from 'object' then return false; end if;
 return v ?& fields and v-fields='{}'::jsonb;
end$$;
create function cp_excel_private.content_blocks(k text,blocks jsonb) returns boolean
language plpgsql immutable set search_path=pg_catalog as $$
declare b jsonb; c jsonb; row_data jsonb; width integer; has_table boolean:=false; has_question boolean:=false; s text;
begin
 if k is null or k not in ('explanation','example','dataset','guided','assignment','quiz','solution')
  or jsonb_typeof(blocks) is distinct from 'array' or octet_length(blocks::text)>3200 then return false; end if;
 if jsonb_array_length(blocks) not between 1 and 12 then return false; end if;
 for b in select value from jsonb_array_elements(blocks) loop
  if jsonb_typeof(b) is distinct from 'object' then return false; end if;
  case b->>'kind'
  when 'paragraph' then
   if not cp_excel_private.content_keys(b,array['kind','text']) or not cp_excel_private.content_text(b->'text',1200,false) then return false; end if;
  when 'formula' then
   if not cp_excel_private.content_keys(b,array['kind','text']) or not cp_excel_private.content_text(b->'text',300,false)
    or left(b->>'text',1)<>'=' or (b->>'text')~'[[:cntrl:]]' then return false; end if;
  when 'table' then
   has_table:=true;
   if not cp_excel_private.content_keys(b,array['kind','headers','rows']) or jsonb_typeof(b->'headers') is distinct from 'array' or jsonb_typeof(b->'rows') is distinct from 'array' then return false; end if;
   width:=jsonb_array_length(b->'headers');
   if width not between 1 and 8 or jsonb_array_length(b->'rows') not between 1 and 16 then return false; end if;
   if (select count(distinct value) from jsonb_array_elements(b->'headers'))<>width then return false; end if;
   for c in select value from jsonb_array_elements(b->'headers') loop
    if not cp_excel_private.content_text(c,60,false) or (c#>>'{}')~'[[:cntrl:]]' then return false; end if;
   end loop;
   for row_data in select value from jsonb_array_elements(b->'rows') loop
    if jsonb_typeof(row_data) is distinct from 'array' then return false; end if;
    if jsonb_array_length(row_data)<>width then return false; end if;
    for c in select value from jsonb_array_elements(row_data) loop
     if jsonb_typeof(c)='number' then
      if abs((c#>>'{}')::numeric)>1000000000000 then return false; end if;
     elsif not cp_excel_private.content_text(c,160,true) or (c#>>'{}')~'[[:cntrl:]]' then return false; end if;
    end loop;
   end loop;
  when 'question' then
   has_question:=true;
   if k<>'quiz' or not cp_excel_private.content_keys(b,array['kind','prompt','choices','answer','explanation']) or
    not cp_excel_private.content_text(b->'prompt',600,false) or not cp_excel_private.content_text(b->'explanation',600,false) or
    jsonb_typeof(b->'choices') is distinct from 'array' or jsonb_typeof(b->'answer') is distinct from 'number' or (b->>'answer')!~'^[0-5]$' then return false; end if;
   width:=jsonb_array_length(b->'choices');
   if width not between 2 and 6 or (b->>'answer')::integer>=width or
    (select count(distinct value) from jsonb_array_elements(b->'choices'))<>width then return false; end if;
   for c in select value from jsonb_array_elements(b->'choices') loop
    if not cp_excel_private.content_text(c,200,false) then return false; end if;
   end loop;
  else return false;
  end case;
 end loop;
 return (k<>'dataset' or has_table) and (k<>'quiz' or has_question);
end$$;

create table cp_excel_private.content_versions(
 id uuid not null, version integer not null check(version>0), revision integer not null check(revision>0),
 status text not null check(status in ('draft','published','archived')),
 section integer not null, lesson text not null,
 package_id uuid, package_version integer,
 kind text not null, title text not null, blocks jsonb not null,
 primary key(id,version),
 foreign key(package_id,package_version) references cp_excel_private.package_versions(id,version) match full,
 check(cp_excel_private.content_target(section,lesson)),
 check(cp_excel_private.content_text(to_jsonb(title),100,false) and title=btrim(title) and title!~'[[:cntrl:]]'),
 check(cp_excel_private.content_blocks(kind,blocks))
);
create unique index content_one_published on cp_excel_private.content_versions(id) where status='published';
create unique index content_one_draft on cp_excel_private.content_versions(id) where status='draft';
alter table cp_excel_private.content_versions enable row level security;
revoke all on cp_excel_private.content_versions from public,anon,authenticated,authenticator,service_role,cp_excel_admission,cp_excel_delivery,cp_excel_admin;
-- Only the reviewed internal routines produce records. Quiz keys stay in the
-- private admin catalog, never in learner HTML or the delivery RPC result.
create function cp_excel_private.content_record(v cp_excel_private.content_versions,learner boolean) returns jsonb
language sql stable set search_path=pg_catalog as $$
 select jsonb_build_object('id',v.id,'version',v.version,'revision',v.revision,'status',v.status,
 'section',v.section,'lesson',v.lesson,'packageId',coalesce(v.package_id::text,''),'packageVersion',coalesce(v.package_version,0),
 'kind',v.kind,'title',v.title,'blocks',case when learner then
 (select jsonb_agg(case when b->>'kind'='question' then b-array['answer','explanation'] else b end order by n)
 from jsonb_array_elements(v.blocks) with ordinality as z(b,n)) else v.blocks end)
$$;
create function cp_excel_private.content_snapshot() returns jsonb
language sql volatile security definer set search_path=pg_catalog as $$
 select coalesce(jsonb_agg(cp_excel_private.content_record(v,false) order by v.title,v.id,v.version desc),'[]'::jsonb)
 from cp_excel_private.content_versions v
$$;
create function cp_excel_private.content_save(d jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare target uuid; ver integer; expected integer; n integer; pv integer; pkg uuid; selected cp_excel_private.content_versions%rowtype; saved cp_excel_private.content_versions%rowtype;
begin
 if not cp_excel_private.content_keys(d,array['op','id','version','expected','section','lesson','packageId','packageVersion','kind','title','blocks'])
  or octet_length(d::text)>4300 or jsonb_typeof(d->'op') is distinct from 'string' or jsonb_typeof(d->'id') is distinct from 'string' or
  jsonb_typeof(d->'version') is distinct from 'number' or (d->>'version')!~'^[0-9]{1,10}$' or
  jsonb_typeof(d->'expected') is distinct from 'number' or (d->>'expected')!~'^[0-9]{1,10}$' or
  jsonb_typeof(d->'section') is distinct from 'number' or (d->>'section')!~'^[1-7]$' or
  jsonb_typeof(d->'lesson') is distinct from 'string' or jsonb_typeof(d->'packageId') is distinct from 'string' or
  jsonb_typeof(d->'packageVersion') is distinct from 'number' or (d->>'packageVersion')!~'^[0-9]{1,10}$' or
  jsonb_typeof(d->'kind') is distinct from 'string' or not cp_excel_private.content_text(d->'title',100,false) or
  not cp_excel_private.content_blocks(d->>'kind',d->'blocks') then
  raise exception 'Invalid content fields' using errcode='22023';
 end if;
 ver:=(d->>'version')::integer;expected:=(d->>'expected')::integer;n:=(d->>'section')::integer;pv:=(d->>'packageVersion')::integer;
 if not cp_excel_private.content_target(n,d->>'lesson') then raise exception 'Invalid lesson' using errcode='22023'; end if;
 if d->>'packageId'='' and pv=0 then pkg:=null;pv:=null;
 elsif pv>0 and (d->>'packageId')~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' then
  pkg:=(d->>'packageId')::uuid;
  perform 1 from cp_excel_private.package_versions where id=pkg and version=pv;
  if not found then raise exception 'Unknown package version' using errcode='22023'; end if;
 else raise exception 'Invalid audience' using errcode='22023'; end if;
 lock table cp_excel_private.content_versions in share row exclusive mode;
 if d->>'op'='new' and d->>'id'='' and ver=0 and expected=0 then
  target:=gen_random_uuid();ver:=1;
 elsif d->>'op' in ('edit','revise') and (d->>'id')~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' and ver>0 and expected>0 then
  target:=(d->>'id')::uuid;
  select * into selected from cp_excel_private.content_versions where id=target and version=ver and revision=expected;
  if not found or selected.section<>n or selected.lesson<>d->>'lesson' or selected.package_id is distinct from pkg or
   selected.package_version is distinct from pv or selected.kind<>d->>'kind' then raise exception 'Content identity or revision conflict' using errcode='40001'; end if;
  if d->>'op'='edit' then
   if selected.status<>'draft' then raise exception 'Published content is immutable' using errcode='40001'; end if;
   update cp_excel_private.content_versions set title=d->>'title',blocks=d->'blocks',revision=revision+1 where id=target and version=ver returning * into saved;
   return cp_excel_private.content_record(saved,false);
  end if;
  if selected.status='draft' or exists(select 1 from cp_excel_private.content_versions where id=target and (version>ver or status='draft')) then
   raise exception 'Create revisions from the latest non-draft version' using errcode='40001';
  end if;
  ver:=ver+1;
 else raise exception 'Invalid content operation' using errcode='22023'; end if;
 if (select count(*) from cp_excel_private.content_versions)>=120 then raise exception 'Content catalog limit' using errcode='22023'; end if;
 insert into cp_excel_private.content_versions(id,version,revision,status,section,lesson,package_id,package_version,kind,title,blocks)
 values(target,ver,1,'draft',n,d->>'lesson',pkg,pv,d->>'kind',d->>'title',d->'blocks') returning * into saved;
 return cp_excel_private.content_record(saved,false);
end$$;
create function cp_excel_private.content_transition(d jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare target uuid; ver integer; expected integer; current_version integer; selected cp_excel_private.content_versions%rowtype; saved cp_excel_private.content_versions%rowtype;
begin
 if not cp_excel_private.content_keys(d,array['op','id','version','expected','expectedCurrent']) or
  jsonb_typeof(d->'op') is distinct from 'string' or d->>'op' not in ('publish','archive','restore') or
  jsonb_typeof(d->'id') is distinct from 'string' or (d->>'id')!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' or
  jsonb_typeof(d->'version') is distinct from 'number' or (d->>'version')!~'^[1-9][0-9]{0,9}$' or
  jsonb_typeof(d->'expected') is distinct from 'number' or (d->>'expected')!~'^[1-9][0-9]{0,9}$' or
  jsonb_typeof(d->'expectedCurrent') is distinct from 'number' or (d->>'expectedCurrent')!~'^[0-9]{1,10}$' then
  raise exception 'Invalid content transition' using errcode='22023';
 end if;
 target:=(d->>'id')::uuid;ver:=(d->>'version')::integer;expected:=(d->>'expected')::integer;
 lock table cp_excel_private.content_versions in share row exclusive mode;
 select * into selected from cp_excel_private.content_versions where id=target and version=ver and revision=expected;
 if not found then raise exception 'Content revision conflict' using errcode='40001'; end if;
 select coalesce(max(version),0) into current_version from cp_excel_private.content_versions where id=target and status='published';
 if current_version<>(d->>'expectedCurrent')::integer then raise exception 'Current publication changed' using errcode='40001'; end if;
 if d->>'op'='archive' and selected.status='published' then
  update cp_excel_private.content_versions set status='archived',revision=revision+1 where id=target and version=ver returning * into saved;
 elsif (d->>'op'='publish' and selected.status='draft') or (d->>'op'='restore' and selected.status='archived') then
  update cp_excel_private.content_versions set status='archived',revision=revision+1 where id=target and status='published';
  update cp_excel_private.content_versions set status='published',revision=revision+1 where id=target and version=ver returning * into saved;
 else raise exception 'Content transition conflict' using errcode='40001'; end if;
 return cp_excel_private.content_record(saved,false);
end$$;
create function cp_excel_private.http_learner_content(b text,d text,n integer,target_lesson text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare access jsonb; result jsonb;
begin
 if not coalesce(cp_excel_private.content_target(n,target_lesson),false) or target_lesson='' then return null; end if;
 access:=cp_excel_private.http_learner_package(b,d);
 if access is null or coalesce((access->>'mask')::integer & (1<<(n-1)),0)=0 then return null; end if;
 select coalesce(jsonb_agg(cp_excel_private.content_record(v,true) order by v.kind,v.title,v.id),'[]'::jsonb) into result
 from cp_excel_private.content_versions v where v.status='published' and v.section=n and (v.lesson='' or v.lesson=target_lesson)
 and (v.package_id is null or v.package_id=(access->'package'->>'id')::uuid and v.package_version=(access->'package'->>'version')::integer);
 return result;
end$$;
revoke all on function cp_excel_private.content_target(integer,text),cp_excel_private.content_text(jsonb,integer,boolean),cp_excel_private.content_keys(jsonb,text[]),cp_excel_private.content_blocks(text,jsonb),cp_excel_private.content_record(cp_excel_private.content_versions,boolean),cp_excel_private.content_snapshot(),cp_excel_private.content_save(jsonb),cp_excel_private.content_transition(jsonb),cp_excel_private.http_learner_content(text,text,integer,text) from public,anon,authenticated,authenticator,service_role,cp_excel_admission,cp_excel_delivery,cp_excel_admin;
grant execute on function cp_excel_private.content_snapshot(),cp_excel_private.content_save(jsonb),cp_excel_private.content_transition(jsonb) to cp_excel_admin;
grant execute on function cp_excel_private.http_learner_content(text,text,integer,text) to cp_excel_delivery;
