import {test,expect} from '@playwright/test';
import {createServer} from 'node:http';
import {generateKeyPairSync,sign,randomUUID,createHash} from 'node:crypto';
import {buildFixtureSectionCurriculum} from '../../acceptance/ea-5r2-section-curriculum.mjs';
import {buildOfflineOriginalLesson} from '../../acceptance/ea-5r7-offline-original-packet.mjs';
import {buildOfflineInventoryPlan} from '../../acceptance/ea-5r7-offline-inventory.mjs';
import {makeOfflineV2PublicAssets} from '../../acceptance/ea-5r7-offline-v2-browser.mjs';
import {offlinePublicResponse} from '../../acceptance/ea-5r6f-offline-browser.mjs';
import {validOriginalCommand,originalQuizDefinition} from '../../acceptance/ea-5r7-original-contract.mjs';
import {DEFAULT_PACKAGE} from '../../acceptance/ea-5r6b-packages.mjs';
import {canonicalRecordJSON} from '../../learning-records/record-contracts.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex'),same=(a,b)=>canonicalRecordJSON(a)===canonicalRecordJSON(b);
const scoped=await buildFixtureSectionCurriculum({mode:'disposable-only',sourceCommit:'b6dd40047a207e09a0e048640acdd2fc54807511',originalLearning:true});
const owner='10000000-0000-4000-8000-000000000001',other='10000000-0000-4000-8000-000000000002',lesson='Section_2_Study.html',key='lesson/2/'+lesson;
const pkg={id:DEFAULT_PACKAGE,version:1,title:'General office',description:'Reviewed',templates:Array(7).fill('general-office')};
test('existing server worksheet revision is recovered explicitly; device and server choices resolve conflicts without removing records',async({page,context})=>{
 test.setTimeout(120000);
 const pair=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
 const signed=value=>{const payload=JSON.stringify(value);return {payload,signature:sign('sha256',Buffer.from(payload),{key:pair.privateKey,dsaEncoding:'ieee-p1363'}).toString('base64url')};};
 let origin,assets,currentOwner=owner,seeded=null;
 const leases=new Map(),commands=[],recoveries=[],receipts=new Map(),session='a'.repeat(64),expiry=Date.now()+3600000;
 const response=async(res,r)=>{res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));};
 const json=(res,v,status=200)=>response(res,new Response(JSON.stringify(v),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}}));
 // Server worksheets per exact target. An online save from another device is
 // modelled as an existing revision this device has never seen.
 const latest=q=>[...receipts.values()].filter(r=>r.kind==='worksheet'&&same(r.scope,q.scope)&&same(r.target,q.target)).sort((a,b)=>a.revision-b.revision).at(-1)??null;
 const online=(q,formula)=>{const prior=latest(q),record={seq:receipts.size+1,operationId:randomUUID(),scope:q.scope,target:q.target,recordedAt:new Date().toISOString(),
  kind:'worksheet',revision:(prior?.revision??0)+1,checkpoint:{...q.checkpoint,state:{...q.checkpoint.state,formula}}};receipts.set(record.operationId,record);return record;};
 const server=createServer(async(req,res)=>{
  try{
   const path=new URL(req.url,origin).pathname;
   if(assets.has(path))return await response(res,offlinePublicResponse(assets.get(path)));
   if(path==='/ea/session/check')return await json(res,{state:'ready',role:'learner',context:session});
   if(req.method!=='POST'||req.headers['x-cp-learner-context']!==session||req.headers.origin!==origin)return await json(res,{state:'denied'},403);
   if(path==='/learner/offline/v2/manifest'){
    const s={owner:currentOwner,mask:2,package:pkg,approvalExpiresAt:expiry,records:[],workbooks:[],images:[]},issuedAt=Date.now();
    const packet=buildOfflineOriginalLesson(scoped,{owner:s.owner,mask:s.mask,package:s.package,records:s.records},2,lesson,origin);
    const plan=buildOfflineInventoryPlan(s,[packet.entry],{issuedAt,hours:1});
    const t={schema:'cp-excel-offline-ticket/2',origin,leaseId:randomUUID(),owner:s.owner,packageId:pkg.id,packageVersion:1,mask:2,issuedAt,expiresAt:plan.expiresAt,inventorySha256:plan.inventorySha256,planSha256:sha(JSON.stringify(plan))};
    const ticket=signed(t),proof=signed({schema:'cp-excel-offline-item/2',origin,leaseId:t.leaseId,planSha256:t.planSha256,key,bytes:packet.entry.bytes,sha256:packet.entry.sha256});
    leases.set(t.leaseId,{owner:s.owner,ticket,proof,packet});
    return await json(res,{state:'ok',value:signed({schema:'cp-excel-offline-manifest/2',ticket,plan,packageTitle:pkg.title,workbooks:[],proofs:[{key,token:proof}]})});
   }
   const chunks=[];for await(const b of req)chunks.push(b);const input=JSON.parse(Buffer.concat(chunks).toString());
   const t=JSON.parse(input.ticket.payload),l=leases.get(t.leaseId);
   if(!l||l.owner!==currentOwner||!same(l.ticket,input.ticket)||!same(l.proof,input.proof))return await json(res,{state:'denied'},403);
   if(path==='/learner/offline/v2/item')return await response(res,new Response(l.packet.bytes,{headers:{'Content-Type':'application/octet-stream','Cache-Control':'no-store'}}));
   const q=input.command;
   if(!validOriginalCommand(q)||q.scope.learnerId!==currentOwner||q.scope.packageId!==pkg.id||q.target.pageRevision!==l.packet.entry.pageRevision||q.target.section!==2)
    return await json(res,{state:'denied'},403);
   if(path==='/learner/offline/v2/original-recover'){
    if(q.op!=='load'||Object.keys(q).length!==3)return await json(res,{state:'invalid'},400);
    recoveries.push(structuredClone(q));const record=latest(q);
    return await json(res,{state:'ok',value:{revision:record?.revision??0,record}});
   }
   if(path==='/learner/offline/v2/original-sync'&&q.op==='save'){
    commands.push(structuredClone(q));
    const existing=receipts.get(q.operationId);
    if(existing)return await json(res,{state:'ok',value:{status:'duplicate',record:existing}});
    // The first device save meets two earlier online revisions.
    if(!seeded){seeded=online(q,'=SUM(server one)');online(q,'=SUM(server two)');}
    const revision=latest(q)?.revision??0;
    if(q.expectedRevision!==revision)return await json(res,{state:'conflict',revision},409);
    const record={seq:receipts.size+1,operationId:q.operationId,scope:q.scope,target:q.target,recordedAt:new Date().toISOString(),kind:'worksheet',revision:revision+1,checkpoint:q.checkpoint};
    receipts.set(q.operationId,record);
    return await json(res,{state:'ok',value:{status:'saved',record}});
   }
   return await json(res,{state:'denied'},404);
  }catch{if(!res.headersSent)res.writeHead(500);res.end();}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 origin='http://127.0.0.1:'+server.address().port;assets=makeOfflineV2PublicAssets(pair.publicKey.export({format:'jwk'}),origin,{originalSync:true,originalRecovery:true});
 const url=origin+'/saved-study-v2/';
 const frame=()=>page.frameLocator('#frame iframe');
 const counted=(pending,conflicts,confirmed,resolved)=>pending+' pending · '+conflicts+' need recovery · '+confirmed+' synchronized'+(resolved?' · '+resolved+' resolved':'')+' (this account).';
 const offlineOpen=async()=>{await expect(page.locator('#open')).toBeEnabled({timeout:20000});await page.locator('#open').click();
  await expect(frame().locator('#ea-original-learning')).toBeAttached({timeout:15000});await frame().locator('#ea-original-learning > summary').click();
  await expect(frame().locator('#ea-original-status')).toContainText('Offline saved study is ready.',{timeout:15000});};
 const save=async(value,expected)=>{
  await frame().getByRole('tab',{name:'Practice',exact:true}).click();await frame().locator('#f1-formula').fill(value);
  const button=frame().locator('#ea-original-save');await button.click();
  await expect(frame().locator('#ea-original-status')).toHaveText('Worksheet saved on this device. Pending synchronization.',{timeout:15000});
  await expect(button).toBeEnabled();
  await expect(page.locator('#original-count')).toHaveText(expected,{timeout:15000});
 };
 const reconnect=async()=>{await context.setOffline(false);await expect(page.locator('#original-sync')).toBeEnabled({timeout:30000});};
 const syncNow=async text=>{await page.locator('#original-sync').click();await expect(page.locator('#original-sync-status')).toContainText(text,{timeout:30000});};
 const conflict=()=>page.locator('#original-recovery .original-conflict');
 try{
  await page.goto(url);await expect(page.locator('#download')).toBeEnabled({timeout:30000});await page.locator('#download').click();
  await expect(page.locator('#status')).toHaveText('Ready offline',{timeout:30000});
  await expect(page.locator('#original-recovery')).toBeHidden();
  await context.setOffline(true);await page.goto('about:blank');await page.goto(url);await offlineOpen();
  await save('=SUM(A1',counted(1,0,0));await save('=SUM(A2',counted(2,0,0));
  // A worksheet already saved online (revision 2) conflicts with revision 0.
  await reconnect();await syncNow('0 synchronized; 1 new conflicts; 1 held');
  await expect(page.locator('#original-count')).toHaveText(counted(1,1,0));
  expect(commands.map(q=>q.expectedRevision)).toEqual([0]);
  await expect(conflict()).toHaveCount(1);
  await expect(conflict()).toContainText('expected server revision 0; the server has revision 2.');
  await expect(conflict().getByRole('button',{name:'Keep device copy'})).toHaveCount(0);
  const before=structuredClone([...receipts.values()]);
  await conflict().getByRole('button',{name:'Get server copy'}).click();
  await expect(page.locator('#original-sync-status')).toHaveText('Server copy retrieved. Choose which worksheet to keep; nothing has been replaced yet.',{timeout:30000});
  await expect(conflict()).toContainText('Server copy: revision 2');
  expect(recoveries).toHaveLength(1);expect(recoveries[0].target).toEqual(commands[0].target);
  expect([...receipts.values()]).toEqual(before);expect(commands).toHaveLength(1);
  await expect(page.locator('#original-count')).toHaveText(counted(1,1,0));
  // Keep the device copy: the newest device checkpoint is queued once at the
  // recovered revision; the conflicting chain is retained as resolved.
  await conflict().getByRole('button',{name:'Keep device copy'}).click();
  await expect(page.locator('#original-sync-status')).toContainText('Device copy queued as the next server revision. Sync to send it. 2 earlier saves retained',{timeout:30000});
  await expect(page.locator('#original-count')).toHaveText(counted(1,0,0,2));
  await expect(page.locator('#original-recovery')).toBeHidden();
  await syncNow('1 synchronized; 0 new conflicts; 0 held');
  expect(commands.at(-1).expectedRevision).toBe(2);expect(commands.at(-1).checkpoint.state.formula).toBe('=SUM(A2');
  expect(latest(commands.at(-1)).revision).toBe(3);expect(receipts.size).toBe(3);
  await expect(page.locator('#original-count')).toHaveText(counted(0,0,1,2));
  // Another device saves online while this one is offline.
  online(commands.at(-1),'=SUM(other device)');
  await context.setOffline(true);await offlineOpen();
  await save('=SUM(B1',counted(1,0,1,2));
  await reconnect();await syncNow('0 synchronized; 1 new conflicts; 0 held');
  expect(commands.at(-1).expectedRevision).toBe(3);
  await expect(conflict()).toContainText('expected server revision 3; the server has revision 4.');
  await conflict().getByRole('button',{name:'Get server copy'}).click();
  await expect(conflict()).toContainText('Server copy: revision 4',{timeout:30000});
  const sent=commands.length;
  await conflict().getByRole('button',{name:'Keep server copy'}).click();
  await expect(page.locator('#original-sync-status')).toContainText('Server copy kept on this device. 1 device saves retained for export.',{timeout:30000});
  await expect(page.locator('#original-count')).toHaveText(counted(0,0,1,3));
  expect(commands).toHaveLength(sent);expect(receipts.size).toBe(4);
  // The kept server copy is what this device restores, and the next save
  // chains from the recovered revision.
  await context.setOffline(true);await offlineOpen();
  await frame().locator('#ea-original-confirm-load').check();await frame().locator('#ea-original-resume').click();
  await expect(frame().locator('#ea-original-status')).toContainText('Previously synchronized worksheet restored.');
  await expect(frame().locator('#f1-formula')).toHaveValue('=SUM(other device)');
  await save('=SUM(B2',counted(1,0,1,3));
  await reconnect();await syncNow('1 synchronized; 0 new conflicts; 0 held');
  expect(commands.at(-1).expectedRevision).toBe(4);expect(latest(commands.at(-1)).revision).toBe(5);
  await expect(page.locator('#original-count')).toHaveText(counted(0,0,2,3));
  // Exported recovery copy keeps every resolved device save; no ticket or proof.
  const download=page.waitForEvent('download');await page.locator('#original-export').click();
  const exported=JSON.parse(await (await download).createReadStream().then(async s=>{const c=[];for await(const b of s)c.push(b);return Buffer.concat(c).toString();}));
  expect(exported.rows.filter(r=>r.state==='resolved').map(r=>[r.command.checkpoint.state.formula,r.resolution.choice])).toEqual([['=SUM(A1','device'],['=SUM(A2','device'],['=SUM(B1','server']]);
  expect(exported.rows.some(r=>'ticket' in r||'proof' in r)).toBe(false);
  expect(exported.rows.find(r=>r.recovery?.revision===4).recovery.record.checkpoint.state.formula).toBe('=SUM(other device)');
  // Another account neither sees nor can resolve this journal.
  currentOwner=other;await page.locator('#refresh').click();await expect(page.locator('#original-count')).toHaveText(counted(0,0,0),{timeout:30000});
  await expect(page.locator('#original-recovery')).toBeHidden();
 }finally{await context.setOffline(false);await page.goto('about:blank').catch(()=>{});server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});
