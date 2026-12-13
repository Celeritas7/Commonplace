import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {createRequestCore} from '../../acceptance/ea-5r2-request-core.mjs';
import {buildFixtureSectionCurriculum} from '../../acceptance/ea-5r2-section-curriculum.mjs';
import {saveContentArgs,transitionContentArgs} from '../../acceptance/ea-5r6d-content.mjs';
import {DEFAULT_PACKAGE} from '../../acceptance/ea-5r6b-packages.mjs';
const origin='https://content-browser.example.invalid',anchor='a'.repeat(64),adminToken='b'.repeat(64),learnerToken='c'.repeat(64);
const cookies={flow:'__Host-cp_excel_flow',admin:'__Host-cp_excel_admin',learner:'__Host-cp_excel_learner'};
const p={id:DEFAULT_PACKAGE,version:1,title:'General office',description:'Reviewed examples',templates:Array(7).fill('general-office')};
const script=await readFile(new URL('../../admin/restricted-excel.mjs',import.meta.url));
const css=await readFile(new URL('../../admin/studio.css',import.meta.url));
const scoped=await buildFixtureSectionCurriculum({mode:'disposable-only',sourceCommit:'f56278806c5e5c36a82d3118def78899bdadbcb9'});
const directory={window_open:false,open_until:null,members:[]};
test('mobile content editor previews typed blocks and publishes a quiz without exposing private answers',async({page})=>{
 test.setTimeout(90000);
 let active=true;const catalog=[];
 let idCount=0;
 page.on('dialog',d=>d.accept());
 const store={
  async adminAction(b,t,op,d){
   if(b!==anchor||t!==adminToken)return {allowed:false};
   if(op==='studioCheck')return {allowed:true,value:true};
   if(op==='studioSnapshot')return {allowed:true,value:directory};
   if(op==='packageSnapshot')return {allowed:true,value:{versions:[p],assignments:[]}};
   if(op==='contentSnapshot')return {allowed:true,value:catalog};
   if(op==='contentSave'){
    if(!saveContentArgs(d))return {allowed:true,invalid:true};
    const prior=catalog.find(v=>v.id===d.id&&v.version===d.version);
    if(d.op==='edit'&&(!prior||prior.status!=='draft'||prior.revision!==d.expected))return {allowed:true,invalid:true};
    if(d.op==='revise'&&(!prior||prior.revision!==d.expected))return {allowed:true,invalid:true};
    const v={id:d.id||'20000000-0000-4000-8000-'+String(++idCount).padStart(12,'0'),version:d.op==='new'?1:d.op==='revise'?d.version+1:d.version,
     revision:d.op==='edit'?prior.revision+1:1,status:'draft',section:d.section,lesson:d.lesson,packageId:d.packageId,packageVersion:d.packageVersion,kind:d.kind,title:d.title,blocks:d.blocks};
    if(d.op==='edit')catalog[catalog.indexOf(prior)]=v;else catalog.push(v);
    return {allowed:true,value:v};
   }
   if(op==='contentTransition'){
    if(!transitionContentArgs(d))return {allowed:true,invalid:true};
    const v=catalog.find(v=>v.id===d.id&&v.version===d.version&&v.revision===d.expected);
    const current=catalog.find(v=>v.id===d.id&&v.status==='published');
    if(!v||(current?.version??0)!==d.expectedCurrent)return {allowed:true,invalid:true};
    if(d.op==='archive'){v.status='archived';v.revision++;}
    else{if(current){current.status='archived';current.revision++;}v.status='published';v.revision++;}
    return {allowed:true,value:v};
   }
   return {allowed:false};
  },
  async learnerPackage(b,t){return b===anchor&&t===learnerToken&&active?{mask:1,package:p}:null;},
  async learnerContent(b,t,n,file){
   if(b!==anchor||t!==learnerToken||!active||n!==1)return null;
   return catalog.filter(v=>v.status==='published'&&v.section===n&&(!v.lesson||v.lesson===file)&&(!v.packageId||v.packageId===p.id&&v.packageVersion===p.version))
    .map(v=>({...v,blocks:v.blocks.map(block=>block.kind==='question'?{kind:'question',prompt:block.prompt,choices:block.choices}:block)}));
  }
 };
 const handle=createRequestCore({origin,cookies,administrator:{email:'admin@example.invalid',sub:'owner'},
  profile:{issuer:'https://accounts.example.invalid',clientId:'fixture',authorizationEndpoint:'https://accounts.example.invalid/auth'},
  verify:async()=>{throw Error('No OAuth network');},store,scoped,adminStudio:true,packagesEnabled:true,contentEnabled:true,
  readShell:path=>path==='/admin/studio.js'?{body:script,type:'text/javascript; charset=utf-8'}:path==='/admin/studio.css'?{body:css,type:'text/css; charset=utf-8'}:null});
 await page.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());if(url.origin!==origin)return route.abort();
  const response=await handle(new Request(url,{method:req.method(),headers:await req.allHeaders(),body:req.method()==='POST'?req.postDataBuffer():undefined}));
  return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:Buffer.from(await response.arrayBuffer())});
 });
 await page.context().addCookies([{name:cookies.flow,value:anchor,url:origin,secure:true,httpOnly:true,sameSite:'Lax'},
  {name:cookies.admin,value:adminToken,url:origin,secure:true,httpOnly:true,sameSite:'Lax'},
  {name:cookies.learner,value:learnerToken,url:origin,secure:true,httpOnly:true,sameSite:'Lax'}]);
 await page.setViewportSize({width:390,height:844});
 await page.goto(origin+'/admin/studio');
 await expect(page.getByRole('heading',{name:'Manage Excel Study'})).toBeVisible();
 await page.getByRole('navigation',{name:'Admin Studio workspace'}).getByRole('button',{name:'Learning content',exact:true}).click();
 const panel=page.locator('.ea-content-manager'),editor=panel.locator('form');
 await expect(panel.getByRole('heading',{name:'Learning Content Editor'})).toBeVisible();
 await editor.getByLabel('Content title').fill('Stock exercise');
 // Stable accessible names are required even while the selected option changes.
 for(const name of ['Content type','Excel section','Lesson','Professional audience'])
  await expect(editor.getByRole('combobox',{name,exact:true})).toHaveCount(1);
 await editor.getByRole('combobox',{name:'Content type',exact:true}).selectOption('quiz');
 const lesson=editor.getByRole('combobox',{name:'Lesson',exact:true});
 await editor.getByRole('combobox',{name:'Excel section',exact:true}).selectOption('5');
 await expect(lesson.locator('option[value="Section_5_Lookups.html"]')).toHaveCount(1);
 await lesson.selectOption('Section_5_Lookups.html');
 await expect(lesson).toHaveValue('Section_5_Lookups.html');
 await editor.getByRole('combobox',{name:'Excel section',exact:true}).selectOption('1');
 await lesson.selectOption('Section_1_Study.html');
 await expect(lesson).toHaveValue('Section_1_Study.html');
 await editor.getByLabel('Explanation or instructions').fill('Add the amounts.');
 await editor.getByRole('button',{name:'Add table / dataset'}).click();
 await editor.getByLabel('Row 1 column 1',{exact:true}).fill('001');
 await editor.getByLabel('Row 1 column 2',{exact:true}).fill('1200');
 await editor.getByRole('button',{name:'Add formula',exact:true}).click();
 await editor.getByLabel('Excel formula beginning with =').fill('=SUM(B2:B8)');
 await editor.getByRole('button',{name:'Add quiz question'}).click();
 await editor.getByLabel('Question',{exact:true}).fill('Which function adds values?');
 await editor.getByLabel('Choice A (required)').fill('SUM');
 await editor.getByLabel('Choice B (required)').fill('COUNT');
 await editor.getByLabel('Correct-answer explanation · private').fill('PRIVATE-KEY: adds values.');
 await editor.getByRole('button',{name:'Preview learner content'}).click();
 await expect(editor.locator('.ea-content-preview')).toContainText('Which function adds values?');
 await expect(editor.locator('.ea-content-preview')).not.toContainText('PRIVATE-KEY');
 await editor.getByRole('button',{name:'Preview private answers'}).click();
 await expect(editor.locator('.ea-content-preview')).toContainText('PRIVATE-KEY');
 for(const viewport of [{width:320,height:740},{width:390,height:844},{width:768,height:1024},{width:1280,height:800}]){
  await page.setViewportSize(viewport);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 }
 await page.setViewportSize({width:390,height:844});
 const saved=()=>expect(page.getByText('Saved. Current access verified.',{exact:true})).toBeVisible();
 await editor.getByRole('button',{name:'Save content draft'}).click();await saved();
 expect(catalog[0].blocks.find(b=>b.kind==='table').rows).toEqual([['001',1200]]);
 const draft=panel.locator('details').filter({has:page.locator('summary',{hasText:'Stock exercise · v1 · draft'})});
 await draft.locator('summary').click();await draft.getByRole('button',{name:'Publish reviewed content'}).click();await saved();
 const published=panel.locator('details').filter({has:page.locator('summary',{hasText:'Stock exercise · v1 · published'})});
 await published.locator('summary').click();await published.getByRole('button',{name:'Create next content revision'}).click();
 await editor.getByLabel('Content title').fill('Stock exercise revised');
 await editor.getByRole('button',{name:'Save content draft'}).click();await saved();
 await expect(panel.getByText('Stock exercise revised · v2 · draft',{exact:true})).toBeVisible();
 const result=await page.goto(origin+'/excel/section-1/Section_1_Study.html');expect(result.status()).toBe(200);
 const html=await result.text();expect(html).toContain('Stock exercise');expect(html).not.toContain('Stock exercise revised');expect(html).not.toContain('PRIVATE-KEY');
 const supplement=page.locator('.ea-content-supplements');await expect(supplement).toHaveCount(1);
 active=false;const denied=await page.goto(origin+'/excel/section-1/Section_1_Study.html');expect(denied.status()).toBe(401);
});
