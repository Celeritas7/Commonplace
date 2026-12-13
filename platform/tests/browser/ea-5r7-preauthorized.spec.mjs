import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
const script=await readFile(new URL('../../admin/restricted-excel.mjs',import.meta.url),'utf8');
const css=await readFile(new URL('../../admin/studio.css',import.meta.url),'utf8');
const origin='https://preauth-ui.example.invalid',context='a'.repeat(64);
const id='00000000-0000-4000-8000-000000000010',pkg='00000000-0000-4000-8000-000000000001',engineering='00000000-0000-4000-8000-000000000004';
const versions=[{id:pkg,version:1,title:'General office',description:'Reviewed',templates:Array(7).fill('general-office')},{id:engineering,version:1,title:'Mechanical engineering',description:'Reviewed',templates:Array(7).fill('mechanical-engineering')}];
test('mobile Add learner grants the selected mask and package once; no second approval',async({page})=>{
 const members=[],access=[],assignments=[],writes=[],errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url());
  if(url.origin!==origin)return route.abort();
  if(url.pathname==='/admin/studio')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="cp-ea-admin-context" content="'+context+'"><meta name="cp-ea-section-permissions" content="seven"><meta name="cp-ea-packages" content="enabled"><link rel="stylesheet" href="/admin/studio.css"><script type="module" src="/admin/studio.js"></script><main><div id="restricted-excel-admin"></div></main>'});
  if(url.pathname==='/admin/studio.js')return route.fulfill({contentType:'text/javascript',body:script});
  if(url.pathname==='/admin/studio.css')return route.fulfill({contentType:'text/css',body:css});
  if(request.headers()['x-cp-admin-context']!==context)return route.fulfill({status:401});
  const ok=value=>route.fulfill({json:{state:'ok',value}});
  if(url.pathname==='/admin/studio/snapshot')return ok({registration_mode:'preauthorized',window_open:false,open_until:null,members,access});
  if(url.pathname==='/admin/packages')return ok({versions,assignments});
  if(url.pathname==='/admin/studio/check')return ok(true);
  if(url.pathname==='/admin/learner-access'){
   const q=request.postDataJSON();writes.push(q);
   if(q.op==='save'&&q.id===null){
    members.push({id,email:q.email,status:'pending',revision:1,section:null,identity_bound:false,last_sign_in_at:null,approval_expires:'9999-12-31T23:59:59Z',section_mask:0,approval_state:'pending'});
    access.push({id,displayName:q.displayName,state:'granted',mask:q.mask,expiresAt:q.expiresAt,firstSignIn:null,firstKnown:true});
    assignments.push({id,packageId:q.packageId,version:q.version});return ok({id,revision:1});
   }
   if(q.op==='disable'&&q.id===id&&q.revision===members[0].revision){members[0].revision++;members[0].approval_state='withdrawn';access[0].state=q.state;return ok({id,revision:members[0].revision});}
   return route.fulfill({status:409});
  }
  if(url.pathname==='/admin/learner-access/history')return ok([{action:'access_granted',revision:1,recordedAt:'2026-12-07T00:00:00Z',details:{state:'enabled',mask:5,packageId:engineering,version:1,expiresAt:null}}]);
  return route.fulfill({status:404});
 });
 await page.setViewportSize({width:390,height:844});await page.goto(origin+'/admin/studio');
 const nav=page.getByRole('navigation',{name:'Admin Studio workspace'});
 await nav.getByRole('button',{name:'Add learner',exact:true}).click();
 await expect(page.getByRole('button',{name:'Prepare approval',exact:true})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Open for 10 minutes',exact:true})).toHaveCount(0);
 const form=page.locator('form:visible');
 await form.getByLabel('Google email address').fill('new@example.invalid');
 await form.getByLabel('Display name (optional)').fill('Synthetic learner');
 const checks=form.getByRole('checkbox');await expect(checks).toHaveCount(7);
 await checks.nth(0).check();await checks.nth(2).check();
 await form.getByLabel('Professional learning package').selectOption(engineering+'@1');
 await expect(form.getByLabel('Access duration')).toHaveValue('indefinite');
 await form.getByRole('button',{name:'Grant access',exact:true}).click();
 await expect(page.getByText('Saved. Current access verified.',{exact:true})).toBeVisible();
 expect(writes).toEqual([{op:'save',id:null,revision:0,email:'new@example.invalid',displayName:'Synthetic learner',mask:5,packageId:engineering,version:1,expiresAt:null}]);
 await nav.getByRole('button',{name:'Learners',exact:true}).click();
 const entry=page.locator('details:visible').filter({hasText:'new@example.invalid'});
 await expect(entry.locator('summary')).toContainText('Access granted — Not yet signed in');
 await entry.locator('summary').click();
 await expect(entry.getByRole('checkbox',{checked:true})).toHaveCount(2);
 await expect(entry.getByLabel('Professional learning package')).toHaveValue(engineering+'@1');
 await entry.getByRole('button',{name:'View access history'}).click();
 await expect(entry.getByText(/access granted · revision 1/)).toBeVisible();
 await entry.getByRole('button',{name:'Revoke access',exact:true}).click();
 await expect(page.getByText('Saved. Current access verified.',{exact:true})).toBeVisible();
 await expect(entry.locator('summary')).toContainText('Revoked');
 await entry.locator('summary').click();
 await expect(entry.getByRole('button',{name:'Grant fresh access'})).toBeVisible();
 for(const size of [{width:320,height:740},{width:390,height:844},{width:768,height:1024},{width:1280,height:800}]){
  await page.setViewportSize(size);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 }
 expect(writes.length).toBe(2);expect(errors).toEqual([]);
});
