// Durable hosted-candidate Workbook Manager. The database derives learner
// identity, enforces version/section/package permissions and commits mutations.
// No fixture repository or browser-supplied owner/grade can reach this path.
import {createHash} from 'node:crypto';
import {pages} from './ea-5r2-section-runtime.mjs';
import {createSubmissionRuntime} from './ea-5r7-submission-runtime.mjs';
const FILE_LIMIT=2*1024*1024, MIME='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const families=Object.freeze({D2:1,F1:2,F2:3,F3:4,F4:5,F5D1:6,F5D2:6,F5D3:6});
const uid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(s);
const pos=n=>Number.isSafeInteger(n)&&n>0&&n<=2147483647;
const revision=n=>n===0||pos(n);
const exact=(x,keys)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const fileName=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,119}\.xlsx$/.test(s);
const digest=b=>createHash('sha256').update(b).digest('hex');
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const fail=(status=400)=>{throw Object.assign(Error('Workbook operation refused'),{status});};
const require=(x,status)=>{if(!x)fail(status);};
const headers={'Cache-Control':'private, no-store, max-age=0','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Cross-Origin-Resource-Policy':'same-origin','Vary':'Cookie','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"};
const json=(status,v)=>new Response(JSON.stringify(v),{status,headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});
const ok=v=>json(200,{state:'ok',value:v});
async function body(req,max){
 const len=req.headers.get('content-length');
 require(len===null||/^\d+$/.test(len)&&Number(len)<=max,413);
 require(req.body);
 const reader=req.body.getReader(),chunks=[];let size=0;
 try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();fail(413);}chunks.push(Buffer.from(value));}}
 finally{reader.releaseLock();}
 require(size>0&&(len===null||Number(len)===size));
 return Buffer.concat(chunks,size);
}
async function command(req){
 require(/^application\/json(?:;\s*charset=utf-8)?$/i.test(req.headers.get('content-type')??''));
 try{return JSON.parse((await body(req,4096)).toString('utf8'));}catch(e){if(e.status)throw e;fail();}
}
function decoded(f){
 require(exact(f,['filename','mime','bytes','sha256','data'])&&fileName(f.filename)&&f.mime===MIME&&pos(f.bytes)&&f.bytes<=FILE_LIMIT&&
  typeof f.sha256==='string'&&/^[a-f0-9]{64}$/.test(f.sha256)&&typeof f.data==='string'&&f.data.length<=2796204&&/^[A-Za-z0-9+/]+={0,2}$/.test(f.data),503);
 const b=Buffer.from(f.data,'base64');require(b.length===f.bytes&&b.toString('base64')===f.data&&digest(b)===f.sha256,503);return b;
}
function download(f){
 const b=decoded(f);return new Response(b,{headers:{...headers,'Content-Type':'application/octet-stream','Content-Disposition':'attachment; filename="'+f.filename+'"','Content-Length':String(b.length)}});
}
function snapshot(v){
 require(exact(v,['revision','versions','assignments','usedBytes','limitBytes','fileLimit'])&&revision(v.revision)&&Array.isArray(v.versions)&&v.versions.length<=100&&Array.isArray(v.assignments)&&v.assignments.length<=500&&
  v.limitBytes===16777216&&v.fileLimit===FILE_LIMIT&&Number.isSafeInteger(v.usedBytes)&&v.usedBytes>=0&&v.usedBytes<=v.limitBytes,503);
 return {...v,lessons:pages,families:Object.entries(families).map(([id,section])=>({id,section}))};
}
function listPage(list,section,submissions=false){
 require(Array.isArray(list)&&list.length<=100,503);
 const articles=list.map(v=>{
  require(uid(v.id)&&pos(v.version)&&v.status==='published'&&Number.isInteger(v.section)&&v.section>=1&&v.section<=7&&(!section||v.section===section),503);
  return '<article><h2>'+esc(v.title)+' · v'+v.version+'</h2><p>Section '+v.section+(v.lesson?' · '+esc(v.lesson.replace(/\.html$/,'').replaceAll('_',' ')):'')+'</p><p>'+esc(v.description)+'</p><p style="white-space:pre-wrap">'+esc(v.instructions)+'</p>'+
   ['practice','solution'].filter(k=>Object.hasOwn(v.files,k)).map(k=>'<p><a href="/learner/workbooks/file/'+v.id+'/'+v.version+'/'+k+'">Download '+k+' workbook ('+Math.ceil(v.files[k].bytes/1024)+' KB)</a></p>').join('')+'</article>';
 }).join('');
 return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Assigned workbooks · Commonplace</title><style>body{font:16px system-ui;color:#184d37;max-width:860px;margin:auto;padding:20px;background:#f3f7f3}article{background:white;border:1px solid #ccdcd1;border-radius:12px;padding:16px;margin:12px 0;overflow-wrap:anywhere}a{color:#18583c}h2{font-size:1.1rem}</style><main><a href="/excel/index.html">Excel Study</a><h1>Assigned workbooks'+(section?' · Section '+section:'')+'</h1>'+(submissions?'<p><a href="/learner/workbooks/submissions">Submit workbooks and view manual reviews</a></p>':'')+(articles||'<p>No additional workbooks are assigned.</p>')+'<p>Original lesson-generated workbooks remain available in their original locations.</p></main></html>',{headers:{...headers,'Content-Type':'text/html; charset=utf-8'}});
}
function validMutation(d){
 if(!d||typeof d.op!=='string'||!revision(d.expected)||!(uid(d.id)&&pos(d.version)||d.op==='create'&&d.id===''&&d.version===0))return false;
 if(['create','edit'].includes(d.op))return exact(d,['op','expected','id','version','title','description','instructions','section','lesson','packageId','packageVersion'])&&
  typeof d.title==='string'&&d.title.trim()===d.title&&d.title.length>0&&d.title.length<=100&&
  typeof d.description==='string'&&d.description.length<=300&&typeof d.instructions==='string'&&d.instructions.length<=1000&&
  Number.isInteger(d.section)&&d.section>=1&&d.section<=7&&(d.lesson===''||pages[d.section-1].includes(d.lesson))&&uid(d.packageId)&&pos(d.packageVersion);
 if(d.op==='generate')return exact(d,['op','expected','id','version','family'])&&Object.hasOwn(families,d.family);
 if(d.op==='assign'||d.op==='unassign')return exact(d,d.op==='assign'?['op','expected','id','version','memberId','memberRevision','releaseSolution']:['op','expected','id','version','memberId','memberRevision'])&&uid(d.memberId)&&pos(d.memberRevision)&&(d.op!=='assign'||typeof d.releaseSolution==='boolean');
 return ['publish','archive','restore'].includes(d.op)&&exact(d,['op','expected','id','version']);
}
// Generated templates are built from the existing independently pinned 80-file
// release, not evaluated on the hosted gateway or read from the repository.
export function restoreWorkbookTemplates(bytes,expected){
 require(Buffer.isBuffer(bytes)&&bytes.length<=12*1024*1024&&digest(bytes)===expected,503);
 const pack=JSON.parse(bytes.toString('utf8'));
 require(exact(pack,['schema','files'])&&pack.schema===1&&Array.isArray(pack.files)&&pack.files.length===80,503);
 const m=new Map();
 for(const row of pack.files){
  require(exact(row,['family','scenario','kind','file'])&&Object.hasOwn(families,row.family)&&['general-office','jp-ph-trade','ph-customer-quote','mechanical-engineering','monthly-expenses'].includes(row.scenario)&&['practice','solution'].includes(row.kind),503);
  decoded(row.file);const k=row.family+'/'+row.scenario+'/'+row.kind;require(!m.has(k),503);m.set(k,Object.freeze({...row.file}));
 }
 return Object.freeze({get:(family,scenario,kind)=>m.get(family+'/'+scenario+'/'+kind)??null});
}
export function createDurableWorkbookRuntime({mode,inspectWorkbook,templates,submissions=false}={}){
 require(['review-only','hosted-candidate'].includes(mode)&&typeof inspectWorkbook==='function'&&typeof templates?.get==='function');
 require(typeof submissions==='boolean');
 const submissionRuntime=submissions?createSubmissionRuntime({inspectWorkbook}):null;
 const submissionPath=path=>path==='/learner/workbooks/submissions.js'||/^\/(?:admin|learner)\/workbooks\/submissions(?:\/|$)/.test(path);
 return Object.freeze({mode,submissions,
  handles:path=>submissionPath(path)||path==='/admin/workbooks'||path.startsWith('/admin/workbooks/')||path==='/learner/workbooks'||path.startsWith('/learner/workbooks/'),
  async handle(req,path,auth){
   if(submissionPath(path))return submissionRuntime?submissionRuntime.handle(req,path,auth):json(404,{state:'denied'});
   try{
    require(!req.headers.has('range'),403);
    if(path.startsWith('/admin/')){
     require(auth.adminContextValid&&(req.method==='GET'?auth.readAllowed:auth.postAllowed),403);
     const admin=async q=>{const r=await auth.adminWorkbook(q);require(r?.allowed===true,401);return r.value;};
     if(path==='/admin/workbooks'&&req.method==='GET')return ok(snapshot(await admin({op:'snapshot'})));
     if(path==='/admin/workbooks/action'&&req.method==='POST'){
      const d=await command(req);require(validMutation(d));
      if(d.op!=='generate')return ok(snapshot(await admin(d)));
      const state=snapshot(await admin({op:'snapshot'}));require(state.revision===d.expected,409);
      const v=state.versions.find(v=>v.id===d.id&&v.version===d.version);
      require(v?.status==='draft'&&families[d.family]===v.section,409);
      const catalog=await auth.packageSnapshot(),p=catalog?.versions.find(p=>p.id===v.packageId&&p.version===v.packageVersion);
      require(p&&Array.isArray(p.templates)&&p.templates.length===7,503);
      const files=['practice','solution'].map(kind=>{
       const f=templates.get(d.family,p.templates[v.section-1],kind);require(f,503);decoded(f);
       const {mime,...rest}=f;return {kind,...rest};
      });
      require(files.reduce((n,f)=>n+f.bytes,0)<=FILE_LIMIT,413);
      return ok(snapshot(await admin({op:'put',expected:d.expected,id:d.id,version:d.version,files})));
     }
     const m=/^\/admin\/workbooks\/(upload|file)\/([a-f0-9-]{36})\/([1-9]\d{0,9})\/(practice|solution)$/.exec(path);
     require(m&&uid(m[2])&&pos(Number(m[3])),404);
     const [,op,id,v,kind]=m,version=Number(v);
     if(op==='upload'&&req.method==='POST'){
      require(await auth.adminCheck()===true,401);
      const filename=req.headers.get('x-cp-filename'),expected=req.headers.get('x-cp-workbook-revision');
      require(fileName(filename)&&/^(0|[1-9]\d{0,9})$/.test(expected??'')&&revision(Number(expected))&&req.headers.get('content-type')==='application/octet-stream');
      const bytes=await body(req,FILE_LIMIT);
      let receipt;try{receipt=await inspectWorkbook(bytes,filename);}catch{fail(400);}
      require(receipt?.filename===filename&&receipt.mime===MIME&&receipt.bytes===bytes.length&&receipt.sha256===digest(bytes));
      return ok(snapshot(await admin({op:'put',expected:Number(expected),id,version,files:[{kind,filename,bytes:bytes.length,sha256:receipt.sha256,data:bytes.toString('base64')}]})));
     }
     require(op==='file'&&req.method==='GET',404);
     const f=await admin({op:'file',id,version,kind});require(f,404);return download(f);
    }
    require(req.method==='GET'&&auth.readAllowed,403);
    const section=/^\/learner\/workbooks\/section-([1-7])$/.exec(path);
    if(path==='/learner/workbooks'||section){
     const n=section?Number(section[1]):0,list=await auth.learnerWorkbook({op:'list',section:n});require(list!==null&&list!==undefined,403);return listPage(list,n,submissions);
    }
    const m=/^\/learner\/workbooks\/file\/([a-f0-9-]{36})\/([1-9]\d{0,9})\/(practice|solution)$/.exec(path);
    require(m&&uid(m[1])&&pos(Number(m[2])),404);
    const f=await auth.learnerWorkbook({op:'file',id:m[1],version:Number(m[2]),kind:m[3]});require(f,403);return download(f);
   }catch(e){return json([400,401,403,404,409,413,503].includes(e.status)?e.status:503,{state:'denied'});}
  }
 });
}
