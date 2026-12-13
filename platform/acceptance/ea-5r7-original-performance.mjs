// Browser presentation shared by the existing learner and administrator
// Performance workspaces. It never changes a record or imports a backup.
function mountOriginalPerformance({root,request,identity,active=()=>true,administrator=false}){
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
 const heading=el('h3','Original worksheets and lesson quizzes'),intro=el('p','Saved worksheet revisions and original lesson quiz attempts. Worksheet saves do not earn assessment credit.');
 const summary=el('div'),history=el('div'),status=el('p');status.setAttribute('role','status');
 const more=el('button','Load more original records'),refresh=el('button','Refresh original records'),backup=el('button','Export original worksheet and quiz records');
 for(const b of [more,refresh,backup]){b.type='button';b.className='secondary';}
 const controls=el('div');controls.className='ea-content-actions';controls.append(more,refresh,backup);
 root.append(heading,intro,summary,history,controls,status);
 let generation=0,busy=false,snapshot=null,after=0,done=true;
 const safeInt=n=>Number.isSafeInteger(n)&&n>=0;
 const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(v);
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const sameScope=(a,b)=>a.learnerId===b.learnerId&&a.packageId===b.packageId&&a.packageVersion===b.packageVersion&&a.mask===b.mask;
 const alive=(g,who)=>g===generation&&identity()===who&&!!who&&active()&&root.isConnected;
 function lock(){more.disabled=busy||done||!identity();refresh.disabled=backup.disabled=busy||!identity();}
 function validSummary(v){return v&&v.scope===(administrator?'all-packages':'current-package')&&uuid(v.learnerId)&&safeInt(v.through)&&safeInt(v.count)&&v.count<=2000&&safeInt(v.worksheets)&&safeInt(v.attempts)&&v.worksheets+v.attempts===v.count&&Array.isArray(v.sections)&&v.sections.length<=7&&v.sections.every(s=>Number.isInteger(s.section)&&s.section>=1&&s.section<=7&&['worksheets','attempts','correct','total'].every(k=>safeInt(s[k]))&&s.correct<=s.total);}
 function validRecord(v){return v&&safeInt(v.seq)&&v.seq>0&&uuid(v.operationId)&&['worksheet','quiz'].includes(v.kind)&&v.scope&&uuid(v.scope.learnerId)&&uuid(v.scope.packageId)&&safeInt(v.scope.packageVersion)&&v.scope.packageVersion>0&&v.target&&Number.isInteger(v.target.section)&&v.target.section>=1&&v.target.section<=7&&typeof v.target.lesson==='string'&&typeof v.target.page==='string'&&typeof v.recordedAt==='string'&&(v.kind==='worksheet'?safeInt(v.revision)&&v.revision>0:safeInt(v.score)&&safeInt(v.total)&&v.score<=v.total&&Array.isArray(v.answers)&&Array.isArray(v.correct)&&v.correct.length===v.total&&v.answers.length===v.total);}
 function showSummary(v){
  summary.replaceChildren(el('p',v.worksheets+' saved worksheet revisions · '+v.attempts+' original quiz attempts'));
  for(const s of v.sections){
   const p=el('p','Section '+s.section+': '+s.worksheets+' worksheet revisions · '+s.attempts+' quiz attempts'+(s.total?' · Latest original quiz results '+s.correct+' / '+s.total+(s.correct/s.total<.8?' · Review suggested':''):' · No original quiz score'));
   summary.append(p);
  }
 }
 function append(rows){
  for(const r of rows){
   const card=el('article');card.className='ea-performance-metric';
   card.append(el('strong',r.kind==='quiz'?(r.title||r.target.lesson):r.target.lesson+' · Worksheet revision '+r.revision),
    el('p',r.kind==='quiz'?'Original quiz score '+r.score+' / '+r.total:'Saved worksheet; no assessment credit'),
    el('small','Section '+r.target.section+' · '+r.target.scenario+' · '+r.target.mode+' · Package v'+r.scope.packageVersion+' · '+new Date(r.recordedAt).toLocaleString()));
   history.append(card);
  }
 }
 async function page(cursor,through,g,who,expected=snapshot){
  const v=await request({op:'history',after:cursor,through});
  if(!alive(g,who)||!v||v.through!==through||!Array.isArray(v.events)||v.events.length>50||v.events.some((r,i)=>!validRecord(r)||r.seq<=(i?v.events[i-1].seq:cursor)||r.seq>through||r.scope.learnerId!==expected.learnerId||!administrator&&(r.scope.packageId!==expected.packageId||r.scope.packageVersion!==expected.packageVersion||!(expected.mask&(1<<(r.target.section-1)))))||v.nextAfter!==null&&(!v.events.length||v.nextAfter!==v.events.at(-1).seq))throw Error('History changed.');
  return v;
 }
 async function verifyScope(expected,g,who){
  if(administrator)return;
  const current=await request({op:'summary'});
  if(!alive(g,who)||!validSummary(current)||!sameScope(current,expected))throw Error('Learning scope changed.');
 }
 async function load(reset=true){
  if(busy||!identity()||!active())return;
  const g=generation,who=identity();busy=true;lock();status.textContent='Reading original learning records…';
  try{
   if(reset||!snapshot){const v=await request({op:'summary'});if(!alive(g,who))return;if(!validSummary(v))throw Error('Invalid summary.');snapshot=v;after=0;done=false;summary.replaceChildren();history.replaceChildren();}
   if(!done){const v=await page(after,snapshot.through,g,who);await verifyScope(snapshot,g,who);if(!alive(g,who))return;showSummary(snapshot);append(v.events);done=v.nextAfter===null;if(!done)after=v.nextAfter;}
   if(!history.children.length)history.append(el('p','No original worksheet or quiz records in this scope.'));
   status.textContent='Original learning records loaded.'+(done?' End of history.':'');
  }catch{if(alive(g,who)){snapshot=null;summary.replaceChildren();history.replaceChildren();done=true;status.textContent='Original records could not be confirmed. Reconnect and refresh.';}}
  finally{if(alive(g,who)){busy=false;lock();}}
 }
 async function exportRecords(){
  if(busy||!identity()||!active())return;
  const g=generation,who=identity();busy=true;lock();status.textContent='Preparing original learning export…';
  try{
   const start=await request({op:'summary'});if(!alive(g,who)||!validSummary(start))throw Error();
   const rows=[];let cursor=0;
   for(let i=0;i<40;i++){
    const p=await page(cursor,start.through,g,who,start);
    for(const metadata of p.events){
     const scope=administrator?{}:{scope:metadata.scope};
     const full=await request({op:'receipt',...scope,operationId:metadata.operationId});
     if(!alive(g,who)||!validRecord(full)||full.operationId!==metadata.operationId||full.seq!==metadata.seq||!same(full.scope,metadata.scope)||!same(full.target,metadata.target)||full.kind==='worksheet'&&!full.checkpoint)throw Error();
     rows.push(full);
    }
    if(p.nextAfter===null)break;cursor=p.nextAfter;if(i===39)throw Error();
   }
   const end=await request({op:'summary'});
   if(!alive(g,who)||!validSummary(end)||rows.length!==start.count||!sameScope(end,start))throw Error();
   const payload=JSON.stringify({schema:'cp-excel-original-records/1',scope:start.scope,learnerId:start.learnerId,packageId:start.packageId,packageVersion:start.packageVersion,mask:start.mask,through:start.through,events:rows});
   const sha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(payload))),b=>b.toString(16).padStart(2,'0')).join('');
   if(!alive(g,who))return;
   const url=URL.createObjectURL(new Blob([JSON.stringify({sha256,payload})],{type:'application/json'})),a=el('a');a.href=url;a.download='Commonplace-original-learning-'+start.learnerId+'.json';document.body.append(a);
   try{a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
   status.textContent='Original worksheet and quiz export prepared. Keep it private.';
  }catch{if(alive(g,who))status.textContent='Export could not be confirmed. No partial file was offered.';}
  finally{if(alive(g,who)){busy=false;lock();}}
 }
 function clear(){generation++;busy=false;snapshot=null;after=0;done=true;summary.replaceChildren();history.replaceChildren();status.textContent='';lock();}
 more.onclick=()=>void load(false);refresh.onclick=()=>void load(true);backup.onclick=()=>void exportRecords();
 lock();return {load,clear};
}

function startOriginalLearnerPerformance(){
 const root=document.querySelector('[data-ea-original-dashboard]');if(!root)return;
 const context=document.querySelector('meta[name="cp-ea-context"]')?.content;
 if(!/^[a-f0-9]{64}$/.test(context??''))return;
 const active=()=>!document.documentElement.hasAttribute('data-ea-locked')&&navigator.onLine&&document.visibilityState!=='hidden';
 const request=async query=>{
  if(!active())throw Error('Reconnect first.');
  const r=await fetch('/learner/original-learning/data',{method:'POST',headers:{'Content-Type':'application/json','X-CP-Learner-Context':context},body:JSON.stringify(query),credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
  const result=await r.json();if(!active()||!r.ok||result.state!=='ok')throw Error('Read not confirmed.');return result.value;
 };
 const view=mountOriginalPerformance({root,request,identity:()=>context,active});
 const observer=new MutationObserver(()=>{if(active())void view.load();else view.clear();});observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-ea-locked']});
 window.addEventListener('pagehide',()=>{observer.disconnect();view.clear();});
 window.addEventListener('offline',view.clear);
 document.addEventListener('visibilitychange',()=>{if(!active())view.clear();else void view.load();});
 if(active())void view.load();
}
export const ORIGINAL_PERFORMANCE_BROWSER='export '+mountOriginalPerformance.toString()+'\n('+startOriginalLearnerPerformance.toString()+')();\n';
