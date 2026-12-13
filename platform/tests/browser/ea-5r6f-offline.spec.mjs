import {test,expect} from '@playwright/test';
import {createServer} from 'node:http';
import {generateKeyPairSync,sign,randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {buildFixtureSectionCurriculum} from '../../acceptance/ea-5r2-section-curriculum.mjs';
import {buildOfflineLesson} from '../../acceptance/ea-5r6f-offline.mjs';
import {makeOfflinePublicAssets,offlinePublicResponse} from '../../acceptance/ea-5r6f-offline-browser.mjs';
import {DEFAULT_PACKAGE} from '../../acceptance/ea-5r6b-packages.mjs';
import {validPerformanceRecord} from '../../acceptance/ea-5r6e-performance.mjs';
const scoped=await buildFixtureSectionCurriculum({mode:'disposable-only',sourceCommit:'31ae55624dd6011469ca6fe1ef1bdb44900d6a7e'});
const p={id:DEFAULT_PACKAGE,version:1,title:'General office',description:'Reviewed',templates:Array(7).fill('general-office')};
const owner='10000000-0000-4000-8000-000000000001',quizId='10000000-0000-4000-8000-000000000002';
const quiz={id:quizId,version:1,revision:2,status:'published',section:1,lesson:'Section_1_Study.html',packageId:p.id,packageVersion:1,kind:'quiz',title:'Saved inventory quiz',
 blocks:[{kind:'question',prompt:'Which function adds values?',choices:['SUM','COUNT']}]};
test('real restricted saved-study worker: interrupted download, cold offline reopen, generated workbook, durable outbox, sync and denial',async({page,context})=>{
 test.setTimeout(120000);
 const pair=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
 const signed=value=>{const payload=JSON.stringify(value);return {payload,signature:sign('sha256',Buffer.from(payload),{key:pair.privateKey,dsaEncoding:'ieee-p1363'}).toString('base64url')};};
 let origin,assets,active=true,hold=true,mask=3;
 const counts=new Map(),receipts=new Map(),contextToken='a'.repeat(64);
 const packets=new Map();
 for(const [section,lesson] of [[1,'Section_1_Study.html'],[2,'Section_2_Study.html']]){
  const packet=buildOfflineLesson(scoped,{owner,mask:3,package:p,records:[quiz]},section,lesson);
  packets.set('/learner/offline/lesson/section-'+section+'/'+lesson,packet);
 }
 const respond=async(res,response)=>{
  res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
 };
 const json=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
 const server=createServer(async(req,res)=>{
  try{
   const path=new URL(req.url,origin).pathname;
   if(assets.has(path)){await respond(res,offlinePublicResponse(assets.get(path)));return;}
   if(path==='/ea/session/check'){
    await respond(res,active?json({state:'ready',role:'learner',context:contextToken}):json({state:'denied'},401));return;
   }
   if(!active||req.headers['x-cp-learner-context']!==contextToken){await respond(res,json({state:'denied'},403));return;}
   if(path==='/learner/offline/manifest'&&req.method==='POST'){
    const issuedAt=Date.now(),ticket=signed({schema:'cp-excel-offline-ticket/1',origin,leaseId:randomUUID(),owner,packageId:p.id,packageVersion:1,mask,issuedAt,expiresAt:issuedAt+3600000});
    const items=[...packets.values()].map(v=>v.entry).filter(e=>mask&(1<<(e.section-1)));
    await respond(res,json({state:'ok',value:signed({schema:'cp-excel-offline-manifest/1',ticket,packageTitle:p.title,items,totalBytes:items.reduce((n,e)=>n+e.bytes,0)})}));return;
   }
   if(packets.has(path)&&req.method==='GET'){
    const packet=packets.get(path);if(!(mask&(1<<(packet.entry.section-1)))){await respond(res,json({state:'denied'},403));return;}
    counts.set(path,(counts.get(path)??0)+1);
    if(hold&&packet.entry.section===2){
     // Deterministic interruption: the client receives no complete second
     // packet until Pause aborts it. Do not leave a dangling fixture socket.
     res.on('close',()=>{});return;
    }
    await respond(res,new Response(packet.bytes,{headers:{'Content-Type':'application/octet-stream','Content-Length':String(packet.bytes.length),'Cache-Control':'no-store'}}));return;
   }
   if(path==='/learner/offline/sync'&&req.method==='POST'){
    const chunks=[];for await(const b of req)chunks.push(b);const {ticket,event}=JSON.parse(Buffer.concat(chunks).toString());
    const t=JSON.parse(ticket.payload);
    if(t.owner!==owner||t.packageId!==p.id||!validPerformanceRecord(event)||!(mask&(1<<(event.section-1)))){await respond(res,json({state:'denied'},403));return;}
    if(!receipts.has(event.eventId)){const {op,...d}=event,correct=event.kind==='quiz'?event.answers.map(a=>a===0):[];
     receipts.set(event.eventId,{...d,seq:receipts.size+1,packageId:p.id,packageVersion:1,title:event.kind==='quiz'?quiz.title:event.lesson,correct,score:correct.filter(Boolean).length,total:correct.length,recordedAt:new Date().toISOString()});}
    await respond(res,json({state:'ok',value:receipts.get(event.eventId)}));return;
   }
   await respond(res,json({state:'denied'},404));
  }catch{if(!res.headersSent)res.writeHead(500);res.end();}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 origin='http://127.0.0.1:'+server.address().port;
 assets=makeOfflinePublicAssets(pair.publicKey.export({format:'jwk'}),origin);
 const url=origin+'/saved-study/',first='/learner/offline/lesson/section-1/Section_1_Study.html',second='/learner/offline/lesson/section-2/Section_2_Study.html';
 try{
  await page.setViewportSize({width:390,height:844});await page.goto(url);
  await expect(page.locator('#download')).toBeEnabled({timeout:30000});
  await page.evaluate(async()=>{localStorage.setItem('commonplace_excel_preview_v1','keep-owner');await (await caches.open('owner-pack-sentinel')).put('/owner-sentinel',new Response('keep'));});
  await page.locator('#download').click();
  await expect.poll(()=>counts.get(second)??0,{timeout:25000}).toBe(1);
  await expect(page.locator('#size')).toContainText('1 / 2 lessons');
  await page.locator('#pause').click();await expect(page.locator('#download')).toBeEnabled({timeout:20000});
  expect(counts.get(first)).toBe(1);
  hold=false;await page.locator('#download').click();
  await expect(page.locator('#status')).toHaveText('Ready offline',{timeout:30000});
  await expect(page.locator('#size')).toContainText('2 / 2 lessons');await expect(page.locator('#size')).toContainText('0.0 KiB remaining');
  expect(counts.get(first)).toBe(1);expect(counts.get(second)).toBe(2);
  const cacheKeys=await page.evaluate(async()=>{
   const names=await caches.keys(),paths=[];
   for(const n of names.filter(x=>x.startsWith('cp-restricted-saved-shell-v1-')))for(const req of await (await caches.open(n)).keys())paths.push(new URL(req.url).pathname);
   return paths;
  });
  expect(cacheKeys.sort()).toEqual(['/saved-study/','/saved-study/app.js','/saved-study/icon.svg','/saved-study/manifest.webmanifest','/saved-study/shared.js'].sort());
  await context.setOffline(true);
  await page.goto('about:blank');const cold=await page.goto(url);expect(cold.fromServiceWorker()).toBe(true);
  await expect(page.locator('#open')).toBeEnabled({timeout:20000});
  // Observe the actual offline navigation. A visible outer reader alone is
  // insufficient: the private lesson must arrive from the worker, with its
  // enforced opaque-origin sandbox before the document becomes executable.
  const privateResponses=[],privateFailures=[],frameConsole=[];
  page.on('response',r=>{if(r.url().includes('/saved-study/view/'))privateResponses.push({url:r.url(),status:r.status(),worker:r.fromServiceWorker(),headers:r.headers()});});
  page.on('requestfailed',r=>{if(r.url().includes('/saved-study/view/'))privateFailures.push({url:r.url(),error:r.failure()});});
  page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')frameConsole.push(m.text().slice(0,400));});
  await page.locator('#open').click();
  await expect(page.locator('#reader')).toBeVisible();
  const frame=page.frameLocator('#frame iframe');
  try{
   await expect.poll(()=>privateResponses.some(r=>r.status===200&&r.worker),{timeout:20000,message:'The offline lesson navigation must be served by the controlling worker'}).toBe(true);
   const served=privateResponses.find(r=>r.status===200&&r.worker);
   expect(served.headers['content-security-policy']).toContain('sandbox allow-scripts allow-downloads');
   expect(served.headers['content-security-policy']).not.toContain('allow-same-origin');
   expect(served.headers['content-security-policy']).toContain("connect-src 'none'");
   await expect(frame.getByText('Learning package: General office',{exact:true})).toBeVisible({timeout:20000});
   expect(await page.locator('#frame iframe').evaluate(f=>{
    try{void f.contentWindow.document;return false;}catch(e){return e.name==='SecurityError'&&f.contentDocument===null;}
   }),'The lesson must not share the parent origin or its private storage').toBe(true);
  }catch(error){
   console.error('Offline frame diagnostics:',JSON.stringify({privateResponses,privateFailures,frameConsole:frameConsole.slice(-12),studyStatus:await page.locator('#study-status').textContent(),frames:page.frames().map(f=>f.url())}));
   throw error;
  }
  await expect(frame.locator('#s1-mode-workbooks')).toBeVisible();
  await frame.locator('#s1-mode-workbooks').click();
  const pendingDownload=page.waitForEvent('download',{timeout:15000});
  await frame.locator('[data-tutorial-practice]').click();const downloaded=await pendingDownload;
  expect(downloaded.suggestedFilename()).toMatch(/\.xlsx$/);
  const bytes=await readFile(await downloaded.path());expect(bytes.subarray(0,4).toString('hex')).toBe('504b0304');
  await page.getByRole('button',{name:'Mark lesson as read',exact:true}).click();
  await expect(page.locator('#study-status')).toContainText('Progress saved on this device.');
  await page.locator('#actions').getByRole('radio',{name:'SUM',exact:true}).check();
  await page.getByRole('button',{name:'Save quiz responses',exact:true}).click();
  await expect(page.locator('#study-status')).toContainText('Score pending online grading.');
  await expect(page.locator('#pending')).toContainText('2 pending');expect(receipts.size).toBe(0);
  const privateUrl=await page.locator('#frame iframe').getAttribute('src');
  expect(await page.evaluate(async path=>(await fetch(path)).status,privateUrl)).toBe(403);
  await page.goto('about:blank');await page.goto(url);
  await expect(page.locator('#pending')).toContainText('2 pending');
  await expect(page.locator('#reader')).toBeHidden();
  await context.setOffline(false);
  await expect(page.locator('#pending')).toContainText('0 pending · 2 synchronized',{timeout:30000});expect(receipts.size).toBe(2);
  expect([...receipts.values()].find(r=>r.kind==='quiz').score).toBe(1);
  await page.locator('#sync').click();await expect(page.locator('#sync')).toBeEnabled({timeout:20000});expect(receipts.size).toBe(2);
  active=false;await page.locator('#refresh').click();await expect(page.locator('#status')).toContainText('permission',{timeout:20000});
  await context.setOffline(true);await page.goto('about:blank');await page.goto(url);
  await expect(page.locator('#status')).toContainText('locked',{timeout:20000});await expect(page.locator('#open')).toBeDisabled();
  const retained=await page.evaluate(async()=>({owner:localStorage.getItem('commonplace_excel_preview_v1'),cache:await (await (await caches.open('owner-pack-sentinel')).match('/owner-sentinel')).text()}));
  expect(retained).toEqual({owner:'keep-owner',cache:'keep'});
 }finally{await context.setOffline(false);server.closeAllConnections?.();await new Promise(resolve=>server.close(resolve));}
});
