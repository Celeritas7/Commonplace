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
test('native offline formula checkpoint, quiz, cold resume, exact lost-response retry and dependent conflict retention',async({page,context})=>{
 test.setTimeout(120000);
 const pair=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
 const signed=value=>{const payload=JSON.stringify(value);return {payload,signature:sign('sha256',Buffer.from(payload),{key:pair.privateKey,dsaEncoding:'ieee-p1363'}).toString('base64url')};};
 let origin,assets,currentOwner=owner,lost=true,forceConflict=false;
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
   if(path==='/learner/offline/v2/original-sync'){
    const q=input.command;commands.push(structuredClone(q));
    if(!validOriginalCommand(q)||q.scope.learnerId!==currentOwner||q.scope.packageId!==pkg.id||q.target.pageRevision!==l.packet.entry.pageRevision||q.target.section!==2)
     return await json(res,{state:'denied'},403);
    const existing=receipts.get(q.operationId);
    if(existing)return await json(res,{state:'ok',value:{status:'duplicate',record:existing}});
    let record={seq:receipts.size+1,operationId:q.operationId,scope:q.scope,target:q.target,recordedAt:new Date().toISOString()};
    if(q.op==='save'){
     const revision=[...receipts.values()].filter(r=>r.kind==='worksheet'&&same(r.scope,q.scope)&&same(r.target,q.target)).at(-1)?.revision??0;
     if(forceConflict||q.expectedRevision!==revision)return await json(res,{state:'conflict',revision:forceConflict?revision+1:revision},409);
     record={...record,kind:'worksheet',revision:revision+1,checkpoint:q.checkpoint};
    }else{
     const answers=originalQuizDefinition(q.target.lesson,q.target.scenario).answers,correct=answers.map((a,i)=>a===q.answers[i]);
     record={...record,kind:'quiz',title:'Original quiz',answers:q.answers,correct,score:correct.filter(Boolean).length,total:correct.length};
    }
    receipts.set(q.operationId,record);
    // Commit before withholding the receipt. Sending a complete HTTP response with
    // an incomplete JSON body prevents Chromium's transparent transport retry
    // from turning the first explicit sync into a successful duplicate request.
    if(lost){
     lost=false;
     res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store','Connection':'close'});
     res.end('{"state":"ok","value":');return;
    }
    return await json(res,{state:'ok',value:{status:'saved',record}});
   }
   return await json(res,{state:'denied'},404);
  }catch{if(!res.headersSent)res.writeHead(500);res.end();}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 origin='http://127.0.0.1:'+server.address().port;assets=makeOfflineV2PublicAssets(pair.publicKey.export({format:'jwk'}),origin,{originalSync:true});
 const url=origin+'/saved-study-v2/';
 const frame=()=>page.frameLocator('#frame iframe');
 const offlineOpen=async()=>{await expect(page.locator('#open')).toBeEnabled({timeout:20000});await page.locator('#open').click();
  await expect(frame().locator('#ea-original-learning')).toBeAttached({timeout:15000});await frame().locator('#ea-original-learning > summary').click();
  await expect(frame().locator('#ea-original-status')).toContainText('Offline saved study is ready.',{timeout:15000});};
 const save=async(value,pendingCount,confirmedCount)=>{
  await frame().getByRole('tab',{name:'Practice',exact:true}).click();await frame().locator('#f1-formula').fill(value);
  const button=frame().locator('#ea-original-save');
  await button.click();
  await expect(frame().locator('#ea-original-status')).toHaveText('Worksheet saved on this device. Pending synchronization.',{timeout:15000});
  await expect(button).toBeEnabled();
  // A repeated identical status is not evidence that this capture committed.
  // Wait for this exact durable journal count before editing or reconnecting.
  await expect(page.locator('#original-count')).toHaveText(pendingCount+' pending · 0 need recovery · '+confirmedCount+' synchronized (this account).',{timeout:15000});
 };
 try{
  await page.goto(url);await expect(page.locator('#download')).toBeEnabled({timeout:30000});await page.locator('#download').click();
  await expect(page.locator('#status')).toHaveText('Ready offline',{timeout:30000});
  await context.setOffline(true);await page.goto('about:blank');await page.goto(url);await offlineOpen();
  // A native form submit must reach its reviewed local handler, but no form
  // may navigate or transmit its values. Check actual CSP enforcement in the
  // sandboxed frame, not just the presence of a policy string.
  const boundary=await frame().locator('body').evaluate((body,origin)=>new Promise((resolve,reject)=>{
   const form=document.createElement('form');form.action=origin+'/offline-form-probe';form.method='post';body.append(form);
   let isolated=false;try{void parent.document;}catch{isolated=true;}
   const timer=setTimeout(()=>{form.remove();reject(Error('Expected form-action CSP violation'));},5000);
   const violation=event=>{
    if(event.effectiveDirective!=='form-action')return;
    clearTimeout(timer);document.removeEventListener('securitypolicyviolation',violation);form.remove();
    resolve({isolated,opaque:self.origin==='null',directive:event.effectiveDirective});
   };
   document.addEventListener('securitypolicyviolation',violation);form.submit();
  }),origin);
  expect(boundary).toEqual({isolated:true,opaque:true,directive:'form-action'});
  await save('=SUM(',1,0);
  await save('=SUM(A1',2,0);
  await frame().getByRole('tab',{name:'Quiz',exact:true}).click();await frame().locator('#f1-options input').first().check();
  await frame().getByRole('button',{name:'Check answer',exact:true}).click();
  await expect(frame().locator('#ea-original-status')).toContainText('Score pending server grading.');
  await expect(frame().locator('#f1-quiz-feedback')).not.toBeEmpty();
  await expect(page.locator('#original-count')).toContainText('3 pending');
  await page.goto('about:blank');await page.goto(url);await offlineOpen();
  await frame().locator('#ea-original-confirm-load').check();await frame().locator('#ea-original-resume').click();
  await expect(frame().locator('#ea-original-status')).toContainText('Pending worksheet restored');
  await expect(frame().locator('#f1-formula')).toHaveValue('=SUM(A1');
  await context.setOffline(false);await expect(page.locator('#original-sync')).toBeEnabled({timeout:30000});
  await page.locator('#original-sync').click();await expect(page.locator('#original-sync')).toBeEnabled({timeout:30000});
  await expect(page.locator('#original-sync-status')).toContainText('Synchronization receipt unreadable. Pending work retained');
  await expect(page.locator('#original-count')).toContainText('3 pending · 0 need recovery · 0 synchronized');
  expect(receipts.size).toBe(1);expect(commands).toHaveLength(1);
  await page.locator('#original-sync').click();await expect(page.locator('#original-sync-status')).toContainText('3 synchronized;', {timeout:30000});
  await expect(page.locator('#original-count')).toContainText('0 pending · 0 need recovery · 3 synchronized');
  expect(receipts.size).toBe(3);expect(commands[0]).toEqual(commands[1]);expect(commands.filter(q=>q.op==='save').map(q=>q.expectedRevision)).toEqual([0,0,1]);
  await context.setOffline(true);await offlineOpen();await save('=SUM(A2',1,3);await save('=SUM(A3',2,3);
  forceConflict=true;await context.setOffline(false);await expect(page.locator('#original-sync')).toBeEnabled({timeout:30000});
  const before=commands.length;await page.locator('#original-sync').click();
  await expect(page.locator('#original-sync-status')).toContainText('1 new conflicts; 1 held',{timeout:30000});
  expect(commands.length).toBe(before+1);expect(receipts.size).toBe(3);
  expect(commands.at(-1).expectedRevision).toBe(2);
  expect(commands.at(-1).checkpoint.state.formula).toBe('=SUM(A2');
  await expect(page.locator('#original-count')).toContainText('1 pending · 1 need recovery · 3 synchronized');
  currentOwner=other;await page.locator('#refresh').click();await expect(page.locator('#original-count')).toContainText('0 pending · 0 need recovery · 0 synchronized',{timeout:30000});
  currentOwner=owner;await page.locator('#refresh').click();await expect(page.locator('#original-count')).toContainText('1 pending · 1 need recovery · 3 synchronized',{timeout:30000});
 }finally{await context.setOffline(false);await page.goto('about:blank').catch(()=>{});server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});
