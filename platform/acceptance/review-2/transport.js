/* Review 2 test-only browser boundary. The app sources are byte-pinned.
 * Only unrelated shell data/auth-event delivery is synthetic; target reads
 * and every target outcome use real signed loopback PostgREST requests. */
(function(){
 'use strict';
 const conf=window.__review2Config;
 if(location.hostname!=='127.0.0.1'||conf.url!=='http://127.0.0.1:54321')throw Error('Review 2 loopback only');
 // The Akatsuki HTML contains parser-loaded scripts and its DC helmet
 // mounts those same scripts into head. Re-evaluation must not replace the
 // active session/listener closure, even if the SDK global was reloaded.
 if(window.Review2){
  if(typeof window.Review2.install!=='function')throw Error('Unexpected existing review transport');
  window.Review2.install();return;
 }
 const sdk=window.supabase;
 if(!sdk||typeof sdk.createClient!=='function')throw Error('Review SDK unavailable');
 const create=sdk.createClient.bind(sdk);
 const app=location.pathname.startsWith('/wf/')?'wf':'ak';
 const actors=new Map(conf.actors.map(a=>[a.id,a]));
 let active=actors.get(conf.initial),listeners=new Set(),installations=0,transitions=0;
 const reads=new Set(['akatsuki_purchases','akatsuki_shops','akatsuki_places','akatsuki_vocab','akatsuki_where_now','akatsuki_visits_recent']);
 const rpcNames=new Set(['ga_wf_purchase_plan_read','ga_wf_purchase_plan_write','ga_place_visit_read','ga_place_visit_write']);
 const R={calls:[],blocked:[],drops:new Set(),hold:null,offline:false,
   authState(){return {owner:active?.id??null,listeners:listeners.size,installations,transitions};},
   switchOwner(id){
    if(id!==null&&!actors.has(id))throw Error('Unknown review actor');
    if(!listeners.size)throw Error('No live application authentication listener');
    active=actors.get(id)||null;
    const callbacks=[...listeners];
    for(const cb of callbacks)cb(active?'SIGNED_IN':'SIGNED_OUT',session());
    transitions++;
    return {...R.authState(),delivered:callbacks.length};
   },
   lose(name){R.drops.add(name);},
   holdAfter(name){let release;const gate=new Promise(r=>release=r);R.hold={name,entered:false,gate,release};},
   release(){R.hold?.release();},
   async verify(actor){const c=create(conf.url,conf.key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});const r=await c.auth.getUser(actor.access_token);if(r.error||r.data.user?.id!==actor.id)throw Error('Real browser JWT not verified');}
 };
 const session=()=>active?{user:{id:active.id,email:active.email},access_token:active.access_token,refresh_token:active.refresh_token,expires_at:active.expires_at}:null;
 function signed(actor){
  if(!actor)throw Error('Review signed actor missing');
  const fetchLocal=async(input,init={})=>{
   const u=new URL(typeof input==='string'?input:input.url);
   const method=(init.method||input?.method||'GET').toUpperCase(),name=u.pathname.split('/').at(-1);
   if(u.origin!==conf.url||(!rpcNames.has(name)&&!(method==='GET'&&reads.has(name)))){R.blocked.push(method+' '+u.pathname);throw Error('Review endpoint not allowed');}
   const headers=new Headers(init.headers??input.headers);
   if(headers.get('Authorization')!=='Bearer '+actor.access_token)throw Error('Original signed JWT mismatch');
   const call={name,owner:actor.id,args:rpcNames.has(name)?JSON.parse(init.body??'{}'):null};
   R.calls.push(call);
   if(R.offline)throw Error('Synthetic network interruption before request');
   const res=await fetch(input,{...init,redirect:'error'});
   if(rpcNames.has(name)){
    call.http=res.status;
    // Store only synthetic response bodies, never request headers or tokens.
    try{call.result=await res.clone().json();}catch{}
    if(R.hold?.name===name&&!R.hold.entered){const h=R.hold;h.entered=true;await h.gate;R.hold=null;}
    if(R.drops.delete(name)){if(!res.ok)throw Error('Expected committed real response');throw Error('Synthetic response loss after actual RPC');}
   }
   return res;
  };
  return create(conf.url,conf.key,{accessToken:async()=>actor.access_token,auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:fetchLocal}});
 }
 function shellTable(table,owner){
  let rows=[],filters=[],one=false;
  if(table==='weekly_focus_inventory')rows=[{apps:[],study:[],office:[],board_id:'review-2',updated_at:'2026-11-30T00:00:00Z'}];
  if(table==='weekly_focus_entries')rows=[{user_id:owner,board_id:'review-2',item_key:'__board',payload:{meta:{wish:[]},targetOrder:[],u:0,b:193}}];
  function read(){const data=rows.filter(r=>filters.every(f=>f(r)));return Promise.resolve({data:one?(data[0]??null):data,error:null,count:data.length});}
  const q={select(){return q;},eq(k,v){filters.push(r=>r[k]===v);return q;},in(k,v){filters.push(r=>v.includes(r[k]));return q;},setHeader(){return q;},
   order(){return q;},range(){return q;},limit(){return q;},is(){return q;},not(){return q;},neq(){return q;},gte(){return q;},lt(){return q;},lte(){return q;},
   maybeSingle(){one=true;return read();},then(a,b){return read().then(a,b);}};
  for(const m of ['upsert','insert','update','delete'])q[m]=()=>{R.blocked.push('shell mutation '+table);return Promise.resolve({data:null,error:{message:'Unrelated shell mutation forbidden'}});};
  return q;
 }
 const shared={
  auth:{
   getSession:async()=>({data:{session:session()}}),
   refreshSession:async()=>({data:{session:session()}}),
   getUser:async()=>({data:{user:session()?.user||null}}),
   onAuthStateChange(cb){listeners.add(cb);queueMicrotask(()=>{if(listeners.has(cb))cb('INITIAL_SESSION',session());});return {data:{subscription:{unsubscribe(){listeners.delete(cb);}}}};},
   signOut:async()=>{R.switchOwner(null);return {error:null};}
  },
  from(table){if(reads.has(table))return signed(active).from(table);return shellTable(table,active?.id);},
  rpc(name,args){if(rpcNames.has(name))return signed(active).rpc(name,args);R.blocked.push('unrelated RPC '+name);return Promise.resolve({data:null,error:{message:'Unrelated RPC forbidden'}});}
 };
 const reviewCreate=(url,key,options)=>{
  if(url!==conf.url||key!==conf.key)throw Error('Unexpected review client configuration');
  if(options?.accessToken){
   return {rpc:async(name,args)=>{
    const token=await options.accessToken(),actor=[...actors.values()].find(a=>a.access_token===token);
    if(!rpcNames.has(name)||!actor)throw Error('Unpinned location request');
    return signed(actor).rpc(name,args);
   }};
  }
  return shared;
 };
 const wrappedSdk={...sdk,createClient:reviewCreate};
 R.install=()=>{
  installations++;
  window.supabase=wrappedSdk;
  return R.authState();
 };
 R.install();
 if(app==='wf'){
  window.WF_CONFIG={url:conf.url,key:conf.key,board:'review-2'};
  // The purchase caller uses this hub only as a legacy constructor
  // argument. None of its write methods may succeed in this review.
  window.Akatsuki=()=>({listen:()=>()=>{},flush:async()=>{},replies:async()=>[],
   put(){R.blocked.push('legacy purchase put');throw Error('Legacy purchase writer forbidden');},
   remove(){R.blocked.push('legacy purchase remove');throw Error('Legacy purchase writer forbidden');},
   publish(){R.blocked.push('unrelated publication');throw Error('Unrelated publication forbidden');}});
 }else{
  window.AKATSUKI_CONFIG={SUPABASE_URL:conf.url,SUPABASE_ANON_KEY:conf.key};window.AKATSUKI_BUILD='R084-N7B-review';
  localStorage.setItem('akatsuki_loc_on','0'); // no physical detector in test
 }
 window.Review2=R;
})();
