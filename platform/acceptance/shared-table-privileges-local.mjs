import assert from 'node:assert/strict';
import {read,candidate,targets,baselineGrants,aclSnapshot,preservedSnapshot} from '../tests/shared-table-privileges-support.mjs';
// Only invoked by the existing guarded, disposable local Auth/PostgreSQL runner.
// Neither these synthetic grants nor the candidate are run against a hosted DB.
export async function sharedTablePrivilegesAcceptance({a,b,sql,check,client,data,denied,withBlockedWriter,pause}) {
 const snapshot=async()=>JSON.parse(await sql(preservedSnapshot));
 const acl=()=>sql(aclSnapshot);
 const privilegeMatrix=()=>sql(`select jsonb_agg(jsonb_build_object('table',t,'role',r,'privilege',p,'allowed',has_table_privilege(r,'public.'||t,p)) order by t,r,p)
  from unnest(array['akatsuki_places','akatsuki_state','calendar_app_sukkiri']) t
  cross join unnest(array['anon','authenticated','service_role','postgres']) r
  cross join unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','TRIGGER','REFERENCES','MAINTAIN']) p`);
 await check('Shared table candidate removes only reviewed privileges and preserves data, clocks and global authority',async()=>{
  await sql(await read('roadmap-shared-writer-fixture.sql'));
  await sql(await read('shared-table-privileges-fixture.sql'));
  await sql(baselineGrants);
  await sql(`insert into public.akatsuki_state(user_id,doc,path,owner_app,updated_by,value) values
   ('${a.id}','privilege-retained','own','rm','rm','{"keep":"日本語"}'),('${b.id}','privilege-retained','own','rm','rm','{"keep":"B"}');
   insert into public.akatsuki_vocab(user_id,ns,id,schema) values
   ('${a.id}','enum','place_class','{"values":["home","office","transit","cafe","out"]}'),
   ('${b.id}','enum','place_class','{"values":["home","office","transit","cafe","out"]}')
   on conflict(user_id,ns,id) do update set schema=excluded.schema;
   insert into public.calendar_app_sukkiri(user_id,payload) values('${a.id}','{"keep":"A"}'),('${b.id}','{"keep":"B"}');`);
  const before=await snapshot();await sql(candidate);assert.deepEqual(await snapshot(),before);
  const installed=await acl();await sql(candidate);assert.equal(await acl(),installed);assert.deepEqual(await snapshot(),before);
  for(const x of JSON.parse(await privilegeMatrix())) {
   const expected=['postgres','service_role'].includes(x.role)||(['SELECT','INSERT','UPDATE','DELETE'].includes(x.privilege)&&(x.role==='authenticated'||x.table==='calendar_app_sukkiri'));
   assert.equal(x.allowed,expected,`${x.role} ${x.table} ${x.privilege}`);
  }
  let ready=false;for(let n=0;n<30;n++){if(!(await a.client.from('calendar_app_sukkiri').select('user_id')).error){ready=true;break}await pause(100)}assert.ok(ready,'PostgREST did not discover Calendar fixture');
 });
 await check('Real PostgreSQL ANALYZE refreshes both statistics while preservation still detects security drift',async()=>{
  // Fresh synthetic table, no background autovacuum on this probe. The
  // surrounding real stack and its normal maintenance remain unchanged.
  await sql(`create table public.fixture_g0_stats_probe(id integer not null,payload text) with (autovacuum_enabled=false);
   grant select on public.fixture_g0_stats_probe to authenticated;
   alter table public.fixture_g0_stats_probe enable row level security;
   insert into public.fixture_g0_stats_probe select n,repeat('x',128) from generate_series(1,256) n;`);
  try{
   const stats=async()=>JSON.parse(await sql(`select jsonb_build_object('pages',relpages,'tuples',reltuples)
    from pg_class where oid='public.fixture_g0_stats_probe'::regclass`));
   const rawBefore=await stats(),before=await snapshot(),beforeAcl=await acl();
   await sql('analyze public.fixture_g0_stats_probe');
   const rawAfter=await stats();
   assert.notEqual(rawAfter.pages,rawBefore.pages,'actual page estimate changed');
   assert.notEqual(rawAfter.tuples,rawBefore.tuples,'actual row estimate changed');
   assert.deepEqual(await snapshot(),before);
   assert.equal(await acl(),beforeAcl);
   await sql('revoke select on public.fixture_g0_stats_probe from authenticated');
   const changedAcl=await snapshot();
   assert.notDeepEqual(changedAcl.relations,before.relations,'non-target ACL remains compared');
   await sql('alter table public.fixture_g0_stats_probe disable row level security');
   assert.notDeepEqual((await snapshot()).relations,changedAcl.relations,'RLS remains compared');
  }finally{await sql('drop table public.fixture_g0_stats_probe')}
 });
 await check('Real PostgreSQL rejects TRUNCATE, TRIGGER and REFERENCES; baseline positive controls prove effective denial',async()=>{
  await sql(`create schema privilege_probe;grant usage,create on schema privilege_probe to anon,authenticated;
   create function privilege_probe.trigger_fn() returns trigger language plpgsql as $$begin return new;end$$;`);
  const keys={akatsuki_state:'user_id uuid,doc text,path text,item_key text',akatsuki_places:'user_id uuid,id text',calendar_app_sukkiri:'user_id uuid'};
  const ops=t=>[`truncate public.${t}`,`create trigger privilege_probe before insert on public.${t} for each row execute function privilege_probe.trigger_fn()`,
   `create table privilege_probe.child(${keys[t]},foreign key(${keys[t].split(',').map(c=>c.split(' ')[0]).join(',')}) references public.${t})`];
  const before=await snapshot(),beforeAcl=await acl();
  for(const role of ['anon','authenticated'])for(const table of targets)for(const op of ops(table)) {
   if(role==='authenticated'||table==='calendar_app_sukkiri')
    await sql(`begin;${baselineGrants}set local role ${role};${op};rollback;`);
   await assert.rejects(()=>sql(`begin;set local role ${role};${op};rollback;`),/permission denied/);
  }
  assert.deepEqual(await snapshot(),before);assert.equal(await acl(),beforeAcl);
 });
 await check('Real owner A/B sessions retain legacy document writes and place add/edit/retire RPCs',async()=>{
  for(const [actor,other] of [[a,b],[b,a]]) {
   const created=data(await actor.client.from('akatsuki_state').insert({doc:'privilege-created',path:'own',owner_app:'rm',updated_by:'rm',value:{created:true}}).select('user_id'),'Legacy owner insert');
   assert.deepEqual(created,[{user_id:actor.id}]);
   const rows=data(await actor.client.from('akatsuki_state').update({value:{changed:actor===a?'A':'B'}}).eq('doc','privilege-retained').select('user_id,seq'),'Legacy owner update');
   assert.equal(rows.length,1);assert.equal(rows[0].user_id,actor.id);assert.ok(rows[0].seq>0);
   assert.deepEqual(data(await actor.client.from('akatsuki_state').update({value:null}).eq('user_id',other.id).select('user_id'),'Foreign update'),[]);
   denied(await actor.client.from('akatsuki_state').insert({user_id:other.id,doc:'privilege-foreign',path:'own',owner_app:'rm',updated_by:'rm'}),'Foreign insertion');
   const place=data(await actor.client.rpc('akatsuki_place_add',{p_label:'Privilege legacy cafe',p_class:'cafe',p_app:'rm'}),'Legacy place add')[0];
   data(await actor.client.rpc('akatsuki_place_edit',{p_id:place.id,p:{label:'Privilege edited cafe',ord:2},p_app:'rm'}),'Legacy place edit');
   data(await actor.client.rpc('akatsuki_place_retire',{p_id:place.id,p_app:'rm'}),'Legacy place retirement');
   const kept=data(await actor.client.from('akatsuki_places').select('user_id,retired_at,aliases').eq('id',place.id),'Owner places');
   assert.equal(kept.length,1);assert.equal(kept[0].user_id,actor.id);assert.ok(kept[0].retired_at);assert.ok(kept[0].aliases.includes('Privilege legacy cafe'));
   denied(await actor.client.from('akatsuki_places').insert({id:'privilege-direct',label:'Direct',class:'cafe',added_by:'rm'}),'Direct place insert remains RLS denied');
   assert.deepEqual(data(await actor.client.from('akatsuki_places').delete().eq('id',place.id).select('id'),'Direct place delete remains filtered'),[]);
   assert.deepEqual(data(await actor.client.from('akatsuki_state').delete().eq('doc','privilege-created').select('user_id'),'Legacy owner delete'),[{user_id:actor.id}]);
  }
  denied(await client().rpc('akatsuki_place_add',{p_label:'Anonymous',p_class:'cafe',p_app:'rm'}),'Anonymous legacy place RPC');
 });
 await check('Real Calendar/Sukkiri headers preserve trigger writes, unknown-client warnings and owner isolation',async()=>{
  for(const [actor,other] of [[a,b],[b,a]]) {
   const cal=client(actor.token,'cal'),sukkiri=client(actor.token,'sukkiri');
   data(await cal.from('calendar_app_sukkiri').upsert({user_id:actor.id,payload:{away:['2026-11-29'],cycles:[{id:'digital',kind:'digital'}]}}),'Calendar owner write');
   assert.deepEqual(data(await actor.client.from('akatsuki_state').select('value').eq('doc','calapp_sukkiri').eq('path','away'),'Shredded Calendar value'),[{value:['2026-11-29']}]);
   data(await sukkiri.from('calendar_app_sukkiri').upsert({user_id:actor.id,payload:{garbage:['kept'],cycles:[{id:'home',kind:'home'}]}}),'Sukkiri owner write');
   assert.deepEqual(data(await actor.client.from('akatsuki_state').select('value').eq('doc','calapp_sukkiri').eq('path','garbage'),'Shredded Sukkiri value'),[{value:['kept']}]);
   data(await actor.client.from('calendar_app_sukkiri').update({payload:{unknown:'kept'}}).eq('user_id',actor.id),'Unknown legacy writer');
   assert.ok(data(await actor.client.from('akatsuki_violations').select('actor').eq('actor','unknown'),'Unknown writer warnings').length>0);
   assert.deepEqual(data(await cal.from('calendar_app_sukkiri').update({payload:{bad:true}}).eq('user_id',other.id).select('user_id'),'Foreign Calendar update'),[]);
   denied(await cal.from('calendar_app_sukkiri').upsert({user_id:other.id,payload:{bad:true}}),'Foreign Calendar upsert');
   assert.deepEqual(data(await cal.from('calendar_app_sukkiri').delete().eq('user_id',actor.id).select('user_id'),'Calendar owner delete'),[{user_id:actor.id}]);
   data(await cal.from('calendar_app_sukkiri').insert({user_id:actor.id,payload:{away:['2026-11-30']}}),'Calendar owner insert');
  }
  denied(await client().from('calendar_app_sukkiri').insert({user_id:a.id}),'Anonymous Calendar insert');
  assert.deepEqual(data(await client().from('calendar_app_sukkiri').select('user_id'),'Anonymous Calendar read'),[]);
 });
 await check('Committed policy and SET-only role drift during lock waits aborts every privilege change',async()=>{
  const before=await acl();
  await withBlockedWriter(71,'lock table public.akatsuki_places in access exclusive mode;create policy privilege_drift on public.calendar_app_sukkiri using(true)',candidate,/review shared table privileges: catalog/);
  assert.equal(await acl(),before);await sql('drop policy privilege_drift on public.calendar_app_sukkiri');
  await withBlockedWriter(72,'lock table public.akatsuki_places in access exclusive mode;create role privilege_parent;grant privilege_parent to authenticated with inherit false,set true',candidate,/review shared table privileges: browser role/);
  assert.equal(await acl(),before);await sql('revoke privilege_parent from authenticated;drop role privilege_parent');
 });
}

export async function sharedTablePrivilegesReapplyAcceptance({sql,check}) {
 await check('Candidate 23 and its concurrent writer regressions pass after containment; candidate 25 remains repeatable',async()=>{
  const before=await sql(preservedSnapshot),acl=await sql(aclSnapshot);await sql(candidate);
  assert.equal(await sql(preservedSnapshot),before);assert.equal(await sql(aclSnapshot),acl);
 });
}
