// Node function-shaped adapter for the exact synthetic review origin. No
// listener or deployed handler. Never construct a target from forwarded host,
// scheme or user supplied absolute URL. Preserve multiple Set-Cookie headers.
import {REVIEW,isPreparedReviewGateway} from './ea-5r2-prepared-gateway.mjs';
const headerNames=new Set(['host','origin','cookie','content-type','content-length','transfer-encoding','content-encoding','sec-fetch-site','sec-fetch-mode','sec-fetch-dest','accept','range','x-cp-admin-context','x-cp-learner-context','x-cp-filename','x-cp-workbook-revision','x-cp-submission-id']);
const denied=(status)=>new Response(JSON.stringify({state:'denied'}),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"}});
async function collect(req,limit){
 const chunks=[];let length=0,timer;
 // Bound the entire read, including a slow or incomplete body. Destruction
 // on timeout deliberately does not try to reuse an unconsumed request.
 const reading=(async()=>{for await(const chunk of req){
  const b=Buffer.from(chunk);length+=b.length;
  if(length>limit)throw Error('Body limit');chunks.push(b);
 }return Buffer.concat(chunks,length);})();
 try{return await Promise.race([reading,new Promise((_,reject)=>{timer=setTimeout(()=>{req.destroy?.();reject(Error('Body deadline'));},5000);})]);}
 finally{clearTimeout(timer);}
}
async function toRequest(req,origin,workbooks=false,submissions=false,images=false,originalLearning=false,offlineOriginalSync=false){
 const host=new URL(origin).host;
 if(!['GET','POST'].includes(req.method))return denied(405);
 if(typeof req.url!=='string'||req.url.length>8192||!req.url.startsWith('/')||
  req.url.startsWith('//')||/[\x00-\x20\x7f\\#]/.test(req.url))return denied(400);
 const path=req.url.split('?')[0];
 if(!/^\/[A-Za-z0-9_.\/-]*$/.test(path)||path.split('/').some(s=>s==='.'||s==='..')||path.includes('//'))return denied(400);
 if(!Array.isArray(req.rawHeaders)||req.rawHeaders.length%2||req.rawHeaders.length>128)return denied(400);
 const headers=new Headers(),seen=new Set();let bytes=0;
 for(let i=0;i<req.rawHeaders.length;i+=2){
  const raw=req.rawHeaders[i],value=req.rawHeaders[i+1];
  if(typeof raw!=='string'||typeof value!=='string')return denied(400);
  bytes+=raw.length+value.length;if(bytes>16384)return denied(431);
  const name=raw.toLowerCase();
  if(!headerNames.has(name))continue;
  if(seen.has(name))return denied(400);
  seen.add(name);headers.set(name,value);
 }
 if(headers.get('host')!==host)return denied(421);
 const workbookUpload=workbooks&&req.method==='POST'&&/^\/admin\/workbooks\/upload\/[a-f0-9-]{36}\/[1-9]\d{0,9}\/(practice|solution)$/.test(path)&&headers.get('content-type')==='application/octet-stream'&&headers.get('origin')===origin&&/^[a-f0-9]{64}$/.test(headers.get('x-cp-admin-context')??'');
 const submissionUpload=submissions&&workbooks&&req.method==='POST'&&/^\/learner\/workbooks\/submissions\/upload\/[a-f0-9-]{36}\/[1-9]\d{0,9}$/.test(path)&&headers.get('content-type')==='application/octet-stream'&&headers.get('origin')===origin&&/^[a-f0-9]{64}$/.test(headers.get('x-cp-learner-context')??'')&&/^[a-f0-9-]{36}$/.test(headers.get('x-cp-submission-id')??'');
 const imageUpload=images&&req.method==='POST'&&path==='/admin/content/images/upload'&&headers.get('content-type')==='application/json'&&headers.get('origin')===origin&&/^[a-f0-9]{64}$/.test(headers.get('x-cp-admin-context')??'');
 const originalWrite=originalLearning&&req.method==='POST'&&path==='/learner/original-learning/data'&&headers.get('content-type')==='application/json'&&headers.get('origin')===origin&&/^[a-f0-9]{64}$/.test(headers.get('x-cp-learner-context')??'');
 const offlineWrite=offlineOriginalSync&&req.method==='POST'&&path==='/learner/offline/v2/original-sync'&&headers.get('content-type')==='application/json'&&headers.get('origin')===origin&&/^[a-f0-9]{64}$/.test(headers.get('x-cp-learner-context')??'');
 const limit=workbookUpload||submissionUpload?2097152:imageUpload?1450000:originalWrite||offlineWrite?307200:4096;
 const declared=headers.get('content-length'),transfer=headers.get('transfer-encoding');
 if(headers.has('content-encoding')||transfer!==null&&(transfer.toLowerCase()!=='chunked'||declared!==null||req.method!=='POST'))return denied(400);
 if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>limit))return denied(413);
 if(req.method==='GET'&&declared!==null&&Number(declared)!==0)return denied(400);
 let body;
 if(req.method==='POST'){
  try{body=await collect(req,limit);}catch{return denied(413);}
  if(declared!==null&&body.length!==Number(declared))return denied(400);
 }
 return new Request(origin+req.url,{method:req.method,headers,body});
}
export function createReviewNodeHandler({mode,gateway}={}){
 if(mode!=='review-only'||!isPreparedReviewGateway(gateway))throw Error('Prepared review gateway required');
 return createOriginBoundNodeHandler({origin:REVIEW.origin,gateway});
}
// The hosted constructor supplies its validated origin and private gateway.
export function createOriginBoundNodeHandler({origin,gateway,workbooks=false,submissions=false,images=false,originalLearning=false,offlineOriginalSync=false}){
 if(typeof origin!=='string'||new URL(origin).origin!==origin||!origin.startsWith('https://')||typeof gateway!=='function')throw Error('Exact origin required');
 if(offlineOriginalSync&&!origin.endsWith('.example.invalid'))throw Error('Original offline sync review origin required');
 return async function handler(req,res){
  let response;
  try{const input=await toRequest(req,origin,workbooks,submissions,images,originalLearning,offlineOriginalSync);response=input instanceof Response?input:await gateway(input);}
  catch{response=denied(503);}
  const bytes=Buffer.from(await response.arrayBuffer());
  res.statusCode=response.status;
  for(const [name,value] of response.headers)if(name!=='set-cookie')res.setHeader(name,value);
  const cookies=response.headers.getSetCookie();
  if(cookies.length)res.setHeader('Set-Cookie',cookies);
  res.end(bytes);
 };
}
