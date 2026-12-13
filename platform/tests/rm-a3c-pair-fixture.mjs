// Only synthetic inputs for isolated and local acceptance.
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
export const reminderFixture=await readFile(new URL('./rm-a3c-reminder-fixture.sql',import.meta.url),'utf8');
const lit=x=>"'"+String(x).replaceAll("'","''")+"'";
const json=x=>lit(JSON.stringify(x))+'::jsonb';
export function pairFixture(owner,foreign){
 const linked=randomUUID(),other=randomUUID(),link=randomUUID(),parent=randomUUID(),child=randomUUID(),unrelated=randomUUID();
 const comparison=randomUUID(),suggestion='rm-a3c-'+randomUUID(),sourceReminder=randomUUID(),nativeReminder=randomUUID(),foreignReminder=randomUUID();
 const address={board_id:"board'quoted",item_key:"study:日本語",sub_id:"item\\original",opaque:{keep:"original",order:[1,2]}};
 const input={owner_id:owner,link_id:link,linked_task_id:linked,other_task_id:other,source_seq:450001,address};
 const wfReminder=JSON.stringify([address.board_id,address.item_key,address.sub_id]);
 const tags=[address.board_id,address.item_key,address.sub_id].join('/');
 // Tags use ARRAY expressions, not JSON values; preserve source text exactly.
 const tagArray=a=>'array['+a.map(lit).join(',')+']::text[]';
 const row=(id,uid,title,kind,parentId,tags)=>[lit(id),lit(uid),lit(title),lit(kind),parentId?lit(parentId):'null',tagArray(tags)].join(',');
 const request=(seq,uid,from,to,kind,addr,payload,status='pending',clock=null)=>'('+[seq,lit(uid),lit(from),lit(to),lit(kind),json(addr),json(payload),lit('rm-a3c-'+seq),lit(status),clock?lit(clock):'null',status==='delivered'?'now()':'null'].join(',')+')';
 const stateRows=[
  [owner,'task_tags','rm',tags,'rm',{type:'study'}],
  [owner,'roadmap_now','suggestion','','rm',{id:suggestion,task:address,title:'PRIVATE_FIXTURE_TITLE'}]
 ];
 const sql=[
  "insert into public.roadmap_tasks(id,user_id,title,kind,parent_id,tags) values "+
   [row(parent,owner,'Private folder','group',null,['lang']),row(linked,owner,'PRIVATE_FIXTURE_TITLE','task',parent,['wf','lang']),
    row(other,owner,'Different title, unlinked','task',parent,['wf','lang']),row(child,owner,'Dependent child','task',other,['lang']),
    row(unrelated,foreign,'FOREIGN_FIXTURE_SECRET','task',null,['wf'])].map(x=>'('+x+')').join(',')+';',
  "insert into public.akatsuki_requests(seq,user_id,from_app,to_app,kind,src_addr,payload,idempotency_key,status,src_clock,delivered_at) values "+
   [request(450001,owner,'wf','rm','task.upsert',address,{title:'PRIVATE_FIXTURE_TITLE',done:false},'delivered','source-clock'),
    request(450002,owner,'rm','wf','task.done',address,{...address,at:'2026-12-01T00:00:00Z'},'pending'),
    request(450003,owner,'jlpt','rm','session.completed',{id:'study-1'},{task_id:other,duration_min:15},'pending'),
    request(450004,foreign,'wf','rm','task.upsert',address,{title:'FOREIGN_FIXTURE_SECRET'},'pending')].join(',')+';',
  "insert into public.akatsuki_links(id,user_id,a_app,a_addr,a_clock,b_app,b_addr,kind,seq,source) values("+
   [lit(link),lit(owner),"'wf'",json(address),"'source-clock'","'rm'",json({id:linked}),"'task.upsert'",450001,"'wf'"].join(',')+");",
  "insert into public.roadmap_study_sessions(user_id,task_id,day_key,source,completed_at) values("+lit(owner)+","+lit(linked)+",'2026-12-01','manual',now()),("+lit(owner)+","+lit(other)+",'2026-12-01','manual',now());",
  "insert into public.roadmap_daily_logs(user_id,task_id,notes) values("+lit(owner)+","+lit(other)+",'PRIVATE_FIXTURE_NOTES');",
  "insert into public.roadmap_task_resources(user_id,task_id,label,url) values("+lit(owner)+","+lit(other)+",'Private resource','https://example.invalid/private');",
  "insert into public.roadmap_comparisons(id,user_id,task_id,title) values("+lit(comparison)+","+lit(owner)+","+lit(other)+",'Private comparison');",
  "insert into public.roadmap_comparison_items(user_id,comparison_id,name) values("+lit(owner)+","+lit(comparison)+",'Private item');",
  "insert into public.roadmap_suggestions(id,user_id,task,rm_task_id,title,say,until) values("+[lit(suggestion),lit(owner),json(address),lit(linked),"'Private suggestion'","'Private speech'","now()+interval '1 hour'"].join(',')+");",
  "insert into public.roadmap_suggestion_answers(user_id,seq,suggestion_id,from_app,action) values("+[lit(owner),450005,lit(suggestion),"'wf'","'start'"].join(',')+");",
  "insert into public.akatsuki_state(user_id,doc,path,item_key,owner_app,updated_by,value) values "+stateRows.map(([uid,d,p,k,a,v])=>'('+[lit(uid),lit(d),lit(p),lit(k),lit(a),lit(a),json(v)].join(',')+')').join(',')+';',
  "insert into public.akatsuki_tasks(id,user_id,source_app,source_task_id,title) values "+
   [[sourceReminder,owner,'wf',wfReminder,'Shared origin reminder'],[nativeReminder,owner,'rm','task:'+other,'Old native reminder'],[foreignReminder,foreign,'wf',wfReminder,'FOREIGN_FIXTURE_SECRET']].map(x=>'('+x.map(lit).join(',')+')').join(',')+';',
  "insert into public.akatsuki_broadcasts(user_id,task_id,title) values("+lit(owner)+","+lit(sourceReminder)+",'Source occurrence'),("+lit(owner)+","+lit(nativeReminder)+",'Native occurrence'),("+lit(foreign)+","+lit(foreignReminder)+",'Foreign occurrence');",
  "insert into public.akatsuki_broadcast_rules(user_id,task_id,title) values("+lit(owner)+","+lit(nativeReminder)+",'Native rule');",
  "insert into public.akatsuki_task_conditions(user_id,task_id,mode,window_start,window_end) values("+lit(owner)+","+lit(sourceReminder)+",'time','09:00','10:00');",
  "insert into public.akatsuki_task_events(user_id,task_id,event_type,details) values("+lit(owner)+","+lit(nativeReminder)+",'done','{\"fixture\":\"private\"}');"
 ].join('\n');
 return {input,sql,ids:{linked,other,link,parent,child,comparison,sourceReminder,nativeReminder,unrelated},address};
}
export function bucket(report,side,kind){
 const matches=report.buckets.filter(b=>b.side===side&&b.kind===kind);
 if(matches.length!==1)throw Error('Missing exact bucket '+side+'/'+kind);
 return matches[0];
}
export const preservedEvidenceSql="select jsonb_build_object('tasks',(select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]') from public.roadmap_tasks t),'sessions',(select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]') from public.roadmap_study_sessions t),'logs',(select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]') from public.roadmap_daily_logs t),'resources',(select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]') from public.roadmap_task_resources t),'comparisons',(select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]') from public.roadmap_comparisons t),'items',(select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]') from public.roadmap_comparison_items t),'suggestions',(select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]') from public.roadmap_suggestions t),'answers',(select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]') from public.roadmap_suggestion_answers t),'requests',(select coalesce(jsonb_agg(to_jsonb(t) order by seq),'[]') from public.akatsuki_requests t),'links',(select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]') from public.akatsuki_links t),'state',(select coalesce(jsonb_agg(to_jsonb(t) order by user_id,doc,path,item_key),'[]') from public.akatsuki_state t),'reminders',(select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]') from public.akatsuki_tasks t),'occurrences',(select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]') from public.akatsuki_broadcasts t),'rules',(select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]') from public.akatsuki_broadcast_rules t),'conditions',(select coalesce(jsonb_agg(to_jsonb(t) order by task_id),'[]') from public.akatsuki_task_conditions t),'history',(select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]') from public.akatsuki_task_events t),'audio',(select coalesce(jsonb_agg(to_jsonb(t) order by lang,key),'[]') from public.akatsuki_audio t),'clock',(select jsonb_build_object('last_value',last_value,'is_called',is_called) from public.akatsuki_seq))";
