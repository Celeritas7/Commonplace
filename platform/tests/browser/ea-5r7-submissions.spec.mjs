import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {createSubmissionRuntime} from '../../acceptance/ea-5r7-submission-runtime.mjs';
const origin='https://submission-browser.example.invalid',context='a'.repeat(64);
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const workbookId=id(11),submissionId=id(12),memberId=id(13),pkg=id(1);
const workbook={id:workbookId,version:1,title:'Excel exercise',section:1,status:'published'};
const base={id:submissionId,workbookId,version:1,title:workbook.title,section:1,packageId:pkg,packageVersion:1,practiceSha256:'b'.repeat(64),filename:'Completed.xlsx',bytes:5000,sha256:'c'.repeat(64),submittedAt:'2026-12-07T00:00:00Z',review:null};
test('learner submission page uses the actual runtime, shows its own history and separates manual review',async({page})=>{
 const runtime=createSubmissionRuntime({inspectWorkbook:async()=>{throw Error('Not needed');}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());if(url.origin!==origin)return route.abort();
  const response=await runtime.handle(new Request(url,{method:req.method()}),url.pathname,{readAllowed:true,learnerContext:context,learnerSubmission:async()=>[{...base,review:{outcome:'revision_requested',note:'Review <b>the total</b>',reviewedAt:'2026-12-07T00:01:00Z'}}],learnerWorkbook:async()=>[workbook]});
  return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:Buffer.from(await response.arrayBuffer())});
 });
 await page.setViewportSize({width:390,height:844});await page.goto(origin+'/learner/workbooks/submissions');
 await expect(page.getByRole('heading',{name:'Workbook submissions',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Submit workbook'})).toBeVisible();
 await expect(page.getByText('Review <b>the total</b>',{exact:true})).toBeVisible();
 await expect(page.getByRole('link',{name:'Download my submitted file'})).toBeVisible();
 expect(await page.locator('b').count()).toBe(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 expect(errors).toEqual([]);
});
test('administrator reviews in existing Workbook Manager using explicit outcome and separate history',async({page})=>{
 const script=await readFile(new URL('../../admin/restricted-excel.mjs',import.meta.url),'utf8'),css=await readFile(new URL('../../admin/studio.css',import.meta.url),'utf8');
 const errors=[],writes=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 let record={...base,memberId,email:'learner@example.invalid'};
 const learner={id:memberId,email:record.email,status:'active',revision:2,section:'office.excel',identity_bound:true,last_sign_in_at:'2026-12-07T00:00:00Z',approval_expires:'9999-12-31T23:59:59Z',section_mask:1,approval_state:'registered'};
 await page.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());if(url.origin!==origin)return route.abort();
  if(url.pathname==='/admin/studio')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="cp-ea-admin-context" content="'+context+'"><meta name="cp-ea-section-permissions" content="seven"><meta name="cp-ea-packages" content="enabled"><meta name="cp-ea-workbooks" content="enabled"><meta name="cp-ea-submissions" content="enabled"><link rel="stylesheet" href="/admin/studio.css"><script type="module" src="/admin/studio.js"></script><main><div id="restricted-excel-admin"></div></main>'});
  if(url.pathname==='/admin/studio.js')return route.fulfill({contentType:'text/javascript',body:script});
  if(url.pathname==='/admin/studio.css')return route.fulfill({contentType:'text/css',body:css});
  if(req.headers()['x-cp-admin-context']!==context)return route.fulfill({status:401});
  const ok=value=>route.fulfill({json:{state:'ok',value}});
  if(url.pathname==='/admin/studio/snapshot')return ok({registration_mode:'preauthorized',window_open:false,open_until:null,members:[learner],access:[]});
  if(url.pathname==='/admin/studio/check')return ok(true);
  if(url.pathname==='/admin/packages')return ok({versions:[{id:pkg,version:1,title:'General office',description:'Reviewed',templates:Array(7).fill('general-office')}],assignments:[]});
  if(url.pathname==='/admin/workbooks')return ok({revision:0,versions:[],assignments:[],lessons:Array.from({length:7},(_,i)=>['Section_'+(i+1)+'_Study.html']),families:[{id:'D2',section:1}],usedBytes:0,limitBytes:16777216,fileLimit:2097152});
  if(url.pathname==='/admin/workbooks/submissions')return ok({records:[record],usedBytes:record.bytes,limitBytes:8388608,maxRecords:100,fileLimit:2097152});
  if(url.pathname==='/admin/workbooks/submissions/review'&&req.method()==='POST'){
   const q=req.postDataJSON();writes.push(q);record={...record,review:{outcome:q.outcome,note:q.note,reviewedAt:'2026-12-07T00:02:00Z'}};return ok(record);
  }
  return route.fulfill({status:404});
 });
 await page.setViewportSize({width:390,height:844});await page.goto(origin+'/admin/studio');
 await page.getByRole('navigation',{name:'Admin Studio workspace'}).getByRole('button',{name:'Workbooks',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Learner workbook submissions'})).toBeVisible();
 const entry=page.locator('.ea-workbook-manager details').filter({hasText:'learner@example.invalid · Excel exercise v1'});
 await expect(entry).toHaveCount(1);
 await entry.locator('summary').click();
 await entry.getByLabel('Review outcome').selectOption('accepted');
 await entry.getByLabel('Review feedback (optional)').fill('Correct formula.');
 await entry.getByRole('button',{name:'Save manual review'}).click();
 await expect(page.getByText('Saved. Current access verified.',{exact:true})).toBeVisible();
 expect(writes).toEqual([{op:'review',id:submissionId,expected:0,outcome:'accepted',note:'Correct formula.'}]);
 await expect(entry.locator('summary')).toContainText('Accepted');
 await entry.locator('summary').click();
 await expect(entry.getByText('Correct formula.',{exact:true})).toBeVisible();
 await expect(entry.getByRole('button',{name:'Save manual review'})).toHaveCount(0);
 expect(errors).toEqual([]);
});
