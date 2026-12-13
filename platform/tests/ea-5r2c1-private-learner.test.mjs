import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash,randomBytes} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';

const fixture=await readFile(new URL('./ea-5r2c1-private-learner-fixture.sql',import.meta.url),'utf8');
const audit=await readFile(new URL('./ea-5r2c1-role-audit.sql',import.meta.url),'utf8');
const roles={admission:'ea_c1_admission',delivery:'ea_c1_delivery',admin:'ea_c1_admin',browser:'authenticated',anon:'anon'};
const digest=()=>createHash('sha256').update(randomBytes(32)).digest('hex');
async function setup(){
 const db=new PGlite();
 try{await db.exec(fixture);return db;}catch(e){await db.close();throw e;}
}
async function as(db,role,sql,params=[]){
 assert.ok(Object.hasOwn(roles,role));
 await db.exec('set role '+roles[role]);
 try{return await db.query(sql,params);}finally{await db.exec('reset role');}
}
async function rpc(db,role,name,args=[]){
 // Test-only caller, names supplied exclusively by this source file.
 const q='select ea_c1.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') data';
 return (await as(db,role,q,args)).rows[0].data;
}
const denied=e=>e.code==='42501';
async function snapshot(db){
 const r=await db.query("select (select jsonb_agg(to_jsonb(x)) from public.legacy_records x) legacy,(select jsonb_agg(to_jsonb(x)) from auth.users x) auth,(select jsonb_agg(to_jsonb(x)) from storage.objects x) storage");
 return r.rows[0];
}
const mailbox='learner@example.invalid',subject='synthetic-google-subject';
const observe=(db,email,sub,hash)=>rpc(db,'admission','observe_google',[email,sub,hash]);
const access=(db,hash)=>rpc(db,'delivery','check_excel',[hash]);
const directory=db=>rpc(db,'admin','directory');
const save=(db,id,revision,status,section)=>rpc(db,'admin','save_access',[id,revision,status,section]);
const findings=async db=>(await db.query(audit)).rows;

test('EA-5R2C1 isolated server roles preserve incumbent and reject foreign, browser and administrator access',async()=>{
 const db=await setup();
 try{
  assert.deepEqual(await findings(db),[]);
  for(const role of ['admission','delivery','admin']){
   for(const q of ['select * from public.legacy_records','select public.legacy_read()','select * from auth.users','select * from storage.objects','select * from ea_c1.members','select * from ea_c1.sessions','select * from ea_c1.events','update ea_c1.control set open_until=now()']){
    await assert.rejects(()=>as(db,role,q),denied,q);
   }
  }
  for(const role of ['admission','delivery','browser','anon']){
   await assert.rejects(()=>rpc(db,role,'directory'),denied);
   await assert.rejects(()=>rpc(db,role,'prepare_signup',[mailbox]),denied);
   await assert.rejects(()=>rpc(db,role,'save_access',['00000000-0000-4000-8000-000000000002',1,'active','office.excel']),denied);
  }
  for(const role of ['delivery','admin','browser','anon'])
   await assert.rejects(()=>rpc(db,role,'observe_google',[mailbox,subject,digest()]),denied);
  for(const role of ['admission','admin','browser','anon'])
   await assert.rejects(()=>rpc(db,role,'check_excel',[digest()]),denied);
  assert.equal((await as(db,'browser','select note from public.legacy_records')).rows[0].note,'SYNTHETIC_INCUMBENT_RECORD');
  await as(db,'browser',"update public.legacy_records set note='INCUMBENT_EDIT'");
  assert.equal((await as(db,'browser','select public.legacy_read() note')).rows[0].note,'INCUMBENT_EDIT');
  assert.deepEqual(await findings(db),[]);
 }finally{await db.close();}
});

test('EA-5R2C1 PUBLIC, inherited role and private grant drift cannot be dismissed by a private schema',async()=>{
 const db=await setup();
 try{
  assert.deepEqual(await findings(db),[]);
  // The role is still NOINHERIT, but PUBLIC reaches every role.
  await db.exec('grant usage on schema public to public');
  let f=await findings(db);
  assert.ok(f.some(x=>x.kind==='foreign_schema'&&x.principal==='ea_c1_delivery'&&x.object==='public'));
  assert.equal((await as(db,'delivery','select public.legacy_read() note')).rows[0].note,'SYNTHETIC_INCUMBENT_RECORD');
  await db.exec('revoke usage on schema public from public');
  assert.deepEqual(await findings(db),[]);
  await db.exec('grant authenticated to ea_c1_delivery');
  assert.ok((await findings(db)).some(x=>x.kind==='role_membership'));
  await db.exec('revoke authenticated from ea_c1_delivery');
  await db.exec('grant usage on schema ea_c1 to authenticated');
  assert.ok((await findings(db)).some(x=>x.kind==='private_schema'));
  await db.exec('revoke usage on schema ea_c1 from authenticated');
  await db.exec('grant select on ea_c1.members to ea_c1_delivery');
  assert.ok((await findings(db)).some(x=>x.kind==='private_relation'));
  await db.exec('revoke select on ea_c1.members from ea_c1_delivery');
  await db.exec('grant execute on function ea_c1.directory() to public');
  assert.ok((await findings(db)).some(x=>x.kind==='unexpected_private_execute'&&x.principal==='ea_c1_delivery'));
  await db.exec('revoke execute on function ea_c1.directory() from public');
  assert.deepEqual(await findings(db),[]);
 }finally{await db.close();}
});

test('EA-5R2C1 trusted synthetic Google claim, suspended registration, exact Excel grant and session lifecycle',async()=>{
 const db=await setup();
 try{
  const before=await snapshot(db),first=digest(),second=digest(),third=digest();
  assert.equal(await observe(db,mailbox,subject,first),'denied');
  const id=await rpc(db,'admin','prepare_signup',[' LEARNER@example.invalid ']);
  await assert.rejects(()=>rpc(db,'admin','prepare_signup',[mailbox]),e=>e.code==='23505');
  assert.equal(await observe(db,mailbox,subject,first),'denied');
  await assert.rejects(()=>rpc(db,'admin','complete_signup',[id,1]),e=>e.code==='40001');
  await db.exec("update ea_c1.control set open_until=now()+interval '10 minutes'");
  assert.equal(await observe(db,'unapproved@example.invalid',subject,first),'denied');
  assert.equal(await observe(db,mailbox,subject,first),'unassigned');
  assert.equal(await access(db,first),false);
  assert.equal(await observe(db,mailbox,'different-subject',first),'denied');
  const [pending]=await directory(db);
  assert.equal(pending.revision,2);
  assert.equal(pending.identity_bound,true);
  assert.ok(pending.last_sign_in_at);
  assert.equal(Object.hasOwn(pending,'subject'),false);
  assert.equal(JSON.stringify(pending).includes(first),false);
  // Registration remains possible once the window has been closed.
  await db.exec('update ea_c1.control set open_until=null');
  assert.equal(await rpc(db,'admin','complete_signup',[id,2]),3);
  assert.equal((await directory(db))[0].status,'suspended');
  assert.equal(await observe(db,mailbox,subject,first),'unassigned');
  await assert.rejects(()=>save(db,id,2,'active','office.excel'),e=>e.code==='40001');
  await assert.rejects(()=>save(db,id,3,'active','office.word'),e=>e.code==='22023');
  assert.equal(await save(db,id,3,'active','office.excel'),4);
  assert.equal(await observe(db,mailbox,subject,first),'ready');
  assert.equal(await access(db,first),true);
  assert.equal(await observe(db,mailbox,subject,second),'ready');
  assert.equal(await access(db,first),false);
  assert.equal(await access(db,second),true);
  assert.equal(await save(db,id,4,'suspended',null),5);
  assert.equal(await access(db,second),false);
  assert.equal(await observe(db,mailbox,subject,second),'unassigned');
  assert.equal(await save(db,id,5,'active','office.excel'),6);
  assert.equal(await access(db,second),false);
  assert.equal(await observe(db,mailbox,subject,third),'ready');
  assert.equal(await access(db,third),true);
  await rpc(db,'delivery','close_session',[third]);
  assert.equal(await access(db,third),false);
  const fourth=digest();
  assert.equal(await observe(db,mailbox,subject,fourth),'ready');
  await db.exec("update ea_c1.sessions set expires_at=now()-interval '1 second'");
  assert.equal(await access(db,fourth),false);
  const fifth=digest();
  assert.equal(await observe(db,mailbox,subject,fifth),'ready');
  assert.equal(await save(db,id,6,'active',null),7);
  assert.equal(await access(db,fifth),false);
  assert.equal(await observe(db,mailbox,subject,digest()),'unassigned');
  assert.equal(await save(db,id,7,'revoked',null),8);
  assert.equal(await observe(db,mailbox,subject,digest()),'denied');
  await assert.rejects(()=>save(db,id,8,'active','office.excel'),e=>e.code==='40001');
  assert.deepEqual(await snapshot(db),before);
  assert.deepEqual(await findings(db),[]);
 }finally{await db.close();}
});

test('EA-5R2C1 expired approval and original subject binding prevent account transfer',async()=>{
 const db=await setup();
 try{
  await db.exec("update ea_c1.control set open_until=now()+interval '10 minutes'");
  const a=await rpc(db,'admin','prepare_signup',[mailbox]);
  await rpc(db,'admin','prepare_signup',['other@example.invalid']);
  await rpc(db,'admin','prepare_signup',['expired@example.invalid']);
  await db.exec("update ea_c1.members set approval_expires=now()-interval '1 second' where email='expired@example.invalid'");
  assert.equal(await observe(db,'expired@example.invalid','expired-subject',digest()),'denied');
  assert.equal(await observe(db,mailbox,subject,digest()),'unassigned');
  assert.equal(await observe(db,'other@example.invalid',subject,digest()),'denied');
  assert.equal((await directory(db)).find(x=>x.email==='other@example.invalid').identity_bound,false);
  assert.equal(await rpc(db,'admin','complete_signup',[a,2]),3);
  assert.equal(await save(db,a,3,'active','office.excel'),4);
  assert.equal(await observe(db,mailbox,'substitute-subject',digest()),'denied');
  assert.equal(await observe(db,'other@example.invalid',subject,digest()),'denied');
 }finally{await db.close();}
});
