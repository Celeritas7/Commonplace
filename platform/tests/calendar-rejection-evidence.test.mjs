import {test} from 'node:test';
import assert from 'node:assert/strict';
import {writerFixture,readCandidate,access,users,id} from './roadmap-shared-writer-support.mjs';
const c27=await readCandidate('27_calendar_shared_writers.sql'),c28=await readCandidate('28_calendar_collection_reads.sql'),c29=await readCandidate('29_calendar_rejection_evidence.sql');
const t=(app,path,key='')=>({doc:'calapp_sukkiri',app,path,key});
const digital=t('cal','cycles','sk_digital'),home=t('sukkiri','cycles','sk_home'),away=t('cal','away'),garbage=t('sukkiri','garbage','g1'),scalar=t('sukkiri','garbage');
const dv={id:'digital',kind:'digital',name:'Keep 日本語',every:7,anchor:'2026-11-29',color:'#123456'};
const hv={...dv,id:'sk_home',kind:'home'},rule={id:'g1',label:'燃えるごみ',days:[1,4],weeks:[],color:'#123456'};
const put=value=>({op:'put',value}),remove={op:'remove'},migrate={op:'migrate_garbage'};
const denied=(fn,code='42501')=>assert.rejects(fn,e=>e.code===code);
const api=(db,owner=users.a)=>{const {as}=access(db);return {
 read:target=>as(owner,'select ga_calendar_shared_read($1) r',[target]).then(r=>r.rows[0].r),
 write:(target,rev,change,req)=>as(owner,'select ga_calendar_shared_write($1,$2,$3,$4) r',[target,rev,change,req]).then(r=>r.rows[0].r)
}};
async function gates(db,owner=users.a){
 await db.exec('reset role');
 for(const [app,path] of [['cal','cycles'],['cal','away'],['cal','done'],['cal','show'],['sukkiri','cycles'],['sukkiri','garbage']])
  await db.query("insert into ga_private.calendar_shared_access values($1,$2,$3,true,'Synthetic rejection review')",[owner,app,path]);
}
async function legacy(db,target,value,owner=users.a){
 await db.exec('reset role');await db.query('insert into akatsuki_state(user_id,doc,path,item_key,owner_app,updated_by,value) values($1,$2,$3,$4,$5,$5,$6)',[owner,target.doc,target.path,target.key,target.app,value]);
}
async function evidence(db,clock=true){
 await db.exec('reset role');
 return (await db.query("select jsonb_build_object('state',(select coalesce(jsonb_agg(to_jsonb(s) order by user_id,doc,path,item_key),'[]') from akatsuki_state s),'receipts',(select coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),'[]') from ga_private.calendar_shared_receipts r),'roadmap_receipts',(select coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),'[]') from ga_private.roadmap_shared_receipts r),'writer_grants',(select coalesce(jsonb_agg(to_jsonb(g) order by auth_user_id,owner_app,path),'[]') from ga_private.calendar_shared_access g),'read_grants',(select coalesce(jsonb_agg(to_jsonb(g) order by auth_user_id,consumer_app,path),'[]') from ga_private.calendar_collection_access g)"+(clock?",'clock',(select jsonb_build_object('last_value',last_value,'is_called',is_called) from akatsuki_seq)":"")+") r")).rows[0].r;
}
async function rejections(db){
 await db.exec('reset role');return (await db.query("select * from ga_private.calendar_shared_rejections order by auth_user_id,request_id")).rows;
}
async function setup(install=true){const db=await writerFixture();try{await db.exec(c27);await db.exec(c28);if(install)await db.exec(c29);return db}catch(e){await db.close();throw e}}
async function fixture(fn){const db=await setup();try{await gates(db);await fn(db,api(db))}finally{await db.close()}}
function rejection(result,owner,target,revision,change,request,reason,replayed=false){
 assert.equal(result.protocol,'calendar.shared.v1');assert.equal(result.owner,owner);assert.deepEqual(result.target,target);
 assert.equal(result.request_id,request);assert.equal(result.expected_revision,revision);assert.deepEqual(result.change,change);
 assert.equal(result.status,'rejected');assert.equal(result.replayed,replayed);assert.equal(result.rejection_code,reason);assert.equal(result.rejected_revision,revision);
 assert.equal(Object.hasOwn(result,'applied_revision'),false);assert.equal(Object.hasOwn(result,'applied_items'),false);
 assert.equal(result.current.owner,owner);assert.deepEqual(result.current.target,target);
 if(!replayed)assert.equal(result.current.revision,revision);
 return result;
}
test('N5R-E bounded invalid values return exact durable rejection without changing rows, sequence or successful receipts',()=>fixture(async(db,a)=>{
 const before=await evidence(db),cases=[
  [digital,null,put({...dv,every:1.5}),id(901),'invalid_value'],
  [away,null,put(['2026-02-30']),id(902),'invalid_value'],
  [t('cal','show'),null,put('true'),id(903),'invalid_value'],
  [t('cal','done'),null,put({one:'true'}),id(904),'invalid_value'],
  [home,null,put({...hv,kind:'digital'}),id(905),'invalid_value'],
  [garbage,null,put({...rule,days:[7]}),id(906),'invalid_value'],
  [digital,null,{op:'put'},id(907),'invalid_put'],
  [away,null,{op:'unknown'},id(908),'invalid_operation']
 ];
 for(const [target,revision,change,request,reason] of cases){
  rejection(await a.write(target,revision,change,request),users.a,target,revision,change,request,reason);
  assert.deepEqual(await evidence(db),before);
 }
 const rows=await rejections(db);assert.equal(rows.length,cases.length);
 for(const [target,revision,change,request,reason] of cases){
  const stored=rows.find(x=>x.request_id===request);assert.equal(stored.auth_user_id,users.a);
  assert.deepEqual(stored.target,target);assert.equal(stored.expected_revision,revision);assert.deepEqual(stored.change,change);assert.equal(stored.reason,reason);
  rejection(await a.write(target,revision,change,request),users.a,target,revision,change,request,reason,true);
 }
 assert.deepEqual(await rejections(db),rows);assert.deepEqual(await evidence(db),before);
}));
test('N5R-E a rejected UUID never becomes saved after the cause disappears; changed target/change/revision are denied',()=>fixture(async(db,a)=>{
 await legacy(db,scalar,[rule]);const change=put(rule),req=id(910);
 rejection(await a.write(garbage,null,change,req),users.a,garbage,null,change,req,'legacy_reconciliation');
 const original=await rejections(db);
 const legacyRow=await a.read(scalar);const migrated=await a.write(scalar,legacyRow.revision,migrate,id(911));assert.equal(migrated.status,'saved');
 const now=await a.read(garbage),before=await evidence(db);
 const replay=rejection(await a.write(garbage,null,change,req),users.a,garbage,null,change,req,'legacy_reconciliation',true);
 assert.deepEqual(replay.current,now);assert.deepEqual(await evidence(db),before);
 await denied(()=>a.write(garbage,now.revision,change,req),'22023');
 await denied(()=>a.write(garbage,null,put({...rule,days:[2]}),req),'22023');
 await denied(()=>a.write(home,null,put(hv),req),'22023');
 assert.deepEqual(await rejections(db),original);assert.deepEqual(await evidence(db),before);
 const corrected=await a.write(garbage,now.revision,put({...rule,days:[2]}),id(912));assert.equal(corrected.status,'saved');
 const again=await a.write(garbage,null,change,req);assert.deepEqual(again.current,corrected.current);assert.equal(again.status,'rejected');assert.deepEqual(await rejections(db),original);
}));
test('N5R-E only a live item can be removed; exact original removal replay still succeeds, stale versions conflict',()=>fixture(async(db,a)=>{
 for(const [i,target,value] of [[0,digital,dv],[10,home,hv],[20,garbage,rule]]){
  const absent=id(920+i);rejection(await a.write(target,null,remove,absent),users.a,target,null,remove,absent,'not_live_item');
  const initial=await a.write(target,null,put(value),id(921+i)),deleted=await a.write(target,initial.current.revision,remove,id(922+i));
  assert.equal(deleted.status,'saved');assert.ok(deleted.current.record.deleted_at);assert.deepEqual(deleted.current.record.value,value);
  const before=await evidence(db),rejects=await rejections(db);
  const old=await a.write(target,initial.current.revision,remove,id(923+i));assert.equal(old.status,'conflict');assert.deepEqual(old.current,deleted.current);
  assert.deepEqual(await rejections(db),rejects);assert.deepEqual(await evidence(db),before);
  const fresh=id(924+i);rejection(await a.write(target,deleted.current.revision,remove,fresh),users.a,target,deleted.current.revision,remove,fresh,'not_live_item');
  assert.deepEqual(await evidence(db),before);
  const retry=await a.write(target,initial.current.revision,remove,id(922+i));assert.equal(retry.status,'saved');assert.equal(retry.replayed,true);assert.deepEqual(retry.current,deleted.current);
  const restored=await a.write(target,deleted.current.revision,put(value),id(925+i));assert.equal(restored.status,'saved');
  const late=await a.write(target,deleted.current.revision,remove,fresh);assert.equal(late.status,'rejected');assert.equal(late.replayed,true);assert.deepEqual(late.current,restored.current);
  const originalRetry=await a.write(target,initial.current.revision,remove,id(922+i));assert.equal(originalRetry.status,'saved');assert.equal(originalRetry.replayed,true);assert.deepEqual(originalRetry.current,restored.current);
 }
}));
test('N5R-E stale invalid payload conflicts before value validation; out-of-envelope, auth and cross-writer errors never become terminal evidence',()=>fixture(async(db,a)=>{
 const saved=await a.write(digital,null,put(dv),id(960)),bad=put({...dv,every:0});
 const before=await evidence(db);
 const conflict=await a.write(digital,null,bad,id(961));assert.equal(conflict.status,'conflict');assert.deepEqual(conflict.current,saved.current);
 await denied(()=>a.write(digital,saved.current.revision,put({...dv,name:'日'.repeat(11000)}),id(962)),'22023');
 let deep='leaf';for(let i=0;i<22;i++)deep={next:deep};
 await denied(()=>a.write(digital,saved.current.revision,put({...dv,deep}),id(963)),'22023');
 await denied(()=>a.write({...digital,doc:'other'},null,bad,id(964)),'22023');
 await denied(()=>a.write(digital,'bad',bad,id(965)),'22023');
 await denied(()=>a.write(digital,saved.current.revision,bad,null),'22023');
 await denied(()=>a.write({...digital,app:'sukkiri'},null,remove,id(966)));
 await denied(()=>api(db,users.b).write(digital,null,bad,id(967)));
 await denied(()=>api(db,null).write(digital,null,bad,id(968)));
 assert.deepEqual(await rejections(db),[]);assert.deepEqual(await evidence(db),before);
}));
test('N5R-E rejection ledger is private, owner-bound and rechecks pause, verification and reviewed path before replay',()=>fixture(async(db,a)=>{
 const req=id(970),change=put({...dv,every:0});rejection(await a.write(digital,null,change,req),users.a,digital,null,change,req,'invalid_value');
 await denied(()=>access(db).as(users.a,'select * from ga_private.calendar_shared_rejections'));
 await denied(()=>access(db).as(users.a,'delete from ga_private.calendar_shared_rejections'));
 await denied(()=>access(db).as(users.a,"select ga_private.calendar_shared_value_checked('cal','cycles','sk_digital','{}',null)"));
 await denied(()=>api(db,users.b).write(digital,null,change,req));
 await gates(db,users.b);const b=api(db,users.b),bs=await b.write(digital,null,put(dv),req);assert.equal(bs.status,'saved');assert.equal(bs.current.owner,users.b);
 const original=await rejections(db);
 for(const [off,on] of [
  ["update ga_private.calendar_shared_access set enabled=false where auth_user_id='"+users.a+"'","update ga_private.calendar_shared_access set enabled=true where auth_user_id='"+users.a+"'"],
  ["update auth.users set email_confirmed_at=null where id='"+users.a+"'","update auth.users set email_confirmed_at=now() where id='"+users.a+"'"],
  ['update ga_private.roadmap_control set paused=true','update ga_private.roadmap_control set paused=false']
 ]){
  await db.exec('reset role;'+off);await denied(()=>a.write(digital,null,change,req));await db.exec('reset role;'+on);
  rejection(await a.write(digital,null,change,req),users.a,digital,null,change,req,'invalid_value',true);
 }
 assert.deepEqual(await rejections(db),original);assert.deepEqual(await b.write(digital,null,put(dv),req).then(r=>r.current),bs.current);
}));
test('N5R-E failure to record exact rejection rolls back; arbitrary DML validation/receipt errors are not definitive',()=>fixture(async(db,a)=>{
 const bad=put({...dv,every:0}),req=id(980);
 for(const body of ["return null;","new.reason:='invalid_operation';return new;"]){
  await db.exec('reset role;create function fixture_reject_fail() returns trigger language plpgsql as $$begin '+body+'end$$;create trigger fixture_reject_fail before insert on ga_private.calendar_shared_rejections for each row execute function fixture_reject_fail()');
  const before=await evidence(db);await denied(()=>a.write(digital,null,bad,req),'40001');assert.deepEqual(await evidence(db),before);assert.deepEqual(await rejections(db),[]);
  await db.exec('reset role;drop trigger fixture_reject_fail on ga_private.calendar_shared_rejections;drop function fixture_reject_fail()');
 }
 for(const [table,code] of [['akatsuki_state','22023'],['ga_private.calendar_shared_receipts','P2901'],['ga_private.calendar_shared_receipts','40001']]){
  await db.exec("reset role;create function fixture_reject_fail() returns trigger language plpgsql as $$begin raise exception 'synthetic write failure' using errcode='"+code+"';end$$;create trigger fixture_reject_fail before insert on "+table+" for each row execute function fixture_reject_fail()");
  const before=await evidence(db,false);await denied(()=>a.write(digital,null,put(dv),req),code);assert.deepEqual(await evidence(db,false),before);assert.deepEqual(await rejections(db),[]);
  await db.exec('reset role;drop trigger fixture_reject_fail on '+table+';drop function fixture_reject_fail()');
 }
 assert.equal((await a.write(digital,null,put(dv),req)).status,'saved');
}));
test('N5R-E legacy migration refusal is durable and no partially written item can become a rejection',()=>fixture(async(db,a)=>{
 await legacy(db,scalar,[rule,{...rule,id:'g2',days:[]}]);await legacy(db,garbage,rule);
 const s=await a.read(scalar),before=await evidence(db);
 rejection(await a.write(scalar,s.revision,migrate,id(990)),users.a,scalar,s.revision,migrate,id(990),'legacy_reconciliation');
 assert.deepEqual(await evidence(db),before);
 await db.exec("reset role;delete from akatsuki_state where path='garbage' and item_key<>''");
 const replay=await a.write(scalar,s.revision,migrate,id(990));assert.equal(replay.status,'rejected');assert.equal(replay.replayed,true);
 const rejs=await rejections(db);
 await db.exec("reset role;create function fixture_item_fail() returns trigger language plpgsql as $$begin if new.item_key='g2' then raise exception 'synthetic migration failure' using errcode='22023';end if;return new;end$$;create trigger fixture_item_fail before insert on akatsuki_state for each row execute function fixture_item_fail()");
 const prior=await evidence(db,false);
 await denied(()=>a.write(scalar,s.revision,migrate,id(991)),'22023');assert.deepEqual(await evidence(db,false),prior);assert.deepEqual(await rejections(db),rejs);
 await db.exec('reset role;drop trigger fixture_item_fail on akatsuki_state;drop function fixture_item_fail()');
 const migrated=await a.write(scalar,s.revision,migrate,id(991));assert.equal(migrated.status,'saved');assert.equal(migrated.applied_items.length,2);assert.ok(migrated.current.record.deleted_at);
 assert.equal((await a.write(scalar,s.revision,migrate,id(990))).status,'rejected');
}));
test('N5R-E installation preserves prior saved receipts and rejects drift atomically without enabling any gate',async()=>{
 const db=await setup(false);try{
  await gates(db);const a=api(db),saved=await a.write(digital,null,put(dv),id(999)),before=await evidence(db);
  await db.exec("alter function ga_private.calendar_shared_value(text,text,text,jsonb,jsonb) set search_path=public");
  await assert.rejects(()=>db.exec(c29),/review exact calendar candidate routine/);await db.exec('rollback');
  assert.equal((await db.query("select to_regclass('ga_private.calendar_shared_rejections')::text t")).rows[0].t,null);assert.deepEqual(await evidence(db),before);
  await db.exec("alter function ga_private.calendar_shared_value(text,text,text,jsonb,jsonb) set search_path=''");
  await db.exec(c29);assert.deepEqual(await evidence(db),before);assert.deepEqual(await rejections(db),[]);
  const replay=await a.write(digital,null,put(dv),id(999));assert.equal(replay.status,'saved');assert.equal(replay.replayed,true);assert.deepEqual(replay.current,saved.current);
  assert.deepEqual(await evidence(db),before);
 }finally{await db.close()}
});
