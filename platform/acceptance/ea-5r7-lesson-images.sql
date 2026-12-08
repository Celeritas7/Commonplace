-- Step 3 review-only: retained version-specific private raster images.
create table cp_excel_private.lesson_images(
 id uuid primary key, content_id uuid not null, version integer not null,
 filename text not null check(filename~'^[A-Za-z0-9][A-Za-z0-9 ._-]{0,119}\.(png|jpg|jpeg)$'),
 mime text not null check((mime='image/png' and filename~'\.png$') or (mime='image/jpeg' and filename~'\.(jpg|jpeg)$')),
 data bytea not null check(octet_length(data) between 1 and 1048576),
 sha256 text not null check(sha256~'^[a-f0-9]{64}$' and sha256=encode(pg_catalog.sha256(data),'hex')),
 alt text not null check(length(alt) between 1 and 200 and alt=btrim(alt) and alt!~'[[:cntrl:]]'),
 caption text not null check(length(caption)<=300 and caption=btrim(caption) and caption!~'[[:cntrl:]]'),
 retired boolean not null default false,
 foreign key(content_id,version) references cp_excel_private.content_versions(id,version)
);
create index lesson_images_content_idx on cp_excel_private.lesson_images(content_id,version);
alter table cp_excel_private.lesson_images enable row level security;
revoke all on cp_excel_private.lesson_images from public,anon,authenticated,authenticator,service_role,cp_excel_admission,cp_excel_delivery,cp_excel_admin;

create function cp_excel_private.lesson_image_record(x cp_excel_private.lesson_images) returns jsonb
language sql stable set search_path=pg_catalog as $$
 select jsonb_build_object('id',x.id,'contentId',x.content_id,'version',x.version,'filename',x.filename,
 'mime',x.mime,'bytes',octet_length(x.data),'sha256',x.sha256,'alt',x.alt,'caption',x.caption,'retired',x.retired)
$$;
create function cp_excel_private.lesson_image_file(x cp_excel_private.lesson_images) returns jsonb
language sql stable set search_path=pg_catalog as $$
 select cp_excel_private.lesson_image_record(x)||jsonb_build_object('data',replace(encode(x.data,'base64'),chr(10),''))
$$;
-- Signed admin dispatch validates the session in the same transaction.
create function cp_excel_private.admin_lesson_image(q jsonb) returns jsonb
language plpgsql set search_path=pg_catalog as $$
declare x cp_excel_private.lesson_images%rowtype; v cp_excel_private.content_versions%rowtype;
 target uuid; ver integer; expected integer; raw bytea; image_id uuid;
begin
 if cp_excel_private.content_keys(q,array['op']) and q->>'op'='list' then
  return jsonb_build_object('records',coalesce((select jsonb_agg(cp_excel_private.lesson_image_record(i) order by i.content_id,i.version,i.id) from cp_excel_private.lesson_images i),'[]'::jsonb),
   'usedBytes',coalesce((select sum(octet_length(data)) from cp_excel_private.lesson_images),0),'limitBytes',8388608,'maxRecords',100,'fileLimit',1048576,'perVersion',6);
 end if;
 if not cp_excel_private.wb_uuid(q->'id') then raise exception 'Invalid image identity' using errcode='22023';end if;
 image_id:=(q->>'id')::uuid;
 if q->>'op'='file' and cp_excel_private.content_keys(q,array['op','id']) then
  select * into x from cp_excel_private.lesson_images where id=image_id;
  if not found then return null;end if;
  return cp_excel_private.lesson_image_file(x);
 end if;
 if not cp_excel_private.wb_uuid(q->'contentId') or not cp_excel_private.wb_int(q->'version',false) or not cp_excel_private.wb_int(q->'expected',false)
 then raise exception 'Invalid content revision' using errcode='22023';end if;
 target:=(q->>'contentId')::uuid;ver:=(q->>'version')::integer;expected:=(q->>'expected')::integer;
 -- Match content save/publication's lock order. Never change a published or
 -- archived version, including its attachments.
 lock table cp_excel_private.content_versions in share row exclusive mode;
 select * into v from cp_excel_private.content_versions where id=target and version=ver and revision=expected and status='draft' for update;
 if not found then raise exception 'Image draft revision conflict' using errcode='40001';end if;
 lock table cp_excel_private.lesson_images in share row exclusive mode;
 if q->>'op'='put' and cp_excel_private.content_keys(q,array['op','id','contentId','version','expected','filename','mime','bytes','sha256','alt','caption','data']) then
  if jsonb_typeof(q->'filename') is distinct from 'string' or (q->>'filename')!~'^[A-Za-z0-9][A-Za-z0-9 ._-]{0,119}\.(png|jpg|jpeg)$'
   or jsonb_typeof(q->'mime') is distinct from 'string' or not ((q->>'mime'='image/png' and (q->>'filename')~'\.png$') or (q->>'mime'='image/jpeg' and (q->>'filename')~'\.(jpg|jpeg)$'))
   or not cp_excel_private.wb_int(q->'bytes',false) or (q->>'bytes')::integer>1048576
   or jsonb_typeof(q->'sha256') is distinct from 'string' or (q->>'sha256')!~'^[a-f0-9]{64}$'
   or jsonb_typeof(q->'alt') is distinct from 'string' or length(q->>'alt') not between 1 and 200 or btrim(q->>'alt')<>q->>'alt' or (q->>'alt')~'[[:cntrl:]]'
   or jsonb_typeof(q->'caption') is distinct from 'string' or length(q->>'caption')>300 or btrim(q->>'caption')<>q->>'caption' or (q->>'caption')~'[[:cntrl:]]'
   or jsonb_typeof(q->'data') is distinct from 'string' or length(q->>'data')>1398104 or (q->>'data')!~'^[A-Za-z0-9+/]+={0,2}$'
  then raise exception 'Invalid image receipt' using errcode='22023';end if;
  raw:=decode(q->>'data','base64');
  if octet_length(raw)<>(q->>'bytes')::integer or encode(sha256(raw),'hex')<>q->>'sha256' or replace(encode(raw,'base64'),chr(10),'')<>q->>'data'
   or (q->>'mime'='image/png' and substring(raw from 1 for 8)<>decode('89504e470d0a1a0a','hex'))
   or (q->>'mime'='image/jpeg' and (substring(raw from 1 for 2)<>decode('ffd8','hex') or substring(raw from greatest(octet_length(raw)-1,1))<>decode('ffd9','hex')))
  then raise exception 'Image integrity mismatch' using errcode='22023';end if;
  if (select count(*) from cp_excel_private.lesson_images)>=100 or
   (select coalesce(sum(octet_length(data)),0) from cp_excel_private.lesson_images)+octet_length(raw)>8388608 or
   (select count(*) from cp_excel_private.lesson_images where content_id=target and version=ver and not retired)>=6
  then raise exception 'Image retention limit; no records removed' using errcode='22023';end if;
  insert into cp_excel_private.lesson_images(id,content_id,version,filename,mime,data,sha256,alt,caption)
   values(image_id,target,ver,q->>'filename',q->>'mime',raw,q->>'sha256',q->>'alt',q->>'caption') returning * into x;
 elsif q->>'op'='retire' and cp_excel_private.content_keys(q,array['op','id','contentId','version','expected']) then
  update cp_excel_private.lesson_images set retired=true where id=image_id and content_id=target and version=ver and not retired returning * into x;
  if not found then raise exception 'Image removal conflict' using errcode='40001';end if;
 else raise exception 'Invalid image operation' using errcode='22023';end if;
 update cp_excel_private.content_versions set revision=revision+1 where id=target and version=ver returning * into v;
 return jsonb_build_object('image',cp_excel_private.lesson_image_record(x),'revision',v.revision);
end$$;

-- Session identity, grant mask, package/version and current published content
-- are checked in the transaction returning metadata or bytes.
create function cp_excel_private.http_learner_lesson_image(b text,d text,q jsonb) returns jsonb
language plpgsql set search_path=pg_catalog as $$
declare ident jsonb; pkg uuid; pv integer; mask integer; n integer; target_lesson text; x cp_excel_private.lesson_images%rowtype;
begin
 ident:=cp_excel_private.performance_identity(b,d);
 if ident is null then return null;end if;
 pkg:=(ident->>'packageId')::uuid;pv:=(ident->>'packageVersion')::integer;mask:=(ident->>'mask')::integer;
 if q->>'op'='list' and cp_excel_private.content_keys(q,array['op','section','lesson']) and cp_excel_private.wb_int(q->'section',false) and jsonb_typeof(q->'lesson')='string' then
  n:=(q->>'section')::integer;target_lesson:=q->>'lesson';
  if n>7 or target_lesson='' or not cp_excel_private.content_target(n,target_lesson) or (mask&(1<<(n-1)))=0 then return null;end if;
  return coalesce((select jsonb_agg(cp_excel_private.lesson_image_record(i) order by i.content_id,i.version,i.id)
   from cp_excel_private.lesson_images i join cp_excel_private.content_versions v on v.id=i.content_id and v.version=i.version
   where not i.retired and v.status='published' and v.section=n and (v.lesson='' or v.lesson=target_lesson)
    and (v.package_id is null or v.package_id=pkg and v.package_version=pv)),'[]'::jsonb);
 end if;
 if q->>'op'='file' and cp_excel_private.content_keys(q,array['op','id']) and cp_excel_private.wb_uuid(q->'id') then
  select i.* into x from cp_excel_private.lesson_images i join cp_excel_private.content_versions v on v.id=i.content_id and v.version=i.version
   where i.id=(q->>'id')::uuid and not i.retired and v.status='published' and (mask&(1<<(v.section-1)))<>0
    and (v.package_id is null or v.package_id=pkg and v.package_version=pv);
  if not found then return null;end if;
  return cp_excel_private.lesson_image_file(x);
 end if;
 return null;
end$$;
revoke all on function cp_excel_private.lesson_image_record(cp_excel_private.lesson_images),cp_excel_private.lesson_image_file(cp_excel_private.lesson_images),
 cp_excel_private.admin_lesson_image(jsonb),cp_excel_private.http_learner_lesson_image(text,text,jsonb)
 from public,anon,authenticated,authenticator,service_role,cp_excel_admission,cp_excel_delivery,cp_excel_admin;
