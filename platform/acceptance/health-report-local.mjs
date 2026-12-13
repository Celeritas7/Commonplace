// Guarded real disposable stack only. The private report helper is exercised
// independently; no global monitoring, backup, recovery or cron job is run.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {assertSharedEvidenceUnchanged} from './acceptance-evidence.mjs';
const lit=x=>"'"+String(typeof x==='object'?JSON.stringify(x):x).replaceAll("'","''")+"'";
export async function healthReportAcceptance({actors,sql,check,withBlockedWriter}){
 const [a,b]=actors;
 await check('Review 3 real health report drain rechecks committed terminal and payload changes, retains held work and denies browser wrappers',async()=>{
  // Extend only the synthetic R009 violation catalog with the exact R025 field.
  await sql('alter table public.akatsuki_violations add column if not exists code text');
  assert.equal(await sql("select count(*) from public.akatsuki_requests where to_app='hub' and kind='health.report' and status='pending'"),'0');
  const ids=()=>sql("select jsonb_agg(jsonb_build_array(p.oid,p.proowner,p.proacl,pg_get_function_arguments(p.oid),p.proargnames) order by p.oid) from pg_proc p where p.oid in ('public.akatsuki_health_check()'::regprocedure,'public.akatsuki_health_flag(uuid,text,text,text,text,jsonb,jsonb,interval)'::regprocedure)");
  const tables=[['public.akatsuki_requests','seq'],['public.akatsuki_violations','seq'],['public.akatsuki_health_targets','user_id,id'],['public.akatsuki_health_counts','user_id,target,grp'],['public.akatsuki_state','user_id,doc,path,item_key'],['public.akatsuki_backup','user_id,day,tbl'],['ga_private.roadmap_consumer_received','auth_user_id,seq'],['ga_private.roadmap_consumer_acknowledged','auth_user_id,seq'],['ga_private.state_recovery_receipts','auth_user_id,request_id']];
  const evidence=()=>sql("select jsonb_build_object("+tables.map(([t,order])=>lit(t)+",(select jsonb_build_array(count(*),md5(coalesce(jsonb_agg(to_jsonb(r) order by "+order+"),'[]')::text)) from "+t+" r)").join(',')+",'clock',(select jsonb_build_object('last_value',last_value,'is_called',is_called) from public.akatsuki_seq))");
  const start=await evidence(),acl=await ids();
  await sql(await readFile(new URL('../operations/general-apps/40_health_report_processing.sql',import.meta.url),'utf8'));
  assertSharedEvidenceUnchanged(start,await evidence(),'health report installation');assert.equal(await ids(),acl);
  for(const role of ['anon','authenticated','service_role'])
   assert.equal(await sql("select has_function_privilege("+lit(role)+",'ga_private.health_report_drain()','execute')"),'f');
  const claim="set local role authenticated;select set_config('request.jwt.claim.sub',"+lit(a.id)+",true);";
  for(const [name,call] of [['job','public.akatsuki_health_check()'],['drain','ga_private.health_report_drain()'],['flag',"public.akatsuki_health_flag("+lit(b.id)+"::uuid,'AK404','wf','health.report','forged',null,null,null)"]]){
   const wrapper='public.fixture_health40_'+name+'()';
   await sql("create function "+wrapper+" returns int language sql security definer set search_path='' as $wrapper$select "+call+"$wrapper$;grant execute on function "+wrapper+" to authenticated");
   try{await assert.rejects(()=>sql('begin;'+claim+'select '+wrapper+';commit;'),/Privileged health job required/);}
   finally{await sql('drop function '+wrapper);}
  }
  assertSharedEvidenceUnchanged(start,await evidence(),'health report wrapper denial');
  const prefix='review3-health40-'+randomUUID(),keys={};
  const good=id=>({build:'synthetic',device:'test',checks:[{id,ok:false,n:1,prev:9}]});
  const add=async(name,owner,payload,tail='')=>{
   const key=prefix+':'+name;keys[name]=key;
   await sql("insert into public.akatsuki_requests(user_id,from_app,to_app,kind,src_addr,payload,idempotency_key) values("+[lit(owner),lit('wf'),lit('hub'),lit('health.report'),lit({fixture:true}),lit(payload),lit(key)].join(',')+");"+tail);
   return Number(await sql("select seq from public.akatsuki_requests where idempotency_key="+lit(key)));
  };
  const first=await add('terminal',a.id,good('stale-terminal'));
  const change=await add('changed',a.id,good('stale-payload'));
  const valid=await add('valid',b.id,good('original-valid'));
  await add('malformed',a.id,{checks:[{id:'bad',ok:'false'}]});
  await add('deferred',b.id,good('deferred'));
  await sql("update public.akatsuki_requests set next_try_at=now()+interval '1 day' where idempotency_key="+lit(keys.deferred));
  const row=name=>sql("select to_jsonb(q) from public.akatsuki_requests q where idempotency_key="+lit(keys[name])).then(JSON.parse);
  const held={malformed:await row('malformed'),deferred:await row('deferred')},validBefore=await row('valid');
  const before=JSON.parse(await evidence());
  await withBlockedWriter(201,"update public.akatsuki_requests set status='rejected',delivered_at=now() where seq="+first+";update public.akatsuki_requests set payload="+lit(good('committed-payload'))+"::jsonb where seq="+change,
   "select ga_private.health_report_drain();",null);
  assert.equal((await row('terminal')).status,'rejected');
  const changed=await row('changed'),saved=await row('valid');
  assert.equal(changed.status,'delivered');assert.deepEqual(changed.payload,good('committed-payload'));
  assert.deepEqual(saved,{...validBefore,status:'delivered',delivered_at:saved.delivered_at,next_try_at:null});
  assert.deepEqual(await row('malformed'),held.malformed);assert.deepEqual(await row('deferred'),held.deferred);
  const findings=JSON.parse(await sql("select coalesce(jsonb_agg(jsonb_build_object('owner',user_id,'path',path,'seq',after_val->>'seq') order by path),'[]') from public.akatsuki_violations where code='AK404' and after_val->>'seq' in ("+[first,change,valid].map(lit).join(',')+")"));
  assert.deepEqual(findings,[{owner:a.id,path:'committed-payload',seq:String(change)},{owner:b.id,path:'original-valid',seq:String(valid)}]);
  const after=JSON.parse(await evidence());
  for(const key of Object.keys(before))if(!['public.akatsuki_requests','public.akatsuki_violations','clock'].includes(key))assert.deepEqual(after[key],before[key],'Health report changed unrelated evidence: '+key);
  const noOp=await evidence();
  assert.equal(await sql('select ga_private.health_report_drain()'),'0');
  assertSharedEvidenceUnchanged(noOp,await evidence(),'health report no-op repeat');
 });
}
