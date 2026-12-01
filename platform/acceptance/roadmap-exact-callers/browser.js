// Disposable browser orchestration only. All persistence, request validation,
// acknowledgement and account guards live in the exact pinned caller modules.
import {accountRpc} from './roadmap/account-rpc.ts';
import {createSuggestionAnswers} from './roadmap/suggestion-contract.ts';
import {createStudyReports} from './roadmap/study-report-contract.ts';
import {createStudyCaller,studyLaunchUrl} from './roadmap/study-caller.mjs';

const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const R=globalThis.ExactReview={
 now:Date.parse('2026-11-30T01:00:00Z'),calls:[],fault:null,held:false,holdFailure:null,release:null,
 must(value,message='Caller assertion failed'){if(!value)throw Error(message);},
 eq(a,b,message='Caller values differ'){if(JSON.stringify(canonical(a))!==JSON.stringify(canonical(b)))throw Error(message);},
 async reject(fn){try{await fn()}catch(e){return {message:e.message,code:e.code??null}}throw Error('Caller unexpectedly accepted the operation.');},
 journals(){return Object.fromEntries(Object.keys(localStorage).filter(k=>/^(rm-suggestion-answer-v1:|rm-study-report-v1:|jlpt-study-v1:)/.test(k)).sort().map(k=>[k,localStorage.getItem(k)]));},
 arm(name,mode){R.must(!R.fault&&!R.held,'Previous transport fault still active');R.holdFailure=null;R.fault={name,mode};},
};
let sdk;
async function transport(input,init){
 const url=new URL(typeof input==='string'?input:input.url);
 R.must(url.origin==='http://127.0.0.1:54321','Nonlocal caller request');
 const name=url.pathname.startsWith('/rest/v1/rpc/')?url.pathname.split('/').at(-1):url.pathname;
 const fault=R.fault?.name===name?R.fault:null;
 if(fault)R.fault=null;
 // Faults only act after the genuine local response has arrived. They never
 // fabricate a successful backend write, receipt, sequence or auth session.
 const response=await fetch(input,init);
 let body=null,args=null;try{body=await response.clone().json()}catch{}
 if(typeof init?.body==='string'){try{args=JSON.parse(init.body)}catch{}}
 R.calls.push({name,status:response.status,args,body});
 if(fault?.mode==='hold'){
  if(!response.ok){R.holdFailure='Expected successful '+name+' before delaying delivery; received HTTP '+response.status;throw Error(R.holdFailure);}
  R.held=true;await new Promise(resolve=>{R.release=resolve});R.held=false;R.release=null;
 }
 if(fault?.mode==='lose')throw TypeError('Disposable transport lost the committed response.');
 if(fault?.mode==='legacy-ack'){
  R.must(response.ok&&body?.status==='delivered','Legacy proof probe requires a real delivered result');
  const legacy={seq:body.seq,kind:body.kind,status:'delivered',reply_seq:body.seq+1,reply:{protocol:'roadmap.consumer.v1',request_seq:body.seq,kind:body.kind,status:body.outcome},replayed:body.replayed};
  return new Response(JSON.stringify(legacy),{status:response.status,headers:response.headers});
 }
 return response;
}
const client={
 auth:{getSession:()=>sdk.auth.getSession()},
 rpc:(name,args)=>sdk.rpc(name,args),
 from:name=>sdk.from(name),
};
let answers,reports;
answers=createSuggestionAnswers({client:accountRpc(client,()=>answers.context(),c=>answers.assertContext(c)),storage:localStorage,uuid:()=>crypto.randomUUID()});
reports=createStudyReports({client:accountRpc(client,()=>reports.context(),c=>reports.assertContext(c)),storage:localStorage});
const caller=createStudyCaller({client,storage:localStorage,clock:()=>R.now});
Object.assign(R,{answers,reports,caller,studyLaunchUrl,
 async bind({url,key,actor}){
  R.must(url==='http://127.0.0.1:54321','Only disposable local Supabase is allowed');
  // Invalidate the old epoch before awaiting an SDK operation, including an
  // A → B → A switch while an already committed response is delayed.
  answers.bind(actor.id);reports.bind(actor.id);caller.bind({owner:actor.id,ownUser:actor.id});
  if(!sdk)sdk=globalThis.supabase.createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:transport}});
  const result=await sdk.auth.setSession({access_token:actor.access_token,refresh_token:actor.refresh_token});
  R.must(!result.error&&result.data.session?.user.id===actor.id,'Real local signed session was not established');
 },
});
