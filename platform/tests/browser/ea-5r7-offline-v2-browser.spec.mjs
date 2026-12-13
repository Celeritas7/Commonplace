import {test,expect} from '@playwright/test';
import {createServer} from 'node:http';
import {generateKeyPairSync,sign,randomUUID,createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {buildFixtureSectionCurriculum} from '../../acceptance/ea-5r2-section-curriculum.mjs';
import {buildOfflineLesson} from '../../acceptance/ea-5r6f-offline.mjs';
import {buildOfflineInventoryPlan} from '../../acceptance/ea-5r7-offline-inventory.mjs';
import {makeOfflineV2PublicAssets} from '../../acceptance/ea-5r7-offline-v2-browser.mjs';
import {offlinePublicResponse} from '../../acceptance/ea-5r6f-offline-browser.mjs';
import {DEFAULT_PACKAGE} from '../../acceptance/ea-5r6b-packages.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const scoped=await buildFixtureSectionCurriculum({mode:'disposable-only',sourceCommit:'b6dd40047a207e09a0e048640acdd2fc54807511',originalLearning:true});
const owner='10000000-0000-4000-8000-000000000001',other='10000000-0000-4000-8000-000000000002',contentId='10000000-0000-4000-8000-000000000003',imageId='10000000-0000-4000-8000-000000000004',workbookId='10000000-0000-4000-8000-000000000005';
const lesson='Section_1_Study.html',first='lesson/1/'+lesson,second='lesson/2/Section_2_Study.html';
const fixture=JSON.parse(await readFile(new URL('../fixtures/workbook-bytes.json',import.meta.url),'utf8'));
const xlsx=Buffer.from(fixture.base64,'base64'),png=Buffer.from(JSON.parse(await readFile(new URL('../fixtures/image-bytes.json',import.meta.url),'utf8')).png,'base64');
const packageVersion={id:DEFAULT_PACKAGE,version:1,title:'General office',description:'Reviewed',templates:Array(7).fill('general-office')};
const record={id:contentId,version:1,revision:2,status:'published',section:1,lesson,packageId:DEFAULT_PACKAGE,packageVersion:1,kind:'explanation',title:'Private diagram',blocks:[{kind:'paragraph',text:'Use this diagram.'}]};
const image={id:imageId,contentId,version:1,filename:'Diagram.png',mime:'image/png',bytes:png.length,sha256:sha(png),alt:'Cell diagram',caption:'Saved private image',retired:false};
const workbook={id:workbookId,version:1,title:'Assigned workbook',description:'Practice',instructions:'Use this worksheet',section:1,lesson,packageId:DEFAULT_PACKAGE,packageVersion:1,status:'published',
 files:{practice:{filename:fixture.filename,mime:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',bytes:xlsx.length,sha256:sha(xlsx)}}};

test('v2 worker cold reopen, interrupted resume, raster/workbook, signed selection and preserved v1 storage',async({page,context})=>{
 test.setTimeout(120000);
 const pair=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
 const signed=value=>{const payload=JSON.stringify(value);return {payload,signature:sign('sha256',Buffer.from(payload),{key:pair.privateKey,dsaEncoding:'ieee-p1363'}).toString('base64url')};};
 let origin,assets,hold=true,active=true,currentOwner=owner,badSignature=false,expiry=Date.now()+3600000,release=true;
 const calls=new Map(),leases=new Map(),session='a'.repeat(64);
 const state=()=>({owner:currentOwner,mask:3,package:packageVersion,approvalExpiresAt:expiry,records:[record],workbooks:release?[workbook]:[],images:[image]});
 const response=(res,r)=>{res.writeHead(r.status,Object.fromEntries(r.headers));return r.arrayBuffer().then(b=>res.end(Buffer.from(b)));};
 const json=(res,v,status=200)=>response(res,new Response(JSON.stringify(v),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}}));
 const server=createServer(async(req,res)=>{
  try{
   const path=new URL(req.url,origin).pathname;
   if(assets.has(path))return await response(res,offlinePublicResponse(assets.get(path)));
   if(path==='/ea/session/check')return await json(res,active?{state:'ready',role:'learner',context:session}:{state:'denied'},active?200:401);
   if(!active||req.method!=='POST'||req.headers['x-cp-learner-context']!==session||req.headers.origin!==origin)return await json(res,{state:'denied'},403);
   if(path==='/learner/offline/v2/manifest'){
    const s=state(),issuedAt=Date.now(),packets=new Map();
    for(const [section,name] of [[1,lesson],[2,'Section_2_Study.html']]){
     const p=buildOfflineLesson(scoped,{owner:s.owner,mask:s.mask,package:s.package,records:s.records},section,name);
     packets.set('lesson/'+section+'/'+name,p);
    }
    const plan=buildOfflineInventoryPlan(s,[...packets.values()].map(p=>p.entry),{issuedAt,hours:24});
    const t={schema:'cp-excel-offline-ticket/2',origin,leaseId:randomUUID(),owner:s.owner,packageId:s.package.id,packageVersion:s.package.version,mask:s.mask,issuedAt,expiresAt:plan.expiresAt,inventorySha256:plan.inventorySha256,planSha256:sha(JSON.stringify(plan))};
    const ticket=signed(t),entries=[...plan.lessons.map(e=>({...e,key:'lesson/'+e.section+'/'+e.lesson})),...plan.materials];
    const proofs=entries.map(e=>({key:e.key,token:signed({schema:'cp-excel-offline-item/2',origin,leaseId:t.leaseId,planSha256:t.planSha256,key:e.key,bytes:e.bytes,sha256:e.sha256})}));
    leases.set(t.leaseId,{ticket,proofs,packets,owner:s.owner,release});
    const value=signed({schema:'cp-excel-offline-manifest/2',ticket,plan,packageTitle:s.package.title,workbooks:s.workbooks,proofs});
    if(badSignature)value.signature='A'.repeat(86);
    return await json(res,{state:'ok',value});
   }
   if(path==='/learner/offline/v2/item'){
    const chunks=[];for await(const b of req)chunks.push(b);const {ticket,proof}=JSON.parse(Buffer.concat(chunks).toString());
    const t=JSON.parse(ticket.payload),q=JSON.parse(proof.payload),l=leases.get(t.leaseId);
    if(!l||l.owner!==currentOwner||l.release!==release||l.ticket.payload!==ticket.payload||l.ticket.signature!==ticket.signature||Date.now()>=t.expiresAt||
     !l.proofs.some(p=>p.key===q.key&&p.token.payload===proof.payload&&p.token.signature===proof.signature))return await json(res,{state:'denied'},403);
    const b=l.packets.get(q.key)?.bytes??(q.key==='image/'+imageId?png:q.key==='workbook/'+workbookId+'/1/practice'?xlsx:null);
    if(!b)return await json(res,{state:'denied'},404);
    calls.set(q.key,(calls.get(q.key)??0)+1);
    if(hold&&q.key===second){res.on('close',()=>{});return;}
    return await response(res,new Response(b,{headers:{'Content-Type':'application/octet-stream','Cache-Control':'no-store'}}));
   }
   return await json(res,{state:'denied'},404);
  }catch{if(!res.headersSent)res.writeHead(500);res.end();}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 origin='http://127.0.0.1:'+server.address().port;assets=makeOfflineV2PublicAssets(pair.publicKey.export({format:'jwk'}),origin);
 const url=origin+'/saved-study-v2/';
 try{
  await page.setViewportSize({width:390,height:844});await page.goto(url);
  await expect(page.locator('#download')).toBeEnabled({timeout:30000});
  await page.evaluate(async()=>{
   localStorage.setItem('commonplace_excel_preview_v1','owner-witness');
   const c=await caches.open('owner-pack-sentinel');await c.put('/owner-sentinel',new Response('keep'));
   await new Promise((resolve,reject)=>{const r=indexedDB.open('commonplace-restricted-learner-offline-v1',1);
    r.onupgradeneeded=()=>{for(const n of ['meta','items','outbox'])r.result.createObjectStore(n);};
    r.onsuccess=()=>{const db=r.result,tx=db.transaction('outbox','readwrite');tx.objectStore('outbox').put({pending:true},'sentinel');tx.oncomplete=()=>{db.close();resolve();};tx.onabort=()=>reject(tx.error);};r.onerror=()=>reject(r.error);
   });
  });
  await page.locator('#download').click();
  await expect.poll(()=>calls.get(second)??0,{timeout:25000}).toBe(1);
  await expect(page.locator('#size')).toContainText('1 / 4 items');
  await page.locator('#pause').click();await expect(page.locator('#download')).toBeEnabled({timeout:20000});
  await expect(page.locator('#status')).toContainText('paused');
  hold=false;await page.locator('#download').click();
  await expect(page.locator('#status')).toHaveText('Ready offline',{timeout:30000});
  await expect(page.locator('#size')).toContainText('4 / 4 items');await expect(page.locator('#size')).toContainText('0.0 KiB remaining');
  expect(calls.get(first)).toBe(1);expect(calls.get(second)).toBe(2);
  const cachesSeen=await page.evaluate(async()=>{const paths=[];for(const k of (await caches.keys()).filter(k=>k.startsWith('cp-restricted-saved-shell-v2-')))for(const req of await (await caches.open(k)).keys())paths.push(new URL(req.url).pathname);return paths;});
  expect(cachesSeen.sort()).toEqual(['/saved-study-v2/','/saved-study-v2/app.js','/saved-study-v2/icon.svg','/saved-study-v2/manifest.webmanifest'].sort());
  await context.setOffline(true);await page.goto('about:blank');const cold=await page.goto(url);expect(cold.fromServiceWorker()).toBe(true);
  await expect(page.locator('#open')).toBeEnabled({timeout:20000});
  const views=[];page.on('response',r=>{if(r.url().includes('/saved-study-v2/view/'))views.push({worker:r.fromServiceWorker(),status:r.status(),headers:r.headers()});});
  await page.locator('#open').click();await expect(page.locator('#reader')).toBeVisible();
  const frame=page.frameLocator('#frame iframe');
  await expect(frame.locator('[data-content-id="'+contentId+'"]')).toBeAttached({timeout:15000});
  await frame.locator('[data-content-id="'+contentId+'"] summary').click();
  const raster=frame.getByAltText('Cell diagram');await expect(raster).toBeVisible();await expect(raster).toHaveAttribute('src','data:image/png;base64,'+png.toString('base64'));
  await expect.poll(()=>views.some(v=>v.status===200&&v.worker&&v.headers['content-security-policy']?.includes('sandbox allow-scripts allow-downloads'))).toBe(true);
  const dl=page.waitForEvent('download');await page.getByRole('button',{name:'Download practice workbook'}).click();const downloaded=await dl;
  expect(downloaded.suggestedFilename()).toBe(fixture.filename);expect(sha(await readFile(await downloaded.path()))).toBe(sha(xlsx));
  await page.locator('#lock').click();await expect(page.locator('#reader')).toBeHidden();await expect(page.locator('#open')).toBeDisabled();
  await context.setOffline(false);await expect(page.locator('#status')).toHaveText('Ready offline',{timeout:30000});
  const beforeReuse=[...calls.entries()];
  await page.locator('#download').click();await expect(page.locator('#download')).toBeEnabled({timeout:30000});
  await expect(page.locator('#status')).toHaveText('Ready offline',{timeout:30000});expect([...calls.entries()]).toEqual(beforeReuse);
  // A complete but corrupted local item is not trusted. Keep the other items
  // and re-fetch only the damaged bytes.
  await page.evaluate(async({owner,hash,size})=>await new Promise((resolve,reject)=>{
   const r=indexedDB.open('commonplace-restricted-learner-offline-v2',1);
   r.onsuccess=()=>{const db=r.result,tx=db.transaction('items','readwrite');tx.objectStore('items').put(new ArrayBuffer(size),JSON.stringify([owner,hash]));tx.oncomplete=()=>{db.close();resolve();};tx.onabort=()=>reject(tx.error);};r.onerror=()=>reject(r.error);
  }),{owner,hash:sha(xlsx),size:xlsx.length});
  await page.locator('#refresh').click();await expect(page.locator('#size')).toContainText('3 / 4 items',{timeout:30000});
  await page.locator('#download').click();await expect(page.locator('#status')).toHaveText('Ready offline',{timeout:30000});
  expect(calls.get('workbook/'+workbookId+'/1/practice')).toBe(2);expect(calls.get(first)).toBe(1);expect(calls.get(second)).toBe(2);
  const before=[...calls.entries()];
  // Changing a released file set removes it from current permission, not disk.
  release=false;await page.locator('#refresh').click();await expect(page.locator('#size')).toContainText('3 / 3 items',{timeout:30000});expect([...calls.entries()]).toEqual(before);
  currentOwner=other;await page.locator('#refresh').click();await expect(page.locator('#size')).toContainText('0 / 3 items',{timeout:30000});
  badSignature=true;await page.locator('#refresh').click();await expect(page.locator('#status')).toContainText('signature',{timeout:30000});
  await context.setOffline(true);await expect(page.locator('#open')).toBeDisabled();
  const retained=await page.evaluate(async()=>({
   owner:localStorage.getItem('commonplace_excel_preview_v1'),cache:await (await (await caches.open('owner-pack-sentinel')).match('/owner-sentinel')).text(),
   pending:await new Promise((resolve,reject)=>{const r=indexedDB.open('commonplace-restricted-learner-offline-v1',1);r.onsuccess=()=>{const db=r.result,q=db.transaction('outbox').objectStore('outbox').get('sentinel');q.onsuccess=()=>{db.close();resolve(q.result);};q.onerror=()=>reject(q.error);};r.onerror=()=>reject(r.error);})
  }));
  expect(retained).toEqual({owner:'owner-witness',cache:'keep',pending:{pending:true}});
 }finally{await context.setOffline(false);await page.goto('about:blank').catch(()=>{});server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});
