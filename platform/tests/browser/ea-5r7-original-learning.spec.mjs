import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {createRequestCore} from '../../acceptance/ea-5r2-request-core.mjs';
import {buildFixtureSectionCurriculum} from '../../acceptance/ea-5r2-section-curriculum.mjs';
import {pages} from '../../acceptance/ea-5r2-section-runtime.mjs';
import {createOriginalLearningRuntime} from '../../acceptance/ea-5r7-original-runtime.mjs';
import {DEFAULT_PACKAGE} from '../../acceptance/ea-5r6b-packages.mjs';
import {validOriginalCommand,originalQuizDefinition} from '../../acceptance/ea-5r7-original-contract.mjs';
import {canonicalRecordJSON} from '../../learning-records/record-contracts.mjs';

const origin='https://original-study-browser.example.invalid',anchor='a'.repeat(64),token='c'.repeat(64);
const uid=n=>'20000000-0000-4000-8000-'+String(n).padStart(12,'0');
const cookies={flow:'__Host-cp_excel_flow',admin:'__Host-cp_excel_admin',learner:'__Host-cp_excel_learner'};
const pkg={id:DEFAULT_PACKAGE,version:1,title:'General office',description:'Reviewed',templates:Array(7).fill('general-office')};
const scoped=await buildFixtureSectionCurriculum({mode:'disposable-only',sourceCommit:'39d72df75b1f9b6ac44591b39f44aa8736ee8631',originalLearning:true});
const originalRuntime=createOriginalLearningRuntime({scoped});
const same=(a,b)=>canonicalRecordJSON(a)===canonicalRecordJSON(b);
const c=(page,key)=>page.locator('#ea-original-'+key);
const tab=(page,name)=>page.getByRole('tab',{name,exact:true});
async function ready(page){await expect(c(page,'status')).toContainText(/Saved study is ready|pending save was recovered/,{timeout:15000});await expect(page.locator('html')).not.toHaveAttribute('data-ea-locked','');await page.locator('#ea-original-learning > summary').click();}
async function save(page){await c(page,'save').click();await expect(c(page,'status')).toContainText('Worksheet saved to your account.');}
async function resume(page){await c(page,'confirm-load').check();await c(page,'resume').click();await expect(c(page,'status')).toContainText('Saved worksheet loaded.');}
async function load(page){await c(page,'confirm-load').check();await c(page,'load').click();await expect(c(page,'status')).toContainText('Saved worksheet loaded.');}

async function fixture(page){
 const state={owner:uid(1),active:true,rows:[],commands:[],lostResponse:false,pauseLoad:null,waitingLoads:0};
 const scope=()=>({learnerId:state.owner,packageId:pkg.id,packageVersion:pkg.version});
 const current=row=>same(row.scope,scope())&&row.target.scenario===pkg.templates[row.target.section-1];
 const key=t=>canonicalRecordJSON(t);
 async function original(b,t,q){
  if(!state.active||b!==anchor||t!==token||!validOriginalCommand(q))return null;
  if(q.op==='context')return {...scope(),mask:127,templates:pkg.templates};
  if(q.scope&&!same(q.scope,scope()))return null;
  if(q.target&&q.target.scenario!==pkg.templates[q.target.section-1])return null;
  if(q.op==='load'){const record=state.rows.filter(r=>r.kind==='worksheet'&&current(r)&&key(r.target)===key(q.target)).at(-1)??null;return {revision:record?.revision??0,record};}
  if(q.op==='resume')return {record:state.rows.filter(r=>r.kind==='worksheet'&&current(r)&&r.target.section===q.section&&r.target.page===q.page&&r.target.pageRevision===q.pageRevision).at(-1)??null};
  if(!['save','quiz'].includes(q.op))return null;
  state.commands.push(structuredClone(q));const previous=state.rows.find(r=>r.operationId===q.operationId&&current(r));
  if(previous)return {status:'duplicate',record:previous};
  const common={seq:state.rows.length+1,operationId:q.operationId,scope:scope(),target:q.target,recordedAt:'2026-12-08T00:00:00.000Z'};
  let record;
  if(q.op==='save'){
   const revision=state.rows.filter(r=>r.kind==='worksheet'&&current(r)&&key(r.target)===key(q.target)).at(-1)?.revision??0;
   if(q.expectedRevision!==revision)return {status:'conflict',revision};
   record={...common,kind:'worksheet',revision:revision+1,checkpoint:q.checkpoint};
  }else{
   const definition=originalQuizDefinition(q.target.lesson,q.target.scenario),correct=q.answers.map((a,i)=>a===definition.answers[i]);
   record={...common,kind:'quiz',title:'Original '+q.target.lesson,answers:q.answers,correct,score:correct.filter(Boolean).length,total:correct.length};
  }
  state.rows.push(record);return {status:'saved',record};
 }
 const store={learnerPackage:async(b,t)=>b===anchor&&t===token&&state.active?{mask:127,package:pkg}:null,
  learnerContent:async()=>[],learnerPerformance:async()=>null,learnerOriginalLearning:original};
 const handle=createRequestCore({origin,cookies,administrator:{email:'admin@example.invalid',sub:'owner'},profile:{issuer:'https://accounts.example.invalid',clientId:'fixture',authorizationEndpoint:'https://accounts.example.invalid/auth'},verify:async()=>{throw Error('No OAuth network');},store,scoped,adminStudio:true,packagesEnabled:true,contentEnabled:true,performanceEnabled:true,originalRuntime,readShell:()=>null});
 await page.context().route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url());if(url.origin!==origin)return route.abort();
  const q=request.method()==='POST'?request.postDataJSON():null;
  const response=await handle(new Request(url,{method:request.method(),headers:await request.allHeaders(),body:request.method()==='POST'?request.postDataBuffer():undefined}));
  if(q?.op==='resume'&&state.pauseLoad){state.waitingLoads++;await state.pauseLoad;}
  if(state.lostResponse&&['save','quiz'].includes(q?.op)){state.lostResponse=false;return route.abort('failed');}
  await route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:Buffer.from(await response.arrayBuffer())});
 });
 await page.context().addCookies([{name:cookies.flow,value:anchor,url:origin,secure:true,httpOnly:true,sameSite:'Lax'},{name:cookies.learner,value:token,url:origin,secure:true,httpOnly:true,sameSite:'Lax'}]);
 return state;
}

test('all fourteen original pages retain the interface, save and resume native worksheet state, and record explicit original quiz checks',async({page})=>{
 test.setTimeout(150000);const state=await fixture(page),errors=[];page.on('pageerror',e=>errors.push(e.message));
 for(const [index,group] of pages.entries())for(const name of group){
  await page.goto(origin+'/excel/section-'+(index+1)+'/'+name);await ready(page);
  await expect(page.locator('#r4-released-review,#r4-curriculum-review')).toHaveCount(0);
  await save(page);expect(state.rows.at(-1).kind,name).toBe('worksheet');
  await page.reload();await ready(page);await resume(page);
  await tab(page,'Quiz').click();
  const groups=await page.locator('input[type=radio]:visible').evaluateAll(inputs=>[...new Set(inputs.map(input=>input.name))]);
  // Choose the first displayed choice in each original radio group. The test
  // backend independently grades against the immutable native catalog.
  for(const groupName of groups)await page.locator('input[type=radio]:visible').evaluateAll((inputs,name)=>{inputs.find(input=>input.name===name).click();},groupName);
  const check=page.getByRole('button',{name:name==='Section_1_Study.html'?'Check answers':name==='Section_7_Refresh.html'?'Check quiz':'Check answer',exact:true});
  await check.click();await expect(c(page,'status')).toContainText('Original quiz saved:');
  expect(state.rows.at(-1).kind,name).toBe('quiz');expect(state.rows.at(-1).target.page).toBe(name);
 }
 expect(state.rows.filter(r=>r.kind==='worksheet')).toHaveLength(14);expect(state.rows.filter(r=>r.kind==='quiz')).toHaveLength(14);expect(errors).toEqual([]);
});

test('native formula practice stays unchanged while a nondefault worksheet resumes; lost quiz responses stay isolated across accounts',async({page})=>{
 test.setTimeout(60000);const state=await fixture(page),url=origin+'/excel/section-2/Section_2_Study.html';
 await page.goto(url);await ready(page);await tab(page,'Practice').click();
 await page.locator('#f1-lesson').selectOption('average');await page.locator('#f1-independent').click();await page.locator('#f1-formula').fill('=AVERAGE(');
 await save(page);await page.reload();await ready(page);await resume(page);
 await expect(page.locator('#f1-lesson')).toHaveValue('average');await expect(page.locator('#f1-formula')).toHaveValue('=AVERAGE(');
 const before=state.rows.length;await page.locator('#f1-submit').click();expect(state.rows.length).toBe(before);await expect(page.locator('#f1-result')).toContainText('Task score:');
 await page.evaluate(async()=>{localStorage.setItem('commonplace_excel_preview_v1','keep-original-checklist');const r=indexedDB.open('commonplace-restricted-learner-offline-v1',1);await new Promise((resolve,reject)=>{r.onupgradeneeded=()=>{for(const n of ['meta','items','outbox'])r.result.createObjectStore(n);};r.onerror=reject;r.onsuccess=resolve;});const d=r.result,tx=d.transaction('outbox','readwrite');tx.objectStore('outbox').put({pending:'keep-exact-offline-work'},'sentinel');await new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=reject;});d.close();});
 await tab(page,'Quiz').click();await page.locator('#f1-options input').first().check();state.lostResponse=true;
 await page.getByRole('button',{name:'Check answer',exact:true}).click();await expect(c(page,'retry')).toBeEnabled();expect(state.rows.filter(r=>r.kind==='quiz')).toHaveLength(1);
 const frozen=state.commands.at(-1);state.owner=uid(2);await page.reload();await ready(page);
 await expect(c(page,'retry')).toBeDisabled();await expect(c(page,'status')).not.toContainText('recovered');
 state.owner=uid(1);await page.reload();await ready(page);await expect(c(page,'status')).toContainText('pending save was recovered');await c(page,'retry').click();await expect(c(page,'status')).toContainText('Original quiz saved:');
 expect(state.commands.at(-1)).toEqual(frozen);expect(state.rows.filter(r=>r.kind==='quiz')).toHaveLength(1);
 expect(await page.evaluate(async()=>{const r=indexedDB.open('commonplace-restricted-learner-offline-v1',1);await new Promise(resolve=>r.onsuccess=resolve);const d=r.result,tx=d.transaction('outbox'),get=tx.objectStore('outbox').get('sentinel');const value=await new Promise(resolve=>get.onsuccess=()=>resolve(get.result));d.close();return {value,checklist:localStorage.getItem('commonplace_excel_preview_v1')};})).toEqual({value:{pending:'keep-exact-offline-work'},checklist:'keep-original-checklist'});
});

test('concurrent worksheet saves retain the losing frozen version and explicit recovery makes the page usable again',async({page})=>{
 test.setTimeout(60000);const state=await fixture(page),url=origin+'/excel/section-2/Section_2_Study.html';
 await page.goto(url);await ready(page);await tab(page,'Practice').click();await save(page);
 const other=await page.context().newPage();await other.goto(url);await ready(other);await load(other);await tab(other,'Practice').click();
 await page.bringToFront();await page.locator('#f1-formula').fill('=SUM(own draft');await other.bringToFront();await other.locator('#f1-formula').fill('=SUM(other draft');await save(other);await page.bringToFront();
 await c(page,'save').click();await expect(c(page,'status')).toContainText('Another tab or device saved');await expect(page.locator('#f1-formula')).toHaveValue('=SUM(own draft');expect(state.rows.filter(r=>r.kind==='worksheet')).toHaveLength(2);
 await page.locator('#f1-formula').fill('=SUM(newer unsaved draft');
 const download=page.waitForEvent('download');await c(page,'export').click();const recovery=JSON.parse(await readFile(await (await download).path(),'utf8'));
 expect(recovery.retained).toHaveLength(1);expect(recovery.retained[0].command.checkpoint.state.formula).toBe('=SUM(own draft');expect(recovery.checkpoint.state.formula).toBe('=SUM(newer unsaved draft');
 page.once('dialog',d=>d.accept());await c(page,'archive').click();await expect(c(page,'status')).toContainText('retained in device recovery');await expect(page.locator('#f1-formula')).toHaveValue('=SUM(newer unsaved draft');
 await load(page);await expect(page.locator('#f1-formula')).toHaveValue('=SUM(other draft');
 const rows=await page.evaluate(async()=>{const r=indexedDB.open('commonplace-excel-original-pending-v1',1);await new Promise(resolve=>r.onsuccess=resolve);const d=r.result,get=d.transaction('pending').objectStore('pending').getAll();const result=await new Promise(resolve=>get.onsuccess=()=>resolve(get.result));d.close();return result;});
 expect(rows).toHaveLength(1);expect(rows[0].archived).toBe(true);expect(rows[0].command.checkpoint.state.formula).toBe('=SUM(own draft');await other.close();
});

test('delayed resume preserves intervening edits and query recovery retains failure history without granting export credit',async({page})=>{
 test.setTimeout(60000);const state=await fixture(page),url=origin+'/excel/section-7/Section_7_Refresh.html',q=name=>page.locator('#f6d-'+name);
 await page.goto(url);await ready(page);await tab(page,'Practice').click();await q('create').click();await q('updated-source').click();await q('refresh').click();
 for(const kind of ['missing','invalid']){await q(kind+'-source').click();await q('refresh').click();}
 const original=await q('original-result').innerText(),last=await q('last-result').innerText(),error=await q('error').innerText();
 await q('source').fill('unfinished source');await q('trim').selectOption('no');await save(page);await page.reload();await ready(page);await resume(page);
 await expect(q('source')).toHaveValue('unfinished source');await expect(q('trim')).toHaveValue('no');expect(await q('original-result').innerText()).toBe(original);expect(await q('last-result').innerText()).toBe(last);expect(await q('error').innerText()).toBe(error);
 await tab(page,'Quiz').click();await q('quiz-check').click();await expect(c(page,'status')).toContainText('Original quiz saved: 0 / 3');expect(state.rows.at(-1).answers).toEqual([null,null,null]);
 await tab(page,'Practice').click();let release;state.pauseLoad=new Promise(resolve=>{release=resolve;});await c(page,'confirm-load').check();await c(page,'resume').click();await expect.poll(()=>state.waitingLoads).toBe(1);await q('source').fill('edited during load');release();state.pauseLoad=null;
 await expect(c(page,'status')).toContainText('Worksheet changed during the read');await expect(q('source')).toHaveValue('edited during load');
});
