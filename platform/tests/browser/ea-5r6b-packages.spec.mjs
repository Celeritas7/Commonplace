import {test,expect} from '@playwright/test';
import {buildFixtureSectionCurriculum} from '../../acceptance/ea-5r2-section-curriculum.mjs';
import {pages} from '../../acceptance/ea-5r2-section-runtime.mjs';
import {createRequestCore} from '../../acceptance/ea-5r2-request-core.mjs';
import {DEFAULT_PACKAGE} from '../../acceptance/ea-5r6b-packages.mjs';

const origin='https://packages-browser.example.invalid';
const cookies={flow:'__Host-cp_excel_flow',admin:'__Host-cp_excel_admin',learner:'__Host-cp_excel_learner'};
const anchor='a'.repeat(64),token='b'.repeat(64);
const sourceCommit='be98b7f8c4d72b7ef36265eca4df50fa3c949e8b';
const p={id:DEFAULT_PACKAGE,version:1,title:'Engineering learning package',description:'Reviewed examples',templates:Array(7).fill('mechanical-engineering')};
const scoped=await buildFixtureSectionCurriculum({mode:'disposable-only',sourceCommit});

test('assigned professional context loads in all released pages without visible selectors',async({page})=>{
 test.setTimeout(90000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 let mask=127;
 const handle=createRequestCore({origin,cookies,administrator:{email:'admin@example.invalid',sub:'owner'},profile:{issuer:'https://accounts.example.invalid',clientId:'fixture',authorizationEndpoint:'https://accounts.example.invalid/auth'},verify:async()=>{throw Error('No OAuth network');},store:{learnerPackage:async(b,t)=>b===anchor&&t===token?{mask,package:p}:null},scoped,adminStudio:true,packagesEnabled:true,readShell:()=>null});
 await page.route('**/*',async route=>{
  const r=route.request(),url=new URL(r.url());
  if(url.origin!==origin)return route.abort();
  const response=await handle(new Request(url,{method:r.method(),headers:await r.allHeaders()}));
  return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:Buffer.from(await response.arrayBuffer())});
 });
 await page.context().addCookies([{name:cookies.flow,value:anchor,url:origin,secure:true,httpOnly:true,sameSite:'Lax'},{name:cookies.learner,value:token,url:origin,secure:true,httpOnly:true,sameSite:'Lax'}]);
 await page.setViewportSize({width:390,height:844});
 for(let n=1;n<=7;n++)for(const file of pages[n-1]){
  const response=await page.goto(origin+'/excel/section-'+n+'/'+file);
  expect(response.status()).toBe(200);
  await expect(page.getByText('Learning package: Engineering learning package',{exact:true})).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>window.CommonplaceExcelScenarios?.list().map(s=>s.id))).toEqual(['mechanical-engineering']);
  const selectors=page.locator('select[id$="scenario"],select[id="scenario-picker"]');
  expect(await selectors.count()).toBeGreaterThan(0);
  for(const selector of await selectors.all())await expect(selector).toBeHidden();
  await expect.poll(()=>page.evaluate(()=>[...document.querySelectorAll('select[id$="scenario"],select[id="scenario-picker"]')].every(s=>[...s.options].every(o=>['current','mechanical-engineering'].includes(o.value))&&['current','mechanical-engineering'].includes(s.value)))).toBe(true);
  expect(errors,file).toEqual([]);
 }
 mask=1;
 const denied=await page.goto(origin+'/excel/section-2/Section_2_Study.html');
 expect(denied.status()).toBe(403);
});
