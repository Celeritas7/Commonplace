import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
const origin='https://lesson-image-browser.example.invalid',context='a'.repeat(64);
const uid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const pkg=uid(1),material=uid(41),fixture=JSON.parse(await readFile(new URL('../fixtures/image-bytes.json',import.meta.url),'utf8'));
const png=Buffer.from(fixture.png,'base64');
test('Content Editor attaches and removes an image on the exact draft version',async({page})=>{
 const script=await readFile(new URL('../../admin/restricted-excel.mjs',import.meta.url),'utf8'),css=await readFile(new URL('../../admin/studio.css',import.meta.url),'utf8');
 let record={id:material,version:1,revision:1,status:'draft',section:1,lesson:'Section_1_Study.html',packageId:pkg,packageVersion:1,kind:'explanation',title:'Private diagram',blocks:[{kind:'paragraph',text:'Study the figure.'}]};
 let images=[];const writes=[],errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());if(url.origin!==origin)return route.abort();
  if(url.pathname==='/admin/studio')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="cp-ea-admin-context" content="'+context+'"><meta name="cp-ea-section-permissions" content="seven"><meta name="cp-ea-packages" content="enabled"><meta name="cp-ea-content" content="enabled"><meta name="cp-ea-images" content="enabled"><link rel="stylesheet" href="/admin/studio.css"><script type="module" src="/admin/studio.js"></script><main><div id="restricted-excel-admin"></div></main>'});
  if(url.pathname==='/admin/studio.js')return route.fulfill({contentType:'text/javascript',body:script});
  if(url.pathname==='/admin/studio.css')return route.fulfill({contentType:'text/css',body:css});
  if(req.headers()['x-cp-admin-context']!==context)return route.fulfill({status:401});
  const ok=value=>route.fulfill({json:{state:'ok',value}});
  if(url.pathname==='/admin/studio/snapshot')return ok({registration_mode:'preauthorized',window_open:false,open_until:null,members:[],access:[]});
  if(url.pathname==='/admin/studio/check')return ok(true);
  if(url.pathname==='/admin/packages')return ok({versions:[{id:pkg,version:1,title:'General office',description:'Reviewed',templates:Array(7).fill('general-office')}],assignments:[]});
  if(url.pathname==='/admin/content')return ok([record]);
  if(url.pathname==='/admin/content/images')return ok({records:images,usedBytes:images.reduce((sum,i)=>sum+i.bytes,0),limitBytes:8388608,maxRecords:100,fileLimit:1048576,perVersion:6});
  if(url.pathname==='/admin/content/images/upload'&&req.method()==='POST'){
   const q=req.postDataJSON();writes.push(q);record={...record,revision:record.revision+1};
   images=[{id:q.id,contentId:q.contentId,version:q.version,filename:q.filename,mime:'image/png',bytes:png.length,sha256:'a'.repeat(64),alt:q.alt,caption:q.caption,retired:false}];
   return ok({image:images[0],revision:record.revision});
  }
  if(url.pathname==='/admin/content/images/retire'&&req.method()==='POST'){
   const q=req.postDataJSON();writes.push(q);record={...record,revision:record.revision+1};images=[{...images[0],retired:true}];return ok({image:images[0],revision:record.revision});
  }
  return route.fulfill({status:404});
 });
 await page.setViewportSize({width:390,height:844});await page.goto(origin+'/admin/studio');
 await page.getByRole('navigation',{name:'Admin Studio workspace'}).getByRole('button',{name:'Learning content',exact:true}).click();
 const card=page.locator('.ea-content-manager details').filter({has:page.locator('summary',{hasText:'Private diagram · v1 · draft'})});
 await expect(card).toHaveCount(1);await card.locator('summary').click();
 await card.getByLabel('Lesson image (PNG or JPEG)').setInputFiles({name:'diagram.png',mimeType:'image/png',buffer:png});
 await card.getByLabel('Image description (alt text)').fill('Cell range');
 await card.getByLabel('Image caption (optional)').fill('Example');
 await card.getByRole('button',{name:'Attach private image'}).click();
 await expect(page.getByText('Saved. Current access verified.',{exact:true})).toBeVisible();
 expect(writes).toHaveLength(1);expect(writes[0]).toMatchObject({contentId:material,version:1,expected:1,filename:'diagram.png',alt:'Cell range',caption:'Example',data:fixture.png});
 await card.locator('summary').click();await expect(card.getByText('Alt text: Cell range')).toBeVisible();
 await card.getByRole('button',{name:'Remove image from draft'}).click();
 await expect(page.getByText('Saved. Current access verified.',{exact:true})).toBeVisible();
 expect(writes[1]).toEqual({id:writes[0].id,contentId:material,version:1,expected:2});
 await card.locator('summary').click();await expect(card.getByText(/Removed from draft; retained in history/)).toBeVisible();
 await expect(card.getByRole('button',{name:'Remove image from draft'})).toHaveCount(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);expect(errors).toEqual([]);
});
