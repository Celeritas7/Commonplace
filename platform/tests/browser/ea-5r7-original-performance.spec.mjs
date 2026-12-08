import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createRequestCore} from '../../acceptance/ea-5r2-request-core.mjs';
import {buildFixtureSectionCurriculum} from '../../acceptance/ea-5r2-section-curriculum.mjs';
import {createOriginalLearningRuntime} from '../../acceptance/ea-5r7-original-runtime.mjs';
import {DEFAULT_PACKAGE} from '../../acceptance/ea-5r6b-packages.mjs';
import {performanceSectionRevision} from '../../acceptance/ea-5r6e-performance.mjs';
import {originalQuizDefinition,validOriginalCommand,validOriginalAdminQuery} from '../../acceptance/ea-5r7-original-contract.mjs';
import {createStudyCheckpoint} from '../../learning-records/personal-checkpoints.mjs';

const origin='https://original-performance.example.invalid',anchor='a'.repeat(64),adminToken='b'.repeat(64),learnerToken='c'.repeat(64);
const cookies={flow:'__Host-cp_excel_flow',admin:'__Host-cp_excel_admin',learner:'__Host-cp_excel_learner'};
const uid=n=>'20000000-0000-4000-8000-'+String(n).padStart(12,'0');
const first=uid(1),second=uid(2),mask=2;
const pkg={id:DEFAULT_PACKAGE,version:2,title:'General office',description:'Reviewed',templates:Array(7).fill('general-office')};
const scoped=await buildFixtureSectionCurriculum({mode:'disposable-only',sourceCommit:'39d72df75b1f9b6ac44591b39f44aa8736ee8631',originalLearning:true});
const originalRuntime=createOriginalLearningRuntime({scoped});
const revision=performanceSectionRevision(scoped,2);
const [script,css]=await Promise.all([readFile(new URL('../../admin/restricted-excel.mjs',import.meta.url)),readFile(new URL('../../admin/studio.css',import.meta.url))]);
const recordedAt='2026-12-08T00:00:00.000Z';

function fixtureRecords(member,lesson,offset,{prior=false,correct=true}={}){
 const target={section:2,pageRevision:revision,page:'Section_2_Study.html',family:'f1',lesson,scenario:'general-office',mode:'guided'};
 const checkpoint=createStudyCheckpoint({kind:'draft',lesson,scenario:target.scenario,mode:target.mode,view:'practice',state:{values:['12','','5'],formula:'='+lesson.toUpperCase()+'(unfinished '+member,quizChoice:null}});
 const scope={learnerId:member,packageId:pkg.id,packageVersion:pkg.version};
 const worksheet={seq:prior?2:1,operationId:uid(offset+1),kind:'worksheet',scope,target,recordedAt,revision:1,checkpoint};
 const pin=originalQuizDefinition(lesson,target.scenario),answers=pin.answers.map((answer,index)=>correct?answer:(answer+1)%pin.choiceCounts[index]);
 const quiz={seq:worksheet.seq+1,operationId:uid(offset+2),kind:'quiz',scope,target,recordedAt,title:'Original quiz · '+lesson.toUpperCase(),answers,correct:answers.map((answer,index)=>answer===pin.answers[index]),score:correct?answers.length:0,total:answers.length};
 return prior?[{...structuredClone(worksheet),seq:1,operationId:uid(offset),scope:{...scope,packageVersion:1},checkpoint:{...checkpoint,state:{...checkpoint.state,formula:'=SUM(previous package worksheet'}}},worksheet,quiz]:[worksheet,quiz];
}
function metadata(record){const {checkpoint,...rest}=record;return rest;}
function sectionSummary(rows,all=false){
 return Array.from({length:7},(_,i)=>i+1).filter(section=>all||mask&(1<<(section-1))).map(section=>{
  const selected=rows.filter(row=>row.target.section===section),quizzes=selected.filter(row=>row.kind==='quiz');
  const latest=new Map();for(const row of quizzes)latest.set(JSON.stringify([row.scope.packageVersion,row.target]),row);
  return {section,worksheets:selected.length-quizzes.length,attempts:quizzes.length,correct:[...latest.values()].reduce((n,row)=>n+row.score,0),total:[...latest.values()].reduce((n,row)=>n+row.total,0)};
 });
}
function deferred(){let release;const promise=new Promise(resolve=>{release=resolve;});return {promise,release};}

async function fixture(page){
 const rows=new Map([[first,fixtureRecords(first,'sum',100,{prior:true})],[second,fixtureRecords(second,'average',200,{correct:false})]]);
 const state={owner:first,packageVersion:pkg.version,learnerActive:true,adminActive:true,rows,queries:[],hold:null};
 const originalSnapshot=JSON.stringify([...rows]);
 const authored={seq:1,eventId:uid(300),kind:'reading',section:2,lesson:'Section_2_Study.html',pageRevision:revision,packageId:pkg.id,packageVersion:pkg.version,contentId:'',contentVersion:0,title:'Section_2_Study.html',answers:[],correct:[],score:0,total:0,recordedAt};
 function authoredQuery(query,all=false){
  if(query.op==='summary')return {scope:all?'all-packages':'current-package',packageId:all?'':pkg.id,packageVersion:all?0:pkg.version,mask:all?127:mask,through:1,count:1,sections:Array.from({length:7},(_,i)=>i+1).filter(section=>all||section===2).map(section=>({section,readings:section===2?1:0,materials:0,attempts:0,correct:0,total:0}))};
  if(query.op==='history')return {through:query.through,events:query.after<1&&query.through>=1?[authored]:[],nextAfter:null};
  throw Error('The Performance review must not write authored records.');
 }
 function originalQuery(member,query,all=false){
  state.queries.push({member,query:structuredClone(query),administrator:all});
  const retained=rows.get(member)??[],selected=retained.filter(row=>all||row.scope.packageVersion===state.packageVersion);
  if(query.op==='context')return {learnerId:member,packageId:pkg.id,packageVersion:state.packageVersion,mask,templates:pkg.templates};
  if(query.op==='summary'){
   const sections=sectionSummary(selected,all),worksheets=sections.reduce((n,s)=>n+s.worksheets,0),attempts=sections.reduce((n,s)=>n+s.attempts,0);
   return {scope:all?'all-packages':'current-package',learnerId:member,packageId:all?'':pkg.id,packageVersion:all?0:state.packageVersion,mask:all?127:mask,through:retained.at(-1)?.seq??0,count:selected.length,worksheets,attempts,sections};
  }
  if(query.op==='history')return {through:query.through,events:selected.filter(row=>row.seq>query.after&&row.seq<=query.through).map(metadata),nextAfter:null};
  if(query.op==='receipt')return selected.find(row=>row.operationId===query.operationId&&(!query.scope||JSON.stringify(row.scope)===JSON.stringify(query.scope)))??null;
  throw Error('The original Performance review must only read learning records.');
 }
 const directory={window_open:false,open_until:null,members:[first,second].map((id,i)=>({id,email:'learner-'+(i+1)+'@example.invalid',status:'active',revision:1,section:'office.excel',identity_bound:true,last_sign_in_at:recordedAt,approval_expires:'2026-12-09T00:00:00.000Z',section_mask:mask,approval_state:'registered'}))};
 const store={
  async adminAction(b,t,op,data){
   if(b!==anchor||t!==adminToken||!state.adminActive)return {allowed:false};
   if(op==='studioCheck')return {allowed:true,value:true};
   if(op==='studioSnapshot')return {allowed:true,value:directory};
   if(op==='packageSnapshot')return {allowed:true,value:{versions:[{...pkg,version:1},pkg],assignments:[first,second].map(id=>({id,packageId:pkg.id,version:pkg.version}))}};
   if(op==='contentSnapshot')return {allowed:true,value:[]};
   if(op==='adminPerformance'&&rows.has(data.memberId))return {allowed:true,value:authoredQuery(data.query,true)};
   if(op==='adminOriginalLearning'&&rows.has(data.memberId)&&validOriginalAdminQuery(data.query))return {allowed:true,value:originalQuery(data.memberId,data.query,true)};
   return {allowed:false};
  },
  async learnerPackage(b,t){return b===anchor&&t===learnerToken&&state.learnerActive?{mask,package:{...pkg,version:state.packageVersion}}:null;},
  async learnerContent(){return [];},
  async learnerPerformance(b,t,query){return b===anchor&&t===learnerToken&&state.learnerActive?authoredQuery(query):null;},
  async learnerOriginalLearning(b,t,query){
   if(b!==anchor||t!==learnerToken||!state.learnerActive||!validOriginalCommand(query))return null;
   if(query.scope&&(query.scope.learnerId!==state.owner||query.scope.packageId!==pkg.id||query.scope.packageVersion!==state.packageVersion))return null;
   return originalQuery(state.owner,query);
  }
 };
 const handle=createRequestCore({origin,cookies,administrator:{email:'admin@example.invalid',sub:'owner'},profile:{issuer:'https://accounts.example.invalid',clientId:'fixture',authorizationEndpoint:'https://accounts.example.invalid/auth'},verify:async()=>{throw Error('No OAuth network');},store,scoped,adminStudio:true,packagesEnabled:true,contentEnabled:true,performanceEnabled:true,originalRuntime,readShell:path=>path==='/admin/studio.js'?{body:script,type:'text/javascript; charset=utf-8'}:path==='/admin/studio.css'?{body:css,type:'text/css; charset=utf-8'}:null});
 await page.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url());if(url.origin!==origin)return route.abort();
  const body=request.method()==='POST'?request.postDataJSON():null;
  const response=await handle(new Request(url,{method:request.method(),headers:await request.allHeaders(),body:request.method()==='POST'?request.postDataBuffer():undefined}));
  const hold=state.hold,query=body?.query??body;
  if(hold&&url.pathname===hold.path&&query?.op===hold.op&&(!hold.member||body?.memberId===hold.member)){
   state.hold=null;hold.started.release();await hold.block.promise;
  }
  await route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:Buffer.from(await response.arrayBuffer())});
 });
 await page.context().addCookies([{name:cookies.flow,value:anchor,url:origin,secure:true,httpOnly:true,sameSite:'Lax'},{name:cookies.admin,value:adminToken,url:origin,secure:true,httpOnly:true,sameSite:'Lax'},{name:cookies.learner,value:learnerToken,url:origin,secure:true,httpOnly:true,sameSite:'Lax'}]);
 return {state,originalSnapshot,authored,hold(path,op,member){const held={path,op,member,started:deferred(),block:deferred()};state.hold=held;return held;}};
}
async function exportFile(page,button){
 const pending=page.waitForEvent('download');await button.click();const download=await pending;
 const wrapper=JSON.parse(await readFile(await download.path(),'utf8'));
 expect(wrapper.sha256).toBe(createHash('sha256').update(wrapper.payload).digest('hex'));
 return {name:download.suggestedFilename(),payload:JSON.parse(wrapper.payload)};
}
async function rendered(page){await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));}

test('learner Performance shows original saved revisions and quizzes alongside existing study facts, and exports full exact receipts',async({page})=>{
 test.setTimeout(60000);const {state,originalSnapshot}=await fixture(page);
 await page.setViewportSize({width:390,height:844});expect((await page.goto(origin+'/learner/performance')).status()).toBe(200);
 const original=page.locator('[data-ea-original-dashboard]'),authored=page.locator('[data-ea-dashboard]');
 await expect(page.locator('html')).not.toHaveAttribute('data-ea-locked','');
 await expect(authored.locator('[data-history]')).toContainText('Marked as read');
 await expect(original).toContainText('1 saved worksheet revisions · 1 original quiz attempts');
 await expect(original).toContainText('Saved worksheet; no assessment credit');
 await expect(original).toContainText('Original quiz score 1 / 1');
 await expect(original.getByRole('status')).toContainText('End of history.');
 const saved=await exportFile(page,original.getByRole('button',{name:'Export original worksheet and quiz records'}));
 expect(saved.name).toBe('Commonplace-original-learning-'+first+'.json');
 expect(saved.payload).toMatchObject({schema:'cp-excel-original-records/1',scope:'current-package',learnerId:first,packageId:pkg.id,packageVersion:2,mask,through:3});
 expect(saved.payload.events).toEqual(state.rows.get(first).filter(row=>row.scope.packageVersion===2));
 expect(saved.payload.events[0].checkpoint.state.formula).toBe('=SUM(unfinished '+first);
 expect(saved.payload.events[1]).toMatchObject({answers:[0],correct:[true],score:1,total:1});
 expect(saved.payload.events.every(row=>row.scope.learnerId===first&&row.scope.packageVersion===2)).toBe(true);
 for(const width of [320,390,768,1280]){await page.setViewportSize({width,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);}
 await page.reload();await expect(original).toContainText('Original quiz score 1 / 1');
 expect(JSON.stringify([...state.rows])).toBe(originalSnapshot);
 expect(state.queries.every(({query})=>['context','summary','history','receipt'].includes(query.op))).toBe(true);
});

test('Admin Studio Learner Performance isolates delayed member history and export, while retaining all original package versions',async({page})=>{
 test.setTimeout(60000);const {state,hold,originalSnapshot}=await fixture(page),downloads=[];page.on('download',d=>downloads.push(d));
 await page.goto(origin+'/admin/studio');await expect(page.getByRole('heading',{name:'Manage Excel Study'})).toBeVisible();
 await page.getByRole('navigation',{name:'Admin Studio workspace'}).getByRole('button',{name:'Performance',exact:true}).click();
 const panel=page.locator('.ea-performance-manager'),original=panel.locator('.ea-original-performance'),select=panel.getByRole('combobox',{name:'Performance learner',exact:true});
 await expect(original.getByRole('heading',{name:'Original worksheets and lesson quizzes'})).toBeVisible();
 const oldHistory=hold('/admin/original-learning','history',first);
 await select.selectOption(first);await oldHistory.started.promise;
 await select.selectOption(second);await expect(original).toContainText('Original quiz · AVERAGE');
 await expect(original).toContainText('Original quiz score 0 / 1');await expect(original.getByRole('status')).toContainText('End of history.');
 const releasedHistory=page.waitForResponse(r=>r.url()===origin+'/admin/original-learning'&&r.request().postDataJSON()?.memberId===first&&r.request().postDataJSON()?.query?.op==='history');
 oldHistory.block.release();await releasedHistory;await rendered(page);
 await expect(original).not.toContainText('Original quiz · SUM');await expect(original).toContainText('Original quiz · AVERAGE');
 await select.selectOption(first);await expect(original).toContainText('2 saved worksheet revisions · 1 original quiz attempts');
 await expect(original.getByRole('status')).toContainText('End of history.');
 const oldExport=hold('/admin/original-learning','receipt',first);
 await original.getByRole('button',{name:'Export original worksheet and quiz records'}).click();await oldExport.started.promise;
 await select.selectOption(second);await expect(original).toContainText('Original quiz · AVERAGE');
 const releasedExport=page.waitForResponse(r=>r.url()===origin+'/admin/original-learning'&&r.request().postDataJSON()?.memberId===first&&r.request().postDataJSON()?.query?.op==='receipt');
 oldExport.block.release();await releasedExport;await rendered(page);expect(downloads).toHaveLength(0);
 const secondSaved=await exportFile(page,original.getByRole('button',{name:'Export original worksheet and quiz records'}));
 expect(secondSaved.payload.learnerId).toBe(second);expect(secondSaved.payload.events).toEqual(state.rows.get(second));
 await expect(panel.getByText('1 retained study records · All package versions')).toBeVisible();
 await select.selectOption(first);await expect(original.getByRole('status')).toContainText('End of history.');
 const firstSaved=await exportFile(page,original.getByRole('button',{name:'Export original worksheet and quiz records'}));
 expect(firstSaved.payload).toMatchObject({scope:'all-packages',learnerId:first,packageId:'',packageVersion:0,mask:127,through:3});
 expect(firstSaved.payload.events).toEqual(state.rows.get(first));
 expect(firstSaved.payload.events.map(row=>row.scope.packageVersion)).toEqual([1,2,2]);
 await expect(panel.getByRole('button',{name:'Export authored learning history'})).toBeVisible();
 expect(JSON.stringify([...state.rows])).toBe(originalSnapshot);
});

test('a learner access lock clears original history and prevents a delayed read from repainting private records',async({page})=>{
 test.setTimeout(45000);const {state,hold}=await fixture(page);
 await page.goto(origin+'/learner/performance');const original=page.locator('[data-ea-original-dashboard]');
 await expect(original).toContainText('Original quiz score 1 / 1');await expect(original.getByRole('status')).toContainText('End of history.');
 const late=hold('/learner/original-learning/data','history');
 await original.getByRole('button',{name:'Refresh original records'}).click();await late.started.promise;
 state.learnerActive=false;
 await page.evaluate(()=>document.documentElement.setAttribute('data-ea-locked',''));
 const response=page.waitForResponse(r=>r.url()===origin+'/learner/original-learning/data'&&r.request().postDataJSON()?.op==='history');
 late.block.release();await response;await rendered(page);
 await expect(original).not.toContainText('Original quiz score');await expect(original).not.toContainText('Worksheet revision');
 // The access gate hides main; verify the retained status node was cleared too.
 await expect(original.getByRole('status',{includeHidden:true})).toHaveText('');
 expect((await page.goto(origin+'/learner/performance')).status()).toBe(401);
});

test('package reassignment between summary and history fails closed for both populated and empty replacement scopes',async({page})=>{
 test.setTimeout(60000);const {state,hold}=await fixture(page);
 const original=page.locator('[data-ea-original-dashboard]');
 for(const nextVersion of [1,3]){
  state.packageVersion=2;await page.goto(origin+'/learner/performance');
  await expect(original).toContainText('Original quiz score 1 / 1');await expect(original.getByRole('status')).toContainText('End of history.');
  const oldSummary=hold('/learner/original-learning/data','summary');
  await original.getByRole('button',{name:'Refresh original records'}).click();await oldSummary.started.promise;
  state.packageVersion=nextVersion;oldSummary.block.release();
  await expect(original.getByRole('status')).toContainText('Original records could not be confirmed.');
  await expect(original).not.toContainText('Original quiz score');await expect(original).not.toContainText('Worksheet revision');
  await expect(original).not.toContainText('1 saved worksheet revisions');
 }
});
