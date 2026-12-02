import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {config,a,fixtureToken,getBundle,startFixture} from '../ea-3-fixture.mjs';

test('EA-3 protected actual curriculum renders every page, practice and quiz, XLSX/CSV downloads, then locks on revoke',async({page,context})=>{
 test.setTimeout(90000);
 const bundle=await getBundle(),token=fixtureToken();let allowed=true;
 const gateway=await startFixture(bundle,async candidate=>allowed&&candidate===token?
  {state:'ready',user_id:a,role:'learner',section:'office.excel',expiresAt:Date.now()+300000}:null);
 try{
  const session=await gateway.login();
  expect((await gateway.open(session,token)).status).toBe(200);
  const [name,value]=session.cookie.split('=');
  await context.addCookies([{name,value,url:config.origin,secure:true,httpOnly:true,sameSite:'Strict'}]);
  const errors=[],blocked=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>{
   window.__ea3Csp=[];
   document.addEventListener('securitypolicyviolation',e=>window.__ea3Csp.push(e.violatedDirective));
  });
  // No DNS/provider calls. Serve the actual Node gateway responses to a synthetic
  // HTTPS browser origin; real cookie/TLS/provider acceptance remains EA-4/EA-5.
  await page.route('**/*',async route=>{
   const request=route.request(),url=new URL(request.url());
   if(url.origin!==config.origin){await route.abort();return;}
   const headers=await request.allHeaders();
   const result=await gateway.call(url.pathname+url.search,{cookie:headers.cookie||session.cookie});
   const out={};
   for(const [key,v] of Object.entries(result.headers))if(typeof v==='string'&&!['connection','keep-alive','transfer-encoding','content-length','set-cookie'].includes(key))out[key]=v;
   if(result.status!==200&&url.pathname.startsWith('/excel/'))blocked.push([url.pathname,result.status]);
   await route.fulfill({status:result.status,headers:out,body:result.body});
  });
  const open=async(path,hash='')=>{
   const response=await page.goto(config.origin+path+hash);
   expect(response.status()).toBe(200);
   await expect(page.locator('html')).not.toHaveAttribute('data-ea-locked','');
   await expect(page.locator('h1').first()).toBeVisible();
   expect(await page.evaluate(()=>window.__ea3Csp)).toEqual([]);
  };
  const pages=bundle.entries.filter(e=>e.scope==='excel'&&e.route.endsWith('.html')).map(e=>e.route);
  expect(pages).toHaveLength(15);
  for(const path of pages)await open(path);
  await open('/excel/index.html');
  await expect(page.getByText('Online study',{exact:true}).first()).toBeVisible();
  await expect(page.locator('#excel-offline')).toHaveCount(0);
  await expect(page.locator('a[href*="VBA_macros"]')).toHaveCount(0);
  await open('/excel/Section_2_Study.html','#workbooks');
  const workbook=page.waitForEvent('download');
  await page.locator('#f1-download').click();
  const file=await workbook;
  expect(file.suggestedFilename()).toMatch(/\.xlsx$/);
  expect((await readFile(await file.path())).subarray(0,2).toString()).toBe('PK');
  await open('/excel/Section_7_Study.html');
  const tab=label=>page.getByRole('tab',{name:label,exact:true}).click();
  await tab('Practice');
  await page.locator('#f6a-preview').click();
  await expect(page.locator('#f6a-preview-table tbody tr').first()).toBeVisible();
  await tab('Quiz');
  await page.locator('#f6a-choices input').first().check();
  await page.locator('#f6a-check-quiz').click();
  await tab('Files');
  const csv=page.waitForEvent('download');
  await page.locator('#f6a-download-sample').click();
  const sample=await csv;
  expect(sample.suggestedFilename()).toMatch(/\.csv$/);
  expect((await readFile(await sample.path())).length).toBeGreaterThan(20);
  expect(await page.evaluate(()=>localStorage.getItem('commonplace_excel_preview_v1'))).toBeNull();
  expect(await page.evaluate(async()=>navigator.serviceWorker?(await navigator.serviceWorker.getRegistrations()).length:0)).toBe(0);
  expect(errors).toEqual([]);expect(blocked).toEqual([]);
  allowed=false;
  // A fresh check before a new generated file must refuse without invoking the old generator.
  await page.locator('#f6a-download-sample').click();
  await expect(page.locator('#ea-gate-status')).toBeVisible();
  await expect(page.locator('#ea-gate-status')).toContainText('Access is unavailable');
  await expect(page.locator('html')).toHaveAttribute('data-ea-locked','');
 }finally{await gateway.close();}
});
