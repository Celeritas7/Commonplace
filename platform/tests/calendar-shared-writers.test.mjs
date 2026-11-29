import {test} from 'node:test';
import assert from 'node:assert/strict';
import {writerFixture,readCandidate,access,users,id} from './roadmap-shared-writer-support.mjs';

const candidate=await readCandidate('27_calendar_shared_writers.sql');
const target=(app,path,key='')=>({doc:'calapp_sukkiri',app,path,key});
const away=target('cal','away'),digital=target('cal','cycles','sk_digital'),home=target('sukkiri','cycles','sk_home');
const garbage=target('sukkiri','garbage','g1'),scalar=target('sukkiri','garbage');
const digitalValue={id:'digital',kind:'digital',name:'Keep 日本語',every:14,anchor:'2026-11-29',color:'#abcdef'};
const homeValue={id:'sk_home',kind:'home',name:'Clean',every:7,anchor:'2026-11-30',wk:true,color:null};
const rule={id:'g1',label:'燃えるごみ',short:'燃',icon:'flame',days:[1,4],weeks:[2,4],color:'#c0392b'};
const put=value=>({op:'put',value});
const remove={op:'remove'},migrate={op:'migrate_garbage'};
const denied=(f,code='42501')=>assert.rejects(f,e=>e.code===code);
const api=(db,owner=users.a)=>{const {as}=access(db);return {
 read:t=>as(owner,'select ga_calendar_shared_read($1) r',[t]).then(r=>r.rows[0].r),
 list:(app,path)=>as(owner,'select ga_calendar_shared_list($1,$2) r',[app,path]).then(r=>r.rows[0].r),
 write:(t,rev,c,req=id(701))=>as(owner,'select ga_calendar_shared_write($1,$2,$3,$4) r',[t,rev,c,req]).then(r=>r.rows[0].r)
}};
async function enable(db,owner=users.a,scopes=[['cal','away'],['cal','done'],['cal','overrides'],['cal','block'],['cal','show'],['cal','wm'],['cal','cycles'],['sukkiri','cycles'],['sukkiri','garbage']]){
 await db.exec('reset role');
 for(const [app,path] of scopes)await db.query("insert into ga_private.calendar_shared_access values($1,$2,$3,true,'Synthetic review')",[owner,app,path]);
}
async function fixture(work){const db=await writerFixture();try{await db.exec(candidate);await work(db,api(db))}finally{await db.close()}}
async function legacy(db,t,v,owner=users.a){
 await db.exec('reset role');
 await db.query('insert into akatsuki_state(user_id,doc,path,item_key,owner_app,updated_by,value) values($1,$2,$3,$4,$5,$5,$6)',[owner,t.doc,t.path,t.key,t.app,v]);
}
async function evidence(db,clock=true){
 await db.exec('reset role');
 return (await db.query("select jsonb_build_object('state',(select coalesce(jsonb_agg(to_jsonb(s) order by user_id,doc,path,item_key),'[]') from akatsuki_state s),'receipts',(select coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),'[]') from ga_private.calendar_shared_receipts r)"+(clock?",'clock',(select jsonb_build_object('last_value',last_value,'is_called',is_called) from akatsuki_seq)":"")+") r")).rows[0].r;
}
test('N5A gates default deny, are path-scoped, and cannot be changed or replayed across owners',()=>fixture(async(db,a)=>{
 await denied(()=>a.read(away));await denied(()=>a.list('cal','away'));await denied(()=>api(db,null).read(away));
 await enable(db,users.a,[['cal','away']]);
 await denied(()=>a.read(digital));await denied(()=>a.write(home,null,put(homeValue)));
 const first=await a.write(away,null,put(['2026-11-29']));assert.equal(first.current.record.user_id,users.a);
 await denied(()=>api(db,users.b).read(away));await enable(db,users.b,[['cal','away']]);
 const b=api(db,users.b);assert.equal((await b.read(away)).record,null);
 assert.equal((await b.list('cal','away')).records.length,0);
 const second=await b.write(away,null,put(['2026-12-01']));assert.equal(second.replayed,false);
 assert.equal(second.current.record.user_id,users.b);
 assert.deepEqual((await a.write(away,null,put(['2026-11-29']))).current,first.current);
 await denied(()=>access(db).as(users.a,'select * from ga_private.calendar_shared_receipts'));
 await denied(()=>access(db).as(users.a,"update ga_private.calendar_shared_access set enabled=true"));
 await denied(()=>access(db).as(users.a,'select ga_private.calendar_shared_snapshot($1)',[away]));
}));
test('N5A scalar shapes, kind and exact identities preserve all paths and owner boundaries',()=>fixture(async(db,a)=>{
 await enable(db);
 for(const [i,path,value] of [[1,'away',['2026-11-29']],[2,'done',{'sk_home|2026-11-29':true}],[3,'overrides',{'sk_home|2026-11-29':'skip'}],
 [4,'block',{urg:true,any:false,away:true,hol:false}],[5,'show',true],[6,'wm',false]]){
  const t=target('cal',path),saved=await a.write(t,null,put(value),id(710+i));assert.deepEqual(saved.current.record.value,value);
 }
 const d=await a.write(digital,null,put(digitalValue),id(720)),h=await a.write(home,null,put(homeValue),id(721));
 assert.deepEqual(d.current.record.value,digitalValue);assert.deepEqual(h.current.record.value,homeValue);
 assert.equal((await a.list('cal','cycles')).records.length,1);
 assert.equal((await a.list('sukkiri','cycles')).records.length,1);
 await denied(()=>a.read({...home,app:'cal'}));await denied(()=>a.write({...digital,app:'sukkiri'},d.current.revision,remove,id(722)));
 const before=await evidence(db);
 for(const [t,c] of [[target('cal','garbage','g1'),put(rule)],[target('sukkiri','away'),put([])],[{...away,doc:'task_tags'},put([])],[{...away,key:'x'},put([])],
 [target('cal','cycles','sk_wrong'),put(digitalValue)],[target('sukkiri','cycles','sk_new'),put({...homeValue,id:'sk_new',kind:'digital'})],
 [target('cal','cycles','sk_absent'),remove]]){
  await denied(()=>a.write(t,null,c,id(723)),'22023');
 }
 const show=target('cal','show'),showVersion=(await a.read(show)).revision,awayVersion=(await a.read(away)).revision;
 await denied(()=>a.write(show,showVersion,remove,id(724)),'22023');
 await denied(()=>a.write(away,awayVersion,put(['2026-02-30']),id(724)),'22023');
 await denied(()=>a.write(digital,d.current.revision,put({...digitalValue,id:'changed'}),id(724)),'22023');
 await denied(()=>a.write(home,h.current.revision,put({...homeValue,kind:'digital'}),id(724)),'22023');
 assert.deepEqual(await evidence(db),before);
}));
test('N5A exact replay returns current row, conflicts preserve clock and receipt, tombstones retain values',()=>fixture(async(db,a)=>{
 await enable(db);
 const first=await a.write(digital,null,put(digitalValue)),updated=await a.write(digital,first.current.revision,put({...digitalValue,name:'Updated'}),id(731));
 const before=await evidence(db);
 const conflict=await a.write(digital,first.current.revision,remove,id(732));assert.equal(conflict.status,'conflict');assert.deepEqual(conflict.current,updated.current);
 const replay=await a.write(digital,null,put(digitalValue));assert.equal(replay.replayed,true);assert.equal(replay.applied_revision,first.applied_revision);assert.deepEqual(replay.current,updated.current);
 await denied(()=>a.write(digital,null,put({...digitalValue,name:'Changed'})),'22023');
 await denied(()=>a.write(home,null,put(homeValue)),'22023');
 assert.deepEqual(await evidence(db),before);
 const retired=await a.write(digital,updated.current.revision,remove,id(733));assert.ok(retired.current.record.deleted_at);assert.deepEqual(retired.current.record.value,updated.current.record.value);
 assert.equal((await a.write(digital,null,put(digitalValue),id(734))).status,'conflict');
 assert.deepEqual((await a.write(digital,null,put(digitalValue))).current,retired.current);
 assert.ok((await a.list('cal','cycles')).records[0].record.deleted_at);
}));
test('N5A historical cycle keys are stable; no automatic duplicate or owner reassignment',()=>fixture(async(db,a)=>{
 await enable(db);const historical={...home,key:'sk_sk_home'};await legacy(db,historical,homeValue);
 const original=await a.read(historical),before=await evidence(db);
 await denied(()=>a.write(home,null,put(homeValue)),'22023');assert.deepEqual(await evidence(db),before);
 const next=await a.write(historical,original.revision,put({...homeValue,wk:false}),id(740));
 assert.equal(next.current.record.item_key,historical.key);assert.equal(next.current.record.value.id,homeValue.id);
 await denied(()=>a.write({...historical,app:'cal'},next.current.revision,remove,id(741)));
 const deleted=await a.write(historical,next.current.revision,remove,id(742));assert.ok(deleted.current.record.deleted_at);
 await denied(()=>a.write(home,null,put(homeValue),id(743)),'22023');
}));
test('N5A exact scalar conversion is explicit, atomic and retains raw legacy value; per-item replay never rewrites',()=>fixture(async(db,a)=>{
 await enable(db);const second={...rule,id:'g2',label:'Paper',days:[],weeks:[]},original=[rule,second];await legacy(db,scalar,original);
 const s=await a.read(scalar),before=await evidence(db);
 await denied(()=>a.write(garbage,null,put(rule),id(750)),'22023');
 await denied(()=>a.write(scalar,s.revision,put(original),id(751)),'22023');
 assert.deepEqual(await evidence(db),before);
 const m=await a.write(scalar,s.revision,migrate,id(752));assert.equal(m.status,'saved');assert.equal(m.applied_items.length,2);
 assert.ok(m.current.record.deleted_at);assert.deepEqual(m.current.record.value,original);
 assert.deepEqual(m.applied_items.map(x=>x.record.value),original);
 const g=await a.read(garbage),next=await a.write(garbage,g.revision,put({...rule,days:[2]}),id(753));
 const replay=await a.write(scalar,s.revision,migrate,id(752));assert.equal(replay.replayed,true);assert.deepEqual(replay.applied_items,m.applied_items);assert.deepEqual(await a.read(garbage),next.current);
 assert.deepEqual((await a.list('sukkiri','garbage')).records.map(x=>x.target.key),['','g1','g2']);
}));
test('N5A mixed legacy representations and malformed scalar stay intact; explicit empty retirement preserves fallback',()=>fixture(async(db,a)=>{
 await enable(db);await legacy(db,scalar,[rule]);await legacy(db,garbage,rule);
 const current=await a.read(scalar),before=await evidence(db);
 await denied(()=>a.write(scalar,current.revision,migrate,id(760)),'22023');assert.deepEqual(await evidence(db),before);
 await db.exec("reset role;delete from akatsuki_state where doc='calapp_sukkiri' and path='garbage' and item_key<>'';update akatsuki_state set value='[{\"id\":\"g1\"}]',updated_by='sukkiri' where path='garbage'");
 const malformed=await a.read(scalar),e=await evidence(db);
 await denied(()=>a.write(scalar,malformed.revision,migrate,id(761)),'22023');assert.deepEqual(await evidence(db),e);
 await db.exec("reset role;update akatsuki_state set value='[]',updated_by='sukkiri' where path='garbage'");
 const empty=await a.read(scalar);
 assert.equal((await a.write(scalar,malformed.revision,migrate,id(762))).status,'conflict');
 const retired=await a.write(scalar,empty.revision,migrate,id(763));assert.deepEqual(retired.applied_items,[]);assert.ok(retired.current.record.deleted_at);
}));
test('N5A changed legacy row, bounds and revoked authorization preserve original work',()=>fixture(async(db,a)=>{
 await enable(db);const first=await a.write(away,null,put(['2026-11-29']));
 await db.exec("reset role;update akatsuki_state set value='[\"2026-12-01\"]',updated_by='cal' where doc='calapp_sukkiri' and path='away'");
 const current=await a.read(away),before=await evidence(db);
 assert.equal((await a.write(away,first.current.revision,put([]),id(770))).status,'conflict');
 const large=await a.write(home,null,put({...homeValue,name:'日'.repeat(11000)}),id(771)).then(()=>null,e=>e);
 assert.equal(large?.code,'22023');assert.equal(large?.message,'calendar input bounds rejected');
 const deep={...homeValue};let nested='leaf';for(let i=0;i<22;i++)nested={next:nested};deep.extra=nested;
 await denied(()=>a.write(home,null,put(deep),id(772)),'22023');
 assert.deepEqual(await evidence(db),before);
 for(const [off,on] of [
 ['update ga_private.calendar_shared_access set enabled=false','update ga_private.calendar_shared_access set enabled=true'],
 ["update auth.users set email_confirmed_at=null where id='"+users.a+"'","update auth.users set email_confirmed_at=now() where id='"+users.a+"'"],
 ['update ga_private.roadmap_control set paused=true','update ga_private.roadmap_control set paused=false']]){
  await db.exec('reset role;'+off);await denied(()=>a.read(away));await denied(()=>a.list('cal','away'));await denied(()=>a.write(away,null,put(['2026-11-29'])));
  await db.exec('reset role;'+on);
 }
 assert.deepEqual((await a.write(away,null,put(['2026-11-29']))).current,current);
}));
test('N5A row/receipt failure rolls back all affected records and receipts, including partial scalar migration',()=>fixture(async(db,a)=>{
 await enable(db);await legacy(db,scalar,[rule,{...rule,id:'g2'}]);const s=await a.read(scalar);
 for(const [table,body] of [['akatsuki_state',"if new.item_key='g2' then return null;end if;return new;"],
 ['ga_private.calendar_shared_receipts','return null;'],['ga_private.calendar_shared_receipts',"new.change:='{}';return new;"]]){
  await db.exec('reset role;create function fixture_n5_fail() returns trigger language plpgsql as $$begin '+body+'end$$;create trigger z_n5_fail before insert on '+table+' for each row execute function fixture_n5_fail()');
  const before=await evidence(db,false);await denied(()=>a.write(scalar,s.revision,migrate,id(780)),'40001');assert.deepEqual(await evidence(db,false),before);
  await db.exec('reset role;drop trigger z_n5_fail on '+table+';drop function fixture_n5_fail()');
 }
 assert.equal((await a.write(scalar,s.revision,migrate,id(780))).status,'saved');
}));
test('N5A unexpected catalog drift aborts installation without changing existing rows',async()=>{
 const db=await writerFixture();try{
  await legacy(db,home,homeValue);await db.exec("alter function public.akatsuki_state_guard() set search_path=public");
  await assert.rejects(()=>db.exec(candidate),/review candidate 23 state trigger/);await db.exec('rollback');
  assert.equal((await db.query("select to_regclass('ga_private.calendar_shared_receipts')::text r")).rows[0].r,null);
  assert.deepEqual((await db.query("select value from akatsuki_state where doc='calapp_sukkiri'")).rows[0].value,homeValue);
 }finally{await db.close()}
});
