-- R4-4 REVIEW CANDIDATE ONLY. This file is deliberately outside migrations and
-- is not installed by any application, release packager, or hosted workflow.
-- Install only into a disposable fixture together with the reviewed JS gateway.
--
-- The service gateway verifies the caller with Auth.getUser(), verifies the
-- complete event with the existing JS codecs, and derives these arguments. A
-- browser-provided "verified" flag/seal is never sufficient. PostgreSQL retains
-- the exact verified canonical JSON as TEXT: jsonb::text is not the v1 JS codec
-- (numbers, UTF-16 ordering, NUL escapes and lone surrogates differ). The SQL
-- layer independently checks authority, exact published target, byte bounds and
-- SHA-256. Only service_role may invoke these two public functions; it has no
-- direct table rights. There is no browser journal mutation or read RPC.
begin;

create table cp_private.learning_record_streams (
 owner_id uuid not null references auth.users(id),
 material_id uuid not null references public.cp_material_versions(id),
 namespace text not null check(namespace ~ '^[a-z0-9-]{1,80}$'),
 last_cursor bigint not null default 0 check(last_cursor >= 0),
 primary key(owner_id,material_id)
);
create table cp_private.learning_record_events (
 owner_id uuid not null references auth.users(id),
 event_id uuid not null,
 namespace text not null check(namespace ~ '^[a-z0-9-]{1,80}$'),
 material_id uuid not null references public.cp_material_versions(id),
 target jsonb not null,
 kind text not null check(kind='attempt'),
 source_type text not null check(source_type in ('native-formula','legacy-assigned-calculation')),
 digest text not null check(digest ~ '^lr1:sha256:[0-9a-f]{64}$'),
 canonical_record text not null check(octet_length(canonical_record) between 1 and 32768),
 cursor bigint not null check(cursor > 0),
 accepted_at text not null,
 primary key(owner_id,event_id),
 unique(owner_id,material_id,cursor),
 foreign key(owner_id,material_id) references cp_private.learning_record_streams(owner_id,material_id)
);
create table cp_private.learning_record_receipts (
 owner_id uuid not null,
 event_id uuid not null,
 receipt jsonb not null,
 primary key(owner_id,event_id),
 foreign key(owner_id,event_id) references cp_private.learning_record_events(owner_id,event_id)
);
alter table cp_private.learning_record_streams enable row level security;
alter table cp_private.learning_record_events enable row level security;
alter table cp_private.learning_record_receipts enable row level security;
revoke all on cp_private.learning_record_streams,cp_private.learning_record_events,
 cp_private.learning_record_receipts from public,anon,authenticated,service_role;

-- Explicit-owner helper is private and is used only with an Auth-verified owner
-- supplied by the service gateway. It mirrors current U8 material authorization;
-- editable user metadata, imported scope claims and offline leases grant nothing.
-- VOLATILE ensures these reads use a fresh command snapshot after a lock wait.
create function cp_private.learning_authorized_material(p_owner uuid,p_target uuid)
returns public.cp_material_versions language plpgsql volatile security definer set search_path='' as $$
declare member public.cp_memberships; material public.cp_material_versions;
begin
 select * into member from public.cp_memberships where user_id=p_owner and status='active';
 if not found or not exists(select 1 from public.cp_sections where id='office.excel' and kind='section')
  or (member.role<>'administrator' and not exists(select 1 from public.cp_section_grants
      where user_id=p_owner and section_id='office.excel' and decision='allow'))
 then raise exception 'assigned study unavailable' using errcode='42501'; end if;
 select v.* into material from public.cp_material_versions v join public.cp_materials m on m.id=v.material_id
  where v.id=p_target and v.state='published' and m.section_id='office.excel'
   and v.payload->>'section_id'='office.excel';
 if not found then raise exception 'assigned study unavailable' using errcode='42501'; end if;
 if member.role<>'administrator' and (
  exists(select 1 from public.cp_material_assignments a where a.version_id=p_target and a.learner_id=p_owner and a.decision='deny')
  or not exists(select 1 from public.cp_material_assignments a where a.version_id=p_target and a.decision='allow'
   and (a.learner_id=p_owner or exists(select 1 from public.cp_profile_group_members g where g.group_id=a.group_id and g.user_id=p_owner))
   and (material.payload->>'material_type'<>'answer_sheet' or a.answers_released)))
 then raise exception 'assigned study unavailable' using errcode='42501'; end if;
 return material;
end; $$;

create function cp_private.learning_exact_target(p_material public.cp_material_versions)
returns jsonb language plpgsql immutable set search_path='' as $$
declare bundle jsonb:=p_material.payload->'content'->'bundle'; activity jsonb; tuple text; ref_name text; ref_version numeric;
begin
 if p_material.payload->'content'->>'format' is distinct from 'bundle'
  or jsonb_typeof(bundle->'lesson'->'activities') is distinct from 'array'
  or jsonb_typeof(bundle->'dataset'->'rows') is distinct from 'array'
  or jsonb_typeof(bundle->'dataset'->'columns') is distinct from 'array'
 then raise exception 'unsupported assigned material' using errcode='22023'; end if;
 if (select count(*) from jsonb_array_elements(bundle->'lesson'->'activities') a where a->>'type'='sum-column')<>1
  or jsonb_array_length(bundle->'dataset'->'rows')<>3
  or jsonb_array_length(bundle->'dataset'->'columns')<>2
  or bundle->'dataset'->'columns'->0->>'type' is distinct from 'text'
  or bundle->'dataset'->'columns'->1->>'type' is distinct from 'number'
 then raise exception 'unsupported assigned material' using errcode='22023'; end if;
 select a into activity from jsonb_array_elements(bundle->'lesson'->'activities') a where a->>'type'='sum-column';
 if activity->>'column_key' is distinct from bundle->'dataset'->'columns'->1->>'key'
 then raise exception 'unsupported assigned material' using errcode='22023'; end if;
 foreach ref_name in array array['lesson','concept','scenario','dataset'] loop
  if jsonb_typeof(bundle->ref_name->'id') is distinct from 'string'
   or coalesce(bundle->ref_name->>'id','') !~ '^[a-z][a-z0-9.-]{0,99}$'
   or jsonb_typeof(bundle->ref_name->'version') is distinct from 'number'
  then raise exception 'unsupported assigned material' using errcode='22023'; end if;
  ref_version:=(bundle->ref_name->>'version')::numeric;
  if ref_version<1 or ref_version>9007199254740991 or ref_version<>trunc(ref_version)
  then raise exception 'unsupported assigned material' using errcode='22023'; end if;
 end loop;
 if coalesce(activity->>'id','') !~ '^[a-z][a-z0-9.-]{0,99}$'
 then raise exception 'unsupported assigned material' using errcode='22023'; end if;
 -- Every member of this identity tuple is an ASCII ID or a safe integral
 -- content version. Cast versions to bigint: JSONB preserves 1.0 while JS
 -- JSON.stringify uses 1. Removing separator spaces is then exact JS JSON.
 tuple:=replace(jsonb_build_array('cp-content-v1','office.excel','material.'||p_material.id::text,1,
  bundle->'lesson'->>'id',(bundle->'lesson'->>'version')::numeric::bigint,
  bundle->'concept'->>'id',(bundle->'concept'->>'version')::numeric::bigint,
  bundle->'scenario'->>'id',(bundle->'scenario'->>'version')::numeric::bigint,
  bundle->'dataset'->>'id',(bundle->'dataset'->>'version')::numeric::bigint,activity->>'id')::text,', ', ',');
 return jsonb_build_object('material_id',p_material.id::text,'material_version',p_material.version,
  'assignment_ref',jsonb_build_object('id','material.'||p_material.id::text,'version',1),
  'lesson_ref',jsonb_build_object('id',bundle->'lesson'->'id','version',(bundle->'lesson'->>'version')::numeric::bigint),
  'concept_ref',jsonb_build_object('id',bundle->'concept'->'id','version',(bundle->'concept'->>'version')::numeric::bigint),
  'scenario_ref',jsonb_build_object('id',bundle->'scenario'->'id','version',(bundle->'scenario'->>'version')::numeric::bigint),
  'dataset_ref',jsonb_build_object('id',bundle->'dataset'->'id','version',(bundle->'dataset'->>'version')::numeric::bigint),
  'activity_id',activity->'id','progress_identity',case when length(tuple)<=160 then tuple
   else 'cp-content-v1:sha256:'||encode(sha256(convert_to(tuple,'UTF8')),'hex') end);
end; $$;

create function cp_private.learning_authorization(p_owner uuid,p_namespace text,p_material public.cp_material_versions)
returns jsonb language sql volatile set search_path='' as $$
 select jsonb_build_object('version',1,'namespace',p_namespace,'owner_id',p_owner::text,'material_id',p_material.id::text,
  'revision','lr4:sha256:'||encode(sha256(convert_to(jsonb_build_array(p_owner::text,p_namespace,
   m.access_revision::text,coalesce(p.revision,0)::text,p_material.id::text,p_material.revision::text)::text,'UTF8')),'hex'))
 from public.cp_memberships m left join public.cp_learning_profiles p on p.user_id=m.user_id where m.user_id=p_owner;
$$;

create function cp_private.learning_page_bytes(p_page jsonb) returns jsonb
language plpgsql immutable set search_path='' as $$
declare result jsonb:=p_page; bytes integer;
begin
 -- Fixed point includes the byte-count field itself. The gateway recomputes
 -- its final compact JSON size; this SQL representation is a safe upper bound.
 for i in 1..8 loop
  bytes:=octet_length(result::text);
  if result->>'bytes'=bytes::text then return result; end if;
  result:=jsonb_set(result,'{bytes}',to_jsonb(bytes));
 end loop;
 raise exception 'page encoding failed';
end; $$;

create function public.cp_service_learning_append(authenticated_owner uuid,expected_owner uuid,
 namespace text,target uuid,entries jsonb) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
<<append_state>>
declare material public.cp_material_versions; exact_target jsonb; current_authorization jsonb; item jsonb;
 results jsonb:='[]'; id uuid; request_digest text; body text; old cp_private.learning_record_events;
 receipt jsonb; previous_cursor bigint; next_cursor bigint; accepted_at text; stream_namespace text; reason text;
begin
 -- The same explicit predicate used by immutable U9 mutators. Holding this
 -- row lock through transaction commit serializes grant/publication changes.
 update cp_private.mutation_lock m set revision=m.revision+1 where m.id=true;
 if authenticated_owner is null or expected_owner is distinct from authenticated_owner
 then raise exception 'account changed' using errcode='42501'; end if;
 if namespace is null or namespace !~ '^[a-z0-9-]{1,80}$'
 then raise exception 'invalid namespace' using errcode='22023'; end if;
 material:=cp_private.learning_authorized_material(authenticated_owner,target);
 exact_target:=cp_private.learning_exact_target(material);
 current_authorization:=cp_private.learning_authorization(authenticated_owner,namespace,material);
 if jsonb_typeof(entries) is distinct from 'array'
 then raise exception 'invalid append batch' using errcode='22023'; end if;
 -- [] is an internal gateway authorization handshake, never a public batch.
 if jsonb_array_length(entries)>16 or octet_length(entries::text)>524288
 then raise exception 'append batch exceeds bound' using errcode='22023'; end if;
 for item in select value from jsonb_array_elements(entries) loop
  id:=null;request_digest:=item->>'digest';receipt:=null;reason:=null;
  begin
   if jsonb_typeof(item) is distinct from 'object'
   then raise exception 'invalid_event' using errcode='22023'; end if;
   if (select count(*) from jsonb_object_keys(item))<>6 or not(item ?& array['event_id','digest','canonical_record','target','kind','source_type'])
    or coalesce(item->>'event_id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
    or jsonb_typeof(item->'canonical_record') is distinct from 'string'
    or coalesce(request_digest,'') !~ '^lr1:sha256:[0-9a-f]{64}$'
   then raise exception 'invalid_event' using errcode='22023'; end if;
   id:=(item->>'event_id')::uuid;body:=item->>'canonical_record';
   if octet_length(body) not between 1 and 32768
   then raise exception 'event_too_large' using errcode='22023'; end if;
   if request_digest is distinct from 'lr1:sha256:'||encode(sha256(convert_to(body,'UTF8')),'hex')
   then raise exception 'digest_mismatch' using errcode='22023'; end if;
   -- Authentication/current material authorization preceded even this durable
   -- retry lookup. A changed target or kind can never replace the old UUID.
   select * into old from cp_private.learning_record_events e where e.owner_id=authenticated_owner and e.event_id=id;
   if found then
    if old.namespace=namespace and old.material_id=target and old.target=item->'target'
      and old.kind=item->>'kind' and old.source_type=item->>'source_type'
      and old.digest=request_digest and old.canonical_record=body then
     select r.receipt into strict receipt from cp_private.learning_record_receipts r where r.owner_id=authenticated_owner and r.event_id=id;
     results:=results||jsonb_build_array(jsonb_build_object('event_id',id::text,'request_digest',request_digest,
      'status','replay','receipt',receipt,'existing',null,'reason',null));
    else
     results:=results||jsonb_build_array(jsonb_build_object('event_id',id::text,'request_digest',request_digest,
      'status','collision','receipt',null,'existing',jsonb_build_object('event_id',id::text,'digest',old.digest),'reason','identity_collision'));
    end if;
    continue;
   end if;
   if item->>'kind' is distinct from 'attempt' or coalesce(item->>'source_type','') not in ('native-formula','legacy-assigned-calculation')
   then raise exception 'unsupported_event' using errcode='22023'; end if;
   if item->'target' is distinct from exact_target
   then raise exception 'target_mismatch' using errcode='22023'; end if;
   insert into cp_private.learning_record_streams(owner_id,material_id,namespace)
    values(authenticated_owner,target,namespace) on conflict(owner_id,material_id) do nothing;
   select s.namespace,s.last_cursor into stream_namespace,previous_cursor from cp_private.learning_record_streams s
    where s.owner_id=authenticated_owner and s.material_id=target for update;
   if not found then raise exception 'journal_integrity_failure' using errcode='22023'; end if;
   if stream_namespace is distinct from namespace
   then raise exception 'namespace_mismatch' using errcode='22023'; end if;
   -- No sequence: this transactional counter is allocated with event+receipt
   -- and its row lock is retained until commit. A rolled-back item reuses it.
   update cp_private.learning_record_streams s set last_cursor=s.last_cursor+1
    where s.owner_id=authenticated_owner and s.material_id=target returning last_cursor into next_cursor;
   if not found or next_cursor is distinct from previous_cursor+1
   then raise exception 'journal_integrity_failure' using errcode='22023'; end if;
   accepted_at:=to_char(clock_timestamp() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
   receipt:=jsonb_build_object('version',1,'owner_id',authenticated_owner::text,'namespace',namespace,
    'material_id',target::text,'event_id',id::text,'kind',item->'kind','source_type',item->'source_type',
    'target',exact_target,'digest',request_digest,'cursor',next_cursor::text,'accepted_at',accepted_at);
   insert into cp_private.learning_record_events(owner_id,event_id,namespace,material_id,target,kind,source_type,digest,canonical_record,cursor,accepted_at)
    values(authenticated_owner,id,namespace,target,exact_target,item->>'kind',item->>'source_type',request_digest,body,next_cursor,accepted_at);
   if not found then raise exception 'journal_integrity_failure' using errcode='22023'; end if;
   insert into cp_private.learning_record_receipts(owner_id,event_id,receipt) values(authenticated_owner,id,receipt);
   -- INSERT success alone is insufficient: a trigger can silently suppress or
   -- alter a write. Read back the full postcondition before issuing acceptance.
   if not found or not exists(select 1 from cp_private.learning_record_events e
    join cp_private.learning_record_receipts r on r.owner_id=e.owner_id and r.event_id=e.event_id
    join cp_private.learning_record_streams s on s.owner_id=e.owner_id and s.material_id=e.material_id
    where e.owner_id=authenticated_owner and e.event_id=id and e.namespace=cp_service_learning_append.namespace
     and e.material_id=cp_service_learning_append.target and e.target=exact_target
     and e.kind=item->>'kind' and e.source_type=item->>'source_type' and e.digest=request_digest
     and e.canonical_record=body and e.cursor=next_cursor and e.accepted_at=append_state.accepted_at
     and r.receipt=append_state.receipt and s.namespace=cp_service_learning_append.namespace
     and s.last_cursor=next_cursor)
   then raise exception 'journal_integrity_failure' using errcode='22023'; end if;
   results:=results||jsonb_build_array(jsonb_build_object('event_id',id::text,'request_digest',request_digest,
    'status','accepted','receipt',receipt,'existing',null,'reason',null));
  exception when sqlstate '22023' then
   -- A savepoint rolls back the entire item, including counter/event writes.
   -- Other valid items in this bounded request can still receive receipts.
   get stacked diagnostics reason=MESSAGE_TEXT;
   if reason not in ('invalid_event','event_too_large','digest_mismatch','unsupported_event','target_mismatch','namespace_mismatch','journal_integrity_failure')
   then reason:='invalid_event'; end if;
   results:=results||jsonb_build_array(jsonb_build_object('event_id',coalesce(id::text,item->>'event_id'),'request_digest',request_digest,
    'status','rejected','receipt',null,'existing',null,'reason',reason));
  end;
 end loop;
 return jsonb_build_object('version',1,'owner_id',authenticated_owner::text,'namespace',namespace,
  'material_id',target::text,'authorization',current_authorization,'results',results);
end; $$;

create function public.cp_service_learning_read(authenticated_owner uuid,expected_owner uuid,
 namespace text,target uuid,expected_target jsonb,expected_authorization jsonb,after_cursor bigint,captured_upper bigint,
 row_limit integer,byte_limit integer) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare material public.cp_material_versions; current_authorization jsonb; last_cursor bigint; upper_cursor bigint;
 stream_namespace text; page jsonb; candidate jsonb; row_value record;
begin
 update cp_private.mutation_lock m set revision=m.revision+1 where m.id=true;
 if authenticated_owner is null or expected_owner is distinct from authenticated_owner
 then raise exception 'account changed' using errcode='42501'; end if;
 if namespace is null or namespace !~ '^[a-z0-9-]{1,80}$'
 then raise exception 'invalid namespace' using errcode='22023'; end if;
 material:=cp_private.learning_authorized_material(authenticated_owner,target);
 if expected_target is distinct from cp_private.learning_exact_target(material)
 then raise exception 'assigned target mismatch' using errcode='22023'; end if;
 current_authorization:=cp_private.learning_authorization(authenticated_owner,namespace,material);
 if after_cursor is null or after_cursor<0 or captured_upper<0
  or row_limit is null or row_limit not between 1 and 64
  or byte_limit is null or byte_limit not between 65536 and 524288
 then raise exception 'invalid read bounds' using errcode='22023'; end if;
 page:=jsonb_build_object('version',1,'owner_id',authenticated_owner::text,'namespace',namespace,'material_id',target::text,
  'status','page','authorization',current_authorization,'after',after_cursor::text,'upper',null,'next',after_cursor::text,
  'complete',false,'rows','[]'::jsonb,'bytes',0);
 if expected_authorization is not null and expected_authorization is distinct from current_authorization then
  return cp_private.learning_page_bytes(jsonb_set(page,'{status}','"authorization_changed"'));
 end if;
 if expected_authorization is null and (after_cursor<>0 or captured_upper is not null)
 then raise exception 'authorization required for checkpoint' using errcode='22023'; end if;
 select s.last_cursor,s.namespace into last_cursor,stream_namespace from cp_private.learning_record_streams s
  where s.owner_id=authenticated_owner and s.material_id=target;
 if stream_namespace is not null and stream_namespace is distinct from namespace
 then raise exception 'namespace mismatch' using errcode='42501'; end if;
 last_cursor:=coalesce(last_cursor,0);upper_cursor:=coalesce(captured_upper,last_cursor);
 if upper_cursor>last_cursor or after_cursor>upper_cursor
 then raise exception 'invalid read checkpoint' using errcode='22023'; end if;
 page:=jsonb_set(jsonb_set(page,'{upper}',to_jsonb(upper_cursor::text)),'{complete}',to_jsonb(after_cursor=upper_cursor));
 for row_value in select e.canonical_record,e.cursor,r.receipt from cp_private.learning_record_events e
  join cp_private.learning_record_receipts r on r.owner_id=e.owner_id and r.event_id=e.event_id
  where e.owner_id=authenticated_owner and e.material_id=cp_service_learning_read.target and e.cursor>after_cursor and e.cursor<=upper_cursor
  order by e.cursor limit row_limit loop
  candidate:=jsonb_set(jsonb_set(jsonb_set(page,'{rows}',(page->'rows')||jsonb_build_array(
   jsonb_build_object('canonical_record',row_value.canonical_record,'receipt',row_value.receipt))),
   '{next}',to_jsonb(row_value.cursor::text)),'{complete}',to_jsonb(row_value.cursor=upper_cursor));
  candidate:=cp_private.learning_page_bytes(candidate);
  if (candidate->>'bytes')::integer>byte_limit then
   if jsonb_array_length(page->'rows')=0 then raise exception 'page byte limit cannot hold one event' using errcode='22023'; end if;
   exit;
  end if;
  page:=candidate;
 end loop;
 if page->>'next'<>upper_cursor::text and jsonb_array_length(page->'rows')=0
 then raise exception 'journal stream integrity failure'; end if;
 return cp_private.learning_page_bytes(page);
end; $$;

revoke all on function cp_private.learning_authorized_material(uuid,uuid),
 cp_private.learning_exact_target(public.cp_material_versions),
 cp_private.learning_authorization(uuid,text,public.cp_material_versions),
 cp_private.learning_page_bytes(jsonb) from public,anon,authenticated,service_role;
revoke all on function public.cp_service_learning_append(uuid,uuid,text,uuid,jsonb),
 public.cp_service_learning_read(uuid,uuid,text,uuid,jsonb,jsonb,bigint,bigint,integer,integer)
 from public,anon,authenticated,service_role;
grant execute on function public.cp_service_learning_append(uuid,uuid,text,uuid,jsonb),
 public.cp_service_learning_read(uuid,uuid,text,uuid,jsonb,jsonb,bigint,bigint,integer,integer) to service_role;
commit;
