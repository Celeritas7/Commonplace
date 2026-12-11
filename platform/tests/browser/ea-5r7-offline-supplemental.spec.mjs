import {test,expect} from '@playwright/test';
import {createServer} from 'node:http';
import {generateKeyPairSync,sign,randomUUID,createHash} from 'node:crypto';
import {buildFixtureSectionCurriculum} from '../../acceptance/ea-5r2-section-curriculum.mjs';
import {buildOfflineOriginalLesson} from '../../acceptance/ea-5r7-offline-original-packet.mjs';
import {buildOfflineInventoryPlan} from '../../acceptance/ea-5r7-offline-inventory.mjs';
import {makeOfflineV2PublicAssets} from '../../acceptance/ea-5r7-offline-v2-browser.mjs';
import {offlinePublicResponse} from '../../acceptance/ea-5r6f-offline-browser.mjs';
import {validSupplementalCommand,supplementalAllowed} from '../../acceptance/ea-5r7-offline-supplemental-contract.mjs';
import {DEFAULT_PACKAGE} from '../../acceptance/ea-5r6b-packages.mjs';
import {canonicalRecordJSON} from '../../learning-records/record-contracts.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex'),same=(a,b)=>canonicalRecordJSON(a)===canonicalRecordJSON(b);
const scoped=await buildFixtureSectionCurriculum({mode:'disposable-only',sourceCommit:'b6dd40047a207e09a0e048640acdd2fc54807511',originalLearning:true});
const owner='10000000-0000-4000-8000-000000000001',other='10000000-0000-4000-8000-000000000002',lesson='Section_2_Study.html',key='lesson/2/'+lesson;
const pkg={id:DEFAULT_PACKAGE,version:1,title:'General office',description:'Reviewed',templates:Array(7).fill('general-office')};
test('authored reading, material and quiz are retained through cold resume, exact retry, conflict and owner change',async({page,context})=>{
 test.setTimeout(120000);
 const pair=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
 const signed=value=>{const payload=JSON.stringify(value);return {payload,signature:sign('sha256',Buffer.from(payload),{key:pair.privateKey,dsaEncoding:'ieee-p1363'}).toString('base64url')};};
 let origin,assets,currentOwner=owner,lost=true,forceConflict=false;
 const recordBase={version:1,revision:2,status:'published',section:2,lesson,packageId:pkg.id,packageVersion:1};
 const quiz={...recordBase,id:'10000000-0000-4000-8000-000000000003',kind:'quiz',title:'Authored quiz',blocks:[{kind:'question',prompt:'Choose a function',choices:['SUM','COUNT']}]};
 const material={...recordBase,id:'10000000-0000-4000-8000-000000000004',kind:'explanation',title:'Authored reading',blocks:[{kind:'paragraph',text:'Practice the SUM function.'}]};
 const records=[quiz,material];
 const leases=new Map(),commands=[],receipts=new Map(),session='a'.repeat(64),expiry=Date.now()+3600000;
 const response=async(res,r)=>{res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));};
 const json=(res,v,status=200)=>response(res,new Response(JSON.stringify(v),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}}));
 const server=createServer(async(req,res)=>{
  try{
   const path=new URL(req.url,origin).pathname;
   if(assets.has(path))return await response(res,offlinePublicResponse(assets.get(path)));
   if(path==='/ea/session/check')return await json(res,{state:'ready',role:'learner',context:session});
   if(req.method!=='POST'||req.headers['x-cp-learner-context']!==session||req.headers.origin!==origin)return await json(res,{state:'denied'},403);
   if(path==='/learner/offline/v2/manifest'){
    const s={owner:currentOwner,mask:2,package:pkg,approvalExpiresAt:expiry,records:currentOwner===owner?records:[],workbooks:[],images:[]},issuedAt=Date.now();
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
   if(path==='/learner/offline/v2/supplemental-sync'){
    const q=input.command,e=q.event;commands.push(structuredClone(q));
    if(!validSupplementalCommand(q)||!supplementalAllowed(q,records)||q.scope.learnerId!==currentOwner||q.scope.packageId!==pkg.id||e.pageRevision!==l.packet.entry.pageRevision)
     return await json(res,{state:'denied'},403);
    const existing=receipts.get(e.eventId);
    if(existing)return await json(res,{state:'ok',value:existing});
    if(forceConflict)return await json(res,{state:'conflict'},409);
    const {op,...fields}=e,correct=e.answers.map(a=>a===0);
    const record={...fields,seq:receipts.size+1,packageId:pkg.id,packageVersion:1,title:e.kind==='reading'?'Lesson':records.find(r=>r.id===e.contentId).title,
     correct,score:correct.filter(Boolean).length,total:correct.length,recordedAt:new Date().toISOString()};
    receipts.set(e.eventId,record);
    if(lost){lost=false;res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store','Connection':'close'});res.end('{"state":"ok","value":');return;}
    return await json(res,{state:'ok',value:record});
   }
   return await json(res,{state:'denied'},404);
  }catch{if(!res.headersSent)res.writeHead(500);res.end();}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 origin='http://127.0.0.1:'+server.address().port;assets=makeOfflineV2PublicAssets(pair.publicKey.export({format:'jwk'}),origin,{originalSync:true,supplementalSync:true});
 const url=origin+'/saved-study-v2/';
 const count=page.locator('#supplement-count'),status=page.locator('#supplement-sync-status'),sync=page.locator('#supplement-sync'),sup=page.locator('#supplements');
 const open=async()=>{await expect(page.locator('#open')).toBeEnabled({timeout:20000});await page.locator('#open').click();await expect(sup.getByRole('button',{name:'Mark lesson as read'})).toBeVisible({timeout:15000});};
 const mark=async(label,n)=>{await sup.getByRole('button',{name:label}).click();await expect(count).toContainText(n+' pending',{timeout:15000});};
 try{
  await page.goto(url);await expect(page.locator('#download')).toBeEnabled({timeout:30000});await page.locator('#download').click();
  await expect(page.locator('#status')).toHaveText('Ready offline',{timeout:30000});
  await context.setOffline(true);await page.goto('about:blank');await page.goto(url);await open();
  await mark('Mark lesson as read',1);await mark('Mark material complete',2);
  await sup.getByRole('button',{name:'Save quiz responses'}).click();await expect(sup).toContainText('Answer every question first.');
  await sup.getByRole('radio',{name:'SUM'}).check();await mark('Save quiz responses',3);await expect(sup).toContainText('Score pending server grading.');
  await page.goto('about:blank');await page.goto(url);await open();await expect(count).toContainText('3 pending');
  await context.setOffline(false);await expect(sync).toBeEnabled({timeout:30000});await sync.click();
  await expect(status).toContainText('Authored receipt unreadable',{timeout:30000});await expect(count).toContainText('3 pending');
  expect(receipts.size).toBe(1);expect(commands).toHaveLength(1);
  await expect(sync).toBeEnabled();await sync.click();await expect(status).toContainText('3 synchronized;', {timeout:30000});
  await expect(count).toContainText('0 pending · 0 need recovery · 3 synchronized');expect(commands[0]).toEqual(commands[1]);expect(receipts.size).toBe(3);
  expect([...receipts.values()].find(r=>r.kind==='quiz').score).toBe(1);
  await context.setOffline(true);await open();await mark('Mark material complete',1);forceConflict=true;
  await context.setOffline(false);await expect(sync).toBeEnabled({timeout:30000});await sync.click();await expect(status).toContainText('1 new conflicts',{timeout:30000});
  await expect(count).toContainText('0 pending · 1 need recovery · 3 synchronized');
  currentOwner=other;await page.locator('#refresh').click();await expect(count).toContainText('0 pending · 0 need recovery · 0 synchronized',{timeout:30000});
  currentOwner=owner;await page.locator('#refresh').click();await expect(count).toContainText('0 pending · 1 need recovery · 3 synchronized',{timeout:30000});
 }finally{await context.setOffline(false);await page.goto('about:blank').catch(()=>{});server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});
