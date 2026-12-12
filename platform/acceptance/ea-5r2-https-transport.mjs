// EA-5R4 review-only, fixed HTTPS RPC transport. No default network client,
// deployment, project secret/service-role credential, raw SQL or retries.
import {createHmac,randomBytes} from 'node:crypto';
import {PROJECT_REF} from './ea-5r2-runtime-transport.mjs';
export const HTTPS_RPC_URL='https://'+PROJECT_REF+'.supabase.co/rest/v1/rpc/cp_excel_https_v1';
const rules={
 admission:{flow_start:'sssss',flow_take:'ss',flow_cancel:'s',flow_abandon:'ss',flow_finish_learner:'sssss'},
 delivery:{http_learner_check:'ss',http_learner_sections:'ss',http_learner_package:'ss',http_learner_content:'ssis',http_learner_performance:'sso',http_learner_original_learning:'sso',http_learner_offline_snapshot:'ss',http_learner_offline_inventory:'ss',http_learner_offline_original_sync:'sso',http_learner_offline_supplemental_sync:'sso',http_learner_offline_original_recover:'sso',http_learner_offline_sync:'ssuuio',http_learner_workbook:'sso',http_learner_submission:'sso',http_learner_lesson_image:'sso',close_session:'s'},
 admin:{flow_finish_admin:'sss',admin_close:'s',admin_action:'sssa'}
};
const actions={preauthManage:'o',preauthHistory:'u',directory:'',studioCheck:'',studioSnapshot:'',packageSnapshot:'',packagePublish:'sisss',packageAssign:'uiui',contentSnapshot:'',contentSave:'o',contentTransition:'o',adminPerformance:'uo',adminOriginalLearning:'uo',adminWorkbook:'o',adminSubmission:'o',adminLessonImage:'o',prepare:'s',complete:'ui',review:'uis',sections:'uisi',window:'i'};
const exact=(x,keys)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const unavailable=()=>Error('EA_HTTPS_UNAVAILABLE');
const require=x=>{if(!x)throw unavailable();};
const hex=/^[a-f0-9]{64}$/;
const types=(a,t)=>Array.isArray(a)&&a.length===t.length&&a.every((v,i)=>
 t[i]==='s'?typeof v==='string'&&v.length<=2048:
 t[i]==='u'?typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v):
 t[i]==='i'?Number.isInteger(v)&&v>=-2147483648&&v<=2147483647:t[i]==='a'?Array.isArray(v):t[i]==='o'&&v!==null&&typeof v==='object'&&!Array.isArray(v));
const maxResponse=1024*1024;
async function readResult(response,limit=maxResponse){
 require(response?.ok===true&&response.status===200&&!response.redirected&&
  (!response.url||response.url===HTTPS_RPC_URL)&&
  /^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type')??''));
 const length=response.headers.get('content-length');
 require(length===null||/^\d+$/.test(length)&&Number(length)<=limit);
 require(response.body);
 const reader=response.body.getReader(),chunks=[];let size=0;
 try{
  while(true){
   const {done,value}=await reader.read();if(done)break;
   size+=value.byteLength;
   if(size>limit){await reader.cancel();throw unavailable();}
   chunks.push(Buffer.from(value));
  }
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)));
 }finally{reader.releaseLock();}
}
export function createReviewHttpsTransport(options={}){
 require(options.mode==='review-only');
 return createHttpsTransport(options);
}
export function createHostedHttpsTransport(options={}){
 require(options.mode==='hosted-candidate');
 return createHttpsTransport(options);
}
function createHttpsTransport({mode,projectRef,publishableKey,keys,transport,now=Date.now}){
 require(projectRef===PROJECT_REF&&typeof transport==='function'&&typeof now==='function');
 require(typeof publishableKey==='string'&&/^sb_publishable_[A-Za-z0-9_-]{16,200}$/.test(publishableKey));
 require(exact(keys,Object.keys(rules))&&Object.values(keys).every(v=>typeof v==='string'&&hex.test(v))&&new Set(Object.values(keys)).size===3);
 const held=Object.freeze({...keys});
 return async(capability,op,args)=>{
  try{
   require(Object.hasOwn(rules,capability)&&Object.hasOwn(rules[capability],op)&&types(args,rules[capability][op]));
   if(['http_learner_offline_inventory','http_learner_offline_original_sync','http_learner_offline_supplemental_sync','http_learner_offline_original_recover'].includes(op))require(mode==='review-only');
   if(op==='admin_action')require(Object.hasOwn(actions,args[2])&&types(args[3],actions[args[2]]));
   const request=JSON.stringify({op,args});
   const adminWorkbook=capability==='admin'&&op==='admin_action'&&args[2]==='adminWorkbook'?args[3][0]:null;
   const learnerWorkbook=capability==='delivery'&&op==='http_learner_workbook'?args[2]:null;
   const learnerSubmission=capability==='delivery'&&op==='http_learner_submission'?args[2]:null;
   const adminSubmission=capability==='admin'&&op==='admin_action'&&args[2]==='adminSubmission'?args[3][0]:null;
   const adminImage=capability==='admin'&&op==='admin_action'&&args[2]==='adminLessonImage'?args[3][0]:null;
   const learnerImage=capability==='delivery'&&op==='http_learner_lesson_image'?args[2]:null;
   const originalSave=capability==='delivery'&&['http_learner_original_learning','http_learner_offline_original_sync'].includes(op)&&args[2]?.op==='save';
   if(op==='http_learner_offline_original_sync')require(['save','quiz'].includes(args[2]?.op));
   if(op==='http_learner_offline_original_recover')require(args[2]?.op==='load');
   require(Buffer.byteLength(request)<=((adminWorkbook?.op==='put'||learnerSubmission?.op==='submit'||adminImage?.op==='put')?3000000:originalSave?307200:8192));
   const binaryResponse=adminWorkbook?.op==='file'||learnerWorkbook?.op==='file'||learnerSubmission?.op==='file'||adminSubmission?.op==='file'||adminImage?.op==='file'||learnerImage?.op==='file';
   const issued_at=Math.floor(now()/1000);
   require(Number.isSafeInteger(issued_at)&&issued_at>0);
   const nonce=randomBytes(32).toString('hex');
   const proof=createHmac('sha256',Buffer.from(held[capability],'hex'))
    .update(['cp-excel-rpc-v1',capability,String(issued_at),nonce,request].join('\n'),'utf8').digest('hex');
   const response=await transport(HTTPS_RPC_URL,{method:'POST',redirect:'error',cache:'no-store',
    signal:AbortSignal.timeout(6000),headers:{apikey:publishableKey,'Content-Type':'application/json',
     Accept:'application/json','Content-Profile':'public'},
    body:JSON.stringify({capability,issued_at,nonce,request,proof})});
   const result=await readResult(response,binaryResponse?3000000:maxResponse);
   require(exact(result,['accepted','value'])&&result.accepted===true);
   if(op==='admin_action'){
    require(exact(result.value,['allowed'])&&result.value.allowed===false||
     exact(result.value,['allowed','value'])&&result.value.allowed===true);
   }
   return result.value;
  }catch{throw unavailable();}
 };
}
