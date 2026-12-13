import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
export {users,access} from './acceptance-fixture.mjs';
export const read = name => readFile(new URL(name,import.meta.url),'utf8');
export const candidate = await read('../operations/general-apps/25_shared_table_privileges.sql');
export const targets = ['akatsuki_places','akatsuki_state','calendar_app_sukkiri'];
export const baselineGrants = `
 revoke all on public.akatsuki_places,public.akatsuki_state,public.calendar_app_sukkiri from public,anon,authenticated,service_role;
 grant all on public.akatsuki_places,public.akatsuki_state,public.calendar_app_sukkiri to postgres,authenticated,service_role;
 grant all on public.calendar_app_sukkiri to anon;
 grant usage,select on sequence public.akatsuki_seq to authenticated;
`;
export const aclSnapshot = `select jsonb_agg(jsonb_build_object('table',c.relname,'acl',c.relacl) order by c.relname) data
 from pg_class c where c.oid in ('public.akatsuki_places'::regclass,'public.akatsuki_state'::regclass,'public.calendar_app_sukkiri'::regclass)`;
// Excludes the intended target table ACL change and only the two volatile
// pg_class planner statistics observed changing during disposable acceptance.
// ANALYZE/autovacuum can refresh reltuples and relpages without changing any
// authorization or application data. All other catalog fields remain compared.
// Includes routines/grants, policies/triggers, other ACLs, defaults, memberships
// and clocks. The separate aclSnapshot and privilege matrix still check target ACLs.
export const preservedSnapshot = `select jsonb_build_object(
 'defaults',(select jsonb_agg(to_jsonb(d) order by oid) from pg_default_acl d),
 'memberships',(select jsonb_agg(to_jsonb(m) order by oid) from pg_auth_members m),
 'routines',(select jsonb_agg(to_jsonb(p) order by p.oid) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'),
 'relations',(select jsonb_agg((to_jsonb(c) - 'reltuples' - 'relpages') - case when c.relname in ('akatsuki_places','akatsuki_state','calendar_app_sukkiri') then 'relacl' else '' end order by c.oid) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public'),
 'columns',(select jsonb_agg(to_jsonb(a) order by a.attrelid,a.attnum) from pg_attribute a join pg_class c on c.oid=a.attrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public'),
 'policies',(select jsonb_agg(to_jsonb(p) order by oid) from pg_policy p),
 'triggers',(select jsonb_agg(to_jsonb(t) order by oid) from pg_trigger t),
 'state',(select jsonb_agg(to_jsonb(t) order by user_id,doc,path,item_key) from public.akatsuki_state t),
 'places',(select jsonb_agg(to_jsonb(t) order by user_id,id) from public.akatsuki_places t),
 'calendar',(select jsonb_agg(to_jsonb(t) order by user_id) from public.calendar_app_sukkiri t),
 'clock',(select jsonb_build_object('last_value',last_value,'is_called',is_called) from public.akatsuki_seq)
 ) data`;
export const scalar = async (db,sql) => (await db.query(sql)).rows[0].data;
export async function fixture({modernGuard=false}={}) {
 const db=new PGlite();
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
  alter default privileges in schema public grant all on tables to anon,authenticated,service_role;
  create schema auth;create table auth.users(id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
  grant usage on schema public,auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;
  insert into auth.users values('10000000-0000-4000-8000-000000000002'),('10000000-0000-4000-8000-000000000003');`);
 for (const file of ['roadmap-hub-fixture.sql','roadmap-shared-writer-fixture.sql','shared-table-privileges-fail-fixture.sql','shared-table-privileges-fixture.sql']) await db.exec(await read(file));
 if(modernGuard) {
  const source=await read('../operations/general-apps/23_roadmap_shared_writers.sql');
  await db.exec(source.match(/create or replace function public\.akatsuki_state_guard\(\)[\s\S]*?end \$\$;/)[0]);
 }
 await db.exec(baselineGrants);
 return db;
}
