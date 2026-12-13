// Disposable acceptance support only. Never imported by a production package.
// R017's publisher is unmodified; registry rows and narrow read grants below
// are synthetic. Existing hub/N9/candidate-37 permissions are not changed.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';

export const exactPublisherSource=Object.freeze({
 repository:'Celeritas7/Akatsuki',
 commit:'11e03b3b7a77f72fab3dbdc11c6b351657e6115b',
 sources:{
  'sql/akatsuki_schema_R001.sql':{blob:'00410540d886190ab73540184e6beae329a6badc',sha256:'9cca791b36ec3a87c43fb971eb0f8059b58864be435a6c6e5ce066c7c3a98672'},
  'sql/akatsuki_hub_hardening_R017.sql':{blob:'f4d5ea846b64b7fbd097cd4e1eeda0e29c0cff7b',sha256:'f3d5a3a562295d217366c72947599080565e4cbc4053b3c33b08e455ded3fc71'},
 },
 excerpts:{
  'apps.sql':{source:'sql/akatsuki_schema_R001.sql',lines:[20,41],sha256:'c2de210f08b4b54f7995b6fedeb6aa7b18345fbffe954ab26817fc00caa4bdcc'},
  'routes.sql':{source:'sql/akatsuki_schema_R001.sql',lines:[55,64],sha256:'42f4ab57bd4c6ff631e66beada4e6390ed9c40deb0267a13be50c344141981d2'},
  'publish.sql':{source:'sql/akatsuki_hub_hardening_R017.sql',lines:[76,125],sha256:'317a6d1e5d91e2b75f1d06d15c3d732d8797300dd87926459e1c50157d7770b0'},
 },
});
const directory=new URL('./roadmap-exact-callers/publisher/',import.meta.url);
export async function exactPublisherSql(root=directory){
 const parts=[];
 for(const [file,pin] of Object.entries(exactPublisherSource.excerpts)){
  const bytes=await readFile(new URL(file,root));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),pin.sha256,'Exact publisher source drift: '+file);
  parts.push(bytes.toString('utf8'));
 }
 return parts.join('\n');
}

const lit=x=>"'"+String(typeof x==='object'?JSON.stringify(x):x).replaceAll("'","''")+"'";
const kinds=[
 ['task.skipped',{required:['board_id','item_key','sub_id','reason','at'],optional:['suggestion_id']},{closed_statuses:['applied','already','unknown']}],
 ['session.completed',{required:['task_id','day_key','duration','mode'],optional:['words','level','correct','test_type','source']},{no_reply:true}],
 ['suggestion.answered',{required:['suggestion_id','action','at','app'],optional:['reason']},{no_reply:true}],
];
// Snapshot existing authority only. New acceptance-only objects are excluded;
// N9's four targets, all existing reviewed Roadmap functions, global defaults
// and role memberships must remain byte-for-byte equivalent.
const authority=`select jsonb_build_object(
 'relations',(select coalesce(jsonb_agg(jsonb_build_object('name',c.relname,'owner',c.relowner,'acl',c.relacl,'rls',c.relrowsecurity,'force',c.relforcerowsecurity) order by c.relname),'[]') from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname in ('akatsuki_requests','akatsuki_vocab','akatsuki_seq','akatsuki_places','akatsuki_state','akatsuki_visits','calendar_app_sukkiri')),
 'columns',(select coalesce(jsonb_agg(jsonb_build_array(c.relname,a.attname,a.attacl) order by c.relname,a.attnum),'[]') from pg_attribute a join pg_class c on c.oid=a.attrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname in ('akatsuki_requests','akatsuki_vocab','akatsuki_seq','akatsuki_places','akatsuki_state','akatsuki_visits','calendar_app_sukkiri') and a.attnum>0 and not a.attisdropped),
 'policies',(select coalesce(jsonb_agg(to_jsonb(p) order by p.tablename,p.policyname),'[]') from pg_policies p where p.schemaname='public' and p.tablename in ('akatsuki_requests','akatsuki_vocab','akatsuki_places','akatsuki_state','akatsuki_visits','calendar_app_sukkiri')),
 'routines',(select coalesce(jsonb_agg(to_jsonb(p) order by p.oid),'[]') from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='ga_private' or n.nspname='public' and (p.proname like 'ga_roadmap_%' or p.proname='akatsuki_fail')),
 'defaults',(select coalesce(jsonb_agg(to_jsonb(d) order by d.oid),'[]') from pg_default_acl d),
 'memberships',(select coalesce(jsonb_agg(to_jsonb(m) order by m.oid),'[]') from pg_auth_members m))`;
const clock="select jsonb_build_object('last_value',last_value,'is_called',is_called) from public.akatsuki_seq";
const guard=(baseline,position)=>`do $$begin
 if (${authority}) is distinct from ${lit(baseline.authority)}::jsonb then raise exception 'Exact publisher ${position} changed existing authority';end if;
 if (${clock}) is distinct from ${lit(baseline.clock)}::jsonb then raise exception 'Exact publisher ${position} consumed a hub sequence';end if;
end$$;`;

export async function installExactCallerPublisher({sql,actors}){
 assert.equal(actors.length,2,'Exact publisher needs two fresh disposable actors');
 const ids=actors.map(a=>a.id);
 for(const id of ids)assert.match(id,/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i);
 assert.equal(new Set(ids).size,2);
 const source=await exactPublisherSql(),owners=ids.map(lit).join(','),names=kinds.map(([k])=>lit(k)).join(',');
 const vocab=`select coalesce(jsonb_agg(to_jsonb(v) order by v.user_id,v.id),'[]') from public.akatsuki_vocab v where v.user_id in (${owners}) and v.ns='kind' and v.id in (${names})`;
 const originalVocab=JSON.parse(await sql(vocab));
 for(const row of originalVocab)assert.deepEqual(row.schema,kinds.find(([kind])=>kind===row.id)[1],'Existing consumer vocabulary must remain exact');
 const added=ids.flatMap(id=>kinds.filter(([kind])=>!originalVocab.some(v=>v.user_id===id&&v.id===kind)).map(([kind,schema,meta])=>({id,kind,schema,meta:{...meta,fixture:'C4-R-B disposable publisher'}})));
 const baseline={authority:JSON.parse(await sql(authority)),clock:JSON.parse(await sql(clock))};
 const appRows=ids.flatMap(id=>[
  [id,'rm','Synthetic Roadmap','{task.skipped}','{session.completed,suggestion.answered}'],
  [id,'wf','Synthetic Weekly Focus','{suggestion.answered}','{task.skipped}'],
  [id,'jlpt','Synthetic Japanese Study','{session.completed}','{}'],
 ]).map(row=>'('+[...row.slice(0,3).map(lit),"'stream'",...row.slice(3).map(lit)].join(',')+')').join(',');
 const routeRows=ids.flatMap(id=>[['rm','wf','task.skipped'],['jlpt','rm','session.completed'],['wf','rm','suggestion.answered']].map(route=>'('+[id,...route,'stream','proposed','C4-R-B disposable route'].map(lit).join(',')+')')).join(',');
 await sql(`begin;
 set local search_path=public,pg_catalog;
 do $$begin
  if current_user<>'postgres' or to_regclass('public.akatsuki_apps') is not null or to_regclass('public.akatsuki_routes') is not null or to_regprocedure('public.akatsuki_publish(jsonb)') is not null then raise exception 'Exact publisher needs a fresh disposable catalog';end if;
  if not has_table_privilege('authenticated','public.akatsuki_requests','SELECT') or not has_table_privilege('authenticated','public.akatsuki_requests','INSERT') or not has_table_privilege('authenticated','public.akatsuki_vocab','SELECT') or not has_sequence_privilege('authenticated','public.akatsuki_seq','USAGE') then raise exception 'Exact publisher will not reopen absent legacy hub permissions';end if;
  if not exists(select from pg_proc where oid='public.akatsuki_fail(text,text,text)'::regprocedure and not prosecdef and md5(replace(prosrc,chr(13),''))='a40f208fcdeb1bc6e9fb51e3d36b3d03') then raise exception 'Exact publisher error dependency changed';end if;
  if (select count(*) from auth.users where id in (${owners}))<>2 then raise exception 'Exact publisher actors missing';end if;
 end$$;
 ${source}
 alter table public.akatsuki_apps enable row level security;
 alter table public.akatsuki_routes enable row level security;
 create policy akatsuki_apps_owner on public.akatsuki_apps for select to authenticated using(user_id=auth.uid());
 create policy akatsuki_routes_owner on public.akatsuki_routes for select to authenticated using(user_id=auth.uid());
 revoke all on public.akatsuki_apps,public.akatsuki_routes from public,anon,authenticated,service_role;
 grant select on public.akatsuki_apps,public.akatsuki_routes to authenticated;
 revoke all on function public.akatsuki_publish(jsonb) from public,anon,authenticated,service_role;
 grant execute on function public.akatsuki_publish(jsonb) to authenticated;
 insert into public.akatsuki_apps(user_id,id,name,pattern,emits,accepts) values ${appRows};
 insert into public.akatsuki_routes(user_id,from_app,to_app,kind,access,state,note) values ${routeRows};
 ${added.length?'insert into public.akatsuki_vocab(user_id,ns,id,schema,meta) values '+added.map(v=>'('+[lit(v.id),"'kind'",lit(v.kind),lit(v.schema),lit(v.meta)].join(',')+')').join(',')+';':''}
 ${guard(baseline,'installation')}
 commit;
 notify pgrst,'reload schema';`);
 let cleaned=false;
 return async()=>{
  if(cleaned)return;
  const before={authority:JSON.parse(await sql(authority)),clock:JSON.parse(await sql(clock))};
  assert.deepEqual(before.authority,baseline.authority,'Exact caller harness changed pre-existing authority');
  await sql(`begin;
   drop function public.akatsuki_publish(jsonb);
   drop table public.akatsuki_apps,public.akatsuki_routes;
   ${added.map(v=>`delete from public.akatsuki_vocab where user_id=${lit(v.id)} and ns='kind' and id=${lit(v.kind)} and schema=${lit(v.schema)}::jsonb and meta=${lit(v.meta)}::jsonb;`).join('\n')}
   do $$begin if (${vocab}) is distinct from ${lit(originalVocab)}::jsonb then raise exception 'Exact publisher cleanup vocabulary changed';end if;end$$;
   ${guard(before,'cleanup')}
   commit;
   notify pgrst,'reload schema';`);
  cleaned=true;
 };
}
