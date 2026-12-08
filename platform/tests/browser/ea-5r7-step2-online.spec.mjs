import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
const script=await readFile(new URL('../../admin/restricted-excel.mjs',import.meta.url),'utf8');
const css=await readFile(new URL('../../admin/studio.css',import.meta.url),'utf8');
const origin='https://step2-studio.example.invalid',context='a'.repeat(64);
const uid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const pkg=uid(1),engineering=uid(4),workbook=uid(90);
const versions=[{id:pkg,version:1,title:'General office',description:'Reviewed',templates:Array(7).fill('general-office')},{id:engineering,version:1,title:'Mechanical engineering',description:'Reviewed',templates:Array(7).fill('mechanical-engineering')}];
const members=[
 {id:uid(11),email:'granted@example.invalid',status:'pending',identity_bound:false,section_mask:0,approval_state:'pending'},
 {id:uid(12),email:'other-section@example.invalid',status:'pending',identity_bound:false,section_mask:0,approval_state:'pending'},
 {id:uid(13),email:'legacy-pending@example.invalid',status:'pending',identity_bound:false,section_mask:0,approval_state:'pending'},
 {id:uid(14),email:'suspended@example.invalid',status:'suspended',identity_bound:true,section_mask:0,approval_state:'registered'},
 {id:uid(15),email:'revoked@example.invalid',status:'revoked',identity_bound:true,section_mask:0,approval_state:'registered'},
 {id:uid(16),email:'expired@example.invalid',status:'active',identity_bound:true,section_mask:1,approval_state:'registered'},
 {id:uid(17),email:'restored@example.invalid',status:'pending',identity_bound:true,section_mask:0,approval_state:'pending'},
 {id:uid(18),email:'legacy-suspended@example.invalid',status:'suspended',identity_bound:true,section_mask:0,approval_state:'registered'},
 {id:uid(19),email:'other-package@example.invalid',status:'active',identity_bound:true,section_mask:1,approval_state:'registered'}
].map(m=>({...m,revision:1,section:m.status==='active'?'office.excel':null,last_sign_in_at:m.identity_bound?'2026-12-06T00:00:00Z':null,approval_expires:'9999-12-31T23:59:59Z'}));
const access=[[11,'granted',1,null],[12,'granted',2,null],[14,'suspended',1,null],[15,'revoked',1,null],[16,'expired',1,'2026-12-07T00:00:00Z'],[17,'granted',1,null]].map(([n,state,mask,expiresAt])=>({id:uid(n),displayName:'',state,mask,expiresAt,firstSignIn:null,firstKnown:false}));
const assignments=members.filter(m=>m.id!==uid(19)).map(m=>({id:m.id,packageId:engineering,version:1}));
const file={filename:'practice.xlsx',mime:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',bytes:5000,sha256:'a'.repeat(64)};
test('Step 2 Admin Studio uses preauthorized section and package eligibility and preserves history access',async({page})=>{
 const writes=[],errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());
  if(url.origin!==origin)return route.abort();
  if(url.pathname==='/admin/studio')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="cp-ea-admin-context" content="'+context+'"><meta name="cp-ea-section-permissions" content="seven"><meta name="cp-ea-packages" content="enabled"><meta name="cp-ea-workbooks" content="enabled"><meta name="cp-ea-content" content="enabled"><meta name="cp-ea-performance" content="enabled"><link rel="stylesheet" href="/admin/studio.css"><script type="module" src="/admin/studio.js"></script><main><div id="restricted-excel-admin"></div></main>'});
  if(url.pathname==='/admin/studio.js')return route.fulfill({contentType:'text/javascript',body:script});
  if(url.pathname==='/admin/studio.css')return route.fulfill({contentType:'text/css',body:css});
  if(req.headers()['x-cp-admin-context']!==context)return route.fulfill({status:401});
  const ok=value=>route.fulfill({json:{state:'ok',value}});
  if(url.pathname==='/admin/studio/snapshot')return ok({registration_mode:'preauthorized',window_open:false,open_until:null,members,access});
  if(url.pathname==='/admin/studio/check')return ok(true);
  if(url.pathname==='/admin/packages')return ok({versions,assignments});
  if(url.pathname==='/admin/content')return ok([]);
  if(url.pathname==='/admin/workbooks')return ok({revision:0,versions:[{id:workbook,version:1,title:'Engineering exercise',description:'',instructions:'',section:1,lesson:'Section_1_Study.html',packageId:engineering,packageVersion:1,status:'published',files:{practice:file}}],assignments:[],lessons:Array.from({length:7},(_,i)=>['Section_'+(i+1)+'_Study.html']),families:[{id:'D2',section:1}],usedBytes:5000,limitBytes:16777216,fileLimit:2097152});
  if(req.method()==='POST')writes.push({path:url.pathname,body:req.postDataJSON()});
  return route.fulfill({status:404});
 });
 await page.setViewportSize({width:390,height:844});
 await page.goto(origin+'/admin/studio');
 const nav=page.getByRole('navigation',{name:'Admin Studio workspace'});
 await expect(nav).toBeVisible();
 await nav.getByRole('button',{name:'Workbooks',exact:true}).click();
 const card=page.locator('details:visible').filter({hasText:'Engineering exercise'});
 await card.locator('summary').click();
 const choice=card.getByLabel('Assign this exact version to learner');
 await expect(choice).toBeVisible();
 expect(await choice.locator('option').evaluateAll(opts=>opts.map(x=>x.value))).toEqual([uid(11),uid(14),uid(17)]);
 await expect(card.getByText(/other-section@example.invalid/)).toHaveCount(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await nav.getByRole('button',{name:'Performance',exact:true}).click();
 const performance=page.getByLabel('Performance learner');
 await expect(performance).toBeVisible();
 const ids=await performance.locator('option').evaluateAll(opts=>opts.map(x=>x.value));
 expect(ids).toContain(uid(17));expect(ids).toContain(uid(15));expect(ids).not.toContain(uid(13));
 await nav.getByRole('button',{name:'Learning content',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Learning Content Editor'})).toBeVisible();
 await nav.getByRole('button',{name:'Overview',exact:true}).click();
 await expect(page.getByText('Planned · Not available yet',{exact:true})).toHaveCount(1);
 expect(writes).toEqual([]);expect(errors).toEqual([]);
});
