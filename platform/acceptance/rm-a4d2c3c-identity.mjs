// Exact-source disposable identity correction; no production SQL or new RPC.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {reminderProtectionPrototype,reminderSourcePins} from './rm-a4d2c3b3-reminders.mjs';

const read=path=>readFile(new URL(path,import.meta.url),'utf8');
const blob=text=>createHash('sha1').update('blob '+Buffer.byteLength(text)+'\0').update(text).digest('hex');
const md5=text=>createHash('md5').update(text.replaceAll('\r','')).digest('hex');
const lit=value=>"'"+String(value).replaceAll("'","''")+"'";
const sourcePins=Object.freeze({
 'rm-a4d2c3b3-reminders.mjs':'7f983b1d7a130a7da9b7ee14bfa2bbe1fca1627d',
 'rm-a4d2c3b3-reminder-guards.sql':'701b0546c7e4a5a20a80624d27ac093bb8715c34',
 'rm-a4d2c3b3-replay-prototype.sql':'a74c556e917298f1692400f1cc4f9e80254c4050',
 'rm-a4d2c3b3-reminders/sources.json':'89693cb1837bd582ef6f0a95bc568583e4f790e2',
 'rm-a4d2c3c-identity-prototype.sql':'e06890bac232c54823d09da539d9910078b0025d'
});
export const c3cIdentityRoutines=Object.freeze([
 Object.freeze({signature:'ga_private.rm_hold_c3b3_preflight(text,jsonb,uuid,uuid)',
  originalHash:'71434efb2e340886d4d19bce12daee61',installedHash:'d08c7cef95018bb6ff242bf02694db04'}),
 Object.freeze({signature:'public.akatsuki_app_task_save(text,text,text,text,text,text,timestamp with time zone,text,integer,text,uuid,jsonb,uuid)',
  originalHash:'deaf3154b975f2725f3c3044e3d63b34',installedHash:'bc9b8e6547da915c7d83109d36aeb6d0'})
]);
const originalCheck=" if not exists(select from auth.users where id=actor and email_confirmed_at is not null and is_anonymous is false)\n or (p_surface<>'recovery' and coalesce(auth.jwt()->>'is_anonymous','false')<>'false')\n then raise exception 'RM_HOLD_REPLAY_READ_DENIED' using errcode='42501';end if;";
const lockingCheck=" -- Lock the current verified identity before any owner/request advisory wait.\n -- FOR SHARE conflicts with confirmation or anonymity revocation until commit.\n perform 1 from auth.users where id=actor and email_confirmed_at is not null and is_anonymous is false for share;\n if not found or (p_surface<>'recovery' and coalesce(auth.jwt()->>'is_anonymous','false')<>'false')\n then raise exception 'RM_HOLD_REPLAY_READ_DENIED' using errcode='42501';end if;";
const reminderPrelude="\nbegin\n perform ga_private.rm_hold_c3b3_preflight('reminder','{}'::jsonb,p_request_id);\n";
const sourceBody=(source,name)=>{
 const escaped=name.replaceAll('.','\\.');
 const matches=[...source.matchAll(new RegExp('create (?:or replace )?function '+escaped+'\\(','g'))];
 assert.equal(matches.length,1,'C3C exact named source '+name);
 const start=source.indexOf('$$',matches[0].index)+2,end=source.indexOf('$$;',start);
 assert.ok(start>1&&end>start,'C3C complete pinned body '+name);return source.slice(start,end);
};
async function checkedSources(){
 const inputs={...sourcePins,...Object.fromEntries(Object.entries(reminderSourcePins).map(([name,pin])=>['rm-a4d2c3b3-reminders/'+name,pin]))};
 const sources={},pins=[];
 for(const [name,pin] of Object.entries(inputs)){
  const text=await read('./'+name);assert.equal(blob(text),pin,'C3C identity input source drift: '+name);
  sources[name]=text;pins.push({path:'platform/acceptance/'+name,blob:pin});
 }
 const rendered=await reminderProtectionPrototype();
 const renderedReminderBlob=blob(rendered);
 assert.equal(renderedReminderBlob,'f6e2d8d26b1141643c6431bfe8012aac80cd0b5a','C3C exact B3 reminder adaptation drift');
 const preflight=sourceBody(sources['rm-a4d2c3b3-replay-prototype.sql'],'ga_private.rm_hold_c3b3_preflight');
 const reminder=sourceBody(rendered,'public.akatsuki_app_task_save');
 assert.equal(preflight.split(originalCheck).length,2,'C3C exact single verified-user predicate');
 const adapted=[preflight.replace(originalCheck,lockingCheck),reminderPrelude+reminder+(reminder.trimEnd().endsWith(';')?'':';')+'\nend\n'];
 for(const [index,original] of [preflight,reminder].entries()){
  assert.equal(md5(original),c3cIdentityRoutines[index].originalHash,'C3C independently derived original body');
  assert.equal(md5(adapted[index]),c3cIdentityRoutines[index].installedHash,'C3C independently derived adapted body');
 }
 return {sql:sources['rm-a4d2c3c-identity-prototype.sql'],sourcePins:pins,renderedReminderBlob};
}

const marker='C3C_IDENTITY:';
const identitySql="set search_path='';select "+lit(marker)+"||jsonb_build_object("+
 "'actor',current_user,'version',current_setting('server_version_num')::int/10000,"+
 "'functions',(select jsonb_agg((to_jsonb(p)-'prosrc'-'probin')||jsonb_build_object("+
 "'signature',p.oid::regprocedure::text,'body_hash',md5(replace(p.prosrc,chr(13),'')),'owner',pg_get_userbyid(p.proowner),"+
 "'language',(select lanname from pg_language where oid=p.prolang),"+
 "'public_execute',exists(select from aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a where a.grantee=0 and a.privilege_type='EXECUTE'),"+
 "'access',(select jsonb_agg(jsonb_build_object('role',r.rolname,'execute',has_function_privilege(r.oid,p.oid,'EXECUTE')) order by r.rolname) from pg_roles r where rolname in ('anon','authenticated','service_role'))) order by p.oid::regprocedure::text)"+
 ' from pg_proc p where p.oid in('+c3cIdentityRoutines.map(r=>lit(r.signature)+'::regprocedure').join(',')+')),'+
 "'replay',ga_private.rm_hold_c3b3_catalog())::text;";
async function readIdentity(sql){
 const output=await sql(identitySql),lines=output.split('\n').filter(line=>line.startsWith(marker));
 assert.equal(lines.length,1,'C3C exact identity catalog result');const result=JSON.parse(lines[0].slice(marker.length));
 assert.equal(result.actor,'postgres');assert.equal(result.version,17);
 assert.equal(result.functions.length,2);assert.equal(result.replay.routine_count,24);
 assert.equal(result.replay.preserved,true);assert.equal(result.replay.intact,true);return result;
}

// Accepts the merged C3C catalog's function records. Both initial and final
// catalog validation can enforce these pinned bodies without blessing a live
// function hash merely because it existed when the reference was captured.
function assertRoutineCatalog(functions,hashField){
 for(const [index,expected] of c3cIdentityRoutines.entries()){
  const matches=functions.filter(fn=>fn.signature===expected.signature);
  assert.equal(matches.length,1,'C3C exact identity routine '+expected.signature);const fn=matches[0];
  assert.equal(fn.body_hash,expected[hashField],'C3C identity body drift '+expected.signature);
  assert.equal(fn.owner,'postgres');assert.equal(fn.language,'plpgsql');assert.equal(fn.prokind,'f');
  assert.equal(fn.prosecdef,index===1);assert.equal(fn.proisstrict,false);assert.equal(fn.proleakproof,false);
  assert.equal(fn.provolatile,'v');assert.equal(fn.proparallel,'u');assert.equal(fn.proretset,false);
  assert.deepEqual(fn.proconfig,[index===1?'search_path=public':'search_path=""']);
  assert.equal(fn.pronargdefaults,index===1?1:2);assert.equal(fn.public_execute,false);
  const access=Object.fromEntries(fn.access.map(row=>[row.role,row.execute]));
  assert.equal(access.anon,false);assert.equal(access.authenticated,index===1);
  if(index===0)assert.equal(access.service_role,false);
 }
 return true;
}
export function assertC3cIdentityCatalog(functions){return assertRoutineCatalog(functions,'installedHash')}

export async function assertC3cIdentity({sql,baseline}){
 const inputs=await checkedSources(),current=await readIdentity(sql);assertC3cIdentityCatalog(current.functions);
 if(baseline){
  assert.deepEqual(current,baseline.catalog,'C3C installed identity OID/default/ACL/config or replay evidence changed');
  assert.deepEqual(inputs.sourcePins,baseline.sourcePins,'C3C identity source inputs changed');
 }
 return {routineCount:2,sourcePins:inputs.sourcePins,renderedReminderBlob:inputs.renderedReminderBlob,
  routines:current.functions.map(fn=>({signature:fn.signature,oid:fn.oid,bodyHash:fn.body_hash})),
  catalog:current,productionQualified:false};
}
export async function installC3cIdentity({sql}){
 const inputs=await checkedSources(),before=await readIdentity(sql);
 assertRoutineCatalog(before.functions,'originalHash');
 await sql("set rm_a4d2c.fixture='synthetic-only';\n"+inputs.sql);
 const installed=await assertC3cIdentity({sql});
 const metadata=functions=>functions.map(({body_hash,...rest})=>rest);
 assert.deepEqual(metadata(installed.catalog.functions),metadata(before.functions),'C3C identity original routine metadata changed');
 assert.deepEqual(installed.catalog.replay,before.replay,'C3C identity original replay evidence changed');
 return {...installed,originalMetadataPreserved:true};
}
