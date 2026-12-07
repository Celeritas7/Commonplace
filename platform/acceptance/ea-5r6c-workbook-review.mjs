// EA-5R6C disposable review workflow. No hosted transport, storage credential,
// network calls, or production registration changes. Never use fixture state in Vercel.
import {randomUUID,createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {inspectAttachment} from '../materials/file-policy.mjs';
import {pages} from './ea-5r2-section-runtime.mjs';
import {DEFAULT_PACKAGE,validPackageAccess} from './ea-5r6b-packages.mjs';
export const FILE_LIMIT=2*1024*1024, CATALOG_LIMIT=40*1024*1024, VERSION_LIMIT=100;
const mime='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
const positive=x=>Number.isSafeInteger(x)&&x>0&&x<=2147483647;
const text=(x,max,empty=false)=>typeof x==='string'&&x.length<=max&&x===x.trim()&&(empty||x.length>0)&&!/[\u0000-\u001f\u007f]/.test(x);
const exact=(x,k)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const key=(id,version)=>id+'@'+version;
const hash=b=>createHash('sha256').update(b).digest('hex');
const fail=(status=400)=>{throw Object.assign(Error('Workbook request refused'),{status});};
const require=(condition,status)=>{if(!condition)fail(status);};
const escape=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const kinds=['practice','solution'];
const families=Object.freeze({D2:[1,'createWorkbook'],F1:[2,'createFormulaWorkbook'],F2:[3,'createReferenceWorkbook'],F3:[4,'createTableWorkbook'],F4:[5,'createF4Workbook'],F5D1:[6,'createSummaryWorkbook'],F5D2:[6,'createPivotWorkbook'],F5D3:[6,'chart']});
const fileName=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,119}\.xlsx$/.test(x);
const findVersion=(state,id,version)=>state.versions.find(v=>v.id===id&&v.version===version);
const packageOf=(catalog,id)=>catalog.assignments.find(a=>a.id===id)??{packageId:DEFAULT_PACKAGE,version:1};
const samePackage=(v,p)=>v.packageId===p.packageId&&v.packageVersion===p.version;
const size=state=>state.versions.reduce((n,v)=>n+Object.values(v.files).reduce((m,f)=>m+f.bytes,0),0);
const initial=()=>({revision:0,versions:[],assignments:[]});
// Test-only adapter. Serialized copy-on-write mutations preserve prior state on
// rejection; a new handler can reuse the same repository. No browser/localStorage.
export function createWorkbookFixtureRepository({mode}={}){
 require(mode==='disposable-only');
 let state=initial(),objects=new Map(),tail=Promise.resolve();
 return Object.freeze({
  read:async()=>structuredClone(state),
  file:async path=>objects.has(path)?Buffer.from(objects.get(path)):null,
  mutate:(expected,operation)=>{
   const result=tail.then(async()=>{
    require(Number.isSafeInteger(expected)&&expected===state.revision,409);
    const draft=structuredClone(state),nextObjects=new Map(objects);
    const write=(bytes,receipt)=>{
     const path=randomUUID();nextObjects.set(path,Buffer.from(bytes));return {...receipt,path};
    };
    const remove=path=>nextObjects.delete(path); // draft-only, no published byte deletion
    await operation(draft,write,remove);
    require(draft.versions.length<=VERSION_LIMIT&&size(draft)<=CATALOG_LIMIT,413);
    draft.revision++;state=draft;objects=nextObjects;
    return structuredClone(state);
   });
   tail=result.catch(()=>{});return result;
  }
 });
}
let generator;
export function generateReviewedWorkbook(family,scenario,kind){
 if(!generator){
  const root=new URL('../../Office_work/Excel_study/',import.meta.url),w={};
  for(const name of ['formula-syntax.js','excel-curriculum.js','excel-scenarios.js','excel-formula-foundations.js','excel-reference-foundations.js','excel-table-foundations.js','excel-decision-foundations.js','excel-conditional-foundations.js','excel-lookup-foundations.js','excel-summary-foundations.js','excel-pivot-foundations.js','excel-chart-foundations.js','excel-tutorial-workbooks.js','excel-chart-workbooks.js'])
   new Function('window','TextEncoder',readFileSync(new URL(name,root),'utf8'))(w,TextEncoder);
  const pins=JSON.parse(readFileSync(new URL('../tests/fixtures/excel-workbook-release-v1.json',import.meta.url),'utf8'));
  generator={w,pins};
 }
 const {w,pins}=generator,method=families[family][1],f=method==='chart'?w.CommonplaceExcelChartWorkbooks.createWorkbook:w.CommonplaceExcelTutorials[method];
 const s=w.CommonplaceExcelScenarios.list().find(x=>x.id===scenario);
 require(s&&s.version===1);
 const output=f(s.id,s.version,kind),bytes=Buffer.from(output.bytes);
 const pin=pins.files.find(x=>x.family===family&&x.scenario===scenario&&x.kind===kind&&x.version===s.version);
 require(pin&&pin.filename===output.filename&&pin.bytes===bytes.length&&pin.sha256===hash(bytes)&&output.mime===mime&&fileName(output.filename)&&bytes.length<=FILE_LIMIT,503);
 return {bytes,receipt:{filename:output.filename,mime,bytes:bytes.length,sha256:pin.sha256}};
}
function publicVersion(v,solution=true){
 const files={};
 for(const [kind,f] of Object.entries(v.files))if(kind==='practice'||solution){
  const {path,...receipt}=f;files[kind]=receipt;
 }
 return {...v,files};
}
function visible(state,access,memberId,section){
 if(!uuid(memberId)||!validPackageAccess(access))return [];
 return state.assignments.filter(a=>a.memberId===memberId).flatMap(a=>{
  const v=findVersion(state,a.id,a.version);
  return v?.status==='published'&&samePackage(v,{packageId:access.package.id,version:access.package.version})&&
   Boolean(access.mask&(1<<(v.section-1)))&&(!section||section===v.section)?[publicVersion(v,a.releaseSolution)]:[];
 });
}
const headers={'Cache-Control':'private, no-store, max-age=0','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Cross-Origin-Resource-Policy':'same-origin','Vary':'Cookie','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"};
const json=(status,value)=>new Response(JSON.stringify(value),{status,headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});
const ok=value=>json(200,{state:'ok',value});
async function body(req,max){
 const declared=req.headers.get('content-length');
 require(declared===null||/^\d+$/.test(declared)&&Number(declared)<=max,413);
 require(req.body);
 const reader=req.body.getReader(),chunks=[];let n=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>max){await reader.cancel();fail(413);}chunks.push(Buffer.from(value));}}
 finally{reader.releaseLock();}
 require(n>0&&(declared===null||Number(declared)===n));
 return Buffer.concat(chunks,n);
}
async function data(req){
 require(/^application\/json(?:;\s*charset=utf-8)?$/i.test(req.headers.get('content-type')??''));
 try{return JSON.parse((await body(req,4096)).toString('utf8'));}catch(e){if(e.status)throw e;fail();}
}
function snapshot(state){
 return {revision:state.revision,versions:state.versions.map(v=>publicVersion(v)),assignments:state.assignments,
  usedBytes:size(state),limitBytes:CATALOG_LIMIT,fileLimit:FILE_LIMIT,lessons:pages,families:Object.entries(families).map(([id,[section]])=>({id,section}))};
}
function catalogVersion(c,id,v){return c.versions.find(p=>p.id===id&&p.version===v);}
function metadata(d,c){
 require(text(d.title,100)&&text(d.description,300,true)&&typeof d.instructions==='string'&&d.instructions.length<=1000&&d.instructions===d.instructions.trim()&&!/[\u0000-\u0009\u000b-\u001f\u007f]/.test(d.instructions)&&Number.isInteger(d.section)&&d.section>=1&&d.section<=7&&
  (d.lesson===''||pages[d.section-1].includes(d.lesson))&&uuid(d.packageId)&&positive(d.packageVersion)&&catalogVersion(c,d.packageId,d.packageVersion));
 return {title:d.title,description:d.description,instructions:d.instructions,section:d.section,lesson:d.lesson,packageId:d.packageId,packageVersion:d.packageVersion};
}
function attachment(bytes,f){
 return new Response(bytes,{headers:{...headers,'Content-Type':'application/octet-stream','Content-Disposition':'attachment; filename="'+f.filename+'"','Content-Length':String(bytes.length)}});
}
function htmlList(list,section){
 const content=list.map(v=>'<article><h2>'+escape(v.title)+' · v'+v.version+'</h2><p>Section '+v.section+(v.lesson?' · '+escape(v.lesson.replace(/\.html$/,'').replaceAll('_',' ')):'')+'</p><p>'+escape(v.description)+'</p><p>'+escape(v.instructions)+'</p>'+
  kinds.filter(k=>v.files[k]).map(k=>'<p><a href="/learner/workbooks/file/'+v.id+'/'+v.version+'/'+k+'">'+(k==='practice'?'Download practice workbook':'Download solution workbook')+' ('+Math.ceil(v.files[k].bytes/1024)+' KB)</a></p>').join('')+'</article>').join('');
 return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Assigned workbooks · Commonplace</title><style>body{font:16px system-ui;color:#184d37;max-width:860px;margin:auto;padding:20px;background:#f3f7f3}article{background:white;border:1px solid #ccdcd1;border-radius:12px;padding:16px;margin:12px 0;overflow-wrap:anywhere}a{color:#18583c}h2{font-size:1.1rem}</style><main><a href="/excel/index.html">Excel Study</a><h1>Assigned workbooks'+(section?' · Section '+section:'')+'</h1>'+(content||'<p>No additional workbooks are assigned.</p>')+'<p>Existing lesson workbook downloads remain available in their original locations.</p></main></html>',{headers:{...headers,'Content-Type':'text/html; charset=utf-8'}});
}
// The gateway provides fresh, server-verified admin and learner callbacks.
// resolveLearner belongs to the disposable server fixture, never the browser.
// This module deliberately cannot be initialized in hosted mode.
export function createWorkbookReview({mode,repository,resolveLearner}={}){
 require(mode==='disposable-only'&&repository&&typeof resolveLearner==='function');
 async function learner(auth){
  const access=await auth.learnerPackage();
  if(!validPackageAccess(access))fail(401);
  const memberId=await resolveLearner(auth.anchor,auth.learnerToken);
  require(uuid(memberId),401);
  return {access,memberId};
 }
 const admin=async auth=>{require(await auth.adminCheck()===true,401);};
 async function action(req,auth){
  const d=await data(req);require(d&&typeof d.op==='string');
  const [catalog,directory]=await Promise.all([auth.packageSnapshot(),auth.studioSnapshot()]);
  require(Array.isArray(catalog?.versions)&&Array.isArray(catalog?.assignments)&&Array.isArray(directory?.members),503);
  return snapshot(await repository.mutate(d.expected,async(state,write,remove)=>{
   await admin(auth);
   if(d.op==='create'||d.op==='edit'){
    require(exact(d,['op','expected','id','version','title','description','instructions','section','lesson','packageId','packageVersion']));
    const fields=metadata(d,catalog);
    if(d.op==='create'){
     require(d.id===''&&d.version===0||uuid(d.id)&&positive(d.version));
     let id=randomUUID(),version=1;
     if(d.id!==''){
      const old=findVersion(state,d.id,d.version);
      require(old&&d.version===Math.max(...state.versions.filter(v=>v.id===d.id).map(v=>v.version)),409);
      require(old.section===fields.section&&old.lesson===fields.lesson,409);
      id=old.id;version=old.version+1;
     }
     state.versions.push({id,version,...fields,status:'draft',files:{}});
    }else{
     const v=findVersion(state,d.id,d.version);require(v?.status==='draft',409);
     require(v.section===fields.section&&v.lesson===fields.lesson,409);
     // Do not silently carry generated/previously reviewed bytes into a different package.
     require(!Object.keys(v.files).length||samePackage(v,{packageId:fields.packageId,version:fields.packageVersion}),409);
     Object.assign(v,fields);
    }
    return;
   }
   if(d.op==='assign'||d.op==='unassign'){
    require(exact(d,d.op==='assign'?['op','expected','id','version','memberId','memberRevision','releaseSolution']:['op','expected','id','version','memberId','memberRevision']));
    const v=findVersion(state,d.id,d.version),row=directory.members.find(m=>m.id===d.memberId);
    require(v&&row&&row.revision===d.memberRevision,409);
    const fresh=await auth.studioSnapshot(),current=fresh.members.find(m=>m.id===row.id);
    require(current?.revision===row.revision,409);
    if(d.op==='unassign'){state.assignments=state.assignments.filter(a=>!(a.memberId===row.id&&a.id===v.id&&a.version===v.version));return;}
    const currentPackages=await auth.packageSnapshot();
    require(v.status==='published'&&['active','suspended'].includes(current.status)&&
     (current.status!=='active'||Boolean(current.section_mask&(1<<(v.section-1))))&&samePackage(v,packageOf(currentPackages,row.id))&&
     typeof d.releaseSolution==='boolean'&&(!d.releaseSolution||v.files.solution),403);
    state.assignments=state.assignments.filter(a=>!(a.memberId===row.id&&a.id===v.id));
    state.assignments.push({id:v.id,version:v.version,memberId:row.id,releaseSolution:d.releaseSolution});return;
   }
   require(exact(d,d.op==='generate'?['op','expected','id','version','family']:['op','expected','id','version']));
   const v=findVersion(state,d.id,d.version);require(v,404);
   if(d.op==='generate'){
    require(v.status==='draft'&&Object.hasOwn(families,d.family)&&families[d.family][0]===v.section,409);
    const p=catalogVersion(catalog,v.packageId,v.packageVersion);require(p,409);
    for(const kind of kinds){
     const f=generateReviewedWorkbook(d.family,p.templates[v.section-1],kind);
     if(v.files[kind])remove(v.files[kind].path);
     v.files[kind]=write(f.bytes,f.receipt);
    }
   }else if(d.op==='publish'){require(v.status==='draft'&&v.files.practice,409);v.status='published';}
   else if(d.op==='archive'){require(v.status==='published',409);v.status='archived';}
   else if(d.op==='restore'){require(v.status==='archived',409);v.status='published';}
   else fail();
  }));
 }
 return Object.freeze({
  handles:path=>path==='/admin/workbooks'||path.startsWith('/admin/workbooks/')||path==='/learner/workbooks'||path.startsWith('/learner/workbooks/'),
  async handle(req,path,auth){
   try{
    require(!req.headers.has('range'),403);
    if(path.startsWith('/admin/')){
     require(auth.adminContextValid&&(req.method==='GET'?auth.readAllowed:auth.postAllowed),403);
     await admin(auth);
     if(path==='/admin/workbooks'&&req.method==='GET')return ok(snapshot(await repository.read()));
     if(path==='/admin/workbooks/action'&&req.method==='POST')return ok(await action(req,auth));
     const m=/^\/admin\/workbooks\/(upload|file)\/([a-f0-9-]{36})\/([1-9]\d{0,9})\/(practice|solution)$/.exec(path);
     require(m&&uuid(m[2])&&positive(Number(m[3])),404);
     const [,op,id,versionString,kind]=m,version=Number(versionString);
     if(op==='upload'&&req.method==='POST'){
      const filename=req.headers.get('x-cp-filename'),expected=req.headers.get('x-cp-workbook-revision');
      require(fileName(filename)&&/^(0|[1-9]\d{0,9})$/.test(expected??'')&&req.headers.get('content-type')==='application/octet-stream');
      const bytes=await body(req,FILE_LIMIT);
      const receipt=await inspectAttachment(bytes,filename);
      require(receipt.mime===mime&&receipt.sha256===hash(bytes));
      const state=await repository.mutate(Number(expected),async(s,write,remove)=>{
       await admin(auth);const v=findVersion(s,id,version);require(v?.status==='draft',409);
       if(v.files[kind])remove(v.files[kind].path);v.files[kind]=write(bytes,receipt);
      });
      return ok(snapshot(state));
     }
     require(op==='file'&&req.method==='GET',404);
     const v=findVersion(await repository.read(),id,version),f=v?.files[kind];require(f,404);
     const bytes=await repository.file(f.path);require(bytes&&bytes.length===f.bytes&&hash(bytes)===f.sha256,503);
     await admin(auth);const fresh=findVersion(await repository.read(),id,version);require(fresh?.files[kind]?.path===f.path,409);
     return attachment(bytes,f);
    }
    require(req.method==='GET'&&auth.readAllowed,403);
    const current=await learner(auth);
    const section=/^\/learner\/workbooks\/section-([1-7])$/.exec(path);
    if(path==='/learner/workbooks'||section)return htmlList(visible(await repository.read(),current.access,current.memberId,section?Number(section[1]):null),section?Number(section[1]):null);
    const m=/^\/learner\/workbooks\/file\/([a-f0-9-]{36})\/([1-9]\d{0,9})\/(practice|solution)$/.exec(path);
    require(m&&uuid(m[1])&&positive(Number(m[2])),404);
    const [,id,versionString,kind]=m,version=Number(versionString);
    const state=await repository.read();
    require(visible(state,current.access,current.memberId).some(v=>v.id===id&&v.version===version&&v.files[kind]),403);
    const f=findVersion(state,id,version).files[kind],bytes=await repository.file(f.path);
    require(bytes&&bytes.length===f.bytes&&hash(bytes)===f.sha256,503);
    const fresh=await learner(auth),next=await repository.read();
    require(fresh.memberId===current.memberId&&visible(next,fresh.access,fresh.memberId).some(v=>v.id===id&&v.version===version&&v.files[kind]?.sha256===f.sha256),403);
    return attachment(bytes,f);
   }catch(e){return json([400,401,403,404,409,413,503].includes(e.status)?e.status:400,{state:'denied'});}
  }
 });
}
