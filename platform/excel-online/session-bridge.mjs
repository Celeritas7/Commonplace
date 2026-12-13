// Existing PKCE session -> short-lived opaque same-origin delivery session.
// Never stores tokens in URLs, DOM, cookies, or another localStorage key.
export function createDeliveryBridge({client,challenge,transport=fetch}){
 if(!/^[a-f0-9]{64}$/.test(challenge??''))throw Error('Invalid login page');
 let epoch=0,owner=null,closing=Promise.resolve();
 async function post(action,extra={}){
  const response=await transport('/ea/session/'+action,{method:'POST',credentials:'same-origin',
   cache:'no-store',redirect:'error',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({challenge,...extra})});
  if(!response.ok)throw Error('Online access could not be verified. Reopen Account and try again.');
  return response.json();
 }
 function close(){
  epoch++;owner=null;
  // Serialize close operations so an earlier close cannot arrive after a new open.
  closing=closing.catch(()=>{}).then(()=>post('close'));
  return closing;
 }
 async function open(path){
  const start=++epoch;
  await closing;
  if(start!==epoch)throw Error('Account changed');
  const {data,error}=await client.auth.getSession();
  const session=data?.session;
  if(error||!session?.access_token||!session.user?.id)throw Error('No current sign-in');
  owner=session.user.id;
  const role=path==='/platform/admin/index.html'?'administrator':path==='/excel/index.html'?'learner':null;
  if(!role)throw Error('Unexpected workspace');
  const result=await post('open',{token:session.access_token});
  const current=await client.auth.getSession();
  if(start!==epoch||current.error||current.data?.session?.user?.id!==owner||
     current.data?.session?.access_token!==session.access_token||
     result?.state!=='ready'||result.user_id!==owner||result.role!==role){
   await close().catch(()=>{});
   throw Error('Account changed or access denied. Reopen Account.');
  }
 }
 function observe(event,session){
  if(event==='SIGNED_OUT'||owner&&session?.user?.id!==owner)void close().catch(()=>{});
 }
 return {open,close,observe};
}
