import {test} from 'node:test';
import assert from 'node:assert/strict';
import {writerFixture,readCandidate,access,users,id} from './roadmap-shared-writer-support.mjs';
const candidate27=await readCandidate('27_calendar_shared_writers.sql');
const candidate28=await readCandidate('28_calendar_collection_reads.sql');
const target=(app,path,key='')=>({doc:'calapp_sukkiri',app,path,key});
const home=target('sukkiri','cycles','sk_home'),historical=target('sukkiri','cycles','sk_sk_other'),digital=target('cal','cycles','sk_digital');
const scalar=target('sukkiri','garbage'),g1=target('sukkiri','garbage','g1'),g2=target('sukkiri','garbage','g2');
const homeValue={id:'sk_home',kind:'home',name:'Clean 日本語',every:7,anchor:'2026-11-29',wk:true,color:null};
const rule={id:'g1',label:'燃えるごみ',days:[1],weeks:[],color:'#123456',extra:{retain:true}};
const put=value=>({op:'put',value}),remove={op:'remove'},migrate={op:'migrate_garbage'};
const denied=(work,code='42501')=>assert.rejects(work,e=>e.code===code);
const scopes=[['cal','cycles'],['cal','garbage'],['sukkiri','away'],['sukkiri','done'],['sukkiri','overrides'],['sukkiri','block'],['sukkiri','show'],['sukkiri','wm'],['sukkiri','garbage']];
const read=(db,owner,consumer,path)=>access(db).as(owner,'select public.ga_calendar_collection_read($1,$2) r',[consumer,path]).then(x=>x.rows[0].r);
const row=(db,owner,t)=>access(db).as(owner,'select public.ga_calendar_shared_read($1) r',[t]).then(x=>x.rows[0].r);
const write=(db,owner,t,rev,change,n)=>access(db).as(owner,'select public.ga_calendar_shared_write($1,$2,$3,$4) r',[t,rev,change,id(n)]).then(x=>x.rows[0].r);
async function enable(db,owner=users.a,paths=scopes){
 await db.exec('reset role');
 for(const [app,path] of paths)await db.query("insert into ga_private.calendar_collection_access values($1,$2,$3,true,'Synthetic collection review')",[owner,app,path]);
}
async function writers(db,owner=users.a){
 await db.exec('reset role');
 for(const [app,path] of [['sukkiri','cycles'],['sukkiri','garbage'],['cal','cycles'],['cal','away']])
  await db.query("insert into ga_private.calendar_shared_access values($1,$2,$3,true,'Synthetic writer review')",[owner,app,path]);
}
async function legacy(db,t,value,owner=users.a){
 await db.exec('reset role');
 await db.query('insert into akatsuki_state(user_id,doc,path,item_key,owner_app,updated_by,value) values($1,$2,$3,$4,$5,$5,$6)',[owner,t.doc,t.path,t.key,t.app,value]);
}
async function retire(db,t,owner=users.a){
 await db.exec('reset role');
 await db.query('update akatsuki_state set deleted_at=now(),updated_by=owner_app where user_id=$1 and doc=$2 and path=$3 and item_key=$4',[owner,t.doc,t.path,t.key]);
}
async function evidence(db,withRegistry=true){
 await db.exec('reset role');
 return (await db.query("select jsonb_build_object('state',(select coalesce(jsonb_agg(to_jsonb(s) order by user_id,doc,path,item_key),'[]') from akatsuki_state s),'clock',(select jsonb_build_object('last_value',last_value,'is_called',is_called) from akatsuki_seq),'writer_grants',(select coalesce(jsonb_agg(to_jsonb(g) order by auth_user_id,owner_app,path),'[]') from ga_private.calendar_shared_access g),'receipts',(select coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),'[]') from ga_private.calendar_shared_receipts r)"+(withRegistry?",'reader_grants',(select coalesce(jsonb_agg(to_jsonb(g) order by auth_user_id,consumer_app,path),'[]') from ga_private.calendar_collection_access g)":"")+") r")).rows[0].r;
}
async function fixture(fn){
 const db=await writerFixture();try{await db.exec(candidate27);await db.exec(candidate28);await fn(db)}finally{await db.close()}
}
function envelope(v,owner,consumer,path,status){
 assert.equal(v.protocol,'calendar.shared.collection.v1');assert.equal(v.owner,owner);assert.equal(v.consumer,consumer);
 assert.equal(v.source_app,consumer==='cal'?'sukkiri':'cal');assert.equal(v.doc,'calapp_sukkiri');assert.equal(v.path,path);assert.equal(v.status,status);
 assert.ok(Array.isArray(v.records));
 if(status==='absent'){assert.deepEqual(v.records,[]);assert.equal(v.revision,null);assert.equal(v.max_seq,null);}
 else{
  assert.match(v.revision,/^[0-9a-f]{32}$/);assert.ok(v.records.length);
  assert.equal(v.max_seq,Math.max(...v.records.map(x=>x.record.seq)));
  for(const x of v.records){
   assert.equal(x.protocol,'calendar.shared.v1');assert.equal(x.owner,owner);assert.equal(x.record.user_id,owner);
   assert.deepEqual(x.target,target(v.source_app,path,x.record.item_key));assert.equal(x.record.owner_app,v.source_app);assert.match(x.revision,/^[0-9a-f]{32}$/);
  }
 }
 return v;
}
test('N5R-B empty independent read gates, owner scope and effective execution/registry denial',()=>fixture(async db=>{
 await legacy(db,home,homeValue);await denied(()=>read(db,users.a,'cal','cycles'));await denied(()=>read(db,null,'cal','cycles'));
 await enable(db,users.a,[['cal','cycles']]);
 const before=await evidence(db);
 envelope(await read(db,users.a,'cal','cycles'),users.a,'cal','cycles','items');
 await denied(()=>read(db,users.a,'cal','garbage'));await denied(()=>read(db,users.b,'cal','cycles'));
 await denied(()=>read(db,users.a,'sukkiri','cycles'),'22023');await denied(()=>read(db,users.a,'cal','away'),'22023');
 await denied(()=>read(db,users.a,null,'cycles'),'22023');await denied(()=>read(db,users.a,'cal',null),'22023');
 await denied(()=>row(db,users.a,home));await denied(()=>write(db,users.a,home,null,put(homeValue),810));
 await denied(()=>access(db).as(users.a,'select * from ga_private.calendar_collection_access'));
 await denied(()=>access(db).as(users.a,'update ga_private.calendar_collection_access set enabled=true'));
 assert.deepEqual(await evidence(db),before);
 await enable(db,users.b,[['cal','cycles']]);envelope(await read(db,users.b,'cal','cycles'),users.b,'cal','cycles','absent');
 await db.exec('reset role;set role service_role');await denied(()=>db.query("select public.ga_calendar_collection_read('cal','cycles')"));
 await db.exec('reset role');
 assert.equal((await db.query("select count(*) n from ga_private.calendar_shared_access")).rows[0].n,0);
}));
test('N5R-B missing, live empty/false/null and tombstone scalar states are distinct without inferred deletion',()=>fixture(async db=>{
 await enable(db);
 for(const [path,value] of [['away',[]],['done',{}],['overrides',{}],['block',{}],['show',false],['wm',null]]){
  const t=target('cal',path);
  envelope(await read(db,users.a,'sukkiri',path),users.a,'sukkiri',path,'absent');
  await legacy(db,t,value);const before=await evidence(db);
  const live=envelope(await read(db,users.a,'sukkiri',path),users.a,'sukkiri',path,'scalar');
  assert.deepEqual(live.records[0].record.value,value);assert.equal(live.records[0].record.deleted_at,null);
  assert.deepEqual(await read(db,users.a,'sukkiri',path),live);assert.deepEqual(await evidence(db),before);
  await retire(db,t);const retired=envelope(await read(db,users.a,'sukkiri',path),users.a,'sukkiri',path,'deleted');
  assert.notEqual(retired.revision,live.revision);assert.ok(retired.max_seq>live.max_seq);assert.deepEqual(retired.records[0].record.value,value);
  assert.ok(retired.records[0].record.deleted_at);
 }
 // Historical Calendar-owned garbage is a read-only fallback, not a new write scope.
 await legacy(db,target('cal','garbage'),[rule]);
 assert.deepEqual(envelope(await read(db,users.a,'sukkiri','garbage'),users.a,'sukkiri','garbage','scalar').records[0].record.value,[rule]);
 await denied(()=>write(db,users.a,target('cal','garbage'),null,put([rule]),811),'22023');
}));
test('N5R-B final home-cycle tombstone is explicit; unrelated garbage and digital rows remain independent',()=>fixture(async db=>{
 await enable(db);await writers(db);
 const one=await write(db,users.a,home,null,put(homeValue),820);
 await legacy(db,historical,{...homeValue,id:'sk_other'});
 await legacy(db,digital,{id:'digital',kind:'digital',name:'Digital only',every:7,anchor:'2026-11-29'});
 await legacy(db,g1,rule);await legacy(db,home,{...homeValue,name:'Owner B'},users.b);
 const live=envelope(await read(db,users.a,'cal','cycles'),users.a,'cal','cycles','items');
 assert.deepEqual(live.records.map(x=>x.target.key),[home.key,historical.key]);assert.deepEqual(live.records[0],one.current);
 assert.deepEqual(live.records[1],await row(db,users.a,historical));
 const garb=await read(db,users.a,'cal','garbage');
 await write(db,users.a,home,one.current.revision,remove,821);
 const partial=envelope(await read(db,users.a,'cal','cycles'),users.a,'cal','cycles','items');assert.ok(partial.records[0].record.deleted_at);
 await write(db,users.a,historical,live.records[1].revision,remove,822);
 const deleted=envelope(await read(db,users.a,'cal','cycles'),users.a,'cal','cycles','deleted');
 assert.ok(deleted.records.every(x=>x.record.deleted_at));assert.deepEqual(deleted.records.map(x=>x.record.value),live.records.map(x=>x.record.value));
 assert.ok(deleted.max_seq>partial.max_seq);assert.deepEqual(await read(db,users.a,'cal','garbage'),garb);
 await enable(db,users.b,[['cal','cycles']]);
 const foreign=envelope(await read(db,users.b,'cal','cycles'),users.b,'cal','cycles','items');
 assert.equal(foreign.records.length,1);assert.equal(foreign.records[0].record.value.name,'Owner B');
 await db.exec('reset role');await db.query("delete from akatsuki_state where user_id=$1 and doc='calapp_sukkiri' and path='cycles' and owner_app='sukkiri'",[users.a]);
 // Physical removal is not a tombstone and carries no invented sequence.
 envelope(await read(db,users.a,'cal','cycles'),users.a,'cal','cycles','absent');
}));
test('N5R-B garbage conversion yields live items plus exact retained scalar tombstone; mixed representations are explicit',()=>fixture(async db=>{
 await enable(db);await writers(db);
 const original=[rule,{...rule,id:'g2',days:[]}];await legacy(db,scalar,original);
 const before=envelope(await read(db,users.a,'cal','garbage'),users.a,'cal','garbage','scalar');
 assert.deepEqual(before.records[0],await row(db,users.a,scalar));
 const m=await write(db,users.a,scalar,before.records[0].revision,migrate,830);
 const converted=envelope(await read(db,users.a,'cal','garbage'),users.a,'cal','garbage','items');
 assert.deepEqual(converted.records,[m.current,...m.applied_items]);assert.deepEqual(converted.records[0].record.value,original);
 const retired=await write(db,users.a,g1,converted.records[1].revision,remove,831);
 const after=envelope(await read(db,users.a,'cal','garbage'),users.a,'cal','garbage','items');
 assert.deepEqual(after.records[1],retired.current);
 await db.exec("reset role;update akatsuki_state set deleted_at=null,updated_by=owner_app where path='garbage' and item_key=''"); 
 const mixed=envelope(await read(db,users.a,'cal','garbage'),users.a,'cal','garbage','mixed');assert.ok(mixed.records[1].record.deleted_at);
 await retire(db,g2);
 envelope(await read(db,users.a,'cal','garbage'),users.a,'cal','garbage','mixed');
 await retire(db,scalar);
 const gone=envelope(await read(db,users.a,'cal','garbage'),users.a,'cal','garbage','deleted');assert.ok(gone.records.every(x=>x.record.deleted_at));
 const current=await evidence(db);assert.deepEqual(await read(db,users.a,'cal','garbage'),gone);assert.deepEqual(await evidence(db),current);
}));
test('N5R-B unexpected structural rows and live empty/null legacy garbage never masquerade as absence',()=>fixture(async db=>{
 await enable(db);await legacy(db,scalar,[]);const empty=envelope(await read(db,users.a,'cal','garbage'),users.a,'cal','garbage','scalar');
 assert.deepEqual(empty.records[0].record.value,[]);
 await db.exec("reset role;update akatsuki_state set value='null'::jsonb,updated_by=owner_app where path='garbage'");
 assert.equal(envelope(await read(db,users.a,'cal','garbage'),users.a,'cal','garbage','scalar').records[0].record.value,null);
 await legacy(db,target('cal','away','unexpected'),['2026-11-29']);
 const bad=envelope(await read(db,users.a,'sukkiri','away'),users.a,'sukkiri','away','unreviewed');assert.equal(bad.records[0].target.key,'unexpected');
 await retire(db,target('cal','away','unexpected'));envelope(await read(db,users.a,'sukkiri','away'),users.a,'sukkiri','away','unreviewed');
 await legacy(db,target('sukkiri','cycles',''),homeValue);envelope(await read(db,users.a,'cal','cycles'),users.a,'cal','cycles','unreviewed');
}));
test('N5R-B oversized inventory and unsafe sequence refuse the entire read without mutations',()=>fixture(async db=>{
 await enable(db);await legacy(db,home,{...homeValue,name:'日'.repeat(700000)});
 const large=await evidence(db);
 await assert.rejects(()=>read(db,users.a,'cal','cycles'),e=>e.code==='22023'&&e.message==='calendar collection exceeds review limit');
 assert.deepEqual(await evidence(db),large);
 await db.exec("reset role;delete from akatsuki_state where path='cycles';insert into akatsuki_state(user_id,doc,path,item_key,owner_app,updated_by,value) select '"+users.a+"','calapp_sukkiri','cycles','sk_'||n,'sukkiri','sukkiri','{}'::jsonb from generate_series(1,1025) n");
 const crowded=await evidence(db);await denied(()=>read(db,users.a,'cal','cycles'),'22023');assert.deepEqual(await evidence(db),crowded);
 await db.exec("reset role;delete from akatsuki_state where path='cycles';select setval('akatsuki_seq',9007199254740991)");
 await legacy(db,home,homeValue);const unsafe=await evidence(db);
 await assert.rejects(()=>read(db,users.a,'cal','cycles'),e=>e.code==='22023'&&e.message==='unsafe calendar collection sequence');
 assert.deepEqual(await evidence(db),unsafe);
}));
test('N5R-B read review, identity and shared pause revocation refuse unchanged owner sessions',()=>fixture(async db=>{
 await enable(db);await legacy(db,home,homeValue);
 const first=await read(db,users.a,'cal','cycles');
 for(const [off,on] of [
  ["update ga_private.calendar_collection_access set enabled=false","update ga_private.calendar_collection_access set enabled=true"],
  ["update auth.users set email_confirmed_at=null where id='"+users.a+"'","update auth.users set email_confirmed_at=now() where id='"+users.a+"'"],
  ["update ga_private.roadmap_control set paused=true","update ga_private.roadmap_control set paused=false"]]){
  await db.exec('reset role;'+off);await denied(()=>read(db,users.a,'cal','cycles'));
  await db.exec('reset role;'+on);assert.deepEqual(await read(db,users.a,'cal','cycles'),first);
 }
}));
test('N5R-B installation preserves prior writer records, functions and gates; drift aborts atomically',async()=>{
 const db=await writerFixture();try{
  await db.exec(candidate27);await writers(db);const saved=await write(db,users.a,home,null,put(homeValue),840);
  const before=await evidence(db,false);
  const definition=async()=>{await db.exec('reset role');return (await db.query("select pg_get_functiondef('public.ga_calendar_shared_write(jsonb,text,jsonb,uuid)'::regprocedure) d")).rows[0].d};
  const fn=await definition();
  await db.exec("alter function public.akatsuki_state_guard() set search_path=public");
  await assert.rejects(()=>db.exec(candidate28),/review candidate 23 state trigger/);await db.exec('rollback');
  assert.equal((await db.query("select to_regclass('ga_private.calendar_collection_access')::text t")).rows[0].t,null);assert.deepEqual(await evidence(db,false),before);
  await db.exec("alter function public.akatsuki_state_guard() set search_path=''");
  await db.exec(candidate28);assert.deepEqual(await evidence(db,false),before);assert.equal(await definition(),fn);
  assert.deepEqual(await row(db,users.a,home),saved.current);await denied(()=>read(db,users.a,'cal','cycles'));
 }finally{await db.close()}
});
