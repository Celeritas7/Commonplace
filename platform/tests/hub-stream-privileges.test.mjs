import {test} from 'node:test';
import assert from 'node:assert/strict';
import {protocolFixture,readCandidate,putEvent,address,access,users} from './roadmap-hub-protocol-support.mjs';
import {streamTables,streamEvidence,streamAuthority} from '../acceptance/hub-stream-authority-evidence.mjs';

const candidate=await readCandidate('41_hub_stream_privileges.sql');
const scalar=async(db,sql,args=[])=>Object.values((await db.query(sql,args)).rows[0])[0];
const snapshot=async(db,sql)=>{await db.exec('reset role');return scalar(db,sql)};
const deny=work=>assert.rejects(work,e=>e.code==='42501');
const receive=(db,n,owner=users.a)=>scalarAs(db,owner,'select ga_roadmap_receive_task_event($1) r',[n]);
const ack=(db,n,owner=users.a)=>scalarAs(db,owner,'select ga_roadmap_ack_task_event($1) r',[n]);
const scalarAs=async(db,owner,sql,args=[])=>Object.values((await access(db).as(owner,sql,args)).rows[0])[0];
const row=(db,n)=>snapshot(db,'select to_jsonb(q) from public.akatsuki_requests q where seq='+n);
async function fixture(work){
 const db=await protocolFixture();
 try{
  // Synthetic broad default ACL positive controls, not a hosted catalog
  // assertion. The legacy source and historical protocol fixture stay exact.
  await db.exec('alter role service_role bypassrls;grant all on public.akatsuki_requests,public.akatsuki_links,public.akatsuki_cursors to postgres,anon,authenticated,service_role;grant all on sequence public.akatsuki_seq to postgres,anon,authenticated,service_role;');
  await db.exec(await readCandidate('21_roadmap_hub_acknowledgements.sql'));
  await db.query("insert into ga_private.roadmap_mirror_access values($1,true,'Synthetic review'),($2,true,'Synthetic review')",[users.a,users.b]);
  await db.query("insert into ga_private.roadmap_hub_access values($1,true,'Synthetic review'),($2,true,'Synthetic review')",[users.a,users.b]);
  await work(db);
 }finally{await db.close();}
}
async function rollbackTruncate(db,role,table){
 await db.exec('reset role');
 try{await db.exec('begin;set local role '+role+';truncate public.'+table+';rollback;');}
 finally{await db.exec('rollback;reset role');}
}
async function legacy(db,owner,key){
 const {as}=access(db);
 const seq=Number((await as(owner,"insert into public.akatsuki_requests(from_app,to_app,kind,src_addr,payload,idempotency_key) values('wf','rm','fixture.stream',jsonb_build_object('key',$1::text),'{}',$1) returning seq",[key])).rows[0].seq);
 await as(owner,"select public.akatsuki_ack('rm',$1,jsonb_build_object('id',$2::text),'{\"legacy\":true}','rejected')",[seq,key]);
 const saved=await row(db,seq);
 assert.equal(saved.user_id,owner);assert.equal(saved.status,'rejected');assert.deepEqual(saved.reply,{legacy:true});assert.ok(saved.reply_seq>seq);
 return saved;
}

test('Review 3 stream whole-table and shared-clock reset closure retains pending and rejected rows, legacy operations and exact receipts',()=>fixture(async db=>{
 await putEvent(db,410001);
 const mirrored=await receive(db,410001);const first=await ack(db,410001);
 assert.equal(first.outcome,'paired');assert.ok(mirrored.task_id);
 await putEvent(db,410002,{title:'Pending original'},{...address,sub_id:'pending'});
 await putEvent(db,410003,{title:'Other owner'},{...address,sub_id:'foreign'},users.b);
 const pending=await row(db,410002),other=await row(db,410003);
 const rejected=await legacy(db,users.b,'legacy-rejected-before');
 // Prove the global clock can be changed by an authenticated role in this
 // disposable broad-ACL fixture. Advance only; never reset to an older value.
 const oldClock=Number(await snapshot(db,'select last_value from public.akatsuki_seq'));
 assert.equal(Number(await scalarAs(db,users.a,"select setval('public.akatsuki_seq',$1,true)",[oldClock+100])),oldClock+100);
 const before=await snapshot(db,streamEvidence()),retained=await snapshot(db,streamAuthority(true));
 for(const role of ['anon','authenticated'])for(const table of streamTables)await rollbackTruncate(db,role,table);
 assert.deepEqual(await snapshot(db,streamEvidence()),before);
 await db.exec(candidate);
 assert.deepEqual(await snapshot(db,streamEvidence()),before);
 assert.deepEqual(await snapshot(db,streamAuthority()),retained);
 for(const role of ['anon','authenticated']){
  for(const table of streamTables){
   assert.equal(await snapshot(db,"select has_table_privilege('"+role+"','public."+table+"','TRUNCATE,REFERENCES,TRIGGER,MAINTAIN') or has_any_column_privilege('"+role+"','public."+table+"','REFERENCES')"),false);
   await deny(()=>rollbackTruncate(db,role,table));
  }
  const owner=role==='anon'?null:users.a;
  await deny(()=>scalarAs(db,owner,"select setval('public.akatsuki_seq',$1,true)",[oldClock+101]));
 }
 assert.deepEqual(await snapshot(db,streamEvidence()),before);
 assert.equal((await ack(db,410001)).replayed,true);
 assert.deepEqual(await snapshot(db,streamEvidence()),before);
 assert.deepEqual(await row(db,410002),pending);assert.deepEqual(await row(db,410003),other);assert.deepEqual(await row(db,rejected.seq),rejected);
 assert.equal((await access(db).as(users.b,'select seq from public.akatsuki_requests where seq=410002')).rows.length,0);
 await receive(db,410002);assert.equal((await ack(db,410002)).outcome,'paired');
 const newLegacy=await legacy(db,users.a,'legacy-rejected-after');
 assert.ok(newLegacy.seq>oldClock+100);assert.deepEqual(await row(db,410003),other);assert.deepEqual(await row(db,rejected.seq),rejected);
 const closed=await snapshot(db,streamEvidence()),acl=await snapshot(db,streamAuthority());
 await db.exec(candidate);assert.deepEqual(await snapshot(db,streamAuthority()),acl);assert.deepEqual(await snapshot(db,streamEvidence()),closed);
}));

test('Review 3 stream privilege guard refuses catalog, column, role and sequence drift without changing evidence',()=>fixture(async db=>{
 await putEvent(db,410020);const before=await snapshot(db,streamEvidence());
 for(const [setup,undo,reason] of [
  ['grant update(payload) on public.akatsuki_requests to authenticated','revoke update(payload) on public.akatsuki_requests from authenticated',/catalog or column ACL changed/],
  ['grant select on public.akatsuki_links to public','revoke select on public.akatsuki_links from public',/unexpected ACL/],
  ['grant usage on sequence public.akatsuki_seq to public','revoke usage on sequence public.akatsuki_seq from public',/unexpected ACL/],
  ['alter sequence public.akatsuki_seq cache 2','alter sequence public.akatsuki_seq cache 1',/shared sequence catalog changed/],
  ['revoke usage on sequence public.akatsuki_seq from authenticated','grant usage on sequence public.akatsuki_seq to authenticated',/existing sequence usage missing/],
  ['create role fixture_stream_parent;grant fixture_stream_parent to authenticated','revoke fixture_stream_parent from authenticated;drop role fixture_stream_parent',/role authority changed/]
 ]){
  await db.exec(setup);const changed=await snapshot(db,streamAuthority());
  await assert.rejects(()=>db.exec(candidate),reason);await db.exec('rollback');
  assert.deepEqual(await snapshot(db,streamAuthority()),changed);assert.deepEqual(await snapshot(db,streamEvidence()),before);
  await db.exec(undo);
 }
 // A narrower existing browser grant is retained, never widened.
 await db.exec('revoke all on sequence public.akatsuki_seq from anon;revoke all on public.akatsuki_cursors from anon');
 const retained=await snapshot(db,streamAuthority(true));await db.exec(candidate);
 assert.deepEqual(await snapshot(db,streamAuthority()),retained);assert.deepEqual(await snapshot(db,streamEvidence()),before);
 assert.equal(await snapshot(db,"select has_sequence_privilege('anon','public.akatsuki_seq','USAGE,SELECT,UPDATE')"),false);
 assert.equal(await snapshot(db,"select has_table_privilege('anon','public.akatsuki_cursors','SELECT,INSERT,UPDATE,DELETE')"),false);
}));
