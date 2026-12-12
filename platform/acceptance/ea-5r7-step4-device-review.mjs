// EA-5R7 Step 4 static device-review bundle. REVIEW ONLY, SYNTHETIC DATA.
// A self-contained copy of the reviewed saved-study page for real-device
// checks of offline storage, resume, conflict screens and export. A small
// in-worker test server stands in for the gateway with a published synthetic
// signing key and two fictional learners. It never contacts any Commonplace
// database, account, gateway or provider. Real signed synchronization is
// qualified separately by the disposable database and browser suites.
import {createHash} from 'node:crypto';
import {buildFixtureSectionCurriculum} from './ea-5r2-section-curriculum.mjs';
import {buildOfflineOriginalLesson} from './ea-5r7-offline-original-packet.mjs';
import {buildOfflineInventoryPlan} from './ea-5r7-offline-inventory.mjs';
import {buildOriginalCatalog} from './ea-5r7-original-contract.mjs';
import {makeOfflineV2PublicAssets} from './ea-5r7-offline-v2-browser.mjs';
import {DEFAULT_PACKAGE} from './ea-5r6b-packages.mjs';

export const DEVICE_REVIEW_ORIGIN='https://celeritas7.github.io';
export const DEVICE_REVIEW_PREFIX='/Commonplace/step4-device-review/';
// Published on purpose: this key signs only synthetic review leases for this
// static page. It is not, and must never become, a Commonplace gateway key.
export const DEVICE_REVIEW_SYNTHETIC_JWK=Object.freeze({kty:'EC',crv:'P-256',
 x:'YEPkDLmMTJjwLeDlQIzW8ui-1WE-OlQy9Nk4AHDKF_U',y:'L6H7xUTWgfV9zxsM3G9OaOfbdC_DAuJCztPpU1XSZMc',d:'ggrpTyBkIEfmnLAgARcVd6HqEEClgfRlVlGhCcM4vN0'});
const LEARNERS=Object.freeze(['10000000-0000-4000-8000-0000000000a1','10000000-0000-4000-8000-0000000000a2']);
const LESSON='Section_2_Study.html',SECTION=2,MASK=2,HOURS=24,FAR=4102444800000;
const sha=b=>createHash('sha256').update(b).digest('hex');

// Runs inside the service worker before the reviewed worker runtime. It only
// answers the fixed review paths; everything else falls through unchanged.
function deviceReviewServer(S){
 'use strict';
 const json=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
 const enc=new TextEncoder(),b64u=a=>btoa(String.fromCharCode(...new Uint8Array(a))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
 const unb64u=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
 const stable=v=>v===null||typeof v!=='object'?JSON.stringify(v):Array.isArray(v)?'['+v.map(stable).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+stable(v[k])).join(',')+'}';
 const hex=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
 let keys,db,lock=Promise.resolve();
 const keyPair=()=>keys??=Promise.all([crypto.subtle.importKey('jwk',S.jwk,{name:'ECDSA',namedCurve:'P-256'},false,['sign']),
  crypto.subtle.importKey('jwk',{kty:'EC',crv:'P-256',x:S.jwk.x,y:S.jwk.y},{name:'ECDSA',namedCurve:'P-256'},false,['verify'])]);
 async function signed(value){const payload=JSON.stringify(value),[k]=await keyPair();
  return {payload,signature:b64u(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},k,enc.encode(payload)))};}
 async function opened(t){
  try{const [,k]=await keyPair();
   return await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},k,unb64u(t.signature),enc.encode(t.payload))?JSON.parse(t.payload):null;}catch{return null;}
 }
 function database(){
  db??=new Promise((resolve,reject)=>{const r=indexedDB.open('cp-step4-device-review-server',1);
   r.onupgradeneeded=()=>r.result.createObjectStore('state');r.onerror=()=>reject(r.error);r.onsuccess=()=>resolve(r.result);});
  return db;
 }
 const initial=()=>({learner:0,records:[],seq:0});
 async function read(){const d=await database();return new Promise((resolve,reject)=>{const r=d.transaction('state').objectStore('state').get('server');
  r.onsuccess=()=>resolve(r.result??initial());r.onerror=()=>reject(r.error);});}
 async function write(v){const d=await database();return new Promise((resolve,reject)=>{const tx=d.transaction('state','readwrite');
  tx.objectStore('state').put(v,'server');tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});}
 const serial=work=>{const next=lock.then(work,work);lock=next.catch(()=>{});return next;};
 const owner=state=>S.learners[state.learner];
 const scopeOf=state=>({learnerId:owner(state),packageId:S.packageId,packageVersion:S.packageVersion});
 const latest=(state,q)=>state.records.filter(r=>r.kind==='worksheet'&&stable(r.scope)===stable(q.scope)&&stable(r.target)===stable(q.target)).sort((a,b)=>a.revision-b.revision).at(-1)??null;
 async function lease(state,input){
  const t=input&&await opened(input.ticket),p=input&&await opened(input.proof);
  if(!t||!p||t.owner!==owner(state)||p.leaseId!==t.leaseId||p.key!==S.key||Date.now()<t.issuedAt-60000)return null;
  return t;
 }
 async function manifest(state){
  const issuedAt=Date.now(),plan={...S.plans[state.learner],issuedAt,expiresAt:Math.min(S.approvalExpiresAt,issuedAt+S.hours*3600000)};
  const t={schema:'cp-excel-offline-ticket/2',origin:S.origin,leaseId:crypto.randomUUID(),owner:plan.owner,packageId:plan.packageId,packageVersion:plan.packageVersion,
   mask:plan.mask,issuedAt:plan.issuedAt,expiresAt:plan.expiresAt,inventorySha256:plan.inventorySha256,planSha256:await hex(JSON.stringify(plan))};
  const proof=await signed({schema:'cp-excel-offline-item/2',origin:S.origin,leaseId:t.leaseId,planSha256:t.planSha256,key:S.key,bytes:S.entry.bytes,sha256:S.entry.sha256});
  return json({state:'ok',value:await signed({schema:'cp-excel-offline-manifest/2',ticket:await signed(t),plan,packageTitle:S.packageTitle,workbooks:[],proofs:[{key:S.key,token:proof}]})});
 }
 async function packet(){
  const c=await caches.open('cp-step4-device-review-packet'),url=S.prefix+S.packetFile;
  let r=await c.match(url);
  if(!r){r=await fetch(url,{cache:'reload',credentials:'omit',redirect:'error'});if(!r.ok)throw Error('packet');await c.put(url,r.clone());}
  return r.arrayBuffer();
 }
 const validTarget=(q,state)=>stable(q.scope)===stable(scopeOf(state))&&q.target?.section===S.section&&q.target.page===S.lesson&&q.target.pageRevision===S.entry.pageRevision;
 async function original(state,input){
  const q=input.command;
  if(!q||!['save','quiz'].includes(q.op)||!validTarget(q,state))return [state,json({state:'invalid'},400)];
  const prior=state.records.find(r=>r.operationId===q.operationId&&r.scope.learnerId===owner(state));
  if(prior)return [state,json({state:'ok',value:{status:'duplicate',record:prior}})];
  const base={seq:state.seq+1,operationId:q.operationId,scope:q.scope,target:q.target,recordedAt:new Date().toISOString()};
  let record;
  if(q.op==='save'){
   const revision=latest(state,q)?.revision??0;
   if(q.expectedRevision!==revision)return [state,json({state:'conflict',revision},409)];
   record={...base,kind:'worksheet',revision:revision+1,checkpoint:q.checkpoint};
  }else{
   const key=S.answers[q.target.lesson+'|'+q.target.scenario];
   if(!key||!Array.isArray(q.answers)||q.answers.length!==key.length)return [state,json({state:'invalid'},400)];
   const correct=key.map((a,i)=>a===q.answers[i]);
   record={...base,kind:'quiz',title:'Original quiz',answers:q.answers,correct,score:correct.filter(Boolean).length,total:correct.length};
  }
  return [{...state,seq:state.seq+1,records:[...state.records,record]},json({state:'ok',value:{status:'saved',record}})];
 }
 async function recover(state,input){
  const q=input.command;
  if(q?.op!=='load'||Object.keys(q).length!==3||!validTarget(q,state))return [state,json({state:'invalid'},400)];
  const record=latest(state,q);
  return [state,json({state:'ok',value:{revision:record?.revision??0,record}})];
 }
 async function supplemental(state,input){
  const q=input.command,e=q?.event;
  if(!e||e.op!=='record'||e.kind!=='reading'||stable(q.scope)!==stable(scopeOf(state))||e.section!==S.section||e.lesson!==S.lesson||e.pageRevision!==S.entry.pageRevision)
   return [state,json({state:'invalid'},400)];
  const prior=state.records.find(r=>r.eventId===e.eventId&&r.packageId===S.packageId&&r.learner===owner(state));
  const {op,...fields}=e;
  const receipt=prior?.receipt??{...fields,seq:state.seq+1,packageId:S.packageId,packageVersion:S.packageVersion,title:'Reading',correct:[],score:0,total:0,recordedAt:new Date().toISOString()};
  return [prior?state:{...state,seq:state.seq+1,records:[...state.records,{eventId:e.eventId,packageId:S.packageId,learner:owner(state),kind:'authored',receipt}]},json({state:'ok',value:receipt})];
 }
 // Review-only controls: switch fictional learner, simulate a save from
 // another device, reset synthetic server records.
 async function control(state,path){
  if(path.endsWith('/learner'))return [{...state,learner:state.learner?0:1},json({state:'ok',learner:state.learner?1:2})];
  if(path.endsWith('/reset'))return [{...initial(),learner:state.learner},json({state:'ok'})];
  if(path.endsWith('/other-device')){
   const mine=state.records.filter(r=>r.kind==='worksheet'&&r.scope.learnerId===owner(state)).sort((a,b)=>b.seq-a.seq)[0];
   if(!mine)return [state,json({state:'none'})];
   const prior=latest(state,mine),record={...prior,seq:state.seq+1,operationId:crypto.randomUUID(),recordedAt:new Date().toISOString(),revision:prior.revision+1,
    checkpoint:{...prior.checkpoint,state:{...prior.checkpoint.state,formula:'=SUM(other device)'}}};
   return [{...state,seq:state.seq+1,records:[...state.records,record]},json({state:'ok',revision:record.revision})];
  }
  if(path.endsWith('/status'))return [state,json({state:'ok',learner:state.learner+1,records:state.records.length})];
  return [state,json({state:'denied'},404)];
 }
 self.addEventListener('fetch',event=>{
  const u=new URL(event.request.url);
  if(u.origin!==S.origin)return;
  const path=u.pathname,api=['/ea/session/check','/learner/offline/v2/manifest','/learner/offline/v2/item','/learner/offline/v2/original-sync','/learner/offline/v2/original-recover','/learner/offline/v2/supplemental-sync'];
  const controls=path.startsWith('/__step4-review/');
  if(!api.includes(path)&&!controls)return;
  event.respondWith(serial(async()=>{
   try{
    const state=await read();
    if(path==='/ea/session/check')return json({state:'ready',role:'learner',context:S.context});
    if(event.request.method!=='POST')return json({state:'denied'},405);
    if(controls){const [next,r]=await control(state,path);if(next!==state)await write(next);return r;}
    if(event.request.headers.get('x-cp-learner-context')!==S.context)return json({state:'denied'},403);
    if(path.endsWith('/manifest'))return await manifest(state);
    const input=await event.request.json();
    if(!await lease(state,input))return json({state:'denied'},403);
    if(path.endsWith('/item'))return new Response(await packet(),{headers:{'Content-Type':'application/octet-stream','Cache-Control':'no-store'}});
    const [next,r]=await (path.endsWith('/original-sync')?original:path.endsWith('/original-recover')?recover:supplemental)(state,input);
    if(next!==state)await write(next);
    return r;
   }catch{return json({state:'unavailable'},503);}
  }));
 });
}

const controlsPage=prefix=>'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Step 4 device review controls</title>'+
 '<style>body{font:16px system-ui;max-width:720px;margin:auto;padding:16px;color:#18332d}button{font:inherit;min-height:44px;margin:4px 4px 4px 0;padding:10px 12px}</style></head><body>'+
 '<h1>Step 4 device review controls</h1><p><strong>Synthetic test data only.</strong> This page talks to a test server inside this browser. Nothing reaches Commonplace accounts or records.</p>'+
 '<p id="state" role="status">Open <a href="'+prefix+'">Saved Excel Study</a> once while online to install the review worker.</p>'+
 '<button id="other" type="button">Simulate an online save from another device</button><button id="learner" type="button">Switch test learner</button><button id="reset" type="button">Reset synthetic server records</button>'+
 '<p><a href="'+prefix+'">Back to Saved Excel Study</a></p><script src="'+prefix+'controls.js"></script></body></html>';
const controlsScript=prefix=>'(()=>{const s=document.getElementById("state");const call=async p=>{try{const r=await fetch("/__step4-review/"+p,{method:"POST"});const v=await r.json();'+
 'if(p==="other-device")s.textContent=v.state==="ok"?"Another device saved revision "+v.revision+". Save offline on this device, then sync to see the conflict.":"Sync one worksheet save from this device first.";'+
 'else if(p==="learner")s.textContent="Now signed in as test learner "+v.learner+". In Saved Excel Study, press Check permission and updates.";'+
 'else if(p==="reset")s.textContent="Synthetic server records cleared. Device records are untouched.";'+
 'else s.textContent="Test learner "+v.learner+" · "+v.records+" synthetic server records.";}catch{s.textContent="Review worker not active. Open Saved Excel Study online first.";}};'+
 'document.getElementById("other").onclick=()=>call("other-device");document.getElementById("learner").onclick=()=>call("learner");document.getElementById("reset").onclick=()=>call("reset");call("status");})();';

export async function buildStep4DeviceReview({origin=DEVICE_REVIEW_ORIGIN,prefix=DEVICE_REVIEW_PREFIX}={}){
 const scoped=await buildFixtureSectionCurriculum({mode:'disposable-only',sourceCommit:'b6dd40047a207e09a0e048640acdd2fc54807511',originalLearning:true});
 const pkg={id:DEFAULT_PACKAGE,version:1,title:'General office (synthetic review)',description:'Synthetic',templates:Array(7).fill('general-office')};
 const snapshot=owner=>({owner,mask:MASK,package:pkg,approvalExpiresAt:FAR,records:[],workbooks:[],images:[]});
 const packets=LEARNERS.map(o=>buildOfflineOriginalLesson(scoped,{owner:o,mask:MASK,package:pkg,records:[]},SECTION,LESSON,origin));
 if(new Set(packets.map(p=>p.entry.sha256)).size!==1)throw Error('Device review packet must not depend on the learner');
 const entry=packets[0].entry,packetFile='lesson-'+entry.sha256.slice(0,16)+'.bin';
 // Fixed placeholder issue time; the worker replaces issuedAt and expiresAt.
 const plans=LEARNERS.map(o=>buildOfflineInventoryPlan(snapshot(o),[entry],{issuedAt:1,hours:HOURS}));
 const answers=Object.fromEntries(buildOriginalCatalog(scoped).filter(r=>r.section===SECTION&&r.page===LESSON&&r.scenario==='general-office'&&r.answers?.length)
  .map(r=>[r.lesson+'|'+r.scenario,r.answers]));
 const {d,...publicJwk}=DEVICE_REVIEW_SYNTHETIC_JWK;
 const server={jwk:DEVICE_REVIEW_SYNTHETIC_JWK,origin,prefix,learners:LEARNERS,packageId:pkg.id,packageVersion:pkg.version,packageTitle:pkg.title,
  key:'lesson/'+SECTION+'/'+LESSON,section:SECTION,lesson:LESSON,entry,packetFile,plans,approvalExpiresAt:FAR,hours:HOURS,answers,context:sha('step4-device-review').slice(0,64)};
 const js='text/javascript; charset=utf-8';
 const assets=makeOfflineV2PublicAssets(publicJwk,origin,{originalSync:true,supplementalSync:true,originalRecovery:true,deviceReview:{prefix,
  workerPrelude:'('+deviceReviewServer.toString()+')('+JSON.stringify(server)+');\n',
  extraFiles:{'controls.html':{body:controlsPage(prefix),type:'text/html; charset=utf-8'},'controls.js':{body:controlsScript(prefix),type:js}}}});
 assets.set(prefix+packetFile,{body:packets[0].bytes,type:'application/octet-stream'});
 return assets;
}
