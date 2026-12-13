import {test} from 'node:test';
import assert from 'node:assert/strict';
import {writerFixture,readCandidate,access,users,id} from './roadmap-shared-writer-support.mjs';
import {calendarRenderabilityReader} from '../acceptance/calendar-renderability-contract.mjs';
const c27=await readCandidate('27_calendar_shared_writers.sql'),c28=await readCandidate('28_calendar_collection_reads.sql'),c29=await readCandidate('29_calendar_rejection_evidence.sql'),c30=await readCandidate('30_calendar_replacement_protection.sql'),c31=await readCandidate('31_calendar_consumer_validation.sql');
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
  await db.query("insert into ga_private.calendar_shared_access values($1,$2,$3,true,'Synthetic renderability review')",[owner,app,path]);
 for(const path of ['cycles','garbage'])await db.query("insert into ga_private.calendar_collection_access values($1,'cal',$2,true,'Synthetic renderability review')",[owner,path]);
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
async function setup(install=true){const db=await writerFixture();try{await db.exec(c27);await db.exec(c28);await db.exec(c29);await db.exec(c30);if(install)await db.exec(c31);return db}catch(e){await db.close();throw e}}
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

const g2=t('sukkiri','garbage','g2'),rule2={...rule,id:'g2',label:'Paper 日本語',icon:'paper',short:'紙'};
const reader=await calendarRenderabilityReader();
const collection=(db,owner,path)=>access(db).as(owner,"select ga_calendar_collection_read('cal',$1) r",[path]).then(r=>r.rows[0].r);
const projection=async(db,path,owner=users.a)=>reader.project(await collection(db,owner,path),owner,path);
const snapshot=async(db)=>({rows:await evidence(db),rejections:await rejections(db)});
const guardFor=s=>({op:'remove',replacement:{key:s.target.key,revision:s.revision}});
async function refused(db,a,target,revision,change,request,reason='invalid_value'){
 const before=await snapshot(db),result=await a.write(target,revision,change,request);
 rejection(result,users.a,target,revision,change,request,reason);
 assert.deepEqual(await evidence(db),before.rows);
 const ledger=await rejections(db),entry=ledger.find(x=>x.request_id===request);
 assert.equal(ledger.length,before.rejections.length+1);assert.deepEqual(ledger.filter(x=>x.request_id!==request),before.rejections);
 assert.equal(entry.auth_user_id,users.a);assert.deepEqual(entry.target,target);assert.deepEqual(entry.change,change);
 assert.equal(entry.expected_revision,revision);assert.equal(entry.reason,reason);
 const replay=await a.write(target,revision,change,request);assert.deepEqual(replay,{...result,replayed:true});
 assert.deepEqual(await evidence(db),before.rows);assert.deepEqual(await rejections(db),ledger);
 return result;
}
test('R1R-B1 successful boundary values render through the exact reviewed Calendar consumer, preserving extras and legacy aliases',()=>fixture(async(db,a)=>{
 const boundary=[{...hv,every:1,anchor:'',color:null,extra:{keep:'日本語'}},{...hv,every:36500,anchor:'2028-02-29',color:'#ABCd1234'}];
 let revision=null;
 for(let i=0;i<boundary.length;i++){
  const result=await a.write(home,revision,put(boundary[i]),id(1300+i));assert.equal(result.status,'saved');
  assert.deepEqual(result.current.record.value,boundary[i]);assert.deepEqual(await projection(db,'cycles'),[boundary[i]]);
  revision=result.current.revision;
 }
 const legacyId=t('sukkiri','cycles','sk_legacy-safe');
 const historical={...hv,id:'legacy-safe',every:4,color:'#abc'};
 await legacy(db,legacyId,historical);
 const old=await a.read(legacyId),updated={...historical,every:36500,color:'#AbCd'};
 assert.equal((await a.write(legacyId,old.revision,put(updated),id(1302))).status,'saved');
 const maxId='sk_'+ 'x'.repeat(197),maxTarget=t('sukkiri','cycles',maxId),maxValue={...hv,id:maxId,color:'#ABCDEF'};
 assert.equal((await a.write(maxTarget,null,put(maxValue),id(1303))).status,'saved');
 const actual=await projection(db,'cycles');assert.ok(actual.some(x=>x.id===maxId));assert.ok(actual.some(x=>x.id==='legacy-safe'&&x.every===36500));
 const configured={...rule,short:'',icon:'',color:null,extra:{keep:true}};
 const saved=await a.write(garbage,null,put(configured),id(1304));assert.equal(saved.status,'saved');
 const unscheduled={...rule2,days:[],icon:null,color:'#abc8'};
 assert.equal((await a.write(g2,null,put(unscheduled),id(1305))).status,'saved');
 assert.deepEqual(await projection(db,'garbage'),[configured,unscheduled]);
}));
test('R1R-B1 invalid home intervals, identity and color receive immutable invalid_value evidence without poisoning Calendar',()=>fixture(async(db,a)=>{
 const first=await a.write(home,null,put(hv),id(1310)),base=first.current;
 const cases=[
  [home,base.revision,{...hv,every:36501}],[home,base.revision,{...hv,every:9007199254740991}],
  [home,base.revision,{...hv,every:0}],[home,base.revision,{...hv,every:1.5}],
  [home,base.revision,{...hv,anchor:'0000-01-01'}],[home,base.revision,{...hv,anchor:'2026-02-30'}],
  [home,base.revision,{...hv,color:'#12345'}],[home,base.revision,{...hv,color:3}],[home,base.revision,{...hv,color:'red'}]
 ];
 for(const badId of ['sk_日本語','sk_bad space','sk_'+ 'x'.repeat(198)]){
  cases.push([t('sukkiri','cycles',badId),null,{...hv,id:badId}]);
 }
 for(let i=0;i<cases.length;i++){
  const [target,rev,value]=cases[i];await refused(db,a,target,rev,put(value),id(1320+i));
  assert.deepEqual(await projection(db,'cycles'),[hv]);
 }
 const stale=await a.write(home,null,put({...hv,every:36501}),id(1340));assert.equal(stale.status,'conflict');
 const fixed={...hv,every:36500};
 const saved=await a.write(home,base.revision,put(fixed),id(1341));assert.equal(saved.status,'saved');
 const rejected=await a.write(home,base.revision,put({...hv,every:36501}),id(1320));
 assert.equal(rejected.status,'rejected');assert.equal(rejected.replayed,true);assert.deepEqual(rejected.current,saved.current);
 await denied(()=>a.write(home,base.revision,put(fixed),id(1320)),'22023');
 assert.deepEqual(await projection(db,'cycles'),[fixed]);
}));
test('R1R-B1 invalid garbage metadata and IDs cannot enter an otherwise renderable collection',()=>fixture(async(db,a)=>{
 const first=(await a.write(garbage,null,put(rule),id(1350))).current;
 const invalid=[{...rule,short:null},{...rule,short:2},{...rule,icon:'constructor'},{...rule,icon:3},{...rule,color:'#12345'},{...rule,color:4}];
 for(let i=0;i<invalid.length;i++){await refused(db,a,garbage,first.revision,put(invalid[i]),id(1351+i));assert.deepEqual(await projection(db,'garbage'),[rule]);}
 for(const [i,badId] of ['日本語','bad key','x'.repeat(201)].entries()){
  await refused(db,a,t('sukkiri','garbage',badId),null,put({...rule,id:badId}),id(1360+i));
 }
 const accepted={...rule2,short:'紙',icon:'paper',color:'#abCD'};
 assert.equal((await a.write(g2,null,put(accepted),id(1364))).status,'saved');
 assert.deepEqual(await projection(db,'garbage'),[rule,accepted]);
 const second=await a.read(g2),removed=await a.write(garbage,first.revision,guardFor(second),id(1365));
 assert.equal(removed.status,'saved');assert.deepEqual(await projection(db,'garbage'),[accepted]);
}));
test('R1R-B1 invalid legacy scalar migration rejects the entire conversion before DML; fresh exact repair is explicit',()=>fixture(async(db,a)=>{
 const bad=[rule,{...rule2,icon:'unknown'}];
 await legacy(db,scalar,bad);const old=await a.read(scalar);
 await refused(db,a,scalar,old.revision,migrate,id(1370));
 assert.deepEqual(await a.read(scalar),old);
 assert.equal((await a.read(garbage)).record,null);assert.equal((await a.read(g2)).record,null);
 // Synthetic legacy operator deliberately repairs the fixture; candidate
 // installation and failed migration never normalize the original bytes.
 await db.exec("reset role");await db.query("update akatsuki_state set value=$1,updated_by='sukkiri' where user_id=$2 and doc='calapp_sukkiri' and path='garbage' and item_key='' ",[[rule,rule2],users.a]);
 const revised=await a.read(scalar),converted=await a.write(scalar,revised.revision,migrate,id(1371));
 assert.equal(converted.status,'saved');assert.equal(converted.applied_items.length,2);
 assert.ok(converted.current.record.deleted_at);assert.deepEqual(await projection(db,'garbage'),[rule,rule2]);
 const prior=await a.write(scalar,old.revision,migrate,id(1370));assert.equal(prior.status,'rejected');assert.equal(prior.replayed,true);
 assert.deepEqual(prior.current,converted.current);
}));
test('R1R-B1 installation never changes historical invalid records, old receipts, or reviewed candidate 30 guard and ACL',async()=>{
 const db=await setup(false);try{
  await gates(db);const a=api(db);
  const bad={...hv,every:36501},old=await a.write(home,null,put(bad),id(1380));
  assert.equal(old.status,'saved');const held=await collection(db,users.a,'cycles');
  assert.throws(()=>reader.project(held,users.a,'cycles'),/not safe to render/);
  const badRule={...rule2,icon:'constructor'};
  const oldGarbage=await a.write(g2,null,put(badRule),id(1381));assert.equal(oldGarbage.status,'saved');
  const first=await a.write(garbage,null,put(rule),id(1382));assert.equal(first.status,'saved');
  const oldRejection=await a.write(garbage,first.current.revision,remove,id(1383));assert.equal(oldRejection.rejection_code,'replacement_required');
  const before=await snapshot(db);
  const fn=async()=>{await db.exec('reset role');return (await db.query("select pg_get_functiondef('public.ga_calendar_shared_write(jsonb,text,jsonb,uuid)'::regprocedure) f")).rows[0].f;};
  const original=await fn();await db.exec(c31);
  assert.deepEqual(await snapshot(db),before);assert.equal(await fn(),original);
  assert.deepEqual(await a.write(home,null,put(bad),id(1380)),{...old,replayed:true});
  assert.deepEqual(await a.write(g2,null,put(badRule),id(1381)),{...oldGarbage,replayed:true});
  assert.deepEqual(await a.write(garbage,first.current.revision,remove,id(1383)),{...oldRejection,replayed:true});
  assert.deepEqual(await snapshot(db),before);
  assert.deepEqual(await collection(db,users.a,'cycles'),held);
  assert.throws(()=>reader.project(held,users.a,'cycles'),/not safe to render/);
  await refused(db,a,garbage,first.current.revision,guardFor(oldGarbage.current),id(1384),'replacement_changed');
  await refused(db,a,home,old.current.revision,put({...bad,name:'not a correction'}),id(1385));
  assert.equal((await a.write(home,old.current.revision,put(hv),id(1386))).status,'saved');
  assert.deepEqual(await projection(db,'cycles'),[hv]);
  const corrected=(await a.write(g2,oldGarbage.current.revision,put(rule2),id(1387))).current;
  assert.deepEqual(await projection(db,'garbage'),[rule,rule2]);
  const saved=await a.write(garbage,first.current.revision,guardFor(corrected),id(1388));
  assert.equal(saved.status,'saved');assert.deepEqual(await projection(db,'garbage'),[rule2]);
 }finally{await db.close()}
});
test('R1R-B1 scope and installation drift: no new authority, unrelated paths keep candidate 30 semantics',async()=>{
 const db=await setup(false);try{
  const before=await snapshot(db);
  await db.exec("alter function public.ga_calendar_shared_write(jsonb,text,jsonb,uuid) set lock_timeout='8s'");
  await assert.rejects(()=>db.exec(c31),/review exact calendar candidate routine/);await db.exec('rollback');
  assert.deepEqual(await snapshot(db),before);
  await db.exec("alter function public.ga_calendar_shared_write(jsonb,text,jsonb,uuid) set lock_timeout='5s'");
  await db.exec('alter table ga_private.calendar_shared_rejections add constraint fixture_r1rb_extra check(true)');
  await assert.rejects(()=>db.exec(c31),/review exact candidate 30 rejection ledger shape/);await db.exec('rollback');
  assert.deepEqual(await snapshot(db),before);
  await db.exec('alter table ga_private.calendar_shared_rejections drop constraint fixture_r1rb_extra');
  await db.exec(c31);assert.deepEqual(await snapshot(db),before);
  const a=api(db);await denied(()=>a.write(home,null,put(hv),id(1390)));
  for(const role of ['anon','authenticated','service_role']){
   await db.exec('reset role');const {rows}=await db.query("select has_function_privilege($1,'public.ga_calendar_shared_write(jsonb,text,jsonb,uuid)','execute') as writer,has_function_privilege($1,'ga_private.calendar_shared_value_checked(text,text,text,jsonb,jsonb)','execute') as validator,has_table_privilege($1,'ga_private.calendar_shared_rejections','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') as ledger",[role]);
   assert.deepEqual(rows[0],{writer:role==='authenticated',validator:false,ledger:false});
  }
  await gates(db);assert.equal((await a.write(digital,null,put({...dv,every:36501}),id(1391))).status,'saved');
  assert.equal((await a.write(away,null,put(['2028-02-29']),id(1392))).status,'saved');
  assert.equal((await a.write(t('cal','done'),null,put({one:true}),id(1393))).status,'saved');
 }finally{await db.close()}
});
