// Only called from the guarded disposable full-stack runner. No hosted jobs.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {assertSharedEvidenceUnchanged} from './acceptance-evidence.mjs';
const lit=x=>"'"+String(x).replaceAll("'","''")+"'";
export async function healthRegistryAcceptance({actors,sql,check,data,pause}){
 const tables=['akatsuki_health_targets','akatsuki_health_counts'];
 await check('Review 3 health registry preserves owner reads and privileged custody, removes browser mutation',async()=>{
  await sql(await readFile(new URL('../tests/health-registry-source-fixture.sql',import.meta.url),'utf8'));
  for(const a of actors)await sql("insert into public.akatsuki_health_targets(user_id,id,app,relation) values("+lit(a.id)+",'fixture','wf','akatsuki_fixture_health_view');insert into public.akatsuki_health_counts(user_id,target,grp,app,n) values("+lit(a.id)+",'fixture','*','wf',1);");
  const evidence=()=>sql("select jsonb_build_object("+['akatsuki_health_targets','akatsuki_health_counts','akatsuki_state','akatsuki_requests','akatsuki_links','akatsuki_backup'].map((t,i)=>lit(t)+",(select jsonb_build_array(count(*),md5(coalesce(jsonb_agg(to_jsonb(r) order by "+['user_id,id','user_id,target,grp','user_id,doc,path,item_key','seq','id','user_id,day,tbl'][i]+"),'[]')::text)) from public."+t+" r)").join(',')+",'clock',(select jsonb_build_object('last_value',last_value,'is_called',is_called) from public.akatsuki_seq))");
  const privilegeEvidence=()=>sql("select jsonb_build_object('retained_acl',(select jsonb_agg(jsonb_build_array(c.oid,x.grantee,x.grantor,x.privilege_type,x.is_grantable) order by c.oid,x.grantee,x.privilege_type) from pg_class c cross join lateral aclexplode(c.relacl) x where c.oid in ('public.akatsuki_health_targets'::regclass,'public.akatsuki_health_counts'::regclass) and (x.grantee not in ('anon'::regrole,'authenticated'::regrole) or x.privilege_type='SELECT')),'routines',(select jsonb_agg(to_jsonb(p) order by p.oid) from pg_proc p where p.oid in ('public.akatsuki_health_check()'::regprocedure,'public.akatsuki_health_flag(uuid,text,text,text,text,jsonb,jsonb,interval)'::regprocedure)))");
  const before=await evidence(),authority=await privilegeEvidence();
  for(const role of ['anon','authenticated'])for(const t of tables)
   await sql("begin;set local role "+role+";truncate public."+t+";rollback;");
  assertSharedEvidenceUnchanged(before,await evidence(),'health registry historical whole-table control');
  await sql(await readFile(new URL('../operations/general-apps/39_health_registry_integrity.sql',import.meta.url),'utf8'));
  assertSharedEvidenceUnchanged(before,await evidence(),'health registry closure');
  assert.equal(await privilegeEvidence(),authority);
  for(const role of ['anon','authenticated'])for(const t of tables){
   assert.equal(await sql("select has_table_privilege("+lit(role)+","+lit('public.'+t)+",'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN') or has_any_column_privilege("+lit(role)+","+lit('public.'+t)+",'INSERT,UPDATE,REFERENCES')"),'f');
   await assert.rejects(()=>sql("begin;set local role "+role+";truncate public."+t+";rollback;"),/permission denied/);
  }
  for(const actor of actors)for(const t of tables){
   let visible=false;
   for(let i=0;i<30;i++){
    const r=await actor.client.from(t).select('user_id');
    if(!r.error){assert.deepEqual(r.data,[{user_id:actor.id}]);visible=true;break;}
    assert.ok(['PGRST205','42P01'].includes(r.error.code),'Unexpected health registry read failure: '+r.error.code);await pause(100);
   }
   assert.ok(visible,'Health registry schema not visible');
   const foreign=actors.find(x=>x.id!==actor.id);
   assert.deepEqual(data(await actor.client.from(t).select('user_id').eq('user_id',foreign.id),'Foreign health registry read'),[]);
   const patch=t==='akatsuki_health_targets'?{backup:true}:{n:999};
   for(const result of [await actor.client.from(t).update(patch).eq('user_id',actor.id),await actor.client.from(t).delete().eq('user_id',actor.id)])
    assert.equal(result.error?.code,'42501','Browser health metadata mutation not denied');
  }
  for(const role of ['anon','authenticated'])
   assert.equal(await sql("select has_function_privilege("+lit(role)+",'public.akatsuki_health_check()','execute')"),'f');
  assertSharedEvidenceUnchanged(before,await evidence(),'health registry browser denials');
  // Test privileged table-write custody. Do not execute the global health
  // routine on the combined fixture; its original-body witness is native.
  await sql("set role service_role;update public.akatsuki_health_counts set n=2;reset role;");
  assert.equal(await sql('select count(*) from public.akatsuki_health_counts where n=2'),String(actors.length));
  const after=JSON.parse(await evidence()),original=JSON.parse(before);
  for(const key of Object.keys(original))if(key!=='akatsuki_health_counts')assert.deepEqual(after[key],original[key],'Health privileged write changed unrelated evidence: '+key);
  assert.equal(await privilegeEvidence(),authority);
 });
}
