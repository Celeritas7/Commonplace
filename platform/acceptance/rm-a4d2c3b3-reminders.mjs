// Source-derived disposable Akatsuki reminder rehearsal. Never a production installer.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const read=name=>readFile(new URL('./rm-a4d2c3b3-reminders/'+name,import.meta.url),'utf8');
const blob=text=>createHash('sha1').update('blob '+Buffer.byteLength(text)+'\0').update(text).digest('hex');
export const reminderSourcePins=Object.freeze({"akatsuki_broadcast_R054.sql":"aa18049a4075d129c5403ed3bcb8cf86bf7209b5","akatsuki_broadcast_R058.sql":"8bcec371c1d38a78d2a113c48f5079306fac38be","akatsuki_broadcast_arrive_R062.sql":"bc543c83be27e939a76075c7929cc80b05be13bb","akatsuki_broadcast_area_R063.sql":"8cbe9aeaee8cff03b53e12380c080a28db36238b","akatsuki_broadcast_R064.sql":"1f82af8cfe2e0bb40110084063f2a396176957ec","akatsuki_broadcast_R065.sql":"37cd18264485029ef29cb2e14ff6a989cee51488","akatsuki_broadcast_R066.sql":"8bd9491bf6ed03c505dae06f242907170912e1bb","akatsuki_broadcast_R067.sql":"43bae0f9d7c60affa5e05da15b6d39f14db5861e","akatsuki_tasks_R068.sql":"f08481b747ff3aece316f6cc50325a9a3a433d6d","akatsuki_task_history_R069.sql":"48a01b3be6bbd6570a1b56e89098969db2a6c762","akatsuki_conditions_R070.sql":"c32d3f52b10694d6aa20e395b0180435580530b0","akatsuki_conditions_delivery_R071.sql":"c16650f3f113223fccc18d7db0cd2e88cb82358b","akatsuki_conditions_status_R072.sql":"b3c66423fcb3aa9299d1b424c011bd63ffcf74b8","akatsuki_app_tasks_R074.sql":"cd7b88f7efbde7aade3bcca4e8b367f01673164c"});
const once=(source,before,after,label)=>{assert.equal(source.split(before).length,2,label);return source.replace(before,()=>after)};
const body=(source,name)=>{
 const start='create or replace function public.'+name+'(';
 assert.equal(source.split(start).length,2,name+' unique definition');
 const at=source.indexOf(start),end=source.indexOf('$$;',at);
 assert.ok(end>at,name+' complete dollar-quoted statement');
 return source.slice(at,end+3);
};
export async function pinnedReminderSources(){
 const manifest=JSON.parse(await read('sources.json'));
 assert.equal(manifest.repository,'Celeritas7/Akatsuki');
 assert.equal(manifest.commit,'fc1e57bbf6d29b8f09909710b27ecbe15ddf677b');
 assert.equal(manifest.files.length,14);
 assert.deepEqual(manifest.files.map(file=>file.local),Object.keys(reminderSourcePins),'Reviewed reminder source order/inventory');
 const sources={};
 for(const file of manifest.files){
  assert.equal(file.path,'sql/'+file.local);
  assert.equal(file.blob,reminderSourcePins[file.local],file.path+' unreviewed pin');
  assert.match(file.local,/^akatsuki_[A-Za-z0-9_]+\.sql$/);
  const text=await read(file.local);assert.equal(blob(text),file.blob,file.path+' source drift');
  sources[file.local]=text;
 }
 return sources;
}
export async function reminderPlacePrerequisites(){
 const source=await read('akatsuki_location_R018_A.sql');
 assert.equal(blob(source),'f69aef72227cdc99ecbf4122582f50f52a30177d','R018 A source drift');
 const from='create table if not exists akatsuki_areas (',to='-- ═══ B · migration from Cost (copy, not move)';
 assert.equal(source.split(from).length,2);assert.equal(source.split(to).length,2);
 const ddl=source.slice(source.indexOf(from),source.indexOf(to));
 const functionStart='create or replace function akatsuki_distance_m(';
 assert.equal(source.split(functionStart).length,2);
 const at=source.indexOf(functionStart),end=source.indexOf('$$;',at);
 assert.ok(end>at);
 return ddl+'\n'+source.slice(at,end+3)+'\n';
}
export async function reminderFixture(){
 const sources=await pinnedReminderSources();
 // All reminder tables, constraints, default values, functions, policies, and
 // trigger bodies remain the original source. The exclusions are exactly the
 // external-delivery scheduler and the three Vault credential routines; no
 // reminder authorization predicate is removed or changed.
 let first=sources['akatsuki_broadcast_R054.sql'];
 const schedule='-- ═══ D · pg_cron: every minute, only when something is due ══════════════════';
 assert.equal(first.split(schedule).length,2,'R054 external scheduler boundary');
 first=first.slice(0,first.indexOf(schedule));
 for(const name of ['akatsuki_vapid_public','akatsuki_vapid_keys','akatsuki_vapid_init'])
  first=once(first,body(first,name),'-- External Vault routine omitted from disposable reminder scope: '+name,name);
 first=first.replaceAll(',\n  akatsuki_vapid_public()', '');
 const vaultPrefix='akatsuki_vapid_keys(), akatsuki_vapid_init(text, text), ';
 assert.equal(first.split(vaultPrefix).length,3,'R054 exact two service ACL prefixes');
 first=first.replaceAll(vaultPrefix,'');
 assert.ok(!/vault\.|cron\.|net\./.test(first),'No Vault, schedule or provider operation in rehearsal');
 sources['akatsuki_broadcast_R054.sql']=first;
 sources['akatsuki_conditions_R070.sql']=once(sources['akatsuki_conditions_R070.sql'],
  "select cron.schedule('akatsuki-condition-windows','* * * * *','select public.akatsuki_conditions_sweep()');",
  '-- Automatic schedule omitted; the original sweep function is retained for explicit disposable tests.',
  'R070 exact schedule');
 return `begin;
set local search_path=public,pg_catalog;
do $disposable_reminders$ declare name text; begin
 if current_user<>'postgres' or current_setting('server_version_num')::int/10000<>17
 or current_setting('rm_a4d2c.fixture',true) is distinct from 'synthetic-only'
 then raise exception 'RM C3B3 reminders require disposable PostgreSQL 17';end if;
 foreach name in array array['akatsuki_tasks','akatsuki_broadcasts','akatsuki_broadcast_rules','akatsuki_task_events','akatsuki_task_conditions','akatsuki_reminder_settings','akatsuki_push_subscriptions'] loop
  if to_regclass('public.'||name) is not null then raise exception 'RM C3B3 reminders require fresh relation: %',name;end if;
 end loop;
 foreach name in array array['akatsuki_places','akatsuki_areas','akatsuki_anchors','akatsuki_visits'] loop
  if to_regclass('public.'||name) is null then raise exception 'RM C3B3 exact place/visit prerequisite missing: %',name;end if;
 end loop;
 if to_regprocedure('public.akatsuki_actor()') is null or to_regprocedure('public.akatsuki_fail(text,text,text)') is null
 then raise exception 'RM C3B3 exact hub helper prerequisite missing';end if;
end $disposable_reminders$;
`+Object.values(sources).join('\n')+'\ncommit;\n';
}

const quote=value=>"'"+String(value).replaceAll("'","''")+"'";
const routine=(source,name)=>{
 const matches=[...source.matchAll(new RegExp('^create (?:or replace )?function public\\.'+name+'\\(','gm'))];
 assert.equal(matches.length,1,name+' exact definition');
 const at=matches[0].index,end=source.indexOf('$$;',at);assert.ok(end>at,name+' terminator');
 return source.slice(at,end+3);
};
const sourceBody=definition=>definition.slice(definition.indexOf('$$')+2,definition.lastIndexOf('$$;'));
const sourceHash=definition=>createHash('md5').update(sourceBody(definition).replaceAll('\r','')).digest('hex');
export async function reminderProtectionPrototype(){
 const sources=await pinnedReminderSources();
 const add=routine(sources['akatsuki_broadcast_R058.sql'],'akatsuki_broadcast_add');
 const create=routine(sources['akatsuki_broadcast_R064.sql'],'akatsuki_broadcast_create');
 const conditioned=routine(sources['akatsuki_conditions_R070.sql'],'akatsuki_conditioned_save');
 const app=routine(sources['akatsuki_app_tasks_R074.sql'],'akatsuki_app_task_save');
 const conversion=routine(sources['akatsuki_broadcast_R067.sql'],'akatsuki_broadcast_rule_to_time');
 const rootCheck='\n perform ga_private.rm_hold_c3b3_reminder_root(p_native_task_id);';
 let nativeAdd=once(add,'public.akatsuki_broadcast_add(p_title text,','ga_private.rm_hold_c3b3_reminder_add(p_native_task_id uuid,p_title text,','R058 clone signature');
 nativeAdd=once(nativeAdd,'\nbegin\n','\nbegin'+rootCheck+'\n','R058 explicit root');
 nativeAdd=once(nativeAdd,'(user_id, title, body, due_at, created_by)','(user_id, title, body, due_at, created_by, task_id)','R058 explicit task column');
 nativeAdd=once(nativeAdd,"left(coalesce(nullif(btrim(p_app), ''), akatsuki_actor()), 40))","left(coalesce(nullif(btrim(p_app), ''), akatsuki_actor()), 40), p_native_task_id)",'R058 explicit task value');
 let nativeCreate=once(create,'public.akatsuki_broadcast_create(p_title text,','ga_private.rm_hold_c3b3_reminder_create(p_native_task_id uuid,p_title text,','R064 clone signature');
 nativeCreate=once(nativeCreate,'\nbegin\n','\nbegin'+rootCheck+`\n if exists(select from public.akatsuki_broadcasts where user_id=auth.uid() and request_id=p_request_id and task_id is distinct from p_native_task_id)
 then raise exception 'RM_HOLD_REMINDER_REQUEST_CONFLICT' using errcode='42501';end if;\n`,'R064 explicit root');
 nativeCreate=once(nativeCreate,'v := akatsuki_broadcast_add(p_title,p_body,p_due_at,p_app);','v := ga_private.rm_hold_c3b3_reminder_add(p_native_task_id,p_title,p_body,p_due_at,p_app);','R064 explicit creator');
 let nativeConditioned=once(conditioned,'public.akatsuki_conditioned_save(p_id uuid,','ga_private.rm_hold_c3b3_reminder_conditioned_save(p_native_task_id uuid,p_id uuid,','R070 clone signature');
 nativeConditioned=once(nativeConditioned,'\nbegin\n','\nbegin'+rootCheck+`\n if p_id is not null or p_arrival_id is not null then raise exception 'RM_HOLD_REMINDER_NEW_PATH_REQUIRED' using errcode='42501';end if;
 if exists(select from public.akatsuki_broadcasts where user_id=auth.uid() and request_id=p_request_id and task_id is distinct from p_native_task_id)
 then raise exception 'RM_HOLD_REMINDER_REQUEST_CONFLICT' using errcode='42501';end if;\n`,'R070 explicit root');
 nativeConditioned=once(nativeConditioned,'else v:=akatsuki_broadcast_create(p_title,p_body,p_due_at,p_category,p_repeat_days,p_timezone,p_app,p_request_id);',
  `else
  -- R074 replaces conditions when a completed task is scheduled anew. With the
  -- final identity already assigned, remove the prior condition before saving.
  delete from akatsuki_task_conditions where task_id=p_native_task_id and user_id=auth.uid();
  v:=ga_private.rm_hold_c3b3_reminder_create(p_native_task_id,p_title,p_body,p_due_at,p_category,p_repeat_days,p_timezone,p_app,p_request_id);`,'R070 explicit creator');
 let nativeApp=once(app,'create function public.akatsuki_app_task_save(','create or replace function public.akatsuki_app_task_save(','R074 existing identity');
 const originalCall='v:=akatsuki_conditioned_save(old_id,null,p_title,p_body,p_due_at,p_category,p_repeat_days,p_timezone,p_source_app,p_request_id,p_conditions);';
 nativeApp=once(nativeApp,originalCall,`if old_id is null then
  v:=ga_private.rm_hold_c3b3_reminder_conditioned_save(t,old_id,null,p_title,p_body,p_due_at,p_category,p_repeat_days,p_timezone,p_source_app,p_request_id,p_conditions);
 else ${originalCall} end if;`,'R074 explicit new-root path');
 const cleanupStart=' if old_id is null then\n  select task_id into provisional',start=nativeApp.indexOf(cleanupStart),end=nativeApp.indexOf('\n end if;',start);
 assert.ok(start>=0&&end>start,'R074 exact provisional cleanup block');
 const cleanup=nativeApp.slice(start,end+'\n end if;'.length);
 assert.ok(cleanup.includes("source_task_id<>'legacy-broadcast:'||v::text"));
 assert.ok(cleanup.includes('delete from akatsuki_tasks where id=provisional and user_id=auth.uid();'));
 nativeApp=once(nativeApp,cleanup,` if old_id is null then
  select task_id into provisional from akatsuki_broadcasts where id=v and user_id=auth.uid();
  if provisional is distinct from t then raise exception 'RM_HOLD_REMINDER_ROOT_CHANGED' using errcode='42501';end if;
 end if;`,'R074 no provisional identity');
 const nativeConversion=once(conversion,
  "v:=akatsuki_broadcast_create(p_title,p_body,p_due_at,'general',p_repeat_days,p_timezone,p_app,p_id);",
  "v:=ga_private.rm_hold_c3b3_reminder_create(r.task_id,p_title,p_body,p_due_at,'general',p_repeat_days,p_timezone,p_app,p_id);",
  'R067 exact owner-rule root');
 const signatures=[
  ['public.akatsuki_broadcast_add(text,text,timestamp with time zone,text)',add],
  ['public.akatsuki_broadcast_create(text,text,timestamp with time zone,text,integer,text,text,uuid)',create],
  ['public.akatsuki_conditioned_save(uuid,uuid,text,text,timestamp with time zone,text,integer,text,text,uuid,jsonb)',conditioned],
  ['public.akatsuki_app_task_save(text,text,text,text,text,text,timestamp with time zone,text,integer,text,uuid,jsonb,uuid)',app],
  ['public.akatsuki_broadcast_rule_to_time(uuid,text,text,timestamp with time zone,integer,text,text)',conversion]
 ];
 const runtimeCheck=`do $reminder_source$ declare e record;p regprocedure;begin
 for e in select * from (values ${signatures.map(([signature,def])=>'('+quote(signature)+','+quote(sourceHash(def))+')').join(',')}) v(signature,hash) loop
  p:=to_regprocedure(e.signature);
  if p is null or not exists(select from pg_proc f where f.oid=p and f.prokind='f' and f.prosecdef
   and f.prolang=(select oid from pg_language where lanname='plpgsql') and pg_get_userbyid(f.proowner)='postgres'
   and f.proconfig=array['search_path=public'] and md5(replace(f.prosrc,chr(13),''))=e.hash)
  or has_function_privilege('anon',p,'EXECUTE') or not has_function_privilege('authenticated',p,'EXECUTE')
  then raise exception 'RM C3B3 reminder public source or ACL changed: %',e.signature;end if;
 end loop;
end $reminder_source$;
`;
 const preservePublic=(signature,definition,label)=>`do $reminder_public$ declare before_value jsonb;after_value jsonb;begin
 select to_jsonb(f)-'prosrc' into before_value from pg_proc f where oid=${quote(signature)}::regprocedure;
 execute $source_native$${definition}$source_native$;
 select to_jsonb(f)-'prosrc' into after_value from pg_proc f where oid=${quote(signature)}::regprocedure;
 if before_value is distinct from after_value then raise exception '${label} public identity/default/ACL changed';end if;
end $reminder_public$;
`;
 const installClones=nativeAdd+'\n'+nativeCreate+'\n'+nativeConditioned+`
revoke all on function ga_private.rm_hold_c3b3_reminder_add(uuid,text,text,timestamptz,text),
 ga_private.rm_hold_c3b3_reminder_create(uuid,text,text,timestamptz,text,integer,text,text,uuid),
 ga_private.rm_hold_c3b3_reminder_conditioned_save(uuid,uuid,uuid,text,text,timestamptz,text,integer,text,text,uuid,jsonb)
 from public,anon,authenticated,service_role;
`+preservePublic(signatures[3][0],nativeApp,'RM C3B3 R074')+
   preservePublic(signatures[4][0],nativeConversion,'RM C3B3 R067');
 const template=await readFile(new URL('./rm-a4d2c3b3-reminder-guards.sql',import.meta.url),'utf8');
 return once(template,'-- RM_C3B3_NATIVE_CLONES',runtimeCheck+installClones,'C3B3 exact native insertion');
}
export async function installC3b3ReminderGuards({sql}){
 await sql("set rm_a4d2c.fixture='synthetic-only';\n"+await reminderProtectionPrototype());
}
export {seedC3b3ReminderHistory,c3b3ReminderAcceptance} from './rm-a4d2c3b3-reminder-local.mjs';
