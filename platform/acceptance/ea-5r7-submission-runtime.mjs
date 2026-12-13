// Private, online-only submission routes. No browser-supplied learner identity.
import {createHash} from 'node:crypto';
const MAX=2097152,MIME='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const uid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(s);
const integer=n=>Number.isSafeInteger(n)&&n>0&&n<=2147483647;
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const filename=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,119}\.xlsx$/.test(s);
const date=s=>typeof s==='string'&&Number.isFinite(Date.parse(s));
const digest=b=>createHash('sha256').update(b).digest('hex');
const exact=(x,k)=>!!x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const require=(ok,status=400)=>{if(!ok)throw Object.assign(Error('Submission operation refused'),{status});};
const headers={'Cache-Control':'private, no-store, max-age=0','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Cross-Origin-Resource-Policy':'same-origin','Vary':'Cookie','Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"};
const json=(status,value)=>new Response(JSON.stringify(value),{status,headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});
const ok=value=>json(200,{state:'ok',value});
const text=(s,max)=>typeof s==='string'&&s.length<=max;
const noteValid=s=>text(s,500)&&s===s.trim()&&!/[\x00-\x09\x0b-\x1f\x7f]/.test(s);
function record(x,admin=false){
 const fields=['id','workbookId','version','title','section','packageId','packageVersion','practiceSha256','filename','bytes','sha256','submittedAt','review'];
 require(exact(x,admin?[...fields,'memberId','email']:fields)&&uid(x.id)&&uid(x.workbookId)&&integer(x.version)&&text(x.title,100)&&integer(x.section)&&x.section<=7&&uid(x.packageId)&&integer(x.packageVersion)&&hex(x.practiceSha256)&&filename(x.filename)&&integer(x.bytes)&&x.bytes<=MAX&&hex(x.sha256)&&date(x.submittedAt),503);
 require(x.review===null||exact(x.review,['outcome','note','reviewedAt'])&&['accepted','revision_requested'].includes(x.review.outcome)&&noteValid(x.review.note)&&date(x.review.reviewedAt),503);
 if(admin)require(uid(x.memberId)&&text(x.email,254),503);
 return x;
}
function records(list,admin){require(Array.isArray(list)&&list.length<=100,503);return list.map(x=>record(x,admin));}
function download(x){
 require(exact(x,['filename','mime','bytes','sha256','data'])&&filename(x.filename)&&x.mime===MIME&&integer(x.bytes)&&x.bytes<=MAX&&hex(x.sha256)&&typeof x.data==='string'&&x.data.length<=2796204&&/^[A-Za-z0-9+/]+={0,2}$/.test(x.data),503);
 const bytes=Buffer.from(x.data,'base64');require(bytes.length===x.bytes&&bytes.toString('base64')===x.data&&digest(bytes)===x.sha256,503);
 return new Response(bytes,{headers:{...headers,'Content-Type':'application/octet-stream','Content-Disposition':'attachment; filename="'+x.filename+'"','Content-Length':String(bytes.length)}});
}
async function body(req,max){
 const declared=req.headers.get('content-length');require(declared===null||/^\d+$/.test(declared)&&Number(declared)<=max,413);
 require(req.body);const reader=req.body.getReader(),chunks=[];let length=0;
 try{while(true){const {value,done}=await reader.read();if(done)break;length+=value.byteLength;if(length>max){await reader.cancel();require(false,413);}chunks.push(Buffer.from(value));}}
 finally{reader.releaseLock();}
 require(length>0&&(declared===null||Number(declared)===length));return Buffer.concat(chunks,length);
}
function learnerPage(context,workbooks,history){
 require(hex(context)&&Array.isArray(workbooks)&&workbooks.length<=100,503);
 const assignments=workbooks.map(w=>{
  require(uid(w.id)&&integer(w.version)&&text(w.title,100)&&integer(w.section)&&w.section<=7&&w.status==='published',503);
  return '<article><h2>'+esc(w.title)+' · v'+w.version+'</h2><p>Section '+w.section+'</p><p><a href="/learner/workbooks/file/'+w.id+'/'+w.version+'/practice">Download assigned practice file</a></p><form data-workbook="'+w.id+'" data-version="'+w.version+'"><label>Completed XLSX <input type="file" accept=".xlsx" required></label><button type="submit">Submit workbook</button><p role="status"></p></form></article>';
 }).join('');
 const submitted=history.map(s=>'<article><h2>'+esc(s.title)+' · v'+s.version+'</h2><p>'+esc(s.filename)+' · '+esc(s.submittedAt)+'</p><p>Original practice SHA-256: <code>'+s.practiceSha256+'</code></p><a href="/learner/workbooks/submissions/file/'+s.id+'">Download my submitted file</a><p>'+(!s.review?'Awaiting manual review':s.review.outcome==='accepted'?'Accepted':'Revision requested')+'</p>'+(s.review?'<p style="white-space:pre-wrap">'+esc(s.review.note)+'</p>':'')+'</article>').join('');
 return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="cp-ea-learner-context" content="'+context+'"><title>Workbook submissions · Commonplace</title><style>body{font:16px system-ui;color:#184d37;max-width:860px;margin:auto;padding:20px;background:#f3f7f3}article{background:white;border:1px solid #ccdcd1;border-radius:12px;padding:16px;margin:12px 0;overflow-wrap:anywhere}input{display:block;max-width:100%;margin:12px 0}button{min-height:44px;padding:10px 16px}a{color:#18583c}h2{font-size:1.1rem}</style><main><a href="/learner/workbooks">Assigned workbooks</a><h1>Workbook submissions</h1><p>Upload your completed XLSX (up to 2 MiB). Manual reviews are separate from quiz scores. Each new submission retains its own file and workbook version.</p>'+ (assignments||'<p>No assigned workbook is available for submission.</p>')+'<h2>My submission history</h2>'+(submitted||'<p>No submissions yet.</p>')+'</main><script src="/learner/workbooks/submissions.js" defer></script></html>',{headers:{...headers,'Content-Type':'text/html; charset=utf-8'}});
}
// A failed response may follow a committed write. Freeze the selected file and
// operation ID for exact retry; reload to inspect history before new submission.
const browser=String.raw`'use strict';
const context=document.querySelector('meta[name="cp-ea-learner-context"]')?.content;
for(const form of document.querySelectorAll('form[data-workbook]')){
 const input=form.querySelector('input'),button=form.querySelector('button'),notice=form.querySelector('[role=status]');
 let pending=null,busy=false;
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(busy)return;
  if(!pending){
   const file=input.files?.[0];if(!file||file.size<1||file.size>2097152||!/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,119}\.xlsx$/.test(file.name)){notice.textContent='Choose a valid XLSX file up to 2 MiB.';return;}
   if(!confirm('Submit this workbook for manual review?'))return;
   pending={id:crypto.randomUUID(),file};input.disabled=true;
  }
  busy=true;button.disabled=true;notice.textContent='Submitting…';
  try{
   const response=await fetch('/learner/workbooks/submissions/upload/'+form.dataset.workbook+'/'+form.dataset.version,{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(30000),headers:{'Content-Type':'application/octet-stream','X-CP-Learner-Context':context,'X-CP-Filename':pending.file.name,'X-CP-Submission-Id':pending.id},body:pending.file});
   const result=await response.json();if(!response.ok||result?.state!=='ok'||result.value?.id!==pending.id)throw Error('Not confirmed');
   notice.textContent='Submission saved. Reloading history…';location.reload();
  }catch{notice.textContent='Submission not confirmed. Retry the same file, or reload and check history before submitting again.';button.textContent='Retry same submission';}
  finally{busy=false;button.disabled=false;}
 });
}
`;
export function createSubmissionRuntime({inspectWorkbook}={}){
 require(typeof inspectWorkbook==='function');
 return Object.freeze({
  handles:path=>path==='/learner/workbooks/submissions.js'||/^\/(?:admin|learner)\/workbooks\/submissions(?:\/|$)/.test(path),
  async handle(req,path,auth){
   try{
    require(!req.headers.has('range'),403);
    if(path.startsWith('/admin/')){
     require(auth.adminContextValid&&(req.method==='GET'?auth.readAllowed:auth.postAllowed),403);
     const admin=async q=>{const r=await auth.adminSubmission(q);require(r?.allowed===true,401);return r.value;};
     if(path==='/admin/workbooks/submissions'&&req.method==='GET'){
      const v=await admin({op:'list'});require(exact(v,['records','usedBytes','limitBytes','maxRecords','fileLimit'])&&v.limitBytes===8388608&&v.maxRecords===100&&v.fileLimit===MAX&&Number.isSafeInteger(v.usedBytes)&&v.usedBytes>=0&&v.usedBytes<=v.limitBytes,503);
      return ok({...v,records:records(v.records,true)});
     }
     if(path==='/admin/workbooks/submissions/review'&&req.method==='POST'){
      require(/^application\/json(?:;\s*charset=utf-8)?$/i.test(req.headers.get('content-type')??''));
      let q;try{q=JSON.parse((await body(req,4096)).toString('utf8'));}catch{require(false);}
      require(exact(q,['op','id','expected','outcome','note'])&&q.op==='review'&&uid(q.id)&&q.expected===0&&['accepted','revision_requested'].includes(q.outcome)&&noteValid(q.note));
      return ok(record(await admin(q),true));
     }
     const file=/^\/admin\/workbooks\/submissions\/file\/([a-f0-9-]{36})$/.exec(path);
     require(req.method==='GET'&&file&&uid(file[1]),404);
     const value=await admin({op:'file',id:file[1]});require(value,404);return download(value);
    }
    require(req.method==='GET'?auth.readAllowed:auth.postAllowed,403);
    const learner=async q=>{const value=await auth.learnerSubmission(q);require(value!==null&&value!==undefined,403);return value;};
    if(path==='/learner/workbooks/submissions'&&req.method==='GET'){
     const history=records(await learner({op:'list'}),false),workbooks=await auth.learnerWorkbook({op:'list',section:0});
     return learnerPage(auth.learnerContext,workbooks,history);
    }
    if(path==='/learner/workbooks/submissions.js'&&req.method==='GET'){
     await learner({op:'list'});return new Response(browser,{headers:{...headers,'Content-Type':'text/javascript; charset=utf-8'}});
    }
    const file=/^\/learner\/workbooks\/submissions\/file\/([a-f0-9-]{36})$/.exec(path);
    if(file&&req.method==='GET'){require(uid(file[1]),404);return download(await learner({op:'file',id:file[1]}));}
    const upload=/^\/learner\/workbooks\/submissions\/upload\/([a-f0-9-]{36})\/([1-9]\d{0,9})$/.exec(path);
    require(req.method==='POST'&&upload&&uid(upload[1])&&integer(Number(upload[2])),404);
    require(auth.learnerContextValid===true&&req.headers.get('content-type')==='application/octet-stream',403);
    const name=req.headers.get('x-cp-filename'),id=req.headers.get('x-cp-submission-id');require(filename(name)&&uid(id));
    // Avoid expensive validation for an unauthorized session. The final
    // signed mutation independently rechecks the session and exact assignment.
    require(await auth.learnerWorkbook({op:'list',section:0}).then(v=>Array.isArray(v)&&v.some(w=>w.id===upload[1]&&w.version===Number(upload[2]))),403);
    const bytes=await body(req,MAX);let receipt;try{receipt=await inspectWorkbook(bytes,name);}catch{require(false);}
    require(receipt?.filename===name&&receipt.mime===MIME&&receipt.bytes===bytes.length&&receipt.sha256===digest(bytes));
    return ok(record(await learner({op:'submit',id,workbookId:upload[1],version:Number(upload[2]),filename:name,bytes:bytes.length,sha256:receipt.sha256,data:bytes.toString('base64')}),false));
   }catch(e){return json([400,401,403,404,409,413,503].includes(e.status)?e.status:503,{state:'denied'});}
  }
 });
}
