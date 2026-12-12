-- EA-5R7 Step 3: original-controller checkpoints and server-graded quizzes.
-- Review-only additive catalog. Existing authored/personal/offline records are
-- not adopted, rewritten, pruned or used as proof of an original quiz attempt.
create table cp_excel_private.original_catalog(
 page_revision text not null check(page_revision~'^[a-f0-9]{64}$'),
 section integer not null, page text not null, family text not null,
 lesson text not null, scenario text not null, mode text not null check(mode in ('guided','independent')),
 title text not null check(length(title) between 1 and 200),
 answers jsonb not null, choice_counts jsonb not null, views jsonb not null,
 quiz boolean not null, target_definition jsonb not null,
 primary key(page_revision,section,page,family,lesson,scenario,mode),
 check(cp_excel_private.content_target(section,page) and page<>''),
 check(jsonb_typeof(answers)='array' and jsonb_typeof(choice_counts)='array'
  and jsonb_array_length(answers)=jsonb_array_length(choice_counts)
  and jsonb_array_length(answers) between 0 and 12 and quiz=(jsonb_array_length(answers)>0)),
 check(jsonb_typeof(views)='array' and jsonb_array_length(views)=4 and jsonb_typeof(target_definition)='object')
);
create table cp_excel_private.original_learning_records(
 member_id uuid not null references cp_excel_private.members(id),
 seq integer not null check(seq>0), operation_id uuid not null,
 kind text not null check(kind in ('worksheet','quiz')),
 package_id uuid not null, package_version integer not null,
 page_revision text not null, section integer not null, page text not null,
 family text not null, lesson text not null, scenario text not null, mode text not null,
 command jsonb not null, title text not null, revision integer,
 checkpoint jsonb, answers jsonb not null, correct jsonb not null,
 score integer not null, total integer not null,
 retained_bytes integer not null check(retained_bytes>0),
 recorded_at timestamptz not null default clock_timestamp(),
 primary key(member_id,operation_id), unique(member_id,seq),
 foreign key(package_id,package_version) references cp_excel_private.package_versions(id,version),
 foreign key(page_revision,section,page,family,lesson,scenario,mode)
  references cp_excel_private.original_catalog(page_revision,section,page,family,lesson,scenario,mode),
 check((kind='worksheet' and revision>0 and jsonb_typeof(checkpoint)='object' and total=0)
  or (kind='quiz' and revision is null and checkpoint is null and total between 1 and 12)),
 check(jsonb_typeof(answers)='array' and jsonb_typeof(correct)='array'
  and jsonb_array_length(answers)=total and jsonb_array_length(correct)=total and score between 0 and total)
);
create index original_learning_slot on cp_excel_private.original_learning_records
 (member_id,package_id,package_version,section,page_revision,page,family,lesson,scenario,mode,revision desc)
 where kind='worksheet';
alter table cp_excel_private.original_catalog enable row level security;
alter table cp_excel_private.original_learning_records enable row level security;
revoke all on cp_excel_private.original_catalog,cp_excel_private.original_learning_records
 from public,anon,authenticated,authenticator,service_role,cp_excel_admission,cp_excel_delivery,cp_excel_admin;

create function cp_excel_private.original_context(b text,d text) returns jsonb
language plpgsql set search_path=pg_catalog as $$
declare ident jsonb; templates text[];
begin
 ident:=cp_excel_private.performance_identity(b,d);
 if ident is null then return null;end if;
 select v.templates into templates from cp_excel_private.package_versions v
  where v.id=(ident->>'packageId')::uuid and v.version=(ident->>'packageVersion')::integer;
 if templates is null then return null;end if;
 return jsonb_build_object('learnerId',ident->'id','packageId',ident->'packageId',
  'packageVersion',ident->'packageVersion','mask',ident->'mask','templates',to_jsonb(templates));
end$$;
create function cp_excel_private.original_target(x cp_excel_private.original_learning_records) returns jsonb
language sql stable set search_path=pg_catalog as $$
 select jsonb_build_object('section',x.section,'pageRevision',x.page_revision,'page',x.page,
  'family',x.family,'lesson',x.lesson,'scenario',x.scenario,'mode',x.mode)
$$;
create function cp_excel_private.original_receipt(x cp_excel_private.original_learning_records,full_checkpoint boolean) returns jsonb
language sql stable set search_path=pg_catalog as $$
 select jsonb_build_object('seq',x.seq,'operationId',x.operation_id,'kind',x.kind,
  'scope',jsonb_build_object('learnerId',x.member_id,'packageId',x.package_id,'packageVersion',x.package_version),
  'target',cp_excel_private.original_target(x),'recordedAt',x.recorded_at)
  || case when x.kind='worksheet' then jsonb_build_object('revision',x.revision)
    || case when full_checkpoint then jsonb_build_object('checkpoint',x.checkpoint) else '{}'::jsonb end
   else jsonb_build_object('title',x.title,'answers',x.answers,'correct',x.correct,'score',x.score,'total',x.total) end
$$;

-- Separate paginated timeline for original learning. Existing authored ledger
-- sequence, summaries and backup format remain byte-for-byte compatible.
create function cp_excel_private.original_query(member uuid,allowed_mask integer,pkg uuid,pv integer,q jsonb) returns jsonb
language plpgsql set search_path=pg_catalog as $$
declare high integer; cursor_after integer; cursor_through integer; result jsonb;
 x cp_excel_private.original_learning_records%rowtype;
begin
 select coalesce(max(seq),0) into high from cp_excel_private.original_learning_records where member_id=member;
 if cp_excel_private.content_keys(q,array['op']) and q->>'op'='summary' then
  with permitted as (
   select * from cp_excel_private.original_learning_records e where e.member_id=member and (allowed_mask&(1<<(e.section-1)))<>0
    and (pkg is null or e.package_id=pkg and e.package_version=pv)
  ), latest_quiz as (
   select distinct on(section,page_revision,page,family,lesson,scenario,package_id,package_version) *
    from permitted where kind='quiz'
    order by section,page_revision,page,family,lesson,scenario,package_id,package_version,seq desc
  ), metrics as (
   select n as section,
    (select count(*) from permitted e where e.section=n and e.kind='worksheet') as worksheets,
    (select count(*) from permitted e where e.section=n and e.kind='quiz') as attempts,
    (select coalesce(sum(e.score),0) from latest_quiz e where e.section=n) as correct,
    (select coalesce(sum(e.total),0) from latest_quiz e where e.section=n) as total
    from generate_series(1,7) n where (allowed_mask&(1<<(n-1)))<>0
  )
  select jsonb_build_object('scope',case when pkg is null then 'all-packages' else 'current-package' end,
   'learnerId',member,'packageId',coalesce(pkg::text,''),'packageVersion',coalesce(pv,0),'mask',allowed_mask,
   'through',high,'count',(select count(*) from permitted),
   'worksheets',(select count(*) from permitted where kind='worksheet'),
   'attempts',(select count(*) from permitted where kind='quiz'),
   'sections',coalesce((select jsonb_agg(to_jsonb(m) order by section) from metrics m),'[]'::jsonb)) into result;
  return result;
 end if;
 if cp_excel_private.content_keys(q,array['op','operationId']) and q->>'op'='receipt' and cp_excel_private.wb_uuid(q->'operationId') then
  select * into x from cp_excel_private.original_learning_records e where e.member_id=member and e.operation_id=(q->>'operationId')::uuid
   and (allowed_mask&(1<<(e.section-1)))<>0 and (pkg is null or e.package_id=pkg and e.package_version=pv);
  if not found then return null;end if;
  return cp_excel_private.original_receipt(x,true);
 end if;
 if not cp_excel_private.content_keys(q,array['op','after','through']) or q->>'op'<>'history'
  or not cp_excel_private.wb_int(q->'after',true) or not cp_excel_private.wb_int(q->'through',true)
 then raise exception 'Invalid original history query' using errcode='22023';end if;
 cursor_after:=(q->>'after')::integer;cursor_through:=(q->>'through')::integer;
 if cursor_after>cursor_through or cursor_through>high then raise exception 'Invalid original history cursor' using errcode='22023';end if;
 with selected as (
  select e.seq,cp_excel_private.original_receipt(e,false) as receipt from cp_excel_private.original_learning_records e
   where e.member_id=member and e.seq>cursor_after and e.seq<=cursor_through and (allowed_mask&(1<<(e.section-1)))<>0
    and (pkg is null or e.package_id=pkg and e.package_version=pv) order by e.seq limit 51
 ), first_page as (select * from selected order by seq limit 50)
 select jsonb_build_object('through',cursor_through,
  'events',coalesce((select jsonb_agg(e.receipt order by e.seq) from first_page e),'[]'::jsonb),
  'nextAfter',case when (select count(*) from selected)>50 then (select max(seq) from first_page) else null end) into result;
 return result;
end$$;

-- Identity is always resolved from the bound session. A browser-supplied scope
-- is only a stale/account-change assertion and can never select another owner.
create function cp_excel_private.http_learner_original_learning(b text,d text,q jsonb) returns jsonb
language plpgsql set search_path=pg_catalog as $$
declare ident jsonb; member uuid; pkg uuid; pv integer; mask integer; scope jsonb; target jsonb;
 catalog cp_excel_private.original_catalog%rowtype; prior cp_excel_private.original_learning_records%rowtype;
 saved cp_excel_private.original_learning_records%rowtype; checkpoint jsonb; selection jsonb;
 operation uuid; next_seq integer; current_revision integer; next_revision integer; bytes integer;
 corrects jsonb:='[]'::jsonb; responses jsonb:='[]'::jsonb; points integer:=0; amount integer:=0; choice jsonb; i integer;
begin
 ident:=cp_excel_private.original_context(b,d);
 if ident is null then return null;end if;
 member:=(ident->>'learnerId')::uuid;pkg:=(ident->>'packageId')::uuid;pv:=(ident->>'packageVersion')::integer;mask:=(ident->>'mask')::integer;
 if cp_excel_private.content_keys(q,array['op']) and q->>'op'='context' then return ident;end if;
 if q->>'op' in ('summary','history') then return cp_excel_private.original_query(member,mask,pkg,pv,q);end if;
 scope:=jsonb_build_object('learnerId',member,'packageId',pkg,'packageVersion',pv);
 if q->'scope' is distinct from scope then return null;end if;
 if cp_excel_private.content_keys(q,array['op','scope','operationId']) and q->>'op'='receipt' then
  return cp_excel_private.original_query(member,mask,pkg,pv,q-'scope');
 end if;
 if cp_excel_private.content_keys(q,array['op','scope','section','pageRevision','page']) and q->>'op'='resume' then
  if not cp_excel_private.wb_int(q->'section',false) or (q->>'section')::integer>7
   or jsonb_typeof(q->'pageRevision') is distinct from 'string' or (q->>'pageRevision')!~'^[a-f0-9]{64}$'
   or jsonb_typeof(q->'page') is distinct from 'string' or not cp_excel_private.content_target((q->>'section')::integer,q->>'page') or q->>'page'=''
  then raise exception 'Invalid original resume target' using errcode='22023';end if;
  if (mask&(1<<((q->>'section')::integer-1)))=0 then return null;end if;
  select * into saved from cp_excel_private.original_learning_records e where e.member_id=member and e.kind='worksheet'
   and e.package_id=pkg and e.package_version=pv and e.section=(q->>'section')::integer and e.page_revision=q->>'pageRevision' and e.page=q->>'page'
   and e.scenario=ident->'templates'->>((q->>'section')::integer-1) order by e.seq desc limit 1;
  if not found then return jsonb_build_object('record',null);end if;
  return jsonb_build_object('record',cp_excel_private.original_receipt(saved,true));
 end if;
 target:=q->'target';
 if not cp_excel_private.content_keys(target,array['section','pageRevision','page','family','lesson','scenario','mode'])
  or not cp_excel_private.wb_int(target->'section',false) or (target->>'section')::integer>7
  or jsonb_typeof(target->'pageRevision') is distinct from 'string' or (target->>'pageRevision')!~'^[a-f0-9]{64}$'
  or jsonb_typeof(target->'page') is distinct from 'string' or jsonb_typeof(target->'family') is distinct from 'string'
  or jsonb_typeof(target->'lesson') is distinct from 'string' or jsonb_typeof(target->'scenario') is distinct from 'string'
  or jsonb_typeof(target->'mode') is distinct from 'string'
 then raise exception 'Invalid original target' using errcode='22023';end if;
 if (mask&(1<<((target->>'section')::integer-1)))=0
  or target->>'scenario' is distinct from ident->'templates'->>((target->>'section')::integer-1) then return null;end if;
 select * into catalog from cp_excel_private.original_catalog c where c.page_revision=target->>'pageRevision'
  and c.section=(target->>'section')::integer and c.page=target->>'page' and c.family=target->>'family'
  and c.lesson=target->>'lesson' and c.scenario=target->>'scenario' and c.mode=target->>'mode';
 if not found then return null;end if;
 select * into saved from cp_excel_private.original_learning_records e where e.member_id=member and e.kind='worksheet'
  and e.package_id=pkg and e.package_version=pv and cp_excel_private.original_target(e)=target order by e.revision desc limit 1;
 current_revision:=coalesce(saved.revision,0);
 if cp_excel_private.content_keys(q,array['op','scope','target']) and q->>'op'='load' then
  return jsonb_build_object('revision',current_revision,'record',case when current_revision=0 then null else cp_excel_private.original_receipt(saved,true) end);
 end if;
 if not cp_excel_private.wb_uuid(q->'operationId') then raise exception 'Invalid original operation ID' using errcode='22023';end if;
 operation:=(q->>'operationId')::uuid;
 if q->>'op'='save' then
  if not cp_excel_private.content_keys(q,array['op','scope','target','operationId','expectedRevision','checkpoint'])
   or not cp_excel_private.wb_int(q->'expectedRevision',true)
  then raise exception 'Invalid original worksheet command' using errcode='22023';end if;
  checkpoint:=q->'checkpoint';selection:=checkpoint->'selection';
  if not cp_excel_private.content_keys(checkpoint,array['schema_version','kind','selection','state'])
   or checkpoint->'schema_version'<>'1'::jsonb or checkpoint->>'kind'<>'draft'
   or jsonb_typeof(checkpoint->'state') is distinct from 'object'
   or not cp_excel_private.content_keys(selection,array['family','lesson','scenario','mode','view','page','target'])
   or (selection-'view'-'target') is distinct from (target-'section'-'pageRevision')
   or selection->'target' is distinct from catalog.target_definition
   or jsonb_typeof(selection->'view') is distinct from 'string' or not (catalog.views ? (selection->>'view'))
   or octet_length(checkpoint::text)>262144
  then raise exception 'Invalid original worksheet checkpoint' using errcode='22023';end if;
 else
  if q->>'op'<>'quiz' or not cp_excel_private.content_keys(q,array['op','scope','target','operationId','answers']) or not catalog.quiz
   or jsonb_typeof(q->'answers') is distinct from 'array' or jsonb_array_length(q->'answers')<>jsonb_array_length(catalog.answers)
  then raise exception 'Invalid original quiz command' using errcode='22023';end if;
  responses:=q->'answers';amount:=jsonb_array_length(responses);
  for i in 0..amount-1 loop
   choice:=responses->i;
   -- The original Query quiz treats unanswered items as incorrect. Other
   -- controllers require all selections; preserve their original semantics.
   if choice='null'::jsonb and catalog.family='query' then
    corrects:=corrects||jsonb_build_array(false);
   else
    if not cp_excel_private.wb_int(choice,true) or (choice::text)::integer>=(catalog.choice_counts->>i)::integer
    then raise exception 'Invalid original quiz answer' using errcode='22023';end if;
    corrects:=corrects||jsonb_build_array(choice=catalog.answers->i);
    if choice=catalog.answers->i then points:=points+1;end if;
   end if;
  end loop;
 end if;
 -- The current member lock obtained by performance_identity serializes all
 -- saves and account/package changes. Exact frozen retries precede CAS.
 select * into prior from cp_excel_private.original_learning_records where member_id=member and operation_id=operation;
 if found then
  if prior.command<>q then raise exception 'Original learning operation collision' using errcode='40001';end if;
  return jsonb_build_object('status','duplicate','record',cp_excel_private.original_receipt(prior,true));
 end if;
 if q->>'op'='save' then
  if (q->>'expectedRevision')::integer<>current_revision then
   return jsonb_build_object('status','conflict','revision',current_revision);
  end if;
  if current_revision=2147483647 then raise exception 'Original worksheet revision exhausted' using errcode='22023';end if;
  next_revision:=current_revision+1;
 end if;
 bytes:=octet_length(q::text)+coalesce(octet_length(checkpoint::text),0);
 lock table cp_excel_private.original_learning_records in share row exclusive mode;
 select coalesce(max(seq),0)+1 into next_seq from cp_excel_private.original_learning_records where member_id=member;
 if next_seq>2000 or (select count(*) from cp_excel_private.original_learning_records)>=10000
  or (select coalesce(sum(retained_bytes),0) from cp_excel_private.original_learning_records)+bytes>16777216
 then raise exception 'Original learning retention limit; no record removed' using errcode='22023';end if;
 insert into cp_excel_private.original_learning_records(member_id,seq,operation_id,kind,package_id,package_version,
  page_revision,section,page,family,lesson,scenario,mode,command,title,revision,checkpoint,answers,correct,score,total,retained_bytes)
 values(member,next_seq,operation,case when q->>'op'='save' then 'worksheet' else 'quiz' end,pkg,pv,
  catalog.page_revision,catalog.section,catalog.page,catalog.family,catalog.lesson,catalog.scenario,catalog.mode,
  q,catalog.title,next_revision,checkpoint,responses,corrects,points,amount,bytes) returning * into saved;
 return jsonb_build_object('status','saved','record',cp_excel_private.original_receipt(saved,true));
end$$;
create function cp_excel_private.admin_original_learning(member uuid,q jsonb) returns jsonb
language plpgsql set search_path=pg_catalog as $$
begin
 perform id from cp_excel_private.members where id=member for share;
 if not found then raise exception 'Unknown original learner' using errcode='22023';end if;
 return cp_excel_private.original_query(member,127,null,null,q);
end$$;
revoke all on function cp_excel_private.original_context(text,text),
 cp_excel_private.original_target(cp_excel_private.original_learning_records),
 cp_excel_private.original_receipt(cp_excel_private.original_learning_records,boolean),
 cp_excel_private.original_query(uuid,integer,uuid,integer,jsonb),
 cp_excel_private.http_learner_original_learning(text,text,jsonb),cp_excel_private.admin_original_learning(uuid,jsonb)
 from public,anon,authenticated,authenticator,service_role,cp_excel_admission,cp_excel_delivery,cp_excel_admin;
