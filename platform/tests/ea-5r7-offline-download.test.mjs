import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {generateKeyPairSync,createHash,verify,randomUUID} from 'node:crypto';
import {createOfflineV2Review,OFFLINE_V2_MANIFEST_BYTES} from '../acceptance/ea-5r7-offline-download.mjs';
import {createRequestCore,createHostedRequestCore} from '../acceptance/ea-5r2-request-core.mjs';
import {buildFixtureSectionCurriculum} from '../acceptance/ea-5r2-section-curriculum.mjs';
import {pages} from '../acceptance/ea-5r2-section-runtime.mjs';
import {DEFAULT_PACKAGE} from '../acceptance/ea-5r6b-packages.mjs';
import {inspectAttachment} from '../materials/file-policy.mjs';

const sha=b=>createHash('sha256').update(b).digest('hex');
const origin='https://offline-v2.example.invalid',lesson='Section_1_Study.html',owner='10000000-0000-4000-8000-000000000001';
const wbId='10000000-0000-4000-8000-000000000002',contentId='10000000-0000-4000-8000-000000000003',imageId='10000000-0000-4000-8000-000000000004';
const key='workbook/'+wbId+'/1/practice',imageKey='image/'+imageId,firstKey='lesson/1/'+lesson;
const t0=Date.UTC(2026,11,8),pair=generateKeyPairSync('ec',{namedCurve:'prime256v1'}),privateJwk=pair.privateKey.export({format:'jwk'});
const fixture=JSON.parse(await readFile(new URL('./fixtures/workbook-bytes.json',import.meta.url),'utf8'));
const xlsx=Buffer.from(fixture.base64,'base64'),png=Buffer.from(JSON.parse(await readFile(new URL('./fixtures/image-bytes.json',import.meta.url),'utf8')).png,'base64');
const wbMeta=await inspectAttachment(xlsx,fixture.filename),imgMeta=await inspectAttachment(png,'Diagram.png');
const wbFile=Object.fromEntries(['filename','mime','bytes','sha256'].map(k=>[k,wbMeta[k]]));
const img={id:imageId,contentId,version:1,...Object.fromEntries(['filename','mime','bytes','sha256'].map(k=>[k,imgMeta[k]])),alt:'Cell range',caption:'',retired:false};
const c={id:contentId,version:1,revision:2,status:'published',section:1,lesson,packageId:DEFAULT_PACKAGE,packageVersion:1,kind:'quiz',title:'Select function',blocks:[{kind:'question',prompt:'Choose',choices:['SUM','COUNT']}]};
const w={id:wbId,version:1,title:'Workbook',description:'',instructions:'Use the practice sheet',section:1,lesson,packageId:DEFAULT_PACKAGE,packageVersion:1,status:'published',files:{practice:wbFile}};
const base={owner,mask:1,package:{id:DEFAULT_PACKAGE,version:1,title:'General office',description:'',templates:Array(7).fill('general-office')},approvalExpiresAt:t0+60000,records:[c],workbooks:[w],images:[img]};
const scoped=await buildFixtureSectionCurriculum({mode:'disposable-only',sourceCommit:'b6dd40047a207e09a0e048640acdd2fc54807511',originalLearning:true});
const open=t=>{
 assert.ok(verify('sha256',Buffer.from(t.payload),{key:pair.publicKey,dsaEncoding:'ieee-p1363'},Buffer.from(t.signature,'base64url')));
 return JSON.parse(t.payload);
};
const make=(s=base)=>{
 let clock=t0,snapshot=structuredClone(s),enabled=true,hook=null,calls=0,corrupt=false;
 const anchor='a'.repeat(64),session='b'.repeat(64),context=sha('ea5r2-page-context-v1:'+session);
 const store={
  learnerPackage:async()=>({mask:snapshot.mask,package:snapshot.package}),learnerContent:async()=>[],learnerPerformance:async()=>null,
  learnerOfflineInventory:async(b,t)=>enabled&&b===anchor&&t===session?structuredClone(snapshot):null,
  learnerWorkbook:async(b,t,q)=>{calls++;if(!enabled||b!==anchor||t!==session||q.id!==wbId||q.version!==1||!snapshot.workbooks[0]?.files[q.kind])return null;
   const value={...wbFile,data:corrupt?Buffer.alloc(xlsx.length).toString('base64'):xlsx.toString('base64')};if(hook)await hook();return value;},
  learnerLessonImage:async(b,t,q)=>{calls++;if(!enabled||b!==anchor||t!==session||q.id!==imageId||!snapshot.images.length)return null;
   const value={...img,data:png.toString('base64')};if(hook)await hook();return value;}
 };
 const runtime=createOfflineV2Review({mode:'review-only',origin,privateJwk,hours:24,scoped,now:()=>clock});
 const cookies={flow:'__Host-cp_excel_flow',learner:'__Host-cp_excel_learner',admin:'__Host-cp_excel_admin'};
 const options={origin,cookies,administrator:{email:'admin@example.invalid',sub:'owner'},profile:{issuer:'https://accounts.example.invalid',clientId:'fixture',authorizationEndpoint:'https://accounts.example.invalid/auth',redirectUri:origin+'/auth/callback'},verify:async()=>{throw Error('No network');},store,scoped,adminStudio:true,packagesEnabled:true,contentEnabled:true,performanceEnabled:true,readShell:()=>null};
 const handler=createRequestCore({...options,offlineV2Review:runtime});
 const call=(path,body={},headers={},method='POST',handle=handler)=>handle(new Request(origin+path,{method,headers:{cookie:cookies.flow+'='+anchor+'; '+cookies.learner+'='+session,origin,'content-type':'application/json','x-cp-learner-context':context,...headers},...(method==='POST'?{body:JSON.stringify(body)}:{})}));
 return {runtime,store,options,call,setClock:v=>clock=v,setSnapshot:v=>snapshot=structuredClone(v),setEnabled:v=>enabled=v,setHook:v=>hook=v,setCorrupt:v=>corrupt=v,calls:()=>calls};
};
const issue=async f=>{
 const r=await f.call('/learner/offline/v2/manifest');assert.equal(r.status,200);assert.match(r.headers.get('cache-control'),/no-store/);
 const signed=(await r.json()).value;assert.ok(Buffer.byteLength(signed.payload)<=OFFLINE_V2_MANIFEST_BYTES);
 const m=open(signed);assert.equal(m.schema,'cp-excel-offline-manifest/2');const l=open(m.ticket);
 assert.equal(l.planSha256,sha(JSON.stringify(m.plan)));assert.equal(l.inventorySha256,m.plan.inventorySha256);assert.equal(l.owner,m.plan.owner);
 for(const p of m.proofs){const v=open(p.token);assert.equal(v.key,p.key);assert.equal(v.leaseId,l.leaseId);assert.equal(v.planSha256,l.planSha256);}
 return m;
};
const cmd=(m,key)=>({ticket:m.ticket,proof:m.proofs.find(p=>p.key===key).token});
const fetchItem=(f,m,key)=>f.call('/learner/offline/v2/item',cmd(m,key));

test('signed review v2 manifest covers all fourteen exact lesson packets and only released material; full item retries',async()=>{
 const f=make({...base,mask:127}),m=await issue(f);
 assert.equal(m.plan.lessons.length,14);assert.equal(m.plan.materials.length,2);assert.equal(m.proofs.length,16);
 assert.equal(m.plan.expiresAt,t0+60000);assert.equal(m.plan.totalBytes,[...m.plan.lessons,...m.plan.materials].reduce((n,e)=>n+e.bytes,0));
 assert.equal(m.workbooks[0].instructions,w.instructions);assert.equal(Object.hasOwn(f.runtime.publicJwk,'d'),false);
 assert.equal(m.proofs.some(p=>p.key.endsWith('/solution')),false);
 for(let n=1;n<=7;n++)for(const page of pages[n-1]){
  const r=await fetchItem(f,m,'lesson/'+n+'/'+page);assert.equal(r.status,200,page);assert.match(r.headers.get('cache-control'),/no-store/);
  const bytes=Buffer.from(await r.arrayBuffer()),entry=m.plan.lessons.find(e=>e.section===n&&e.lesson===page);
  assert.equal(sha(bytes),entry.sha256);assert.equal(bytes.length,entry.bytes);
  const packet=JSON.parse(bytes.toString());assert.equal(packet.pageRevision,entry.pageRevision);
  assert.doesNotMatch(packet.html,/<meta name="cp-ea-original-revision"|<script\b[^>]*\bsrc=|<link\b/);
 }
 for(const [name,expected] of [[key,xlsx],[imageKey,png],[key,xlsx]]){
  const r=await fetchItem(f,m,name);assert.equal(r.status,200,name);assert.equal(r.headers.get('content-type'),'application/octet-stream');
  assert.deepEqual(Buffer.from(await r.arrayBuffer()),expected);
 }
 assert.doesNotMatch(JSON.stringify(m),/PRIVATE_KEY_WITNESS|"data":/);
});

test('route denies tampering, mixed leases, stale context, wrong origin, unsigned commands, expiry and hosted use',async()=>{
 const f=make(),m=await issue(f),m2=await issue(f),command=cmd(m,key);
 const item=(body,headers={})=>f.call('/learner/offline/v2/item',body,headers);
 assert.equal((await item({ticket:command.ticket,proof:m2.proofs.find(p=>p.key===key).token})).status,403);
 for(const [k,v] of [['ticket',{...command.ticket,payload:command.ticket.payload.replace(owner,randomUUID())}],['proof',{...command.proof,payload:command.proof.payload.replace(key,'image/'+imageId)}]]){
  assert.equal((await item({...command,[k]:v})).status,403);
 }
 assert.equal((await item({...command,key})).status,400);
 assert.equal((await item(command,{'x-cp-learner-context':'stale'})).status,403);
 assert.equal((await item(command,{origin:'https://other.example.invalid'})).status,403);
 assert.equal((await item(command,{'sec-fetch-site':'cross-site'})).status,403);
 assert.equal((await item(command,{range:'bytes=0-100'})).status,401);
 assert.equal((await f.call('/learner/offline/v2/manifest?key=private')).status,404);
 assert.equal((await f.call('/learner/offline/v2/item',{}, {},'GET')).status,403);
 assert.equal((await f.call('/learner/offline/v2/manifest',{}, {},'POST',createRequestCore(f.options))).status,404);
 assert.equal((await f.call('/learner/offline/v2/manifest',{extra:true})).status,400);
 assert.equal(f.calls(),0);
 assert.throws(()=>createOfflineV2Review({mode:'hosted-candidate',origin,privateJwk,hours:24,scoped}));
 assert.throws(()=>createOfflineV2Review({mode:'review-only',origin:'https://commonplace-gamma.vercel.app',privateJwk,hours:24,scoped}));
 assert.throws(()=>createHostedRequestCore({...f.options,mode:'hosted-candidate',google:true,origin:'https://fixture.vercel.app',profile:{...f.options.profile,redirectUri:'https://fixture.vercel.app/auth/callback'},offlineV2Review:f.runtime}),/Disposable signed offline v2 review only/);
 f.setClock(t0+60000);assert.equal((await item(command)).status,403);assert.equal(f.calls(),0);
 assert.equal((await f.call('/learner/offline/v2/manifest')).status,403);
});

test('fresh inventory, changed releases, changed account, invalid binary and expiry during read all fail closed',async()=>{
 const f=make(),m=await issue(f),command=cmd(m,key);
 f.setSnapshot({...base,owner:randomUUID()});assert.equal((await fetchItem(f,m,key)).status,409);assert.equal(f.calls(),0);
 f.setSnapshot({...base,workbooks:[{...w,files:{practice:wbFile,solution:wbFile}}]});assert.equal((await fetchItem(f,m,key)).status,409);
 const renewed=await issue(f);assert.ok(renewed.proofs.some(p=>p.key.endsWith('/solution')));
 f.setSnapshot(base);f.setCorrupt(true);assert.equal((await fetchItem(f,m,key)).status,409);f.setCorrupt(false);
 f.setHook(()=>f.setSnapshot({...base,images:[]}));assert.equal((await fetchItem(f,m,key)).status,409);
 f.setSnapshot(base);f.setHook(()=>f.setEnabled(false));assert.equal((await fetchItem(f,m,key)).status,403);
 f.setEnabled(true);f.setHook(()=>f.setClock(t0+60000));assert.equal((await f.call('/learner/offline/v2/item',command)).status,409);
 f.setClock(t0);f.setHook(null);assert.deepEqual(Buffer.from(await (await fetchItem(f,m,key)).arrayBuffer()),xlsx);
 assert.equal((await fetchItem(f,m,firstKey)).status,200);
});
