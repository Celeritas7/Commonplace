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
const defaultPackage='00000000-0000-4000-8000-000000000001';
const scenarioTitles={'general-office':'General office','jp-ph-trade':'Japan–Philippines second-hand trading','ph-customer-quote':'Philippines customer quotation','mechanical-engineering':'Mechanical engineering','monthly-expenses':'Finance and expenses'};
const validText=(x,max,empty=false)=>typeof x==='string'&&x.length<=max&&(empty||x.trim().length>0)&&x===x.trim()&&!/[\u0000-\u001f\u007f]/.test(x);
const validTemplates=t=>Array.isArray(t)&&t.length===7&&t.every(x=>Object.hasOwn(scenarioTitles,x));
const packageVersion=p=>object(p,['id','version','title','description','templates'])&&typeof p.id==='string'&&uuid.test(p.id)&&revision(p.version)&&validText(p.title,100)&&validText(p.description,300,true)&&validTemplates(p.templates);
const packageKey=p=>p.id+'@'+p.version;
export function validatePackageSnapshot(x){
 if(!object(x,['versions','assignments'])||!Array.isArray(x.versions)||x.versions.length>200||!x.versions.every(packageVersion)||!Array.isArray(x.assignments))throw Error('Invalid learning package readback.');
 const keys=new Set(x.versions.map(packageKey));
 if(keys.size!==x.versions.length||!keys.has(defaultPackage+'@1')||
  !x.assignments.every(a=>object(a,['id','packageId','version'])&&typeof a.id==='string'&&uuid.test(a.id)&&typeof a.packageId==='string'&&uuid.test(a.packageId)&&revision(a.version)&&keys.has(a.packageId+'@'+a.version))||
  new Set(x.assignments.map(a=>a.id)).size!==x.assignments.length)throw Error('Invalid learning package assignment.');
 return x;
}
const member=m=>object(m,['id','email','status','revision','section','identity_bound','last_sign_in_at','approval_expires','section_mask','approval_state'])&&
 uuid.test(m.id)&&email(m.email)&&statuses.includes(m.status)&&revision(m.revision)&&
 (m.section===null||m.section==='office.excel'&&m.status==='active')&&
 typeof m.identity_bound==='boolean'&&(m.status==='pending'||m.identity_bound)&&
 (m.last_sign_in_at===null||date(m.last_sign_in_at))&&date(m.approval_expires)&&
 Number.isInteger(m.section_mask)&&m.section_mask>=0&&m.section_mask<=127&&
 (m.section_mask===0)===(m.section===null)&&['pending','verified','withdrawn','expired','registered'].includes(m.approval_state)&&
 (m.status==='pending')===(m.approval_state!=='registered');
const accessStates=['granted','active','suspended','expired','revoked'];
const policyRow=p=>object(p,['id','displayName','mask','expiresAt','firstSignIn','firstKnown','state'])&&
 typeof p.id==='string'&&uuid.test(p.id)&&validText(p.displayName,100,true)&&Number.isInteger(p.mask)&&p.mask>=0&&p.mask<=127&&
 (p.expiresAt===null||date(p.expiresAt))&&(p.firstSignIn===null||date(p.firstSignIn))&&typeof p.firstKnown==='boolean'&&
 (p.firstKnown||p.firstSignIn===null)&&accessStates.includes(p.state)&&(!['granted','active','expired'].includes(p.state)||p.mask>0);
export function validateStudioSnapshot(x){
 const legacy=object(x,['window_open','open_until','members']);
 const emailOnly=object(x,['window_open','open_until','members','registration_mode'])&&x.registration_mode==='email-approval'&&x.window_open===false&&x.open_until===null;
 const simplified=object(x,['window_open','open_until','members','registration_mode','access'])&&x.registration_mode==='preauthorized'&&x.window_open===false&&x.open_until===null;
 if((!legacy&&!emailOnly&&!simplified)||typeof x.window_open!=='boolean'||
  !(x.open_until===null||date(x.open_until))||x.window_open&&x.open_until===null||
  !Array.isArray(x.members)||!x.members.every(member)||
  new Set(x.members.map(m=>m.id)).size!==x.members.length||
  new Set(x.members.map(m=>m.email)).size!==x.members.length||
  simplified&&(!Array.isArray(x.access)||!x.access.every(policyRow)||new Set(x.access.map(p=>p.id)).size!==x.access.length||
   !x.access.every(p=>x.members.some(m=>m.id===p.id&&(p.state!=='active'||m.status==='active'&&m.section_mask===p.mask)&&(p.state!=='granted'||m.status==='pending')))))throw Error('Invalid administrator readback.');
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
 async function workbookFile(path,method,file,expected){
  if(disposed||!online())throw Error('Administrator access unavailable.');
  const options={method,credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(30000),headers:{'X-CP-Admin-Context':context}};
  if(method==='POST'){
   options.headers['Content-Type']='application/octet-stream';
   options.headers['X-CP-Filename']=file.name;
   options.headers['X-CP-Workbook-Revision']=String(expected);
   options.body=file;
  }
  const response=await transport(path,options);
  if(disposed||!response.ok||response.redirected)throw Error('Workbook operation not confirmed. Reload before retrying.');
  if(method==='POST'){const result=await response.json();if(disposed||result?.state!=='ok')throw Error('Upload not confirmed.');return result.value;}
  const blob=await response.blob();
  if(disposed||blob.size!==file.bytes||blob.size>2*1024*1024||response.headers.get('content-disposition')!=='attachment; filename="'+file.filename+'"')throw Error('Workbook preview unavailable.');
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('');
  if(disposed||digest!==file.sha256)throw Error('Workbook preview integrity check failed.');
  return blob;
 }
 return Object.freeze({
  adminPerformance:(memberId,query)=>request('/admin/performance','POST',{memberId,query}),
  adminOriginalLearning:(memberId,query)=>request('/admin/original-learning','POST',{memberId,query}),
  imageSnapshot:()=>request('/admin/content/images'),
  imageUpload:async(v,file,alt,caption)=>{
   if(!file||file.size<1||file.size>1048576||!/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,119}\.(png|jpg|jpeg)$/.test(file.name))throw Error('Invalid image file.');
   const bytes=new Uint8Array(await file.arrayBuffer());if(disposed||!online()||bytes.length!==file.size)throw Error('Image unavailable.');
   let raw='';for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
   return request('/admin/content/images/upload','POST',{id:crypto.randomUUID(),contentId:v.id,version:v.version,expected:v.revision,filename:file.name,alt,caption,data:btoa(raw)});
  },
  imageRetire:(v,i)=>request('/admin/content/images/retire','POST',{id:i.id,contentId:v.id,version:v.version,expected:v.revision}),
  imagePreview:async i=>{
   if(disposed||!online())throw Error('Image unavailable.');
   const r=await transport('/admin/content/images/file/'+i.id,{method:'GET',credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(30000),headers:{'X-CP-Admin-Context':context}});
   if(disposed||!r.ok||r.redirected||r.headers.get('content-type')!==i.mime||r.headers.get('content-disposition')!=='attachment; filename="'+i.filename+'"')throw Error('Image preview unavailable.');
   const blob=await r.blob();
   if(disposed||blob.size!==i.bytes||blob.size>1048576)throw Error('Image preview size mismatch.');
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('');
   if(disposed||digest!==i.sha256)throw Error('Image preview integrity mismatch.');
   return blob;
  },
  contentSnapshot:()=>request('/admin/content'),
  saveContent:d=>request('/admin/content/save','POST',d),
  transitionContent:d=>request('/admin/content/transition','POST',d),
  submissionSnapshot:()=>request('/admin/workbooks/submissions'),
  submissionReview:q=>request('/admin/workbooks/submissions/review','POST',q),
  submissionDownload:v=>workbookFile('/admin/workbooks/submissions/file/'+v.id,'GET',{filename:v.filename,bytes:v.bytes,sha256:v.sha256}),
  workbookSnapshot:()=>request('/admin/workbooks'),
  workbookAction:d=>request('/admin/workbooks/action','POST',d),
  workbookUpload:(v,kind,file,expected)=>workbookFile('/admin/workbooks/upload/'+v.id+'/'+v.version+'/'+kind,'POST',file,expected),
  workbookPreview:(v,kind)=>workbookFile('/admin/workbooks/file/'+v.id+'/'+v.version+'/'+kind,'GET',v.files[kind]),
  snapshot:async()=>{const result=validateStudioSnapshot(await request('/admin/studio/snapshot'));registrationMode=result.registration_mode??'legacy-window';return result;},
  manageAccess:async q=>{
   if(registrationMode!=='preauthorized'||!q||!['save','disable'].includes(q.op))throw Error('Simplified access is unavailable.');
   const r=await request('/admin/learner-access','POST',q);
   if(!object(r,['id','revision'])||typeof r.id!=='string'||!uuid.test(r.id)||r.revision!==q.revision+1||q.id!==null&&r.id!==q.id)throw Error('Unconfirmed learner access.');
   return r;
  },
  accessHistory:async id=>{
   if(registrationMode!=='preauthorized'||typeof id!=='string'||!uuid.test(id))throw Error('History is unavailable.');
   const h=await request('/admin/learner-access/history','POST',{id});
   if(!Array.isArray(h)||h.length>100||h.some(v=>!object(v,['action','revision','recordedAt','details'])||typeof v.action!=='string'||!revision(v.revision)||!date(v.recordedAt)||v.details!==null&&(typeof v.details!=='object'||Array.isArray(v.details))))throw Error('Invalid access history.');
   return h;
  },
  verify:async()=>{if(await request('/admin/studio/check')!==true)throw Error('Administrator access unavailable.');},
  packageSnapshot:async()=>validatePackageSnapshot(await request('/admin/packages')),
  publishPackage:async d=>{
   if(!object(d,['id','expected','title','description','templates'])||!(d.id===''&&d.expected===0||typeof d.id==='string'&&uuid.test(d.id)&&revision(d.expected))||!validText(d.title,100)||!validText(d.description,300,true)||!validTemplates(d.templates))throw Error('Invalid package.');
   const p=await request('/admin/packages/publish','POST',d);
   if(!packageVersion(p)||p.version!==d.expected+1||(d.id!==''&&p.id!==d.id)||p.title!==d.title||p.description!==d.description||JSON.stringify(p.templates)!==JSON.stringify(d.templates))throw Error('Unconfirmed package publication.');
   return p;
  },
  assignPackage:async(row,p)=>{
   if(!member(row)||!['active','suspended'].includes(row.status)||!packageVersion(p))throw Error('Invalid learning package assignment.');
   if(await request('/admin/packages/assign','POST',{id:row.id,revision:row.revision,packageId:p.id,version:p.version})!==row.revision+1)throw Error('Unconfirmed package assignment.');
  },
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
export function mountRestrictedExcelAdmin(root,api,{confirm=message=>window.confirm(message),sectionPermissions=false,packagesEnabled=false,workbooksEnabled=false,contentEnabled=false,performanceEnabled=false,submissionsEnabled=false,imagesEnabled=false,originalLearningEnabled=false}={}){
 let epoch=0,busy=false,disposed=false,ready=false,view='overview';
 root.classList.add('ea-admin-workspace');
 const notice=el('p','Verifying administrator access…','notice');notice.setAttribute('role','status');
 const content=el('div'),reload=button('Reload saved access',()=>void load(),'secondary');
 const sessionTools=el('div',undefined,'ea-session-tools');sessionTools.append(reload,notice);
 root.replaceChildren(sessionTools,content);
 function clear(message){epoch++;busy=false;ready=false;content.replaceChildren();reload.disabled=false;notice.textContent=message;}
 function controls(disabled){reload.disabled=disabled;for(const n of content.querySelectorAll('button,input,select,textarea'))n.disabled=disabled;}
 async function load(mutation){
  if(disposed||busy||document.visibilityState==='hidden')return;
  const current=++epoch;busy=true;ready=false;controls(true);content.replaceChildren();
  notice.textContent=mutation?'Saving and checking readback…':'Verifying administrator access…';
  try{
   if(mutation)await mutation();
   if(disposed||current!==epoch)return;
   const snapshot=await api.snapshot();
   if(disposed||current!==epoch)return;
   const packages=packagesEnabled?await api.packageSnapshot():null;
   if(disposed||current!==epoch)return;
   const workbooks=workbooksEnabled?await api.workbookSnapshot():null;
   if(disposed||current!==epoch)return;
   const submissions=submissionsEnabled?await api.submissionSnapshot():null;
   if(disposed||current!==epoch)return;
   const contentCatalog=contentEnabled?await api.contentSnapshot():null;
   if(disposed||current!==epoch)return;
   const imageCatalog=imagesEnabled?await api.imageSnapshot():null;
   if(disposed||current!==epoch)return;
   render(snapshot,packages,workbooks,contentCatalog,submissions,imageCatalog);ready=true;notice.textContent=mutation?'Saved. Current access verified.':'Administrator access verified.';
  }catch{if(!disposed&&current===epoch)clear('Access or save could not be confirmed. Reload saved access before retrying; do not repeat a mutation blindly.');}
  finally{if(!disposed&&current===epoch){busy=false;controls(false);}}
 }
 function act(message,mutation){if(!busy&&ready&&confirm(message))void load(mutation);}
 function render(data,catalog,workbooks,contentCatalog,submissions,imageCatalog){
  const packages=catalog?.versions??[],assignments=new Map((catalog?.assignments??[]).map(a=>[a.id,a]));
  const versionMap=new Map(packages.map(p=>[packageKey(p),p]));
  const latest=[...packages].filter(p=>!packages.some(q=>q.id===p.id&&q.version>p.version));
  const assigned=row=>{const a=assignments.get(row.id);return versionMap.get(a?a.packageId+'@'+a.version:defaultPackage+'@1');};
  const emailOnly=data.registration_mode==='email-approval',simplified=data.registration_mode==='preauthorized';
  if(simplified&&!catalog)throw Error('Simplified access requires the package catalog.');
  const policies=new Map((data.access??[]).map(p=>[p.id,p]));
  const accessState=row=>policies.get(row.id)?.state??(row.status==='pending'?'review':row.status);
  const stateLabel={granted:'Access granted — Not yet signed in',active:'Active',suspended:'Suspended',expired:'Expired',revoked:'Revoked',review:'Legacy approval — review required'};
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
    if(catalog){
     const assignment=el('section',undefined,'ea-package-assignment'),current=assigned(row);
     assignment.append(el('h3','Professional learning package'),el('p','Current: '+current.title+' · v'+current.version+(assignments.has(row.id)?'':' (default)'),'muted'));
     const label=el('label','Assigned package version'),choice=el('select');
     for(const p of packages){const option=el('option',p.title+' · v'+p.version);option.value=packageKey(p);choice.append(option);}choice.value=packageKey(current);label.append(choice);
     assignment.append(label,button('Save learning package',()=>{const p=versionMap.get(choice.value);if(!p)return;act('Assign '+p.title+' v'+p.version+' to '+row.email+'? Section access is unchanged; the learner must sign in again.',()=>api.assignPackage(row,p));},'secondary'));
     card.append(assignment);
    }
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
  if(simplified){
   const link=new URL('/account',window.location.origin).href;
   const copyLink=()=>{const field=el('input');field.value=link;field.readOnly=true;field.setAttribute('aria-label','Learner login link');
    const wrapper=el('div',undefined,'ea-settings-block');wrapper.append(field,button('Copy learner login link',async()=>{
     try{await navigator.clipboard.writeText(link);notice.textContent='Learner login link copied.';}catch{field.focus();field.select();notice.textContent='Select and copy the displayed learner login link.';}
    },'secondary'));return wrapper;};
   function accessForm(row){
    const policy=row?policies.get(row.id):null,form=el('form',undefined,'ea-package-editor');
    const field=(title,type)=>{const label=el('label',title),input=el(type==='select'?'select':'input');if(type!=='select')input.type=type;label.append(input);form.append(label);return input;};
    const mailbox=field('Google email address','email');mailbox.required=true;mailbox.maxLength=254;mailbox.value=row?.email??'';if(row)mailbox.readOnly=true;
    const display=field('Display name (optional)','text');display.maxLength=100;display.value=policy?.displayName??'';
    const sections=el('fieldset',undefined,'ea-settings-block');sections.append(el('legend','Permitted Excel sections'));
    const checks=sectionNames.map((title,i)=>{const l=el('label'),c=el('input');c.type='checkbox';c.checked=Boolean((policy?.mask??row?.section_mask??0)&(1<<i));l.append(c,document.createTextNode(' '+(i+1)+'. '+title));sections.append(l);return c;});
    const bulk=el('div',undefined,'ea-bulk-actions');bulk.append(button('Select all',()=>checks.forEach(c=>c.checked=true),'secondary'),button('Clear selection',()=>checks.forEach(c=>c.checked=false),'secondary'));sections.append(bulk);form.append(sections);
    const choice=field('Professional learning package','select');for(const p of packages){const o=el('option',p.title+' · v'+p.version);o.value=packageKey(p);choice.append(o);}choice.value=packageKey(row?assigned(row):versionMap.get(defaultPackage+'@1'));
    const duration=field('Access duration','select');for(const [value,title] of [['indefinite','Until suspended or revoked'],['custom','Custom expiration date and time']]){const o=el('option',title);o.value=value;duration.append(o);}duration.value=policy?.expiresAt?'custom':'indefinite';
    const expiration=field('Expiration (device local time)','datetime-local');
    const localTime=x=>{const d=new Date(x),offset=d.getTimezoneOffset();return new Date(d.getTime()-offset*60000).toISOString().slice(0,16);};
    if(policy?.expiresAt)expiration.value=localTime(policy.expiresAt);
    const oldLocal=expiration.value,updateDuration=()=>{expiration.parentElement.hidden=duration.value!=='custom';expiration.required=duration.value==='custom';};duration.addEventListener('change',updateDuration);updateDuration();
    const state=row?accessState(row):null;
    const submit=el('button',!row?'Grant access':state==='revoked'?'Grant fresh access':state==='suspended'?'Restore access':state==='review'?'Grant access':state==='expired'?'Renew access':'Save access');submit.type='submit';form.append(submit);
    form.addEventListener('submit',event=>{
     event.preventDefault();const emailValue=mailbox.value.trim().toLowerCase(),name=display.value.trim(),mask=checks.reduce((m,c,i)=>m|(c.checked?1<<i:0),0),pkg=versionMap.get(choice.value);
     let expiresAt=null;
     if(duration.value==='custom'){const t=Date.parse(expiration.value);if(!Number.isFinite(t)||t<=Date.now()){notice.textContent='Choose a future expiration date and time.';return;}expiresAt=policy?.expiresAt&&expiration.value===oldLocal?new Date(policy.expiresAt).toISOString():new Date(t).toISOString();}
     if(!email(emailValue)||!validText(name,100,true)||!mask||!pkg){notice.textContent='Enter a Google email and select at least one section and a package.';return;}
     const q={op:'save',id:row?.id??null,revision:row?.revision??0,email:emailValue,displayName:name,mask,packageId:pkg.id,version:pkg.version,expiresAt};
     act((row?'Save access for ':'Grant access to ')+emailValue+'? Only the selected sections and package will be available. The learner may need to sign in again.',()=>api.manageAccess(q));
    });
    return form;
   }
   enrollment.replaceChildren(el('h2','Add learner'),el('p','Enter an approved Google email, select sections and a professional package, and grant access. The learner can sign in whenever convenient. No signup window or second approval.','muted'),accessForm(null),copyLink());
   people.replaceChildren(el('h2','Learners'),el('p','Select a learner to edit access. All changes require confirmation and invalidate their current learner session.','muted'),button('Add learner',()=>showView('registration')),copyLink());
   const searchLabel=el('label','Find learner'),search=el('input');search.type='search';search.placeholder='Search email or name';searchLabel.append(search);
   const statusLabel=el('label','Account status'),status=el('select');for(const [v,t] of [['all','All accounts'],...Object.entries(stateLabel)]){const o=el('option',t);o.value=v;status.append(o);}statusLabel.append(status);
   const filterBar=el('div',undefined,'ea-filters');filterBar.append(searchLabel,statusLabel);people.append(filterBar);
   const result=el('p',undefined,'muted'),directory=el('div',undefined,'ea-directory'),cards=[];people.append(result,directory);
   for(const row of data.members){
    const p=policies.get(row.id),state=accessState(row),entry=el('details',undefined,'ea-package-item'),summary=el('summary',(p?.displayName?p.displayName+' · ':'')+row.email+' · '+stateLabel[state]),detail=el('div',undefined,'ea-package-detail');
    detail.append(el('p','First successful sign-in: '+(p?.firstSignIn?time(p.firstSignIn):p?.firstKnown?'Not yet recorded':'Not recorded in the previous system'),'muted'),
     el('p','Last recorded sign-in: '+time(row.last_sign_in_at),'muted'),el('p','Access expiration: '+(p?.expiresAt?time(p.expiresAt):state==='review'?'Requires explicit grant':'No expiration'),'muted'),accessForm(row));
    if(state==='review')detail.append(el('p','This earlier approval has not been automatically granted study access. Review and explicitly select the intended sections and package.','access-preview'));
    const actions=el('div',undefined,'profile-toolbar');
    if(!['suspended','revoked'].includes(state))actions.append(button('Suspend access',()=>act('Suspend '+row.email+'?',()=>api.manageAccess({op:'disable',id:row.id,revision:row.revision,state:'suspended'})),'secondary'));
    if(state!=='revoked')actions.append(button('Revoke access',()=>act('Revoke '+row.email+'? Previously downloaded files cannot be recalled.',()=>api.manageAccess({op:'disable',id:row.id,revision:row.revision,state:'revoked'})),'secondary ea-danger'));
    const history=el('div',undefined,'ea-package-detail');actions.append(button('View access history',async()=>{
     if(busy||!ready)return;const current=epoch;history.textContent='Loading access history…';
     try{const records=await api.accessHistory(row.id);if(current!==epoch||!history.isConnected||!ready)return;history.replaceChildren(el('p','Latest 100 access events · earlier records remain retained','muted'));
      for(const record of records){const d=record.details;history.append(el('p',time(record.recordedAt)+' · '+record.action.replaceAll('_',' ')+' · revision '+record.revision+(d?' · '+d.state+' · '+countSections(d.mask)+' sections · '+(versionMap.get(d.packageId+'@'+d.version)?.title??'Retained package')+' v'+d.version+' · '+(d.expiresAt?time(d.expiresAt):'No expiration'):'')));}
      if(!records.length)history.append(el('p','No recorded access events.'));
     }catch{if(current===epoch&&history.isConnected)history.textContent='History could not be verified. Reload saved access.';}
    },'secondary'));detail.append(actions,history);entry.append(summary,detail);directory.append(entry);cards.push({entry,row,state,p});
   }
   const apply=()=>{let n=0;const q=search.value.trim().toLowerCase();for(const c of cards){const show=(status.value==='all'||status.value===c.state)&&(c.row.email+' '+(c.p?.displayName??'')).toLowerCase().includes(q);c.entry.hidden=!show;if(show)n++;}result.textContent=n+' of '+cards.length+' learners';};
   search.addEventListener('input',apply);status.addEventListener('change',apply);apply();
  }
  const library=el('section',undefined,'panel ea-packages');
  if(catalog){
   library.append(el('h2','Learning packages'),el('p','Create a professional package using the five reviewed example templates. Publish changes as new versions. Existing learner assignments remain on their selected version until you change them.','muted'));
   const catalogList=el('div',undefined,'ea-package-list'),editor=el('form',undefined,'ea-package-editor');
   let editing=null;
   const formHeading=el('h3','Create learning package'),titleLabel=el('label','Package name'),title=el('input'),descLabel=el('label','Description'),description=el('textarea');
   title.required=true;title.maxLength=100;description.maxLength=300;description.rows=2;titleLabel.append(title);descLabel.append(description);
   const defaultLabel=el('label','Apply a reviewed context to all seven sections'),all=el('select');
   const options=select=>{for(const [id,label] of Object.entries(scenarioTitles)){const option=el('option',label);option.value=id;select.append(option);}};
   options(all);defaultLabel.append(all);
   const grid=el('div',undefined,'ea-template-grid');
   const selects=sectionNames.map((name,i)=>{const label=el('label','Section '+(i+1)+' · '+name),select=el('select');options(select);label.append(select);grid.append(label);return select;});
   const bulk=button('Apply context to every section',()=>{for(const select of selects)select.value=all.value;},'secondary');
   const message=el('p','Choose a template for each section. Your learners cannot change the assigned context.','muted');
   const publish=el('button','Publish package version');publish.type='submit';
   const fresh=button('New learning package',()=>edit(null),'secondary');
   editor.append(formHeading,titleLabel,descLabel,defaultLabel,bulk,message,grid,publish,fresh);
   function edit(p){editing=p;formHeading.textContent=p?'Create new version of '+p.title:'Create learning package';title.value=p?.title??'';description.value=p?.description??'';const templates=p?.templates??sectionNames.map(()=> 'general-office');selects.forEach((s,i)=>s.value=templates[i]);all.value=templates[0];}
   editor.addEventListener('submit',event=>{
    event.preventDefault();const d={id:editing?.id??'',expected:editing?.version??0,title:title.value.trim(),description:description.value.trim(),templates:selects.map(s=>s.value)};
    if(!validText(d.title,100)||!validText(d.description,300,true)||!validTemplates(d.templates)){notice.textContent='Enter a valid package name and description.';return;}
    act('Publish '+d.title+' version '+(d.expected+1)+'? Existing assignments will not change.',()=>api.publishPackage(d));
   });
   for(const p of latest){const entry=el('details',undefined,'ea-package-item'),summary=el('summary',p.title+' · v'+p.version),detail=el('div',undefined,'ea-package-detail');detail.append(el('p',p.description||'No description','muted'));
    const history=packages.filter(q=>q.id===p.id).sort((a,b)=>b.version-a.version);
    for(const v of history){const n=data.members.filter(row=>assigned(row)?.id===v.id&&assigned(row)?.version===v.version&&['active','suspended'].includes(row.status)).length;detail.append(el('p','Version '+v.version+' · '+n+' registered learner(s) · '+v.templates.map((t,i)=>(i+1)+': '+scenarioTitles[t]).join(' / '),'muted'));}
    detail.append(button('Create next version',()=>{edit(p);editor.scrollIntoView({block:'start'});},'secondary'));entry.append(summary,detail);catalogList.append(entry);
   }
   library.append(catalogList,editor);edit(null);
  }
  const workbookPanel=el('section',undefined,'panel ea-packages ea-workbook-manager');
  if(workbooks){
   const {revision:expected,versions,assignments:workbookAssignments,lessons,families}=workbooks;
   if(!Number.isSafeInteger(expected)||!Array.isArray(versions)||!Array.isArray(workbookAssignments)||!Array.isArray(lessons)||lessons.length!==7||!Array.isArray(families))throw Error('Invalid workbook catalog.');
   workbookPanel.append(el('h2','Workbook Manager'),el('p','Create independent exercises or retain previous revisions. Publish a reviewed practice workbook, then select exactly which learners receive it. Solutions require a separate release.','muted'),
    el('p','Workbook storage: '+Math.ceil(workbooks.usedBytes/1024)+' KB of '+Math.floor(workbooks.limitBytes/1024/1024)+' MiB · '+Math.floor(workbooks.fileLimit/1024/1024)+' MiB per XLSX','access-preview'));
   const editor=el('form',undefined,'ea-package-editor'),heading=el('h3','New independent workbook');
   const field=(label,tag,max)=>{const wrap=el('label',label),node=el(tag);if(max)node.maxLength=max;wrap.append(node);editor.append(wrap);return node;};
   editor.append(heading);
   const title=field('Workbook name','input',100),description=field('Description','textarea',300),instructions=field('Instructions','textarea',1000);
   title.required=true;description.rows=2;instructions.rows=3;
   const section=field('Excel section','select'),lesson=field('Lesson (optional)','select'),pkg=field('Professional package version','select');
   const option=(node,value,label)=>{const o=el('option',label);o.value=String(value);node.append(o);};
   sectionNames.forEach((name,i)=>option(section,i+1,'Section '+(i+1)+' · '+name));
   for(const p of packages)option(pkg,packageKey(p),p.title+' · v'+p.version);
   function fillLessons(value=''){lesson.replaceChildren();option(lesson,'','Entire section');for(const file of lessons[Number(section.value)-1]??[])option(lesson,file,file.replace(/\.html$/,'').replaceAll('_',' '));lesson.value=value;}
   section.addEventListener('change',()=>fillLessons());
   let editing=null,newRevision=false;
   const save=el('button','Save draft');save.type='submit';
   function edit(v,revisionMode=false){
    editing=v;newRevision=revisionMode;heading.textContent=!v?'New independent workbook':revisionMode?'New revision of '+v.title:'Edit draft · '+v.title;
    title.value=v?.title??'';description.value=v?.description??'';instructions.value=v?.instructions??'';
    section.value=String(v?.section??1);fillLessons(v?.lesson??'');if(v)pkg.value=v.packageId+'@'+v.packageVersion;else pkg.value=defaultPackage+'@1';
    // The server also enforces identity/lesson continuity. Disabled fields may
    // be reset by the shared busy controls, so never trust the DOM restriction.
    section.disabled=lesson.disabled=!!v;
   }
   editor.append(save,button('New independent workbook',()=>edit(null),'secondary'));
   editor.addEventListener('submit',event=>{
    event.preventDefault();const p=versionMap.get(pkg.value);if(!p||!title.value.trim())return;
    const d={op:editing&&!newRevision?'edit':'create',expected,id:editing?.id??'',version:editing?.version??0,
     title:title.value.trim(),description:description.value.trim(),instructions:instructions.value.trim(),section:editing?.section??Number(section.value),lesson:editing?.lesson??lesson.value,
     packageId:p.id,packageVersion:p.version};
    act('Save this workbook as a draft?',()=>api.workbookAction(d));
   });
   const history=el('div',undefined,'ea-package-list');
   function mutation(v,op,extra={}){act(op[0].toUpperCase()+op.slice(1)+' '+v.title+' v'+v.version+'?',()=>api.workbookAction({op,expected,id:v.id,version:v.version,...extra}));}
   async function preview(v,kind){
    const current=epoch;
    try{
     const blob=await api.workbookPreview(v,kind);
     if(disposed||current!==epoch||!ready||document.visibilityState==='hidden')return;
     const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=v.files[kind].filename;document.body.append(a);
     try{a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
    }catch{if(current===epoch)notice.textContent='Workbook preview unavailable. Reload and verify access.';}
   }
   for(const v of [...versions].sort((a,b)=>a.title.localeCompare(b.title)||b.version-a.version)){
    const card=el('details',undefined,'ea-package-item'),summary=el('summary',v.title+' · v'+v.version+' · '+v.status),detail=el('div',undefined,'ea-package-detail');
    detail.append(el('p','Section '+v.section+' · '+(v.lesson||'Entire section')+' · '+(versionMap.get(v.packageId+'@'+v.packageVersion)?.title??'Unavailable package')+' v'+v.packageVersion,'muted'),el('p',v.description),el('p',v.instructions));
    for(const kind of ['practice','solution']){
     const label=el('p',kind==='practice'?'Practice workbook':'Solution workbook');
     const file=v.files[kind];detail.append(label,el('p',file?file.filename+' · '+Math.ceil(file.bytes/1024)+' KB':'No file saved','muted'));
     if(file)detail.append(button('Preview '+kind+' file',()=>void preview(v,kind),'secondary'));
     if(v.status==='draft'){
      const input=el('input');input.type='file';input.accept='.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';input.setAttribute('aria-label','Choose '+kind+' XLSX for '+v.title);
      detail.append(input,button('Upload '+kind,()=>{
       const f=input.files?.[0];if(!f||f.size<1||f.size>workbooks.fileLimit||!/\.xlsx$/.test(f.name)){notice.textContent='Choose an XLSX within the displayed size limit.';return;}
       act('Upload or replace the draft '+kind+' file?',()=>api.workbookUpload(v,kind,f,expected));
      },'secondary'));
     }
    }
    if(v.status==='draft'){
     const allowed=families.filter(f=>f.section===v.section);
     if(allowed.length){
      const label=el('label','Generate reviewed practice and solution templates'),select=el('select');
      const names={D2:'Excel basics',F1:'Formula foundations',F2:'Cell references',F3:'Business tables',F4:'Decisions and lookups',F5D1:'Summaries',F5D2:'PivotTables',F5D3:'Charts'};
      for(const f of allowed)option(select,f.id,names[f.id]??f.id);
      label.append(select);detail.append(label,button('Generate template pair',()=>mutation(v,'generate',{family:select.value}),'secondary'));
     }
     detail.append(button('Edit draft details',()=>{edit(v);editor.scrollIntoView({block:'start'});},'secondary'));
     if(v.files.practice)detail.append(button('Publish reviewed version',()=>mutation(v,'publish')));
    }
    if(v.version===Math.max(...versions.filter(q=>q.id===v.id).map(q=>q.version)))detail.append(button('Create next revision',()=>{edit(v,true);editor.scrollIntoView({block:'start'});},'secondary'));
    if(v.status==='published'){
     detail.append(button('Archive version',()=>mutation(v,'archive'),'secondary'));
     const eligible=data.members.filter(row=>{
      if(assigned(row)?.id!==v.packageId||assigned(row)?.version!==v.packageVersion)return false;
      if(!simplified)return ['active','suspended'].includes(row.status)&&(row.status==='suspended'||Boolean(row.section_mask&(1<<(v.section-1))));
      const policy=policies.get(row.id),state=accessState(row);
      if(!['active','granted','suspended'].includes(state)||policy?.expiresAt&&Date.parse(policy.expiresAt)<=Date.now())return false;
      if(!policy&&row.status!=='active')return false;
      return Boolean((policy?.mask??row.section_mask)&(1<<(v.section-1)));
     });
     if(eligible.length){
      const label=el('label','Assign this exact version to learner'),choice=el('select');
      for(const row of eligible)option(choice,row.id,row.email+(simplified?' · '+stateLabel[accessState(row)]:''));label.append(choice);
      const solLabel=el('label','Also release separate solution'),sol=el('input');sol.type='checkbox';solLabel.prepend(sol);
      detail.append(label);if(v.files.solution)detail.append(solLabel);
      detail.append(button('Save workbook assignment',()=>{const row=eligible.find(r=>r.id===choice.value);if(row)mutation(v,'assign',{memberId:row.id,memberRevision:row.revision,releaseSolution:!!v.files.solution&&sol.checked});}));
     }else detail.append(el('p','No eligible learner currently has this exact package version and section.','muted'));
    }
    if(v.status==='archived')detail.append(button('Restore published version',()=>mutation(v,'restore'),'secondary'));
    for(const a of workbookAssignments.filter(a=>a.id===v.id&&a.version===v.version)){
     const row=data.members.find(row=>row.id===a.memberId);
     if(!row)continue;
     detail.append(el('p','Assigned: '+row.email+(a.releaseSolution?' · practice + solution':' · practice only'),'muted'),
      button('Remove assignment for '+row.email,()=>mutation(v,'unassign',{memberId:row.id,memberRevision:row.revision}),'secondary'));
    }
    card.append(summary,detail);history.append(card);
   }
   workbookPanel.append(editor,history);edit(null);
   if(submissionsEnabled){
    if(!submissions||!Array.isArray(submissions.records)||submissions.records.length>100||submissions.limitBytes!==8388608||submissions.fileLimit!==2097152||submissions.maxRecords!==100||!Number.isSafeInteger(submissions.usedBytes)||submissions.usedBytes<0||submissions.usedBytes>submissions.limitBytes)throw Error('Invalid submission catalog.');
    const submissionPanel=el('section',undefined,'ea-settings-block');
    submissionPanel.append(el('h2','Learner workbook submissions'),el('p','Review completed XLSX files against the exact assigned workbook version. Manual review outcomes are separate from automatically graded quizzes. Each review is retained; a revision is a new submission.','muted'),
     el('p',submissions.records.length+' / '+submissions.maxRecords+' submissions · '+Math.ceil(submissions.usedBytes/1024)+' KB / '+Math.floor(submissions.limitBytes/1048576)+' MiB','access-preview'));
    const filterLabel=el('label','Find submission by learner or workbook'),filter=el('input');filter.type='search';filterLabel.append(filter);
    const list=el('div',undefined,'ea-package-list'),entries=[];
    submissionPanel.append(filterLabel,list);
    if(!submissions.records.length)list.append(el('p','No workbook submissions yet.','muted'));
    for(const v of submissions.records){
     if(!v||!uuid.test(v.id)||!uuid.test(v.memberId)||!uuid.test(v.workbookId)||!Number.isSafeInteger(v.version)||v.version<1||typeof v.email!=='string'||typeof v.title!=='string'||typeof v.filename!=='string'||!/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,119}\.xlsx$/.test(v.filename)||!Number.isSafeInteger(v.bytes)||v.bytes<1||v.bytes>2097152||!/^[a-f0-9]{64}$/.test(v.sha256)||!/^[a-f0-9]{64}$/.test(v.practiceSha256)||!Number.isFinite(Date.parse(v.submittedAt))||!(v.review===null||v.review&&['accepted','revision_requested'].includes(v.review.outcome)&&typeof v.review.note==='string'&&v.review.note.length<=500&&Number.isFinite(Date.parse(v.review.reviewedAt))))throw Error('Invalid submission record.');
     const card=el('details',undefined,'ea-package-item'),summary=el('summary',v.email+' · '+v.title+' v'+v.version+' · '+(v.review?v.review.outcome==='accepted'?'Accepted':'Revision requested':'Awaiting review'));
     const detail=el('div',undefined,'ea-package-detail');
     detail.append(el('p',v.filename+' · '+Math.ceil(v.bytes/1024)+' KB · '+time(v.submittedAt),'muted'),
      el('p','Original practice file SHA-256: '+v.practiceSha256,'muted'),
      button('Download submitted XLSX',async()=>{
       if(busy||!ready)return;const current=epoch;
       try{const blob=await api.submissionDownload(v);if(disposed||current!==epoch||!ready||document.visibilityState==='hidden')return;
        const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=v.filename;document.body.append(a);
        try{a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
       }catch{if(current===epoch)notice.textContent='Submitted file not confirmed. Reload saved access.';}
      },'secondary'));
     if(v.review)detail.append(el('p',(v.review.outcome==='accepted'?'Accepted':'Revision requested')+' · '+time(v.review.reviewedAt)),el('p',v.review.note,'muted'));
     else{
      const outcomeLabel=el('label','Review outcome'),outcome=el('select');
      for(const [value,title] of [['','Choose an outcome'],['accepted','Accepted'],['revision_requested','Request revision']]){const o=el('option',title);o.value=value;outcome.append(o);}outcomeLabel.append(outcome);
      const noteLabel=el('label','Review feedback (optional)'),note=el('textarea');note.maxLength=500;note.rows=3;noteLabel.append(note);
      detail.append(outcomeLabel,noteLabel,button('Save manual review',()=>{
       const value=note.value.trim();if(!['accepted','revision_requested'].includes(outcome.value)||value.length>500||/[\x00-\x09\x0b-\x1f\x7f]/.test(value)){notice.textContent='Choose a review outcome and enter valid feedback.';return;}
       act('Save this final manual review for '+v.email+'? It does not alter any quiz score.',()=>api.submissionReview({op:'review',id:v.id,expected:0,outcome:outcome.value,note:value}));
      }));
     }
     card.append(summary,detail);list.append(card);entries.push({card,v});
    }
    filter.addEventListener('input',()=>{const q=filter.value.trim().toLowerCase();for(const {card,v} of entries)card.hidden=!(v.email+' '+v.title+' '+v.filename).toLowerCase().includes(q);});
    workbookPanel.append(submissionPanel);
   }
  }
  const contentPanel=el('section',undefined,'panel ea-packages ea-content-manager');
  if(contentCatalog!==null){
   if(!Array.isArray(contentCatalog)||contentCatalog.length>120||contentCatalog.some(v=>!v||typeof v.id!=='string'||!uuid.test(v.id)||!revision(v.version)||!revision(v.revision)||!['draft','published','archived'].includes(v.status)||!Array.isArray(v.blocks)||!v.blocks.length||v.blocks.length>12||typeof v.title!=='string'||!Number.isInteger(v.section)||v.section<1||v.section>7))throw Error('Invalid content catalog.');
   contentPanel.append(el('h2','Learning Content Editor'),el('p','Add material to the existing released lessons. Choose a shared concept or one exact professional package version. Publishing a revision replaces its previous publication but retains the earlier content and quiz keys.','muted'),
    el('p',contentCatalog.length+' / 120 saved versions · Short data-only blocks; use multiple independent items for longer lessons.','access-preview'));
   const imageText=(v,max,empty=false)=>typeof v==='string'&&v===v.trim()&&v.length<=max&&(empty||v.length>0)&&!/[\x00-\x1f\x7f]/.test(v);
   if(imagesEnabled&&(!imageCatalog||imageCatalog.limitBytes!==8388608||imageCatalog.maxRecords!==100||imageCatalog.fileLimit!==1048576||imageCatalog.perVersion!==6||!Number.isSafeInteger(imageCatalog.usedBytes)||imageCatalog.usedBytes<0||imageCatalog.usedBytes>imageCatalog.limitBytes||!Array.isArray(imageCatalog.records)||imageCatalog.records.length>100||new Set(imageCatalog.records.map(i=>i.id)).size!==imageCatalog.records.length||!imageCatalog.records.every(i=>i&&uuid.test(i.id)&&uuid.test(i.contentId)&&Number.isSafeInteger(i.version)&&i.version>0&&typeof i.filename==='string'&&/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,119}\.(png|jpg|jpeg)$/.test(i.filename)&&i.mime===(i.filename.endsWith('.png')?'image/png':'image/jpeg')&&Number.isSafeInteger(i.bytes)&&i.bytes>0&&i.bytes<=1048576&&/^[a-f0-9]{64}$/.test(i.sha256)&&imageText(i.alt,200)&&imageText(i.caption,300,true)&&typeof i.retired==='boolean'&&contentCatalog.some(v=>v.id===i.contentId&&v.version===i.version))))throw Error('Invalid lesson image catalog.');
   if(imagesEnabled)contentPanel.append(el('p','Private lesson images: '+imageCatalog.records.length+' / 100 retained files · '+Math.ceil(imageCatalog.usedBytes/1024)+' KB / 8 MiB. Up to 1 MiB per image, six visible images per content version.','access-preview'));
   const types={explanation:'Lesson explanation',example:'Professional example',dataset:'Custom dataset',guided:'Guided practice',assignment:'Independent assignment',quiz:'Quiz question bank',solution:'Separate solution and explanation'};
   const lessonFiles=[['Section_1_Study.html'],['Section_2_Study.html'],['Section_3_Study.html'],['Section_4_Study.html'],['Section_5_Study.html','Section_5_Conditional_Formatting.html','Section_5_Lookups.html'],['Section_6_Study.html','Section_6_PivotTables.html','Section_6_Charts.html'],['Section_7_Study.html','Section_7_Transform.html','Section_7_Combine.html','Section_7_Refresh.html']];
   const editor=el('form',undefined,'ea-package-editor'),heading=el('h3','New learning content');
   editor.append(heading);
   // Keep the accessible name independent of the select's option text.
   const field=(root,label,tag,max)=>{const wrap=el('label',label),node=el(tag);node.setAttribute('aria-label',label);if(max)node.maxLength=max;wrap.append(node);root.append(wrap);return node;};
   const option=(node,value,label)=>{const o=el('option',label);o.value=String(value);node.append(o);};
   const title=field(editor,'Content title','input',100),kind=field(editor,'Content type','select'),section=field(editor,'Excel section','select'),lesson=field(editor,'Lesson','select'),audience=field(editor,'Professional audience','select');
   title.required=true;
   for(const [k,label] of Object.entries(types))option(kind,k,label);
   sectionNames.forEach((name,i)=>option(section,i+1,'Section '+(i+1)+' · '+name));
   option(audience,'shared','Shared concept · all learners with this section');
   for(const p of packages)option(audience,packageKey(p),p.title+' · v'+p.version);
   function fillLessons(value=''){lesson.replaceChildren();option(lesson,'','Entire section');for(const file of lessonFiles[Number(section.value)-1]??[])option(lesson,file,file.replace(/\.html$/,'').replaceAll('_',' '));lesson.value=value;}
   section.addEventListener('change',()=>fillLessons());
   const blocksBox=el('div',undefined,'ea-content-blocks'),addBar=el('div',undefined,'ea-content-actions'),previewBox=el('div',undefined,'ea-content-preview');
   let editing=null,revise=false,blocks=[];
   function refreshBlocks(){blocksBox.replaceChildren(...blocks.map((b,i)=>{b.label.textContent='Block '+(i+1)+' · '+b.name;return b.node;}));}
   function createBlock(data){
    const node=el('section',undefined,'ea-content-block'),name={paragraph:'Text / instructions',formula:'Formula (display only)',table:'Table / dataset',question:'Quiz question'}[data.kind],label=el('h4',name),tools=el('div',undefined,'ea-content-actions');
    node.append(label);
    let block,read;
    if(data.kind==='paragraph'||data.kind==='formula'){
     const value=field(node,data.kind==='formula'?'Excel formula beginning with =':'Explanation or instructions','textarea',data.kind==='formula'?300:1200);
     value.value=data.text??'';value.rows=data.kind==='formula'?2:4;value.required=true;
     read=()=>({kind:data.kind,text:value.value.trim()});
    }else if(data.kind==='table'){
     const scroll=el('div',undefined,'ea-content-table-scroll'),table=el('table',undefined,'ea-content-table'),head=el('thead'),body=el('tbody'),row=el('tr');
     head.append(row);table.append(head,body);scroll.append(table);node.append(el('p','Edit cells directly. Mark numeric values with the Number checkbox; formulas in tables remain text.','muted'),scroll);
     let headers=[...(data.headers??['Item','Amount'])],rows=(data.rows??[['',0]]).map(r=>[...r]),inputs=[];
     function renderTable(){
      row.replaceChildren();body.replaceChildren();inputs=[];
      headers.forEach((v,j)=>{const cell=el('th'),input=el('input');input.value=v;input.maxLength=60;input.setAttribute('aria-label','Column '+(j+1)+' name');input.addEventListener('input',()=>headers[j]=input.value);cell.append(input);row.append(cell);});
      rows.forEach((r,i)=>{const tr=el('tr'),line=[];r.forEach((v,j)=>{
       const td=el('td'),input=el('input'),toggle=el('input'),wrap=el('label','Number');
       input.value=String(v);input.maxLength=160;input.setAttribute('aria-label','Row '+(i+1)+' column '+(j+1));
       toggle.type='checkbox';toggle.checked=typeof v==='number';toggle.setAttribute('aria-label','Row '+(i+1)+' column '+(j+1)+' number');wrap.prepend(toggle);
       td.append(input,wrap);tr.append(td);line.push({input,toggle});
      });inputs.push(line);body.append(tr);});
     }
     function readTable(){
      const result=inputs.map(line=>line.map(({input,toggle})=>{
       if(!toggle.checked)return input.value;
       const raw=input.value.trim(),v=Number(raw);
       if(!raw||!Number.isFinite(v)||Math.abs(v)>1e12)throw Error('Enter a valid number in every marked numeric cell.');
       return v;
      }));
      return {kind:'table',headers:headers.map(h=>h.trim()),rows:result};
     }
     function resize(fn){try{rows=readTable().rows;fn();renderTable();}catch(e){notice.textContent=e.message;}}
     tools.append(button('Add row',()=>resize(()=>{if(rows.length<16)rows.push(headers.map(()=>''));}),'secondary'),
      button('Remove last row',()=>resize(()=>{if(rows.length>1)rows.pop();}),'secondary'),
      button('Add column',()=>resize(()=>{if(headers.length<8){headers.push('Column '+(headers.length+1));rows.forEach(r=>r.push(''));}}),'secondary'),
      button('Remove last column',()=>resize(()=>{if(headers.length>1){headers.pop();rows.forEach(r=>r.pop());}}),'secondary'));
     renderTable();read=readTable;
    }else if(data.kind==='question'){
     const prompt=field(node,'Question','textarea',600);prompt.rows=3;prompt.value=data.prompt??'';prompt.required=true;
     const choices=Array.from({length:6},(_,i)=>{const c=field(node,'Choice '+String.fromCharCode(65+i)+(i<2?' (required)':''),'textarea',200);c.rows=1;c.value=data.choices?.[i]??'';return c;});
     const answer=field(node,'Correct choice · private','select');
     for(let i=0;i<6;i++)option(answer,i,String.fromCharCode(65+i));answer.value=String(data.answer??0);
     const explanation=field(node,'Correct-answer explanation · private','textarea',600);explanation.value=data.explanation??'';explanation.rows=3;explanation.required=true;
     read=()=>{
      const values=choices.map(c=>c.value.trim());while(values.length&&!values.at(-1))values.pop();
      if(values.length<2||values.some(v=>!v)||new Set(values).size!==values.length||Number(answer.value)>=values.length||!prompt.value.trim()||!explanation.value.trim())throw Error('Use 2–6 consecutive distinct choices, a correct choice and an explanation.');
      return {kind:'question',prompt:prompt.value.trim(),choices:values,answer:Number(answer.value),explanation:explanation.value.trim()};
     };
    }else throw Error('Unsupported content block.');
    block={node,name,label,read};
    function move(offset){const i=blocks.indexOf(block),j=i+offset;if(j>=0&&j<blocks.length){[blocks[i],blocks[j]]=[blocks[j],blocks[i]];refreshBlocks();}}
    tools.append(button('Move up',()=>move(-1),'secondary'),button('Move down',()=>move(1),'secondary'),button('Remove block',()=>{blocks=blocks.filter(b=>b!==block);refreshBlocks();},'secondary'));node.append(tools);
    return block;
   }
   function add(kind){if(blocks.length>=12){notice.textContent='Use up to 12 blocks per content item.';return;}blocks.push(createBlock({kind}));refreshBlocks();}
   for(const [k,label] of [['paragraph','Add text'],['formula','Add formula'],['table','Add table / dataset'],['question','Add quiz question']])addBar.append(button(label,()=>{if(k==='question'&&(editing?.kind??kind.value)!=='quiz'){notice.textContent='Select Quiz question bank as the content type first.';return;}add(k);},'secondary'));
   function read(){
    const type=editing?.kind??kind.value,material=blocks.map(b=>b.read()),t=title.value.trim();
    if(!t||!material.length)throw Error('Enter a title and at least one block.');
    for(const b of material){
     if(b.kind==='paragraph'&&!b.text)throw Error('Text blocks cannot be empty.');
     if(b.kind==='formula'&&(!b.text.startsWith('=')||/[\r\n\t]/.test(b.text)))throw Error('Enter a single Excel formula beginning with =.');
     if(b.kind==='table'&&(b.headers.some(h=>!h)||new Set(b.headers).size!==b.headers.length))throw Error('Use distinct, nonempty table column names.');
     if(b.kind==='question'&&type!=='quiz')throw Error('Quiz questions require the Quiz question bank type.');
    }
    if(type==='quiz'&&!material.some(b=>b.kind==='question'))throw Error('Add at least one quiz question.');
    if(type==='dataset'&&!material.some(b=>b.kind==='table'))throw Error('Add at least one table.');
    if(new TextEncoder().encode(JSON.stringify(material)).length>2600)throw Error('This item is too long. Split it into independent content items.');
    const p=audience.value==='shared'?null:versionMap.get(audience.value);
    if(!editing&&audience.value!=='shared'&&!p)throw Error('Select a reviewed package version.');
    return {op:editing?revise?'revise':'edit':'new',id:editing?.id??'',version:editing?.version??0,expected:editing?.revision??0,
     section:editing?.section??Number(section.value),lesson:editing?.lesson??lesson.value,packageId:editing?.packageId??p?.id??'',packageVersion:editing?.packageVersion??p?.version??0,
     kind:type,title:t,blocks:material};
   }
   function preview(material,target,privateReview){
    target.replaceChildren(el('h4','Preview · '+material.title));
    for(const b of material.blocks){
     if(b.kind==='paragraph')target.append(el('p',b.text,'ea-content-text'));
     else if(b.kind==='formula')target.append(el('pre',b.text));
     else if(b.kind==='table'){
      const scroll=el('div',undefined,'ea-content-table-scroll'),table=el('table',undefined,'ea-content-table'),head=el('thead'),body=el('tbody'),tr=el('tr');
      for(const h of b.headers)tr.append(el('th',h));head.append(tr);
      for(const row of b.rows){const line=el('tr');for(const c of row)line.append(el('td',String(c)));body.append(line);}
      table.append(head,body);scroll.append(table);target.append(scroll);
     }else if(b.kind==='question'){
      target.append(el('p',b.prompt,'ea-content-text'));const list=el('ol');list.type='A';for(const c of b.choices)list.append(el('li',c));target.append(list);
      if(privateReview)target.append(el('p','Private answer: '+String.fromCharCode(65+b.answer)+' · '+b.explanation,'access-preview'));
     }
    }
   }
   function edit(v,next=false){
    editing=v;revise=next;heading.textContent=!v?'New learning content':next?'Create revision of '+v.title:'Edit draft · '+v.title;
    title.value=v?.title??'';kind.value=v?.kind??'explanation';section.value=String(v?.section??1);fillLessons(v?.lesson??'');
    audience.value=v?(v.packageId?v.packageId+'@'+v.packageVersion:'shared'):defaultPackage+'@1';
    if(!audience.value)audience.value='shared';
    kind.disabled=section.disabled=lesson.disabled=audience.disabled=!!v;
    blocks=(v?.blocks??[{kind:'paragraph',text:''}]).map(createBlock);refreshBlocks();previewBox.replaceChildren();
   }
   const save=el('button','Save content draft');save.type='submit';
   const actions=el('div',undefined,'ea-content-actions');
   actions.append(button('Preview learner content',()=>{try{preview(read(),previewBox,false);}catch(e){notice.textContent=e.message;}},'secondary'),
    button('Preview private answers',()=>{try{preview(read(),previewBox,true);}catch(e){notice.textContent=e.message;}},'secondary'),save,button('New content item',()=>edit(null),'secondary'));
   editor.append(blocksBox,addBar,el('p',imagesEnabled?'Save a draft first, then attach PNG/JPEG images in its content library card. Images are visible to authorized learners only after publication. New revisions require their own image attachments.':'Images and file attachments will use the shared private file pipeline; no external image URLs are accepted.','muted'),actions,previewBox);
   editor.addEventListener('submit',event=>{event.preventDefault();try{const d=read();act('Save '+d.title+' as a private draft?',()=>api.saveContent(d));}catch(e){notice.textContent=e.message;}});
   const history=el('div',undefined,'ea-package-list'),filterBar=el('div',undefined,'ea-content-actions'),filter=field(filterBar,'Filter content type','select'),search=field(filterBar,'Find content','input');
   option(filter,'','All content types');for(const [k,label] of Object.entries(types))option(filter,k,label);
   function showHistory(){
    history.replaceChildren();
    for(const v of contentCatalog.filter(v=>(!filter.value||v.kind===filter.value)&&v.title.toLowerCase().includes(search.value.trim().toLowerCase())).sort((a,b)=>a.title.localeCompare(b.title)||b.version-a.version)){
     const card=el('details',undefined,'ea-package-item'),summary=el('summary',v.title+' · v'+v.version+' · '+v.status),detail=el('div',undefined,'ea-package-detail'),shown=el('div',undefined,'ea-content-preview');
     const audienceName=v.packageId?(versionMap.get(v.packageId+'@'+v.packageVersion)?.title??'Unavailable package')+' · v'+v.packageVersion:'Shared concept';
     detail.append(el('p',types[v.kind]+' · Section '+v.section+' · '+(v.lesson||'Entire section')+' · '+audienceName,'muted'),
      button('Preview learner content',()=>preview(v,shown,false),'secondary'));
     if(v.kind==='quiz')detail.append(button('Preview private answers',()=>preview(v,shown,true),'secondary'));
     detail.append(shown);
     if(imagesEnabled){
      const images=imageCatalog.records.filter(i=>i.contentId===v.id&&i.version===v.version),panel=el('div',undefined,'ea-settings-block');
      panel.append(el('h4','Private lesson images'),el('p','Images are tied to this version. All active images become visible to the authorized learners when this version is published; do not include private quiz answers.','muted'));
      for(const i of images){
       const item=el('div',undefined,'ea-content-preview'),previewBox=el('div');
       item.append(el('p',i.filename+' · '+Math.ceil(i.bytes/1024)+' KB'+(i.retired?' · Removed from draft; retained in history':'')),el('p','Alt text: '+i.alt,'muted'));
       if(i.caption)item.append(el('p',i.caption,'muted'));
       item.append(button('Preview image',async()=>{
        if(busy||!ready)return;const current=epoch;
        try{const blob=await api.imagePreview(i);if(disposed||current!==epoch||!ready||document.visibilityState==='hidden'||!previewBox.isConnected)return;
         const url=URL.createObjectURL(blob),img=el('img');img.alt=i.alt;img.style.maxWidth='100%';img.style.height='auto';
         const release=()=>URL.revokeObjectURL(url);img.addEventListener('load',release,{once:true});img.addEventListener('error',release,{once:true});
         img.src=url;previewBox.replaceChildren(img);setTimeout(release,30000);
        }catch{if(current===epoch)notice.textContent='Image preview could not be verified. Reload saved access.';}
       },'secondary'),previewBox);
       if(v.status==='draft'&&!i.retired)item.append(button('Remove image from draft',()=>act('Remove this image from the draft? Its bytes and metadata will remain retained.',()=>api.imageRetire(v,i)),'secondary'));
       panel.append(item);
      }
      if(v.status==='draft'&&images.filter(i=>!i.retired).length<6){
       const fileLabel=el('label','Lesson image (PNG or JPEG)'),file=el('input');file.type='file';file.accept='.png,.jpg,.jpeg,image/png,image/jpeg';fileLabel.append(file);
       const altLabel=el('label','Image description (alt text)'),alt=el('input');alt.maxLength=200;altLabel.append(alt);
       const captionLabel=el('label','Image caption (optional)'),caption=el('input');caption.maxLength=300;captionLabel.append(caption);
       panel.append(fileLabel,altLabel,captionLabel,button('Attach private image',()=>{
        const f=file.files?.[0],a=alt.value.trim(),c=caption.value.trim();
        if(!f||f.size<1||f.size>1048576||!/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,119}\.(png|jpg|jpeg)$/.test(f.name)||!imageText(a,200)||!imageText(c,300,true)){notice.textContent='Choose a PNG/JPEG up to 1 MiB and enter an image description.';return;}
        act('Attach this image to '+v.title+' v'+v.version+'?',()=>api.imageUpload(v,f,a,c));
       }));
      }
      detail.append(panel);
     }
     const current=contentCatalog.find(q=>q.id===v.id&&q.status==='published')?.version??0;
     function transition(op){const msg=op==='archive'?'Archive this publication and hide it from learners?':(op==='restore'?'Restore':'Publish')+' '+v.title+' v'+v.version+' for '+audienceName+'? '+(current?'The current publication v'+current+' will be archived.':'')+' Original lesson material remains unchanged.';
      act(msg,()=>api.transitionContent({op,id:v.id,version:v.version,expected:v.revision,expectedCurrent:current}));}
     if(v.status==='draft')detail.append(button('Edit content draft',()=>{edit(v);editor.scrollIntoView({block:'start'});},'secondary'),button('Publish reviewed content',()=>transition('publish')));
     if(v.status==='published')detail.append(button('Archive content',()=>transition('archive'),'secondary'));
     if(v.status==='archived')detail.append(button('Restore publication',()=>transition('restore'),'secondary'));
     if(v.status!=='draft'&&v.version===Math.max(...contentCatalog.filter(q=>q.id===v.id).map(q=>q.version)))detail.append(button('Create next content revision',()=>{edit(v,true);editor.scrollIntoView({block:'start'});},'secondary'));
     card.append(summary,detail);history.append(card);
    }
    if(!history.children.length)history.append(el('p','No matching saved content.','muted'));
   }
   filter.addEventListener('change',showHistory);search.addEventListener('input',showHistory);
   contentPanel.append(editor,el('h3','Content library and version history'),filterBar,history);edit(null);showHistory();
  }
  const performancePanel=el('section',undefined,'panel ea-packages ea-performance-manager');
  if(performanceEnabled){
   performancePanel.append(el('h2','Learner performance'),el('p','Read-only records for an individual learner across retained professional package and material versions. Reading and self-marked completion are not assessment grades.','muted'));
   const choose=el('label','Select learner'),select=el('select');select.setAttribute('aria-label','Performance learner');
   const blank=el('option','Choose a learner');blank.value='';select.append(blank);
   for(const row of data.members.filter(r=>simplified?r.identity_bound||policies.has(r.id):r.status!=='pending')){const o=el('option',row.email+' · '+(simplified?stateLabel[accessState(row)]:row.status));o.value=row.id;select.append(o);}
   choose.append(select);performancePanel.append(choose);
   const info=el('div'),history=el('div',undefined,'ea-package-list'),message=el('p',undefined,'notice');message.setAttribute('role','status');
   let generation=0,working=false,snapshot=null,after=0,done=true;
   const alive=(g,ep,member)=>!disposed&&ready&&g===generation&&ep===epoch&&select.isConnected&&select.value===member&&document.visibilityState!=='hidden';
   const validSummary=x=>x&&x.scope==='all-packages'&&x.mask===127&&Number.isInteger(x.through)&&x.through>=0&&Number.isInteger(x.count)&&x.count>=0&&x.count<=2000&&Array.isArray(x.sections)&&x.sections.length===7;
   function showSummary(x){
    info.replaceChildren(el('p',x.count+' retained study records · All package versions','access-preview'));
    for(const m of x.sections){
     const row=el('div',undefined,'ea-performance-metric'),percent=m.total?Math.round(100*m.correct/m.total):null;
     row.append(el('h3',sectionNames[m.section-1]??'Section '+m.section),el('p',m.readings+' lesson pages read · '+m.materials+' materials marked complete · '+m.attempts+' quiz attempts'),
      el('p',percent===null?'No scored quiz yet':'Latest attempts by quiz version: '+percent+'%'+(percent<80?' · Review suggested':''),'muted'));info.append(row);
    }
   }
   function showRecords(rows){
    for(const v of rows){
     const card=el('article',undefined,'ea-performance-metric'),packageName=versionMap.get(v.packageId+'@'+v.packageVersion)?.title??'Retained package';
     card.append(el('strong',v.kind==='reading'?v.lesson.replace(/\.html$/,'').replaceAll('_',' '):v.title+' · v'+v.contentVersion),
      el('p',v.kind==='quiz'?'Score '+v.score+' / '+v.total+' · '+v.correct.map((c,i)=>'Q'+(i+1)+': '+(c?'correct':'review')).join(' · '):v.kind==='reading'?'Marked read':'Self-marked complete'),
      el('p','Section '+v.section+' · '+packageName+' v'+v.packageVersion+' · '+time(v.recordedAt),'muted'));history.append(card);
    }
   }
   async function getPage(member,cursor,through){
    const x=await api.adminPerformance(member,{op:'history',after:cursor,through});
    if(!x||x.through!==through||!Array.isArray(x.events)||x.events.length>50||
     x.events.some((v,i)=>!Number.isInteger(v.seq)||v.seq<=(i?x.events[i-1].seq:cursor)||v.seq>through)||
     x.nextAfter!==null&&(!x.events.length||x.nextAfter!==x.events.at(-1).seq))throw Error('Invalid record page');
    return x;
   }
   const more=button('Load more records',()=>void load(false),'secondary'),reloadPerformance=button('Refresh performance',()=>void load(true),'secondary');
   const backup=button(originalLearningEnabled?'Export authored learning history':'Export complete learner history',()=>void exportHistory(),'secondary'),compare=button('Compare a backup with saved history',()=>void compareHistory(),'secondary');
   const uploadLabel=el('label','Private learner backup (.json)'),upload=el('input');upload.type='file';upload.accept='.json,application/json';uploadLabel.append(upload);
   const tools=el('div',undefined,'ea-content-actions');tools.append(more,reloadPerformance,backup);
   function updateControls(){for(const x of [more,reloadPerformance,backup,compare,upload])x.disabled=working||!select.value;more.disabled=more.disabled||done;}
   function clearPanel(){generation++;working=false;snapshot=null;after=0;done=true;info.replaceChildren();history.replaceChildren();message.textContent='';upload.value='';updateControls();}
   select.addEventListener('change',()=>{clearPanel();if(select.value)void load(true);});
   async function load(reset){
    if(working||!select.value)return;
    const g=generation,ep=epoch,member=select.value;working=true;updateControls();message.textContent='Reading saved records…';
    try{
     if(reset||!snapshot){
      const x=await api.adminPerformance(member,{op:'summary'});if(!alive(g,ep,member))return;if(!validSummary(x))throw Error();
      snapshot=x;after=0;done=false;info.replaceChildren();history.replaceChildren();showSummary(x);
     }
     if(!done){
      const page=await getPage(member,after,snapshot.through);if(!alive(g,ep,member))return;
      showRecords(page.events);done=page.nextAfter===null;if(!done)after=page.nextAfter;
     }
     if(!history.children.length)history.append(el('p','No saved study records.','muted'));
     message.textContent='Saved records verified.'+(done?' End of history.':'');
    }catch{if(alive(g,ep,member)){snapshot=null;info.replaceChildren();history.replaceChildren();done=true;message.textContent='Unable to confirm records. Refresh after reconnecting.';}}
    finally{if(alive(g,ep,member)){working=false;updateControls();}}
   }
   async function allRows(member,g,ep){
    const x=await api.adminPerformance(member,{op:'summary'});if(!alive(g,ep,member)||!validSummary(x))throw Error();
    const rows=[];let cursor=0;
    for(let i=0;i<=40;i++){
     const page=await getPage(member,cursor,x.through);if(!alive(g,ep,member))throw Error();
     rows.push(...page.events);if(page.nextAfter===null)break;cursor=page.nextAfter;if(i===40)throw Error();
    }
    if(rows.length!==x.count)throw Error();
    await api.verify();if(!alive(g,ep,member))throw Error();
    return {through:x.through,events:rows};
   }
   const checksum=async payload=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(payload))),b=>b.toString(16).padStart(2,'0')).join('');
   async function exportHistory(){
    if(working||!select.value)return;
    const g=generation,ep=epoch,member=select.value;working=true;updateControls();message.textContent='Preparing complete private history…';
    try{
     const rows=await allRows(member,g,ep);
     const payload=JSON.stringify({schema:'cp-excel-admin-records/1',memberId:member,...rows}),sha256=await checksum(payload);
     if(!alive(g,ep,member))return;
     const url=URL.createObjectURL(new Blob([JSON.stringify({sha256,payload})],{type:'application/json'})),a=el('a');a.href=url;a.download='Commonplace-learner-'+member+'.json';document.body.append(a);
     try{a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
     message.textContent='Complete export prepared. Keep it private.';
    }catch{if(alive(g,ep,member))message.textContent='Export not confirmed. No partial file was offered.';}
    finally{if(alive(g,ep,member)){working=false;updateControls();}}
   }
   // Recovery comparison is intentionally read-only: an uploaded JSON digest
   // is an integrity check, not authority to create or overwrite a grade.
   function stable(v){if(v===null||typeof v!=='object')return JSON.stringify(v);if(Array.isArray(v))return '['+v.map(stable).join(',')+']';return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+stable(v[k])).join(',')+'}';}
   async function compareHistory(){
    const file=upload.files?.[0];if(working||!select.value||!file)return;
    const g=generation,ep=epoch,member=select.value;working=true;updateControls();message.textContent='Checking private backup…';
    try{
     if(file.size<1||file.size>5*1024*1024)throw Error();
     const wrapper=JSON.parse(await file.text());if(!object(wrapper,['sha256','payload'])||!hex.test(wrapper.sha256)||typeof wrapper.payload!=='string'||await checksum(wrapper.payload)!==wrapper.sha256)throw Error();
     const saved=JSON.parse(wrapper.payload);
     if(!object(saved,['schema','memberId','through','events'])||saved.schema!=='cp-excel-admin-records/1'||saved.memberId!==member||
      !Number.isInteger(saved.through)||saved.through<0||!Array.isArray(saved.events)||saved.events.length>2000||
      saved.events.some((v,i)=>!v||typeof v.eventId!=='string'||!uuid.test(v.eventId)||!Number.isInteger(v.seq)||v.seq!==(i+1)||v.seq>saved.through)||
      saved.events.length!==saved.through||new Set(saved.events.map(v=>v.eventId)).size!==saved.events.length)throw Error();
     const current=await allRows(member,g,ep);if(!alive(g,ep,member))return;
     const map=new Map(current.events.map(v=>[v.eventId,v]));let matching=0,missing=0,conflicting=0;
     for(const v of saved.events){if(!map.has(v.eventId))missing++;else if(stable(map.get(v.eventId))===stable(v))matching++;else conflicting++;}
     message.textContent='Backup comparison: '+matching+' matching · '+missing+' missing · '+conflicting+' conflicting. No records changed.'+(missing||conflicting?' Owner-reviewed database recovery is required.':'');
    }catch{if(alive(g,ep,member))message.textContent='Backup comparison refused. Check the learner, file integrity and connection.';}
    finally{if(alive(g,ep,member)){working=false;updateControls();}}
   }
   performancePanel.append(info,el('h3','Assessment and study history'),history,tools,el('h3','Backup and recovery comparison'),uploadLabel,compare,message);
   if(originalLearningEnabled){
    const originalHost=el('div',undefined,'ea-original-performance');performancePanel.append(originalHost);
    let originalView=null;const initialEpoch=epoch;
    const current=()=>!disposed&&ready&&select.isConnected&&document.visibilityState!=='hidden';
    select.addEventListener('change',()=>{originalView?.clear();if(select.value)void originalView?.load();});
    import('/admin/original-performance.js').then(module=>{
     if(!current()||epoch!==initialEpoch)return;
     originalView=module.mountOriginalPerformance({root:originalHost,request:q=>api.adminOriginalLearning(select.value,q),identity:()=>select.value,active:current,administrator:true});
     if(select.value)void originalView.load();
    }).catch(()=>{if(current())originalHost.append(el('p','Original records are unavailable. Reopen Learner Performance after reconnecting.'));});
    document.addEventListener('visibilitychange',()=>{if(!current())originalView?.clear();});
   }
   updateControls();
  }
  const overview=el('section',undefined,'panel ea-overview');overview.append(el('p','COMMONPLACE · LEARNING MANAGEMENT','eyebrow'),el('h2','Manage Excel Study'),el('p','Review learner access and prepare learning content in one workspace.','muted'));
  const stats=el('div',undefined,'ea-stats');
  for(const [title,status] of simplified?[['Active learners','active'],['Awaiting sign-in','granted'],['Suspended','suspended'],['Expired','expired'],['Revoked','revoked'],['Legacy review','review']]:[['Active learners','active'],['Pending approval','pending'],['Suspended','suspended'],['Revoked','revoked']]){const metric=el('div',undefined,'ea-stat');metric.append(el('strong',String(data.members.filter(row=>(simplified?accessState(row):row.status)===status).length)),el('span',title));stats.append(metric);}overview.append(stats);if(simplified)overview.append(button('Add learner',()=>showView('registration')));
  const areas=el('div',undefined,'ea-area-grid');
  for(const [title,description,target] of [['Learners','Review identities, section permissions and account lifecycle.','learners'],['Registration & settings',simplified?'Grant access directly by Google email.':emailOnly?'Approve, withdraw or renew individual email invitations.':'Approve email addresses and manage the current signup window.','registration'],['Learning packages','Professional profiles and individual content assignments.',catalog?'packages':null],['Workbooks','Upload, generate, publish and version Excel files.',workbooks?'workbooks':null],['Lessons','Manage study explanations and business examples.',contentCatalog!==null?'content':null],['Assessments','Manage guided practice, assignments and quiz questions.',contentCatalog!==null?'content':null],['Performance','Review learner progress and assessment history.',performanceEnabled?'performance':null],['Offline packages','Manage authorized downloads and updates.']]){
   const area=target?button('',()=>showView(target),'ea-area ea-area-action'):el('article',undefined,'ea-area ea-area-planned');area.append(el('strong',title),el('span',description),el('span',target?'Open workspace':'Planned · Not available yet','ea-area-status'));areas.append(area);
  }overview.append(areas);
  const nav=el('nav',undefined,'ea-workspace-nav');nav.setAttribute('aria-label','Admin Studio workspace');const views={overview,learners:people,registration:enrollment,...(catalog?{packages:library}:{}),...(workbooks?{workbooks:workbookPanel}:{}),...(contentCatalog!==null?{content:contentPanel}:{}),...(performanceEnabled?{performance:performancePanel}:{})};const tabs={};
  for(const [key,title] of [['overview','Overview'],['learners','Learners'],['registration',simplified?'Add learner':'Registration & settings'],...(catalog?[['packages','Learning packages']]:[]),...(workbooks?[['workbooks','Workbooks']]:[]),...(contentCatalog!==null?[['content','Learning content']]:[]),...(performanceEnabled?[['performance','Performance']]:[])]){tabs[key]=button(title,()=>showView(key),'secondary');nav.append(tabs[key]);}
  function showView(key){if(!Object.hasOwn(views,key))return;view=key;for(const k of Object.keys(views)){views[k].hidden=k!==key;if(k===key)tabs[k].setAttribute('aria-current','page');else tabs[k].removeAttribute('aria-current');}}
  content.replaceChildren(nav,overview,people,enrollment,...(catalog?[library]:[]),...(workbooks?[workbookPanel]:[]),...(contentCatalog!==null?[contentPanel]:[]),...(performanceEnabled?[performancePanel]:[]));showView(Object.hasOwn(views,view)?view:'overview');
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
  try{mountRestrictedExcelAdmin(root,createRestrictedAdminAPI({context:document.querySelector('meta[name="cp-ea-admin-context"]')?.content}),{sectionPermissions:document.querySelector('meta[name="cp-ea-section-permissions"]')?.content==='seven',packagesEnabled:document.querySelector('meta[name="cp-ea-packages"]')?.content==='enabled',workbooksEnabled:['review','enabled'].includes(document.querySelector('meta[name="cp-ea-workbooks"]')?.content),contentEnabled:document.querySelector('meta[name="cp-ea-content"]')?.content==='enabled',performanceEnabled:document.querySelector('meta[name="cp-ea-performance"]')?.content==='enabled',submissionsEnabled:document.querySelector('meta[name="cp-ea-submissions"]')?.content==='enabled',imagesEnabled:document.querySelector('meta[name="cp-ea-images"]')?.content==='enabled',originalLearningEnabled:document.querySelector('meta[name="cp-ea-original-learning"]')?.content==='enabled'});}
  catch{root.textContent='Administrator access unavailable. Reopen Account.';}
 }
}
