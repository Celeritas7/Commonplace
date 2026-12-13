import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {buildFixtureSectionCurriculum} from '../acceptance/ea-5r2-section-curriculum.mjs';
import {prepareRegistrationUpgrade} from '../acceptance/ea-5r6a-registration-upgrade.mjs';
import {FIXTURE,FIXTURE_ROLES,createFixtureStore,createFixtureBoundary} from '../acceptance/ea-5r2-http-boundary.mjs';
import {createRestrictedAdminAPI,validateStudioSnapshot} from '../admin/restricted-excel.mjs';

const base=await readFile(new URL('./ea-5r2c1-private-learner-fixture.sql',import.meta.url),'utf8');
const overlay=await readFile(new URL('./ea-5r2-http-fixture.sql',import.meta.url),'utf8');
const {origin,issuer,clientId,cookies,administrator}=FIXTURE;
const learner={email:'approved@example.invalid',sub:'original-subject'};
const outsider={email:'unknown@example.invalid',sub:'unknown-subject'};
function req(path,{method='GET',cookie,body,headers={}}={}){
 const h=new Headers(headers);if(cookie)h.set('Cookie',cookie);
 if(method==='POST')h.set('Origin',origin);
 if(body!==undefined){h.set('Content-Type','application/json');body=JSON.stringify(body);}
 return new Request(new URL(path,origin),{method,headers:h,body});
}
const cookie=(r,name)=>r.headers.getSetCookie().find(v=>v.startsWith(name+'=')&&!v.includes('Max-Age=0'))?.split(';')[0];
async function login(handle,purpose,code=purpose,anchor){
 if(!anchor){const c=await handle(req('/auth/context',{method:'POST'}));anchor=cookie(c,cookies.flow);assert.ok(anchor);}
 const start=await handle(req('/auth/'+purpose+'/start',{method:'POST',cookie:anchor}));
 assert.equal(start.status,303);
 const state=new URL(start.headers.get('location')).searchParams.get('state');
 const finish=await handle(req('/auth/callback?state='+state+'&code='+code,{cookie:anchor}));
 const session=cookie(finish,cookies[purpose]);
 return {finish,anchor,session:session?anchor+'; '+session:undefined};
}

test('EA-5R6A emits bounded, source-pinned forward and rollback review packets only',async()=>{
 await assert.rejects(()=>prepareRegistrationUpgrade({mode:'hosted',target:'hosted-review'}));
 const packet=await prepareRegistrationUpgrade({mode:'review-only',target:'hosted-review'});
 assert.equal(packet.hostedInstallationAuthorized,false);
 assert.deepEqual(packet.routines,['observe_google','review_signup','signup_window','studio_snapshot']);
 assert.match(packet.forward,/set local role cp_excel_owner/);
 assert.match(packet.forward,/'registration_mode','email-approval'/);
 assert.match(packet.rollback,/Restore|EA-5R6A REVIEW/);
 assert.notEqual(packet.forwardSha256,packet.rollbackSha256);
 assert.equal((packet.forward.match(/create or replace function /g)||[]).length,4);
 assert.doesNotMatch(packet.forward,/\bgrant\b|\bdrop\s+(?:table|schema|role)\b/i);
 assert.throws(()=>validateStudioSnapshot({window_open:true,open_until:new Date().toISOString(),registration_mode:'email-approval',members:[]}));
 assert.throws(()=>validateStudioSnapshot({window_open:false,open_until:null,registration_mode:'unknown',members:[]}));
});

test('EA-5R6A upgraded private lifecycle: no window, verified identity, explicit access, reapproval, rollback',async()=>{
 const db=new PGlite();
 try{
  await db.exec(base);await db.exec(overlay);
  const packet=await prepareRegistrationUpgrade({mode:'review-only',target:'disposable'});
  const routines=await db.query("select proname,proacl::text,proowner::int from pg_proc where oid in ('ea_c1.observe_google(text,text,text)'::regprocedure,'ea_c1.review_signup(uuid,integer,text)'::regprocedure,'ea_c1.signup_window(integer)'::regprocedure,'ea_c1.studio_snapshot()'::regprocedure) order by proname");
  await db.exec(packet.forward);
  const after=await db.query("select proname,proacl::text,proowner::int from pg_proc where oid in ('ea_c1.observe_google(text,text,text)'::regprocedure,'ea_c1.review_signup(uuid,integer,text)'::regprocedure,'ea_c1.signup_window(integer)'::regprocedure,'ea_c1.studio_snapshot()'::regprocedure) order by proname");
  assert.deepEqual(after.rows,routines.rows);
  const tx=(role,operation)=>db.transaction(async c=>{assert.ok(Object.values(FIXTURE_ROLES).includes(role));await c.exec('set local role '+role);return operation(c);});
  const store=createFixtureStore({mode:'disposable-only',transaction:tx});
  const exchangeAndVerify=async({code,nonce})=>{
   const now=Math.floor(Date.now()/1000);
   const claims=code==='admin'?administrator:code==='outsider'?outsider:code==='different'?{...learner,sub:'different-subject'}:learner;
   return {iss:issuer,aud:clientId,nonce,iat:now,exp:now+3600,email_verified:true,...claims};
  };
  const sectionCurriculum=await buildFixtureSectionCurriculum({mode:'disposable-only',sourceCommit:'f8faf3e0d9f7df208617844106152e4bf375f9cd'});
  const handle=createFixtureBoundary({mode:'disposable-only',store,exchangeAndVerify,adminStudio:true,sectionCurriculum});
  const admin=await login(handle,'admin');
  assert.equal(admin.finish.status,303);
  const page=await handle(req('/admin/studio',{cookie:admin.session}));
  const context=(await page.text()).match(/name="cp-ea-admin-context" content="([0-9a-f]{64})"/)?.[1];
  assert.ok(context);
  const transport=(path,options)=>handle(req(path,{method:options.method,cookie:admin.session,headers:options.headers,body:options.body===undefined?undefined:JSON.parse(options.body)}));
  const api=createRestrictedAdminAPI({context,transport});
  const get=async id=>(await api.snapshot()).members.find(m=>m.id===id);
  const snapshot=await api.snapshot();
  assert.equal(snapshot.registration_mode,'email-approval');
  assert.equal(snapshot.window_open,false);
  await assert.rejects(()=>api.window(10));
  const unapproved=await login(handle,'learner','outsider');assert.equal(unapproved.finish.status,403);
  const id=await api.prepare(learner.email);
  let pending=await get(id);assert.equal(pending.approval_state,'pending');
  await assert.rejects(()=>api.complete(pending));
  await api.review(pending,'withdraw');
  const withdrawn=await login(handle,'learner');
  assert.equal(withdrawn.finish.status,403);assert.equal(withdrawn.session,undefined);
  pending=await get(id);assert.equal(pending.approval_state,'withdrawn');assert.equal(pending.identity_bound,false);
  await api.review(pending,'renew');
  // Expired approvals cannot bind an identity either.
  await db.query("update ea_c1.members set approval_expires=clock_timestamp()-interval '1 second' where id=$1",[id]);
  const expired=await login(handle,'learner');
  assert.equal(expired.finish.status,403);assert.equal(expired.session,undefined);
  pending=await get(id);assert.equal(pending.approval_state,'expired');assert.equal(pending.identity_bound,false);
  await api.review(pending,'renew');
  const verified=await login(handle,'learner');assert.equal(verified.finish.status,403);
  assert.equal(verified.session,undefined);
  pending=await get(id);assert.equal(pending.approval_state,'verified');
  await api.complete(pending);
  let suspended=await get(id);assert.equal(suspended.status,'suspended');
  assert.equal(suspended.section_mask,0);
  await api.saveSections(suspended,'active',3);
  const active=await get(id);assert.equal(active.section_mask,3);
  const admitted=await login(handle,'learner','learner',verified.anchor);
  assert.equal(admitted.finish.status,303);assert.ok(admitted.session);
  await api.saveSections(active,'revoked',0);
  let revoked=await get(id);assert.equal(revoked.status,'revoked');
  assert.equal((await handle(req('/excel/index.html',{cookie:admitted.session}))).status,401);
  assert.equal((await login(handle,'learner')).finish.status,403);
  await api.review(revoked,'reapprove');
  pending=await get(id);
  assert.equal(pending.status,'pending');assert.equal(pending.approval_state,'pending');
  assert.equal(pending.identity_bound,true);assert.equal(pending.last_sign_in_at,null);assert.equal(pending.section_mask,0);
  assert.equal(pending.revision,revoked.revision+1);
  await assert.rejects(()=>api.review(revoked,'reapprove'));
  await assert.rejects(()=>api.complete(pending));
  const mismatch=await login(handle,'learner','different');assert.equal(mismatch.finish.status,403);assert.equal(mismatch.session,undefined);
  assert.equal((await get(id)).approval_state,'pending');
  const fresh=await login(handle,'learner');assert.equal(fresh.finish.status,403);assert.equal(fresh.session,undefined);
  pending=await get(id);assert.equal(pending.approval_state,'verified');
  await api.complete(pending);
  suspended=await get(id);assert.equal(suspended.status,'suspended');
  assert.equal(suspended.section_mask,0);
  await api.saveSections(suspended,'active',5);
  assert.equal((await get(id)).section_mask,5);
  const events=await db.query("select count(*)::int n from ea_c1.events where member_id=$1 and action='reapproved'",[id]);
  assert.equal(events.rows[0].n,1);
  assert.equal((await db.query('select note from public.legacy_records')).rows[0].note,'SYNTHETIC_INCUMBENT_RECORD');
  // Rolling back changes policy, not the learner's identity, grant or history.
  const beforeRollback=await get(id);
  await db.exec(packet.rollback);
  const restored=await api.snapshot();
  assert.equal(Object.hasOwn(restored,'registration_mode'),false);
  assert.equal(restored.window_open,false);
  assert.deepEqual(restored.members.find(m=>m.id===id),beforeRollback);
  await api.window(10);assert.equal((await api.snapshot()).window_open,true);
 }finally{await db.close();}
});
