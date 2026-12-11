// Review-only native offline controller adapter. The opaque lesson never
// accesses authentication cookies, IndexedDB, network APIs or signed leases.
// The verified parent owns every durable operation and scope decision.
import {createHash} from 'node:crypto';
import {buildOfflineLesson,OFFLINE_ITEM_BYTES} from './ea-5r6f-offline.mjs';
import {originalPublicCatalog,originalQuizDefinition} from './ea-5r7-original-contract.mjs';
import {ORIGINAL_OFFLINE_NATIVE_HELPERS} from './ea-5r7-original-browser.mjs';

function offlineOriginalFrame(config){
 'use strict';
 const pending=new Map();let sequence=0;
 const fail=m=>{throw Error(m);},same=(a,b)=>canonicalRecordJSON(a)===canonicalRecordJSON(b),clone=v=>JSON.parse(canonicalRecordJSON(v));
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
 window.addEventListener('message',event=>{
  if(event.source!==parent||event.origin!==config.origin||event.data?.kind!=='cp-offline-original-response')return;
  const row=pending.get(event.data.id);if(!row)return;
  pending.delete(event.data.id);clearTimeout(row.timer);
  if(event.data.ok===true)row.resolve(event.data.value);
  else row.reject(Error(typeof event.data.error==='string'?event.data.error.slice(0,240):'Offline operation was not confirmed.'));
 });
 function rpc(input){
  return new Promise((resolve,reject)=>{
   const id=++sequence,timer=setTimeout(()=>{pending.delete(id);reject(Error('Offline storage did not confirm the operation. Reopen saved study to check retained work.'));},12000);
   pending.set(id,{resolve,reject,timer});
   try{parent.postMessage({kind:'cp-offline-original-request',id,input},config.origin);}
   catch(e){pending.delete(id);clearTimeout(timer);reject(e);}
  });
 }
 async function attach(options){
  if(document.getElementById('ea-original-learning'))fail('Offline study already attached.');
  const {family,engine,selection}=options,readDraft=options.readDraft??options.draftController?.read,restore=options.restore??options.draftController?.restore;
  if(typeof readDraft!=='function'||typeof restore!=='function')fail('Worksheet persistence unavailable.');
  const panel=el('details');panel.id='ea-original-learning';panel.append(el('summary','Saved worksheet and original quiz results'));
  const status=el('p','Connecting offline saved study…');status.id='ea-original-status';status.setAttribute('role','status');
  const label=el('label'),confirm=el('input');confirm.type='checkbox';confirm.id='ea-original-confirm-load';
  label.append(confirm,document.createTextNode(' Replace my current worksheet when I choose Load or Resume.'));
  const controls=el('div');controls.className='actions';panel.append(status,label,controls,el('p','Save before leaving. Offline quiz attempts are pending until server grading after reconnect.'));
  (document.querySelector('.ea-performance')??document.querySelector('main')??document.body).append(panel);
  const buttons={};let ready=false,working=false,closed=false;
  const available=()=>ready&&!working&&!closed;
  const say=t=>{status.textContent=t;};
  const lock=()=>{for(const b of Object.values(buttons))b.disabled=!available();buttons.load.disabled||=!confirm.checked;buttons.resume.disabled||=!confirm.checked;};
  const button=(key,label,handler)=>{const b=el('button',label);b.type='button';b.id='ea-original-'+key;b.className='secondary';b.onclick=handler;buttons[key]=b;controls.append(b);};
  function metadata(s=selection()){
   const rows=config.catalog.filter(v=>v.family===family&&v.lesson===s.lesson&&v.scenario===s.scenario&&v.mode===s.mode&&v.views.includes(s.view));
   if(rows.length!==1)fail('Worksheet does not match the saved lesson.');return rows[0];
  }
  function target(s=selection()){
   const m=metadata(s);return {section:m.section,pageRevision:m.pageRevision,page:m.page,family:m.family,lesson:m.lesson,scenario:m.scenario,mode:m.mode};
  }
  function checkpoint(){
   const s=selection(),m=metadata(s);
   return clone({schema_version:1,kind:'draft',selection:{lesson:s.lesson,scenario:s.scenario,mode:s.mode,view:s.view,page:m.page,family:m.family,target:m.targetDefinition},state:readDraft()});
  }
  async function run(work){
   if(!available())return;working=true;lock();
   try{await work();}catch(e){say(e.message??String(e));}finally{working=false;lock();}
  }
  async function load(resume){
   if(!confirm.checked)fail('Confirm replacement of current worksheet inputs.');
   const before=canonicalRecordJSON(checkpoint()),selected=target();
   const saved=await rpc(resume?{op:'resume',family}:{op:'load',target:selected});
   if(closed||!confirm.checked||canonicalRecordJSON(checkpoint())!==before)fail('Worksheet changed during the read. Current inputs retained.');
   if(!saved){say('No worksheet saved on this device for this selection.');return;}
   const cp=saved.checkpoint,m=metadata(cp.selection),expected={section:m.section,pageRevision:m.pageRevision,page:m.page,family:m.family,lesson:m.lesson,scenario:m.scenario,mode:m.mode};
   if(!same(saved.target,expected)||!resume&&!same(expected,selected))fail('Saved worksheet belongs to another selection.');
   restore(cp.selection,clone(cp.state));confirm.checked=false;say(saved.pending?'Pending worksheet restored from this device.':'Previously synchronized worksheet restored. No quiz credit was created.');
  }
  button('save','Save worksheet',()=>void run(async()=>{
   const saved=checkpoint(),t=target(saved.selection);
   // Never leave a previous save's success visible while a different capture is pending.
   say('Saving worksheet on this device…');await rpc({op:'save',target:t,checkpoint:saved});
   say(same(checkpoint(),saved)?'Worksheet saved on this device. Pending synchronization.':'Captured worksheet saved on this device. Newer editor changes still need saving.');
  }));
  button('load','Load selected worksheet',()=>void run(()=>load(false)));
  button('resume','Resume last saved worksheet',()=>void run(()=>load(true)));
  button('export','Export current recovery copy',()=>void run(async()=>{
   const cp=checkpoint(),url=URL.createObjectURL(new Blob([JSON.stringify({format:'commonplace-offline-original-recovery',version:1,target:target(cp.selection),checkpoint:cp})],{type:'application/json'}));
   const a=el('a');a.href=url;a.download='excel-offline-current-recovery.json';document.body.append(a);
   try{a.click();say('Recovery copy offered. Keep it; this does not confirm synchronization.');}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
  }));
  confirm.addEventListener('change',lock);
  function quiz(answers){
   if(!available())return false;
   let t,copy;try{t=target();copy=clone(answers);const m=metadata();if(!m.choiceCounts.length||copy.length!==m.choiceCounts.length||copy.some((a,i)=>a===null?family!=='query':!Number.isInteger(a)||a<0||a>=m.choiceCounts[i]))fail('Choose the required answers first.');}
   catch(e){say(e.message);return false;}
   void run(async()=>{say('Saving original quiz on this device…');await rpc({op:'quiz',target:t,answers:copy});say('Original quiz saved on this device. Score pending server grading.');});return true;
  }
  window.addEventListener('pagehide',()=>{closed=true;lock();});
  lock();
  try{metadata();await rpc({op:'check'});ready=true;say('Offline saved study is ready. Save your worksheet before leaving.');lock();}
  catch(e){closed=true;say('Saved study unavailable: '+e.message);lock();throw e;}
  return Object.freeze({available,quiz,submitQuiz:v=>quiz([v.selectedChoice]),selectionChanged:()=>{},
   tableDraftCapture:encodeTableDraft,tableDraft:(s,v)=>reconstructTableDraft(engine,s,v),prepareSection1Restore:()=>()=>{},
   querySession:(scenario,mode,recovery=null)=>createOriginalQuerySession(engine,options.output,scenario,mode,recovery)});
 }
 return Object.freeze({attachReleasedPersonalStudy:attach,attachCurriculumPersonalReview:attach});
}
const sha=b=>createHash('sha256').update(b).digest('hex');
const csp=s=>"'sha256-"+createHash('sha256').update(s,'utf8').digest('base64')+"'";
const json=x=>JSON.stringify(x).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026');
// Inspect markup and executable bodies separately. The native JavaScript
// selector deliberately contains the same attribute text as the injected
// meta tag. It is not itself a tag, and must not trip the duplicate guard.
export function projectOfflineOriginalController(html,revision,script){
 const needle="import('/learner/original-learning.js')";
 const inline=/<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
 if(typeof html!=='string'||typeof script!=='string'||!script||!/^[a-f0-9]{64}$/.test(revision??'')||/<\/script/i.test(script))
  throw Error('Invalid original offline controller projection');
 const markup=html.replace(inline,'');
 if(markup.split('</head>').length!==2||html.split('</head>').length!==2||
  /<meta\b[^>]*\bname\s*=\s*(?:"cp-ea-original-revision"|'cp-ea-original-revision'|cp-ea-original-revision(?=[\s/>]))[^>]*>/i.test(markup)||
  html.split(needle).length!==2)throw Error('Original offline controller source mismatch');
 let hooks=0;
 const body=html.replace(inline,(tag,attrs,source)=>{
  if(!source.includes(needle))return tag;
  if(/\bsrc\s*=/i.test(attrs)||source.split(needle).length!==2)throw Error('Original offline controller source mismatch');
  hooks++;
  return tag.replace(needle,'Promise.resolve(globalThis.CPOfflineOriginal)');
 });
 if(hooks!==1)throw Error('Original offline controller source mismatch');
 // Function replacement preserves literal dollar signs in reviewed script
 // text rather than treating them as replacement-string directives.
 return body.replace('</head>',()=>'<meta name="cp-ea-original-revision" content="'+revision+'"><script>'+script+'</script></head>');
}

export function buildOfflineOriginalLesson(scoped,snapshot,n,file,origin){
 const base=buildOfflineLesson(scoped,snapshot,n,file);if(!base)return null;
 const p=JSON.parse(base.bytes.toString('utf8'));
 const catalog=originalPublicCatalog(scoped,n,snapshot.package.templates[n-1]).filter(row=>row.page===file)
  .map(row=>({...row,choiceCounts:originalQuizDefinition(row.lesson,row.scenario).choiceCounts}));
 if(!catalog.length||catalog.some(r=>r.pageRevision!==p.pageRevision))throw Error('Original offline catalog mismatch');

 const script='globalThis.CPOfflineOriginal=(()=>{'+ORIGINAL_OFFLINE_NATIVE_HELPERS+'\nreturn ('+offlineOriginalFrame.toString()+')('+json({origin,catalog})+');})();';
 if(/<\/script/i.test(script))throw Error('Unsafe original offline script delimiter');
 // Only the exact original hook is enabled. No network module loading.
 const html=projectOfflineOriginalController(p.html,p.pageRevision,script);
 const hashes=[...new Set([...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m=>csp(m[1])))];
 const packet={...p,schema:2,html,hashes,originalCatalog:catalog},bytes=Buffer.from(JSON.stringify(packet),'utf8');
 if(bytes.length>OFFLINE_ITEM_BYTES)throw Error('Original offline lesson exceeds candidate limit');
 return {bytes,entry:{...base.entry,bytes:bytes.length,sha256:sha(bytes)}};
}
