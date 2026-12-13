/* Online presentation lock. The HTTP gateway is authoritative for every asset.
 * Delivered bytes cannot be recalled. No offline cache or legacy storage. */
(()=>{
 'use strict';
 const root=document.documentElement;
 const context=document.querySelector('meta[name="cp-ea-context"]')?.content;
 const status=document.getElementById('ea-gate-status');
 const account=document.querySelector('#ea-gate-status a');
 if(!status||!account||!context)return;
 let epoch=0,locked=true,checking=null,terminal=false;
 function lock(message){
  epoch++;locked=true;root.setAttribute('data-ea-locked','');
  for(const n of document.body.children)if(n!==status)n.inert=true;
  status.replaceChildren(document.createTextNode(message+' '),account);
 }
 function unlock(){
  locked=false;root.removeAttribute('data-ea-locked');
  for(const n of document.body.children)if(n!==status)n.inert=false;
 }
 async function verify({hide=true}={}){
  if(terminal)return false;
  if(hide)lock('Checking your online access…');
  const generation=epoch;
  if(!navigator.onLine||document.visibilityState==='hidden')return false;
  // A fresh check for each new action, not a cached permission lease.
  const pending=(async()=>{
   try{
    const response=await fetch('/ea/session/check',{credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(8000)});
    const result=await response.json();
    if(generation!==epoch)return false;
    if(!response.ok||result.state!=='ready'||result.context!==context){
     if(response.status===401||response.status===403||result.context&&result.context!==context)terminal=true;
     lock('Access is unavailable. Reopen Account to continue.');return false;
    }
    if(document.visibilityState==='hidden'||!navigator.onLine)return false;
    unlock();return true;
   }catch{
    if(generation===epoch)lock('Unable to verify online access. Reconnect through Account.');
    return false;
   }
  })();
  checking=pending;
  try{return await pending;}finally{if(checking===pending)checking=null;}
 }
 // All released workbook/sample buttons use these pinned IDs or attributes.
 // An online check precedes the generator; replay only this approved click,
 // once. Generated local Blob downloads are allowed by the browser.
 const downloads='button[id$="-download"],button[id$="-solution"],button[id$="-download-sample"],button[id$="-download-left"],button[id$="-download-right"],[data-tutorial-practice],[data-tutorial-solution],button[id="f6d-file-original"],button[id="f6d-file-updated"],button[id="f6d-file-missing"],button[id="f6d-file-invalid"]';
 let replay=null,downloading=false;
 document.addEventListener('click',event=>{
  const target=event.target instanceof Element?event.target:null;
  if(locked){if(target?.closest('#ea-gate-status'))return;event.preventDefault();event.stopImmediatePropagation();return;}
  const control=target?.closest(downloads);
  if(!control||replay===control)return;
  event.preventDefault();event.stopImmediatePropagation();
  if(downloading||control.disabled)return;
  downloading=true;
  void(async()=>{
   try{
    if(!await verify()||!control.isConnected||control.disabled)return;
    replay=control;
    try{control.click();}finally{replay=null;}
   }finally{downloading=false;}
  })();
 },true);
 document.addEventListener('submit',event=>{if(locked){event.preventDefault();event.stopImmediatePropagation();}},true);
 window.addEventListener('offline',()=>lock('Connect to the internet to study.'));
 window.addEventListener('online',()=>void verify());
 window.addEventListener('focus',()=>{if(!checking)void verify();});
 window.addEventListener('pagehide',()=>lock('Checking your online access…'));
 window.addEventListener('pageshow',()=>void verify());
 document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='hidden')lock('Checking your online access…');
  else void verify();
 });
 window.addEventListener('storage',event=>{
  if(event.key===null||/^cp:commonplace-excel-online-.*:auth$/.test(event.key)){
   terminal=true;lock('Your sign-in changed. Reopen Account.');
  }
 });
 setInterval(()=>{if(!checking&&document.visibilityState==='visible')void verify({hide:false});},30000);
 void verify();
})();
