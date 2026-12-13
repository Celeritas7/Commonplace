(function deviceReviewServer(S){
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
})({"jwk":{"kty":"EC","crv":"P-256","x":"YEPkDLmMTJjwLeDlQIzW8ui-1WE-OlQy9Nk4AHDKF_U","y":"L6H7xUTWgfV9zxsM3G9OaOfbdC_DAuJCztPpU1XSZMc","d":"ggrpTyBkIEfmnLAgARcVd6HqEEClgfRlVlGhCcM4vN0"},"origin":"https://celeritas7.github.io","prefix":"/Commonplace/step4-device-review/","learners":["10000000-0000-4000-8000-0000000000a1","10000000-0000-4000-8000-0000000000a2"],"packageId":"00000000-0000-4000-8000-000000000001","packageVersion":1,"packageTitle":"General office (synthetic review)","key":"lesson/2/Section_2_Study.html","section":2,"lesson":"Section_2_Study.html","entry":{"section":2,"lesson":"Section_2_Study.html","pageRevision":"68c0633fc28c4662278db5ac37bf0736054884109d1c1473207319de0c65394b","bytes":153318,"sha256":"52ee144498d7406b45b78b5f0919bd3876bb0cf481ce6d2ce0a966d8cd136b33"},"packetFile":"lesson-52ee144498d7406b.bin","plans":[{"schema":"cp-excel-offline-inventory-plan/1","owner":"10000000-0000-4000-8000-0000000000a1","packageId":"00000000-0000-4000-8000-000000000001","packageVersion":1,"mask":2,"issuedAt":1,"expiresAt":86400001,"inventorySha256":"144cc1bc76f7d9fa7b55a7a25bd594a389cf735a9e4aa40e2a4cf7ab6dfa2b40","lessons":[{"section":2,"lesson":"Section_2_Study.html","pageRevision":"68c0633fc28c4662278db5ac37bf0736054884109d1c1473207319de0c65394b","bytes":153318,"sha256":"52ee144498d7406b45b78b5f0919bd3876bb0cf481ce6d2ce0a966d8cd136b33"}],"materials":[],"totalBytes":153318},{"schema":"cp-excel-offline-inventory-plan/1","owner":"10000000-0000-4000-8000-0000000000a2","packageId":"00000000-0000-4000-8000-000000000001","packageVersion":1,"mask":2,"issuedAt":1,"expiresAt":86400001,"inventorySha256":"15920796f29114720a1efe2004167807a755f48fdb25cd0a4f42de49dd583eb0","lessons":[{"section":2,"lesson":"Section_2_Study.html","pageRevision":"68c0633fc28c4662278db5ac37bf0736054884109d1c1473207319de0c65394b","bytes":153318,"sha256":"52ee144498d7406b45b78b5f0919bd3876bb0cf481ce6d2ce0a966d8cd136b33"}],"materials":[],"totalBytes":153318}],"approvalExpiresAt":4102444800000,"hours":24,"answers":{"sum|general-office":[0],"average|general-office":[1],"count|general-office":[2],"min|general-office":[0],"max|general-office":[1]},"context":"c4f865f62381087103b158d360c2e6de07ff5bcb14af4b9c8a98bc4d2a023d1a"});
(function workerRuntime(C,config){
 'use strict';
 const {origin,cache,publicFiles}=config,grants=new Map();
 const deny=()=>new Response('Saved lesson unavailable.',{status:403,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'"}});
 async function verifyPublic(path,r){if(!r?.ok||r.redirected||await C.digest(await r.clone().arrayBuffer())!==publicFiles[path])throw Error('Shell integrity mismatch.');return r;}
 self.addEventListener('install',event=>event.waitUntil((async()=>{
  const c=await caches.open(cache);
  for(const path of Object.keys(publicFiles)){const r=await fetch(path,{cache:'reload',credentials:'omit',redirect:'error'});await verifyPublic(path,r);await c.put(path,r);}
  await self.skipWaiting();
 })()));
 self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
 self.addEventListener('message',event=>{
  if(event.data?.op!=='view'||!event.ports[0])return;
  event.waitUntil((async()=>{
   const port=event.ports[0];
   try{
    const source=event.source;
    if(!source||typeof source.url!=='string'||source.url!==origin+'/Commonplace/step4-device-review/'||!C.hex(event.data.sha))throw Error();
    const v=await C.current(event.data.generation,['offline']),e=v.entries.find(e=>e.type==='lesson'&&e.key===event.data.key&&e.sha256===event.data.sha);
    if(!e||!await C.readItem(v.t.owner,e))throw Error();
    await C.current(v.s.generation,['offline']);
    const now=Date.now();for(const [k,g] of grants)if(g.until<=now)grants.delete(k);
    if(grants.size>=32)throw Error();
    const grant=crypto.randomUUID();grants.set(grant,{generation:v.s.generation,key:e.key,sha:e.sha256,until:now+30000});port.postMessage({grant});
   }catch{port.postMessage({denied:true});}
  })());
 });
 const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
 const b64=bytes=>{const a=new Uint8Array(bytes);let s='';for(let i=0;i<a.length;i+=16384)s+=String.fromCharCode(...a.subarray(i,i+16384));return btoa(s);};
 async function lessonHtml(v,e,p){
  let html=p.html;
  for(const image of v.entries.filter(x=>x.type==='image'&&x.section===e.section&&(!x.lesson||x.lesson===e.lesson))){
   const record=p.records.find(r=>r.id===image.contentId&&r.version===image.version&&r.revision===image.revision);
   if(!record)throw Error('Image/content revision mismatch.');
   const bytes=await C.readItem(v.t.owner,image);if(!bytes)throw Error('Saved raster missing.');
   const anchor='data-content-id="'+record.id+'" data-content-version="'+record.version+'">';
   const at=html.indexOf(anchor),end=html.indexOf('</details>',at+anchor.length);
   if(at<0||end<0||html.indexOf(anchor,at+1)>=0)throw Error('Saved content anchor mismatch.');
   const figure='<figure><img src="data:'+image.mime+';base64,'+b64(bytes)+'" alt="'+esc(image.alt)+'" style="display:block;max-width:100%;height:auto">'+(image.caption?'<figcaption>'+esc(image.caption)+'</figcaption>':'')+'</figure>';
   html=html.slice(0,end)+figure+html.slice(end);
  }
  return html;
 }
 async function serve(event,path){
  try{
   if(Object.hasOwn(publicFiles,path)){const c=await caches.open(cache);return await verifyPublic(path,await c.match(path));}
   const match=/^\/Commonplace\/step4-device-review\/view\/([a-f0-9-]{36})\/([a-f0-9]{64})\.html$/.exec(path);
   if(!match||!['iframe','frame'].includes(event.request.destination)||event.request.mode!=='navigate')return deny();
   const grant=grants.get(match[1]);grants.delete(match[1]);
   if(!grant||grant.sha!==match[2]||grant.until<=Date.now())return deny();
   const v=await C.current(grant.generation,['offline']),e=v.entries.find(x=>x.type==='lesson'&&x.key===grant.key&&x.sha256===grant.sha);
   if(!e)return deny();
   const bytes=await C.readItem(v.t.owner,e),p=bytes&&C.parseLesson(bytes,e);
   if(!p)return deny();
   const html=await lessonHtml(v,e,p);await C.touch(v.s.generation,['offline']);
   // Native quiz/practice controllers cancel the submit event themselves. The
   // sandboxed-forms flag suppresses that event before their handlers run.
   // Permit local form events only for verified native v2 packets; actual
   // form navigation remains forbidden by the independent form-action policy.
   const localFormEvents=C.originalSync&&p.schema===2?' allow-forms':'';
   return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff',
    'Content-Security-Policy':"default-src 'none'; script-src "+p.hashes.join(' ')+"; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors "+origin+"; sandbox allow-scripts allow-downloads"+localFormEvents}});
  }catch{return deny();}
 }
 self.addEventListener('fetch',event=>{
  const u=new URL(event.request.url);if(u.origin!==origin||!u.pathname.startsWith('/Commonplace/step4-device-review/'))return;
  event.respondWith(event.request.method==='GET'&&!u.search&&!u.hash?serve(event,u.pathname):deny());
 });
})((function offlineV2Client(config){
 'use strict';
 const name='commonplace-restricted-learner-offline-v2',selectionKey='selection';
 const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
 const maxItem=2*1024*1024,maxPack=24*1024*1024,maxRetained=96*1024*1024;
 const exact=(v,k)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
 const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
 const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
 const pos=x=>Number.isSafeInteger(x)&&x>0&&x<=2147483647;
 const time=x=>Number.isSafeInteger(x)&&x>0&&x<=253402300799999;
 const fail=m=>{throw Error(m);};
 const text=(x,n)=>typeof x==='string'&&x.length<=n&&!/[\x00-\x09\x0b-\x1f\x7f]/.test(x);
 const mime='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
 const validTarget=(n,lesson,mask)=>Number.isInteger(n)&&n>=1&&n<=7&&!!(mask&(1<<(n-1)))&&(lesson===''||config.pages[n-1].includes(lesson));
 const file=(f)=>exact(f,['filename','mime','bytes','sha256'])&&typeof f.filename==='string'&&/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,119}\.xlsx$/.test(f.filename)&&f.mime===mime&&pos(f.bytes)&&f.bytes<=maxItem&&hex(f.sha256);
 const stable=v=>v===null||typeof v!=='object'?JSON.stringify(v):Array.isArray(v)?'['+v.map(stable).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+stable(v[k])).join(',')+'}';
 const digest=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof v==='string'?encoder.encode(v):v)),b=>b.toString(16).padStart(2,'0')).join('');
 const decode=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
 let keyPromise,dbPromise,verifiedToken,verified;
 const freeze=v=>{if(v&&typeof v==='object'){for(const x of Object.values(v))freeze(x);Object.freeze(v);}return v;};
 async function signed(t,max){
  if(!exact(t,['payload','signature'])||typeof t.payload!=='string'||encoder.encode(t.payload).length>max||
    typeof t.signature!=='string'||!/^[A-Za-z0-9_-]{86}$/.test(t.signature))fail('Invalid saved signature.');
  const sig=decode(t.signature);
  if(btoa(String.fromCharCode(...sig)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')!==t.signature)fail('Invalid saved signature.');
  keyPromise??=crypto.subtle.importKey('jwk',config.jwk,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
  if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},await keyPromise,sig,encoder.encode(t.payload)))fail('Invalid saved signature.');
  return JSON.parse(t.payload);
 }
 function checkClock(t,lastSeen=0){
  const now=Date.now();
  if(!time(now)||now<t.issuedAt-60000||now>=t.expiresAt||now<lastSeen-60000)fail('Saved permission expired or device clock changed. Connect to renew.');
 }
 async function manifest(token,lastSeen=0){
  if(!verified||token?.payload!==verifiedToken?.payload||token?.signature!==verifiedToken?.signature){
   const m=await signed(token,512*1024),t=await signed(m?.ticket,2048),p=m?.plan;
   if(!exact(m,['schema','ticket','plan','packageTitle','workbooks','proofs'])||m.schema!=='cp-excel-offline-manifest/2'||
    !exact(t,['schema','origin','leaseId','owner','packageId','packageVersion','mask','issuedAt','expiresAt','inventorySha256','planSha256'])||
    t.schema!=='cp-excel-offline-ticket/2'||t.origin!==config.origin||!uuid(t.leaseId)||!uuid(t.owner)||!uuid(t.packageId)||!pos(t.packageVersion)||
    !Number.isInteger(t.mask)||t.mask<1||t.mask>127||!time(t.issuedAt)||!time(t.expiresAt)||t.expiresAt<=t.issuedAt||t.expiresAt-t.issuedAt>168*3600000||
    !hex(t.inventorySha256)||!hex(t.planSha256)||!text(m.packageTitle,100)||!m.packageTitle||
    !exact(p,['schema','owner','packageId','packageVersion','mask','issuedAt','expiresAt','inventorySha256','lessons','materials','totalBytes'])||
    p.schema!=='cp-excel-offline-inventory-plan/1'||['owner','packageId','packageVersion','mask','issuedAt','expiresAt','inventorySha256'].some(k=>p[k]!==t[k])||
    await digest(JSON.stringify(p))!==t.planSha256)fail('Invalid saved manifest.');
   checkClock(t,lastSeen);
   const expected=config.pages.flatMap((group,i)=>t.mask&(1<<i)?group.map(lesson=>'lesson/'+(i+1)+'/'+lesson):[]);
   if(!Array.isArray(p.lessons)||p.lessons.length!==expected.length||!expected.length||
    !Array.isArray(p.materials)||p.materials.length>300||!Array.isArray(m.workbooks)||m.workbooks.length>100||
    !Array.isArray(m.proofs)||m.proofs.length!==p.lessons.length+p.materials.length)fail('Invalid saved inventory.');
   const entries=[],keys=new Set(),wb=new Map(),imageCounts=new Map();
   const add=e=>{
    if(!pos(e.bytes)||e.bytes>maxItem||!hex(e.sha256)||keys.has(e.key))fail('Invalid or duplicate saved item.');
    keys.add(e.key);entries.push(e);
   };
   for(const e of p.lessons){
    const k='lesson/'+e.section+'/'+e.lesson;
    if(!exact(e,['section','lesson','pageRevision','bytes','sha256'])||!expected.includes(k)||!hex(e.pageRevision))fail('Invalid saved lesson.');
    add({...e,key:k,type:'lesson'});
   }
   if(expected.some(k=>!keys.has(k)))fail('Incomplete saved lesson list.');
   for(let n=1;n<=7;n++)if(new Set(p.lessons.filter(e=>e.section===n).map(e=>e.pageRevision)).size>1)fail('Mixed lesson revisions.');
   for(const w of m.workbooks){
    if(!exact(w,['id','version','title','description','instructions','section','lesson','packageId','packageVersion','status','files'])||
     !uuid(w.id)||!pos(w.version)||!text(w.title,100)||!w.title||!text(w.description,300)||!text(w.instructions,1000)||
     !validTarget(w.section,w.lesson,t.mask)||w.packageId!==t.packageId||w.packageVersion!==t.packageVersion||w.status!=='published'||
     !w.files||typeof w.files!=='object'||Array.isArray(w.files)||!Object.hasOwn(w.files,'practice')||wb.has(w.id)||
     !Object.keys(w.files).every(k=>['practice','solution'].includes(k)&&file(w.files[k])))fail('Invalid assigned workbook.');
    wb.set(w.id,w);
   }
   for(const e of p.materials){
    if(!validTarget(e.section,e.lesson,t.mask))fail('Material outside approved sections.');
    if(e.type==='workbook'){
     const w=wb.get(e.id),f=w?.files[e.kind];
     if(!exact(e,['key','type','id','version','kind','section','lesson','title','filename','mime','bytes','sha256'])||
      !w||!f||e.key!=='workbook/'+w.id+'/'+w.version+'/'+e.kind||e.version!==w.version||e.section!==w.section||e.lesson!==w.lesson||e.title!==w.title||
      ['filename','mime','bytes','sha256'].some(k=>e[k]!==f[k]))fail('Invalid workbook item.');
    }else if(e.type==='image'){
     if(!exact(e,['key','type','id','contentId','version','revision','section','lesson','filename','mime','bytes','sha256','alt','caption'])||
      !uuid(e.id)||!uuid(e.contentId)||!pos(e.version)||!pos(e.revision)||e.key!=='image/'+e.id||
      typeof e.filename!=='string'||!/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,119}\.(png|jpg|jpeg)$/.test(e.filename)||
      e.mime!==(e.filename.endsWith('.png')?'image/png':'image/jpeg')||!pos(e.bytes)||e.bytes>1048576||
      !text(e.alt,200)||!e.alt||!text(e.caption,300))fail('Invalid saved raster.');
     const target=e.contentId+'/'+e.version;
     imageCounts.set(target,(imageCounts.get(target)??0)+1);if(imageCounts.get(target)>6)fail('Too many saved images.');
    }else fail('Unknown saved material.');
    add(e);
   }
   for(const w of wb.values())for(const kind of Object.keys(w.files))
    if(!keys.has('workbook/'+w.id+'/'+w.version+'/'+kind))fail('Incomplete workbook list.');
   const total=entries.reduce((n,e)=>n+e.bytes,0);
   if(total!==p.totalBytes||total>maxPack)fail('Saved pack exceeds candidate limit.');
   const proofs=new Map();
   for(const row of m.proofs){
    if(!exact(row,['key','token'])||proofs.has(row.key))fail('Invalid item proof.');
    const e=entries.find(e=>e.key===row.key),q=await signed(row.token,2048);
    if(!e||!exact(q,['schema','origin','leaseId','planSha256','key','bytes','sha256'])||
     q.schema!=='cp-excel-offline-item/2'||q.origin!==config.origin||q.leaseId!==t.leaseId||q.planSha256!==t.planSha256||
     q.key!==e.key||q.bytes!==e.bytes||q.sha256!==e.sha256)fail('Invalid item proof.');
    proofs.set(row.key,row.token);
   }
   const next=freeze({m,t,entries,proofs:Object.fromEntries(proofs)});
   checkClock(t,lastSeen);verifiedToken={...token};verified=next;
  }
  checkClock(verified.t,lastSeen);return verified;
 }
 function database(){
  dbPromise??=new Promise((resolve,reject)=>{
   const r=indexedDB.open(name,1);
   r.onupgradeneeded=()=>{r.result.createObjectStore('meta');r.result.createObjectStore('items');};
   r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('Close older saved-study tabs and retry.'));
   r.onsuccess=()=>{r.result.onversionchange=()=>{r.result.close();dbPromise=null;};resolve(r.result);};
  });return dbPromise;
 }
 async function transaction(stores,mode,work){
  const db=await database();return new Promise((resolve,reject)=>{
   const tx=db.transaction(stores,mode);let value,reason;
   tx.oncomplete=()=>resolve(value);tx.onerror=tx.onabort=()=>reject(reason??tx.error??Error('Saved storage transaction failed.'));
   const set=v=>value=v,abort=e=>{reason=e;try{tx.abort();}catch{}};
   try{work(tx,set,abort);}catch(e){abort(e);}
  });
 }
 const get=(store,key)=>transaction([store],'readonly',(tx,set)=>{const r=tx.objectStore(store).get(key);r.onsuccess=()=>set(r.result??null);});
 const selection=()=>get('meta',selectionKey);
 const owned=(owner,sha)=>JSON.stringify([owner,sha]);
 function replace(expected,next){
  return transaction(['meta'],'readwrite',(tx,set,abort)=>{
   const meta=tx.objectStore('meta'),r=meta.get(selectionKey);
   r.onsuccess=()=>{if((r.result?.generation??null)!==expected){abort(Error('Saved study changed in another tab.'));return;}
    if(next.phase!=='blocked'&&Date.now()<Math.max(r.result?.lastSeen??0,next.lastSeen??0)-60000){abort(Error('Device clock changed.'));return;}
    const value={...next,lastSeen:Math.max(r.result?.lastSeen??0,next.lastSeen??0,Date.now())};
    if(value.phase!=='blocked'&&Date.now()>=value.expiresAt){abort(Error('Saved permission expired.'));return;}
    meta.put(value,selectionKey);set(value);};
  });
 }
 function block(){
  return transaction(['meta'],'readwrite',(tx,set)=>{
   const meta=tx.objectStore('meta'),r=meta.get(selectionKey);
   r.onsuccess=()=>{const next={generation:crypto.randomUUID(),phase:'blocked',lastSeen:Math.max(r.result?.lastSeen??0,Date.now())};meta.put(next,selectionKey);set(next);};
  });
 }
 async function current(gen,phases){
  const s=await selection();
  if(!s||s.generation!==gen||!phases.includes(s.phase))fail('Saved study is locked or changed.');
  const v=await manifest(s.token,s.lastSeen);
  if(s.owner!==v.t.owner||s.leaseId!==v.t.leaseId||s.expiresAt!==v.t.expiresAt)fail('Saved account or permission changed.');
  return {s,...v};
 }
 function eligible(s,gen,v,phases){
  return !!s&&s.generation===gen&&phases.includes(s.phase)&&s.owner===v.t.owner&&s.leaseId===v.t.leaseId&&
   s.expiresAt===v.t.expiresAt&&s.token?.payload===v.token.payload&&s.token?.signature===v.token.signature&&
   Date.now()<s.expiresAt&&Date.now()>=s.lastSeen-60000&&Date.now()>=v.t.issuedAt-60000;
 }
 async function touch(gen,phases){
  const {s,t}=await current(gen,phases);
  return transaction(['meta'],'readwrite',(tx,set,abort)=>{
   const meta=tx.objectStore('meta'),r=meta.get(selectionKey);
   r.onsuccess=()=>{if(!eligible(r.result,gen,{t,token:s.token},phases)){abort(Error('Saved study changed or expired.'));return;}
    const next={...r.result,lastSeen:Math.max(r.result.lastSeen,Date.now())};meta.put(next,selectionKey);set(next);};
  });
 }
 function parseLesson(bytes,e){
  try{
   const p=JSON.parse(decoder.decode(bytes));
   const fields=['schema','section','lesson','pageRevision','html','hashes','records'];
   if(config.originalSync===true)fields.push('originalCatalog');
   if(!exact(p,fields)||p.schema!==(config.originalSync===true?2:1)||p.section!==e.section||p.lesson!==e.lesson||p.pageRevision!==e.pageRevision||
    typeof p.html!=='string'||!Array.isArray(p.hashes)||p.hashes.length>40||p.hashes.some(s=>typeof s!=='string'||!/^'sha256-[A-Za-z0-9+/]{43}='$/.test(s))||
    !Array.isArray(p.records)||p.records.length>120)return null;
   const ids=new Set();
   for(const v of p.records){
    if(!uuid(v?.id)||ids.has(v.id)||!pos(v.version)||!pos(v.revision)||v.status!=='published'||v.section!==e.section||v.lesson&&v.lesson!==e.lesson||!Array.isArray(v.blocks))return null;
    ids.add(v.id);
    for(const b of v.blocks)if(b?.kind==='question'&&(!exact(b,['kind','prompt','choices'])||!Array.isArray(b.choices)))return null;
   }
   if(config.originalSync===true){
    if(!Array.isArray(p.originalCatalog)||!p.originalCatalog.length||p.originalCatalog.length>100||
     p.originalCatalog.some(r=>!exact(r,['section','pageRevision','page','family','lesson','scenario','mode','views','targetDefinition','choiceCounts'])||
      r.section!==e.section||r.page!==e.lesson||r.pageRevision!==e.pageRevision||
      !['section1','f1','f2','table','decision','conditional','lookup','summary','pivot','chart','import','transform','combine','query','output'].includes(r.family)||
      !text(r.lesson,100)||!text(r.scenario,100)||!['guided','independent'].includes(r.mode)||!Array.isArray(r.views)||
      !r.views.includes('practice')||r.views.some(v=>!['study','practice','quiz','files','workbooks'].includes(v))||
      !Array.isArray(r.choiceCounts)||r.choiceCounts.length>12||r.choiceCounts.some(n=>!Number.isInteger(n)||n<2||n>3)))return null;
   }
   return p;
  }catch{return null;}
 }
 async function validBytes(e,bytes){
  if(!(bytes instanceof ArrayBuffer)||bytes.byteLength!==e.bytes||await digest(bytes)!==e.sha256)return false;
  return e.type!=='lesson'||!!parseLesson(bytes,e);
 }
 async function readItem(owner,e){
  const bytes=await get('items',owned(owner,e.sha256));
  return await validBytes(e,bytes)?bytes:null;
 }
 async function save(gen,e,input){
  const v=await current(gen,['partial','ready']);
  const target=v.entries.find(x=>x.key===e.key);
  if(!target||stable(target)!==stable(e)||!(input instanceof ArrayBuffer))fail('Saved item outside current selection.');
  const bytes=input.slice(0);
  if(!await validBytes(target,bytes))fail('Download integrity mismatch.');
  return transaction(['meta','items'],'readwrite',(tx,set,abort)=>{
   const meta=tx.objectStore('meta'),items=tx.objectStore('items'),r=meta.get(selectionKey);
   r.onsuccess=()=>{
    if(!eligible(r.result,gen,{t:v.t,token:v.s.token},['partial','ready'])){abort(Error('Saved study changed or expired.'));return;}
    const key=owned(v.t.owner,target.sha256),old=items.get(key),count=meta.get('retainedBytes');
    const finish=()=>{
     if(old.readyState!=='done'||count.readyState!=='done')return;
     const used=count.result??0,previous=old.result instanceof ArrayBuffer?old.result.byteLength:0;
     if(!Number.isSafeInteger(used)||used<previous||used-previous+bytes.byteLength>maxRetained){abort(Error('Saved storage retention limit reached. Existing files kept.'));return;}
     items.put(bytes,key);meta.put(used-previous+bytes.byteLength,'retainedBytes');set(true);
    };
    old.onsuccess=count.onsuccess=finish;
   };
  });
 }
 async function progress(gen,phases=['partial','ready','offline']){
  const v=await current(gen,phases);let bytes=0,count=0;
  for(const e of v.entries)if(await readItem(v.t.owner,e)){bytes+=e.bytes;count++;}
  await current(gen,phases);return {...v,bytes,count,total:v.m.plan.totalBytes,ready:count===v.entries.length};
 }
 // The same metadata transaction fences selection changes and pending writes.
 // Existing v2 packs, v1 storage, and the online original journal are untouched.
 const targetFields=['section','pageRevision','page','family','lesson','scenario','mode'];
 const rowKey=(owner,operationId)=>'original:'+owner+':'+operationId;
 const allRange=()=>IDBKeyRange.bound('original:','original:\uffff');
 const ownerRange=owner=>IDBKeyRange.bound('original:'+owner+':','original:'+owner+':\uffff');
 const same=(a,b)=>stable(a)===stable(b);
 const scopeOf=t=>({learnerId:t.owner,packageId:t.packageId,packageVersion:t.packageVersion});
 // Bounded, ordinary JSON only. Do not normalize away unsupported worksheet
 // inputs or execute accessors. The exact server validator remains authoritative.
 function cloneBounded(input){
  const seen=new Set();let count=0,units=0;
  function visit(v,depth){
   if(++count>5000||depth>20)fail('Offline operation is too complex.');
   if(typeof v==='string'){units+=v.length;if(units>32768)fail('Offline operation exceeds its bound.');return JSON.stringify(v);}
   if(v===null||typeof v==='boolean')return JSON.stringify(v);
   if(typeof v==='number'){if(!Number.isFinite(v)||Object.is(v,-0))fail('Unsupported worksheet number.');return JSON.stringify(v);}
   if(!v||typeof v!=='object'||seen.has(v))fail('Unsupported or cyclic worksheet input.');
   seen.add(v);
   const keys=Reflect.ownKeys(v);
   function field(k){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))fail('Unsupported worksheet field.');return visit(d.value,depth+1);}
   let out;
   if(Array.isArray(v)){
    if(Object.getPrototypeOf(v)!==Array.prototype||keys.length!==v.length+1||v.length>5000)fail('Unsupported worksheet array.');
    out='['+Array.from({length:v.length},(_,i)=>field(String(i))).join(',')+']';
   }else{
    if(Object.getPrototypeOf(v)!==Object.prototype||keys.some(k=>typeof k!=='string'||['__proto__','constructor','prototype'].includes(k)))fail('Unsupported worksheet object.');
    out='{'+keys.sort().map(k=>{units+=k.length;if(units>32768)fail('Offline operation exceeds its bound.');return JSON.stringify(k)+':'+field(k);}).join(',')+'}';
   }
   seen.delete(v);return out;
  }
  const json=visit(input,0);if(encoder.encode(json).length>32768)fail('Offline operation exceeds its bound. Export current inputs.');
  return JSON.parse(json);
 }
 function targetOf(row){return Object.fromEntries(targetFields.map(k=>[k,row[k]]));}
 async function originalPage(gen,key){
  if(config.originalSync!==true)fail('Original offline capture unavailable.');
  const v=await current(gen,['offline']),e=v.entries.find(x=>x.type==='lesson'&&x.key===key);
  if(!e)fail('Saved lesson not authorized.');
  const bytes=await readItem(v.t.owner,e),p=bytes&&parseLesson(bytes,e);
  if(!p||!Array.isArray(p.originalCatalog))fail('Verified original lesson unavailable.');
  return {v,e,p};
 }
 function rowValid(row){
  return !!row&&uuid(row.command?.operationId)&&Number.isSafeInteger(row.ordinal)&&row.ordinal>0&&
   ['pending','confirmed','conflict','resolved'].includes(row.state)&&['save','quiz'].includes(row.command?.op)&&
   uuid(row.command.scope?.learnerId)&&uuid(row.command.scope?.packageId)&&pos(row.command.scope?.packageVersion)&&
   (row.state!=='resolved'||resolutionValid(row));
 }
 // An explicit device decision. The resolved rows are retained unchanged
 // (command, ticket, proof, recovery copy) and remain in the export.
 function resolutionValid(row){
  const r=row.resolution;
  return row.command.op==='save'&&exact(r,['choice','by','revision','replacement'])&&['server','device'].includes(r.choice)&&uuid(r.by)&&
   Number.isSafeInteger(r.revision)&&r.revision>=0&&r.revision<2147483647&&(r.choice==='server'?r.replacement===null:uuid(r.replacement));
 }
 function matched(row,v){
  return same(row.command.scope,scopeOf(v.t))&&v.entries.some(e=>e.type==='lesson'&&e.section===row.command.target?.section&&e.lesson===row.command.target?.page&&e.pageRevision===row.command.target?.pageRevision);
 }
 function authorizedRows(gen,phases,work){
  return transaction(['meta'],'readonly',(tx,set,abort)=>{
   const meta=tx.objectStore('meta'),sel=meta.get(selectionKey);
   sel.onsuccess=()=>{
    if(!eligible(sel.result,gen,work,phases)){abort(Error('Saved study changed or expired.'));return;}
    const req=meta.getAll(ownerRange(work.t.owner));
    req.onsuccess=()=>{if(req.result.some(r=>!rowValid(r)||r.command.scope.learnerId!==work.t.owner)){abort(Error('Retained journal needs recovery review. Nothing removed.'));return;}set(req.result.sort((a,b)=>a.ordinal-b.ordinal));};
   };
  });
 }
 async function originalRows(gen,phases=['partial','ready','offline']){
  if(config.originalSync!==true)return [];
  const v=await current(gen,phases);
  return authorizedRows(gen,phases,{t:v.t,token:v.s.token});
 }
 async function captureOriginal(gen,key,input){
  const {v,e,p}=await originalPage(gen,key);
  const request=cloneBounded(input);
  if(!['save','quiz'].includes(request?.op)||!exact(request,request.op==='save'?['op','target','checkpoint']:['op','target','answers']))fail('Invalid offline operation.');
  const m=p.originalCatalog.find(r=>same(targetOf(r),request.target));
  if(!m)fail('Worksheet target changed.');
  if(request.op==='save'){
   const cp=request.checkpoint,s=cp?.selection;
   if(!exact(cp,['schema_version','kind','selection','state'])||cp.schema_version!==1||cp.kind!=='draft'||!exact(s,['lesson','scenario','mode','view','page','family','target'])||
    ['lesson','scenario','mode','page','family'].some(k=>s[k]!==m[k])||!m.views.includes(s.view)||!same(s.target,m.targetDefinition))fail('Worksheet checkpoint target mismatch.');
  }else if(!Array.isArray(request.answers)||!m.choiceCounts.length||request.answers.length!==m.choiceCounts.length||
   request.answers.some((a,i)=>a===null?m.family!=='query':!Number.isInteger(a)||a<0||a>=m.choiceCounts[i]))fail('Original quiz choices invalid.');
  const operationId=crypto.randomUUID(),scope=scopeOf(v.t);
  return transaction(['meta'],'readwrite',(tx,set,abort)=>{
   const meta=tx.objectStore('meta'),sel=meta.get(selectionKey);
   sel.onsuccess=()=>{
    if(!eligible(sel.result,gen,{t:v.t,token:v.s.token},['offline'])){abort(Error('Saved study changed or expired.'));return;}
    const req=meta.getAll(allRange());
    req.onsuccess=()=>{try{
     const rows=req.result;if(rows.some(r=>!rowValid(r)))fail('Retained journal needs recovery review. Nothing removed.');
     if(rows.length>=2000||rows.filter(r=>r.state!=='confirmed').length>=100)fail('Pending retention limit reached. Export current inputs; no earlier record was removed.');
     const previous=request.op==='save'?rows.filter(r=>r.command.op==='save'&&same(r.command.scope,scope)&&same(r.command.target,request.target)).sort((a,b)=>b.ordinal-a.ordinal)[0]:null;
     // No implicit rebase. Chain later device saves to the exact predecessor;
     // if it conflicts, later operations cannot leapfrog it on reconnect.
     // A device-resolved chain always has a later replacement row; a server
     // resolution adopts the recovered revision as the new explicit base.
     if(previous?.state==='resolved'&&previous.resolution.choice!=='server')fail('Worksheet recovery review incomplete. Nothing removed.');
     const adopted=previous?.state==='resolved';
     const expected=adopted?previous.resolution.revision:previous?previous.command.expectedRevision+1:0;
     if(request.op==='save'&&(!Number.isSafeInteger(expected)||expected>=2147483647))fail('Worksheet revision limit reached.');
     const command={op:request.op,scope,target:request.target,operationId,...(request.op==='save'?{expectedRevision:expected,checkpoint:request.checkpoint}:{answers:request.answers})};
     const ordinal=Math.max(0,...rows.map(r=>r.ordinal))+1;
     if(!Number.isSafeInteger(ordinal))fail('Offline journal sequence exhausted.');
     const row={ordinal,state:'pending',dependsOn:previous&&!adopted&&previous.state!=='confirmed'?previous.command.operationId:null,
      command,ticket:v.m.ticket,proof:v.proofs[e.key],queuedAt:Date.now(),receipt:null};
     const bytes=rows.reduce((n,r)=>n+encoder.encode(JSON.stringify(r)).length,0)+encoder.encode(JSON.stringify(row)).length;
     if(bytes>16*1024*1024)fail('Offline journal retention limit reached. No earlier record was removed.');
     meta.add(row,rowKey(scope.learnerId,operationId));set({operationId});
    }catch(e){abort(e);}};
   };
  });
 }
 async function loadOriginal(gen,key,input){
  const {v,p}=await originalPage(gen,key),q=cloneBounded(input);
  if(q?.op==='check'&&exact(q,['op']))return true;
  if(!q||!['load','resume'].includes(q.op)||!exact(q,q.op==='load'?['op','target']:['op','family']))fail('Invalid saved worksheet read.');
  const allowed=p.originalCatalog.filter(r=>q.op==='load'?same(targetOf(r),q.target):r.family===q.family);
  if(!allowed.length)fail('Saved worksheet target unavailable.');
  const rows=await originalRows(gen,['offline']);
  const row=rows.filter(r=>r.command.op==='save'&&matched(r,v)&&allowed.some(m=>same(targetOf(m),r.command.target))).at(-1);
  await current(gen,['offline']);
  if(row?.state==='resolved'&&row.resolution.choice==='server'){
   // The explicitly kept server copy is what this device now restores.
   const source=rows.find(r=>r.command.operationId===row.resolution.by),record=source?.recovery?.record;
   return record?{target:record.target,checkpoint:record.checkpoint,pending:false,recovered:true}:null;
  }
  return row?{target:row.command.target,checkpoint:row.command.checkpoint,pending:!['confirmed','resolved'].includes(row.state)}:null;
 }
 function receiptMatches(record,command){
  if(!record||!pos(record.seq)||record.operationId!==command.operationId||!same(record.scope,command.scope)||!same(record.target,command.target)||
   typeof record.recordedAt!=='string'||!Number.isFinite(Date.parse(record.recordedAt)))return false;
  const common=['seq','operationId','kind','scope','target','recordedAt'];
  if(command.op==='save')return exact(record,[...common,'revision','checkpoint'])&&record.kind==='worksheet'&&record.revision===command.expectedRevision+1&&same(record.checkpoint,command.checkpoint);
  return exact(record,[...common,'title','answers','correct','score','total'])&&record.kind==='quiz'&&typeof record.title==='string'&&record.title.length<=200&&
   same(record.answers,command.answers)&&Array.isArray(record.correct)&&record.correct.every(x=>typeof x==='boolean')&&record.total===command.answers.length&&
   record.correct.length===record.total&&record.score===record.correct.filter(Boolean).length;
 }
 async function acceptOriginal(gen,row,reply){
  const phases=['partial','ready'],v=await current(gen,phases);
  if(!rowValid(row)||row.state!=='pending'||!matched(row,v))fail('Account, package or original lesson changed. Pending operation retained.');
  let next;
  if(exact(reply,['state','value'])&&reply.state==='ok'&&exact(reply.value,['status','record'])&&['saved','duplicate'].includes(reply.value.status)&&receiptMatches(reply.value.record,row.command))
   next={...row,state:'confirmed',receipt:structuredClone(reply.value.record)};
  else if(reply?.state==='conflict'&&(exact(reply,['state'])||exact(reply,['state','revision'])&&Number.isInteger(reply.revision)&&reply.revision>=0&&reply.revision<=2147483647))
   next={...row,state:'conflict',conflictRevision:reply.revision??null};
  else fail('Receipt did not match the frozen operation. Pending work retained.');
  return transaction(['meta'],'readwrite',(tx,set,abort)=>{
   const meta=tx.objectStore('meta'),sel=meta.get(selectionKey);
   sel.onsuccess=()=>{
    if(!eligible(sel.result,gen,{t:v.t,token:v.s.token},phases)){abort(Error('Saved study changed or expired.'));return;}
    const key=rowKey(v.t.owner,row.command.operationId),req=meta.getAll(allRange());
    req.onsuccess=()=>{try{
     const rows=req.result,old=rows.find(r=>r.command?.operationId===row.command.operationId&&r.command.scope.learnerId===v.t.owner);
     if(!old||!same(old,row))fail('Pending operation changed in another tab. Nothing removed.');
     const bytes=rows.reduce((n,r)=>n+encoder.encode(JSON.stringify(r)).length,0)-encoder.encode(JSON.stringify(old)).length+encoder.encode(JSON.stringify(next)).length;
     if(bytes>16*1024*1024)fail('Receipt retention limit reached. Retry after recovery review; pending work kept.');
     meta.put(next,key);set(next);
    }catch(e){abort(e);}};
   };
  });
 }
 // Explicit recovery of an existing server worksheet revision for a retained
 // revision conflict, then an explicit device decision. Nothing is removed:
 // the conflicting chain is marked resolved and kept for export. Keeping the
 // device copy queues one new save of the newest device checkpoint at the
 // recovered revision; the server CAS still refuses it if the server moved.
 function recoverable(row){return rowValid(row)&&row.state==='conflict'&&row.command.op==='save'&&Number.isSafeInteger(row.conflictRevision);}
 async function catalogRow(v,target){
  const e=v.entries.find(x=>x.type==='lesson'&&x.section===target.section&&x.lesson===target.page&&x.pageRevision===target.pageRevision);
  const bytes=e&&await readItem(v.t.owner,e),p=bytes&&parseLesson(bytes,e);
  const m=p&&Array.isArray(p.originalCatalog)?p.originalCatalog.find(r=>same(targetOf(r),target)):null;
  if(!m)fail('Saved lesson changed. Device copy retained; export it for review.');
  return {e,m};
 }
 function recoveredRecord(value,row,m){
  if(!exact(value,['revision','record'])||!Number.isSafeInteger(value.revision)||value.revision<0||value.revision>=2147483647)return false;
  if(value.revision===0)return value.record===null;
  const r=value.record,cp=r?.checkpoint,s=cp?.selection;
  if(!exact(r,['seq','operationId','kind','scope','target','recordedAt','revision','checkpoint'])||!pos(r.seq)||!uuid(r.operationId)||r.kind!=='worksheet'||
   r.revision!==value.revision||!same(r.scope,row.command.scope)||!same(r.target,row.command.target)||typeof r.recordedAt!=='string'||!Number.isFinite(Date.parse(r.recordedAt)))return false;
  if(!exact(cp,['schema_version','kind','selection','state'])||cp.schema_version!==1||cp.kind!=='draft'||!exact(s,['lesson','scenario','mode','view','page','family','target'])||
   ['lesson','scenario','mode','page','family'].some(k=>s[k]!==m[k])||!m.views.includes(s.view)||!same(s.target,m.targetDefinition))return false;
  return same(cloneBounded(cp),cp);
 }
 function updateRows(gen,phases,v,work){
  return transaction(['meta'],'readwrite',(tx,set,abort)=>{
   const meta=tx.objectStore('meta'),sel=meta.get(selectionKey);
   sel.onsuccess=()=>{
    if(!eligible(sel.result,gen,{t:v.t,token:v.s.token},phases)){abort(Error('Saved study changed or expired.'));return;}
    const req=meta.getAll(allRange());
    req.onsuccess=()=>{try{
     const rows=req.result;if(rows.some(r=>!rowValid(r)))fail('Retained journal needs recovery review. Nothing removed.');
     const writes=work(rows);
     const changed=new Map(writes.map(r=>[r.command.operationId,r]));
     const bytes=rows.reduce((n,r)=>n+encoder.encode(JSON.stringify(changed.get(r.command.operationId)??r)).length,0)+
      writes.filter(r=>!rows.some(x=>x.command.operationId===r.command.operationId)).reduce((n,r)=>n+encoder.encode(JSON.stringify(r)).length,0);
     if(bytes>16*1024*1024)fail('Offline journal retention limit reached. Nothing removed; export current rows.');
     for(const r of writes)meta.put(r,rowKey(r.command.scope.learnerId,r.command.operationId));
     set(writes);
    }catch(e){abort(e);}};
   };
  });
 }
 async function recordRecovery(gen,row,reply){
  if(config.originalRecovery!==true)fail('Worksheet recovery unavailable.');
  const phases=['partial','ready'],v=await current(gen,phases);
  if(!recoverable(row)||!matched(row,v))fail('Account, package or original lesson changed. Conflict retained.');
  const {m}=await catalogRow(v,row.command.target);
  if(!exact(reply,['state','value'])||reply.state!=='ok'||!recoveredRecord(reply.value,row,m))fail('Server worksheet copy did not match this conflict. Nothing changed.');
  const recovery={revision:reply.value.revision,record:structuredClone(reply.value.record),fetchedAt:Date.now()};
  const [next]=await updateRows(gen,phases,v,rows=>{
   const old=rows.find(r=>r.command.operationId===row.command.operationId&&r.command.scope.learnerId===v.t.owner);
   if(!old||old.state!=='conflict'||!same(old.command,row.command))fail('Conflict changed in another tab. Nothing removed.');
   return [{...old,recovery}];
  });
  return next;
 }
 async function resolveOriginal(gen,row,choice){
  if(config.originalRecovery!==true)fail('Worksheet recovery unavailable.');
  if(!['server','device'].includes(choice))fail('Choose which worksheet copy to keep.');
  const phases=['partial','ready'],v=await current(gen,phases);
  if(!recoverable(row)||!matched(row,v))fail('Account, package or original lesson changed. Conflict retained.');
  const {e,m}=await catalogRow(v,row.command.target),proof=v.proofs[e.key];
  if(!proof)fail('Saved lesson proof unavailable. Check permission and updates.');
  const operationId=crypto.randomUUID();
  const writes=await updateRows(gen,phases,v,rows=>{
   const old=rows.find(r=>r.command.operationId===row.command.operationId&&r.command.scope.learnerId===v.t.owner);
   const r=old?.recovery;
   if(!old||old.state!=='conflict'||!same(old.command,row.command)||!exact(r,['revision','record','fetchedAt'])||!recoveredRecord({revision:r.revision,record:r.record},old,m))
    fail('Get the current server copy before choosing. Nothing changed.');
   // Every unconfirmed save of this exact target is behind the conflict.
   const chain=rows.filter(x=>x.command.op==='save'&&['pending','conflict'].includes(x.state)&&same(x.command.scope,old.command.scope)&&same(x.command.target,old.command.target))
    .sort((a,b)=>a.ordinal-b.ordinal);
   if(chain[0]?.command.operationId!==old.command.operationId||chain.filter(x=>x.state==='conflict').length!==1)fail('Worksheet chain changed. Nothing removed.');
   const resolution={choice,by:old.command.operationId,revision:r.revision,replacement:choice==='device'?operationId:null};
   const resolved=chain.map(x=>({...x,state:'resolved',resolution}));
   if(choice==='server')return resolved;
   const latest=chain.at(-1),ordinal=Math.max(0,...rows.map(x=>x.ordinal))+1;
   if(!Number.isSafeInteger(ordinal))fail('Offline journal sequence exhausted.');
   if(rows.length>=2000)fail('Retention limit reached. Export current rows; nothing removed.');
   const command={op:'save',scope:old.command.scope,target:old.command.target,operationId,expectedRevision:r.revision,checkpoint:latest.command.checkpoint};
   return [...resolved,{ordinal,state:'pending',dependsOn:null,command,ticket:v.m.ticket,proof,queuedAt:Date.now(),receipt:null,replaces:old.command.operationId}];
  });
  return {choice,resolved:writes.filter(x=>x.state==='resolved').length,operationId:choice==='device'?operationId:null};
 }
 // Independent authored outbox, in the same generation-fenced metadata store.
 const supplementKey=(owner,id)=>'supplement:'+owner+':'+id;
 const supplementRange=owner=>IDBKeyRange.bound('supplement:'+(owner?owner+':':''),'supplement:'+(owner?owner+':':'')+'\uffff');
 function validSupplement(q){
  const e=q?.event,s=q?.scope;
  if(!exact(q,['scope','event'])||!exact(s,['learnerId','packageId','packageVersion'])||!uuid(s.learnerId)||!uuid(s.packageId)||!pos(s.packageVersion)||
   !exact(e,['op','eventId','kind','section','lesson','pageRevision','contentId','contentVersion','answers'])||e.op!=='record'||!uuid(e.eventId)||
   !validTarget(e.section,e.lesson,127)||!e.lesson||!hex(e.pageRevision)||!Array.isArray(e.answers)||e.answers.length>12||
   e.answers.some(n=>!Number.isInteger(n)||n<0||n>5))return false;
  if(e.kind==='reading')return e.contentId===''&&e.contentVersion===0&&!e.answers.length;
  return uuid(e.contentId)&&pos(e.contentVersion)&&(e.kind==='material'&&!e.answers.length||e.kind==='quiz'&&e.answers.length>0);
 }
 function validSupplementRow(r){return !!r&&validSupplement(r.command)&&pos(r.ordinal)&&['pending','confirmed','conflict'].includes(r.state);}
 function supplementMatched(r,v){const e=r.command.event;return same(r.command.scope,scopeOf(v.t))&&v.entries.some(x=>x.type==='lesson'&&x.section===e.section&&x.lesson===e.lesson&&x.pageRevision===e.pageRevision);}
 function supplementReceipt(r,q){
  const e=q.event;
  return exact(r,['seq','eventId','kind','section','lesson','pageRevision','packageId','packageVersion','contentId','contentVersion','title','answers','correct','score','total','recordedAt'])&&
   pos(r.seq)&&r.packageId===q.scope.packageId&&r.packageVersion===q.scope.packageVersion&&
   ['eventId','kind','section','lesson','pageRevision','contentId','contentVersion'].every(k=>r[k]===e[k])&&same(r.answers,e.answers)&&
   typeof r.title==='string'&&r.title.length<=200&&Array.isArray(r.correct)&&r.correct.length===e.answers.length&&r.correct.every(x=>typeof x==='boolean')&&
   r.total===e.answers.length&&r.score===r.correct.filter(Boolean).length&&typeof r.recordedAt==='string'&&Number.isFinite(Date.parse(r.recordedAt));
 }
 async function supplementalRows(gen,phases=['partial','ready','offline']){
  if(config.supplementalSync!==true)return [];
  const v=await current(gen,phases);
  return transaction(['meta'],'readonly',(tx,set,abort)=>{
   const meta=tx.objectStore('meta'),sel=meta.get(selectionKey);
   sel.onsuccess=()=>{
    if(!eligible(sel.result,gen,{t:v.t,token:v.s.token},phases)){abort(Error('Saved study changed or expired.'));return;}
    const req=meta.getAll(supplementRange(v.t.owner));
    req.onsuccess=()=>{if(req.result.some(r=>!validSupplementRow(r)||r.command.scope.learnerId!==v.t.owner)){abort(Error('Authored journal needs recovery review. Nothing removed.'));return;}set(req.result.sort((a,b)=>a.ordinal-b.ordinal));};
   };
  });
 }
 async function captureSupplemental(gen,key,input){
  if(config.supplementalSync!==true)fail('Authored offline capture unavailable.');
  const {v,e,p}=await originalPage(gen,key),q=cloneBounded(input);
  if(!exact(q,['kind','contentId','contentVersion','answers']))fail('Invalid authored event.');
  const event={op:'record',eventId:crypto.randomUUID(),section:e.section,lesson:e.lesson,pageRevision:e.pageRevision,...q};
  const command={scope:scopeOf(v.t),event};
  if(!validSupplement(command))fail('Invalid authored event.');
  if(event.kind!=='reading'){
   const record=p.records.find(r=>r.id===event.contentId&&r.version===event.contentVersion);
   if(!record||record.packageId&&(record.packageId!==v.t.packageId||record.packageVersion!==v.t.packageVersion))fail('Saved material not authorized.');
   if(event.kind==='material'&&!['explanation','example','dataset','guided','assignment'].includes(record.kind))fail('Not an eligible material.');
   if(event.kind==='quiz'){
    const questions=record.blocks.filter(b=>b.kind==='question');
    if(record.kind!=='quiz'||event.answers.length!==questions.length||event.answers.some((a,i)=>a>=questions[i].choices.length))fail('Choose the required answers first.');
   }
  }
  return transaction(['meta'],'readwrite',(tx,set,abort)=>{
   const meta=tx.objectStore('meta'),sel=meta.get(selectionKey);
   sel.onsuccess=()=>{
    if(!eligible(sel.result,gen,{t:v.t,token:v.s.token},['offline'])){abort(Error('Saved study changed or expired.'));return;}
    const req=meta.getAll(supplementRange());
    req.onsuccess=()=>{try{
     const rows=req.result;if(rows.some(r=>!validSupplementRow(r)))fail('Authored journal needs recovery review.');
     if(rows.length>=2000||rows.filter(r=>r.state!=='confirmed').length>=100)fail('Authored retention limit reached. No records removed.');
     const ordinal=Math.max(0,...rows.map(r=>r.ordinal))+1;if(!pos(ordinal))fail('Authored journal sequence exhausted.');
     const row={ordinal,state:'pending',command,ticket:v.m.ticket,proof:v.proofs[e.key],queuedAt:Date.now(),receipt:null};
     if(rows.reduce((n,r)=>n+encoder.encode(JSON.stringify(r)).length,0)+encoder.encode(JSON.stringify(row)).length>4*1024*1024)fail('Authored retention byte limit reached.');
     meta.add(row,supplementKey(v.t.owner,event.eventId));set({eventId:event.eventId});
    }catch(e){abort(e);}};
   };
  });
 }
 async function acceptSupplemental(gen,row,reply){
  if(config.supplementalSync!==true)fail('Authored offline sync unavailable.');
  const phases=['partial','ready'],v=await current(gen,phases);
  if(!validSupplementRow(row)||row.state!=='pending'||!supplementMatched(row,v))fail('Account, package or lesson changed. Pending event retained.');
  let next;
  if(exact(reply,['state','value'])&&reply.state==='ok'&&supplementReceipt(reply.value,row.command))next={...row,state:'confirmed',receipt:structuredClone(reply.value)};
  else if(exact(reply,['state'])&&reply.state==='conflict')next={...row,state:'conflict'};
  else fail('Authored receipt did not match. Pending event retained.');
  return transaction(['meta'],'readwrite',(tx,set,abort)=>{
   const meta=tx.objectStore('meta'),sel=meta.get(selectionKey);
   sel.onsuccess=()=>{
    if(!eligible(sel.result,gen,{t:v.t,token:v.s.token},phases)){abort(Error('Saved study changed or expired.'));return;}
    const req=meta.getAll(supplementRange());
    req.onsuccess=()=>{try{
     const rows=req.result,key=supplementKey(v.t.owner,row.command.event.eventId),old=rows.find(r=>r.command?.scope?.learnerId===v.t.owner&&r.command.event.eventId===row.command.event.eventId);
     if(!old||!same(old,row))fail('Authored event changed in another tab. Nothing removed.');
     if(rows.reduce((n,r)=>n+encoder.encode(JSON.stringify(r)).length,0)-encoder.encode(JSON.stringify(old)).length+encoder.encode(JSON.stringify(next)).length>4*1024*1024)fail('Authored receipt retention limit reached.');
     meta.put(next,key);set(next);
    }catch(e){abort(e);}};
   };
  });
 }
 return Object.freeze({name,hex,uuid,digest,manifest,selection,replace,block,current,touch,parseLesson,readItem,save,progress,
  captureSupplemental,supplementalRows,acceptSupplemental,supplementalSync:config.supplementalSync===true,
  captureOriginal,loadOriginal,originalRows,acceptOriginal,originalSync:config.originalSync===true,
  recordRecovery,resolveOriginal,originalRecovery:config.originalRecovery===true});
})({"jwk":{"kty":"EC","crv":"P-256","x":"YEPkDLmMTJjwLeDlQIzW8ui-1WE-OlQy9Nk4AHDKF_U","y":"L6H7xUTWgfV9zxsM3G9OaOfbdC_DAuJCztPpU1XSZMc"},"origin":"https://celeritas7.github.io","pages":[["Section_1_Study.html"],["Section_2_Study.html"],["Section_3_Study.html"],["Section_4_Study.html"],["Section_5_Study.html","Section_5_Conditional_Formatting.html","Section_5_Lookups.html"],["Section_6_Study.html","Section_6_PivotTables.html","Section_6_Charts.html"],["Section_7_Study.html","Section_7_Transform.html","Section_7_Combine.html","Section_7_Refresh.html"]],"originalSync":true,"supplementalSync":true,"originalRecovery":true}),{"origin":"https://celeritas7.github.io","cache":"cp-restricted-saved-shell-v2-d629391eb20ec54fb333dca8d6654d28","publicFiles":{"/Commonplace/step4-device-review/":"a63a5d8e02a39685d9db7fee20a0d4aa53b0eb17c43a79f0a10a648f5d1dd903","/Commonplace/step4-device-review/app.js":"89bd466889bdf109f877af8aefe7615261657192cf46b07373bfd7261ced331b","/Commonplace/step4-device-review/manifest.webmanifest":"e213855bf2692e1aeaeb7f83e1f77e82bcea31dbe2e2cc5f5e46f5f48ca95396","/Commonplace/step4-device-review/icon.svg":"0707de35cf909b80e82acbb9d4740c56b01a70ca17cbd1cd3139c1de494fb832","/Commonplace/step4-device-review/controls.html":"f9d7dda76a5e7705d30b9e1d81457cea1ee0690f7be91d3e01544294b24cf99a","/Commonplace/step4-device-review/controls.js":"493167743daad0a833ee50935cd434c0fc01a15e2adcf52d51a25124e4f8ae42"}});