import {test} from 'node:test';
import assert from 'node:assert/strict';
import {writerFixture,readCandidate,access,users,id} from './roadmap-shared-writer-support.mjs';
const c27=await readCandidate('27_calendar_shared_writers.sql'),c28=await readCandidate('28_calendar_collection_reads.sql'),c29=await readCandidate('29_calendar_rejection_evidence.sql'),c30=await readCandidate('30_calendar_replacement_protection.sql');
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
  await db.query("insert into ga_private.calendar_shared_access values($1,$2,$3,true,'Synthetic replacement review')",[owner,app,path]);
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
async function setup(install=true){const db=await writerFixture();try{await db.exec(c27);await db.exec(c28);await db.exec(c29);if(install)await db.exec(c30);return db}catch(e){await db.close();throw e}}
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

const g2=t('sukkiri','garbage','g2'),g3=t('sukkiri','garbage','g3');
const rule2={...rule,id:'g2',days:[5],label:'Paper',short:'紙',icon:'paper'};
const guarded=s=>({op:'remove',replacement:{key:s.target.key,revision:s.revision}});
async function seed(a){return {first:(await a.write(garbage,null,put(rule),id(1100))).current,second:(await a.write(g2,null,put(rule2),id(1101))).current};}
async function preserved(db,action){
 const before=await evidence(db);const outcome=await action();assert.deepEqual(await evidence(db),before);return outcome;
}
test('R1R-A fresh unguarded garbage removals are durably refused and exact guarded removals retain replacement and original receipt',()=>fixture(async(db,a)=>{
 const {first,second}=await seed(a),req=id(1102);
 rejection(await preserved(db,()=>a.write(garbage,first.revision,remove,req)),users.a,garbage,first.revision,remove,req,'replacement_required');
 const stored=await rejections(db);assert.equal(stored.length,1);
 rejection(await preserved(db,()=>a.write(garbage,first.revision,remove,req)),users.a,garbage,first.revision,remove,req,'replacement_required',true);
 await denied(()=>a.write(garbage,first.revision,guarded(second),req),'22023');
 const change=guarded(second),saved=await a.write(garbage,first.revision,change,id(1103));
 assert.equal(saved.status,'saved');assert.deepEqual(saved.change,change);assert.deepEqual(saved.applied_items,[]);
 assert.ok(saved.current.record.deleted_at);assert.deepEqual(saved.current.record.value,rule);
 assert.deepEqual(await a.read(g2),second);
 const updated=(await a.write(g2,second.revision,put({...rule2,label:'Later edit'}),id(1104))).current;
 const replay=await preserved(db,()=>a.write(garbage,first.revision,change,id(1103)));
 assert.equal(replay.status,'saved');assert.equal(replay.replayed,true);assert.deepEqual(replay.current,saved.current);
 assert.deepEqual(replay.change,change);assert.deepEqual(await a.read(g2),updated);
 await denied(()=>a.write(garbage,first.revision,guarded(updated),id(1103)),'22023');
 rejection(await preserved(db,()=>a.write(garbage,first.revision,remove,req)),users.a,garbage,first.revision,remove,req,'replacement_required',true);
 assert.deepEqual(await rejections(db),stored);
}));
test('R1R-A stale exact replacement, malformed guard, self-reference and out-of-envelope inputs never remove a live target',()=>fixture(async(db,a)=>{
 const {first,second}=await seed(a);
 const good=guarded(second),cases=[
  [{op:'remove',replacement:null},'replacement_required'],
  [{op:'remove',replacement:[]},'replacement_required'],
  [{op:'remove',replacement:{}},'replacement_required'],
  [{...good,extra:true},'replacement_required'],
  [{op:'remove',replacement:{...good.replacement,owner:users.a}},'replacement_required'],
  [{op:'remove',replacement:{key:'g2',revision:5}},'replacement_required'],
  [{op:'remove',replacement:{key:'g2',revision:null}},'replacement_required'],
  [{op:'remove',replacement:{key:'',revision:second.revision}},'replacement_required'],
  [{op:'remove',replacement:{key:'g2\n',revision:second.revision}},'replacement_required'],
  [{op:'remove',replacement:{key:'日',revision:second.revision}},'replacement_required'],
  [guarded(first),'replacement_required'],
  [{op:'remove',replacement:{key:'g2',revision:'z'.repeat(32)}},'replacement_required'],
  [{op:'remove',replacement:{key:'g3',revision:second.revision}},'replacement_changed']
 ];
 for(let i=0;i<cases.length;i++){const [change,reason]=cases[i],req=id(1110+i);
  rejection(await preserved(db,()=>a.write(garbage,first.revision,change,req)),users.a,garbage,first.revision,change,req,reason);
 }
 const oldCount=(await rejections(db)).length;
 const revised=(await a.write(g2,second.revision,put({...rule2,label:'New version'}),id(1130))).current;
 const req=id(1131);rejection(await preserved(db,()=>a.write(garbage,first.revision,good,req)),users.a,garbage,first.revision,good,req,'replacement_changed');
 const stale=await preserved(db,()=>a.write(garbage,'0'.repeat(32),guarded(revised),id(1132)));
 assert.equal(stale.status,'conflict');assert.equal(stale.replayed,false);assert.deepEqual(stale.current,first);
 await denied(()=>a.write(garbage,first.revision,{op:'remove',replacement:{key:'x'.repeat(33000),revision:second.revision}},id(1133)),'22023');
 assert.equal((await rejections(db)).length,oldCount+1);
 assert.deepEqual(await a.read(garbage),first);
 const saved=await a.write(garbage,first.revision,guarded(revised),id(1134));assert.equal(saved.status,'saved');
 rejection(await preserved(db,()=>a.write(garbage,first.revision,good,req)),users.a,garbage,first.revision,good,req,'replacement_changed',true);
}));
test('R1R-A only an exact live configured renderable replacement owned by the caller qualifies',()=>fixture(async(db,a)=>{
 const {first,second}=await seed(a);
 const values=[{...rule2,days:[]},{...rule2,short:null},{...rule2,short:4},{...rule2,icon:'constructor'},{...rule2,icon:3},{...rule2,color:'#12345'},{...rule2,color:12}];
 for(let i=0;i<values.length;i++){
  const prev=await a.read(g2),v=values[i],s=(await a.write(g2,prev.revision,put(v),id(1140+i*2))).current,change=guarded(s),req=id(1141+i*2);
  rejection(await preserved(db,()=>a.write(garbage,first.revision,change,req)),users.a,garbage,first.revision,change,req,'replacement_changed');
 }
 // Legacy data can contain invalid fields the reviewed value validator rejects.
 await db.exec("reset role;update akatsuki_state set value=jsonb_set(value,'{days}','[7]') where path='garbage' and item_key='g2'");
 const invalid=await a.read(g2);
 rejection(await preserved(db,()=>a.write(garbage,first.revision,guarded(invalid),id(1155))),users.a,garbage,first.revision,guarded(invalid),id(1155),'replacement_changed');
 const restored=(await a.write(g2,invalid.revision,put(rule2),id(1156))).current;
 const deleted=(await a.write(g2,restored.revision,guarded(first),id(1157))).current;
 assert.ok(deleted.record.deleted_at);
 rejection(await preserved(db,()=>a.write(garbage,first.revision,guarded(deleted),id(1158))),users.a,garbage,first.revision,guarded(deleted),id(1158),'replacement_changed');
 await gates(db,users.b);const b=api(db,users.b);
 const foreign=(await b.write(g3,null,put({...rule2,id:'g3'}),id(1159))).current;
 rejection(await preserved(db,()=>a.write(garbage,first.revision,guarded(foreign),id(1160))),users.a,garbage,first.revision,guarded(foreign),id(1160),'replacement_changed');
 await legacy(db,{...g3,app:'cal'},{...rule2,id:'g3'});
 const before=await evidence(db),ledger=await rejections(db);
 await denied(()=>a.write(garbage,first.revision,guarded(foreign),id(1161)));
 assert.deepEqual(await evidence(db),before);assert.deepEqual(await rejections(db),ledger);
 assert.deepEqual(await a.read(garbage),first);
}));
test('R1R-A old bare receipts and rejections survive the guarded-contract installation and only fresh UUIDs use the new guard',async()=>{
 const db=await setup(false);try{
  await gates(db);const a=api(db),{first,second}=await seed(a);
  const saved=await a.write(garbage,first.revision,remove,id(1170));assert.equal(saved.status,'saved');
  const bad=put({...rule2,days:[7]});const original=await a.write(g2,second.revision,bad,id(1171));assert.equal(original.rejection_code,'invalid_value');
  const before=await evidence(db),oldLedger=await rejections(db);
  await db.exec('reset role');await db.exec(c30);
  assert.deepEqual(await evidence(db),before);assert.deepEqual(await rejections(db),oldLedger);
  const replay=await a.write(garbage,first.revision,remove,id(1170));assert.deepEqual(replay,{...saved,replayed:true});
  const rejected=await a.write(g2,second.revision,bad,id(1171));assert.deepEqual(rejected,{...original,replayed:true});
  rejection(await a.write(g2,second.revision,remove,id(1172)),users.a,g2,second.revision,remove,id(1172),'replacement_required');
  const restored=(await a.write(garbage,saved.current.revision,put(rule),id(1173))).current;
  const change=guarded(restored);
  await denied(()=>a.write(g2,second.revision,change,id(1172)),'22023');
  assert.equal((await a.write(g2,second.revision,change,id(1174))).status,'saved');
 }finally{await db.close()}
});
test('R1R-A legacy reconciliation, non-garbage operations, live-only removal and original wire bounds remain unchanged',()=>fixture(async(db,a)=>{
 await legacy(db,scalar,[rule,rule2]);const s=await a.read(scalar);
 const migrated=await a.write(scalar,s.revision,migrate,id(1180));assert.equal(migrated.status,'saved');assert.equal(migrated.applied_items.length,2);
 const first=await a.read(garbage),second=await a.read(g2);
 // A live scalar even alongside only tombstones remains reconciliation, not guarded deletion.
 await db.exec("reset role;update akatsuki_state set deleted_at=null where path='garbage' and item_key=''");
 const change=guarded(second);
 rejection(await preserved(db,()=>a.write(garbage,first.revision,change,id(1181))),users.a,garbage,first.revision,change,id(1181),'legacy_reconciliation');
 await db.exec("reset role;update akatsuki_state set deleted_at=now() where path='garbage' and item_key=''");
 const newRule=(await a.write(garbage,first.revision,put(rule),id(1182))).current;
 const saved=await a.write(garbage,newRule.revision,change,id(1183));assert.equal(saved.status,'saved');
 rejection(await a.write(garbage,saved.current.revision,change,id(1184)),users.a,garbage,saved.current.revision,change,id(1184),'not_live_item');
 const d=await a.write(digital,null,put(dv),id(1185)),h=await a.write(home,null,put(hv),id(1186));
 for(const [n,target,row] of [[1187,digital,d.current],[1188,home,h.current]]){
  rejection(await a.write(target,row.revision,change,id(n)),users.a,target,row.revision,change,id(n),'not_live_item');
  assert.equal((await a.write(target,row.revision,remove,id(n+2))).status,'saved');
 }
 assert.equal((await a.write(away,null,put(['2026-12-01']),id(1191))).status,'saved');
}));
test('R1R-A exact post-DML replacement recheck rolls back target, replacement and receipts; no terminal rejection from mutation errors',()=>fixture(async(db,a)=>{
 const {first,second}=await seed(a),change=guarded(second),req=id(1200);
 for(const [table,event,body] of [
  ['akatsuki_state','after update',"if new.path='garbage' and new.item_key='g1' then update public.akatsuki_state set deleted_at=now(),updated_by='sukkiri' where user_id=new.user_id and doc='calapp_sukkiri' and path='garbage' and item_key='g2';end if;return new;"],
  ['ga_private.calendar_shared_receipts','after insert',"update public.akatsuki_state set deleted_at=now(),updated_by='sukkiri' where user_id=new.auth_user_id and doc='calapp_sukkiri' and path='garbage' and item_key='g2';return new;"],
  ['ga_private.calendar_shared_receipts','before insert',"raise exception 'unexpected DML failure' using errcode='P3002';"]
 ]){
  await db.exec('reset role;create function fixture_r1ra_drift() returns trigger language plpgsql as $$begin '+body+'end$$;create trigger fixture_r1ra_drift '+event+' on '+table+' for each row execute function fixture_r1ra_drift()');
  const before=await evidence(db,false),ledger=await rejections(db);
  await denied(()=>a.write(garbage,first.revision,change,req),body.includes('P3002')?'P3002':'40001');
  assert.deepEqual(await evidence(db,false),before);assert.deepEqual(await rejections(db),ledger);
  await db.exec('reset role;drop trigger fixture_r1ra_drift on '+table+';drop function fixture_r1ra_drift()');
 }
 assert.equal((await a.write(garbage,first.revision,change,req)).status,'saved');assert.deepEqual(await a.read(g2),second);
}));
test('R1R-A rejection recording failure leaves both rows and original ledgers unchanged',()=>fixture(async(db,a)=>{
 const {first}=await seed(a),req=id(1210);
 await db.exec("reset role;create function fixture_r1ra_ledger() returns trigger language plpgsql as $$begin new.reason:='replacement_changed';return new;end$$;create trigger fixture_r1ra_ledger before insert on ga_private.calendar_shared_rejections for each row execute function fixture_r1ra_ledger()");
 const before=await evidence(db),ledger=await rejections(db);
 await denied(()=>a.write(garbage,first.revision,remove,req),'40001');assert.deepEqual(await evidence(db),before);assert.deepEqual(await rejections(db),ledger);
 await db.exec('reset role;drop trigger fixture_r1ra_ledger on ga_private.calendar_shared_rejections;drop function fixture_r1ra_ledger()');
 rejection(await a.write(garbage,first.revision,remove,req),users.a,garbage,first.revision,remove,req,'replacement_required');
}));
test('R1R-A install refuses routine and ledger drift atomically and never grants new privileges or enables a gate',async()=>{
 const db=await setup(false);try{
  const before=await evidence(db),ledger=await rejections(db);
  await db.exec("alter function ga_private.calendar_shared_value_checked(text,text,text,jsonb,jsonb) set search_path=public");
  await assert.rejects(()=>db.exec(c30),/review exact calendar candidate routine/);await db.exec('rollback');
  assert.deepEqual(await evidence(db),before);assert.deepEqual(await rejections(db),ledger);
  await db.exec("alter function ga_private.calendar_shared_value_checked(text,text,text,jsonb,jsonb) set search_path=''");
  await db.exec('alter table ga_private.calendar_shared_rejections add constraint fixture_r1ra_extra check(true)');
  await assert.rejects(()=>db.exec(c30),/review exact candidate 29 rejection ledger shape/);await db.exec('rollback');
  assert.deepEqual(await evidence(db),before);assert.deepEqual(await rejections(db),ledger);
  await db.exec('alter table ga_private.calendar_shared_rejections drop constraint fixture_r1ra_extra');
  await db.exec(c30);assert.deepEqual(await evidence(db),before);assert.deepEqual(await rejections(db),ledger);
  const a=api(db);await denied(()=>a.write(garbage,null,remove,id(1220)));
  for(const role of ['anon','service_role','authenticated']){
   const {rows}=await db.query("select has_table_privilege($1,'ga_private.calendar_shared_rejections','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') as ledger,has_function_privilege($1,'public.ga_calendar_shared_write(jsonb,text,jsonb,uuid)','execute') as writer,has_function_privilege($1,'ga_private.calendar_shared_value_checked(text,text,text,jsonb,jsonb)','execute') as validator",[role]);
   assert.deepEqual(rows[0],{ledger:false,writer:role==='authenticated',validator:false});
  }
  await gates(db);const {first,second}=await seed(a);
  await db.exec("reset role;update ga_private.calendar_shared_access set enabled=false where owner_app='sukkiri' and path='garbage'");
  const beforeDenial=await evidence(db);
  await denied(()=>a.write(garbage,first.revision,guarded(second),id(1221)));assert.deepEqual(await evidence(db),beforeDenial);
 }finally{await db.close()}
});
