// Real runner-local Auth/PostgREST boundary, never hosted. Google identity and
// OAuth-method claims are synthetic fixtures signed ONLY by the fresh local
// stack's signing secret. Actual Google consent/return is an EA-5 gate.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID,randomBytes,createHmac} from 'node:crypto';
const issuer='http://127.0.0.1:54321/auth/v1';
const lit=v=>"'"+String(v).replaceAll("'","''")+"'";
const json=v=>lit(JSON.stringify(v))+'::jsonb';
const actor=label=>({id:randomUUID(),session:randomUUID(),identity:randomUUID(),subject:randomUUID(),email:label+'-'+randomBytes(5).toString('hex')+'@example.invalid'});
function identitySql(a,{verified=true,provider='google',anonymous=false}={}){
 const metadata={provider,providers:[provider]},idData={sub:a.subject,email:a.email,email_verified:verified};
 return [
  "begin;",
  "insert into auth.users(instance_id,id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,last_sign_in_at,created_at,updated_at,is_anonymous,confirmation_token,recovery_token,email_change,email_change_token_new,email_change_token_current,reauthentication_token,phone_change,phone_change_token) values("+
   [lit('00000000-0000-0000-0000-000000000000'),lit(a.id),"'authenticated'","'authenticated'",lit(a.email),"now()",json(metadata),json({role:'administrator'}),"now()","now()","now()",anonymous,"''","''","''","''","''","''","''","''"].join(',')+");",
  "insert into auth.identities(id,user_id,provider,provider_id,identity_data,created_at,updated_at,last_sign_in_at) values("+
   [lit(a.identity),lit(a.id),lit(provider),lit(a.subject),json(idData),"now()","now()","now()"].join(',')+");",
  "insert into auth.sessions(id,user_id,created_at,updated_at,aal) values("+[lit(a.session),lit(a.id),"now()","now()","'aal1'"].join(',')+");",
  "commit;"
 ].join('\n');
}
export async function ea2IsolatedAdmissionAcceptance({sql,check,client,operator,data,jwtSecret,rememberSecret,anonymous,onRegistered}){
 assert.equal(typeof jwtSecret,'string','Local JWT fixture signing key required');
 assert.ok(jwtSecret.length>=32,'Local JWT fixture signing key required');
 const token=(a,patch={},secret=jwtSecret)=>{
  const now=Math.floor(Date.now()/1000);
  const payload={iss:issuer,sub:a.id,aud:'authenticated',role:'authenticated',exp:now+600,iat:now,
   session_id:a.session,aal:'aal1',is_anonymous:false,email:a.email,phone:'',amr:[{method:'oauth',timestamp:now}],
   app_metadata:{provider:'google',providers:['google']},user_metadata:{role:'administrator'},...patch};
  const enc=v=>Buffer.from(JSON.stringify(v)).toString('base64url');
  const unsigned=enc({alg:'HS256',typ:'JWT'})+'.'+enc(payload);
  const signed=unsigned+'.'+createHmac('sha256',secret).update(unsigned).digest('base64url');
  rememberSecret(signed);return signed;
 };
 const authenticate=a=>{rememberSecret(a.email);const jwt=token(a);return {...a,jwt,client:client(jwt)}};
 const rpc=async(a,name,args={})=>data(await a.client.rpc(name,args),name);
 const deny=async(r,label)=>{const result=await r;assert.ok(result.error,label+' unexpectedly succeeded')};
 const ownerRaw=actor('ea-owner'),aRaw=actor('ea-a'),bRaw=actor('ea-b');
 let owner,a,b,reqA,reqB,reqOwner;
 async function directory(){return rpc(owner,'cp_admin_directory')}
 async function row(id){return (await rpc(owner,'cp_admin_signup_directory')).find(r=>r.id===id)}
 async function save(who,status,sections,revision){
  const m=(await directory()).members.find(x=>x.user_id===who.id);
  return rpc(owner,'cp_admin_save',{target:who.id,expected_revision:revision??m.revision,learner_name:'Synthetic learner',new_status:status,allowed_sections:sections});
 }
 await check('EA-2 clean local candidate installs paused; unapproved Auth creation and spoofed email admission denied',async()=>{
  await sql(await readFile(new URL('../operations/excel-learner/ea-2-isolated-admission.sql',import.meta.url),'utf8'));
  assert.equal(await sql("select enabled::text from cp_private.signup_control"),'false');
  assert.equal(await sql("select count(*) from auth.users"),'0');
  await assert.rejects(()=>sql(identitySql(actor('unknown'))),/not approved/);
  await deny(operator.auth.admin.createUser({email:ownerRaw.email,password:randomBytes(24).toString('hex'),email_confirm:true,user_metadata:{provider:'google',role:'administrator'}}),'real Auth email creation before approval');
  await sql("select cp_private.ea_configure_issuer("+lit(issuer)+");");
  reqOwner=await sql("select cp_private.ea_prepare_owner("+lit(ownerRaw.email)+");");
  await deny(client().auth.signUp({email:ownerRaw.email,password:randomBytes(24).toString('hex'),options:{data:{provider:'google',role:'administrator'}}}),'real Auth email signup despite owner reservation');
  assert.equal(await sql('select count(*) from auth.users'),'0');
  await deny(anonymous.rpc('cp_ea_access'),'anonymous access');
  await sql(identitySql(ownerRaw));
  await assert.rejects(()=>sql("select cp_private.ea_complete_owner("+lit(reqOwner)+",2,"+lit(randomUUID())+");"),/owner identity mismatch/);
  assert.equal(await sql("select cp_private.ea_complete_owner("+lit(reqOwner)+",2,"+lit(ownerRaw.id)+");"),ownerRaw.id);
  owner=authenticate(ownerRaw);
  assert.equal(data(await owner.client.auth.getUser(owner.jwt),'real Auth getUser on local signed fixture').user.id,owner.id);
  assert.equal((await rpc(owner,'cp_ea_access')).role,'administrator');
  assert.equal((await rpc(owner,'cp_admin_signup_status')).status,'paused');
  assert.deepEqual((await directory()).sections.map(x=>x.id),['office','office.excel']);
 });
 await check('EA-2 real PostgreSQL concurrent claims, expiry, exact Google identity and suspended registration',async()=>{
  reqA=await rpc(owner,'cp_admin_prepare_signup',{login_email:aRaw.email});
  reqB=await rpc(owner,'cp_admin_prepare_signup',{login_email:bRaw.email});
  await assert.rejects(()=>sql(identitySql(aRaw)),/not approved/);
  await sql("select cp_private.ea_set_signup_window(1)");
  await assert.rejects(()=>sql(identitySql(aRaw,{provider:'email'})),/not approved/);
  await rpc(owner,'cp_admin_review_signup',{admission:reqB,expected_revision:1,decision:'withdraw'});
  await assert.rejects(()=>sql(identitySql(bRaw)),/not approved/);
  await rpc(owner,'cp_admin_review_signup',{admission:reqB,expected_revision:2,decision:'renew'});
  await sql("update cp_private.signup_admissions set expires_at=now()-interval '1 second' where id="+lit(reqB)+";");
  await assert.rejects(()=>sql(identitySql(bRaw)),/not approved/);
  await rpc(owner,'cp_admin_review_signup',{admission:reqB,expected_revision:3,decision:'renew'});
  const alternative={...actor('ea-race'),email:aRaw.email};
  const results=await Promise.allSettled([sql(identitySql(aRaw)),sql(identitySql(alternative))]);
  assert.equal(results.filter(x=>x.status==='fulfilled').length,1);
  const winner=results[0].status==='fulfilled'?aRaw:alternative;
  a=authenticate(winner);
  await sql(identitySql(bRaw,{verified:false}));b=authenticate(bRaw);
  assert.equal((await row(reqA)).claimed_user_id,a.id);assert.equal((await row(reqA)).state,'verified');
  assert.equal((await row(reqB)).state,'awaiting_confirmation');
  await deny(owner.client.rpc('cp_admin_complete_signup',{admission:reqB,expected_revision:(await row(reqB)).revision,learner_name:'Synthetic'}),'unverified provider completion');
  await sql("update auth.identities set identity_data="+json({sub:b.subject,email:b.email,email_verified:true})+" where id="+lit(b.identity)+";");
  await sql("select cp_private.ea_set_signup_window(0)");
  assert.equal((await rpc(owner,'cp_admin_signup_status')).status,'paused');
  for(const [req,who] of [[reqA,a],[reqB,b]]){
   const record=await row(req);assert.equal(record.state,'verified');assert.ok(record.last_sign_in_at);
   assert.equal((await rpc(who,'cp_ea_access')).state,'unassigned');
   await deny(owner.client.rpc('cp_admin_register',{login_email:who.email,learner_name:'Synthetic'}),'alternate registration');
   assert.equal(await rpc(owner,'cp_admin_complete_signup',{admission:req,expected_revision:record.revision,learner_name:'Synthetic'}),who.id);
   assert.equal((await directory()).members.find(m=>m.user_id===who.id).status,'suspended');
   assert.equal((await rpc(who,'cp_ea_access')).state,'unassigned');
  }
 });
 // EA-4 uses the exact same verified, suspended test learners in its own job.
 // The original EA-2 job still executes the full third group unchanged.
 if(onRegistered){await onRegistered({owner,a,b,save,rpc,issueFixtureToken:token});return;}
 await check('EA-2 real REST/RPC exact leaf, owner isolation, forbidden API and signed session/issuer checks',async()=>{
  await deny(owner.client.rpc('cp_admin_save',{target:a.id,expected_revision:(await directory()).members.find(m=>m.user_id===a.id).revision,learner_name:'Synthetic',new_status:'active',allowed_sections:['office.excel','office.vba']}),'unconnected leaf');
  const revision=await save(a,'active',['office.excel']);
  assert.deepEqual(await rpc(a,'cp_ea_access'),{state:'ready',user_id:a.id,role:'learner',section:'office.excel'});
  assert.equal(data(await a.client.auth.getUser(a.jwt),'real Auth verifies local signed learner fixture').user.id,a.id);
  assert.deepEqual(data(await a.client.from('cp_sections').select('id').order('id'),'visible section leaves').map(x=>x.id),['office','office.excel']);
  assert.deepEqual(data(await a.client.from('cp_memberships').select('user_id'),'membership isolation').map(x=>x.user_id),[a.id]);
  assert.equal((await rpc(b,'cp_ea_access')).state,'unassigned');
  await deny(a.client.rpc('cp_admin_directory'),'learner admin');
  await deny(a.client.rpc('cp_admin_signup_directory'),'learner email directory');
  await deny(a.client.from('cp_memberships').update({role:'administrator'}).eq('user_id',a.id),'self promotion');
  await deny(owner.client.rpc('cp_set_learner',{target:b.id,new_status:'active',new_name:'Bypass'}),'old direct setter');
  for(const who of [owner,a]){
   await deny(who.client.rpc('cp_admin_material_library'),'materials disabled');
   await deny(who.client.rpc('cp_offline_snapshot',{section:'office.excel'}),'offline disabled');
   await deny(who.client.from('cp_study_state').select('record_id'),'sync table disabled');
   await deny(who.client.from('cp_learning_profiles').select('profile'),'profile table disabled');
   const listed=await who.client.storage.from('cp-materials').list();
   assert.ok(listed.error||Array.isArray(listed.data)&&listed.data.length===0,'Storage listing exposed data');
   await deny(who.client.storage.from('cp-materials').upload('fixture-denied.bin',new Uint8Array([1,2,3]),{contentType:'application/octet-stream'}),'storage upload disabled');
  }
  for(const patch of [{iss:'https://wrong.example.invalid/auth/v1'},{amr:[{method:'password'}]},{session_id:b.session}]){
   const result=await client(token(a,patch)).rpc('cp_ea_access');
   assert.ok(result.error||result.data?.state==='unassigned','wrong issuer/method/session gained access');
  }
  const wrong=token(a,{},randomBytes(48).toString('hex'));
  await deny(client(wrong).rpc('cp_ea_access'),'foreign signing key');
  await deny(owner.client.rpc('cp_admin_save',{target:a.id,expected_revision:'0',learner_name:'Synthetic',new_status:'revoked',allowed_sections:[]}),'stale revision');
  await save(a,'suspended',['office.excel'],revision);assert.equal((await rpc(a,'cp_ea_access')).state,'unassigned');
  await save(a,'active',['office.excel']);assert.equal((await rpc(a,'cp_ea_access')).state,'ready');
  await sql("update auth.identities set provider_id='fixture-changed' where id="+lit(a.identity)+";");
  assert.equal((await rpc(a,'cp_ea_access')).state,'unassigned');
  await save(a,'revoked',[]);assert.equal((await directory()).members.find(m=>m.user_id===a.id).identity_verified,false);
  await save(b,'active',['office.excel']);assert.equal((await rpc(b,'cp_ea_access')).state,'ready');
  await sql("delete from auth.sessions where id="+lit(b.session)+";");
  assert.equal((await rpc(b,'cp_ea_access')).state,'unassigned');
  assert.deepEqual(data(await b.client.from('cp_memberships').select('user_id'),'stale session denied'),[]);
  assert.equal(await sql("select count(*) from public.cp_study_state"),'0');
  assert.equal(await sql("select count(*) from public.cp_material_versions"),'0');
 });
}
