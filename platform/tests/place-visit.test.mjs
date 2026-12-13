import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {writerFixture,readCandidate,access,users,id} from './roadmap-shared-writer-support.mjs';
const candidate=await readCandidate('33_place_visit.sql'),fixtureSQL=await readFile(new URL('./place-visit-fixture.sql',import.meta.url),'utf8');
const target={device:'phone',since:'2026-11-30T00:00:00Z',place_id:'cafe'};
const create={op:'create',label:'静かな Café',class:'cafe'};
const api=(db,owner=users.a)=>{const {as}=access(db);return {
 read:t=>as(owner,'select ga_place_visit_read($1) r',[t]).then(x=>x.rows[0].r),
 write:(t,rev,c,req)=>as(owner,'select ga_place_visit_write($1,$2,$3,$4) r',[t,rev,c,req]).then(x=>x.rows[0].r)
}};
const deny=(fn,code='42501')=>assert.rejects(fn,e=>e.code===code);
async function gate(db,owner=users.a,enabled=true){await db.exec('reset role');await db.query("insert into ga_private.place_visit_access values($1,$2,'Synthetic N7A') on conflict(auth_user_id) do update set enabled=excluded.enabled",[owner,enabled]);}
async function place(db,owner,key,retired=false,lat=null,lng=null,label=key){await db.exec('reset role');await db.query("insert into akatsuki_places(user_id,id,label,class,aliases,ord,lat,lng,radius_m,added_by,retired_at) values($1,$2,$3,'cafe',array['old-'||$2],42,$4,$5,90,'rm',case when $6 then now() else null end)",[owner,key,label,lat,lng,retired]);}
async function visit(db,owner,device,since,lat=35,lng=139,placeId=null,closed=false,merged=null){await db.exec('reset role');await db.query("insert into akatsuki_visits(user_id,device,since,last_seen_at,until,lat,lng,radius_m,acc_m,place_id,source_app,merged_into) values($1,$2,$3::timestamptz,$3::timestamptz+interval '1 minute',case when $7 then $3::timestamptz+interval '1 minute' else null end,$4,$5,70,20,$6,'akatsuki',$8)",[owner,device,since,lat,lng,placeId,closed,merged]);}
async function setup(install=true){const db=await writerFixture();try{
 await db.exec(fixtureSQL);if(install)await db.exec(candidate);
 // Dynamic timestamps keep the 30-day rule valid on future CI runs.
 const stamp=(await db.query("select to_char(now()-interval '5 minutes','YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"') s")).rows[0].s;
 const t={...target,since:stamp};
 await visit(db,users.a,t.device,t.since);await visit(db,users.b,t.device,t.since,36,140);
 for(const owner of [users.a,users.b])await db.query("insert into akatsuki_vocab(user_id,ns,id,schema) values($1,'enum','place_class','{\"values\":[\"home\",\"office\",\"transit\",\"cafe\",\"out\"]}')",[owner]);
 return {db,t,a:api(db),b:api(db,users.b)};
 }catch(e){await db.close();throw e;}}
async function run(fn){const f=await setup();try{await gate(f.db);await fn(f);}finally{await f.db.close();}}
async function evidence(db,clock=true){await db.exec('reset role');return (await db.query("select jsonb_build_object('places',(select coalesce(jsonb_agg(to_jsonb(p) order by user_id,id),'[]') from akatsuki_places p),'visits',(select coalesce(jsonb_agg(to_jsonb(v) order by user_id,device,since),'[]') from akatsuki_visits v),'vocab',(select coalesce(jsonb_agg(to_jsonb(v) order by user_id,ns,id),'[]') from akatsuki_vocab v),'other_receipts',(select coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),'[]') from ga_private.roadmap_shared_receipts r)"+(clock?",'clock',(select jsonb_build_object('last_value',last_value,'is_called',is_called) from akatsuki_seq)":"")+") r")).rows[0].r;}
async function outcomes(db){await db.exec('reset role');return (await db.query('select * from ga_private.place_visit_outcomes order by auth_user_id,request_id')).rows;}
async function refuse(f,t,s,c,req,code){
 const {db,a}=f,before=await evidence(db),prior=await outcomes(db);
 const r=await a.write(t,s.revision,c,req);
 assert.equal(r.protocol,'place.visit.v1');assert.equal(r.owner,users.a);assert.deepEqual(r.target,t);assert.equal(r.request_id,req);
 assert.equal(r.status,'rejected');assert.equal(r.rejection_code,code);assert.equal(r.rejected_revision,s.revision);assert.equal(r.replayed,false);assert.deepEqual(r.current,s);assert.deepEqual(r.change,c);
 assert.deepEqual(await evidence(db),before);const after=await outcomes(db);assert.equal(after.length,prior.length+1);
 assert.deepEqual(after.filter(x=>x.request_id!==req),prior);assert.deepEqual(await a.write(t,s.revision,c,req),{...r,replayed:true});
 assert.deepEqual(await outcomes(db),after);assert.deepEqual(await evidence(db),before);return r;
}
test('N7A confirmed owner gates, exact target, private records and no foreign location disclosure',async()=>{
 const {db,t,a,b}=await setup();try{
  await deny(()=>a.read(t));await deny(()=>api(db,null).read(t));await gate(db);
  const s=await a.read(t);assert.equal(s.availability,'open');assert.equal(s.visit.user_id,users.a);assert.equal(s.visit.lat,35);assert.equal(s.place,null);
  await deny(()=>b.read(t));await gate(db,users.b);const other=await b.read(t);assert.equal(other.visit.lat,36);assert.equal(other.owner,users.b);
  const absent=await a.read({...t,device:'foreign-only'});assert.equal(absent.availability,'missing');assert.equal(absent.visit,null);assert.equal(absent.place,null);assert.deepEqual(absent.affected,[]);
  await deny(()=>access(db).as(users.a,'select * from ga_private.place_visit_outcomes'));
  await deny(()=>access(db).as(users.a,"insert into ga_private.place_visit_access values($1,true,'Spoof')",[users.b]));
  for(const target of [{...t,owner:users.b},{...t,since:'now'},{...t,device:''},{...t,place_id:3}])await deny(()=>a.read(target),'22023');
 }finally{await db.close()}
});
test('N7A exact create from owned visit, labels only reviewed nearby unassigned rows and retains everything else',()=>run(async f=>{
 const {db,a,t}=f;await visit(db,users.a,'near',t.since,35.0001,139,null,true);
 await visit(db,users.a,'far',t.since,35.1,139,null,true);
 await visit(db,users.a,'already',t.since,35,139,'other',true);
 await visit(db,users.a,'merged',t.since,35,139,null,true,3);
 await place(db,users.b,t.place_id,false,36,140);
 const s=await a.read(t);assert.deepEqual(s.affected.map(x=>x.device),['near','phone']);
 const before=await evidence(db),r=await a.write(t,s.revision,create,id(1700));
 assert.equal(r.status,'saved');assert.equal(r.replayed,false);assert.equal(r.current.place.label,create.label);assert.equal(r.current.place.lat,35);assert.equal(r.current.place.lng,139);assert.equal(r.current.place.radius_m,100);
 assert.equal(r.current.place.added_by,'akatsuki');assert.equal(r.applied_revision,r.current.revision);assert.deepEqual(r.labelled.map(x=>x.device),['near','phone']);
 const after=await evidence(db);for(const old of before.visits){const now=after.visits.find(x=>x.user_id===old.user_id&&x.device===old.device&&x.since===old.since);if(old.user_id===users.a&&['near','phone'].includes(old.device)){assert.equal(now.place_id,t.place_id);assert.notEqual(now.updated_seq,old.updated_seq);assert.deepEqual({...now,place_id:old.place_id,updated_seq:old.updated_seq},old);}else assert.deepEqual(now,old);}
 assert.deepEqual(after.places.filter(p=>p.user_id!==users.a),before.places);assert.deepEqual(after.vocab,before.vocab);assert.deepEqual(after.other_receipts,before.other_receipts);
 const stale=await a.write(t,s.revision,create,id(1701));assert.equal(stale.status,'conflict');assert.equal((await outcomes(db)).length,1);
 const replay=await a.write(t,s.revision,create,id(1700));assert.deepEqual(replay,{...r,replayed:true});
 await deny(()=>a.write(t,s.revision,{...create,label:'Other'},id(1700)),'22023');assert.deepEqual(await evidence(db),after);
}));
test('N7A source heartbeat, concurrent nearby insertion, place metadata and class changes invalidate exact review',()=>run(async f=>{
 const {db,t,a}=f;let s=await a.read(t);
 await db.exec("reset role;update akatsuki_visits set last_seen_at=last_seen_at+interval '1 second',updated_seq=nextval('akatsuki_seq') where user_id='"+users.a+"' and device='phone'");
 assert.equal((await a.write(t,s.revision,create,id(1710))).status,'conflict');
 s=await a.read(t);await visit(db,users.a,'near',t.since,35.0001,139);
 assert.equal((await a.write(t,s.revision,create,id(1711))).status,'conflict');
 s=await a.read(t);await place(db,users.a,t.place_id,false,35,139);
 assert.equal((await a.write(t,s.revision,create,id(1712))).status,'conflict');
 s=await a.read(t);await db.exec("reset role;update akatsuki_vocab set schema='{\"values\":[\"out\"]}' where user_id='"+users.a+"' and id='place_class'");
 assert.equal((await a.write(t,s.revision,{op:'assign'},id(1713))).status,'conflict');
 assert.equal((await outcomes(db)).length,0);
}));
test('N7A explicit pin, move and restore preserve place identity, aliases, creator, historical visit data',()=>run(async f=>{
 const {db,t,a}=f;await place(db,users.a,t.place_id,false);
 let s=await a.read(t);await refuse(f,t,s,{op:'move'},id(1720),'coordinate_review');
 const pinned=await a.write(t,s.revision,{op:'pin'},id(1721));assert.equal(pinned.status,'saved');
 const pl=pinned.current.place;assert.equal(pl.radius_m,90);assert.deepEqual(pl.aliases,['old-cafe']);assert.equal(pl.ord,42);assert.equal(pl.added_by,'rm');
 await db.exec("reset role;update akatsuki_places set lat=36,lng=140,seq=nextval('akatsuki_seq') where user_id='"+users.a+"' and id='cafe'");
 s=await a.read(t);await refuse(f,t,s,{op:'assign'},id(1722),'place_far');
 const moved=await a.write(t,s.revision,{op:'move'},id(1723));assert.equal(moved.current.place.lat,35);assert.equal(moved.current.place.lng,139);
 for(const k of ['id','label','class','aliases','ord','added_by','created_at','radius_m'])assert.deepEqual(moved.current.place[k],pl[k]);
 await db.exec("reset role;update akatsuki_places set retired_at=now(),seq=nextval('akatsuki_seq') where user_id='"+users.a+"' and id='cafe'");
 s=await a.read(t);await refuse(f,t,s,create,id(1724),'place_exists');await refuse(f,t,s,{op:'assign'},id(1725),'place_retired');
 const restored=await a.write(t,s.revision,{op:'restore'},id(1726));assert.equal(restored.current.place.retired_at,null);assert.equal(restored.current.place.lat,35);assert.equal(restored.current.place.label,pl.label);
}));
test('N7A explicit collision and class refusals, closed visit replay and revocation are exact',()=>run(async f=>{
 const {db,t,a}=f;await place(db,users.a,'other',false,35,139,create.label);
 let s=await a.read(t);await refuse(f,t,s,create,id(1730),'name_collision');
 await refuse(f,t,s,{...create,class:'custom'},id(1731),'class_unavailable');
 await refuse(f,t,s,{op:'create',label:'Other',class:'cafe',lat:10},id(1732),'invalid_change');
 await db.exec("reset role;update akatsuki_places set retired_at=now() where user_id='"+users.a+"' and id='other'");
 s=await a.read(t);const saved=await a.write(t,s.revision,create,id(1733));assert.equal(saved.status,'saved');
 await db.exec("reset role;update akatsuki_visits set until=last_seen_at where user_id='"+users.a+"' and device='phone'");
 const closed=await a.read(t);assert.equal(closed.availability,'closed');
 const r=await a.write(t,s.revision,create,id(1733));assert.equal(r.replayed,true);assert.deepEqual(r.current,closed);assert.deepEqual(r.labelled,saved.labelled);
 await refuse(f,t,closed,{op:'move'},id(1734),'visit_closed');
 await gate(db,users.a,false);await deny(()=>a.write(t,s.revision,create,id(1733)));
 await gate(db);await db.exec("reset role;update ga_private.roadmap_control set paused=true where id");await deny(()=>a.read(t));
}));
test('N7A rejects shape drift atomically and unexpected DML errors roll back place, visits and receipts',async()=>{
 const f=await setup(false);try{await f.db.exec("alter table akatsuki_visits add column unexpected text");await assert.rejects(()=>f.db.exec(candidate),/review R018 visit\/vocab catalog/);await f.db.exec('rollback');assert.equal((await f.db.query("select to_regprocedure('public.ga_place_visit_read(jsonb)') is null ok")).rows[0].ok,true);}finally{await f.db.close()}
 await run(async f=>{
  const {db,a,t}=f,s=await a.read(t),before=await evidence(db,false);
  await db.exec("reset role;create function public.reject_visit_fixture() returns trigger language plpgsql as $$begin raise exception 'synthetic visit failure';end$$;create trigger reject_visit_fixture before update on akatsuki_visits for each row execute function public.reject_visit_fixture()");
  await assert.rejects(()=>a.write(t,s.revision,create,id(1740)),/synthetic visit failure/);
  assert.deepEqual(await evidence(db,false),before);assert.deepEqual(await outcomes(db),[]);
 });
});
