import {test,expect} from '@playwright/test';
import {createServer} from 'node:http';
import {buildStep4DeviceReview,DEVICE_REVIEW_PREFIX} from '../../acceptance/ea-5r7-step4-device-review.mjs';
// Serve the static bundle like GitHub Pages: plain files, no custom headers,
// no server routes. Every review API answer must come from the worker.
const types={html:'text/html; charset=utf-8',js:'application/javascript; charset=utf-8',svg:'image/svg+xml',webmanifest:'application/manifest+json',bin:'application/octet-stream'};
test('static Pages-style device review bundle: offline save, sync, simulated other device, recovery, resolution and learner switch',async({page,context})=>{
 test.setTimeout(120000);
 let assets,origin;const apiHits=[];
 const server=createServer((req,res)=>{
  const path=new URL(req.url,origin).pathname;
  if(path.startsWith('/learner/')||path.startsWith('/ea/')||path.startsWith('/__step4-review/'))apiHits.push(path);
  const a=req.method==='GET'?assets.get(path):null;
  if(!a){res.writeHead(404,{'Content-Type':'text/plain'});res.end('Not found');return;}
  const ext=path.endsWith('/')?'html':path.split('.').pop();
  res.writeHead(200,{'Content-Type':types[ext]??'application/octet-stream'});res.end(a.body);
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 origin='http://127.0.0.1:'+server.address().port;assets=await buildStep4DeviceReview({origin});
 const url=origin+DEVICE_REVIEW_PREFIX,frame=()=>page.frameLocator('#frame iframe');
 const counted=(pending,conflicts,confirmed,resolved)=>pending+' pending · '+conflicts+' need recovery · '+confirmed+' synchronized'+(resolved?' · '+resolved+' resolved':'')+' (this account).';
 const offlineOpen=async()=>{await expect(page.locator('#open')).toBeEnabled({timeout:20000});await page.locator('#open').click();
  await expect(frame().locator('#ea-original-learning')).toBeAttached({timeout:15000});await frame().locator('#ea-original-learning > summary').click();
  await expect(frame().locator('#ea-original-status')).toContainText('Offline saved study is ready.',{timeout:15000});};
 const save=async(value,expected)=>{
  await frame().getByRole('tab',{name:'Practice',exact:true}).click();await frame().locator('#f1-formula').fill(value);
  await frame().locator('#ea-original-save').click();
  await expect(frame().locator('#ea-original-status')).toHaveText('Worksheet saved on this device. Pending synchronization.',{timeout:15000});
  await expect(page.locator('#original-count')).toHaveText(expected,{timeout:15000});
 };
 const reconnect=async()=>{await context.setOffline(false);await expect(page.locator('#original-sync')).toBeEnabled({timeout:30000});};
 const syncNow=async text=>{await page.locator('#original-sync').click();await expect(page.locator('#original-sync-status')).toContainText(text,{timeout:30000});};
 const control=async(name,text)=>{await page.goto(url+'controls.html');await page.getByRole('button',{name}).click();await expect(page.locator('#state')).toContainText(text,{timeout:15000});await page.goto(url);};
 const conflict=()=>page.locator('#original-recovery .original-conflict');
 try{
  await page.goto(url);await expect(page.locator('#download')).toBeEnabled({timeout:30000});await page.locator('#download').click();
  await expect(page.locator('#status')).toHaveText('Ready offline',{timeout:30000});
  await context.setOffline(true);await page.goto('about:blank');await page.goto(url);await offlineOpen();
  await save('=SUM(A1',counted(1,0,0));
  await page.goto('about:blank');await page.goto(url);await offlineOpen();
  await frame().locator('#ea-original-confirm-load').check();await frame().locator('#ea-original-resume').click();
  await expect(frame().locator('#f1-formula')).toHaveValue('=SUM(A1');
  await reconnect();await syncNow('1 synchronized;');
  await control('Simulate an online save from another device','Another device saved revision 2');
  await context.setOffline(true);await offlineOpen();await save('=SUM(A2',counted(1,0,1));
  await reconnect();await syncNow('0 synchronized; 1 new conflicts');
  await expect(conflict()).toContainText('expected server revision 1; the server has revision 2.');
  await conflict().getByRole('button',{name:'Get server copy'}).click();
  await expect(conflict()).toContainText('Server copy: revision 2',{timeout:30000});
  await conflict().getByRole('button',{name:'Keep device copy'}).click();
  await expect(page.locator('#original-count')).toHaveText(counted(1,0,1,1),{timeout:30000});
  await syncNow('1 synchronized; 0 new conflicts; 0 held');
  await expect(page.locator('#original-count')).toHaveText(counted(0,0,2,1));
  await control('Switch test learner','test learner 2');
  await page.locator('#refresh').click();await expect(page.locator('#original-count')).toHaveText(counted(0,0,0),{timeout:30000});
  // No review API request ever reached the static host.
  expect(apiHits).toEqual([]);
 }finally{await context.setOffline(false);await page.goto('about:blank').catch(()=>{});server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});
