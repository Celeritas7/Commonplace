// Admin Studio's private Excel-only workspace. The disposable HTTP adapter is
// its only current entry. Never use incumbent Supabase Auth, storage or RPCs.
const hex=/^[0-9a-f]{64}$/;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const statuses=['pending','suspended','active','revoked'];
const object=(x,fields)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===fields.length&&fields.every(k=>Object.hasOwn(x,k));
const date=x=>typeof x==='string'&&Number.isFinite(Date.parse(x));
const email=x=>typeof x==='string'&&x.length<=254&&x===x.toLowerCase()&&/^[^@\s]+@[^@\s]+$/.test(x);
const revision=x=>Number.isInteger(x)&&x>0&&x<=2147483647;
const member=m=>object(m,['id','email','status','revision','section','identity_bound','last_sign_in_at','approval_expires'])&&
 uuid.test(m.id)&&email(m.email)&&statuses.includes(m.status)&&revision(m.revision)&&
 (m.section===null||m.section==='office.excel'&&m.status==='active')&&
 typeof m.identity_bound==='boolean'&&(m.status==='pending'||m.identity_bound)&&
 (m.last_sign_in_at===null||date(m.last_sign_in_at))&&date(m.approval_expires);
export function validateStudioSnapshot(x){
 if(!object(x,['window_open','open_until','members'])||typeof x.window_open!=='boolean'||
  !(x.open_until===null||date(x.open_until))||x.window_open&&x.open_until===null||
  !Array.isArray(x.members)||!x.members.every(member)||
  new Set(x.members.map(m=>m.id)).size!==x.members.length||
  new Set(x.members.map(m=>m.email)).size!==x.members.length)throw Error('Invalid administrator readback.');
 return x;
}
export function createRestrictedAdminAPI({context,transport=globalThis.fetch,online=()=>globalThis.navigator?.onLine!==false}={}){
 if(!hex.test(context??'')||typeof transport!=='function')throw Error('Invalid administrator context.');
 let disposed=false;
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
  snapshot:async()=>validateStudioSnapshot(await request('/admin/studio/snapshot')),
  verify:async()=>{if(await request('/admin/studio/check')!==true)throw Error('Administrator access unavailable.');},
  prepare:async mailbox=>{if(!email(mailbox))throw Error('Enter a valid email address.');
   const value=await request('/admin/prepare','POST',{email:mailbox});if(typeof value!=='string'||!uuid.test(value))throw Error('Unconfirmed approval.');return value;},
  window:async minutes=>{if(!Number.isInteger(minutes)||minutes<0||minutes>15)throw Error('Invalid enrollment window.');
   if(await request('/admin/window','POST',{minutes})!==true)throw Error('Unconfirmed enrollment window.');},
  complete:async row=>{if(!member(row)||row.status!=='pending'||!row.identity_bound||!row.last_sign_in_at)throw Error('Verified sign-in required.');
   if(await request('/admin/complete','POST',{id:row.id,revision:row.revision})!==row.revision+1)throw Error('Unconfirmed registration.');},
  save:async(row,status,section)=>{
   if(!member(row)||!['active','suspended'].includes(row.status)||!['active','suspended','revoked'].includes(status)||
    !(section===null||status==='active'&&section==='office.excel')||status==='active'&&section!=='office.excel')
    throw Error('Unsupported Excel access selection.');
   if(await request('/admin/access','POST',{id:row.id,revision:row.revision,status,section})!==row.revision+1)throw Error('Unconfirmed access change.');
  },
  dispose:()=>{disposed=true;}
 });
}
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const button=(title,fn,cls)=>{const b=el('button',title,cls);b.type='button';b.addEventListener('click',fn);return b;};
const time=x=>date(x)?new Date(x).toLocaleString():'Not recorded';
export function mountRestrictedExcelAdmin(root,api,{confirm=message=>window.confirm(message)}={}){
 let epoch=0,busy=false,disposed=false,ready=false;
 const notice=el('p','Verifying administrator access…','notice');notice.setAttribute('role','status');
 const content=el('div'),reload=button('Reload saved access',()=>void load(),'secondary');
 root.replaceChildren(reload,notice,content);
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
  const enrollment=el('section',undefined,'panel');
  enrollment.append(el('h2','Signup requests'),el('p',data.window_open?'Signup open until '+time(data.open_until):'Signup closed','access-preview'));
  const open=button('Open for 10 minutes',()=>act('Open approved Google signup for 10 minutes?',()=>api.window(10)));
  const close=button('Close signup',()=>act('Close new Google signup?',()=>api.window(0)),'secondary');
  const toolbar=el('div',undefined,'profile-toolbar');toolbar.append(open,close);enrollment.append(toolbar);
  const form=el('form',undefined,'register'),label=el('label','Approved Google email'),input=el('input');
  input.type='email';input.required=true;input.maxLength=254;input.autocomplete='off';label.append(input);
  const submit=el('button','Prepare approval');submit.type='submit';form.append(label,submit);
  form.addEventListener('submit',event=>{event.preventDefault();const value=input.value.trim().toLowerCase();
   if(email(value))act('Prepare a 24-hour approval for '+value+'? This does not grant access.',()=>api.prepare(value));});
  enrollment.append(form);
  const people=el('section',undefined,'panel');people.append(el('h2','People & access'),
   el('p','Only Excel Study is available. The current reviewed bundle contains all seven sections; individual section selection is not yet enabled.','muted'));
  if(!data.members.length)people.append(el('p','No approved learners.'));
  for(const row of data.members){
   const card=el('section',undefined,'register');card.append(el('h3',row.email),
    el('p','Status: '+row.status+(row.section?' · Excel Study':'')),
    el('p',row.identity_bound?'Original Google identity verified':'Waiting for approved Google sign-in','muted'),
    el('p','Last successful verified sign-in: '+time(row.last_sign_in_at),'muted'));
   if(row.status==='pending'){
    card.append(el('p','Approval expires: '+time(row.approval_expires),'muted'));
    if(row.identity_bound&&row.last_sign_in_at)card.append(button('Register suspended learner',()=>act('Register '+row.email+' as suspended with no study access?',()=>api.complete(row))));
   }else if(row.status==='active'||row.status==='suspended'){
    const actions=el('div',undefined,'profile-toolbar');
    actions.append(button('Grant Excel Study (all seven sections)',()=>act('Activate all seven reviewed Excel sections for '+row.email+'?',()=>api.save(row,'active','office.excel'))),
     button('Suspend access',()=>act('Suspend '+row.email+' and invalidate their current learner session?',()=>api.save(row,'suspended',null)),'secondary'),
     button('Revoke access',()=>act('Revoke '+row.email+' permanently? Delivered files cannot be recalled.',()=>api.save(row,'revoked',null)),'secondary'));
    card.append(actions);
   }else card.append(el('p','Revoked. No reactivation in this workspace.','muted'));
   people.append(card);
  }
  content.replaceChildren(enrollment,people);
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
  document.removeEventListener('visibilitychange',visibility);root.replaceChildren();};
}
// The existing Admin Studio remains untouched; only the separately protected
// fixture document supplies this exact root and session-derived context.
if(typeof document!=='undefined'){
 const root=document.getElementById('restricted-excel-admin');
 if(root){
  try{mountRestrictedExcelAdmin(root,createRestrictedAdminAPI({context:document.querySelector('meta[name="cp-ea-admin-context"]')?.content}));}
  catch{root.textContent='Administrator access unavailable. Reopen Account.';}
 }
}
