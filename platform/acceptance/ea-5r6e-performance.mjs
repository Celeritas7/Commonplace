// Restricted learner records. Exact version identities and explicit progress
// facts follow the existing R4 learning-record conventions, but never access
// personal/local/central legacy stores. Scores are computed only in PostgreSQL.
import {validLessonTarget} from './ea-5r6d-content.mjs';
import {createHash} from 'node:crypto';
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
const integer=x=>Number.isInteger(x)&&x>=0&&x<=2147483647;
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const exact=(x,k)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
export function validPerformanceQuery(d){
 return exact(d,['op'])&&d.op==='summary'||exact(d,['op','after','through'])&&d.op==='history'&&integer(d.after)&&integer(d.through)&&d.after<=d.through;
}
export function validPerformanceRecord(d){
 if(!exact(d,['op','eventId','kind','section','lesson','pageRevision','contentId','contentVersion','answers'])||d.op!=='record'||!uuid(d.eventId)||
  !validLessonTarget(d.section,d.lesson)||d.lesson===''||!hex(d.pageRevision)||!Array.isArray(d.answers)||d.answers.length>12||
  !d.answers.every(x=>integer(x)&&x<=5))return false;
 if(d.kind==='reading')return d.contentId===''&&d.contentVersion===0&&d.answers.length===0;
 if(!uuid(d.contentId)||!integer(d.contentVersion)||d.contentVersion===0)return false;
 return d.kind==='quiz'?d.answers.length>0:d.kind==='material'&&d.answers.length===0;
}
export const validPerformanceCommand=d=>validPerformanceQuery(d)||validPerformanceRecord(d);
export function adminPerformanceArgs(d){
 return exact(d,['memberId','query'])&&uuid(d.memberId)&&validPerformanceQuery(d.query)?[d.memberId,d.query]:null;
}
// Pin all released assets in the section, not just the HTML or current title.
// Server obtains the inventory from the sealed curriculum; clients cannot
// choose a source revision or report an accepted grade.
export function performanceSectionRevision(scoped,section){
 if(!Number.isInteger(section)||section<1||section>7||typeof scoped?.inventory!=='function')throw Error('Sealed section required');
 const rows=scoped.inventory().filter(a=>a.section===section);
 if(!rows.length||rows.some(a=>typeof a.path!=='string'||!hex(a.sha256))||new Set(rows.map(a=>a.path)).size!==rows.length)throw Error('Invalid section inventory');
 return createHash('sha256').update(JSON.stringify(rows.map(a=>[a.path,a.sha256]).sort((a,b)=>a[0].localeCompare(b[0])))).digest('hex');
}
export function performanceReceipt(v){
 return exact(v,['seq','eventId','kind','section','lesson','pageRevision','packageId','packageVersion','contentId','contentVersion','title','answers','correct','score','total','recordedAt'])&&
  integer(v.seq)&&v.seq>0&&uuid(v.eventId)&&['reading','material','quiz'].includes(v.kind)&&validLessonTarget(v.section,v.lesson)&&v.lesson!==''&&hex(v.pageRevision)&&
  uuid(v.packageId)&&integer(v.packageVersion)&&v.packageVersion>0&&typeof v.title==='string'&&v.title.length<=200&&
  validPerformanceRecord({op:'record',eventId:v.eventId,kind:v.kind,section:v.section,lesson:v.lesson,pageRevision:v.pageRevision,contentId:v.contentId,contentVersion:v.contentVersion,answers:v.answers})&&
  Array.isArray(v.correct)&&v.correct.length===v.answers.length&&v.correct.every(x=>typeof x==='boolean')&&v.total===v.correct.length&&v.score===v.correct.filter(Boolean).length&&
  typeof v.recordedAt==='string'&&Number.isFinite(Date.parse(v.recordedAt));
}

const css='<style>.ea-performance{margin:18px 0;padding:16px;border:1px solid #bfd4c5;border-radius:12px;background:#f4f8f4;color:#184d37;overflow-wrap:anywhere;min-width:0}.ea-performance button,.ea-content-card [data-ea-record]{font:inherit;padding:9px 13px;border:1px solid #397052;border-radius:8px;color:#18583c;background:white;cursor:pointer}.ea-performance button:disabled,.ea-content-card button:disabled{opacity:.65}.ea-perf-history{display:grid;gap:8px;margin:12px 0}.ea-perf-history article{padding:10px;background:white;border-radius:8px;border:1px solid #c9dacd}.ea-performance label{display:block;margin:12px 0}.ea-quiz-question{border:1px solid #c9dacd;border-radius:7px;padding:10px;margin:8px 0;min-width:0}.ea-quiz-question label{display:flex;gap:8px;margin:8px 0;align-items:flex-start}.ea-quiz-question input{flex:none}.ea-performance [role=status],.ea-content-card [data-ea-result]{white-space:pre-wrap;overflow-wrap:anywhere}</style>';
export function projectPerformanceAsset(path,asset,sectionRevision){
 let body=String(asset.body);
 const m=/^\/excel\/section-([1-7])\/([^/]+\.html)$/.exec(path);
 if(path!=='/excel/index.html'&&!m)return asset;
 if(m&&(!hex(sectionRevision)||!validLessonTarget(Number(m[1]),m[2])))throw Error('Invalid performance target');
 const markup='<section class="ea-performance"'+(m?' data-ea-lesson="'+m[2]+'" data-ea-section="'+m[1]+'" data-ea-revision="'+sectionRevision+'"':'')+'><h2>My learning progress</h2><p><a href="/learner/performance">View progress and assessment history</a></p>'+(m?'<p>Mark this released lesson as read when you have finished. This records reading, not assessed mastery.</p><button type="button" data-ea-record="reading">Mark lesson as read</button><p data-ea-result role="status"></p>':'')+'</section>';
 if(!body.includes('</head>')||!/<\/(?:main|body)>/i.test(body))throw Error('Unreviewed performance page');
 body=body.replace('</head>',css+'<script src="/learner/performance.js" defer></script></head>');
 body=/<\/main>/i.test(body)?body.replace(/<\/main>/i,t=>markup+t):body.replace(/<\/body>/i,t=>markup+t);
 return {...asset,body};
}
export function performancePage(context){
 if(!hex(context))throw Error('Invalid page context');
 return '<!doctype html><html lang="en" data-ea-locked><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="cp-ea-context" content="'+context+'"><title>My learning progress · Commonplace</title><link rel="stylesheet" href="/excel/_access.css"><script src="/excel/_access.js" defer></script><script src="/learner/performance.js" defer></script>'+css+'<style>body{font:16px system-ui;background:#f4f6f2;color:#18332d;max-width:840px;margin:auto;padding:20px}html[data-ea-locked] body > :not(#ea-gate-status){visibility:hidden!important;pointer-events:none!important}h1{font-family:Georgia,serif}button{margin:4px 4px 4px 0}a{color:#18583c}</style></head><body><aside id="ea-gate-status" role="status">Checking your online access… <a href="/account">Account / reconnect</a></aside><main><a href="/excel/index.html">Excel Study</a><h1>My learning progress</h1><section class="ea-performance" data-ea-dashboard><p>Current professional package and allowed sections. Past versions stay recorded. Reading and self-marked completion are separate from quiz scores.</p><div data-summary></div><h2>Assessment and study history</h2><div class="ea-perf-history" data-history></div><button type="button" data-next>Load more history</button><button type="button" data-refresh>Refresh progress</button><button type="button" data-export>Export authorized records</button><p data-status role="status"></p></section></main></body></html>';
}
// No localStorage, IndexedDB or personal record imports. Pending operation IDs
// are kept only in the current page; history is the durable recovery source.
function performanceBrowser(){
 'use strict';
 const context=document.querySelector('meta[name="cp-ea-context"]')?.content;
 if(!/^[a-f0-9]{64}$/.test(context??''))return;
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
 const locked=()=>document.documentElement.hasAttribute('data-ea-locked')||!navigator.onLine||document.visibilityState==='hidden';
 let epoch=0;
 window.addEventListener('pagehide',()=>{epoch++;});
 window.addEventListener('offline',()=>{epoch++;});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')epoch++;});
 async function request(d){
  const generation=epoch;
  if(locked())throw Error('Reconnect and verify your access first.');
  const r=await fetch('/learner/performance/data',{method:'POST',headers:{'Content-Type':'application/json','X-CP-Learner-Context':context},body:JSON.stringify(d),credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
  const result=await r.json();
  if(generation!==epoch||locked()||!r.ok||result.state!=='ok')throw Error('Request not confirmed. Reopen progress before starting a new attempt.');
  return result.value;
 }
 const lesson=document.querySelector('[data-ea-lesson]');
 for(const button of document.querySelectorAll('[data-ea-record]')){
  const card=button.closest('[data-content-id]')??lesson,output=card?.querySelector('[data-ea-result]');
  if(!lesson||!card||!output)continue;
  let pending=null,busy=false;
  button.addEventListener('click',async()=>{
   if(busy||locked())return;
   const kind=button.dataset.eaRecord;
   if(!pending){
    const answers=[];
    if(kind==='quiz'){
     for(const q of card.querySelectorAll('[data-ea-question]')){
      const choice=q.querySelector('input:checked');
      if(!choice){output.textContent='Select an answer for every question.';return;}
      answers.push(Number(choice.value));
     }
    }
    pending={op:'record',eventId:crypto.randomUUID(),kind,section:Number(lesson.dataset.eaSection),lesson:lesson.dataset.eaLesson,pageRevision:lesson.dataset.eaRevision,
     contentId:kind==='reading'?'':card.dataset.contentId,contentVersion:kind==='reading'?0:Number(card.dataset.contentVersion),answers};
   }
   busy=true;button.disabled=true;
   const controls=[...card.querySelectorAll('[data-ea-question] input')];controls.forEach(n=>n.disabled=true);
   output.textContent='Saving…';
   try{
    const r=await request(pending);
    if(!r||r.eventId!==pending.eventId||r.kind!==pending.kind)throw Error('Receipt mismatch');
    output.textContent=kind==='quiz'?'Saved score: '+r.score+' / '+r.total+'\n'+r.correct.map((v,i)=>'Question '+(i+1)+': '+(v?'Correct':'Review this topic')).join('\n'):'Saved. '+(kind==='reading'?'Lesson marked as read.':'Material marked complete.');
    pending=null;
    if(kind!=='quiz')return;
    button.textContent='Submit another quiz attempt';
   }catch{output.textContent='Save not confirmed. Retry the same submission or reopen My learning progress to check the receipt.';button.textContent='Retry same submission';}
   finally{busy=false;button.disabled=false;controls.forEach(n=>n.disabled=!!pending);}
  });
 }
 const dash=document.querySelector('[data-ea-dashboard]');if(!dash)return;
 const summary=dash.querySelector('[data-summary]'),history=dash.querySelector('[data-history]'),status=dash.querySelector('[data-status]'),next=dash.querySelector('[data-next]'),refresh=dash.querySelector('[data-refresh]'),exportButton=dash.querySelector('[data-export]');
 const sectionNames=['Excel basics','Formulas','Cell references','Business tables','Decisions, formatting and lookups','Summaries, PivotTables and charts','Import and Power Query'];
 let snap=null,cursor=0,busy=false,done=true;
 function validSummary(s){return s&&s.scope==='current-package'&&Number.isInteger(s.through)&&s.through>=0&&Number.isInteger(s.count)&&s.count>=0&&s.count<=2000&&Array.isArray(s.sections);}
 function showSummary(s){
  summary.replaceChildren();
  for(const row of s.sections){
   const name=sectionNames[row.section-1]??'Section '+row.section;
   const score=row.total?Math.round(100*row.correct/row.total)+'%':'No scored quiz';
   const item=el('article');item.append(el('h3',name),el('p',row.readings+' lesson pages read · '+row.materials+' materials marked complete · '+row.attempts+' quiz attempts'),el('p','Latest attempts by quiz version: '+score+(row.total&&row.correct/row.total<.8?' · Review suggested':'')));summary.append(item);
  }
 }
 function appendRecords(rows){
  for(const v of rows){
   const card=el('article');card.append(el('strong',v.kind==='reading'?v.lesson.replace(/\.html$/,'').replaceAll('_',' '):v.title+' · v'+v.contentVersion),
    el('p',v.kind==='quiz'?'Quiz score '+v.score+' / '+v.total:v.kind==='reading'?'Marked as read':'Self-marked completion'),
    el('small','Section '+v.section+' · Package v'+v.packageVersion+' · '+new Date(v.recordedAt).toLocaleString()));history.append(card);
  }
 }
 async function page(after,through){
  const v=await request({op:'history',after,through});
  if(!v||v.through!==through||!Array.isArray(v.events)||v.events.length>50||
   v.events.some((e,i)=>!Number.isInteger(e.seq)||e.seq<=(i?v.events[i-1].seq:after)||e.seq>through)||
   v.nextAfter!==null&&(!v.events.length||v.nextAfter!==v.events.at(-1).seq))throw Error('Invalid history page');
  return v;
 }
 async function load(reset){
  if(busy||locked())return;busy=true;next.disabled=refresh.disabled=exportButton.disabled=true;status.textContent='Loading saved records…';
  try{
   if(reset||!snap){
    const s=await request({op:'summary'});if(!validSummary(s))throw Error('Invalid summary');
    snap=s;cursor=0;done=false;showSummary(s);history.replaceChildren();
   }
   if(!done){const v=await page(cursor,snap.through);appendRecords(v.events);done=v.nextAfter===null;if(!done)cursor=v.nextAfter;}
   if(!history.children.length)history.append(el('p','No saved records in your current authorized scope.'));
   status.textContent='Saved records loaded.'+(done?' End of history.':'');
  }catch{status.textContent='Unable to confirm saved records. Refresh after reconnecting.';snap=null;history.replaceChildren();summary.replaceChildren();done=true;}
  finally{busy=false;next.disabled=done;refresh.disabled=exportButton.disabled=false;}
 }
 next.onclick=()=>void load(false);refresh.onclick=()=>void load(true);
 exportButton.onclick=async()=>{
  if(busy||locked())return;busy=true;next.disabled=refresh.disabled=exportButton.disabled=true;status.textContent='Preparing a complete authorized export…';
  try{
   const s=await request({op:'summary'});if(!validSummary(s))throw Error('Invalid summary');
   const rows=[];let after=0;
   for(let i=0;i<=40;i++){
    const v=await page(after,s.through);rows.push(...v.events);
    if(v.nextAfter===null)break;after=v.nextAfter;if(i===40)throw Error('History limit');
   }
   const fresh=await request({op:'summary'});
   if(!validSummary(fresh)||fresh.packageId!==s.packageId||fresh.packageVersion!==s.packageVersion||fresh.mask!==s.mask||rows.length!==s.count||locked())throw Error('Scope or export changed');
   const payload=JSON.stringify({schema:'cp-excel-learner-records/1',scope:s.scope,packageId:s.packageId,packageVersion:s.packageVersion,mask:s.mask,through:s.through,events:rows});
   const bytes=new TextEncoder().encode(payload),digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
   if(locked())throw Error('Access changed');
   const blob=new Blob([JSON.stringify({sha256:digest,payload})],{type:'application/json'}),url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download='Commonplace-learner-records.json';document.body.append(a);
   try{a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
   status.textContent='Export prepared. Keep it private. Imported grades are not accepted as authoritative.';
  }catch{status.textContent='Export could not be confirmed. No partial file was offered.';}
  finally{busy=false;next.disabled=done;refresh.disabled=exportButton.disabled=false;}
 };
 // The existing session gate unlocks asynchronously. Do not issue protected
 // requests while it is checking; no automatic retry of a mutation.
 const observer=new MutationObserver(()=>{if(!locked()&&!snap&&!busy)void load(true);});
 observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-ea-locked']});
 if(!locked())void load(true);
 window.addEventListener('pagehide',()=>{observer.disconnect();summary.replaceChildren();history.replaceChildren();snap=null;});
}
export const PERFORMANCE_BROWSER='('+performanceBrowser.toString()+')();';
