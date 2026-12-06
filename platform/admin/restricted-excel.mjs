// Admin Studio's protected Excel-only workspace. Keep all mutations on the
// existing verified server boundary; never access incumbent Auth or RPCs directly.
const hex=/^[0-9a-f]{64}$/;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const statuses=['pending','suspended','active','revoked'];
const sectionNames=['Excel basics and practice','Formulas','Cell references','Business tables','Decisions, formatting and lookups','Summaries, PivotTables and charts','Data import and Power Query'];
const object=(x,fields)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===fields.length&&fields.every(k=>Object.hasOwn(x,k));
const date=x=>typeof x==='string'&&Number.isFinite(Date.parse(x));
const email=x=>typeof x==='string'&&x.length<=254&&x===x.toLowerCase()&&/^[^@\s]+@[^@\s]+$/.test(x);
const revision=x=>Number.isInteger(x)&&x>0&&x<=2147483647;
const member=m=>object(m,['id','email','status','revision','section','identity_bound','last_sign_in_at','approval_expires','section_mask','approval_state'])&&
 uuid.test(m.id)&&email(m.email)&&statuses.includes(m.status)&&revision(m.revision)&&
 (m.section===null||m.section==='office.excel'&&m.status==='active')&&
 typeof m.identity_bound==='boolean'&&(m.status==='pending'||m.identity_bound)&&
 (m.last_sign_in_at===null||date(m.last_sign_in_at))&&date(m.approval_expires)&&
 Number.isInteger(m.section_mask)&&m.section_mask>=0&&m.section_mask<=127&&
 (m.section_mask===0)===(m.section===null)&&['pending','verified','withdrawn','expired','registered'].includes(m.approval_state)&&
 (m.status==='pending')===(m.approval_state!=='registered');
export function validateStudioSnapshot(x){
 const legacy=object(x,['window_open','open_until','members']);
 const emailOnly=object(x,['window_open','open_until','members','registration_mode'])&&x.registration_mode==='email-approval'&&x.window_open===false&&x.open_until===null;
 if((!legacy&&!emailOnly)||typeof x.window_open!=='boolean'||
  !(x.open_until===null||date(x.open_until))||x.window_open&&x.open_until===null||
  !Array.isArray(x.members)||!x.members.every(member)||
  new Set(x.members.map(m=>m.id)).size!==x.members.length||
  new Set(x.members.map(m=>m.email)).size!==x.members.length)throw Error('Invalid administrator readback.');
 return x;
}
export function createRestrictedAdminAPI({context,transport=globalThis.fetch,online=()=>globalThis.navigator?.onLine!==false}={}){
 if(!hex.test(context??'')||typeof transport!=='function')throw Error('Invalid administrator context.');
 let disposed=false,registrationMode='legacy-window';
 async function request(path,method='GET',data){
  if(disposed||!online())throw Error('Administrator access unavailable. Reopen Account.');
  const options={method,credentials:'same-origin',cache:'no-store',redirect:'error',
   signal:AbortSignal.timeout(8000),headers:{'X-CP-Admin-Context':context}};
  if(method==='POST'){options.headers['Content-Type']='application/json';options.body=JSON.stringify(data);}
  let response,result;
  try{response=await transport(path,options);if(disposed||!response.ok||response.redirected)throw Error();
   result=await response.json();
  }catch{throw Error('Administrator request was not confirmed. Reload saved access before retrying.');}
  if(disposed||!object(result,['state','value'])||result.state!=='ok')throw Error('Administrator readback unavailable.');
  return result.value;
 }
 return Object.freeze({
  snapshot:async()=>{const result=validateStudioSnapshot(await request('/admin/studio/snapshot'));registrationMode=result.registration_mode??'legacy-window';return result;},
  verify:async()=>{if(await request('/admin/studio/check')!==true)throw Error('Administrator access unavailable.');},
  prepare:async mailbox=>{if(!email(mailbox))throw Error('Enter a valid email address.');
   const value=await request('/admin/prepare','POST',{email:mailbox});if(typeof value!=='string'||!uuid.test(value))throw Error('Unconfirmed approval.');return value;},
  window:async minutes=>{if(registrationMode!=='legacy-window'||!Number.isInteger(minutes)||minutes<0||minutes>15)throw Error('Invalid enrollment window.');
   if(await request('/admin/window','POST',{minutes})!==true)throw Error('Unconfirmed enrollment window.');},
  review:async(row,decision)=>{if(!member(row)||!(row.status==='pending'&&['withdraw','renew'].includes(decision)||registrationMode==='email-approval'&&row.status==='revoked'&&decision==='reapprove'))throw Error('Invalid approval review.');
   if(await request('/admin/review','POST',{id:row.id,revision:row.revision,decision})!==row.revision+1)throw Error('Unconfirmed approval review.');},
  complete:async row=>{if(!member(row)||row.status!=='pending'||row.approval_state!=='verified'||!row.identity_bound||!row.last_sign_in_at)throw Error('Verified sign-in required.');
   if(await request('/admin/complete','POST',{id:row.id,revision:row.revision})!==row.revision+1)throw Error('Unconfirmed registration.');},
  save:async(row,status,section)=>{
   if(!member(row)||!['active','suspended'].includes(row.status)||!['active','suspended','revoked'].includes(status)||
    !(section===null||status==='active'&&section==='office.excel')||status==='active'&&section!=='office.excel')
    throw Error('Unsupported Excel access selection.');
   if(await request('/admin/access','POST',{id:row.id,revision:row.revision,status,section})!==row.revision+1)throw Error('Unconfirmed access change.');
  },
  saveSections:async(row,status,mask)=>{
   if(!member(row)||!['active','suspended'].includes(row.status)||!['active','suspended','revoked'].includes(status)||
    !Number.isInteger(mask)||mask<0||mask>127||(status==='active'?mask===0:mask!==0))throw Error('Unsupported section selection.');
   if(await request('/admin/sections','POST',{id:row.id,revision:row.revision,status,mask})!==row.revision+1)throw Error('Unconfirmed section grant.');
  },
  dispose:()=>{disposed=true;}
 });
}
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const button=(title,fn,cls)=>{const b=el('button',title,cls);b.type='button';b.addEventListener('click',fn);return b;};
const time=x=>date(x)?new Date(x).toLocaleString():'Not recorded';
export function mountRestrictedExcelAdmin(root,api,{confirm=message=>window.confirm(message),sectionPermissions=false}={}){
 let epoch=0,busy=false,disposed=false,ready=false,view='overview';
 root.classList.add('ea-admin-workspace');
 const notice=el('p','Verifying administrator access…','notice');notice.setAttribute('role','status');
 const content=el('div'),reload=button('Reload saved access',()=>void load(),'secondary');
 const sessionTools=el('div',undefined,'ea-session-tools');sessionTools.append(reload,notice);
 root.replaceChildren(sessionTools,content);
 function clear(message){epoch++;busy=false;ready=false;content.replaceChildren();reload.disabled=false;notice.textContent=message;}
 function controls(disabled){reload.disabled=disabled;for(const n of content.querySelectorAll('button,input,select'))n.disabled=disabled;}
 async function load(mutation){
  if(disposed||busy||document.visibilityState==='hidden')return;
  const current=++epoch;busy=true;ready=false;controls(true);content.replaceChildren();
  notice.textContent=mutation?'Saving and checking readback…':'Verifying administrator access…';
  try{
   if(mutation)await mutation();
   if(disposed||current!==epoch)return;
   const snapshot=await api.snapshot();
   if(disposed||current!==epoch)return;
   render(snapshot);ready=true;notice.textContent=mutation?'Saved. Current access verified.':'Administrator access verified.';
  }catch{if(!disposed&&current===epoch)clear('Access or save could not be confirmed. Reload saved access before retrying; do not repeat a mutation blindly.');}
  finally{if(!disposed&&current===epoch){busy=false;controls(false);}}
 }
 function act(message,mutation){if(!busy&&ready&&confirm(message))void load(mutation);}
 function render(data){
  const emailOnly=data.registration_mode==='email-approval';
  const enrollment=el('section',undefined,'panel ea-registration');
  enrollment.append(el('h2','Registration & access settings'),el('p',emailOnly?'Approve an individual Google email. The learner can verify their identity whenever convenient before the individual approval expires. Verification alone does not grant study access.':'Approve an individual Google email first. The current registration service also requires a temporary signup window for the first verified sign-in. Existing active learners do not need this window.','muted'));
  const steps=el('ol',undefined,'ea-enrollment-steps');
  for(const step of ['Prepare individual email approval (valid for 24 hours).',emailOnly?'Ask the learner to sign in before the approval expires.':'Open signup for 10 minutes when the learner is ready to sign in.','In Learners, reload access and register the verified identity.','Select Excel sections and activate the learner.'])steps.append(el('li',step));
  enrollment.append(steps);
  const open=button('Open for 10 minutes',()=>act('Open approved Google signup for 10 minutes?',()=>api.window(10)));
  const close=button('Close signup',()=>act('Close new Google signup?',()=>api.window(0)),'secondary');
  const toolbar=el('div',undefined,'profile-toolbar');toolbar.append(open,close);
  const form=el('form',undefined,'register'),label=el('label','Approved Google email'),input=el('input');
  input.type='email';input.required=true;input.maxLength=254;input.autocomplete='off';label.append(input);
  const submit=el('button','Prepare approval');submit.type='submit';form.append(label,submit);
  form.addEventListener('submit',event=>{event.preventDefault();const value=input.value.trim().toLowerCase();
   if(email(value))act('Prepare a 24-hour approval for '+value+'? This does not grant access.',()=>api.prepare(value));});
  const approval=el('div',undefined,'ea-settings-block');approval.append(el('h3','1. Individual email approval'),form);
  const windowBox=el('div',undefined,'ea-settings-block');windowBox.append(el('h3','2. First sign-in window'),el('p',data.window_open?'Signup open until '+time(data.open_until):'Signup closed','access-preview'),toolbar,el('p','Only individually approved, unexpired identities can register.','muted'));
  enrollment.append(approval);if(!emailOnly)enrollment.append(windowBox);
  else enrollment.append(el('p','Individual email approval is required. Withdraw or renew pending approvals from Learners.','access-preview'));
  const people=el('section',undefined,'panel ea-people');people.append(el('h2','Learners'),
   el('p',sectionPermissions?'Select only the approved Excel sections. A saved change invalidates the existing learner session.':'Only the entire reviewed Excel bundle is available in this mode. Individual grants are unavailable.','muted'));
  const filters=el('div',undefined,'ea-filters');
  const searchLabel=el('label','Find learner'),search=el('input');search.type='search';search.placeholder='Search email';search.autocomplete='off';searchLabel.append(search);
  const filterLabel=el('label','Account status'),filter=el('select');
  for(const [value,title] of [['all','All accounts'],['pending','Pending approval'],['active','Active'],['suspended','Suspended'],['revoked','Revoked']]){const option=el('option',title);option.value=value;filter.append(option);}
  filterLabel.append(filter);filters.append(searchLabel,filterLabel);people.append(filters);
  const matches=el('p',undefined,'muted ea-result-count');matches.setAttribute('role','status');people.append(matches);
  const directory=el('div',undefined,'ea-directory'),entries=[];people.append(directory);
  const readable=row=>row.status==='pending'?({pending:'Awaiting Google sign-in',verified:'Identity verified — ready to register',withdrawn:'Approval withdrawn',expired:'Approval expired'})[row.approval_state]:row.status[0].toUpperCase()+row.status.slice(1);
  const countSections=mask=>sectionNames.filter((_,i)=>mask&(1<<i)).length;
  for(const row of data.members){
   const entry=el('details',undefined,'ea-learner');entry.open=data.members.length===1;
   const summary=el('summary',undefined,'ea-learner-summary'),identity=el('div',undefined,'ea-learner-identity');identity.append(el('strong',row.email),el('span',readable(row),'ea-account-state'));
   summary.append(identity,el('span',row.status==='active'?countSections(row.section_mask)+' / 7 sections':row.status==='pending'?'Registration':row.status,'ea-learner-count'));
   const card=el('section',undefined,'register ea-learner-detail');card.append(el('h3','Account details'),
    el('p','Status: '+readable(row)+(row.section?' · Excel Study':'')),
    el('p',row.identity_bound?'Original Google identity verified':'Waiting for approved Google sign-in','muted'),
    el('p','Last successful verified sign-in: '+time(row.last_sign_in_at),'muted'));
   if(row.status==='pending'){
    card.append(el('p','Approval expires: '+time(row.approval_expires),'muted'));
    card.append(el('p','Approval: '+row.approval_state,'muted'));
    if(row.approval_state==='verified'){card.append(el('p','Google identity is verified. Register the learner before granting study sections.','ea-next-step'),button('Register suspended learner',()=>act('Register '+row.email+' as suspended with no study access?',()=>api.complete(row))));}
    else if(row.approval_state==='pending')card.append(el('p',emailOnly?'Ask the learner to sign in with this exact email before approval expires, then reload saved access.':'Ask the learner to sign in with this exact email during the registration window, then reload saved access.','ea-next-step'));
    if(row.approval_state!=='withdrawn')card.append(button('Withdraw approval',()=>act('Withdraw approval for '+row.email+'?',()=>api.review(row,'withdraw')),'secondary'));
    if(['withdrawn','expired'].includes(row.approval_state))card.append(button('Renew for 24 hours',()=>act('Renew approval for '+row.email+'? A new verified sign-in is required.',()=>api.review(row,'renew')),'secondary'));
   }else if(row.status==='active'||row.status==='suspended'){
    const actions=el('div',undefined,'profile-toolbar');
    if(sectionPermissions){
     const group=el('fieldset',undefined,'permissions');group.append(el('legend','Approved Excel sections'));
     const checks=sectionNames.map((name,i)=>{const label=el('label',undefined,'leaf'),check=el('input');check.type='checkbox';check.checked=!!(row.section_mask&(1<<i));label.append(check,el('span',name));group.append(label);return check;});
     const selected=el('p',undefined,'ea-selection-count');selected.setAttribute('aria-live','polite');
     const updateCount=()=>{selected.textContent=checks.filter(c=>c.checked).length+' of 7 sections selected (not saved until you activate).';};
     for(const check of checks)check.addEventListener('change',updateCount);
     const bulk=el('div',undefined,'ea-bulk-actions');bulk.append(button('Select all',()=>{for(const check of checks)check.checked=true;updateCount();},'secondary'),button('Clear selection',()=>{for(const check of checks)check.checked=false;updateCount();},'secondary'));
     updateCount();card.append(bulk,group,selected);
     actions.append(button('Save selected sections & activate',()=>{const mask=checks.reduce((m,c,i)=>m|(c.checked?1<<i:0),0);if(!mask){notice.textContent='Select at least one section, or suspend access.';return;}
      act('Activate the selected Excel sections for '+row.email+'?',()=>api.saveSections(row,'active',mask));}));
    }else actions.append(button('Grant Excel Study (all seven sections)',()=>act('Activate all seven reviewed Excel sections for '+row.email+'?',()=>api.save(row,'active','office.excel'))));
    const disable=status=>sectionPermissions?api.saveSections(row,status,0):api.save(row,status,null);
    actions.append(button('Suspend access',()=>act('Suspend '+row.email+' and invalidate their current learner session?',()=>disable('suspended')),'secondary'),
     button('Revoke access',()=>act('Revoke '+row.email+'? '+(emailOnly?'Fresh approval and verified Google sign-in will be required for future access.':'Revocation is permanent under the current policy.')+' Delivered files cannot be recalled.',()=>disable('revoked')),'secondary ea-danger'));
    card.append(actions);
   }else if(emailOnly){card.append(el('p','Revoked. No study access remains. Fresh approval requires the same verified Google identity and a new sign-in.','muted'),button('Prepare fresh approval',()=>act('Prepare a new 24-hour approval for '+row.email+'? The same original Google identity must sign in again. No study access is granted.',()=>api.review(row,'reapprove'))));}
   else card.append(el('p','Revoked. The current registration service does not permit reapproval. No study access remains.','muted'));
   entry.append(summary,card);entries.push({row,entry});directory.append(entry);
  }
  function applyFilters(){let visible=0;const q=search.value.trim().toLowerCase();for(const {row,entry} of entries){const show=(filter.value==='all'||filter.value===row.status)&&row.email.includes(q);entry.hidden=!show;if(show)visible++;}matches.textContent=visible+' of '+entries.length+' learners';empty.hidden=visible!==0;}
  const empty=el('p','No learners match this view.','ea-empty');directory.append(empty);search.addEventListener('input',applyFilters);filter.addEventListener('change',applyFilters);applyFilters();
  const overview=el('section',undefined,'panel ea-overview');overview.append(el('p','COMMONPLACE · LEARNING MANAGEMENT','eyebrow'),el('h2','Manage Excel Study'),el('p','Review learner access and prepare learning content in one workspace.','muted'));
  const stats=el('div',undefined,'ea-stats');
  for(const [title,status] of [['Active learners','active'],['Pending approval','pending'],['Suspended','suspended'],['Revoked','revoked']]){const metric=el('div',undefined,'ea-stat');metric.append(el('strong',String(data.members.filter(row=>row.status===status).length)),el('span',title));stats.append(metric);}overview.append(stats);
  const areas=el('div',undefined,'ea-area-grid');
  for(const [title,description,target] of [['Learners','Review identities, section permissions and account lifecycle.','learners'],['Registration & settings',emailOnly?'Approve, withdraw or renew individual email invitations.':'Approve email addresses and manage the current signup window.','registration'],['Learning packages','Professional profiles and individual content assignments.'],['Workbooks','Upload, generate, publish and version Excel files.'],['Lessons','Manage study explanations and business examples.'],['Assessments','Manage guided practice, assignments and quiz questions.'],['Performance','Review learner progress and assessment history.'],['Offline packages','Manage authorized downloads and updates.']]){
   const area=target?button('',()=>showView(target),'ea-area ea-area-action'):el('article',undefined,'ea-area ea-area-planned');area.append(el('strong',title),el('span',description),el('span',target?'Open workspace':'Planned · Not available yet','ea-area-status'));areas.append(area);
  }overview.append(areas);
  const nav=el('nav',undefined,'ea-workspace-nav');nav.setAttribute('aria-label','Admin Studio workspace');const views={overview,learners:people,registration:enrollment};const tabs={};
  for(const [key,title] of [['overview','Overview'],['learners','Learners'],['registration','Registration & settings']]){tabs[key]=button(title,()=>showView(key),'secondary');nav.append(tabs[key]);}
  function showView(key){if(!Object.hasOwn(views,key))return;view=key;for(const k of Object.keys(views)){views[k].hidden=k!==key;if(k===key)tabs[k].setAttribute('aria-current','page');else tabs[k].removeAttribute('aria-current');}}
  content.replaceChildren(nav,overview,people,enrollment);showView(view);
 }
 const hide=()=>clear('Administrator view locked. Reload to verify access.');
 const visibility=()=>{if(document.visibilityState==='hidden')hide();else void load();};
 const pageShow=()=>{if(!ready&&!busy)void load();};
 const timer=setInterval(async()=>{if(disposed||!ready||busy||document.visibilityState==='hidden')return;
  const current=epoch;
  try{await api.verify();}catch{if(!disposed&&current===epoch)hide();}
 },30000);
 window.addEventListener('offline',hide);window.addEventListener('pagehide',hide);window.addEventListener('pageshow',pageShow);
 document.addEventListener('visibilitychange',visibility);
 void load();
 return ()=>{disposed=true;epoch++;clearInterval(timer);api.dispose();window.removeEventListener('offline',hide);
  window.removeEventListener('pagehide',hide);window.removeEventListener('pageshow',pageShow);
  document.removeEventListener('visibilitychange',visibility);root.replaceChildren();root.classList.remove('ea-admin-workspace');};
}
// Only the separately protected Excel administrator document supplies this
// exact root and session-derived context. The owner application is unaffected.
if(typeof document!=='undefined'){
 const root=document.getElementById('restricted-excel-admin');
 if(root){
  try{mountRestrictedExcelAdmin(root,createRestrictedAdminAPI({context:document.querySelector('meta[name="cp-ea-admin-context"]')?.content}),{sectionPermissions:document.querySelector('meta[name="cp-ea-section-permissions"]')?.content==='seven'});}
  catch{root.textContent='Administrator access unavailable. Reopen Account.';}
 }
}
