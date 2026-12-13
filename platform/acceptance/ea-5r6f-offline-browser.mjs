// Dedicated restricted learner PWA. Its worker caches only public shell
// bytes; signed private lesson packets and pending events live in a separate
// IndexedDB. Nothing here reads the owner's existing offline storage.
import {createHash} from 'node:crypto';
import {pages} from './ea-5r2-section-runtime.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
const htmlType='text/html; charset=utf-8',jsType='text/javascript; charset=utf-8';
const prefix='/saved-study/';
const shell='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="apple-mobile-web-app-capable" content="yes"><link rel="manifest" href="/saved-study/manifest.webmanifest"><title>Saved Excel Study · Commonplace</title><style>:root{font:16px system-ui;color:#18332d;background:#f4f6f2}*{box-sizing:border-box}body{margin:0}main{max-width:950px;margin:auto;padding:20px}h1{font:32px Georgia,serif}section{background:#fffef9;border:1px solid #d7d9ca;border-radius:12px;padding:16px;margin:14px 0;min-width:0;overflow-wrap:anywhere}button,select{font:inherit;min-height:44px;max-width:100%;padding:10px 12px;border:1px solid #397052;border-radius:8px;background:white;color:#18583c}button{margin:4px 4px 4px 0;cursor:pointer}button:disabled{opacity:.55}a{color:#18583c}progress{width:100%;height:16px}iframe{display:block;width:100%;height:76vh;border:1px solid #c9dacd;border-radius:9px;background:white}select{width:100%}fieldset{min-width:0;border:1px solid #c9dacd;border-radius:8px;margin:10px 0}label{display:block;margin:8px 0;overflow-wrap:anywhere}p{line-height:1.5}[hidden]{display:none!important}</style><script src="/saved-study/shared.js" defer></script><script src="/saved-study/app.js" defer></script></head><body><main><a href="/excel/index.html">Online Excel Study</a><h1>Saved Excel Study</h1><p>COMMONPLACE · Assigned learning materials</p><section><h2>Study offline</h2><p id="status" role="status">Checking saved study…</p><progress id="progress" value="0" max="1"></progress><p id="size">No verified download yet.</p><p id="expiry"></p><button id="download" type="button">Study offline / Resume download</button><button id="pause" type="button" disabled>Pause download</button><button id="open" type="button" disabled>Open saved study</button><button id="refresh" type="button">Check permission and updates</button><button id="lock" type="button">Lock saved study</button></section><section><h2>Learning progress</h2><p id="pending">No current learner selected.</p><button id="sync" type="button" disabled>Sync pending progress</button><p>Quiz responses are saved locally and graded by the server only after synchronization. Existing worksheet engines remain usable in the open lesson; their transient worksheet state is not yet persisted.</p></section><section id="reader" hidden><h2 id="pack-name">Saved lessons</h2><label for="lesson">Choose lesson</label><select id="lesson"></select><div id="frame"></div><div id="actions"></div><p id="study-status" role="status"></p></section><p>Use the same browser or Home Screen installation you prepared online. Saved bytes remain on this device when access is locked or expired. Do not clear website data.</p></main></body></html>';
const icon='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><rect width="192" height="192" rx="32" fill="#18583c"/><path d="M48 44h96v104H48z" fill="#fffef9"/><path d="M60 66h72M60 88h72M60 110h72M84 54v82M108 54v82" stroke="#18583c" stroke-width="4"/><path d="m61 118 21-33 21 33m-42-33 21 33 21-33" stroke="#18583c" stroke-width="5" fill="none"/></svg>';
function sharedRuntime(config){
 'use strict';
 const origin=config.origin,pages=config.pages,encoder=new TextEncoder();
 const name='commonplace-restricted-learner-offline-v1',metaKey='selection';
 const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s),uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(s);
 const exact=(x,k)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
 const pos=x=>Number.isSafeInteger(x)&&x>0&&x<=2147483647;
 const fail=message=>{throw Error(message);};
 const digest=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof value==='string'?encoder.encode(value):value)),n=>n.toString(16).padStart(2,'0')).join('');
 const decode=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
 let keyPromise,dbPromise;
 async function signed(token,max){
  if(!exact(token,['payload','signature'])||typeof token.payload!=='string'||encoder.encode(token.payload).length>max||
   typeof token.signature!=='string'||!/^[A-Za-z0-9_-]{86}$/.test(token.signature))fail('Invalid saved permission.');
  keyPromise??=crypto.subtle.importKey('jwk',config.jwk,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
  if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},await keyPromise,decode(token.signature),encoder.encode(token.payload)))fail('Invalid saved permission signature.');
  return JSON.parse(token.payload);
 }
 async function manifest(token,lastSeen=0,allowExpired=false){
  const m=await signed(token,65536),t=await signed(m.ticket,1024),now=Date.now();
  if(!exact(m,['schema','ticket','packageTitle','items','totalBytes'])||m.schema!=='cp-excel-offline-manifest/1'||
   !exact(t,['schema','origin','leaseId','owner','packageId','packageVersion','mask','issuedAt','expiresAt'])||t.schema!=='cp-excel-offline-ticket/1'||t.origin!==origin||
   !uuid(t.leaseId)||!uuid(t.owner)||!uuid(t.packageId)||!pos(t.packageVersion)||!Number.isInteger(t.mask)||t.mask<1||t.mask>127||
   !Number.isSafeInteger(t.issuedAt)||!Number.isSafeInteger(t.expiresAt)||t.expiresAt<=t.issuedAt||t.expiresAt-t.issuedAt>168*3600000||
   now<t.issuedAt-300000||now<lastSeen-60000||(!allowExpired&&now>=t.expiresAt))fail('Saved permission expired or device clock changed. Connect to renew.');
  if(typeof m.packageTitle!=='string'||m.packageTitle.length>100||!Array.isArray(m.items)||!m.items.length||m.items.length>14)fail('Invalid saved lesson list.');
  const names=new Set(),expected=pages.flatMap((group,i)=>t.mask&(1<<i)?group.map(file=>(i+1)+'/'+file):[]);
  let total=0;
  for(const e of m.items){
   if(!exact(e,['section','lesson','pageRevision','bytes','sha256'])||!Number.isInteger(e.section)||e.section<1||e.section>7||
    !(t.mask&(1<<(e.section-1)))||!pages[e.section-1].includes(e.lesson)||!hex(e.pageRevision)||!hex(e.sha256)||
    !pos(e.bytes)||e.bytes>2*1024*1024||names.has(e.section+'/'+e.lesson))fail('Invalid saved lesson entry.');
   names.add(e.section+'/'+e.lesson);total+=e.bytes;
  }
  if(expected.length!==names.size||expected.some(x=>!names.has(x))||total!==m.totalBytes||total>24*1024*1024)fail('Incomplete or oversized saved pack.');
  return {m,t};
 }
 function database(){
  dbPromise??=new Promise((resolve,reject)=>{
   const r=indexedDB.open(name,1);
   r.onupgradeneeded=()=>{for(const n of ['meta','items','outbox'])r.result.createObjectStore(n);};
   r.onsuccess=()=>{r.result.onversionchange=()=>r.result.close();resolve(r.result);};
   r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('Close older saved-study tabs and retry.'));
  });return dbPromise;
 }
 async function transaction(stores,mode,work){
  const db=await database();
  return new Promise((resolve,reject)=>{
   const tx=db.transaction(stores,mode);let result,reason;
   tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(reason??tx.error);tx.onabort=()=>reject(reason??tx.error??Error('Saved storage transaction failed.'));
   const set=v=>result=v,abort=e=>{reason=e;tx.abort();};
   try{work(tx,set,abort);}catch(e){abort(e);}
  });
 }
 const get=(store,key)=>transaction([store],'readonly',(tx,set)=>{const q=tx.objectStore(store).get(key);q.onsuccess=()=>set(q.result??null);});
 const selection=()=>get('meta',metaKey);
 const owned=(owner,sha)=>JSON.stringify([owner,sha]);
 function replaceSelection(expected,next){
  return transaction(['meta'],'readwrite',(tx,set,abort)=>{
   const s=tx.objectStore('meta'),r=s.get(metaKey);
   r.onsuccess=()=>{if((r.result?.generation??null)!==expected){abort(Error('Saved study changed in another tab. Reopen.'));return;}s.put(next,metaKey);set(next);};
  });
 }
 async function block(){
  return transaction(['meta'],'readwrite',(tx,set)=>{
   const s=tx.objectStore('meta'),r=s.get(metaKey);
   r.onsuccess=()=>{const next={...(r.result??{}),generation:crypto.randomUUID(),phase:'blocked',lastSeen:Math.max(r.result?.lastSeen??0,Date.now())};s.put(next,metaKey);set(next);};
  });
 }
 async function current(gen,phases){
  const s=await selection();
  if(!s||s.generation!==gen||!phases.includes(s.phase))fail('Saved study is locked or changed.');
  const v=await manifest(s.token,s.lastSeen);
  if(v.t.owner!==s.owner)fail('Saved account changed.');
  return {s,...v};
 }
 function touch(gen,phase){
  return transaction(['meta'],'readwrite',(tx,set,abort)=>{
   const s=tx.objectStore('meta'),r=s.get(metaKey);
   r.onsuccess=()=>{const old=r.result;if(!old||old.generation!==gen||old.phase!==phase){abort(Error('Saved study changed.'));return;}
    const next={...old,lastSeen:Math.max(old.lastSeen,Date.now())};s.put(next,metaKey);set(next);};
  });
 }
 async function packet(owner,e){
  const bytes=await get('items',owned(owner,e.sha256));
  if(!(bytes instanceof ArrayBuffer)||bytes.byteLength!==e.bytes||await digest(bytes)!==e.sha256)return null;
  try{
   const p=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
   if(!exact(p,['schema','section','lesson','pageRevision','html','hashes','records'])||p.schema!==1||p.section!==e.section||p.lesson!==e.lesson||
    p.pageRevision!==e.pageRevision||typeof p.html!=='string'||!Array.isArray(p.hashes)||p.hashes.length>40||
    p.hashes.some(s=>typeof s!=='string'||!/^'sha256-[A-Za-z0-9+/]{43}='$/.test(s))||!Array.isArray(p.records)||p.records.length>120)return null;
   // The packet was signed indirectly by its exact byte digest. Defensive
   // checks also refuse any answer key that escaped the server projection.
   for(const v of p.records){
    if(!uuid(v?.id)||!pos(v.version)||v.status!=='published'||v.section!==e.section||v.lesson&&v.lesson!==e.lesson||!Array.isArray(v.blocks))return null;
    for(const b of v.blocks)if(b.kind==='question'&&(!exact(b,['kind','prompt','choices'])||!Array.isArray(b.choices)))return null;
   }
   return p;
  }catch{return null;}
 }
 function savePacket(gen,owner,e,bytes){
  return transaction(['meta','items'],'readwrite',(tx,set,abort)=>{
   const r=tx.objectStore('meta').get(metaKey);
   r.onsuccess=()=>{if(r.result?.generation!==gen||r.result?.owner!==owner||!['partial','ready'].includes(r.result?.phase)){abort(Error('Saved study changed.'));return;}
    tx.objectStore('items').put(bytes,owned(owner,e.sha256));set(true);};
  });
 }
 async function progress(gen,phases=['partial','ready','offline']){
  const {s,m,t}=await current(gen,phases);let bytes=0,count=0;
  for(const e of m.items)if(await packet(t.owner,e)){bytes+=e.bytes;count++;}
  await current(gen,phases);return {s,m,t,bytes,count,total:m.totalBytes,ready:count===m.items.length};
 }
 const outbox=owner=>transaction(['outbox'],'readonly',(tx,set)=>{
  const r=tx.objectStore('outbox').getAll();r.onsuccess=()=>set(r.result.filter(v=>v.owner===owner).sort((a,b)=>a.savedAt-b.savedAt));
 });
 function enqueue(gen,t,m,event){
  return transaction(['meta','outbox'],'readwrite',(tx,set,abort)=>{
   const meta=tx.objectStore('meta'),s=meta.get(metaKey);
   s.onsuccess=()=>{
    if(s.result?.generation!==gen||s.result?.owner!==t.owner||s.result?.phase!=='offline'||s.result?.token?.payload!==m.tokenPayload||
     Date.now()>=t.expiresAt||Date.now()<s.result.lastSeen-60000){abort(Error('Saved permission changed or expired.'));return;}
    const box=tx.objectStore('outbox'),count=box.getAll();
    count.onsuccess=()=>{
     if(count.result.filter(v=>v.owner===t.owner).length>=2000){abort(Error('Local progress retention limit reached. No records removed. Review with your administrator.'));return;}
     box.add({owner:t.owner,packageId:t.packageId,packageVersion:t.packageVersion,ticket:m.ticket,event,savedAt:Date.now(),receipt:null},owned(t.owner,event.eventId));set(true);
    };
   };
  });
 }
 function acknowledge(gen,owner,eventId,receipt){
  return transaction(['meta','outbox'],'readwrite',(tx,set,abort)=>{
   const m=tx.objectStore('meta').get(metaKey);
   m.onsuccess=()=>{if(m.result?.generation!==gen||m.result?.owner!==owner){abort(Error('Account changed; retry later.'));return;}
    const box=tx.objectStore('outbox'),key=owned(owner,eventId),r=box.get(key);
    r.onsuccess=()=>{if(!r.result){abort(Error('Pending record missing.'));return;}box.put({...r.result,receipt},key);set(true);};};
  });
 }
 globalThis.CPRestrictedOffline=Object.freeze({origin,config,hex,uuid,digest,manifest,selection,replaceSelection,block,current,touch,packet,savePacket,progress,outbox,enqueue,acknowledge});
}
function appRuntime(){
 'use strict';
 const C=globalThis.CPRestrictedOffline,$=id=>document.getElementById(id);
 const status=$('status'),size=$('size'),bar=$('progress'),expiry=$('expiry'),reader=$('reader'),lesson=$('lesson'),actions=$('actions'),frame=$('frame'),pending=$('pending'),studyStatus=$('study-status');
 const download=$('download'),pause=$('pause'),open=$('open'),refresh=$('refresh'),lock=$('lock'),sync=$('sync');
 let generation=null,context=null,active=null,controller=null,work=0,busy=false,workerReady=false,tabEpoch=0;
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
 const button=(text,fn)=>{const b=el('button',text);b.type='button';b.onclick=fn;return b;};
 const title=f=>f.replace(/\.html$/,'').replaceAll('_',' ');
 const format=n=>n>=1024*1024?(n/1024/1024).toFixed(2)+' MiB':(n/1024).toFixed(1)+' KiB';
 const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('cp-restricted-saved-study-v1'):null;
 function announce(){channel?.postMessage('selection-changed');}
 function closeReader(){tabEpoch++;active=null;reader.hidden=true;frame.replaceChildren();actions.replaceChildren();lesson.replaceChildren();studyStatus.textContent='';}
 function controls(p){
  download.disabled=busy||!navigator.onLine||!workerReady;pause.disabled=!controller;
  refresh.disabled=busy||!navigator.onLine;open.disabled=busy||navigator.onLine||!workerReady||!p?.ready;
  sync.disabled=busy||!navigator.onLine||!generation;lock.disabled=false;
 }
 async function count(owner){const rows=await C.outbox(owner),n=rows.filter(r=>!r.receipt).length;
  pending.textContent=n+' pending · '+(rows.length-n)+' synchronized record(s) retained on this device.';return rows;}
 function show(p){
  bar.max=Math.max(1,p.total);bar.value=p.bytes;
  size.textContent=p.count+' / '+p.m.items.length+' lessons · '+format(p.bytes)+' / '+format(p.total)+' · '+format(p.total-p.bytes)+' remaining';
  expiry.textContent='Permission expires '+new Date(p.t.expiresAt).toLocaleString()+' · '+p.m.packageTitle+' v'+p.t.packageVersion;
  status.textContent=p.ready?'Ready offline':p.bytes?'Download paused or incomplete. Completed lessons are kept.':'Assigned pack ready to download.';
  controls(p);
 }
 async function currentStatus(){
  const s=await C.selection();generation=s?.generation??null;
  if(!s||!['ready','partial','offline'].includes(s.phase)){
   status.textContent='Saved study locked. Connect and check permission.';size.textContent='Stored lessons and pending work have not been deleted.';expiry.textContent='';bar.value=0;controls(null);return null;
  }
  try{
   const p=await C.progress(generation);
   if(p.s.phase==='offline'&&!active){
    const next={...p.s,generation:crypto.randomUUID(),phase:p.ready?'ready':'partial'};
    await C.replaceSelection(generation,next);generation=next.generation;
   }
   show(p);if(active&&active.generation!==generation)closeReader();await count(p.t.owner);return p;
  }catch(e){status.textContent=e.message;size.textContent='Saved files and progress are retained.';bar.value=0;expiry.textContent='';controls(null);closeReader();return null;}
 }
 async function json(path,options={}){
  const response=await fetch(path,{credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(20000),...options});
  if(!response.ok||response.redirected)throw Error('Online permission could not be verified. Saved bytes are kept.');
  const value=await response.json();return value;
 }
 async function onlineSession(){
  if(!navigator.onLine)throw Error('Connect to check current permission.');
  const x=await json('/ea/session/check');
  if(x.state!=='ready'||x.role!=='learner'||!C.hex(x.context))throw Error('Sign in to your approved account.');
  return x.context;
 }
 async function renew(w){
  closeReader();const blocked=await C.block();announce();generation=blocked.generation;controls(null);
  status.textContent='Checking your current assignments and package…';
  context=await onlineSession();
  const value=await json('/learner/offline/manifest',{method:'POST',headers:{'Content-Type':'application/json','X-CP-Learner-Context':context},body:'{}'});
  if(value.state!=='ok'||w!==work)throw Error('Permission check interrupted.');
  const v=await C.manifest(value.value);
  const next={generation:crypto.randomUUID(),phase:'partial',owner:v.t.owner,token:value.value,lastSeen:Date.now()};
  await C.replaceSelection(blocked.generation,next);generation=next.generation;announce();
  let p=await C.progress(generation);
  if(p.ready){await C.replaceSelection(generation,{...p.s,phase:'ready'});p=await C.progress(generation);}
  show(p);await count(p.t.owner);return p;
 }
 async function readBytes(response,expected){
  const length=response.headers.get('content-length');
  if(!response.ok||response.redirected||length!==null&&!response.headers.get('content-encoding')&&Number(length)!==expected||!response.body)throw Error('Lesson download refused.');
  const reader=response.body.getReader(),bytes=new Uint8Array(expected);let offset=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;if(offset+value.byteLength>expected){await reader.cancel();throw Error('Lesson size changed.');}bytes.set(value,offset);offset+=value.byteLength;}}
  finally{reader.releaseLock();}
  if(offset!==expected)throw Error('Lesson download incomplete.');return bytes.buffer;
 }
 async function doDownload(w,p){
  if(!workerReady)throw Error('Saved-study shell is not ready. Reopen this page online.');
  controller=new AbortController();controls(p);
  try{
   for(const e of p.m.items){
    if(w!==work||controller.signal.aborted)throw Error('Download paused. Completed lessons are kept.');
    await C.current(generation,['partial','ready']);
    if(!await C.packet(p.t.owner,e)){
     status.textContent='Downloading '+title(e.lesson)+'…';
     const transfer=new AbortController(),stop=()=>transfer.abort(),timer=setTimeout(stop,30000);
     controller.signal.addEventListener('abort',stop,{once:true});
     if(controller.signal.aborted)stop();
     let bytes;
     try{
      const response=await fetch('/learner/offline/lesson/section-'+e.section+'/'+e.lesson,{credentials:'same-origin',cache:'no-store',redirect:'error',headers:{'X-CP-Learner-Context':context},signal:transfer.signal});
      bytes=await readBytes(response,e.bytes);
     }catch(e){if(controller?.signal.aborted||transfer.signal.aborted)throw Error('Download paused or interrupted. Completed lessons are kept.');throw e;}
     finally{clearTimeout(timer);controller?.signal.removeEventListener('abort',stop);}
     if(await C.digest(bytes)!==e.sha256)throw Error('Material changed during download. Check updates and resume.');
     if(w!==work||controller.signal.aborted)throw Error('Download paused.');
     await C.savePacket(generation,p.t.owner,e,bytes);
     if(!await C.packet(p.t.owner,e))throw Error('Lesson integrity verification failed.');
    }
    const result=await C.progress(generation);show(result);controls(result);
   }
   // Revalidate after the last byte. A permission change during a transfer
   // cannot mark a stale manifest ready on this online client.
   const fresh=await renew(w);
   if(!fresh.ready)throw Error('Assignments changed. Resume to complete the new pack.');
   status.textContent='Ready offline';
  }finally{controller=null;}
 }
 async function syncRows(w,p){
  if(!navigator.onLine||!context)return;
  const rows=await count(p.t.owner);let deferred=0;
  for(const row of rows.filter(r=>!r.receipt&&r.packageId===p.t.packageId&&r.packageVersion===p.t.packageVersion)){
   if(w!==work||!navigator.onLine)return;
   try{
    const v=await json('/learner/offline/sync',{method:'POST',headers:{'Content-Type':'application/json','X-CP-Learner-Context':context},body:JSON.stringify({ticket:row.ticket,event:row.event})});
    if(v.state!=='ok'||v.value?.eventId!==row.event.eventId||v.value.packageId!==row.packageId||v.value.packageVersion!==row.packageVersion)throw Error();
    if(w!==work)return;
    await C.acknowledge(generation,p.t.owner,row.event.eventId,v.value);
   }catch{deferred++;}
  }
  await count(p.t.owner);if(deferred)pending.textContent+=' '+deferred+' record(s) could not be confirmed; retained for review.';
 }
 async function onlineAction(mode){
  if(busy||!navigator.onLine)return;busy=true;const w=++work;let error=null;controls(null);
  try{
   const p=await renew(w);
   if(mode==='download')await doDownload(w,p);
   const v=await C.progress(generation);await syncRows(w,v);
  }catch(e){error=e.message||'Download or permission check interrupted.';}
  finally{if(w===work){busy=false;controller=null;await currentStatus().catch(()=>controls(null));if(error)status.textContent=error;}}
 }
 async function localLock(){
  ++work;busy=false;controller?.abort();controller=null;context=null;closeReader();
  const next=await C.block();generation=next.generation;announce();await currentStatus();
 }
 async function grantFrame(gen,sha){
  const worker=navigator.serviceWorker.controller;
  if(!worker)throw Error('Saved-study worker is not ready.');
  return new Promise((resolve,reject)=>{
   const port=new MessageChannel(),timer=setTimeout(()=>{port.port1.close();reject(Error('Saved lesson could not be opened. Choose it again.'));},8000);
   port.port1.onmessage=e=>{clearTimeout(timer);port.port1.close();const grant=e.data?.grant;
    if(typeof grant!=='string'||!/^[a-f0-9-]{36}$/.test(grant))reject(Error('Saved lesson access denied.'));else resolve(grant);};
   worker.postMessage({op:'view',generation:gen,sha},[port.port2]);
  });
 }
 async function renderLesson(){
  const a=active,viewEpoch=++tabEpoch;if(!a||navigator.onLine)return;
  frame.replaceChildren();actions.replaceChildren();studyStatus.textContent='';
  try{
   const {s,m,t}=await C.current(a.generation,['offline']),entry=m.items.find(e=>e.sha256===lesson.value);
   if(!entry)throw Error('Lesson not assigned.');
   const p=await C.packet(t.owner,entry);
   if(!p)throw Error('Lesson missing or damaged. Reconnect and resume download.');
   await C.current(a.generation,['offline']);
   if(active!==a||tabEpoch!==viewEpoch||navigator.onLine)return;
   const grant=await grantFrame(a.generation,entry.sha256);
   if(active!==a||tabEpoch!==viewEpoch||navigator.onLine)return;
   // Do not give the pending navigation an opaque origin via the element's
   // sandbox attribute: browsers can bypass same-origin service workers for
   // those navigations. The worker applies the mandatory CSP sandbox on the
   // response BEFORE the lesson document or any script can execute.
   // A missed worker interception reaches only the server's denial route.
   await C.current(a.generation,['offline']);
   if(active!==a||tabEpoch!==viewEpoch||navigator.onLine)return;
   const iframe=el('iframe');iframe.title=title(entry.lesson);iframe.referrerPolicy='no-referrer';
   iframe.src='/saved-study/view/'+grant+'/'+entry.sha256+'.html';frame.append(iframe);
   function record(kind,v,answers){
    return async b=>{
     b.disabled=true;
     try{
      if(active!==a||tabEpoch!==viewEpoch||navigator.onLine)throw Error('Open the current saved lesson again.');
      const fresh=await C.current(a.generation,['offline']);
      if(fresh.t.owner!==t.owner||fresh.t.leaseId!==t.leaseId)throw Error('Permission changed.');
      const event={op:'record',eventId:crypto.randomUUID(),kind,section:entry.section,lesson:entry.lesson,pageRevision:entry.pageRevision,contentId:v?.id??'',contentVersion:v?.version??0,answers:answers()};
      if(active!==a||tabEpoch!==viewEpoch||navigator.onLine)throw Error('Saved lesson changed.');
      await C.enqueue(a.generation,t,{ticket:m.ticket,tokenPayload:s.token.payload},event);
      studyStatus.textContent=kind==='quiz'?'Responses saved on this device. Score pending online grading.':'Progress saved on this device. Pending synchronization.';
      await count(t.owner);
     }catch(e){studyStatus.textContent=e.message||'Progress was not saved.';}
     finally{b.disabled=false;}
    };
   }
   function addButton(target,label,fn){const b=button(label,()=>void fn(b));target.append(b);}
   actions.append(el('h3','Save your progress'));
   addButton(actions,'Mark lesson as read',record('reading',null,()=>[]));
   for(const v of p.records){
    if(v.kind==='quiz'){
     const box=el('section');box.append(el('h3',v.title+' · v'+v.version));
     const questions=v.blocks.filter(b=>b.kind==='question'),groups=[];
     questions.forEach((q,i)=>{
      const field=el('fieldset');field.append(el('legend',q.prompt));const inputs=[];
      q.choices.forEach((choice,j)=>{const label=el('label'),input=el('input');input.type='radio';input.name='q-'+v.id+'-'+i;input.value=String(j);label.append(input,document.createTextNode(' '+choice));field.append(label);inputs.push(input);});groups.push(inputs);box.append(field);
     });
     addButton(box,'Save quiz responses',record('quiz',v,()=>groups.map(g=>{const selected=g.find(input=>input.checked);if(!selected)throw Error('Answer every question first.');return Number(selected.value);})));actions.append(box);
    }else if(['explanation','example','dataset','guided','assignment'].includes(v.kind)){
     const box=el('div');box.append(el('p',v.title+' · v'+v.version));addButton(box,'Mark material complete',record('material',v,()=>[]));actions.append(box);
    }
   }
  }catch(e){frame.replaceChildren();actions.replaceChildren();studyStatus.textContent=e.message;}
 }
 async function openSaved(){
  if(busy||navigator.onLine||!workerReady)return;
  closeReader();
  try{
   const p=await C.progress(generation,['ready','offline']);
   if(!p.ready)throw Error('Saved pack is incomplete. Reconnect and resume.');
   const next={...p.s,generation:crypto.randomUUID(),phase:'offline',lastSeen:Math.max(p.s.lastSeen,Date.now())};
   await C.replaceSelection(generation,next);generation=next.generation;announce();
   active={generation,owner:p.t.owner,leaseId:p.t.leaseId};reader.hidden=false;
   $('pack-name').textContent=p.m.packageTitle+' · v'+p.t.packageVersion;
   for(const e of p.m.items){const opt=el('option','Section '+e.section+' · '+title(e.lesson));opt.value=e.sha256;lesson.append(opt);}
   show(p);await renderLesson();
  }catch(e){closeReader();status.textContent=e.message;}
 }
 lesson.onchange=()=>void renderLesson();download.onclick=()=>void onlineAction('download');refresh.onclick=()=>void onlineAction('refresh');
 pause.onclick=()=>controller?.abort();open.onclick=()=>void openSaved();lock.onclick=()=>void localLock();sync.onclick=()=>void onlineAction('sync');
 channel&&(channel.onmessage=async()=>{const s=await C.selection();if(s?.generation!==generation){++work;busy=false;controller?.abort();controller=null;context=null;closeReader();await currentStatus();}});
 window.addEventListener('online',()=>{closeReader();++work;busy=false;controller?.abort();controller=null;void onlineAction('refresh');});
 window.addEventListener('offline',()=>{controller?.abort();if(!busy)void currentStatus();});
 window.addEventListener('pagehide',()=>{closeReader();controller?.abort();});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')closeReader();else if(navigator.onLine&&!busy)void onlineAction('refresh');else if(!busy)void currentStatus();});
 setInterval(async()=>{
  if(!active)return;
  try{if(navigator.onLine)throw Error('Reconnect to online study.');await C.current(active.generation,['offline']);await C.touch(active.generation,'offline');}
  catch(e){closeReader();status.textContent=e.message;open.disabled=true;}
 },1000);
 async function boot(){
  controls(null);
  try{
   if(!('serviceWorker' in navigator))throw Error('This browser does not support offline study.');
   if(navigator.onLine){await navigator.serviceWorker.register('/saved-study/sw.js',{scope:'/saved-study/',updateViaCache:'none'});}
   await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('Saved-study shell is not ready. Connect and reopen.')),15000))]);
   if(!navigator.serviceWorker.controller)await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Reload once to finish offline setup.')),10000);const changed=()=>{clearTimeout(timer);resolve();};navigator.serviceWorker.addEventListener('controllerchange',changed,{once:true});if(navigator.serviceWorker.controller){navigator.serviceWorker.removeEventListener('controllerchange',changed);changed();}});
   workerReady=!!navigator.serviceWorker.controller;
   if(navigator.onLine){try{await navigator.storage?.persist?.();}catch{}await onlineAction('refresh');}
   else await currentStatus();
  }catch(e){status.textContent=e.message;controls(null);}
 }
 void boot();
}
function workerRuntime(config){
 'use strict';
 const C=globalThis.CPRestrictedOffline,cacheName=config.cache,origin=config.origin,publicFiles=config.publicFiles;
 const deny=()=>new Response('Saved lesson unavailable. Reopen saved study or reconnect.',{status:403,headers:{'Cache-Control':'no-store','Content-Type':'text/plain; charset=utf-8','Content-Security-Policy':"default-src 'none'; frame-ancestors 'self'"}});
 async function verifyPublic(path,response){
  if(!response||!response.ok||response.redirected)throw Error('Missing saved-study shell asset');
  const bytes=await response.clone().arrayBuffer();if(await C.digest(bytes)!==publicFiles[path])throw Error('Saved-study shell integrity mismatch');
  return response;
 }
 self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(cacheName);
  for(const path of Object.keys(publicFiles)){const response=await fetch(path,{cache:'reload',credentials:'omit',redirect:'error'});await verifyPublic(path,response);await cache.put(path,response);}
  await self.skipWaiting();
 })()));
 self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
 // Navigation fetch events may have an empty clientId. Issue a short-lived
 // single-use frame grant via a message from the exact controlled reader,
 // rather than trusting a navigation URL or an absent initiating client ID.
 const grants=new Map();
 self.addEventListener('message',event=>{
  if(event.data?.op!=='view'||!event.ports[0])return;
  event.waitUntil((async()=>{
   const port=event.ports[0];
   try{
    const source=event.source;
    if(!source||typeof source.url!=='string'||new URL(source.url).origin!==origin||new URL(source.url).pathname!=='/saved-study/'||!C.hex(event.data.sha))throw Error();
    const {s,m,t}=await C.current(event.data.generation,['offline']);
    const entry=m.items.find(e=>e.sha256===event.data.sha);
    if(!entry||!await C.packet(t.owner,entry))throw Error();
    await C.current(s.generation,['offline']);
    const now=Date.now();
    for(const [key,g] of grants)if(g.until<=now)grants.delete(key);
    if(grants.size>=32)throw Error();
    const grant=crypto.randomUUID();
    grants.set(grant,{generation:s.generation,sha:entry.sha256,until:now+30000});
    port.postMessage({grant});
   }catch{port.postMessage({denied:true});}
  })());
 });
 async function serve(event,path){
  try{
   if(Object.hasOwn(publicFiles,path)){
    const cache=await caches.open(cacheName);return await verifyPublic(path,await cache.match(path));
   }
   const view=/^\/saved-study\/view\/([a-f0-9-]{36})\/([a-f0-9]{64})\.html$/.exec(path);
   // The private frame is never a top-level navigation or network fallback.
   if(!view||!['iframe','frame'].includes(event.request.destination)||event.request.mode!=='navigate')return deny();
   const grant=grants.get(view[1]);grants.delete(view[1]);
   if(!grant||grant.sha!==view[2]||grant.until<=Date.now())return deny();
   const {s,m,t}=await C.current(grant.generation,['offline']),entry=m.items.find(e=>e.sha256===view[2]);
   if(!entry)return deny();
   const p=await C.packet(t.owner,entry);if(!p)return deny();
   await C.current(s.generation,['offline']);await C.touch(s.generation,'offline');
   return new Response(p.html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff',
    // Sandbox on the response (never a permissive same-origin lesson).
    // Explicit parent origin avoids opaque-origin interpretation of 'self'.
    'Content-Security-Policy':"default-src 'none'; script-src "+p.hashes.join(' ')+"; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors "+origin+"; sandbox allow-scripts allow-downloads"}});
  }catch{return deny();}
 }
 self.addEventListener('fetch',event=>{
  const u=new URL(event.request.url);
  if(u.origin!==origin||!u.pathname.startsWith('/saved-study/'))return;
  if(event.request.method!=='GET'||u.search||u.hash){event.respondWith(deny());return;}
  event.respondWith(serve(event,u.pathname));
 });
}
function lockRuntime(){
 // The account page and each native authentication submit retire the saved
 // selection, never delete bytes or work. If storage is unavailable, primary
 // online authentication remains usable; this is not a device DRM boundary.
 function block(){
  return new Promise(resolve=>{
   let settled=false;const finish=()=>{if(!settled){settled=true;clearTimeout(timer);resolve();}};
   const timer=setTimeout(finish,1500);
   try{const r=indexedDB.open('commonplace-restricted-learner-offline-v1',1);
    r.onupgradeneeded=()=>{for(const n of ['meta','items','outbox'])r.result.createObjectStore(n);};
    r.onerror=r.onblocked=finish;
    r.onsuccess=()=>{const db=r.result,tx=db.transaction(['meta'],'readwrite'),store=tx.objectStore('meta'),q=store.get('selection');
     q.onsuccess=()=>{store.put({...(q.result??{}),phase:'blocked',generation:crypto.randomUUID(),lastSeen:Math.max(q.result?.lastSeen??0,Date.now())},'selection');};
     tx.oncomplete=()=>{db.close();if(typeof BroadcastChannel==='function'){const c=new BroadcastChannel('cp-restricted-saved-study-v1');c.postMessage('selection-changed');c.close();}finish();};
     tx.onabort=()=>{db.close();finish();};};
   }catch{finish();}
  });
 }
 void block();
 let replay=false,pending=false;
 document.addEventListener('submit',e=>{
  if(replay||e.defaultPrevented||!(e.target instanceof HTMLFormElement))return;
  const form=e.target,path=new URL(form.action,location.href);
  if(path.origin!==location.origin||!['/auth/learner/start','/auth/admin/start','/learner/logout','/admin/logout'].includes(path.pathname))return;
  e.preventDefault();e.stopImmediatePropagation();if(pending)return;pending=true;
  const submitter=e.submitter;
  void block().then(()=>{
   pending=false;if(!form.isConnected)return;replay=true;
   try{if(typeof form.requestSubmit==='function')form.requestSubmit(submitter??undefined);else HTMLFormElement.prototype.submit.call(form);}
   finally{replay=false;}
  });
 },true);
}
export function makeOfflinePublicAssets(jwk,origin){
 const config={jwk,origin,pages},assets=new Map();
 const add=(path,body,type)=>assets.set(path,{body,type});
 add(prefix,shell,htmlType);
 add(prefix+'shared.js','('+sharedRuntime.toString()+')('+JSON.stringify(config)+');',jsType);
 add(prefix+'app.js','('+appRuntime.toString()+')();',jsType);
 add(prefix+'manifest.webmanifest',JSON.stringify({id:prefix,name:'Commonplace Saved Excel Study',short_name:'Saved Excel',start_url:prefix,scope:prefix,display:'standalone',background_color:'#f4f6f2',theme_color:'#18583c',icons:[{src:prefix+'icon.svg',sizes:'any',type:'image/svg+xml',purpose:'any'}]}),'application/manifest+json; charset=utf-8');
 add(prefix+'icon.svg',icon,'image/svg+xml; charset=utf-8');
 const publicFiles=Object.fromEntries([...assets].map(([path,v])=>[path,hash(v.body)]));
 const cache='cp-restricted-saved-shell-v1-'+hash(JSON.stringify(publicFiles)).slice(0,32);
 add(prefix+'sw.js',"importScripts('/saved-study/shared.js');\n("+workerRuntime.toString()+')('+JSON.stringify({origin,cache,publicFiles})+');',jsType);
 add(prefix+'lock.js','('+lockRuntime.toString()+')();',jsType);
 return assets;
}
export function offlinePublicResponse(asset){
 return new Response(asset.body,{headers:{'Content-Type':asset.type,'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY',
  'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; worker-src 'self'; manifest-src 'self'; frame-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"}});
}
