import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequestCore} from '../acceptance/ea-5r2-request-core.mjs';
import {createWorkbookReview,createWorkbookFixtureRepository,FILE_LIMIT} from '../acceptance/ea-5r6c-workbook-review.mjs';
import {DEFAULT_PACKAGE} from '../acceptance/ea-5r6b-packages.mjs';
const origin='https://workbooks.example.invalid';
const cookies={flow:'__Host-cp_excel_flow',admin:'__Host-cp_excel_admin',learner:'__Host-cp_excel_learner'};
const anchor='a'.repeat(64),adminToken='b'.repeat(64),learnerToken='c'.repeat(64),otherToken='d'.repeat(64);
const memberId='10000000-0000-4000-8000-000000000001',otherId='10000000-0000-4000-8000-000000000002';
const context=createHash('sha256').update('ea5r2-admin-context-v1:'+adminToken).digest('hex');
const p={id:DEFAULT_PACKAGE,version:1,title:'General office',description:'Reviewed',templates:Array(7).fill('general-office')};
function fixture(){
 const directory={members:[{id:memberId,revision:1,status:'active',section_mask:127},{id:otherId,revision:1,status:'active',section_mask:127}]};
 const catalog={versions:[p],assignments:[]};
 let admin=true,learner=true,mask=127;
 const store={
  adminAction:async(b,t,op)=>b===anchor&&t===adminToken&&admin?{allowed:true,value:op==='studioCheck'?true:op==='studioSnapshot'?directory:catalog}:{allowed:false},
  learnerPackage:async(b,t)=>b===anchor&&[learnerToken,otherToken].includes(t)&&learner?{mask,package:p}:null
 };
 const repository=createWorkbookFixtureRepository({mode:'disposable-only'});
 const review=()=>createWorkbookReview({mode:'disposable-only',repository,resolveLearner:async(b,t)=>b===anchor?t===learnerToken?memberId:t===otherToken?otherId:null:null});
 const options={origin,cookies,administrator:{email:'admin@example.invalid',sub:'owner'},profile:{issuer:'https://accounts.example.invalid',clientId:'fixture',authorizationEndpoint:'https://accounts.example.invalid/auth'},verify:async()=>{throw Error('No OAuth network');},store,scoped:{has:()=>false},adminStudio:true,packagesEnabled:true,readShell:()=>null};
 let handle=createRequestCore({...options,workbookReview:review()});
 const request=(path,{token=adminToken,role='admin',method='GET',body,headers={}}={})=>handle(new Request(origin+path,{method,body,headers:{
  cookie:cookies.flow+'='+anchor+'; '+cookies[role]+'='+token,'sec-fetch-site':'same-origin',
  ...(role==='admin'?{'x-cp-admin-context':context}:{}),...(method==='POST'?{origin}:{}),...headers}}));
 const action=d=>request('/admin/workbooks/action',{method:'POST',body:JSON.stringify(d),headers:{'content-type':'application/json'}});
 const read=async response=>{assert.equal(response.status,200);return (await response.json()).value;};
 return {request,action,read,repository,disableAdmin:()=>admin=false,disableLearner:()=>learner=false,mask:n=>mask=n,reopen:()=>handle=createRequestCore({...options,workbookReview:review()})};
}
const meta={title:'Inventory exercise',description:'Review & compare',instructions:'Use SUM.\nCheck totals.',section:1,lesson:'Section_1_Study.html',packageId:p.id,packageVersion:1};
const filePath=(id,version,kind)=>'/learner/workbooks/file/'+id+'/'+version+'/'+kind;
test('versioned workbook review: independent exercises, pinned revisions, upload, generation, preview, solution release and lifecycle',async()=>{
 const f=fixture();
 let s=await f.read(await f.request('/admin/workbooks'));assert.equal(s.revision,0);
 const create=async(id='',version=0,title=meta.title)=>f.read(await f.action({op:'create',expected:s.revision,id,version,...meta,title}));
 s=await create();const id=s.versions[0].id;
 s=await create('',0,'Second exercise');const second=s.versions.find(v=>v.id!==id).id;
 assert.notEqual(id,second);
 const act=async(op,id,version,extra={})=>f.read(await f.action({op,expected:s.revision,id,version,...extra}));
 assert.equal((await f.action({op:'publish',expected:s.revision,id,version:1})).status,409);
 s=await act('generate',id,1,{family:'D2'});
 let v=s.versions.find(v=>v.id===id);assert.equal(v.status,'draft');
 assert.ok(v.files.practice.bytes>0&&v.files.solution.bytes>0);
 assert.equal(v.files.practice.path,undefined);
 const preview=await f.request('/admin/workbooks/file/'+id+'/1/practice');
 assert.equal(preview.status,200);const bytes=Buffer.from(await preview.arrayBuffer());
 assert.equal(createHash('sha256').update(bytes).digest('hex'),v.files.practice.sha256);
 const upload=(body,name='custom.xlsx')=>f.request('/admin/workbooks/upload/'+second+'/1/practice',{method:'POST',body,headers:{'content-type':'application/octet-stream','x-cp-filename':name,'x-cp-workbook-revision':String(s.revision)}});
 assert.equal((await upload(Buffer.from('not a workbook'))).status,400);
 assert.equal((await upload(Buffer.alloc(FILE_LIMIT+1))).status,413);
 assert.equal((await upload(bytes,'wrong.xlsm')).status,400);
 s=await f.read(await upload(bytes));assert.equal(s.versions.find(x=>x.id===second).files.practice.filename,'custom.xlsx');
 const learner=(path,token=learnerToken)=>f.request(path,{role:'learner',token});
 assert.equal((await learner(filePath(id,1,'practice'))).status,403);
 s=await act('publish',id,1);
 assert.equal((await learner(filePath(id,1,'practice'))).status,403,'publishing alone does not grant access');
 s=await act('assign',id,1,{memberId,memberRevision:1,releaseSolution:false});
 assert.equal((await learner(filePath(id,1,'practice'))).status,200);
 assert.equal((await learner(filePath(id,1,'solution'))).status,403);
 assert.equal((await learner(filePath(id,1,'practice'),otherToken)).status,403);
 assert.match(await (await learner('/learner/workbooks/section-1')).text(),/Inventory exercise/);
 assert.doesNotMatch(await (await learner('/learner/workbooks/section-1',otherToken)).text(),/Inventory exercise/);
 assert.equal((await f.action({op:'generate',expected:s.revision,id,version:1,family:'D2'})).status,409);
 assert.equal((await f.action({op:'archive',expected:s.revision-1,id,version:1})).status,409);
 s=await create(id,1,'Inventory exercise revised');
 s=await act('generate',id,2,{family:'D2'});s=await act('publish',id,2);
 assert.equal((await learner(filePath(id,2,'practice'))).status,403);
 assert.equal((await learner(filePath(id,1,'practice'))).status,200);
 s=await act('assign',id,2,{memberId,memberRevision:1,releaseSolution:true});
 assert.equal((await learner(filePath(id,1,'practice'))).status,403);
 assert.equal((await learner(filePath(id,2,'solution'))).status,200);
 s=await act('archive',id,2);assert.equal((await learner(filePath(id,2,'practice'))).status,403);
 s=await act('restore',id,2);assert.equal((await learner(filePath(id,2,'practice'))).status,200);
 f.reopen();assert.equal((await learner(filePath(id,2,'practice'))).status,200);
 f.mask(2);assert.equal((await learner(filePath(id,2,'practice'))).status,403);
 f.mask(127);f.disableLearner();assert.equal((await learner(filePath(id,2,'practice'))).status,401);
 assert.equal((await f.request('/admin/workbooks',{headers:{'x-cp-admin-context':'wrong'}})).status,403);
 assert.equal((await f.request('/admin/workbooks',{role:'learner',token:learnerToken})).status,403);
 assert.equal((await f.request('/admin/workbooks',{headers:{'sec-fetch-site':'cross-site'}})).status,403);
 f.disableAdmin();assert.equal((await f.request('/admin/workbooks')).status,401);
});
test('fixture creation is explicitly disposable',()=>{
 assert.throws(()=>createWorkbookFixtureRepository({mode:'hosted-candidate'}));
 assert.throws(()=>createWorkbookReview({mode:'hosted-candidate'}));
});
