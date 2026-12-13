import {test} from 'node:test';
import assert from 'node:assert/strict';
import {writerFixture,readCandidate,access,users,id} from './roadmap-shared-writer-support.mjs';

const prior=await Promise.all(['27_calendar_shared_writers.sql','28_calendar_collection_reads.sql',
 '29_calendar_rejection_evidence.sql','30_calendar_replacement_protection.sql','31_calendar_consumer_validation.sql'].map(readCandidate));
const candidate=await readCandidate('35_calendar_collection_capacity.sql');
const target=(key,path='cycles')=>({doc:'calapp_sukkiri',app:'sukkiri',path,key});
const value=(key,name='Capacity review 日本語')=>({id:key,kind:'home',name,every:7,anchor:'2026-12-01',color:'#123456'});
const put=v=>({op:'put',value:v});
const read=(db,actor,path='cycles')=>access(db).as(actor,'select public.ga_calendar_collection_read($1,$2) r',['cal',path]).then(x=>x.rows[0].r);
const write=(db,actor,t,revision,change,n)=>access(db).as(actor,'select public.ga_calendar_shared_write($1,$2,$3,$4) r',[t,revision,change,id(n)]).then(x=>x.rows[0].r);
async function fixture(fn,install=true){
 const db=await writerFixture();
 try{
  for(const sql of prior)await db.exec(sql);
  await db.exec('reset role');
  for(const actor of [users.a,users.b])for(const path of ['cycles','garbage']){
   await db.query("insert into ga_private.calendar_shared_access values($1,'sukkiri',$2,true,'Synthetic CAP')",[actor,path]);
   await db.query("insert into ga_private.calendar_collection_access values($1,'cal',$2,true,'Synthetic CAP')",[actor,path]);
  }
  if(install)await db.exec(candidate);
  await fn(db);
 }finally{await db.close();}
}
async function seed(db,actor,n,padding=0,keypad=0){
 await db.exec('reset role');
 await db.query("insert into akatsuki_state(user_id,doc,path,item_key,owner_app,updated_by,value,deleted_at) select $1,'calapp_sukkiri','cycles',k,'sukkiri','sukkiri',jsonb_build_object('id',k,'kind','home','name',repeat('x',$3::integer),'every',7,'anchor','2026-12-01'),now() from (select 'sk_cap_hist_'||lpad(i::text,5,'0')||repeat('k',$4::integer) k from generate_series(1,$2::integer) i) q",[actor,n,padding,keypad]);
}
async function evidence(db){
 await db.exec('reset role');
 return (await db.query("select jsonb_build_object('rows',(select coalesce(jsonb_agg(to_jsonb(s) order by user_id,doc,path,item_key),'[]') from akatsuki_state s),'receipts',(select coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),'[]') from ga_private.calendar_shared_receipts r),'clock',(select jsonb_build_object('last_value',last_value,'is_called',is_called) from akatsuki_seq)) r")).rows[0].r;
}
async function metrics(db,actor){
 await db.exec('reset role');
 return (await db.query("select count(*)::integer n,coalesce(sum(octet_length(to_jsonb(s)::text)),0)::integer raw,coalesce(sum(octet_length(jsonb_build_object('protocol','calendar.shared.v1','owner',s.user_id,'target',jsonb_build_object('doc',s.doc,'app',s.owner_app,'path',s.path,'key',s.item_key),'revision',repeat('0',32),'record',to_jsonb(s))::text)),0)::integer+greatest(count(*)::integer-1,0)*2+2 snapshots from akatsuki_state s where user_id=$1 and doc='calapp_sukkiri' and path='cycles' and owner_app='sukkiri'",[actor])).rows[0];
}
function proof(r,t,change,n,actor=users.a,revision=null){
 assert.equal(r.protocol,'calendar.shared.v1');assert.equal(r.owner,actor);assert.deepEqual(r.target,t);
 assert.deepEqual(r.change,change);assert.equal(r.request_id,id(n));assert.equal(r.expected_revision,revision);
 assert.equal(r.rejected_revision,revision);assert.equal(r.status,'rejected');assert.equal(r.rejection_code,'collection_capacity');
}
async function rejectAndReplay(db,t,revision,change,n){
 const before=await evidence(db);
 const r=await write(db,users.a,t,revision,change,n);proof(r,t,change,n,users.a,revision);assert.equal(r.replayed,false);
 assert.deepEqual(await evidence(db),before);
 const replay=await write(db,users.a,t,revision,change,n);proof(replay,t,change,n,users.a,revision);assert.equal(replay.replayed,true);
 assert.deepEqual(await evidence(db),before);
 await db.exec('reset role');
 const ledgers=(await db.query("select to_jsonb(r) r from ga_private.calendar_shared_rejections r where auth_user_id=$1 and request_id=$2",[users.a,id(n)])).rows;
 assert.equal(ledgers.length,1);assert.equal(ledgers[0].r.reason,'collection_capacity');
 assert.deepEqual(ledgers[0].r.target,t);assert.deepEqual(ledgers[0].r.change,change);
 assert.equal(ledgers[0].r.expected_revision,revision);
 return r;
}
test('R1R-CAP-A installation keeps historical receipts and rows, and private size helpers are not API privileges',()=>fixture(async db=>{
 const t=target('sk_cap_old'),saved=await write(db,users.a,t,null,put(value(t.key)),1);
 const before=await evidence(db);await db.exec(candidate);assert.deepEqual(await evidence(db),before);
 const replay=await write(db,users.a,t,null,put(value(t.key)),1);assert.equal(replay.status,'saved');assert.equal(replay.replayed,true);assert.equal(replay.applied_revision,saved.applied_revision);
 assert.deepEqual(await evidence(db),before);
 for(const role of ['anon','authenticated','service_role']){
  const x=await db.query("select has_function_privilege($1,'ga_private.calendar_collection_fits(bigint,bigint,bigint)','execute') a,has_function_privilege($1,'ga_private.calendar_collection_projected_fits(uuid,text,text,text,text,jsonb,jsonb)','execute') b",[role]);
  assert.deepEqual(x.rows[0],{a:false,b:false});
 }
},false));
test('R1R-CAP-A 1024 includes historical tombstones; 1025 is exact pre-DML rejection, same-key changes and other owner still work',()=>fixture(async db=>{
 await seed(db,users.a,1023);
 const t=target('sk_cap_last'),change=put(value(t.key));
 const saved=await write(db,users.a,t,null,change,2);assert.equal(saved.status,'saved');
 const at=await read(db,users.a);assert.equal(at.records.length,1024);assert.equal(at.records.filter(x=>x.record.deleted_at!==null).length,1023);
 const next=target('sk_cap_extra'),attempt=put(value(next.key));
 await rejectAndReplay(db,next,null,attempt,3);
 assert.deepEqual(await read(db,users.a),at);
 await assert.rejects(()=>write(db,users.a,next,null,put(value(next.key,'changed request')),3),e=>e.code==='22023');
 const other=await write(db,users.b,next,null,attempt,3);assert.equal(other.status,'saved');assert.equal(other.replayed,false);
 assert.equal((await read(db,users.b)).records.length,1);
 assert.equal((await write(db,users.a,t,null,change,2)).replayed,true);
 const changed=await write(db,users.a,t,saved.current.revision,put(value(t.key,'Updated existing row')),4);assert.equal(changed.status,'saved');
 const removed=await write(db,users.a,t,changed.current.revision,{op:'remove'},5);assert.equal(removed.status,'saved');
 assert.equal((await read(db,users.a)).records.length,1024);
 const revived=await write(db,users.a,t,removed.current.revision,change,6);assert.equal(revived.status,'saved');
 assert.equal((await read(db,users.a)).records.length,1024);
 // Existing over-limit histories are never compacted or reinterpreted as absence.
 await db.exec('reset role');
 await db.query("insert into akatsuki_state(user_id,doc,path,item_key,owner_app,updated_by,value,deleted_at) values($1,'calapp_sukkiri','cycles','sk_cap_historical_extra','sukkiri','sukkiri',$2,now())",[users.a,value('sk_cap_historical_extra')]);
 const over=await evidence(db);
 await assert.rejects(()=>read(db,users.a),e=>e.code==='22023'&&/collection exceeds review limit/.test(e.message));
 assert.equal((await write(db,users.a,t,null,change,2)).replayed,true);
 assert.deepEqual(await evidence(db),over);
 await rejectAndReplay(db,target('sk_cap_later'),null,put(value('sk_cap_later')),7);
}));
test('R1R-CAP-A raw row-byte bound rejects before mutation below row limit',()=>fixture(async db=>{
 await seed(db,users.a,64,32000);
 const before=await metrics(db,users.a);assert.ok(before.raw<=2097152&&before.snapshots<=2398976,JSON.stringify(before));
 assert.equal((await read(db,users.a)).records.length,64);
 const t=target('sk_cap_large');
 const change=put(value(t.key,'x'.repeat(32000)));
 await rejectAndReplay(db,t,null,change,8);
 assert.deepEqual(await metrics(db,users.a),before);
}));
test('R1R-CAP-A snapshot envelope byte bound is independent of row JSONB; reader holds existing oversized history',()=>fixture(async db=>{
 await seed(db,users.a,1000,0,175);
 const first=await metrics(db,users.a);
 const padding=Math.floor((2390000-first.snapshots)/first.n);assert.ok(padding>0);
 await db.query("update akatsuki_state set value=jsonb_set(value,'{name}',to_jsonb(repeat('x',$2::integer))),updated_by=owner_app where user_id=$1 and doc='calapp_sukkiri' and path='cycles'",[users.a,padding]);
 const before=await metrics(db,users.a);assert.ok(before.raw+30000<2097152&&before.snapshots<2398976&&before.snapshots+20000>2398976,JSON.stringify(before));
 const at=await read(db,users.a);assert.equal(at.records.length,1000);
 const t=target('sk_cap_envelope'),change=put(value(t.key,'x'.repeat(20000)));
 await rejectAndReplay(db,t,null,change,9);
 assert.deepEqual(await metrics(db,users.a),before);
 // Explicit legacy oversize fixture: old raw row guard would accept it.
 await db.exec('reset role');
 await db.query("insert into akatsuki_state(user_id,doc,path,item_key,owner_app,updated_by,value,deleted_at) values($1,'calapp_sukkiri','cycles',$2,'sukkiri','sukkiri',$3,now())",[users.a,t.key,change.value]);
 const over=await metrics(db,users.a);assert.ok(over.raw<=2097152&&over.n<=1024&&over.snapshots>2398976,JSON.stringify(over));
 const preserved=await evidence(db);
 await assert.rejects(()=>read(db,users.a),e=>e.code==='22023'&&/collection exceeds review limit/.test(e.message));
 assert.deepEqual(await evidence(db),preserved);
}));
test('R1R-CAP-A exact numeric bounds and explicit garbage conversion retain scalar tombstone and receipt',()=>fixture(async db=>{
 const x=(await db.query("select ga_private.calendar_collection_fits(1024,2097152,2398976) ok,ga_private.calendar_collection_fits(1025,2097152,2398976) rows,ga_private.calendar_collection_fits(1024,2097153,2398976) raw,ga_private.calendar_collection_fits(1024,2097152,2398977) envelope")).rows[0];
 assert.deepEqual(x,{ok:true,rows:false,raw:false,envelope:false});
 const rule={id:'cap-g1',label:'Paper 紙',days:[1],weeks:[]};
 const t=target('','garbage');
 await db.query("insert into akatsuki_state(user_id,doc,path,item_key,owner_app,updated_by,value) values($1,'calapp_sukkiri','garbage','','sukkiri','sukkiri',$2)",[users.a,[rule]]);
 const old=await read(db,users.a,'garbage');
 const saved=await write(db,users.a,t,old.records[0].revision,{op:'migrate_garbage'},10);
 assert.equal(saved.status,'saved');assert.equal(saved.applied_items.length,1);
 const now=await read(db,users.a,'garbage');
 assert.equal(now.records.length,2);assert.ok(now.records[0].record.deleted_at);assert.deepEqual(now.records[0].record.value,[rule]);
 assert.deepEqual(now.records[1].record.value,rule);
 assert.equal((await write(db,users.a,t,old.records[0].revision,{op:'migrate_garbage'},10)).replayed,true);
}));
