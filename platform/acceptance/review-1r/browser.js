/* Real browser test boundary. Pinned app controllers/adapters are unchanged.
 * No synthetic RPC success or rejection is generated. Only the transport can
 * withhold/lose a real response or refuse network access to simulate offline. */
(function(){
 'use strict';
 const must=(c,m='Review assertion failed')=>{if(!c)throw Error(m);};
 const eq=(a,b)=>must(CalN5B.same(a,b),'Review value mismatch');
 async function reject(fn){let failed=false;try{await fn();}catch{failed=true;}must(failed,'Expected original work to remain pending');}
 const view=()=>({show:true,wm:false,block:{urg:false},garbage:[],cycles:[],overrides:{},done:{},away:[]});
 const privateState=(cycles=[],garbage=[])=>({cycles,garbage,points:100,areas:[],log:[],reports:[],timers:[],shop:[],removedIds:[]});
 const project=s=>SkN5C.projection(s,c=>c.anchor??new Date(c.last+c.days*86400000).toISOString().slice(0,10),['#123456','#234567','#345678','#456789','#567890']);
 const R={must,eq,reject,view,privateState,project,cal:null,sk:null,owner:null,offline:false,calls:[]};
 const slots=new Map(),drops=new Set();let generation=0,skAccounts=null;
 R.loseNext=app=>drops.add(app);
 R.holdNext=(app,name,phase)=>{must(!slots.has(app),'Transport already held');let release;const gate=new Promise(r=>release=r);slots.set(app,{name,phase,gate,release,entered:false});};
 R.held=app=>slots.get(app)?.entered===true;
 R.release=app=>{const slot=slots.get(app);must(slot?.entered,'No exact transport to release');slot.release();};
 function makeSDK(config,app){
  const fetchLocal=async(input,init={})=>{
   const u=new URL(typeof input==='string'?input:input.url);
   must(u.origin===config.url,'Request escaped local stack');
   const name=u.pathname.startsWith('/rest/v1/rpc/')?u.pathname.split('/').at(-1):null;
   must(name&&['ga_calendar_shared_read','ga_calendar_shared_list','ga_calendar_shared_write','ga_calendar_collection_read'].includes(name)||['/auth/v1/user','/auth/v1/token'].includes(u.pathname),'Unexpected browser endpoint');
   if(name){
    const headers=new Headers(init.headers??input.headers);
    must(headers.get('Authorization')==='Bearer '+config.actor.access_token,'Original owner JWT not pinned');
    const args=JSON.parse(init.body??'{}');R.calls.push({app,name,args});
    if(R.offline)throw Error('Synthetic network unavailable');
   }
   const slot=slots.get(app),match=slot&&slot.name===name&&!slot.entered;
   if(match&&slot.phase==='before'){slot.entered=true;await slot.gate;slots.delete(app);}
   const response=await fetch(input,{...init,redirect:'error'});
   if(match&&slot.phase==='after'){slot.entered=true;await slot.gate;slots.delete(app);}
   if(name==='ga_calendar_shared_write'&&drops.delete(app)){must(response.ok,'Expected a real committed outcome before losing reply');throw Error('Synthetic reply lost after real RPC');}
   return response;
  };
  return supabase.createClient(config.url,config.key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:'review-'+app+'-'+generation},global:{fetch:fetchLocal}});
 }
 R.bind=async config=>{
  must(location.hostname==='127.0.0.1'&&config.url==='http://127.0.0.1:54321','Loopback review only');
  R.cal?.bind(null);skAccounts?.bind(null);R.owner=null;R.cal=null;R.sk=null;
  const current=++generation;
  const cal=makeSDK(config,'cal'),sk=makeSDK(config,'sukkiri');
  for(const client of [cal,sk]){
   const {data,error}=await client.auth.setSession({access_token:config.actor.access_token,refresh_token:config.actor.refresh_token});
   must(!error&&data.user?.id===config.actor.id,'Real synthetic Auth session was not verified');
  }
  must(current===generation,'Owner changed during authentication');
  R.owner=config.actor.id;
  R.cal=CalHub(cal,{uid:()=>R.owner});R.cal.bind(R.owner);
  skAccounts=SkN5C.createAccounts(()=>R.owner);
  R.sk=SkN5CAdapter.SukkiriHub(sk,{scope:skAccounts.bind(R.owner),storage:localStorage,locks:navigator.locks,project});
  return true;
 };
 R.prepareCal=async d=>R.cal.writer.prepare(d.id,await R.cal.writer.read(d.target));
 R.prepareSk=async d=>R.sk.writer.prepare(d.id,await R.sk.writer.review(d.id,await R.sk.writer.inventory(d.path)));
 window.Review=R;
})();
