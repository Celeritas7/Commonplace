// Synthetic saved-study v2 shell. Cache public shell bytes only; private
// items stay in the separately scoped, hash-checked v2 IndexedDB.
import {createHash} from 'node:crypto';
import {pages} from './ea-5r2-section-runtime.mjs';
import {offlineV2Client} from './ea-5r7-offline-v2-client.mjs';

const prefix='/saved-study-v2/',sha=b=>createHash('sha256').update(b).digest('hex');
const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="apple-mobile-web-app-capable" content="yes"><link rel="manifest" href="/saved-study-v2/manifest.webmanifest"><title>Saved Excel Study · Commonplace</title><style>:root{font:16px system-ui;color:#18332d;background:#f4f6f2}*{box-sizing:border-box}body{margin:0}main{max-width:950px;margin:auto;padding:16px}h1{font:30px Georgia,serif}section{background:#fffef9;border:1px solid #d7d9ca;border-radius:12px;padding:16px;margin:14px 0;min-width:0;overflow-wrap:anywhere}button,select{font:inherit;min-height:44px;max-width:100%;padding:10px 12px;border:1px solid #397052;border-radius:8px;background:white;color:#18583c}button{margin:4px 4px 4px 0;cursor:pointer}button:disabled{opacity:.55}a{color:#18583c}progress,select{width:100%}iframe{display:block;width:100%;height:76vh;border:1px solid #c9dacd;border-radius:9px;background:white}p{line-height:1.5}[hidden]{display:none!important}</style><script src="/saved-study-v2/app.js" defer></script></head><body><main><a href="/excel/index.html">Online Excel Study</a><h1>Saved Excel Study</h1><p>COMMONPLACE · Assigned learning materials · Review only</p><section><h2>Study offline</h2><p id="status" role="status">Checking saved study…</p><progress id="progress" value="0" max="1"></progress><p id="size">No verified download yet.</p><p id="expiry"></p><button id="download" type="button" disabled>Study offline / Resume download</button><button id="pause" type="button" disabled>Pause download</button><button id="open" type="button" disabled>Open saved study</button><button id="refresh" type="button" disabled>Check permission and updates</button><button id="lock" type="button">Lock saved study</button></section><section id="original-progress" hidden><h2>Saved learning progress</h2><p id="original-count">No current learner selected.</p><button id="original-sync" type="button" disabled>Sync pending worksheets and quizzes</button><button id="original-export" type="button" disabled>Export retained original learning</button><p id="original-sync-status" role="status"></p><div id="original-recovery" hidden></div></section><section id="supplement-progress" hidden><h2>Additional learning progress</h2><p id="supplement-count">No current learner selected.</p><button id="supplement-sync" type="button" disabled>Sync additional learning progress</button><button id="supplement-export" type="button" disabled>Export retained additional learning</button><p id="supplement-sync-status" role="status"></p></section><section id="reader" hidden><h2 id="pack-name">Saved lessons</h2><label for="lesson">Choose lesson</label><select id="lesson"></select><div id="frame"></div><div id="workbooks"></div><div id="supplements"></div><p id="study-status" role="status"></p></section><p>Use the same browser or Home Screen installation. Completed files remain on this device after locking. Do not clear website data. <span id="original-note">This review does not yet persist offline original worksheet edits or quiz attempts.</span></p></main></body></html>';
const icon='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><rect width="192" height="192" rx="32" fill="#18583c"/><path d="M48 44h96v104H48z" fill="#fffef9"/><path d="M60 66h72M60 88h72M60 110h72M84 54v82M108 54v82" stroke="#18583c" stroke-width="4"/><path d="m61 118 21-33 21 33m-42-33 21 33 21-33" stroke="#18583c" stroke-width="5" fill="none"/></svg>';

function appRuntime(C){
 'use strict';
 const $=id=>document.getElementById(id),status=$('status'),size=$('size'),expiry=$('expiry'),bar=$('progress'),reader=$('reader'),frame=$('frame'),lesson=$('lesson'),books=$('workbooks'),study=$('study-status');
 const download=$('download'),pause=$('pause'),open=$('open'),refresh=$('refresh'),lock=$('lock');
 const supplements=$('supplements'),supplementSync=$('supplement-sync'),supplementExport=$('supplement-export'),supplementCount=$('supplement-count'),supplementStatus=$('supplement-sync-status');
 $('supplement-progress').hidden=!C.supplementalSync;
 const sync=$('original-sync'),exportRows=$('original-export'),count=$('original-count'),syncStatus=$('original-sync-status'),recovery=$('original-recovery');
 $('original-progress').hidden=!C.originalSync;
 if(C.originalSync)$('original-note').textContent='Original worksheets and quiz attempts can be saved explicitly on this device. Reconnect to synchronize. '+(C.supplementalSync?'Additional authored reading, materials and quiz responses can also be saved.':'Authored supplemental progress is not yet captured in this review.');
 const chan=typeof BroadcastChannel==='function'?new BroadcastChannel('cp-restricted-saved-study-v2'):null;
 let work=0,gen=null,active=null,busy=false,workerReady=false,controller=null,context=null,viewEpoch=0,urls=[];
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
 const button=(text,fn)=>{const n=el('button',text);n.type='button';n.onclick=fn;return n;};
 const title=f=>f.replace(/\.html$/,'').replaceAll('_',' ');
 const format=n=>n>=1048576?(n/1048576).toFixed(2)+' MiB':(n/1024).toFixed(1)+' KiB';
 function announce(){chan?.postMessage('selection-changed');}
 function closeReader(){viewEpoch++;active=null;reader.hidden=true;frame.replaceChildren();books.replaceChildren();supplements.replaceChildren();lesson.replaceChildren();study.textContent='';for(const url of urls)URL.revokeObjectURL(url);urls=[];}
 function controls(p){
  download.disabled=busy||!navigator.onLine||!workerReady;pause.disabled=!controller;
  refresh.disabled=busy||!navigator.onLine||!workerReady;open.disabled=busy||navigator.onLine||!workerReady||!p?.ready||!['ready','offline'].includes(p.s.phase);lock.disabled=false;
  sync.disabled=!C.originalSync||busy||!navigator.onLine||!workerReady||!p;exportRows.disabled=!C.originalSync||busy||!p;
  supplementSync.disabled=!C.supplementalSync||busy||!navigator.onLine||!workerReady||!p;supplementExport.disabled=!C.supplementalSync||busy||!p;
  if(!p){count.textContent='No current learner selected.';supplementCount.textContent='No current learner selected.';}
 }
 function show(p){
  bar.max=Math.max(1,p.total);bar.value=p.bytes;
  size.textContent=p.count+' / '+p.entries.length+' items · '+format(p.bytes)+' / '+format(p.total)+' · '+format(p.total-p.bytes)+' remaining';
  expiry.textContent='Permission expires '+new Date(p.t.expiresAt).toLocaleString()+' · '+p.m.packageTitle+' v'+p.t.packageVersion;
  status.textContent=p.ready?(['ready','offline'].includes(p.s.phase)?'Ready offline':'All bytes present. Check current permission before opening.'):p.bytes?'Download paused or incomplete. Completed items are kept.':'Assigned pack ready to download.';
  controls(p);
 }
 async function currentStatus(){
  const s=await C.selection();gen=s?.generation??null;
  try{
   if(!s||!['partial','ready','offline'].includes(s.phase))throw Error('Saved study locked. Connect and check permission.');
   const p=await C.progress(gen);
   show(p);await refreshJournal(p.s.generation);await refreshSupplemental(p.s.generation);return p;
  }catch(e){closeReader();status.textContent=e.message;size.textContent='Stored files and existing learning records are retained.';expiry.textContent='';bar.value=0;controls(null);return null;}
 }
 async function readResponse(response,max,conflict=false){
  if((!response.ok&&!(conflict&&response.status===409))||response.redirected||!response.body)throw Error('Online permission or download refused. Existing files kept.');
  const r=response.body.getReader(),chunks=[];let n=0;
  try{for(;;){const {done,value}=await r.read();if(done)break;n+=value.byteLength;if(n>max){await r.cancel();throw Error('Response exceeds saved-study limit.');}chunks.push(value);}}
  finally{r.releaseLock();}
  const out=new Uint8Array(n);let offset=0;for(const b of chunks){out.set(b,offset);offset+=b.length;}return out.buffer;
 }
 async function json(path,options={}){
  const response=await fetch(path,{credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(30000),...options});
  if(!/^application\/json(?:;|$)/i.test(response.headers.get('content-type')??''))throw Error('Online permission unavailable.');
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await readResponse(response,2*1024*1024)));
 }
 async function renew(w){
  closeReader();const blocked=await C.block();gen=blocked.generation;announce();controls(null);
  status.textContent='Checking current assignments and package…';
  const session=await json('/ea/session/check');
  if(session.state!=='ready'||session.role!=='learner'||!C.hex(session.context)||w!==work)throw Error('Sign in to your approved account.');
  context=session.context;
  const value=await json('/learner/offline/v2/manifest',{method:'POST',headers:{'Content-Type':'application/json','X-CP-Learner-Context':context},body:'{}'});
  if(value.state!=='ok'||w!==work)throw Error('Permission check interrupted.');
  const v=await C.manifest(value.value,blocked.lastSeen);
  if(w!==work)throw Error('Permission check interrupted.');
  const next={generation:crypto.randomUUID(),phase:'partial',owner:v.t.owner,leaseId:v.t.leaseId,expiresAt:v.t.expiresAt,token:value.value,lastSeen:Math.max(blocked.lastSeen,Date.now())};
  await C.replace(blocked.generation,next);gen=next.generation;announce();
  let p=await C.progress(gen);
  if(p.ready){await C.replace(gen,{...p.s,phase:'ready'});p=await C.progress(gen);}
  if(w!==work)throw Error('Saved study changed.');
  show(p);await refreshJournal(p.s.generation);await refreshSupplemental(p.s.generation);return p;
 }
 async function doDownload(w,p){
  if(!workerReady)throw Error('Saved-study shell unavailable.');
  const own=new AbortController();controller=own;controls(p);
  try{
   for(const e of p.entries){
    if(w!==work||own.signal.aborted)throw Error('Download paused. Completed items are kept.');
    const current=await C.current(gen,['partial','ready']);
    if(current.t.leaseId!==p.t.leaseId)throw Error('Permission changed.');
    if(!await C.readItem(p.t.owner,e)){
     status.textContent='Downloading '+(e.type==='lesson'?title(e.lesson):e.filename)+'…';
     const transfer=new AbortController(),stop=()=>transfer.abort(),timer=setTimeout(stop,30000);
     own.signal.addEventListener('abort',stop,{once:true});if(own.signal.aborted)stop();
     let bytes;
     try{
      const response=await fetch('/learner/offline/v2/item',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',signal:transfer.signal,
       headers:{'Content-Type':'application/json','X-CP-Learner-Context':context},body:JSON.stringify({ticket:p.m.ticket,proof:p.proofs[e.key]})});
      if(response.status===401||response.status===403||response.status===409){
       if(w===work){await C.block();announce();}
       throw Error('Permission or material changed. Connect and check updates.');
      }
      if(response.headers.get('content-type')!=='application/octet-stream')throw Error('Private download refused.');
      bytes=await readResponse(response,e.bytes);
      if(bytes.byteLength!==e.bytes)throw Error('Download incomplete.');
     }finally{clearTimeout(timer);own.signal.removeEventListener('abort',stop);}
     if(w!==work||own.signal.aborted)throw Error('Download paused.');
     await C.save(gen,e,bytes);
    }
    const next=await C.progress(gen);if(w!==work)throw Error('Saved study changed.');show(next);
   }
   if(w!==work||own.signal.aborted)throw Error('Download paused.');
   const fresh=await renew(w);
   if(!fresh.ready)throw Error('Assignments changed. Resume to complete the new pack.');
  }catch(e){if(own.signal.aborted)throw Error('Download paused or interrupted. Completed items are kept.');throw e;}
  finally{if(controller===own)controller=null;}
 }
 async function refreshJournal(g){
  if(!C.originalSync)return;
  try{
   const rows=await C.originalRows(g);if(g!==gen)return;
   const pending=rows.filter(r=>r.state==='pending').length,conflicts=rows.filter(r=>r.state==='conflict').length,confirmed=rows.filter(r=>r.state==='confirmed').length;
   const resolved=rows.filter(r=>r.state==='resolved').length;
   count.textContent=pending+' pending · '+conflicts+' need recovery · '+confirmed+' synchronized'+(resolved?' · '+resolved+' resolved':'')+' (this account).';
   renderRecovery(g,rows);
  }catch{if(g===gen){count.textContent='Connect or reopen to review retained learning.';recovery.replaceChildren();recovery.hidden=true;}}
 }
 // Explicit worksheet conflict recovery. The server copy is only read; the
 // learner chooses which copy to keep and nothing retained is removed.
 function renderRecovery(g,rows){
  recovery.replaceChildren();
  const conflicts=C.originalRecovery?rows.filter(r=>r.state==='conflict'&&r.command.op==='save'):[];
  recovery.hidden=!conflicts.length;
  if(!conflicts.length)return;
  recovery.append(el('h3','Worksheet conflicts'));
  for(const row of conflicts){
   const t=row.command.target,item=el('div'),id=row.command.operationId;item.className='original-conflict';item.dataset.operation=id;
   item.append(el('p',title(t.page)+' · '+t.lesson+' ('+t.mode+'): this device expected server revision '+row.command.expectedRevision+(Number.isSafeInteger(row.conflictRevision)?'; the server has revision '+row.conflictRevision+'.':'.')));
   if(!Number.isSafeInteger(row.conflictRevision)){item.append(el('p','The saved lesson changed since download. The device copy is kept; export it for review.'));recovery.append(item);continue;}
   const fetchButton=button(row.recovery?'Refresh server copy':'Get server copy',()=>void onlineAction('recover',id));
   fetchButton.disabled=busy||!navigator.onLine||!workerReady;item.append(fetchButton);
   if(row.recovery){
    const r=row.recovery;
    item.append(el('p',r.record?'Server copy: revision '+r.revision+', saved '+new Date(r.record.recordedAt).toLocaleString()+'.':'The server has no saved worksheet for this exercise.'));
    const keepServer=button('Keep server copy',()=>void onlineAction('resolve',{id,choice:'server'}));
    const keepDevice=button('Keep device copy',()=>void onlineAction('resolve',{id,choice:'device'}));
    for(const b of [keepServer,keepDevice])b.disabled=busy||!navigator.onLine||!workerReady;
    item.append(keepServer,keepDevice);
   }
   recovery.append(item);
  }
 }
 async function recoverServer(w,p,id){
  if(!C.originalRecovery||!navigator.onLine)throw Error('Reconnect to recover the server copy.');
  const g=p.s.generation,row=(await C.originalRows(g,['partial','ready'])).find(r=>r.command.operationId===id);
  if(!row||row.state!=='conflict')throw Error('Conflict changed. Nothing removed.');
  await C.current(g,['partial','ready']);syncStatus.textContent='Getting the server copy…';
  const command={op:'load',scope:row.command.scope,target:row.command.target};
  const response=await fetch('/learner/offline/v2/original-recover',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',
   headers:{'Content-Type':'application/json','X-CP-Learner-Context':context},signal:AbortSignal.timeout(30000),
   body:JSON.stringify({ticket:row.ticket,proof:row.proof,command})});
  if(response.status===409)throw Error('The saved lesson changed since download. Device copy retained; export it for review.');
  if(!/^application\/json(?:;|$)/i.test(response.headers.get('content-type')??''))throw Error('Server copy unavailable. Device copy retained.');
  let reply;
  try{reply=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await readResponse(response,1024*1024)));}
  catch(e){throw Error(/refused/.test(e.message)?e.message:'Server copy unreadable. Device copy retained; retry.');}
  if(w!==work||g!==gen||response.status!==200||reply.state!=='ok')throw Error('Server copy not confirmed. Device copy retained.');
  await C.recordRecovery(g,row,reply);
  if(w!==work||g!==gen)throw Error('Saved study changed.');
  syncStatus.textContent='Server copy retrieved. Choose which worksheet to keep; nothing has been replaced yet.';
 }
 async function resolveConflict(w,p,{id,choice}){
  if(!C.originalRecovery||!navigator.onLine)throw Error('Reconnect to resolve worksheet conflicts.');
  const g=p.s.generation,row=(await C.originalRows(g,['partial','ready'])).find(r=>r.command.operationId===id);
  if(!row||row.state!=='conflict')throw Error('Conflict changed. Nothing removed.');
  const done=await C.resolveOriginal(g,row,choice);
  if(w!==work||g!==gen)throw Error('Saved study changed.');
  syncStatus.textContent=choice==='server'?'Server copy kept on this device. '+done.resolved+' device saves retained for export.':
   'Device copy queued as the next server revision. Sync to send it. '+done.resolved+' earlier saves retained for export.';
 }
 async function synchronize(w,p){
  if(!C.originalSync||!navigator.onLine)throw Error('Reconnect to synchronize saved learning.');
  const g=p.s.generation,rows=await C.originalRows(g,['partial','ready']);
  const states=new Map(rows.map(row=>[row.command.operationId,row.state]));
  let done=0,conflicts=0,held=0;
  for(const row of rows){
   if(row.state!=='pending')continue;
   if(w!==work||g!==gen||!navigator.onLine)throw Error('Synchronization interrupted. Pending work retained.');
   const command=row.command,s=command.scope,t=command.target;
   if(s.learnerId!==p.t.owner||s.packageId!==p.t.packageId||s.packageVersion!==p.t.packageVersion||
    !p.entries.some(e=>e.type==='lesson'&&e.section===t.section&&e.lesson===t.page&&e.pageRevision===t.pageRevision)||
    row.dependsOn&&states.get(row.dependsOn)!=='confirmed'){held++;continue;}
   await C.current(g,['partial','ready']);
   syncStatus.textContent='Synchronizing saved learning…';
   const response=await fetch('/learner/offline/v2/original-sync',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',
    headers:{'Content-Type':'application/json','X-CP-Learner-Context':context},signal:AbortSignal.timeout(30000),
    body:JSON.stringify({ticket:row.ticket,proof:row.proof,command})});
   if(!/^application\/json(?:;|$)/i.test(response.headers.get('content-type')??''))throw Error('Saved learning response unavailable.');
   const receiptBytes=await readResponse(response,1024*1024,true);
   let reply;
   try{reply=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(receiptBytes));}
   catch{throw Error('Synchronization receipt unreadable. Pending work retained; retry to recover.');}
   if(w!==work||g!==gen||!navigator.onLine||response.status!==200&&response.status!==409||
    response.status===200&&reply.state!=='ok'||response.status===409&&reply.state!=='conflict')throw Error('Synchronization not confirmed. Pending work retained.');
   const saved=await C.acceptOriginal(g,row,reply);states.set(command.operationId,saved.state);
   if(saved.state==='confirmed')done++;else conflicts++;
  }
  if(w!==work||g!==gen)throw Error('Saved study changed.');
  await refreshJournal(g);
  syncStatus.textContent=done+' synchronized; '+conflicts+' new conflicts; '+held+' held for exact-scope or dependency recovery. No pending work discarded.';
 }
 async function exportJournal(){
  if(!C.originalSync||busy||!gen)return;
  const g=gen;
  try{
   const rows=await C.originalRows(g);
   await C.current(g,['partial','ready','offline']);if(g!==gen)throw Error('Saved account changed.');
   // Deliberately omit live tickets/proofs; export is a recovery witness,
   // not an import capability or a new offline authorization.
   const payload={format:'commonplace-offline-original-recovery',version:1,rows:rows.map(({ticket,proof,...row})=>row)};
   const url=URL.createObjectURL(new Blob([JSON.stringify(payload)],{type:'application/json'})),a=el('a');a.href=url;a.download='excel-offline-original-recovery.json';document.body.append(a);
   try{a.click();syncStatus.textContent='Recovery copy offered for this account. No server or device record was removed.';}
   finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
  }catch(e){syncStatus.textContent=e.message;}
 }
 async function refreshSupplemental(g){
  if(!C.supplementalSync)return;
  try{const rows=await C.supplementalRows(g);if(g!==gen)return;
   supplementCount.textContent=rows.filter(r=>r.state==='pending').length+' pending · '+rows.filter(r=>r.state==='conflict').length+' need recovery · '+rows.filter(r=>r.state==='confirmed').length+' synchronized (this account).';
  }catch{if(g===gen)supplementCount.textContent='Connect or reopen to review retained learning.';}
 }
 async function synchronizeSupplemental(w,p){
  if(!C.supplementalSync||!navigator.onLine)throw Error('Reconnect to synchronize additional learning.');
  const g=p.s.generation,rows=await C.supplementalRows(g,['partial','ready']);let done=0,conflicts=0,held=0;
  for(const row of rows){
   if(row.state!=='pending')continue;
   if(w!==work||g!==gen||!navigator.onLine)throw Error('Synchronization interrupted. Pending work retained.');
   const q=row.command,s=q.scope,e=q.event;
   if(s.learnerId!==p.t.owner||s.packageId!==p.t.packageId||s.packageVersion!==p.t.packageVersion||!p.entries.some(x=>x.type==='lesson'&&x.section===e.section&&x.lesson===e.lesson&&x.pageRevision===e.pageRevision)){held++;continue;}
   await C.current(g,['partial','ready']);
   supplementStatus.textContent='Synchronizing additional learning…';
   const response=await fetch('/learner/offline/v2/supplemental-sync',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',
    headers:{'Content-Type':'application/json','X-CP-Learner-Context':context},signal:AbortSignal.timeout(30000),body:JSON.stringify({ticket:row.ticket,proof:row.proof,command:q})});
   if(!/^application\/json(?:;|$)/i.test(response.headers.get('content-type')??''))throw Error('Authored receipt unavailable; pending work retained.');
   const bytes=await readResponse(response,1024*1024,true);
   let reply;try{reply=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{throw Error('Authored receipt unreadable; pending work retained.');}
   if(w!==work||g!==gen||!navigator.onLine||response.status!==200&&response.status!==409||response.status===200&&reply.state!=='ok'||response.status===409&&reply.state!=='conflict')throw Error('Authored synchronization not confirmed.');
   const saved=await C.acceptSupplemental(g,row,reply);if(saved.state==='confirmed')done++;else conflicts++;
  }
  if(w!==work||g!==gen)throw Error('Saved study changed.');
  await refreshSupplemental(g);supplementStatus.textContent=done+' synchronized; '+conflicts+' new conflicts; '+held+' held. No pending work discarded.';
 }
 async function exportSupplemental(){
  if(!C.supplementalSync||busy||!gen)return;
  const g=gen;
  try{const rows=await C.supplementalRows(g);await C.current(g,['partial','ready','offline']);if(g!==gen)throw Error('Saved account changed.');
   const payload={format:'commonplace-offline-supplemental-recovery',version:1,rows:rows.map(({ticket,proof,...row})=>row)};
   const url=URL.createObjectURL(new Blob([JSON.stringify(payload)],{type:'application/json'})),link=el('a');link.href=url;link.download='excel-offline-supplemental-recovery.json';document.body.append(link);
   try{link.click();supplementStatus.textContent='Recovery copy offered; no record removed.';}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
  }catch(e){supplementStatus.textContent=e.message;}
 }
 async function onlineAction(mode,arg){
  if(busy||!navigator.onLine||!workerReady)return;
  busy=true;const w=++work;controls(null);let error;
  try{const p=await renew(w);if(mode==='download'&&!p.ready)await doDownload(w,p);if(mode==='sync')await synchronize(w,p);if(mode==='supplement')await synchronizeSupplemental(w,p);
   if(mode==='recover')await recoverServer(w,p,arg);if(mode==='resolve')await resolveConflict(w,p,arg);}
  catch(e){error=controller?.signal.aborted?'Download paused. Completed items kept.':e.message;if(['sync','recover','resolve'].includes(mode))syncStatus.textContent=error;if(mode==='supplement')supplementStatus.textContent=error;}
  finally{if(w===work){busy=false;controller=null;const p=await currentStatus();if(error)status.textContent=error;controls(p);}}
 }
 async function localLock(){
  ++work;busy=false;controller?.abort();controller=null;context=null;closeReader();
  const s=await C.block();gen=s.generation;announce();await currentStatus();
 }
 function grantFrame(g,e){
  const worker=navigator.serviceWorker.controller;
  if(!worker)throw Error('Saved-study worker not ready.');
  return new Promise((resolve,reject)=>{
   const port=new MessageChannel(),timer=setTimeout(()=>{port.port1.close();reject(Error('Saved lesson unavailable.'));},5000);
   port.port1.onmessage=event=>{clearTimeout(timer);port.port1.close();C.uuid(event.data?.grant)?resolve(event.data.grant):reject(Error('Saved lesson refused.'));};
   worker.postMessage({op:'view',generation:g,key:e.key,sha:e.sha256},[port.port2]);
  });
 }
 async function downloadWorkbook(a,e){
  try{
   if(active!==a||navigator.onLine)throw Error('Open the current offline pack again.');
   const current=await C.current(a.generation,['offline']);
   const target=current.entries.find(x=>x.key===e.key&&x.type==='workbook'&&x.sha256===e.sha256);
   const bytes=target&&await C.readItem(current.t.owner,target);
   if(!bytes||active!==a||navigator.onLine)throw Error('Workbook missing or changed.');
   await C.touch(a.generation,['offline']);
   if(active!==a||navigator.onLine)throw Error('Saved permission changed.');
   if(urls.length>=16)URL.revokeObjectURL(urls.shift());
   const url=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'}));urls.push(url);
   const link=el('a');link.href=url;link.download=target.filename;document.body.append(link);link.click();link.remove();
   // Leave the URL until navigation/lock; immediate revocation can break iOS downloads.
   study.textContent='Workbook download requested.';
  }catch(e){study.textContent=e.message;}
 }
 function renderSupplemental(a,epoch,e,p){
  if(!C.supplementalSync)return;
  const still=()=>active===a&&epoch===viewEpoch&&gen===a.generation&&!navigator.onLine&&lesson.value===e.key;
  supplements.append(el('h3','Save additional learning progress'));
  function action(container,label,kind,record,answers){
   const output=el('p');output.setAttribute('role','status');
   const b=button(label,()=>void (async()=>{
    b.disabled=true;output.textContent='Saving on this device…';
    try{
     if(!still())throw Error('Open the current saved lesson again.');
     const input={kind,contentId:record?.id??'',contentVersion:record?.version??0,answers:answers()};
     await C.captureSupplemental(a.generation,e.key,input);
     if(still()){output.textContent=kind==='quiz'?'Responses saved on this device. Score pending server grading.':'Progress saved on this device. Pending synchronization.';await refreshSupplemental(a.generation);}
    }catch(error){if(still())output.textContent=error.message;}
    finally{if(still())b.disabled=false;}
   })());
   container.append(b,output);
  }
  action(supplements,'Mark lesson as read','reading',null,()=>[]);
  for(const r of p.records){
   if(r.kind==='quiz'){
    const box=el('section'),groups=[];box.append(el('h4',r.title+' · v'+r.version));
    r.blocks.filter(b=>b.kind==='question').forEach((q,i)=>{
     const field=el('fieldset'),inputs=[];field.append(el('legend',q.prompt));
     q.choices.forEach((choice,j)=>{const label=el('label'),input=el('input');input.type='radio';input.name='supplement-'+r.id+'-'+i;input.value=String(j);label.append(input,document.createTextNode(' '+choice));field.append(label);inputs.push(input);});groups.push(inputs);box.append(field);
    });
    action(box,'Save quiz responses','quiz',r,()=>groups.map(g=>{const selected=g.find(input=>input.checked);if(!selected)throw Error('Answer every question first.');return Number(selected.value);}));
    supplements.append(box);
   }else if(['explanation','example','dataset','guided','assignment'].includes(r.kind)){
    const box=el('div');box.append(el('p',r.title+' · v'+r.version));action(box,'Mark material complete','material',r,()=>[]);supplements.append(box);
   }
  }
 }
 async function render(){
  const a=active,epoch=++viewEpoch;if(!a||navigator.onLine)return;
  frame.replaceChildren();books.replaceChildren();supplements.replaceChildren();study.textContent='';
  try{
   const v=await C.current(a.generation,['offline']),e=v.entries.find(x=>x.type==='lesson'&&x.key===lesson.value);
   const bytes=e&&await C.readItem(v.t.owner,e);if(!bytes)throw Error('Saved lesson missing.');
   const packet=C.parseLesson(bytes,e);if(!packet)throw Error('Saved lesson missing.');
   const grant=await grantFrame(a.generation,e);
   if(active!==a||viewEpoch!==epoch||navigator.onLine)return;
   const iframe=el('iframe');iframe.title=title(e.lesson);iframe.referrerPolicy='no-referrer';
   iframe.src='/saved-study-v2/view/'+grant+'/'+e.sha256+'.html';frame.append(iframe);
   renderSupplemental(a,epoch,e,packet);
   const assigned=v.entries.filter(x=>x.type==='workbook'&&x.section===e.section&&(!x.lesson||x.lesson===e.lesson));
   if(assigned.length){books.append(el('h3','Assigned workbooks'));for(const item of assigned){
    const w=v.m.workbooks.find(w=>w.id===item.id&&w.version===item.version);
    const row=el('div');row.append(el('p',w.title+' · '+item.kind+' · '+format(item.bytes)));
    if(w.instructions)row.append(el('p',w.instructions));row.append(button('Download '+item.kind+' workbook',()=>void downloadWorkbook(a,item)));books.append(row);
   }}
  }catch(e){if(active===a&&viewEpoch===epoch){frame.replaceChildren();books.replaceChildren();supplements.replaceChildren();study.textContent=e.message;}}
 }
 async function openSaved(){
  if(busy||navigator.onLine||!workerReady)return;
  closeReader();
  try{
   const p=await C.progress(gen,['ready','offline']);
   if(!p.ready)throw Error('Saved pack incomplete. Connect and resume.');
   const next={...p.s,generation:crypto.randomUUID(),phase:'offline',lastSeen:Math.max(p.s.lastSeen,Date.now())};
   await C.replace(gen,next);gen=next.generation;announce();
   active={generation:gen,owner:p.t.owner};reader.hidden=false;$('pack-name').textContent=p.m.packageTitle+' · v'+p.t.packageVersion;
   for(const e of p.entries.filter(e=>e.type==='lesson')){const opt=el('option','Section '+e.section+' · '+title(e.lesson));opt.value=e.key;lesson.append(opt);}
   await render();
  }catch(e){closeReader();status.textContent=e.message;}
 }
 if(C.originalSync)window.addEventListener('message',event=>{
  const a=active,epoch=viewEpoch,iframe=frame.querySelector('iframe'),message=event.data;
  if(!a||navigator.onLine||event.origin!=='null'||event.source!==iframe?.contentWindow||
   message?.kind!=='cp-offline-original-request'||!Number.isSafeInteger(message.id)||message.id<1)return;
  const source=event.source,g=a.generation,key=lesson.value,input=message.input;
  const still=()=>active===a&&viewEpoch===epoch&&gen===g&&!navigator.onLine&&frame.querySelector('iframe')===iframe;
  void (async()=>{
   try{
    if(!still())return;
    const value=['save','quiz'].includes(input?.op)?await C.captureOriginal(g,key,input):await C.loadOriginal(g,key,input);
    await C.current(g,['offline']);if(still())source.postMessage({kind:'cp-offline-original-response',id:message.id,ok:true,value},'*');
    if(still())await refreshJournal(g);
   }catch(e){if(still())source.postMessage({kind:'cp-offline-original-response',id:message.id,ok:false,error:String(e.message??e).slice(0,240)},'*');}
  })();
 });
 supplementSync.onclick=()=>void onlineAction('supplement');supplementExport.onclick=()=>void exportSupplemental();
 sync.onclick=()=>void onlineAction('sync');exportRows.onclick=()=>void exportJournal();
 lesson.onchange=()=>void render();download.onclick=()=>void onlineAction('download');refresh.onclick=()=>void onlineAction('refresh');
 pause.onclick=()=>controller?.abort();open.onclick=()=>void openSaved();lock.onclick=()=>void localLock();
 if(chan)chan.onmessage=async()=>{const s=await C.selection();if(s?.generation!==gen){++work;busy=false;controller?.abort();controller=null;context=null;closeReader();await currentStatus();}};
 window.addEventListener('online',()=>{closeReader();++work;busy=false;controller?.abort();controller=null;void onlineAction('refresh');});
 window.addEventListener('offline',()=>{controller?.abort();if(!busy)void currentStatus();});
 window.addEventListener('pagehide',()=>{closeReader();controller?.abort();});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')closeReader();else if(navigator.onLine&&!busy)void onlineAction('refresh');else if(!busy)void currentStatus();});
 setInterval(async()=>{
  const a=active;if(!a)return;
  try{if(navigator.onLine)throw Error('Reconnect to online study.');await C.touch(a.generation,['offline']);}
  catch(e){if(active===a){closeReader();status.textContent=e.message;open.disabled=true;}}
 },1000);
 async function boot(){
  controls(null);
  try{
   if(!('serviceWorker' in navigator))throw Error('This browser does not support saved study.');
   if(navigator.onLine)await navigator.serviceWorker.register('/saved-study-v2/sw.js',{scope:'/saved-study-v2/',updateViaCache:'none'});
   await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('Connect to prepare the saved-study shell.')),15000))]);
   if(!navigator.serviceWorker.controller)await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Reload once to finish offline setup.')),10000);
    const change=()=>{clearTimeout(timer);resolve();};navigator.serviceWorker.addEventListener('controllerchange',change,{once:true});
    if(navigator.serviceWorker.controller){navigator.serviceWorker.removeEventListener('controllerchange',change);change();}
   });
   workerReady=!!navigator.serviceWorker.controller;
   if(navigator.onLine){try{await navigator.storage?.persist?.();}catch{}await onlineAction('refresh');}else await currentStatus();
  }catch(e){status.textContent=e.message;controls(null);}
 }
 void boot();
}

function workerRuntime(C,config){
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
    if(!source||typeof source.url!=='string'||source.url!==origin+'/saved-study-v2/'||!C.hex(event.data.sha))throw Error();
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
   const match=/^\/saved-study-v2\/view\/([a-f0-9-]{36})\/([a-f0-9]{64})\.html$/.exec(path);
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
  const u=new URL(event.request.url);if(u.origin!==origin||!u.pathname.startsWith('/saved-study-v2/'))return;
  event.respondWith(event.request.method==='GET'&&!u.search&&!u.hash?serve(event,u.pathname):deny());
 });
}

function lockRuntime(C){
 // Only review account/auth flows. Block the v2 selection without deleting
 // private items or interacting with the older databases.
 const announce=()=>{if(typeof BroadcastChannel==='function'){const c=new BroadcastChannel('cp-restricted-saved-study-v2');c.postMessage('selection-changed');c.close();}};
 async function block(){await Promise.race([C.block(),new Promise((_,reject)=>setTimeout(()=>reject(Error('Saved storage unavailable.')),5000))]);announce();}
 if(location.pathname==='/account'||location.pathname==='/admin/account')void block().catch(()=>{});
 let replay=false,pending=false;
 document.addEventListener('submit',e=>{
  if(replay||e.defaultPrevented||!(e.target instanceof HTMLFormElement))return;
  const form=e.target,path=new URL(form.action,location.href);
  if(path.origin!==location.origin||!['/auth/learner/start','/auth/admin/start','/learner/logout','/admin/logout'].includes(path.pathname))return;
  e.preventDefault();e.stopImmediatePropagation();if(pending)return;pending=true;const submitter=e.submitter;
  void block().then(()=>{pending=false;if(!form.isConnected)return;replay=true;try{form.requestSubmit(submitter??undefined);}finally{replay=false;}},()=>{pending=false;alert('Could not lock saved study. Close other saved-study tabs and retry.');});
 },true);
}
export function makeOfflineV2PublicAssets(jwk,origin,{originalSync=false,supplementalSync=false,originalRecovery=false,deviceReview=null}={}){
 if(!jwk||Object.hasOwn(jwk,'d')||jwk.kty!=='EC'||jwk.crv!=='P-256')throw Error('Public review key required.');
 if(typeof originalSync!=='boolean'||typeof supplementalSync!=='boolean'||supplementalSync&&!originalSync||typeof originalRecovery!=='boolean'||originalRecovery&&!originalSync)throw Error('Review original sync flag required.');
 // Static device-review bundles only: a different same-origin path prefix,
 // a synthetic in-worker server prelude and extra review pages. The reviewed
 // runtimes are unchanged; only their path literal is rewritten.
 if(deviceReview!==null&&(typeof deviceReview?.prefix!=='string'||!/^\/(?:[A-Za-z0-9-]+\/)+$/.test(deviceReview.prefix)||deviceReview.prefix===prefix||
  typeof deviceReview.workerPrelude!=='string'||!deviceReview.extraFiles||typeof deviceReview.extraFiles!=='object'||
  Object.keys(deviceReview.extraFiles).some(k=>!/^[a-z0-9-]+\.(?:html|js|bin)$/.test(k))))throw Error('Explicit static device review bundle required.');
 const base=deviceReview?.prefix??prefix;
 const scope=body=>deviceReview?body.replaceAll(prefix,base).replaceAll(prefix.replaceAll('/','\\/'),base.replaceAll('/','\\/')):body;
 // The recovery flag is only present in the client configuration when enabled.
 const config={jwk,origin,pages,originalSync,supplementalSync,...(originalRecovery?{originalRecovery}:{})},assets=new Map(),js='text/javascript; charset=utf-8';
 const client='('+offlineV2Client.toString()+')('+JSON.stringify(config)+')';
 const add=(p,body,type)=>assets.set(base+p,{body,type});
 add('',scope(html),'text/html; charset=utf-8');add('app.js',scope('('+appRuntime.toString()+')('+client+');'),js);
 add('manifest.webmanifest',JSON.stringify({id:base,name:'Commonplace Saved Excel Study',short_name:'Saved Excel',start_url:base,scope:base,display:'standalone',background_color:'#f4f6f2',theme_color:'#18583c',icons:[{src:base+'icon.svg',sizes:'any',type:'image/svg+xml',purpose:'any'}]}),'application/manifest+json; charset=utf-8');
 add('icon.svg',icon,'image/svg+xml; charset=utf-8');
 for(const [name,file] of Object.entries(deviceReview?.extraFiles??{}))add(name,file.body,file.type);
 const publicFiles=Object.fromEntries([...assets].map(([path,v])=>[path,sha(v.body)]));
 const cache='cp-restricted-saved-shell-v2-'+sha(JSON.stringify(publicFiles)).slice(0,32);
 add('sw.js',(deviceReview?.workerPrelude??'')+scope('('+workerRuntime.toString()+')('+client+','+JSON.stringify({origin,cache,publicFiles})+');'),js);
 add('lock.js','('+lockRuntime.toString()+')('+client+');',js);
 return assets;
}
