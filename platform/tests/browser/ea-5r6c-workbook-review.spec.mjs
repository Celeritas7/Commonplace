import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {createRequestCore} from '../../acceptance/ea-5r2-request-core.mjs';
import {createWorkbookReview,createWorkbookFixtureRepository} from '../../acceptance/ea-5r6c-workbook-review.mjs';
import {DEFAULT_PACKAGE} from '../../acceptance/ea-5r6b-packages.mjs';
const origin='https://workbook-browser.example.invalid';
const cookies={flow:'__Host-cp_excel_flow',admin:'__Host-cp_excel_admin',learner:'__Host-cp_excel_learner'};
const anchor='a'.repeat(64),adminToken='b'.repeat(64),learnerToken='c'.repeat(64);
const memberId='10000000-0000-4000-8000-000000000001';
const p={id:DEFAULT_PACKAGE,version:1,title:'General office',description:'Reviewed examples',templates:Array(7).fill('general-office')};
const directory={window_open:false,open_until:null,members:[{id:memberId,email:'learner@example.invalid',status:'active',revision:1,
 section:'office.excel',identity_bound:true,last_sign_in_at:'2026-12-06T10:00:00.000Z',approval_expires:'2026-12-07T10:00:00.000Z',section_mask:127,approval_state:'registered'}]};
const script=await readFile(new URL('../../admin/restricted-excel.mjs',import.meta.url));
const css=await readFile(new URL('../../admin/studio.css',import.meta.url));
test('mobile workbook manager uses protected review routes, retains versions and releases only assigned files',async({page})=>{
 test.setTimeout(90000);
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 page.on('dialog',dialog=>dialog.accept());
 let admin=true,active=true;
 const repository=createWorkbookFixtureRepository({mode:'disposable-only'});
 const workbookReview=createWorkbookReview({mode:'disposable-only',repository,resolveLearner:async(b,t)=>b===anchor&&t===learnerToken?memberId:null});
 const store={
  adminAction:async(b,t,op)=>b===anchor&&t===adminToken&&admin?{allowed:true,value:op==='studioCheck'?true:op==='studioSnapshot'?directory:{versions:[p],assignments:[]}}:{allowed:false},
  learnerPackage:async(b,t)=>b===anchor&&t===learnerToken&&active?{mask:127,package:p}:null
 };
 const handle=createRequestCore({origin,cookies,administrator:{email:'admin@example.invalid',sub:'owner'},
  profile:{issuer:'https://accounts.example.invalid',clientId:'fixture',authorizationEndpoint:'https://accounts.example.invalid/auth'},
  verify:async()=>{throw Error('No OAuth network');},store,scoped:{has:()=>false},adminStudio:true,packagesEnabled:true,workbookReview,
  readShell:path=>path==='/admin/studio.js'?{body:script,type:'text/javascript; charset=utf-8'}:path==='/admin/studio.css'?{body:css,type:'text/css; charset=utf-8'}:null});
 await page.route('**/*',async route=>{
  const r=route.request(),url=new URL(r.url());
  if(url.origin!==origin)return route.abort();
  const headers=await r.allHeaders();
  const response=await handle(new Request(url,{method:r.method(),headers,body:r.method()==='POST'?r.postDataBuffer():undefined}));
  return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:Buffer.from(await response.arrayBuffer())});
 });
 await page.context().addCookies([{name:cookies.flow,value:anchor,url:origin,secure:true,httpOnly:true,sameSite:'Lax'},
  {name:cookies.admin,value:adminToken,url:origin,secure:true,httpOnly:true,sameSite:'Lax'},
  {name:cookies.learner,value:learnerToken,url:origin,secure:true,httpOnly:true,sameSite:'Lax'}]);
 await page.setViewportSize({width:390,height:844});
 await page.goto(origin+'/admin/studio');
 await expect(page.getByRole('heading',{name:'Manage Excel Study'})).toBeVisible();
 await page.getByRole('navigation',{name:'Admin Studio workspace'}).getByRole('button',{name:'Workbooks',exact:true}).click();
 const panel=page.locator('.ea-workbook-manager');
 await expect(panel.getByRole('heading',{name:'Workbook Manager'})).toBeVisible();
 for(const viewport of [{width:320,height:740},{width:390,height:844},{width:768,height:1024},{width:1280,height:800}]){
  await page.setViewportSize(viewport);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 }
 await page.setViewportSize({width:390,height:844});
 const saved=()=>expect(page.getByText('Saved. Current access verified.',{exact:true})).toBeVisible();
 await panel.getByLabel('Workbook name').fill('Inventory exercise');
 await panel.getByLabel('Instructions').fill('Add the totals.\nReview the result.');
 await panel.getByRole('button',{name:'Save draft'}).click();
 await saved();
 const draft=panel.locator('details').filter({has:page.locator('summary',{hasText:'Inventory exercise · v1 · draft'})});
 await draft.locator('summary').click();
 await draft.getByRole('button',{name:'Generate template pair'}).click();
 await saved();
 await draft.locator('summary').click();
 await expect(draft.getByRole('button',{name:'Preview practice file'})).toBeVisible();
 await expect(draft.getByRole('button',{name:'Preview solution file'})).toBeVisible();
 await draft.getByRole('button',{name:'Publish reviewed version'}).click();
 await saved();
 const published=panel.locator('details').filter({has:page.locator('summary',{hasText:'Inventory exercise · v1 · published'})});
 await published.locator('summary').click();
 await published.getByLabel('Assign this exact version to learner').selectOption(memberId);
 await published.getByRole('button',{name:'Save workbook assignment'}).click();
 await saved();
 await published.locator('summary').click();
 await expect(published.getByText('Assigned: learner@example.invalid · practice only',{exact:true})).toBeVisible();
 const state=await repository.read();
 const v=state.versions[0];
 expect(state.assignments).toEqual([{id:v.id,version:1,memberId,releaseSolution:false}]);
 await published.getByRole('button',{name:'Create next revision'}).click();
 await panel.getByLabel('Workbook name').fill('Inventory exercise revised');
 await panel.getByRole('button',{name:'Save draft'}).click();
 await saved();
 await expect(panel.getByText('Inventory exercise revised · v2 · draft',{exact:true})).toBeVisible();
 expect((await repository.read()).assignments[0].version).toBe(1);
 await page.goto(origin+'/learner/workbooks/section-1');
 await expect(page.getByRole('heading',{name:'Inventory exercise · v1'})).toBeVisible();
 await expect(page.getByRole('link',{name:/Download practice workbook/})).toBeVisible();
 await expect(page.getByRole('link',{name:/Download solution workbook/})).toHaveCount(0);
 await expect(page.getByText('Inventory exercise revised',{exact:false})).toHaveCount(0);
 active=false;
 const denied=await page.goto(origin+'/learner/workbooks/section-1');
 expect(denied.status()).toBe(401);
 admin=false;
 const locked=await page.goto(origin+'/admin/studio');
 expect(locked.status()).toBe(401);
 expect(errors).toEqual([]);
});
