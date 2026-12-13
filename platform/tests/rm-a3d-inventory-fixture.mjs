// Synthetic owner-wide classification witnesses, shared by native and real DB tests.
import {randomUUID} from 'node:crypto';
import {pairFixture} from './rm-a3c-pair-fixture.mjs';
const lit=x=>"'"+String(x).replaceAll("'","''")+"'";
const json=x=>lit(JSON.stringify(x))+'::jsonb';
export function inventoryFixture(owner,foreign){
 const seed=pairFixture(owner,foreign), {address,ids}=seed;
 const names=['duplicate','missingLink','orphan','ambiguous','sameTitle','missingTarget','malformedTarget'];
 const extra=Object.fromEntries(names.map(n=>[n,randomUUID()]));
 const src=n=>({...address,sub_id:'fixture-'+n});
 const sourceMissing=src('no-link'),sourceBroken=src('broken-target'),second=src('second');
 const rows=names.map(n=>"("+[lit(extra[n]),lit(owner),lit('PRIVATE_FIXTURE_TITLE'),"'task'",lit(ids.parent),
  n==='orphan'?"array['orphaned']":"array['wf','lang']"].join(',')+")");
 const suggestions=[
  [extra.duplicate,address],[extra.missingLink,sourceMissing],
  [extra.ambiguous,address],[extra.ambiguous,second],[extra.missingTarget,sourceBroken]
 ].map(([id,a])=>"("+[lit('rm-a3d-'+randomUUID()),lit(owner),json(a),lit(id),"'PRIVATE_FIXTURE_TITLE'","'PRIVATE_FIXTURE_NOTES'","now()+interval '1 hour'"].join(',')+")");
 const req=(seq,a)=>"("+[seq,lit(owner),"'wf'","'rm'","'task.upsert'",json(a),json({title:'PRIVATE_FIXTURE_TITLE'}),lit('rm-a3d-'+seq),"'delivered'","now()","'source-clock'"].join(',')+")";
 const link=(a,target,seq)=>"("+[lit(owner),"'wf'",json(a),"'rm'",json(target),"'task.upsert'",seq,"'wf'","'source-clock'"].join(',')+")";
 const sql=seed.sql+"\n"+[
  "insert into public.roadmap_tasks(id,user_id,title,kind,parent_id,tags) values "+rows.join(',')+";",
  "insert into public.roadmap_suggestions(id,user_id,task,rm_task_id,title,say,until) values "+suggestions.join(',')+";",
  "insert into public.akatsuki_requests(seq,user_id,from_app,to_app,kind,src_addr,payload,idempotency_key,status,delivered_at,src_clock) values "+[req(451001,sourceMissing),req(451002,sourceBroken),req(451003,src('malformed-target'))].join(',')+";",
  "insert into public.akatsuki_links(user_id,a_app,a_addr,b_app,b_addr,kind,seq,source,a_clock) values "+[link(sourceBroken,{id:randomUUID()},451002),link(src('malformed-target'),{id:extra.malformedTarget,opaque:true},451003)].join(',')+";"
 ].join('\n');
 return {...seed,sql,input:{...seed.input,expected_count:1+names.length},extra};
}
export function candidate(report,id){
 const found=report.candidates.filter(t=>t.id===id);
 if(found.length!==1)throw Error('Missing exact synthetic candidate');
 return found[0];
}
