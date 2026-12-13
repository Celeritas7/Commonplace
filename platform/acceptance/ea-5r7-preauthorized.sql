-- Review-only additions in the existing private schema. No hosted execution.
-- Existing members, grants, assignments, sessions and learning records are not
-- rewritten at install time. Legacy pending approvals require explicit review.
create table cp_excel_private.access_policy(
 member_id uuid primary key references cp_excel_private.members(id),
 display_name text not null check(length(display_name)<=100 and display_name=btrim(display_name) and display_name!~'[[:cntrl:]]'),
 state text not null check(state in ('enabled','suspended','revoked')),
 mask integer not null check(mask between 0 and 127 and (state<>'enabled' or mask>0)),
 expires_at timestamptz,
 first_sign_in timestamptz,
 first_known boolean not null,
 check(first_known or first_sign_in is null)
);
create table cp_excel_private.access_history(
 member_id uuid not null references cp_excel_private.members(id),
 revision integer not null,
 action text not null,
 details jsonb not null,
 primary key(member_id,revision)
);
alter table cp_excel_private.access_policy enable row level security;
alter table cp_excel_private.access_history enable row level security;
revoke all on table cp_excel_private.access_policy,cp_excel_private.access_history from public,anon,authenticated,authenticator,service_role,cp_excel_admission,cp_excel_delivery,cp_excel_admin;

-- Only the authenticated, signed private dispatcher may call these owner-only
-- functions. The same transaction verifies the admin session, checks revision,
-- changes the grants/package, invalidates the session and records history.
create function cp_excel_private.manage_learner_access(q jsonb) returns jsonb
language plpgsql set search_path=pg_catalog as $$
declare
 m cp_excel_private.members%rowtype; p cp_excel_private.access_policy%rowtype;
 op text; target uuid; expected integer; mail text; label text; selection integer;
 pkg uuid; ver integer; expiry timestamptz; desired text; next_revision integer;
 known boolean; first_at timestamptz; event_name text; next_status text;
begin
 if jsonb_typeof(q) is distinct from 'object' then raise exception 'Invalid access command' using errcode='22023'; end if;
 op:=q->>'op';
 if op is null or op not in ('save','disable') or
  jsonb_typeof(q->'revision') is distinct from 'number' or (q->>'revision')!~'^[0-9]{1,10}$'
 then raise exception 'Invalid access command' using errcode='22023'; end if;
 expected:=(q->>'revision')::integer;
 if jsonb_typeof(q->'id')='string' and (q->>'id')~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' then
  target:=(q->>'id')::uuid;
 elsif jsonb_typeof(q->'id') is distinct from 'null' then
  raise exception 'Invalid learner ID' using errcode='22023';
 end if;
 if op='save' then
  if not (q ?& array['op','id','revision','email','displayName','mask','packageId','version','expiresAt'])
   or (q-array['op','id','revision','email','displayName','mask','packageId','version','expiresAt'])<>'{}'::jsonb
   or jsonb_typeof(q->'email') is distinct from 'string' or jsonb_typeof(q->'displayName') is distinct from 'string'
   or jsonb_typeof(q->'mask') is distinct from 'number' or (q->>'mask')!~'^[0-9]{1,3}$'
   or jsonb_typeof(q->'packageId') is distinct from 'string' or (q->>'packageId')!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'
   or jsonb_typeof(q->'version') is distinct from 'number' or (q->>'version')!~'^[0-9]{1,10}$'
  then raise exception 'Invalid grant fields' using errcode='22023'; end if;
  mail:=q->>'email';label:=q->>'displayName';selection:=(q->>'mask')::integer;pkg:=(q->>'packageId')::uuid;ver:=(q->>'version')::integer;
  if length(mail)>254 or mail<>lower(btrim(mail)) or mail!~'^[^@[:space:][:cntrl:]]+@[^@[:space:][:cntrl:]]+$'
   or length(label)>100 or label<>btrim(label) or label~'[[:cntrl:]]' or selection not between 1 and 127 or ver<1
  then raise exception 'Invalid grant fields' using errcode='22023'; end if;
  if jsonb_typeof(q->'expiresAt')='string' and (q->>'expiresAt')~'^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}\.[0-9]{3}Z$' then
   expiry:=(q->>'expiresAt')::timestamptz;
   if expiry<=clock_timestamp() then raise exception 'Choose a future expiration' using errcode='22023'; end if;
  elsif jsonb_typeof(q->'expiresAt') is distinct from 'null' then
   raise exception 'Invalid expiration' using errcode='22023';
  end if;
  perform 1 from cp_excel_private.package_versions v where v.id=pkg and v.version=ver;
  if not found then raise exception 'Package version unavailable' using errcode='22023'; end if;
  desired:='enabled';
 else
  if not (q ?& array['op','id','revision','state']) or (q-array['op','id','revision','state'])<>'{}'::jsonb
   or target is null or jsonb_typeof(q->'state') is distinct from 'string' or (q->>'state') not in ('suspended','revoked')
  then raise exception 'Invalid disable command' using errcode='22023'; end if;
  desired:=q->>'state';
 end if;
 if target is null then
  if op<>'save' or expected<>0 then raise exception 'Invalid new learner' using errcode='22023'; end if;
  -- Unique normalized email prevents duplicate rows; do not adopt an
  -- existing identity, even after a lost response. Reload and edit it.
  insert into cp_excel_private.members(email,approval_expires)
   values(mail,coalesce(expiry,'9999-12-31T23:59:59Z'::timestamptz)) returning * into m;
  target:=m.id;next_revision:=m.revision;known:=true;event_name:='access_granted';
 else
  select * into m from cp_excel_private.members where id=target for update;
  if not found or m.revision<>expected or (op='save' and m.email<>mail) then
   raise exception 'Learner revision or identity conflict' using errcode='40001';
  end if;
  select * into p from cp_excel_private.access_policy where member_id=target for update;
  known:=coalesce(p.first_known,m.subject is null and m.last_sign_in is null);
  first_at:=p.first_sign_in;
  if op='disable' then
   if coalesce(p.state,m.status)='revoked' and desired<>'revoked' then
    raise exception 'Revoked learner requires fresh grant' using errcode='40001';
   end if;
   label:=coalesce(p.display_name,'');expiry:=p.expires_at;
   select g.mask into selection from cp_excel_private.section_grants g where g.member_id=target;
   selection:=coalesce(p.mask,selection,0);
   select a.package_id,a.version into pkg,ver from cp_excel_private.package_assignments a where a.member_id=target;
   pkg:=coalesce(pkg,'00000000-0000-4000-8000-000000000001'::uuid);ver:=coalesce(ver,1);
   event_name:=case when desired='revoked' then 'access_revoked' else 'access_suspended' end;
  else
   event_name:=case when m.status='active' and coalesce(p.state,'enabled')='enabled' then 'access_updated'
    when m.status='revoked' or p.state='revoked' then 'access_regranted'
    when m.status='suspended' or p.state='suspended' then 'access_restored'
    else 'access_granted' end;
  end if;
  -- A previously suspended/revoked account must verify the SAME bound Google
  -- subject again. Unbound disabled accounts retain the legacy pending row
  -- shape, but the new policy denies sign-in and displays their true state.
  next_status:=case when desired='enabled' then
    case when m.status='active' then 'active' else 'pending' end
   when m.subject is null then 'pending' else desired end;
  update cp_excel_private.members set status=next_status,
   section=case when next_status='active' then 'office.excel' else null end,
   approval_expires=case when desired='enabled' then coalesce(expiry,'9999-12-31T23:59:59Z'::timestamptz) else approval_expires end,
   approval_withdrawn=(desired<>'enabled'),approval_verified=case when next_status='active' then approval_verified else false end,
   revision=revision+1 where id=target returning revision into next_revision;
 end if;
 insert into cp_excel_private.access_policy(member_id,display_name,state,mask,expires_at,first_sign_in,first_known)
 values(target,label,desired,selection,expiry,first_at,known)
 on conflict(member_id) do update set display_name=excluded.display_name,state=excluded.state,mask=excluded.mask,
  expires_at=excluded.expires_at;
 if op='save' then
  insert into cp_excel_private.package_assignments(member_id,package_id,version) values(target,pkg,ver)
   on conflict(member_id) do update set package_id=excluded.package_id,version=excluded.version;
 end if;
 delete from cp_excel_private.section_grants where member_id=target;
 if desired='enabled' and m.status='active' then
  insert into cp_excel_private.section_grants values(target,selection);
 end if;
 delete from cp_excel_private.sessions where member_id=target;
 insert into cp_excel_private.events(member_id,action,revision) values(target,event_name,next_revision);
 insert into cp_excel_private.access_history values(target,next_revision,event_name,jsonb_build_object(
  'state',desired,'mask',selection,'packageId',pkg,'version',ver,'expiresAt',expiry));
 return jsonb_build_object('id',target,'revision',next_revision);
end$$;

create function cp_excel_private.learner_access_history(target uuid) returns jsonb
language sql stable set search_path=pg_catalog as $$
 select coalesce(jsonb_agg(to_jsonb(h) order by h."recordedAt" desc,h.revision desc),'[]'::jsonb)
 from (select e.action,e.revision,e.recorded_at as "recordedAt",a.details
  from cp_excel_private.events e left join cp_excel_private.access_history a
   on a.member_id=e.member_id and a.revision=e.revision and a.action=e.action
  where e.member_id=target order by e.recorded_at desc,e.revision desc limit 100) h
$$;
revoke all on function cp_excel_private.manage_learner_access(jsonb),cp_excel_private.learner_access_history(uuid)
 from public,anon,authenticated,authenticator,service_role,cp_excel_admission,cp_excel_delivery,cp_excel_admin;
