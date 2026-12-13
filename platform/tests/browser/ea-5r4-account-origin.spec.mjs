import {test,expect} from '@playwright/test';
import {createRequestCore} from '../../acceptance/ea-5r2-request-core.mjs';
import {ACCOUNT_PAGE,ACCOUNT_SCRIPT} from '../../acceptance/ea-5r2-curriculum.mjs';

// Native browser form navigation (not an invented Origin header). All requests
// are intercepted in an isolated browser context; no Google, hosted DB or
// production account is contacted.
const origin='https://excel-form.example.invalid';
const issuer='https://idp.example.invalid';
const cookies={flow:'__Host-cp_excel_flow',admin:'__Host-cp_excel_admin',learner:'__Host-cp_excel_learner'};
function fixture(){
 const operations=[];
 const handle=createRequestCore({
  origin,cookies,administrator:{email:'admin@example.invalid',sub:'admin'},
  profile:{issuer,clientId:'synthetic-client',authorizationEndpoint:issuer+'/authorize'},
  verify:async()=>{throw Error('Provider exchange forbidden in browser regression');},
  store:{
   begin:async(_s,_b,_n,_v,p)=>{operations.push(p);return true;},
   cancel:async()=>{operations.push('cancel');}
  },
  readShell:path=>path==='/account'?{body:ACCOUNT_PAGE,type:'text/html; charset=utf-8'}:
   path==='/account.js'?{body:ACCOUNT_SCRIPT,type:'text/javascript; charset=utf-8'}:null
 });
 return {handle,operations};
}
test('account native form POSTs preserve exact Origin and browser anchor',async({page})=>{
 const {handle,operations}=fixture(),observed=[];
 await page.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url());
  if(url.origin!==origin){await route.abort();return;}
  const method=request.method(),headers=await request.allHeaders(),body=request.postDataBuffer();
  const input=new Request(url,{method,headers,...(body?.length&&method!=='GET'&&method!=='HEAD'?{body}:{})});
  const response=await handle(input),out=Object.fromEntries(response.headers),payload=await response.text();
  if(method==='POST'&&url.pathname!=='/auth/context'){
   observed.push({path:url.pathname,origin:headers.origin,site:headers['sec-fetch-site'],
    anchor:headers.cookie?.includes(cookies.flow+'=')===true,status:response.status,
    location:out.location,policy:out['referrer-policy']});
  }
  // Assert the real gateway redirect in observed; stop here so this regression
  // never contacts an OAuth provider. Preserve headers otherwise.
  if(response.status===303){
   delete out.location;
   await route.fulfill({status:200,headers:out,body:payload});
  }else await route.fulfill({status:response.status,headers:out,body:payload});
 });
 const cases=[
  ['Administrator sign-in','/auth/admin/start',303],
  ['Sign in to Excel Study','/auth/learner/start',303],
  ['Sign out of Excel Study','/learner/logout',200],
  ['Sign out of administration','/admin/logout',200]
 ];
 for(const [label,path,status] of cases){
  const account=await page.goto(origin+'/account');
  expect(await account.headerValue('referrer-policy')).toBe('same-origin');
  const button=page.getByRole('button',{name:label,exact:true});
  await expect(button).toBeEnabled();
  await Promise.all([page.waitForNavigation(),button.click()]);
  const actual=observed.at(-1);
  expect(actual).toMatchObject({path,origin,anchor:true,status,policy:'no-referrer'});
  // Chromium's intercepted requests may not expose Fetch Metadata via
  // Playwright allHeaders(). Never synthesize it here: check it when visible,
  // and exercise its rejection/acceptance separately against the real core.
  expect([undefined,'same-origin']).toContain(actual.site);
  if(status===303){
   const redirect=new URL(actual.location);
   expect(redirect.origin).toBe(issuer);
   expect(redirect.pathname).toBe('/authorize');
   expect(redirect.searchParams.get('code_challenge_method')).toBe('S256');
   expect(redirect.searchParams.get('redirect_uri')).toBe(origin+'/auth/callback');
  }
 }
 expect(operations).toEqual(['admin','learner','cancel','cancel']);
});
test('null and foreign Origin remain denied, even with a valid-shaped anchor',async()=>{
 const {handle,operations}=fixture();
 for(const path of ['/auth/admin/start','/auth/learner/start','/admin/logout','/learner/logout','/auth/context']){
  for(const bad of ['null','https://foreign.example.invalid']){
   const response=await handle(new Request(origin+path,{method:'POST',headers:{
    Origin:bad,'Sec-Fetch-Site':'same-origin',Cookie:cookies.flow+'='+'a'.repeat(64)
   }}));
   expect(response.status).toBe(403);
   expect(await response.json()).toEqual({state:'denied'});
  }
 }
 expect(operations).toEqual([]);
});

test('Fetch Metadata enforcement remains independent of exact Origin',async()=>{
 const {handle,operations}=fixture();
 const anchor=cookies.flow+'='+'a'.repeat(64);
 const send=(path,site,cookie=anchor)=>handle(new Request(origin+path,{method:'POST',headers:{
  Origin:origin,'Sec-Fetch-Site':site,Cookie:cookie
 }}));
 for(const path of ['/auth/admin/start','/auth/learner/start','/admin/logout','/learner/logout','/auth/context']){
  for(const site of ['cross-site','same-site','none']){
   const response=await send(path,site);
   expect(response.status).toBe(403);
   expect(await response.json()).toEqual({state:'denied'});
  }
 }
 expect(operations).toEqual([]);
 expect((await send('/auth/admin/start','same-origin','')).status).toBe(403);
 expect((await send('/auth/admin/start','same-origin')).status).toBe(303);
 expect(operations).toEqual(['admin']);
});
