import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {createRequestCore} from '../../acceptance/ea-5r2-request-core.mjs';
import {buildFixtureSectionCurriculum} from '../../acceptance/ea-5r2-section-curriculum.mjs';
import {DEFAULT_PACKAGE} from '../../acceptance/ea-5r6b-packages.mjs';
import {validPerformanceCommand} from '../../acceptance/ea-5r6e-performance.mjs';
const origin='https://performance-browser.example.invalid',anchor='a'.repeat(64),adminToken='b'.repeat(64),learnerToken='c'.repeat(64);
const cookies={flow:'__Host-cp_excel_flow',admin:'__Host-cp_excel_admin',learner:'__Host-cp_excel_learner'};
const p={id:DEFAULT_PACKAGE,version:1,title:'General office',description:'Reviewed',templates:Array(7).fill('general-office')};
const memberId='20000000-0000-4000-8000-000000000001',quizId='20000000-0000-4000-8000-000000000002';
const lesson='Section_1_Study.html';
const quiz={id:quizId,version:1,revision:2,status:'published',section:1,lesson,packageId:p.id,packageVersion:1,kind:'quiz',title:'Inventory quiz',
 blocks:[{kind:'question',prompt:'Which function adds values?',choices:['SUM','COUNT']},{kind:'question',prompt:'Which function counts numbers?',choices:['SUM','COUNT']}]};
const directory={window_open:false,open_until:null,members:[{id:memberId,email:'learner@example.invalid',status:'active',revision:1,section:'office.excel',identity_bound:true,last_sign_in_at:'2026-12-06T10:00:00.000Z',approval_expires:'2026-12-07T10:00:00.000Z',section_mask:1,approval_state:'registered'}]};
const scoped=await buildFixtureSectionCurriculum({mode:'disposable-only',sourceCommit:'b6dd40047a207e09a0e048640acdd2fc54807511'});
const script=await readFile(new URL('../../admin/restricted-excel.mjs',import.meta.url)),css=await readFile(new URL('../../admin/studio.css',import.meta.url));
test('mobile graded supplemental quiz, explicit reading receipt, learner dashboard, admin history and backup comparison',async({page})=>{
 test.setTimeout(90000);
 const rows=[],commands=[];let active=true,admin=true;
 function query(q,all=false){
  if(q.op==='summary'){
   const quizzes=rows.filter(v=>v.kind==='quiz'),latest=quizzes.at(-1);
   return {scope:all?'all-packages':'current-package',packageId:all?'':p.id,packageVersion:all?0:1,mask:all?127:1,
    through:rows.length,count:rows.length,sections:Array.from({length:all?7:1},(_,i)=>({section:i+1,readings:i===0&&rows.some(v=>v.kind==='reading')?1:0,materials:0,
      attempts:i===0?quizzes.length:0,correct:i===0?latest?.score??0:0,total:i===0?latest?.total??0:0}))};
  }
  if(q.op==='history')return {through:q.through,events:rows.filter(v=>v.seq>q.after&&v.seq<=q.through),nextAfter:null};
  return null;
 }
 const store={
  async adminAction(b,t,op,d){
   if(b!==anchor||t!==adminToken||!admin)return {allowed:false};
   if(op==='studioCheck')return {allowed:true,value:true};
   if(op==='studioSnapshot')return {allowed:true,value:directory};
   if(op==='packageSnapshot')return {allowed:true,value:{versions:[p],assignments:[]}};
   if(op==='contentSnapshot')return {allowed:true,value:[{...quiz,blocks:quiz.blocks.map((q,i)=>({...q,answer:i,explanation:'Private key'}))}]};
   if(op==='adminPerformance'&&d.memberId===memberId)return {allowed:true,value:query(d.query,true)};
   return {allowed:false};
  },
  async learnerPackage(b,t){return b===anchor&&t===learnerToken&&active?{mask:1,package:p}:null;},
  async learnerContent(b,t,n,file){return b===anchor&&t===learnerToken&&active&&n===1&&file===lesson?[quiz]:null;},
  async learnerPerformance(b,t,q){
   if(b!==anchor||t!==learnerToken||!active||!validPerformanceCommand(q))return null;
   if(q.op!=='record')return query(q);
   commands.push(q);
   const prior=rows.find(r=>r.eventId===q.eventId);if(prior)return prior;
   const {op,...d}=q,correct=q.kind==='quiz'?q.answers.map((a,i)=>a===i):[];
   const record={...d,seq:rows.length+1,packageId:p.id,packageVersion:1,title:q.kind==='quiz'?quiz.title:lesson,
    correct,score:correct.filter(Boolean).length,total:correct.length,recordedAt:'2026-12-06T12:00:00.000Z'};
   rows.push(record);return record;
  }
 };
 const handle=createRequestCore({origin,cookies,administrator:{email:'admin@example.invalid',sub:'owner'},
  profile:{issuer:'https://accounts.example.invalid',clientId:'fixture',authorizationEndpoint:'https://accounts.example.invalid/auth'},
  verify:async()=>{throw Error('No OAuth network');},store,scoped,adminStudio:true,packagesEnabled:true,contentEnabled:true,performanceEnabled:true,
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
 const response=await page.goto(origin+'/excel/section-1/'+lesson);expect(response.status()).toBe(200);
 expect(await response.text()).not.toContain('Private key');
 await expect(page.locator('html')).not.toHaveAttribute('data-ea-locked','');
 const card=page.locator('.ea-content-card').filter({hasText:'Inventory quiz'});
 await card.locator('summary').click();
 await card.getByRole('button',{name:'Submit quiz attempt'}).click();
 await expect(card.getByText('Select an answer for every question.')).toBeVisible();expect(commands.length).toBe(0);
 await card.locator('[data-ea-question]').nth(0).getByRole('radio',{name:'SUM',exact:true}).check();
 await card.locator('[data-ea-question]').nth(1).getByRole('radio',{name:'SUM',exact:true}).check();
 await card.getByRole('button',{name:'Submit quiz attempt'}).click();
 await expect(card.locator('[data-ea-result]')).toContainText('Saved score: 1 / 2');
 await page.getByRole('button',{name:'Mark lesson as read'}).click();
 await expect(page.locator('[data-ea-lesson] [data-ea-result]')).toContainText('Lesson marked as read.');
 expect(rows.length).toBe(2);expect(commands[0].answers).toEqual([0,0]);
 await page.getByRole('link',{name:'View progress and assessment history'}).click();
 const dash=page.locator('[data-ea-dashboard]');
 await expect(dash.locator('[data-history]')).toContainText('Quiz score 1 / 2');
 await expect(dash.locator('[data-summary]')).toContainText('Review suggested');
 await expect(dash.locator('[data-history]')).toContainText('Marked as read');
 await page.reload();
 await expect(dash.locator('[data-history]')).toContainText('Quiz score 1 / 2');
 for(const width of [320,390,768,1280]){await page.setViewportSize({width,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);}
 await page.setViewportSize({width:390,height:844});
 await page.goto(origin+'/admin/studio');
 await expect(page.getByRole('heading',{name:'Manage Excel Study'})).toBeVisible();
 await page.getByRole('navigation',{name:'Admin Studio workspace'}).getByRole('button',{name:'Performance',exact:true}).click();
 const panel=page.locator('.ea-performance-manager');
 await panel.getByRole('combobox',{name:'Performance learner',exact:true}).selectOption(memberId);
 await expect(panel.getByText('2 retained study records · All package versions')).toBeVisible();
 await expect(panel.getByText(/Score 1 \/ 2 · Q1: correct/)).toBeVisible();
 const downloadPromise=page.waitForEvent('download');await panel.getByRole('button',{name:'Export complete learner history'}).click();
 const download=await downloadPromise;
 expect(download.suggestedFilename()).toBe('Commonplace-learner-'+memberId+'.json');
 const backup=await readFile(await download.path());
 const saved=JSON.parse(JSON.parse(backup.toString()).payload);expect(saved.events.length).toBe(2);expect(saved.memberId).toBe(memberId);
 await panel.locator('input[type=file]').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:backup});
 await panel.getByRole('button',{name:'Compare a backup with saved history'}).click();
 await expect(panel.getByText('Backup comparison: 2 matching · 0 missing · 0 conflicting. No records changed.')).toBeVisible();
 expect(rows.length).toBe(2);
 active=false;expect((await page.goto(origin+'/learner/performance')).status()).toBe(401);
 admin=false;expect((await page.goto(origin+'/admin/studio')).status()).toBe(401);
});
