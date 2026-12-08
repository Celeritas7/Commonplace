// Private raster delivery. No public file URL or arbitrary markup.
import {createHash} from 'node:crypto';
const MAX=1048576;
const uid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(s);
const pos=n=>Number.isSafeInteger(n)&&n>0&&n<=2147483647;
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const file=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,119}\.(png|jpg|jpeg)$/.test(s);
const text=(s,max,empty=false)=>typeof s==='string'&&s===s.trim()&&s.length<=max&&(empty||s.length>0)&&!/[\x00-\x1f\x7f]/.test(s);
const exact=(x,k)=>!!x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const sha=b=>createHash('sha256').update(b).digest('hex');
const mime=s=>s.endsWith('.png')?'image/png':'image/jpeg';
const require=(v,status=400)=>{if(!v)throw Object.assign(Error('Image operation refused'),{status});};
const fields=['id','contentId','version','filename','mime','bytes','sha256','alt','caption','retired'];
export function validLessonImage(x){
 return exact(x,fields)&&uid(x.id)&&uid(x.contentId)&&pos(x.version)&&file(x.filename)&&x.mime===mime(x.filename)&&pos(x.bytes)&&x.bytes<=MAX&&hex(x.sha256)&&text(x.alt,200)&&text(x.caption,300,true)&&typeof x.retired==='boolean';
}
const headers={'Cache-Control':'private, no-store, max-age=0','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Cross-Origin-Resource-Policy':'same-origin','Vary':'Cookie','Content-Security-Policy':"default-src 'none'; sandbox; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"};
const json=(status,data)=>new Response(JSON.stringify(data),{status,headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});
const ok=value=>json(200,{state:'ok',value});
function decode(s){
 require(typeof s==='string'&&s.length<=1398104&&/^[A-Za-z0-9+/]+={0,2}$/.test(s));
 const bytes=Buffer.from(s,'base64');require(bytes.length>0&&bytes.length<=MAX&&bytes.toString('base64')===s);return bytes;
}
async function readJSON(req,limit){
 require(req.headers.get('content-type')==='application/json');
 const length=req.headers.get('content-length');require(length===null||/^\d+$/.test(length)&&Number(length)<=limit,413);
 require(req.body);const reader=req.body.getReader(),chunks=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();require(false,413);}chunks.push(Buffer.from(value));}}
 finally{reader.releaseLock();}
 require(size>0&&(length===null||Number(length)===size));
 try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks,size)));}catch{require(false);}
}
function binary(v,id,admin){
 require(v&&exact(v,[...fields,'data']),503);
 const {data,...meta}=v;require(validLessonImage(meta)&&meta.id===id&&(admin||!meta.retired),503);
 const bytes=decode(data);require(bytes.length===meta.bytes&&sha(bytes)===meta.sha256,503);
 // Raster-only response. No HTML, SVG, script, arbitrary filename or caching.
 return new Response(bytes,{headers:{...headers,'Content-Type':meta.mime,'Content-Disposition':(admin?'attachment':'inline')+'; filename="'+meta.filename+'"','Content-Length':String(bytes.length)}});
}
export function createLessonImageRuntime({inspectImage}={}){
 require(typeof inspectImage==='function');
 return Object.freeze({
  handles:path=>/^\/admin\/content\/images(?:\/|$)/.test(path)||/^\/learner\/content\/images(?:\/|$)/.test(path),
  async handle(req,path,auth){
   try{
    require(!req.headers.has('range'),403);
    if(path.startsWith('/admin/')){
     require(auth.adminContextValid&&(req.method==='GET'?auth.readAllowed:auth.postAllowed),403);
     const admin=async q=>{const r=await auth.adminImage(q);require(r?.allowed===true,401);return r.value;};
     if(path==='/admin/content/images'&&req.method==='GET'){
      const v=await admin({op:'list'});require(exact(v,['records','usedBytes','limitBytes','maxRecords','fileLimit','perVersion'])&&v.limitBytes===8388608&&v.maxRecords===100&&v.fileLimit===MAX&&v.perVersion===6&&Array.isArray(v.records)&&v.records.length<=100&&v.records.every(validLessonImage)&&new Set(v.records.map(x=>x.id)).size===v.records.length&&Number.isSafeInteger(v.usedBytes)&&v.usedBytes>=0&&v.usedBytes<=v.limitBytes,503);return ok(v);
     }
     if(path==='/admin/content/images/upload'&&req.method==='POST'){
      const q=await readJSON(req,1450000);
      require(exact(q,['id','contentId','version','expected','filename','alt','caption','data'])&&uid(q.id)&&uid(q.contentId)&&pos(q.version)&&pos(q.expected)&&file(q.filename)&&text(q.alt,200)&&text(q.caption,300,true));
      require(await auth.adminCheck()===true,401);
      const bytes=decode(q.data);let receipt;try{receipt=await inspectImage(bytes,q.filename);}catch{require(false);}
      require(receipt?.filename===q.filename&&receipt.mime===mime(q.filename)&&receipt.bytes===bytes.length&&receipt.sha256===sha(bytes));
      const v=await admin({op:'put',...q,mime:receipt.mime,bytes:receipt.bytes,sha256:receipt.sha256});
      require(exact(v,['image','revision'])&&validLessonImage(v.image)&&v.image.id===q.id&&v.image.contentId===q.contentId&&v.image.version===q.version&&!v.image.retired&&v.image.sha256===receipt.sha256&&v.revision===q.expected+1,503);return ok(v);
     }
     if(path==='/admin/content/images/retire'&&req.method==='POST'){
      const q=await readJSON(req,4096);require(exact(q,['id','contentId','version','expected'])&&uid(q.id)&&uid(q.contentId)&&pos(q.version)&&pos(q.expected));
      const v=await admin({op:'retire',...q});require(exact(v,['image','revision'])&&validLessonImage(v.image)&&v.image.id===q.id&&v.image.contentId===q.contentId&&v.image.version===q.version&&v.image.retired&&v.revision===q.expected+1,503);return ok(v);
     }
     const m=/^\/admin\/content\/images\/file\/([a-f0-9-]{36})$/.exec(path);require(req.method==='GET'&&m&&uid(m[1]),404);
     const v=await admin({op:'file',id:m[1]});require(v,404);return binary(v,m[1],true);
    }
    require(req.method==='GET'&&auth.readAllowed,403);
    const m=/^\/learner\/content\/images\/file\/([a-f0-9-]{36})$/.exec(path);require(m&&uid(m[1]),404);
    const v=await auth.learnerImage({op:'file',id:m[1]});require(v,403);return binary(v,m[1],false);
   }catch(e){return json([400,401,403,404,409,413,503].includes(e.status)?e.status:503,{state:'denied'});}
  }
 });
}
