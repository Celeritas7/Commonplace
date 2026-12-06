import {test,expect} from '@playwright/test';
import {createHash} from 'node:crypto';
import {buildOnlineBundle} from '../../excel-online/build.mjs';
import {validateBundle} from '../../excel-online/gateway.mjs';
import {CURRICULUM_FIXTURE,ACCOUNT_SCRIPT} from '../../acceptance/ea-5r2-curriculum.mjs';
import {createHostedRequestCore} from '../../acceptance/ea-5r2-request-core.mjs';
import {createHostedUi} from '../../acceptance/ea-5r6-ui.mjs';

// Synthetic browser routes only: never navigate to a real provider or database.
const origin='https://excel-ui-browser-regression.vercel.app';
const issuer='https://accounts.google.com';
const cookies={flow:'__Host-cp_excel_flow',admin:'__Host-cp_excel_admin',learner:'__Host-cp_excel_learner'};
const token='a'.repeat(64),anchor='b'.repeat(64);
const bundle=await buildOnlineBundle({configuration:CURRICULUM_FIXTURE,sourceCommit:'6bf4773d99af6896a78d2b96c4ebaddfe2175431'});
const {routes}=validateBundle(bundle);
const home=routes.get('/excel/index.html').buffer;
const ui=createHostedUi(home,createHash('sha256').update(home).digest('hex'));
async function fixture(page){
 const starts=[],posts=[];
 let mask=3;
 const handle=createHostedRequestCore({
  mode:'hosted-candidate',origin,cookies,administrator:{email:'admin@example.invalid',sub:'123'},
  profile:{issuer,clientId:'fixture',redirectUri:origin+'/auth/callback',authorizationEndpoint:issuer+'/o/oauth2/v2/auth'},
  verify:async()=>{throw Error('Provider exchange forbidden');},
  store:{
   begin:async(_s,_b,_n,_v,p)=>{starts.push(p);return true;},
   learnerSections:async(b,t)=>b===anchor&&t===token?mask:0,
   learnerClose:async()=>{mask=0;},adminClose:async()=>{},cancel:async()=>{}
  },
  scoped:{
   has:p=>['/excel/index.html','/excel/_access.css','/excel/_access.js','/excel/section-3/Section_3_Study.html'].includes(p),
   get(p,m){
    if(p==='/excel/section-3/Section_3_Study.html'&&!(m&4))return null;
    const a=routes.get(p);
    return a?{body:a.buffer,type:a.type,hashes:a.scriptHashes}:null;
   }
  },
  adminStudio:true,google:true,landingNavigation:true,presentation:ui,
  readShell:p=>p==='/account.js'?{body:ACCOUNT_SCRIPT,type:'text/javascript; charset=utf-8'}:null
 });
 await page.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url());
  if(url.origin!==origin){await route.abort();return;}
  const method=request.method(),headers=await request.allHeaders(),body=request.postDataBuffer();
  const input=new Request(url,{method,headers,...(body?.length&&method!=='GET'&&method!=='HEAD'?{body}:{})});
  const response=await handle(input),out=Object.fromEntries(response.headers),payload=await response.text();
  if(url.pathname.startsWith('/auth/')&&url.pathname.endsWith('/start')){
   posts.push({path:url.pathname,origin:headers.origin,status:response.status,location:out.location});
   // Keep the native POST and inspect the response, without following Google.
   delete out.location;
   await route.fulfill({status:response.status===303?200:response.status,headers:out,body:payload});
   return;
  }
  await route.fulfill({status:response.status,headers:out,body:payload});
 });
 return {starts,posts};
}
test('role-specific Commonplace account forms preserve native OAuth Origin',async({page})=>{
 const {starts,posts}=await fixture(page);
 for(const [path,role] of [['/account','learner'],['/admin/account','admin']]){
  const response=await page.goto(origin+path);
  expect(await response.headerValue('referrer-policy')).toBe('same-origin');
  await expect(page.getByRole('heading',{name:'Commonplace'})).toBeVisible();
  await expect(page.locator('form[action="/auth/'+role+'/start"]')).toHaveCount(1);
  await expect(page.locator('form[action^="/auth/"]')).toHaveCount(1);
  const signIn=page.getByRole('button',{name:'Continue with Google'});
  await expect(signIn).toBeEnabled();
  await Promise.all([page.waitForNavigation(),signIn.click()]);
  expect(posts.at(-1)).toMatchObject({path:'/auth/'+role+'/start',origin,status:303});
  expect(new URL(posts.at(-1).location).origin).toBe(issuer);
 }
 expect(starts).toEqual(['learner','admin']);
});
test('original launcher stays usable at mobile and desktop widths with locked cards',async({page})=>{
 await fixture(page);
 await page.context().addCookies([{name:cookies.flow,value:anchor,url:origin,secure:true,httpOnly:true,sameSite:'Lax'},
  {name:cookies.learner,value:token,url:origin,secure:true,httpOnly:true,sameSite:'Lax'}]);
 for(const viewport of [{width:390,height:844},{width:1024,height:768}]){
  await page.setViewportSize(viewport);
  await page.goto(origin+'/excel/index.html');
  await expect(page.locator('.hero')).toBeVisible();
  await expect(page.locator('#learn a.lesson')).toHaveCount(2);
  await expect(page.locator('#learn article.ea-locked-card')).toHaveCount(5);
  await expect(page.locator('#learn article.ea-locked-card a')).toHaveCount(0);
  await expect(page.locator('#learn .count')).toHaveText('2 available');
  await expect(page.locator('#excel-offline')).toHaveCount(0);
  await page.getByRole('tab',{name:'Practice'}).click();
  await expect(page.locator('#practice')).toBeVisible();
  await expect(page.locator('#practice .ea-locked-card a')).toHaveCount(0);
  await page.getByRole('tab',{name:'Workbooks'}).click();
  await expect(page.locator('#workbooks')).toBeVisible();
  await expect(page.locator('#workbooks .ea-locked-card a')).toHaveCount(0);
  await page.getByRole('tab',{name:'Roadmap'}).click();
  await expect(page.locator('#roadmap')).toBeVisible();
  await expect(page.locator('#roadmap .ea-locked-card')).toHaveCount(1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
 }
 // The actual gateway still denies the protected lesson independently.
 const denied=await page.goto(origin+'/excel/section-3/Section_3_Study.html');
 expect(denied.status()).toBe(403);
 expect(await denied.headerValue('content-type')).toMatch(/^text\/html/);
 await expect(page.getByRole('heading',{name:'Access unavailable'})).toBeVisible();
});
