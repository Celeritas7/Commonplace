// Synthetic records in the complete disposable C3C graph only. No UI wiring,
// hosted installation, source ownership inference or automatic suggestion pick.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {isDeepStrictEqual} from 'node:util';

const protocol='rm-a5b1-native-completion-v1';
const readRpc='ga_roadmap_native_completion_snapshot';
const writeRpc='ga_roadmap_set_native_completion';
const receiptTable='ga_private.roadmap_native_completion_receipts';
const lit=value=>"'"+String(value).replaceAll("'","''")+"'";
const ident=value=>'"'+String(value).replaceAll('"','""')+'"';
const json=value=>lit(JSON.stringify(value))+'::jsonb';
const sqlValue=value=>value===null?'null':typeof value==='object'?json(value):lit(value);
const callSql=(name,args)=>'public.'+name+'('+Object.entries(args).map(([key,value])=>{
 assert.match(key,/^[a-z_]+$/);return key+'=>'+sqlValue(value);
}).join(',')+')';
const native=id=>({board_id:'rm',item_key:'rm:root',sub_id:id});
const withoutOwner=row=>{const {user_id,...rest}=row;return rest};
const keys=(value,expected)=>assert.deepEqual(Object.keys(value).sort(),expected.slice().sort());
const sameEvidence=(actual,expected,message)=>assert.ok(isDeepStrictEqual(actual,expected),message);
const scalarOutputLimit=32*1024*1024;
function scalarResult(output,marker){
 assert.equal(typeof output,'string','A5B1 scalar output must be text');
 assert.ok(Buffer.byteLength(output,'utf8')<=scalarOutputLimit,'A5B1 scalar output exceeds its bound');
 const results=output.split(/\r?\n/).filter(line=>line.startsWith(marker));
 assert.equal(results.length,1,'A5B1 requires exactly one complete scalar result');
 return results[0].slice(marker.length);
}

export async function nativeCompletionAcceptance(context){
 const {actors:[a,b],sql,client,data,check,evidence,mode='sql-only'}=context;
 assert.ok(['sql-only','signed-local'].includes(mode),'An explicit disposable qualification mode is required');
 assert.ok(a?.id&&b?.id&&a.id!==b.id&&a.client&&b.client);
 const groups=[];let accepted=0,refused=0;
 const verify=(name,run)=>check('A5B1 native completion '+name,async()=>{await run();groups.push(name)});
 const scalarRead=async(query,{before="set timezone='UTC';",after=''}={})=>{
  const marker='A5B1_READ_'+randomUUID()+':';
  // Frame one scalar inside PostgreSQL. psql emits SET/BEGIN/ROLLBACK command
  // tags; the SQL-only adapter does not. Neither may alter the selected bytes.
  const selected=query.trim().replace(/;$/,'');
  return scalarResult(await sql(before+'select '+lit(marker)+"||coalesce(("+selected+")::text,'');"+after),marker);
 };
 const invoke=(actor,args)=>actor.client.rpc(writeRpc,args);
 const rpc=async(actor,args)=>{
  const retained=()=>sql('select coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),\'[]\')::text from '+receiptTable+
   ' r where not(auth_user_id='+lit(actor.id)+' and request_id='+lit(args.p_request_id)+');');
  const before=await retained(),result=data(await invoke(actor,args),writeRpc);
  assert.equal(await retained(),before,'A native completion changed another original receipt');accepted++;return result;
 };
 const tableNames=JSON.parse(await sql("select jsonb_agg(jsonb_build_array(n.nspname,c.relname) order by n.nspname,c.relname) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','ga_private') and c.relkind='r';"));
 assert.ok(tableNames.some(([schema,name])=>schema==='ga_private'&&name==='roadmap_native_completion_receipts'));
 // Full PostgreSQL JSON text remains text through comparison. In particular,
 // an opaque JSON number above JS's safe integer limit is never re-encoded.
 const rowsSql=(except=[])=>"select jsonb_object_agg(name,value)::text from (values "+tableNames
  .filter(([schema,name])=>!except.includes(schema+'.'+name))
  .map(([schema,name])=>'('+lit(schema+'.'+name)+",(select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]') from "+ident(schema)+'.'+ident(name)+' r))')
  .concat(["('auth.users',(select coalesce(jsonb_agg(to_jsonb(r) order by id),'[]') from auth.users r))",
   "('akatsuki_seq',(select jsonb_build_object('last_value',last_value,'is_called',is_called) from public.akatsuki_seq))"])
  .join(',')+') snapshot(name,value);';
 const fullSql=rowsSql();
 const snapshot=async()=>({rows:await scalarRead(fullSql),prior:await evidence()});
 const unchanged=async(before,label)=>sameEvidence(await snapshot(),before,label+' changed application, private, Auth or clock evidence');
 const row=async(table,id)=>{
  assert.ok(['public.roadmap_tasks','public.roadmap_suggestions'].includes(table));
  return scalarRead('select coalesce((select to_jsonb(r)::text from '+table+' r where id='+lit(id)+"),'');");
 };
 const receipt=async request=>scalarRead('select coalesce((select to_jsonb(r)::text from '+receiptTable+' r where auth_user_id='+lit(a.id)+' and request_id='+lit(request)+"),'');");
 const read=async(taskId,suggestionId=null,actor=a)=>data(await actor.client.rpc(readRpc,{p_task_id:taskId,p_suggestion_id:suggestionId}),readRpc);
 const revision=async suggestionId=>scalarRead("select encode(sha256(convert_to(to_jsonb(s)::text,'UTF8')),'hex') from public.roadmap_suggestions s where id="+lit(suggestionId)+';');
 const args=async(taskId,done=true,suggestion={mode:'none'})=>({p_task_id:taskId,
  p_expected_updated_at:JSON.parse(await row('public.roadmap_tasks',taskId)).updated_at,p_done:done,
  p_suggestion:suggestion,p_request_id:randomUUID()});
 const exact=async suggestionId=>({mode:'exact',id:suggestionId,expected_revision:await revision(suggestionId)});
 const denied=async(input,{actor=a,code='42501',label='denied request'}={})=>{
  const before=await snapshot(),result=await invoke(actor,input);
  assert.equal(result.data,null,label+' returned a result');assert.equal(result.error?.code,code,label+' '+JSON.stringify(result.error));
  refused++;await unchanged(before,label);return result;
 };
 const deniedRead=async(taskId,suggestionId=null,{actor=a,code='42501',label='denied snapshot'}={})=>{
  const before=await snapshot(),result=await actor.client.rpc(readRpc,{p_task_id:taskId,p_suggestion_id:suggestionId});
  assert.equal(result.data,null,label+' returned a result');assert.equal(result.error?.code,code,label+' '+JSON.stringify(result.error));
  refused++;await unchanged(before,label);
 };
 const seedTask=async({id=randomUUID(),owner=a.id,parent=null,title='A5B1 synthetic ordinary task',tags=[],done=false,kind='task',streak=3,streakDay='2026-11-20'}={})=>{
  await sql('insert into public.roadmap_tasks(id,user_id,parent_id,title,tags,done,kind,streak,streak_day,updated_at) values('+
   [lit(id),lit(owner),sqlValue(parent),lit(title),tags===null?'null':'array['+tags.map(sqlValue).join(',')+']::text[]',sqlValue(done),sqlValue(kind),streak,sqlValue(streakDay),"clock_timestamp()-interval '2 days'"].join(',')+');');
  return id;
 };
 const seedSuggestion=async(taskId,{id='a5b1-suggestion-'+randomUUID(),owner=a.id,address=native(taskId),extra=''}={})=>{
  await sql('insert into public.roadmap_suggestions(id,user_id,rm_task_id,task,title,ctx,tone_step,say,made_at,until,answer,missed) values('+
   [lit(id),lit(owner),sqlValue(taskId),json(address),"'A5B1 exact native suggestion'",
    "'{\"opaque\":9007199254740993,\"nested\":{\"preserve\":null}}'::jsonb",'2',"'Retain exact synthetic words'","clock_timestamp()-interval '1 minute'","clock_timestamp()+interval '7 days'",'null','null'].join(',')+');'+extra);
  return id;
 };
 const currentResult=async(result,{taskId,suggestionId=null,requestId,replayed,taskChanged,suggestionChanged,mode:selection='none'}={})=>{
  keys(result,['protocol','task','suggestion','request_id','replayed','original_task_changed','original_suggestion_changed','suggestion_mode']);
  assert.equal(result.protocol,protocol);assert.equal(result.request_id,requestId);assert.equal(result.replayed,replayed);
  assert.equal(result.original_task_changed,taskChanged);assert.equal(result.original_suggestion_changed,suggestionChanged);assert.equal(result.suggestion_mode,selection);
  assert.deepEqual(result.task,withoutOwner(JSON.parse(await row('public.roadmap_tasks',taskId))));
  if(suggestionId){keys(result.suggestion,['id','revision','before_image']);assert.equal(result.suggestion.id,suggestionId);
   assert.equal(result.suggestion.revision,await revision(suggestionId));assert.equal(result.suggestion.before_image,await row('public.roadmap_suggestions',suggestionId));
  }else assert.equal(result.suggestion,null);
 };
 const allowedDelta=async(taskId,suggestionId=null)=>{
  const preserved=await scalarRead(rowsSql(['public.roadmap_tasks','public.roadmap_suggestions',receiptTable]));
  const otherTasks=await sql('select coalesce(jsonb_agg(to_jsonb(t) order by id),\'[]\')::text from public.roadmap_tasks t where id<>'+lit(taskId)+';');
  const otherSuggestions=await sql('select coalesce(jsonb_agg(to_jsonb(s) order by id),\'[]\')::text from public.roadmap_suggestions s'+(suggestionId?' where id<>'+lit(suggestionId):'')+';');
  return {preserved,otherTasks,otherSuggestions};
 };
 const assertOnlyDoneChanged=(before,after,done)=>{
  assert.equal(after.done,done);assert.notEqual(after.updated_at,before.updated_at);
  const {done:oldDone,updated_at:oldStamp,...oldOther}=before,{done:newDone,updated_at:newStamp,...newOther}=after;
  assert.deepEqual(newOther,oldOther,'Native completion changed a non-completion task field');
 };
 const fullReceipt=async(input,{taskBefore,taskAfter,suggestionBefore=null,suggestionAfter=null,taskChanged,suggestionChanged})=>{
  const saved=JSON.parse(await receipt(input.p_request_id));
  keys(saved,['auth_user_id','request_id','task_id','payload','before_task','after_task','before_suggestion','after_suggestion','task_changed','suggestion_changed','created_at']);
  assert.equal(saved.auth_user_id,a.id);assert.equal(saved.request_id,input.p_request_id);assert.equal(saved.task_id,input.p_task_id);
  assert.equal(saved.task_changed,taskChanged);assert.equal(saved.suggestion_changed,suggestionChanged);assert.ok(saved.created_at);
  assert.equal(await sql('select payload is not distinct from jsonb_build_object(\'task_id\','+lit(input.p_task_id)+'::uuid,\'expected_updated_at\',extract(epoch from '+
   lit(input.p_expected_updated_at)+'::timestamptz),\'done\','+lit(input.p_done)+'::boolean,\'suggestion\','+json(input.p_suggestion)+') from '+receiptTable+
   ' where auth_user_id='+lit(a.id)+' and request_id='+lit(input.p_request_id)+';'),'t','Receipt did not retain the exact original request');
  // Compare in PostgreSQL so the unsafe opaque numeric token is not rounded by
  // a JavaScript parse/stringify of the original suggestion beforeimage.
  for(const [field,expected] of [['before_task',taskBefore],['after_task',taskAfter],['before_suggestion',suggestionBefore],['after_suggestion',suggestionAfter]]){
   const got=await sql('select coalesce(('+ident(field)+')::text,\'null\') from '+receiptTable+' where auth_user_id='+lit(a.id)+' and request_id='+lit(input.p_request_id)+';');
   assert.equal(got,expected??'null','Receipt '+field+' did not preserve the full exact row');
  }
 };
 let ordinary,ordinarySuggestion,ordinaryRequest,ordinaryReceipt,exactTask,exactId,exactRequest,exactReceipt;

 await verify('explicit none changes one native task and exact replay has no second effect',async()=>{
  const wireValue=String.raw`{"opaque":9007199254740993,"text":"keep\nspaces  ","nullable":null}`;
  const wireQuery='select '+lit(wireValue)+'::jsonb::text';
  const wireExpected=await sql(wireQuery+';'),wire=await scalarRead(wireQuery,{before:"begin;set local timezone='UTC';",after:'rollback;'});
  assert.equal(wire,wireExpected,'Scoped transaction reads changed full PostgreSQL JSON text');
  assert.match(wire,/9007199254740993/);assert.match(wire,/keep\\nspaces  /);
  const wireMarker='A5B1_READ_'+randomUUID()+':';
  assert.equal(scalarResult('BEGIN\nSET\n'+wireMarker+wire+'\nROLLBACK\n',wireMarker),wire);
  assert.equal(scalarResult('SET\r\n'+wireMarker+'\r\nROLLBACK\r\n',wireMarker),'');
  assert.equal(await scalarRead('select null::text'),'','A missing row must retain its empty scalar result');
  assert.throws(()=>scalarResult('BEGIN\nSET\nROLLBACK\n',wireMarker),/exactly one complete scalar result/);
  assert.throws(()=>scalarResult('SET\n'+wireMarker+wire+'\n'+wireMarker+wire+'\nROLLBACK\n',wireMarker),/exactly one complete scalar result/);
  assert.throws(()=>scalarResult('x'.repeat(scalarOutputLimit+1),wireMarker),/exceeds its bound/);
  ordinary=await seedTask();ordinarySuggestion=await seedSuggestion(ordinary);
  const beforeRaw=await row('public.roadmap_tasks',ordinary),beforeTask=JSON.parse(beforeRaw),preserved=await allowedDelta(ordinary);
  ordinaryRequest=await args(ordinary);const result=await rpc(a,ordinaryRequest);
  await currentResult(result,{taskId:ordinary,requestId:ordinaryRequest.p_request_id,replayed:false,taskChanged:true,suggestionChanged:false});
  assertOnlyDoneChanged(beforeTask,JSON.parse(await row('public.roadmap_tasks',ordinary)),true);
  sameEvidence(await allowedDelta(ordinary),preserved,'Mode none changed unrelated or suggestion evidence');
  ordinaryReceipt=await receipt(ordinaryRequest.p_request_id);assert.ok(ordinaryReceipt);
  await fullReceipt(ordinaryRequest,{taskBefore:beforeRaw,taskAfter:await row('public.roadmap_tasks',ordinary),taskChanged:true,suggestionChanged:false});
  const before=await snapshot();await currentResult(await rpc(a,ordinaryRequest),{taskId:ordinary,requestId:ordinaryRequest.p_request_id,replayed:true,taskChanged:true,suggestionChanged:false});
  await unchanged(before,'Exact lost-response replay');assert.equal(await receipt(ordinaryRequest.p_request_id),ordinaryReceipt);
 });

 await verify('no-op and untick retain suggestion, streak and study history; old retry returns newer task',async()=>{
  const noChange=await args(ordinary,true),beforeTask=await row('public.roadmap_tasks',ordinary),preserved=await allowedDelta(ordinary);
  await currentResult(await rpc(a,noChange),{taskId:ordinary,requestId:noChange.p_request_id,replayed:false,taskChanged:false,suggestionChanged:false});
  assert.equal(await row('public.roadmap_tasks',ordinary),beforeTask);sameEvidence(await allowedDelta(ordinary),preserved,'No-op changed unrelated evidence');
  const untick=await args(ordinary,false);await currentResult(await rpc(a,untick),{taskId:ordinary,requestId:untick.p_request_id,replayed:false,taskChanged:true,suggestionChanged:false});
  assertOnlyDoneChanged(JSON.parse(beforeTask),JSON.parse(await row('public.roadmap_tasks',ordinary)),false);
  sameEvidence(await allowedDelta(ordinary),preserved,'Untick changed unrelated evidence');
  await sql('update public.roadmap_tasks set title=\'A5B1 newer metadata must survive\' where id='+lit(ordinary)+';');
  const newer=await snapshot();const replay=await rpc(a,ordinaryRequest);
  assert.equal(replay.task.done,false);assert.equal(replay.task.title,'A5B1 newer metadata must survive');
  await currentResult(replay,{taskId:ordinary,requestId:ordinaryRequest.p_request_id,replayed:true,taskChanged:true,suggestionChanged:false});
  await unchanged(newer,'Replay after newer completion and metadata');assert.equal(await receipt(ordinaryRequest.p_request_id),ordinaryReceipt);
 });

 await verify('exact suggestion snapshot supplies opaque full-row revision and completion is atomic',async()=>{
  exactTask=await seedTask();exactId=await seedSuggestion(exactTask,{address:{...native(exactTask),item_key:'historical:original-slot',opaque:{keep:'日本語',nullValue:null}}});
  await seedSuggestion(exactTask,{id:'a5b1-newer-unselected-'+randomUUID()});
  const beforeRead=await snapshot(),view=await read(exactTask,exactId);
  keys(view,['protocol','task','suggestion']);assert.equal(view.protocol,protocol);assert.deepEqual(view.task,withoutOwner(JSON.parse(await row('public.roadmap_tasks',exactTask))));
  keys(view.suggestion,['id','revision','before_image']);assert.equal(view.suggestion.id,exactId);assert.equal(view.suggestion.revision,await revision(exactId));
  assert.equal(view.suggestion.before_image,await row('public.roadmap_suggestions',exactId));assert.match(view.suggestion.before_image,/9007199254740993/);
  await unchanged(beforeRead,'Exact snapshot');
  const taskBeforeRaw=await row('public.roadmap_tasks',exactTask),taskBefore=JSON.parse(taskBeforeRaw),suggestionBefore=await row('public.roadmap_suggestions',exactId),preserved=await allowedDelta(exactTask,exactId);
  exactRequest=await args(exactTask,true,{mode:'exact',id:exactId,expected_revision:view.suggestion.revision});
  const result=await rpc(a,exactRequest);await currentResult(result,{taskId:exactTask,suggestionId:exactId,requestId:exactRequest.p_request_id,replayed:false,taskChanged:true,suggestionChanged:true,mode:'exact'});
  assertOnlyDoneChanged(taskBefore,JSON.parse(await row('public.roadmap_tasks',exactTask)),true);
  assert.equal(await sql('select (to_jsonb(s)-\'done_at\')::text from public.roadmap_suggestions s where id='+lit(exactId)+';'),
   await sql('select ('+lit(suggestionBefore)+'::jsonb-\'done_at\')::text;'));
  assert.equal(await sql('select done_at is not null from public.roadmap_suggestions where id='+lit(exactId)+';'),'t');
  sameEvidence(await allowedDelta(exactTask,exactId),preserved,'Exact suggestion completion changed unrelated history');
  exactReceipt=await receipt(exactRequest.p_request_id);assert.ok(exactReceipt);
  await fullReceipt(exactRequest,{taskBefore:taskBeforeRaw,taskAfter:await row('public.roadmap_tasks',exactTask),suggestionBefore,
   suggestionAfter:await row('public.roadmap_suggestions',exactId),taskChanged:true,suggestionChanged:true});
  const before=await snapshot();await currentResult(await rpc(a,exactRequest),{taskId:exactTask,suggestionId:exactId,requestId:exactRequest.p_request_id,replayed:true,taskChanged:true,suggestionChanged:true,mode:'exact'});
  await unchanged(before,'Exact suggestion replay');assert.equal(await receipt(exactRequest.p_request_id),exactReceipt);
 });

 await verify('immutable request identity and stale task or suggestion reviews refuse without writes',async()=>{
  for(const mutation of [
   {p_done:!ordinaryRequest.p_done},{p_task_id:exactTask},{p_expected_updated_at:new Date(0).toISOString()},
   {p_suggestion:{mode:'exact',id:ordinarySuggestion,expected_revision:await revision(ordinarySuggestion)}},
  ])await denied({...ordinaryRequest,...mutation},{code:'22023',label:'Changed retained request'});
  await denied({...ordinaryRequest,p_request_id:randomUUID()},{code:'40001',label:'Stale task version'});
  const task=await seedTask(),sid=await seedSuggestion(task),stale=await args(task,true,await exact(sid));
  await sql('update public.roadmap_suggestions set say=\'A5B1 newer reviewed words\' where id='+lit(sid)+';');
  await denied(stale,{code:'40001',label:'Stale full suggestion version'});
  const now=await args(task,true,await exact(sid));
  for(const selection of [null,{}, {mode:'latest'}, {mode:'none',id:sid}, {mode:'exact',id:sid},
   {mode:'exact',id:sid,expected_revision:'A'.repeat(64)}, {mode:'exact',id:'あ'.repeat(67),expected_revision:'0'.repeat(64)},
   {mode:'exact',id:sid,expected_revision:'0'.repeat(64),extra:true}])
   await denied({...now,p_suggestion:selection,p_request_id:randomUUID()},{code:'22023',label:'Malformed explicit suggestion policy'});
  await denied({...now,p_done:false,p_request_id:randomUUID()},{code:'22023',label:'Untick cannot close a suggestion'});
  await denied({...now,p_done:null,p_request_id:randomUUID()},{code:'22023',label:'Null completion state'});
 });

 await verify('exact suggestion never infers a different, foreign, missing or non-native association',async()=>{
  const task=await seedTask(),other=await seedTask(),foreignTask=await seedTask({owner:b.id});
  const good=await seedSuggestion(task),goodBefore=await row('public.roadmap_suggestions',good),wrong=await seedSuggestion(other),foreign=await seedSuggestion(foreignTask,{owner:b.id});
  const sourceTask=context.mirrorB.task_id;
  const sourceAddress=JSON.parse(await sql('select address::text from ga_private.roadmap_mirror_pairs where auth_user_id='+lit(b.id)+' and task_id='+lit(sourceTask)+';'));
  const source=await seedSuggestion(sourceTask,{owner:b.id,address:sourceAddress});
  const beforeConflict=await snapshot();
  await assert.rejects(()=>seedSuggestion(task,{address:native(other)}),/RM_HOLD_SUGGESTION_IDENTITY_CONFLICT/);refused++;
  await unchanged(beforeConflict,'Existing guard refuses a contradictory suggestion address');
  for(const [id,label] of [[wrong,'Different native target'],[foreign,'Foreign suggestion']]){
   await denied(await args(task,true,await exact(id)),{label});await deniedRead(task,id,{label:label+' snapshot'});
  }
  await denied(await args(sourceTask,true,await exact(source)),{actor:b,label:'Checked source-owned completion'});
  await deniedRead(sourceTask,source,{actor:b,label:'Checked source-owned snapshot'});
  await denied(await args(task,true,{mode:'exact',id:'a5b1-missing-'+randomUUID(),expected_revision:'0'.repeat(64)}),{label:'Missing exact suggestion'});
  await deniedRead(task,'a5b1-missing-'+randomUUID(),{label:'Missing exact snapshot'});
  const before=await snapshot(),empty=await read(task);assert.equal(empty.suggestion,null);await unchanged(before,'Explicit no-suggestion snapshot');
  assert.equal(await row('public.roadmap_suggestions',good),goodBefore,'Unselected eligible suggestion changed');
 });

 await verify('first exact completion refuses consumed, expired, missed or declined suggestions',async()=>{
  for(const [label,change] of [
   ['Consumed','done_at=clock_timestamp()'],['Expired',"until=clock_timestamp()-interval '1 second'"],
   ['Missed','missed=true'],['Declined',"answer='dismiss',answered_at=clock_timestamp()"],['Skipped',"answer='skip',answered_at=clock_timestamp()"],
  ]){
   const task=await seedTask(),sid=await seedSuggestion(task);await sql('update public.roadmap_suggestions set '+change+' where id='+lit(sid)+';');
   await denied(await args(task,true,await exact(sid)),{code:'40001',label:label+' first suggestion'});
  }
  const task=await seedTask({done:true}),sid=await seedSuggestion(task);await sql('update public.roadmap_suggestions set answer=\'start\',answered_at=clock_timestamp() where id='+lit(sid)+';');
  const p=await args(task,true,await exact(sid)),preserved=await allowedDelta(task,sid);
  await currentResult(await rpc(a,p),{taskId:task,suggestionId:sid,requestId:p.p_request_id,replayed:false,taskChanged:false,suggestionChanged:true,mode:'exact'});
  sameEvidence(await allowedDelta(task,sid),preserved,'Started suggestion completion created session proof or other side effects');
 });

 await verify('ordinary target checks reject missing, foreign, daily, groups, unsafe rows, links and pairs',async()=>{
  const foreign=await seedTask({owner:b.id}),daily=await seedTask({tags:['daily-routine']}),group=await seedTask({kind:'group'}),nullDone=await seedTask({done:null}),nullTags=await seedTask({tags:null}),nullElement=await seedTask({tags:[null]});
  for(const [id,label] of [[foreign,'Foreign task'],[daily,'Daily task'],[group,'Group'],[nullDone,'Null done'],[nullTags,'Null tags'],[nullElement,'Null tag element']]){
   await denied(await args(id),{label});await deniedRead(id,null,{label:label+' snapshot'});
  }
  for(const tag of ['wf','orphaned','wf-orphan']){
   const id=await seedTask({tags:[tag],streak:0,streakDay:null});await denied(await args(id),{label:'Unresolved '+tag});
  }
  for(const direction of ['a','b']){
   const id=await seedTask(),address={board_id:'a5b1-source',item_key:'study:exact',sub_id:randomUUID()};
   await sql('insert into public.akatsuki_links(user_id,a_app,a_addr,b_app,b_addr,kind,source) values('+[
    lit(a.id),lit(direction==='a'?'rm':'wf'),json(direction==='a'?{id}:address),lit(direction==='a'?'wf':'rm'),json(direction==='a'?address:{id}),"'task'","'wf'"].join(',')+');');
   await denied(await args(id),{label:'Untagged authoritative link '+direction});
  }
  const paired=await seedTask(),address={board_id:'a5b1-pair',item_key:'study:exact',sub_id:paired};
  await sql('insert into ga_private.roadmap_mirror_pairs(auth_user_id,address_hash,address,task_id,project,last_seq,last_payload) values('+[
   lit(a.id),'md5('+json(address)+'::text)',json(address),lit(paired),"'lang'",'880001',"'{\"title\":\"A5B1 paired target\",\"done\":false}'::jsonb"].join(',')+');');
  await denied(await args(paired),{label:'Untagged private pair'});
  const retainedDone=await seedTask();
  await sql('insert into ga_private.roadmap_done_requests(auth_user_id,request_id,task_id,effect,closed) values('+[
   lit(a.id),lit(randomUUID()),lit(retainedDone),"'{}'::jsonb",'true'].join(',')+');');
  await denied(await args(retainedDone),{label:'Untagged retained source completion request'});
  await denied({...await args(ordinary),p_task_id:randomUUID()},{label:'Missing target'});
  await deniedRead(randomUUID(),null,{label:'Missing task snapshot'});
 });

 await verify('held, conflicting and protected ancestor targets remain read-only',async()=>{
  const held=await seedTask({tags:['wf'],streak:0,streakDay:null}),decision=randomUUID();
  const digest=await sql('select ga_private.rm_hold_digest(t) from public.roadmap_tasks t where id='+lit(held)+';');
  await sql('select ga_private.rm_hold_preserve('+[lit(a.id),lit(held),lit(decision),lit(digest),"'A5B1 synthetic held target'"].join(',')+');');
  await denied(await args(held),{label:'Held target'});await deniedRead(held,null,{label:'Held target snapshot'});
  await sql('update ga_private.rm_recovery_hold_decisions set row_digest='+lit('0'.repeat(64))+' where decision_id='+lit(decision)+';');
  try{await denied(await args(held),{label:'Conflicting hold evidence'})}finally{
   await sql('update ga_private.rm_recovery_hold_decisions set row_digest='+lit(digest)+' where decision_id='+lit(decision)+';');
  }
  const ancestor=await seedTask({kind:'group'}),parent=await seedTask({parent:ancestor,kind:'group'}),child=await seedTask({parent});
  await sql('update public.roadmap_tasks set tags=array[\'wf\'] where id='+lit(ancestor)+';');
  await denied(await args(child),{label:'Protected grandparent'});await deniedRead(child,null,{label:'Protected ancestor snapshot'});
 });

 await verify('current Auth identity and global pause guard first calls, reads and saved replay',async()=>{
  const task=await seedTask(),fresh=await args(task),authBefore=await sql('select to_jsonb(u)::text from auth.users u where id='+lit(a.id)+';'),auth=JSON.parse(authBefore);
  const restore=()=>sql('update auth.users set email_confirmed_at='+sqlValue(auth.email_confirmed_at)+'::timestamptz,is_anonymous='+sqlValue(auth.is_anonymous)+' where id='+lit(a.id)+';');
  for(const [label,change,undo] of [
   ['Pause','update ga_private.roadmap_control set paused=true where id;','update ga_private.roadmap_control set paused=false where id;'],
   ['Unconfirmed','update auth.users set email_confirmed_at=null where id='+lit(a.id)+';',null],
   ['Anonymous record','update auth.users set is_anonymous=true where id='+lit(a.id)+';',null],
  ]){
   await sql(change);try{
    await denied(fresh,{label:label+' first call'});await denied(ordinaryRequest,{label:label+' saved replay'});await deniedRead(task,null,{label:label+' read'});
   }finally{if(undo)await sql(undo);else await restore()}
  }
  assert.ok(await sql('select to_jsonb(u)::text from auth.users u where id='+lit(a.id)+';')===authBefore,'Synthetic Auth restoration was not exact');
  await denied(fresh,{actor:{client:client()},label:'Unsigned first call'});await deniedRead(task,null,{actor:{client:client()},label:'Unsigned snapshot'});
  const claims=lit(JSON.stringify({sub:a.id,role:'authenticated',is_anonymous:true})),before=await snapshot();
  for(const [name,input] of [[writeRpc,fresh],[writeRpc,ordinaryRequest],[readRpc,{p_task_id:task,p_suggestion_id:null}]]){
   await sql('begin;set local request.jwt.claim.sub='+lit(a.id)+';set local request.jwt.claims='+claims+';set local role authenticated;do $a5b1_identity$ begin perform '+callSql(name,input)+
    ";raise exception 'A5B1 anonymous claim accepted';exception when insufficient_privilege then null;end $a5b1_identity$;rollback;");refused++;
  }
  await unchanged(before,'Anonymous claims');
 });

 await verify('saved exact completion preserves newer suggestion history but refuses removed or retargeted identity',async()=>{
  await sql('update public.roadmap_suggestions set until=clock_timestamp()-interval \'1 day\',answer=\'dismiss\',missed=true,say=\'A5B1 newer history retained\' where id='+lit(exactId)+';');
  const before=await snapshot();await currentResult(await rpc(a,exactRequest),{taskId:exactTask,suggestionId:exactId,requestId:exactRequest.p_request_id,replayed:true,taskChanged:true,suggestionChanged:true,mode:'exact'});
  await unchanged(before,'Replay after later suggestion history');assert.equal(await receipt(exactRequest.p_request_id),exactReceipt);
  const other=await seedTask(),original=await row('public.roadmap_suggestions',exactId);
  await sql('update public.roadmap_suggestions set rm_task_id='+lit(other)+',task='+json(native(other))+' where id='+lit(exactId)+';');
  try{await denied(exactRequest,{label:'Retargeted saved suggestion'})}finally{
   await sql('update public.roadmap_suggestions set rm_task_id='+lit(exactTask)+',task=('+lit(original)+'::jsonb)->\'task\' where id='+lit(exactId)+';');
  }
  assert.equal(await row('public.roadmap_suggestions',exactId),original);
  await sql('update public.roadmap_tasks set tags=array[\'daily-routine\'] where id='+lit(exactTask)+';');
  try{await denied(exactRequest,{label:'Newly daily saved task'})}finally{await sql('update public.roadmap_tasks set tags=\'{}\' where id='+lit(exactTask)+';')}
  await sql('delete from public.roadmap_suggestions where id='+lit(exactId)+';');await denied(exactRequest,{label:'Deleted saved suggestion'});
  assert.equal(await receipt(exactRequest.p_request_id),exactReceipt);
  const task=await seedTask(),p=await args(task);await rpc(a,p);const saved=await receipt(p.p_request_id);
  await sql('delete from public.roadmap_tasks where id='+lit(task)+';');await denied(p,{label:'Deleted saved native task'});
  assert.equal(await receipt(p.p_request_id),saved);assert.equal(await row('public.roadmap_tasks',task),'');
 });

 await verify('suppressed or corrupted task, suggestion and receipt writes roll back every row',async()=>{
  for(const [table,event,body,label,timing='before'] of [
   ['public.roadmap_tasks','update','return null;','Suppressed task'],
   ['public.roadmap_tasks','update','new.streak:=new.streak+1;return new;','Corrupted task'],
   ['public.roadmap_suggestions','update','return null;','Suppressed suggestion'],
   ['public.roadmap_suggestions','update',"new.say:='A5B1 forbidden side effect';return new;",'Corrupted suggestion'],
   [receiptTable,'insert','return null;','Suppressed receipt'],
   [receiptTable,'insert','new.suggestion_changed:=false;return new;','Corrupted receipt'],
   [receiptTable,'insert',"raise exception 'A5B1 synthetic receipt failure';",'Failed receipt'],
   [receiptTable,'insert',"update public.roadmap_tasks set title='A5B1 forbidden after effect' where id=new.task_id;return new;",'After-receipt task effect','after'],
   [receiptTable,'insert',"update public.roadmap_suggestions set say='A5B1 forbidden after effect' where id=new.after_suggestion->>'id';return new;",'After-receipt suggestion effect','after'],
  ]){
   const task=await seedTask(),sid=await seedSuggestion(task),p=await args(task,true,await exact(sid));
   await sql('create function public.a5b1_fixture_failure() returns trigger language plpgsql as $a5b1_failure$ begin '+body+' end $a5b1_failure$;'+
    'create trigger a5b1_fixture_failure '+timing+' '+event+' on '+table+' for each row execute function public.a5b1_fixture_failure();');
   try{await denied(p,{code:label==='Failed receipt'?'P0001':'40001',label})}finally{
    await sql('drop trigger a5b1_fixture_failure on '+table+';drop function public.a5b1_fixture_failure();');
   }
   assert.equal(await receipt(p.p_request_id),'',label+' retained an uncommitted receipt');
   const recovered=await rpc(a,p);assert.equal(recovered.replayed,false);assert.equal(recovered.task.done,true);
  }
 });

 await verify('new immutable receipt history independently blocks hold admission without widening old helpers',async()=>{
  for(const command of [
   'update '+receiptTable+' set payload=payload where auth_user_id='+lit(a.id)+' and request_id='+lit(ordinaryRequest.p_request_id)+';',
   'delete from '+receiptTable+' where auth_user_id='+lit(a.id)+' and request_id='+lit(ordinaryRequest.p_request_id)+';',
   'truncate '+receiptTable+';',
  ]){
   const before=await snapshot();await assert.rejects(()=>sql(command),/RM_NATIVE_COMPLETION_HISTORY_IMMUTABLE/);refused++;
   await unchanged(before,'Immutable native history');
  }
  const target=await seedTask({streak:0,streakDay:null}),p=await args(target,false);await rpc(a,p);
  await sql('update public.roadmap_tasks set tags=array[\'wf\'] where id='+lit(target)+';');
  const digest=await sql('select ga_private.rm_hold_digest(t) from public.roadmap_tasks t where id='+lit(target)+';');
  assert.equal(await sql('select ga_private.rm_hold_direct_evidence_clear('+lit(target)+');'),'t','Historical helper inventory was silently widened');
  const before=await snapshot();await assert.rejects(()=>sql('select ga_private.rm_hold_preserve('+[
   lit(a.id),lit(target),lit(randomUUID()),lit(digest),"'A5B1 native receipt must prevent hold admission'"].join(',')+');'),/RM_NATIVE_COMPLETION_HISTORY_REVIEW_REQUIRED/);refused++;
  await unchanged(before,'New native receipt hold dependency');

  const held=await seedTask({tags:['wf'],streak:0,streakDay:null}),decision=randomUUID();
  const heldDigest=await sql('select ga_private.rm_hold_digest(t) from public.roadmap_tasks t where id='+lit(held)+';');
  await sql('select ga_private.rm_hold_preserve('+[lit(a.id),lit(held),lit(decision),lit(heldDigest),"'A5B1 separate synthetic hold'"].join(',')+');');
  const heldBefore=await row('public.roadmap_tasks',held);
  for(const kind of ['value','key']){
   const task=await seedTask(),sid=await seedSuggestion(task),reference=kind==='key'?{[held]:{kept:true}}:{opaque:{kept:held}};
   const beforeReference=await snapshot();
   await assert.rejects(()=>sql('update public.roadmap_suggestions set ctx='+json(reference)+' where id='+lit(sid)+';'),/RM_HOLD_REPLAY_TARGET_PROTECTED/);refused++;
   await unchanged(beforeReference,'Existing guard refuses live held UUID '+kind);
   // Establish a real receipt while the opaque referenced task is ordinary.
   // Its later protection review must see retained history even after the
   // unrelated live suggestion is deleted; no contradictory receipt is seeded.
   const candidate=await seedTask({streak:0,streakDay:null}),retainedReference=kind==='key'?{[candidate]:{kept:true}}:{opaque:{kept:candidate}};
   await sql('update public.roadmap_suggestions set ctx='+json(retainedReference)+' where id='+lit(sid)+';');
   await rpc(a,await args(task,true,await exact(sid)));
   await sql('delete from public.roadmap_suggestions where id='+lit(sid)+';update public.roadmap_tasks set tags=array[\'wf\'] where id='+lit(candidate)+';');
   assert.equal(await sql('select ga_private.rm_hold_direct_evidence_clear('+lit(candidate)+');'),'t');
   const candidateDigest=await sql('select ga_private.rm_hold_digest(t) from public.roadmap_tasks t where id='+lit(candidate)+';'),beforePreserve=await snapshot();
   await assert.rejects(()=>sql('select ga_private.rm_hold_preserve('+[lit(a.id),lit(candidate),lit(randomUUID()),lit(candidateDigest),
    lit('A5B1 retained opaque UUID '+kind+' must prevent hold admission')].join(',')+');'),/RM_NATIVE_COMPLETION_HISTORY_REVIEW_REQUIRED/);refused++;
   await unchanged(beforePreserve,'Retained native receipt UUID '+kind+' dependency');
  }
  const ledgerBefore=await snapshot();
  await assert.rejects(()=>sql('update ga_private.rm_recovery_hold_decisions set task_id='+lit(target)+' where decision_id='+lit(decision)+';'),/RM_NATIVE_COMPLETION_HISTORY_REVIEW_REQUIRED/);refused++;
  await unchanged(ledgerBefore,'New image of hold-ledger update');
  assert.equal(await sql('select ga_private.rm_hold_direct_evidence_clear('+lit(held)+');'),'t');
  const receiptsBefore=await sql('select coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),\'[]\')::text from '+receiptTable+' r;');
  const release=randomUUID();await sql('select ga_private.rm_hold_release('+[lit(a.id),lit(held),lit(decision),lit(release),lit(heldDigest),"'A5B1 separate release without a native receipt dependency'"].join(',')+');');
  assert.equal(await row('public.roadmap_tasks',held),heldBefore,'Legitimate release changed original task bytes');
  assert.equal(await sql('select release_id from ga_private.rm_recovery_hold_decisions where decision_id='+lit(decision)+';'),release);
  assert.equal(await sql('select coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),\'[]\')::text from '+receiptTable+' r;'),receiptsBefore);
 });

 await verify('containment revokes both new RPCs even when the global pause cannot be saved',async()=>{
  const script=await readFile(new URL('./rm-a5b1-native-containment-prototype.sql',import.meta.url),'utf8');
  const signatures=['public.'+readRpc+'(uuid,text)','public.'+writeRpc+'(uuid,timestamp with time zone,boolean,jsonb,uuid)'];
  const acl=()=>scalarRead("select jsonb_agg(jsonb_build_object('signature',p.oid::regprocedure::text,'acl',p.proacl) order by p.oid::regprocedure::text) from pg_proc p where p.oid in ("+
   signatures.map(signature=>lit(signature)+'::regprocedure').join(',')+');',{before:"set search_path='';"});
  const grants=JSON.parse(await sql("select coalesce(jsonb_agg(jsonb_build_object('signature',p.oid::regprocedure::text,'grantee',case when x.grantee=0 then 'public' else pg_get_userbyid(x.grantee) end,'grantor',pg_get_userbyid(x.grantor),'grantable',x.is_grantable) order by p.oid,x.grantee),'[]') from pg_proc p cross join lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) x where p.oid in ("+
   signatures.map(signature=>lit(signature)+'::regprocedure').join(',')+") and x.privilege_type='EXECUTE' and x.grantee<>p.proowner;"));
  assert.ok(grants.length>0);assert.ok(grants.every(grant=>grant.grantor==='postgres'&&['public','anon','authenticated','service_role'].includes(grant.grantee)));
  const aclBefore=await acl(),control=await sql("select coalesce(jsonb_agg(to_jsonb(c) order by id),'[]')::text from ga_private.roadmap_control c;");
  const restoreGrants=async()=>{
   for(const signature of signatures)await sql('revoke execute on function '+signature+' from public,anon,authenticated,service_role;');
   for(const grant of grants)await sql('grant execute on function '+grant.signature+' to '+(grant.grantee==='public'?'public':ident(grant.grantee))+(grant.grantable?' with grant option':'')+';');
  };
  const task=await seedTask(),p=await args(task),original=await snapshot();
  for(const kind of ['missing','suppressed']){
   if(kind==='missing')await sql('delete from ga_private.roadmap_control;');
   else await sql('create function public.a5b1_fixture_pause_failure() returns trigger language plpgsql as $$begin return null;end$$;'+
    'create trigger a5b1_fixture_pause_failure before update on ga_private.roadmap_control for each row execute function public.a5b1_fixture_pause_failure();');
   try{
    const before=await snapshot();
    await assert.rejects(()=>sql("set rm_a5b1.fixture='synthetic-only';\n"+script),/RM_A5B1_CONTAINMENT_INCOMPLETE/);
    for(const signature of signatures)for(const role of ['anon','authenticated','service_role'])
     assert.equal(await sql('select has_function_privilege('+lit(role)+','+lit(signature)+',\'execute\');'),'f',kind+' pause left '+role+' execute on '+signature);
    await denied(p,{label:kind+' pause contained mutation'});await deniedRead(task,null,{label:kind+' pause contained snapshot'});
    await denied(ordinaryRequest,{label:kind+' pause contained saved replay'});
    await unchanged(before,kind+' pause containment');
   }finally{
    if(kind==='suppressed')await sql('drop trigger a5b1_fixture_pause_failure on ga_private.roadmap_control;drop function public.a5b1_fixture_pause_failure();');
    if(kind==='missing')await sql('insert into ga_private.roadmap_control select * from jsonb_populate_recordset(null::ga_private.roadmap_control,'+lit(control)+'::jsonb);');
    await restoreGrants();
   }
   assert.equal(await acl(),aclBefore,'Containment rehearsal did not restore exact original synthetic ACLs');
   await unchanged(original,'Containment rehearsal restoration');
  }
 });

 return {status:'passed',groups:groups.length,acceptedCalls:accepted,refusedCalls:refused,
  protocol,suggestionModes:['none','exact'],evidence:'full PostgreSQL application, private and Auth row text plus sequence and prior C3C evidence',
  exactSuggestionRevision:'SHA-256 of full PostgreSQL row JSON; never reconstructed in JavaScript',
  automaticSuggestionInference:false,clientWired:false,productionQualified:false,hostedExecutionAllowed:false,
  executionAuthorized:false,pairAdoptionAllowed:false,receiptSynthesisAllowed:false,admissionEnabled:false};
}
