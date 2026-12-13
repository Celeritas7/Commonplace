import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {PGlite} from '@electric-sql/pglite';
import {exactPublisherSource,exactPublisherSql,installExactCallerPublisher} from '../acceptance/roadmap-exact-callers-publisher.mjs';

const a='10000000-0000-4000-8000-000000000002',b='10000000-0000-4000-8000-000000000003';
const actors=[{id:a},{id:b}];
async function fixture(){
 const db=new PGlite();
 await db.exec(`create role anon;create role authenticated;create role service_role;
  alter default privileges in schema public grant all on tables to anon,authenticated,service_role;
  alter default privileges grant execute on functions to anon,authenticated,service_role;
  create schema auth;create table auth.users(id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
  grant usage on schema public,auth to anon,authenticated;
  insert into auth.users values('${a}'),('${b}');`);
 for(const name of ['roadmap-hub-fixture.sql','roadmap-hub-protocol-fixture.sql'])await db.exec(await readFile(new URL(name,import.meta.url),'utf8'));
 const sql=async statement=>{
  await db.exec('reset role');
  try{
   const results=await db.exec(statement),value=Object.values(results.at(-1)?.rows?.[0]||{})[0];
   return value===undefined?'':typeof value==='object'?JSON.stringify(value):String(value);
  }catch(error){await db.exec('rollback');throw error;}
 };
 const as=async(id,query,args=[])=>{
  await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id||'']);
  await db.exec('set role '+(id?'authenticated':'anon'));return db.query(query,args);
 };
 return {db,sql,as};
}
const event={from_app:'jlpt',to_app:'rm',kind:'session.completed',src_addr:{task_id:a,day_key:'2026-11-30'},src_clock:'2026-11-30T00:00:00Z',payload:{task_id:a,day_key:'2026-11-30',duration:5,mode:'goi',source:'japanese-study-app-advanced'},idempotency_key:'jlpt:session:publisher-proof'};

test('exact publisher bytes are pinned to reviewed source and reject altered excerpts',async()=>{
 assert.equal(exactPublisherSource.commit,'11e03b3b7a77f72fab3dbdc11c6b351657e6115b');
 assert.match(await exactPublisherSql(),/language plpgsql security invoker as/);
 const dir=await mkdtemp(join(tmpdir(),'exact-publisher-'));
 try{
  for(const name of Object.keys(exactPublisherSource.excerpts))await writeFile(join(dir,name),await readFile(new URL('../acceptance/roadmap-exact-callers/publisher/'+name,import.meta.url)));
  await writeFile(join(dir,'publish.sql'),'create function replaced() returns void language sql as $$select$$;\n');
  await assert.rejects(()=>exactPublisherSql(pathToFileURL(dir+'/')),/Exact publisher source drift/);
 }finally{await rm(dir,{recursive:true,force:true});}
});

test('unmodified publisher validates registry and persists real owner-scoped idempotent requests without invented delivery',async t=>{
 const {db,sql,as}=await fixture();
 try{
  // Preserve an exact existing consumer schema and metadata through installation.
  await sql(`insert into akatsuki_vocab(user_id,ns,id,schema,meta) values('${a}','kind','session.completed','{"required":["task_id","day_key","duration","mode"],"optional":["words","level","correct","test_type","source"]}','{"keep":"existing consumer metadata"}')`);
  const oldVocab=await sql('select jsonb_agg(to_jsonb(v)) from akatsuki_vocab v');
  const cleanup=await installExactCallerPublisher({sql,actors});
  let first;
  const publish=(p=event,id=a)=>as(id,'select * from akatsuki_publish($1)',[p]).then(r=>r.rows[0]);
  await t.test('first publish stays pending with exactly stored evidence and no public reply',async()=>{
   first=await publish();assert.equal(first.status,'pending');assert.equal(first.delivery,'pending');assert.equal(first.code,null);assert.equal(first.reply,null);assert.ok(first.seq>0);
   const row=(await as(a,'select * from akatsuki_requests')).rows[0];
   for(const [key,value] of Object.entries(event))assert.deepEqual(row[key],value);
   assert.equal(row.user_id,a);assert.equal(row.reply,null);assert.equal(row.reply_seq,null);assert.equal(row.status,'pending');
  });
  await t.test('same key returns original request and payload disagreement reports AK201 without mutation',async()=>{
   const replay=await publish();assert.equal(replay.seq,first.seq);assert.equal(replay.status,'skipped');assert.equal(replay.delivery,'pending');assert.equal(replay.code,null);
   const conflict=await publish({...event,payload:{...event.payload,duration:7}});assert.equal(conflict.seq,first.seq);assert.equal(conflict.code,'AK201');
   assert.equal((await as(a,'select count(*)::int n from akatsuki_requests')).rows[0].n,1);
   assert.equal((await as(a,'select payload from akatsuki_requests')).rows[0].payload.duration,5);
  });
  await t.test('hub schema, app and route checks reject before publishing',async()=>{
   for(const [change,code] of [[{kind:'unknown'},'AK101'],[{payload:{}},'AK102'],[{from_app:'other'},'AK103'],[{to_app:'other'},'AK104'],[{src_addr:undefined},'AK106']])await assert.rejects(()=>publish({...event,...change}),e=>e.code===code);
   await sql(`update akatsuki_routes set state='retired' where user_id='${a}' and kind='session.completed'`);
   await assert.rejects(()=>publish(),e=>e.code==='AK105');
   await sql(`update akatsuki_routes set state='proposed' where user_id='${a}' and kind='session.completed'`);
  });
  await t.test('same key from B creates B-owned evidence; registry is owner-readable and never browser writable',async()=>{
   const second=await publish(event,b);assert.notEqual(second.seq,first.seq);assert.equal(second.status,'pending');
   assert.deepEqual((await as(b,'select distinct user_id from akatsuki_requests')).rows,[{user_id:b}]);
   assert.deepEqual((await as(a,'select distinct user_id from akatsuki_apps')).rows,[{user_id:a}]);
   for(const relation of ['akatsuki_apps','akatsuki_routes'])await assert.rejects(()=>as(a,'delete from '+relation),e=>e.code==='42501');
   await assert.rejects(()=>publish(event,null),e=>e.code==='42501');
  });
  await t.test('cleanup preserves every published request and sequence while restoring registry vocabulary and authority',async()=>{
   const requests=await sql('select jsonb_agg(to_jsonb(r) order by seq) from akatsuki_requests r');
   const clock=await sql('select jsonb_build_array(last_value,is_called) from akatsuki_seq');
   await cleanup();await cleanup();
   assert.equal(await sql('select jsonb_agg(to_jsonb(r) order by seq) from akatsuki_requests r'),requests);
   assert.equal(await sql('select jsonb_build_array(last_value,is_called) from akatsuki_seq'),clock);
   assert.equal(await sql('select jsonb_agg(to_jsonb(v)) from akatsuki_vocab v'),oldVocab);
   assert.equal(await sql("select to_regprocedure('public.akatsuki_publish(jsonb)') is null"),'true');
  });
 }finally{await db.close();}
});

test('publisher installation refuses closed hub INSERT and conflicting consumer vocabulary without widening authority',async()=>{
 const {db,sql}=await fixture();
 try{
  await sql('revoke insert on akatsuki_requests from authenticated');
  await assert.rejects(()=>installExactCallerPublisher({sql,actors}),/will not reopen absent legacy hub permissions/);
  assert.equal(await sql("select has_table_privilege('authenticated','akatsuki_requests','INSERT')"),'false');
  assert.equal(await sql("select to_regclass('public.akatsuki_apps') is null"),'true');
  await sql('grant insert on akatsuki_requests to authenticated');
  await sql(`insert into akatsuki_vocab(user_id,ns,id,schema) values('${a}','kind','session.completed','{"required":[]}')`);
  await assert.rejects(()=>installExactCallerPublisher({sql,actors}),/Existing consumer vocabulary must remain exact/);
  assert.equal(await sql("select to_regprocedure('public.akatsuki_publish(jsonb)') is null"),'true');
 }finally{await db.close();}
});
