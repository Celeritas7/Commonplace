// Optional original-controller HTTP boundary. All authority remains in the
// current bound session and signed database transaction; no hosted I/O here.
import {validOriginalCommand,validOriginalContext,validOriginalReceipt,validOriginalLoad,validOriginalResume,validOriginalSummary,validOriginalHistory,originalReceiptMatchesCommand,originalPublicCatalog} from './ea-5r7-original-contract.mjs';
import {ORIGINAL_LEARNING_BROWSER} from './ea-5r7-original-browser.mjs';
import {ORIGINAL_PERFORMANCE_BROWSER} from './ea-5r7-original-performance.mjs';
import {performanceSectionRevision} from './ea-5r6e-performance.mjs';
const escape=v=>String(v).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const stable=v=>v===null||typeof v!=='object'?JSON.stringify(v):Array.isArray(v)?'['+v.map(stable).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+stable(v[k])).join(',')+'}';
const same=(a,b)=>stable(a)===stable(b);
const exact=(v,keys)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const response=(status,value,type='application/json; charset=utf-8')=>new Response(type.startsWith('application/json')?JSON.stringify(value):value,{status,headers:{'Content-Type':type,'Cache-Control':'private, no-store, max-age=0','Pragma':'no-cache','Vary':'Cookie','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; base-uri 'none'"}});
const denied=(status=403)=>response(status,{state:'denied'});
async function command(req){
 if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers.get('content-type')??'')||!req.body)return null;
 const declared=req.headers.get('content-length');if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>307200))return null;
 const reader=req.body.getReader(),chunks=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>307200){await reader.cancel();return null;}chunks.push(Buffer.from(value));}
  const q=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)));
  return (q?.op==='save'||size<=4096)&&validOriginalCommand(q)?q:null;
 }catch{return null;}finally{reader.releaseLock();}
}
export function createOriginalLearningRuntime({scoped}={}){
 if(!scoped||typeof scoped.inventory!=='function')throw Error('Reviewed original curriculum required');
 const revisions=Array.from({length:7},(_,i)=>performanceSectionRevision(scoped,i+1));
 const routes=new Set(['/learner/original-learning/data','/learner/original-learning.js','/learner/original-performance.js','/admin/original-performance.js']);
 return Object.freeze({
  handles:path=>routes.has(path),
  validAdmin(memberId,query,value){
   if(query?.op==='summary')return validOriginalSummary(value)&&value.scope==='all-packages'&&value.learnerId===memberId;
   if(query?.op==='history')return validOriginalHistory(value)&&value.through===query.through&&value.events.every(row=>row.scope.learnerId===memberId&&row.seq>query.after);
   return query?.op==='receipt'&&validOriginalReceipt(value)&&value.operationId===query.operationId&&value.scope.learnerId===memberId;
  },
  async handle(req,path,auth){
   try{
    if(req.headers.has('range'))return denied();
    if(path==='/admin/original-performance.js')return auth.readAllowed&&await auth.adminCheck()?response(200,ORIGINAL_PERFORMANCE_BROWSER,'text/javascript; charset=utf-8'):denied(401);
    if(path==='/learner/original-learning.js'||path==='/learner/original-performance.js'){
     if(!auth.readAllowed)return denied();
     const context=await auth.originalLearning({op:'context'});if(!validOriginalContext(context))return denied(401);
     return response(200,path.endsWith('/original-learning.js')?ORIGINAL_LEARNING_BROWSER:ORIGINAL_PERFORMANCE_BROWSER,'text/javascript; charset=utf-8');
    }
    if(path!=='/learner/original-learning/data')return denied(404);
    if(!auth.postAllowed||!auth.learnerContextValid)return denied();
    const q=await command(req);if(!q)return denied(400);
    if(q.target&&(q.target.pageRevision!==revisions[q.target.section-1]||!scoped.has('/excel/section-'+q.target.section+'/'+q.target.page)))return denied(409);
    if(q.op==='resume'&&(q.pageRevision!==revisions[q.section-1]||!scoped.has('/excel/section-'+q.section+'/'+q.page)))return denied(409);
    const value=await auth.originalLearning(q);if(value===null)return denied();
    let valid=false;
    if(q.op==='context')valid=validOriginalContext(value);
    else if(q.op==='summary')valid=validOriginalSummary(value)&&value.scope==='current-package';
    else if(q.op==='history')valid=validOriginalHistory(value)&&value.through===q.through&&value.events.every(r=>r.seq>q.after);
    else if(q.op==='receipt')valid=validOriginalReceipt(value)&&value.operationId===q.operationId&&same(value.scope,q.scope);
    else if(q.op==='resume')valid=validOriginalResume(value)&&(value.record===null||same(value.record.scope,q.scope)&&value.record.target.section===q.section&&value.record.target.pageRevision===q.pageRevision&&value.record.target.page===q.page);
    else if(q.op==='load')valid=validOriginalLoad(value)&&(value.record===null||same(value.record.scope,q.scope)&&same(value.record.target,q.target));
    else if(value?.status==='conflict')valid=q.op==='save'&&exact(value,['status','revision'])&&Number.isSafeInteger(value.revision)&&value.revision>=0;
    else if(['saved','duplicate'].includes(value?.status)){
     const r=value.record;
     valid=exact(value,['status','record'])&&originalReceiptMatchesCommand(r,q);
    }
    if(!valid)return denied(503);
    return response(200,{state:'ok',value});
   }catch{return response(503,{state:'unavailable'});}
  },
  projectLesson(path,asset,access){
   const m=/^\/excel\/section-([1-7])\/([^/]+\.html)$/.exec(path);if(!m)return asset;
   const section=Number(m[1]),scenario=access.package.templates[section-1];
   const rows=originalPublicCatalog(scoped,section,scenario).filter(row=>row.page===m[2]);
   if(!rows.length)throw Error('Original lesson catalog missing');
   const meta='<meta name="cp-ea-original-revision" content="'+revisions[section-1]+'"><meta name="cp-ea-original-catalog" content="'+escape(JSON.stringify(rows))+'">';
   return {...asset,body:String(asset.body).replace('</head>',meta+'</head>')};
  },
  projectPerformance(body){
   return String(body).replace('</head>','<script type="module" src="/learner/original-performance.js"></script></head>').replace('</main>','<section class="ea-performance" data-ea-original-dashboard></section></main>');
  }
 });
}
