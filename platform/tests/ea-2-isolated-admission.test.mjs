import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {createAcceptanceDatabase} from './acceptance-fixture.mjs';
import {validateOnlineConfiguration,validateAuthConfiguration,projectNamespace,stagingClientOptions} from '../auth/configuration.mjs';
import {finishLogin,lockAndSignOut} from '../auth/login.mjs';
import {describeAuthSignIn} from '../admin/signup-requests.mjs';

const candidate=await readFile(new URL('../operations/excel-learner/ea-2-isolated-admission.sql',import.meta.url),'utf8');
const issuer='http://127.0.0.1:54321/auth/v1';
const actor=label=>({id:randomUUID(),session:randomUUID(),identity:randomUUID(),email:label+'@example.invalid',subject:randomUUID()});
const google={provider:'google',providers:['google']};
const claims=(a,patch={})=>({sub:a.id,session_id:a.session,role:'authenticated',iss:issuer,is_anonymous:false,amr:[{method:'oauth'}],...patch});
async function fixture(){
 const db=await createAcceptanceDatabase();
 try{
  await db.exec(`
   delete from auth.users;
   alter table auth.users add column is_anonymous boolean not null default false,
     add column raw_app_meta_data jsonb not null default '{}',add column raw_user_meta_data jsonb not null default '{}',
     add column last_sign_in_at timestamptz,add column deleted_at timestamptz,add column banned_until timestamptz;
   create table auth.identities(id uuid primary key,user_id uuid not null references auth.users(id),provider text not null,provider_id text not null,identity_data jsonb not null);
   create table auth.sessions(id uuid primary key,user_id uuid not null references auth.users(id),not_after timestamptz);
   create function auth.jwt() returns jsonb language sql stable as
   $$select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb)$$;
   grant execute on function auth.jwt() to authenticated,anon;
  `);
  return db;
 }catch(e){await db.close();throw e}
}
async function operator(db,q,p=[]){await db.exec('reset role');return db.query(q,p)}
async function scalar(db,q,p=[]){return (await operator(db,q,p)).rows[0].data}
async function as(db,a,q,p=[],patch={}){
 await db.exec('reset role');
 await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",[a?.id||'',JSON.stringify(a?claims(a,patch):{})]);
 await db.exec('set role '+(a?'authenticated':'anon'));
 try{return await db.query(q,p)}finally{await db.exec('reset role')}
}
async function rpc(db,a,name,args=[],patch={}){
 const query='select public.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') data';
 return (await as(db,a,query,args,patch)).rows[0].data;
}
async function seed(db,a,{provider=google,verified=true,confirmed=true,withIdentity=true,anonymous=false}={}){
 // Synthetic Auth insertion models the trusted OAuth provider boundary only.
 // Neither this fixture nor the production candidate calls Google.
 await operator(db,'insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,last_sign_in_at,is_anonymous) values($1,$2,case when $3::bool then now() end,$4,$5,now(),$6)',
  [a.id,a.email,confirmed,provider,{role:'administrator',provider:'google',email_verified:true},anonymous]);
 if(withIdentity)await operator(db,'insert into auth.identities(id,user_id,provider,provider_id,identity_data) values($1,$2,$3,$4,$5)',
  [a.identity,a.id,'google',a.subject,{email:a.email,email_verified:verified}]);
 await operator(db,'insert into auth.sessions(id,user_id) values($1,$2)',[a.session,a.id]);
}
async function setup(db){
 await db.exec(candidate);
 await operator(db,'select cp_private.ea_configure_issuer($1)',[issuer]);
 const owner=actor('owner'),id=await scalar(db,'select cp_private.ea_prepare_owner($1) data',[owner.email]);
 await seed(db,owner);
 assert.equal(await scalar(db,'select cp_private.ea_complete_owner($1,2,$2) data',[id,owner.id]),owner.id);
 return owner;
}
async function request(db,owner,a){return rpc(db,owner,'cp_admin_prepare_signup',[a.email])}
async function record(db,owner,id){return (await rpc(db,owner,'cp_admin_signup_directory')).find(x=>x.id===id)}
async function complete(db,owner,id){const row=await record(db,owner,id);return rpc(db,owner,'cp_admin_complete_signup',[id,row.revision,'Synthetic learner'])}
async function save(db,owner,a,status,allowed,expected){
 const directory=await rpc(db,owner,'cp_admin_directory'),m=directory.members.find(x=>x.user_id===a.id);
 return rpc(db,owner,'cp_admin_save',[a.id,expected??m.revision,'Synthetic learner',status,allowed]);
}
const denial=(e)=>['42501','CP001','22023','40001','55000','23514','23505'].includes(e.code);
test('EA-2 isolated SQL rejects shared/nonempty/unknown catalogs and installs default-deny with no owner',async()=>{
 const db=await fixture();try{
  await db.exec("create table public.fixture_legacy_data(id int);insert into public.fixture_legacy_data values(1)");
  await assert.rejects(()=>db.exec(candidate),e=>e.code==='55000');await db.exec('rollback');
  assert.equal(await scalar(db,'select count(*)::int data from public.fixture_legacy_data'),1);
  assert.equal(await scalar(db,"select to_regclass('cp_private.signup_admissions') data"),null);
  await db.exec('drop table public.fixture_legacy_data');
  await db.exec(candidate);
  assert.equal(await scalar(db,'select enabled data from cp_private.signup_control'),false);
  assert.equal(await scalar(db,'select count(*)::int data from public.cp_memberships'),0);
  await assert.rejects(()=>seed(db,actor('unapproved')),e=>e.code==='42501');
  await assert.rejects(()=>operator(db,"select cp_private.ea_configure_issuer('https://wylxvmkcrexwfpjpbhyy.supabase.co/auth/v1')"),e=>e.code==='23514');
  await assert.rejects(()=>operator(db,"select cp_private.ea_prepare_owner('owner@example.invalid')"),denial);
  await assert.rejects(()=>as(db,null,'select public.cp_ea_access()'),e=>e.code==='42501');
 }finally{await db.close()}
});
test('EA-2 first owner and atomic exact signup: only approved Google claims, paused/expired/withdrawn/duplicate rejected',async()=>{
 const db=await fixture();try{
  await db.exec(candidate);await operator(db,'select cp_private.ea_configure_issuer($1)',[issuer]);
  const owner=actor('owner'),ownReq=await scalar(db,'select cp_private.ea_prepare_owner($1) data',[owner.email]);
  await assert.rejects(()=>seed(db,{...owner,id:randomUUID()},{provider:{provider:'email',providers:['email']}}),denial);
  await assert.rejects(()=>seed(db,actor('other-owner')),denial);
  await seed(db,owner,{verified:false});
  await assert.rejects(()=>scalar(db,'select cp_private.ea_complete_owner($1,2,$2) data',[ownReq,owner.id]),denial);
  await operator(db,'update auth.identities set identity_data=$1 where id=$2',[{email:owner.email,email_verified:true},owner.identity]);
  await assert.rejects(()=>scalar(db,'select cp_private.ea_complete_owner($1,2,$2) data',[ownReq,randomUUID()]),denial);
  await scalar(db,'select cp_private.ea_complete_owner($1,2,$2) data',[ownReq,owner.id]);
  assert.equal((await rpc(db,owner,'cp_ea_access')).role,'administrator');
  assert.equal((await rpc(db,owner,'cp_admin_signup_status')).status,'paused');
  await assert.rejects(()=>as(db,owner,'select cp_private.ea_set_signup_window(24)'),e=>e.code==='42501');
  const a=actor('learner-a'),id=await request(db,owner,a);
  assert.equal((await record(db,owner,id)).state,'pending');
  await assert.rejects(()=>seed(db,a),e=>e.code==='42501');
  await operator(db,'select cp_private.ea_set_signup_window(1)');
  await assert.rejects(()=>seed(db,a,{provider:{provider:'email',providers:['email']}}),e=>e.code==='42501');
  await assert.rejects(()=>seed(db,a,{anonymous:true}),e=>e.code==='42501');
  await rpc(db,owner,'cp_admin_review_signup',[id,1,'withdraw']);
  await assert.rejects(()=>seed(db,a),e=>e.code==='42501');
  await assert.rejects(()=>rpc(db,owner,'cp_admin_review_signup',[id,1,'renew']),e=>e.code==='40001');
  await rpc(db,owner,'cp_admin_review_signup',[id,2,'renew']);
  await operator(db,"update cp_private.signup_admissions set expires_at=now()-interval '1 second' where id=$1",[id]);
  await assert.rejects(()=>seed(db,a),e=>e.code==='42501');
  await rpc(db,owner,'cp_admin_review_signup',[id,3,'renew']);
  await seed(db,a);
  await assert.rejects(()=>seed(db,{...actor('duplicate'),email:a.email}),e=>e.code==='42501');
  assert.equal((await record(db,owner,id)).claimed_user_id,a.id);
  assert.equal((await record(db,owner,id)).state,'verified');
  assert.ok((await record(db,owner,id)).last_sign_in_at);
  assert.equal((await rpc(db,a,'cp_ea_access')).state,'unassigned');
  await assert.rejects(()=>rpc(db,owner,'cp_admin_register',[a.email,'Synthetic']),e=>e.code==='CP001');
  await assert.rejects(()=>rpc(db,owner,'cp_set_learner',[a.id,'active','Bypass']),e=>e.code==='42501');
  await operator(db,'select cp_private.ea_set_signup_window(0)');
  assert.equal((await rpc(db,owner,'cp_admin_signup_status')).status,'paused');
  await complete(db,owner,id);
  const m=(await rpc(db,owner,'cp_admin_directory')).members.find(x=>x.user_id===a.id);
  assert.equal(m.status,'suspended');assert.deepEqual(m.allowed,[]);
  assert.equal((await rpc(db,a,'cp_ea_access')).state,'unassigned');
 }finally{await db.close()}
});
test('EA-2 actual membership and section authority: no direct grant, unused features, wrong issuer, stale session or identity drift',async()=>{
 const db=await fixture();try{
  const owner=await setup(db),a=actor('a'),b=actor('b');
  const aReq=await request(db,owner,a),bReq=await request(db,owner,b);
  await operator(db,'select cp_private.ea_set_signup_window(1)');
  await seed(db,a);await seed(db,b);await complete(db,owner,aReq);await complete(db,owner,bReq);
  await assert.rejects(()=>save(db,owner,a,'active',['office.excel','office.vba']),e=>e.code==='22023');
  assert.equal((await rpc(db,a,'cp_ea_access')).state,'unassigned');
  const rev=await save(db,owner,a,'active',['office.excel']);
  assert.deepEqual(await rpc(db,a,'cp_ea_access'),{state:'ready',user_id:a.id,role:'learner',section:'office.excel'});
  assert.deepEqual((await as(db,a,'select id from public.cp_sections order by id')).rows,[{id:'office'},{id:'office.excel'}]);
  assert.deepEqual((await as(db,a,'select user_id from public.cp_memberships')).rows,[{user_id:a.id}]);
  assert.equal((await rpc(db,b,'cp_ea_access')).state,'unassigned');
  for(const name of ['cp_admin_directory','cp_admin_signup_directory','cp_admin_signup_status'])await assert.rejects(()=>rpc(db,a,name),e=>e.code==='42501');
  for(const q of ['select * from public.cp_study_state','select * from public.cp_learning_profiles','select * from public.cp_material_versions',
   "update public.cp_memberships set role='administrator'","insert into public.cp_section_grants values(gen_random_uuid(),'office.vba','allow')",
   'select * from cp_private.signup_admissions','select * from storage.objects','select public.cp_offline_snapshot(\'office.excel\')',
   'select public.cp_admin_material_library()','select public.cp_admin_profile(gen_random_uuid())'])
   await assert.rejects(()=>as(db,a,q),e=>e.code==='42501');
  for(const q of ['select public.cp_admin_material_library()','select public.cp_admin_profile(gen_random_uuid())','select public.cp_offline_snapshot(\'office.excel\')','select * from public.cp_audit'])
   await assert.rejects(()=>as(db,owner,q),e=>e.code==='42501');
  for(const patch of [{iss:'https://wrong.supabase.co/auth/v1'},{amr:[{method:'password'}]},{session_id:b.session},{is_anonymous:true}])
   assert.equal((await rpc(db,a,'cp_ea_access',[],patch)).state,'unassigned');
  await assert.rejects(()=>save(db,owner,a,'revoked',[],'0'),e=>e.code==='40001');
  await assert.rejects(()=>rpc(db,owner,'cp_admin_save',[owner.id,'0','Owner','revoked',[]]),denial);
  await save(db,owner,a,'suspended',['office.excel'],rev);
  assert.equal((await rpc(db,a,'cp_ea_access')).state,'unassigned');
  await save(db,owner,a,'active',['office.excel']);
  await operator(db,"update auth.identities set provider_id='changed' where id=$1",[a.identity]);
  assert.equal((await rpc(db,a,'cp_ea_access')).state,'unassigned');
  await assert.rejects(()=>save(db,owner,a,'active',['office.excel']),e=>e.code==='42501');
  await save(db,owner,a,'revoked',[]); // even if verified provider changes
  const recordA=(await rpc(db,owner,'cp_admin_directory')).members.find(x=>x.user_id===a.id);
  assert.equal(recordA.identity_verified,false);assert.equal(recordA.status,'revoked');
  await save(db,owner,b,'active',['office.excel']);
  assert.equal((await rpc(db,b,'cp_ea_access')).state,'ready');
  await operator(db,'delete from auth.sessions where id=$1',[b.session]);
  assert.equal((await rpc(db,b,'cp_ea_access')).state,'unassigned');
  assert.equal((await as(db,b,'select user_id from public.cp_memberships')).rows.length,0);
  await operator(db,"update auth.users set banned_until=now()+interval '1 hour' where id=$1",[owner.id]);
  await assert.rejects(()=>rpc(db,owner,'cp_admin_directory'),e=>e.code==='42501');
 }finally{await db.close()}
});
test('EA-2 explicit online config and PKCE route use exact verified server response, never legacy or offline routes',async()=>{
 const config={version:1,environment:'excel-online',origin:'https://learner.example.invalid',project_ref:'abcdefghijklmnopqrst',publishable_key:'sb_publishable_fixture_123456789'};
 assert.deepEqual(validateAuthConfiguration(config),config);
 assert.equal(projectNamespace(config),'commonplace-excel-online-abcdefghijklmnopqrst');
 assert.equal(stagingClientOptions(config).auth.flowType,'pkce');
 for(const patch of [{project_ref:'wylxvmkcrexwfpjpbhyy'},{project_ref:'ulgrfumbwjovbjzjiems'},{origin:'https://celeritas7.github.io'},{origin:'https://commonplace-gamma.vercel.app'},{origin:'http://learner.example.invalid'},{offline_hours:1},{offline_public_jwk:{}},{publishable_key:'sb_secret_forbidden'},{next:'/other'}])
  assert.throws(()=>validateOnlineConfiguration({...config,...patch}));
 const a=actor('browser'),calls=[];
 let response={state:'ready',user_id:a.id,role:'learner',section:'office.excel'};
 const client={auth:{initialize:async()=>calls.push('init'),exchangeCodeForSession:async()=>{calls.push('exchange');return{}},
  getSession:async()=>({data:{session:{}}}),getUser:async()=>{calls.push('verified');return{data:{user:{id:a.id,user_metadata:{role:'administrator'}}}}},
  signOut:async()=>({})},
  rpc:async name=>{assert.equal(name,'cp_ea_access');calls.push(name);return {data:response}},
  from:()=>{throw Error('legacy membership fallback')}};
 const options={onlineOnly:true,href:config.origin+'/platform/auth/index.html?code=fixture&next=/evil',replace:()=>calls.push('clean')};
 assert.deepEqual(await finishLogin(client,options),{state:'ready',path:'/excel/index.html'});
 assert.deepEqual(calls,['init','exchange','clean','verified','cp_ea_access']);
 response={state:'unassigned'};assert.deepEqual(await finishLogin(client,options),{state:'unassigned'});
 response={state:'ready',user_id:randomUUID(),role:'administrator',section:'office.excel'};await assert.rejects(()=>finishLogin(client,options),/verified/);
 response={state:'ready',user_id:a.id,role:'administrator',section:'office.vba'};await assert.rejects(()=>finishLogin(client,options),/verified/);
 response={state:'ready',user_id:a.id,role:'administrator',section:'office.excel'};assert.equal((await finishLogin(client,options)).path,'/platform/admin/index.html');
 await lockAndSignOut(client,config,new Proxy({},{get(){throw Error('online pilot must not touch saved study')}}));
 assert.equal(describeAuthSignIn({}),null);assert.match(describeAuthSignIn({last_sign_in_at:null}),/not recorded/);
 assert.match(describeAuthSignIn({last_sign_in_at:'2026-12-01T00:00:00Z'}),/Last successful Auth sign-in:/);
});
