import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';

// Synthetic HTTP responses only. No live credentials, database, or provider.
const script=await readFile(new URL('../../admin/restricted-excel.mjs',import.meta.url),'utf8');
const css=await readFile(new URL('../../admin/studio.css',import.meta.url),'utf8');
const origin='https://admin-studio-fixture.example.invalid';
const context='a'.repeat(64);
const expires='2026-12-07T10:00:00.000Z';
const row=(i,email,status,extra={})=>({
 id:'00000000-0000-4000-8000-'+String(i).padStart(12,'0'),email,status,revision:1,
 section:status==='active'?'office.excel':null,identity_bound:status!=='pending',
 last_sign_in_at:status==='pending'?null:'2026-12-06T10:00:00.000Z',
 approval_expires:expires,section_mask:status==='active'?3:0,
 approval_state:status==='pending'?'pending':'registered',...extra
});
async function fixture(page,{emailOnly=false,packagesEnabled=false}={}){
 const members=[row(1,'active@example.invalid','active'),row(2,'pending@example.invalid','pending'),
  row(3,'revoked@example.invalid','revoked'),row(4,'verified@example.invalid','pending',{identity_bound:true,last_sign_in_at:'2026-12-06T10:00:00.000Z',approval_state:'verified'})];
 const versions=[{id:'00000000-0000-4000-8000-000000000001',version:1,title:'General office',description:'Reviewed examples',templates:Array(7).fill('general-office')}],assignments=[];
 const writes=[],errors=[];let deny=false;
 page.on('pageerror',error=>errors.push(error.message));
 page.on('dialog',dialog=>dialog.accept());
 await page.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url());
  if(url.origin!==origin){await route.abort();return;}
  if(url.pathname==='/admin/studio')return route.fulfill({contentType:'text/html',body:
   '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="cp-ea-admin-context" content="'+context+'"><meta name="cp-ea-section-permissions" content="seven">'+(packagesEnabled?'<meta name="cp-ea-packages" content="enabled">':'')+'<link rel="stylesheet" href="/admin/studio.css"><script type="module" src="/admin/studio.js"></script></head><body><main><h1>Admin Studio</h1><div id="restricted-excel-admin"></div></main></body></html>'});
  if(url.pathname==='/admin/studio.js')return route.fulfill({contentType:'text/javascript',body:script});
  if(url.pathname==='/admin/studio.css')return route.fulfill({contentType:'text/css',body:css});
  if(deny||request.headers()['x-cp-admin-context']!==context)return route.fulfill({status:401,body:'Denied'});
  const ok=value=>route.fulfill({json:{state:'ok',value}});
  if(url.pathname==='/admin/studio/snapshot')return ok({window_open:false,open_until:null,members,...(emailOnly?{registration_mode:'email-approval'}:{})});
  if(url.pathname==='/admin/studio/check')return ok(true);
  if(packagesEnabled&&url.pathname==='/admin/packages')return ok({versions,assignments});
  if(request.method()==='POST'){
   const body=request.postDataJSON();writes.push({path:url.pathname,body});
   if(packagesEnabled&&url.pathname==='/admin/packages/publish'){
    const p={id:body.id||'00000000-0000-4000-8000-000000000009',version:body.expected+1,title:body.title,description:body.description,templates:body.templates};
    versions.push(p);return ok(p);
   }
   if(packagesEnabled&&url.pathname==='/admin/packages/assign'){
    const target=members.find(m=>m.id===body.id&&m.revision===body.revision);
    if(!target)return route.fulfill({status:409,body:'Conflict'});
    const old=assignments.findIndex(a=>a.id===target.id);if(old>=0)assignments.splice(old,1);
    assignments.push({id:target.id,packageId:body.packageId,version:body.version});target.revision++;return ok(target.revision);
   }
   if(url.pathname==='/admin/sections'){
    const target=members.find(m=>m.id===body.id&&m.revision===body.revision);
    if(!target)return route.fulfill({status:409,body:'Conflict'});
    Object.assign(target,{revision:target.revision+1,status:body.status,section:body.mask?'office.excel':null,section_mask:body.mask});
    return ok(target.revision);
   }
   if(url.pathname==='/admin/review'&&emailOnly&&body.decision==='reapprove'){
    const target=members.find(m=>m.id===body.id&&m.revision===body.revision&&m.status==='revoked');
    if(!target)return route.fulfill({status:409,body:'Conflict'});
    Object.assign(target,{revision:target.revision+1,status:'pending',approval_state:'pending',last_sign_in_at:null});
    return ok(target.revision);
   }
   if(url.pathname==='/admin/complete'){
    const target=members.find(m=>m.id===body.id&&m.revision===body.revision&&m.approval_state==='verified');
    if(!target)return route.fulfill({status:409,body:'Conflict'});
    Object.assign(target,{revision:target.revision+1,status:'suspended',approval_state:'registered'});
    return ok(target.revision);
   }
  }
  return route.fulfill({status:404,body:'Unknown'});
 });
 await page.goto(origin+'/admin/studio');
 await expect(page.getByRole('heading',{name:'Manage Excel Study'})).toBeVisible();
 return {writes,errors,deny:()=>{deny=true;}};
}
test('responsive dashboard, workspace navigation and learner search',async({page})=>{
 const {writes,errors}=await fixture(page);
 const nav=page.getByRole('navigation',{name:'Admin Studio workspace'});
 for(const size of [{width:320,height:740},{width:390,height:844},{width:768,height:1024},{width:1280,height:800}]){
  await page.setViewportSize(size);
  await nav.getByRole('button',{name:'Overview',exact:true}).click();
  await expect(page.getByText('Planned · Not available yet',{exact:true})).toHaveCount(6);
  await expect(page.getByRole('button',{name:/Workbooks/})).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await nav.getByRole('button',{name:'Learners',exact:true}).click();
  await page.getByLabel('Find learner').fill('active@');
  await expect(page.locator('.ea-learner:visible')).toHaveCount(1);
  await expect(page.getByText('1 of 4 learners',{exact:true})).toBeVisible();
  await page.getByLabel('Find learner').fill('');
  await page.getByLabel('Account status').selectOption('revoked');
  await expect(page.locator('.ea-learner:visible')).toHaveCount(1);
  await expect(page.locator('.ea-learner:visible')).toContainText('revoked@example.invalid');
  await page.getByLabel('Account status').selectOption('all');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await nav.getByRole('button',{name:'Registration & settings',exact:true}).click();
  await expect(page.getByText('Signup closed',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Open for 10 minutes',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Prepare approval',exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 }
 expect(writes).toEqual([]);
 expect(errors).toEqual([]);
});
test('section bulk selection remains local until explicitly saved; verified learner registers without access',async({page})=>{
 const {writes,errors}=await fixture(page);
 await page.setViewportSize({width:390,height:844});
 await page.getByRole('navigation',{name:'Admin Studio workspace'}).getByRole('button',{name:'Learners',exact:true}).click();
 const active=page.locator('details.ea-learner').filter({hasText:'active@example.invalid'});
 await active.locator('summary').click();
 await expect(active.getByText('2 of 7 sections selected (not saved until you activate).')).toBeVisible();
 await active.getByRole('button',{name:'Select all',exact:true}).click();
 await expect(active.getByRole('checkbox',{checked:true})).toHaveCount(7);
 await active.getByRole('button',{name:'Clear selection',exact:true}).click();
 await expect(active.getByRole('checkbox',{checked:true})).toHaveCount(0);
 expect(writes).toEqual([]);
 await active.getByRole('button',{name:'Save selected sections & activate'}).click();
 await expect(page.getByText('Select at least one section, or suspend access.')).toBeVisible();
 expect(writes).toEqual([]);
 await active.getByRole('button',{name:'Select all',exact:true}).click();
 await active.getByRole('button',{name:'Save selected sections & activate'}).click();
 await expect(page.getByText('Saved. Current access verified.')).toBeVisible();
 await expect(active.locator('summary')).toContainText('7 / 7 sections');
 expect(writes).toEqual([{path:'/admin/sections',body:{id:'00000000-0000-4000-8000-000000000001',revision:1,status:'active',mask:127}}]);
 const verified=page.locator('details.ea-learner').filter({hasText:'verified@example.invalid'});
 await verified.locator('summary').click();
 await verified.getByRole('button',{name:'Register suspended learner',exact:true}).click();
 await expect(page.getByText('Saved. Current access verified.')).toBeVisible();
 await expect(verified.locator('summary')).toContainText('Suspended');
 expect(writes.at(-1)).toEqual({path:'/admin/complete',body:{id:'00000000-0000-4000-8000-000000000004',revision:1}});
 expect(errors).toEqual([]);
});
test('offline or unconfirmed admin refresh clears all private workspace content',async({page})=>{
 const {writes,deny}=await fixture(page);
 await page.getByRole('navigation',{name:'Admin Studio workspace'}).getByRole('button',{name:'Learners',exact:true}).click();
 await expect(page.getByText('active@example.invalid',{exact:true})).toBeVisible();
 await page.evaluate(()=>window.dispatchEvent(new Event('offline')));
 await expect(page.getByText('Administrator view locked. Reload to verify access.')).toBeVisible();
 await expect(page.locator('.ea-learner')).toHaveCount(0);
 await expect(page.getByRole('navigation',{name:'Admin Studio workspace'})).toHaveCount(0);
 deny();
 await page.getByRole('button',{name:'Reload saved access'}).click();
 await expect(page.getByText('Access or save could not be confirmed.',{exact:false})).toBeVisible();
 await expect(page.locator('.ea-learner')).toHaveCount(0);
 expect(writes).toEqual([]);
});

test('approval-only mode removes the signup window and fresh approval grants no access',async({page})=>{
 const {writes,errors}=await fixture(page,{emailOnly:true});
 await page.setViewportSize({width:390,height:844});
 const nav=page.getByRole('navigation',{name:'Admin Studio workspace'});
 await nav.getByRole('button',{name:'Registration & settings',exact:true}).click();
 await expect(page.getByText('Individual email approval is required.',{exact:false})).toBeVisible();
 await expect(page.getByRole('button',{name:'Open for 10 minutes',exact:true})).toHaveCount(0);
 await nav.getByRole('button',{name:'Learners',exact:true}).click();
 const revoked=page.locator('details.ea-learner').filter({hasText:'revoked@example.invalid'});
 await revoked.locator('summary').click();
 await revoked.getByRole('button',{name:'Prepare fresh approval'}).click();
 await expect(page.getByText('Saved. Current access verified.')).toBeVisible();
 await expect(revoked.locator('summary')).toContainText('Awaiting Google sign-in');
 expect(writes).toEqual([{path:'/admin/review',body:{id:'00000000-0000-4000-8000-000000000003',revision:1,decision:'reapprove'}}]);
 expect(errors).toEqual([]);
});

test('EA-5R6B mobile packages can publish and assign a specific immutable version',async({page})=>{
 const {writes,errors}=await fixture(page,{packagesEnabled:true});
 await page.setViewportSize({width:390,height:844});
 const nav=page.getByRole('navigation',{name:'Admin Studio workspace'});
 await nav.getByRole('button',{name:'Learning packages',exact:true}).click();
 await page.getByLabel('Package name').fill('Engineering stock');
 await page.getByLabel('Description',{exact:true}).fill('Fictional component inventory');
 await page.getByLabel('Apply a reviewed context to all seven sections').selectOption('mechanical-engineering');
 await page.getByRole('button',{name:'Apply context to every section'}).click();
 await page.getByLabel(/Section 6 ·/).selectOption('monthly-expenses');
 await page.getByRole('button',{name:'Publish package version'}).click();
 await expect(page.getByText('Saved. Current access verified.')).toBeVisible();
 await expect(page.locator('.ea-package-item summary').filter({hasText:'Engineering stock · v1'})).toBeVisible();
 expect(writes[0].body.templates).toEqual(['mechanical-engineering','mechanical-engineering','mechanical-engineering','mechanical-engineering','mechanical-engineering','monthly-expenses','mechanical-engineering']);
 await nav.getByRole('button',{name:'Learners',exact:true}).click();
 const active=page.locator('details.ea-learner').filter({hasText:'active@example.invalid'});
 await active.locator('summary').click();
 await active.getByLabel('Assigned package version').selectOption('00000000-0000-4000-8000-000000000009@1');
 await active.getByRole('button',{name:'Save learning package'}).click();
 await expect(page.getByText('Saved. Current access verified.')).toBeVisible();
 await active.locator('summary').click();
 await expect(active.getByText('Current: Engineering stock · v1',{exact:true})).toBeVisible();
 await expect(active.locator('summary')).toContainText('2 / 7 sections');
 expect(writes.at(-1)).toEqual({path:'/admin/packages/assign',body:{id:'00000000-0000-4000-8000-000000000001',revision:1,packageId:'00000000-0000-4000-8000-000000000009',version:1}});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 expect(errors).toEqual([]);
});
