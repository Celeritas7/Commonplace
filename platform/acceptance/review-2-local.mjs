// Review 2: shipped WF Wishlist and Akatsuki Location controls, same disposable
// database as all preceding Calendar/Sukkiri/Roadmap acceptance. No hosted target.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {join} from 'node:path';
import {chromium} from 'playwright';
import {platformRoot} from './local-stack-support.mjs';
import {review2Pins} from './review-2-pins.mjs';

const fixture=new URL('./review-2/',import.meta.url);
const lit=x=>"'"+String(typeof x==='object'?JSON.stringify(x):x).replaceAll("'","''")+"'";
const purchaseKey='sukkiri:review2-book';
const shop='Review Paper Shop',rejectShop='Review Reject Shop',placeId='review2-saved';
const planWrite='ga_wf_purchase_plan_write',visitWrite='ga_place_visit_write';
const rpcRead=(actor,name,args)=>actor.client.rpc(name,args);
const ownerGate=(table,actor,on)=>"insert into ga_private."+table+"(auth_user_id,enabled,review_ref) values("+lit(actor.id)+","+on+",'Disposable Review 2') on conflict(auth_user_id) do update set enabled=excluded.enabled";
const exactOutcome=(r,args,owner,status)=>{
 assert.equal(r.protocol,args.p_target.device?'place.visit.v1':'wf.purchase.plan.v1');
 assert.equal(r.owner,owner);assert.equal(r.status,status);assert.equal(r.request_id,args.p_request_id);
 assert.deepEqual(r.target,args.p_target);assert.equal(r.expected_revision,args.p_expected_revision);assert.deepEqual(r.change,args.p_change);
};
export async function sharedRenderedReview2({actors,local,sql,check,data,denied,pause}){
 assert.equal(local.url,'http://127.0.0.1:54321');
 const [a,b]=actors;assert.equal(actors.length,2);
 for(const actor of actors)assert.match(actor.id,/^[a-f0-9-]{36}$/);
 const ids=actors.map(x=>lit(x.id)).join(',');
 const files=await review2Pins();
 // The shipped Akatsuki runtime can execute the SDK script both during
 // parsing and through its helmet. Keep the actual UMD factory unchanged,
 // but do not let a duplicate fixture delivery replace the installed SDK
 // wrapper (and hence its active authentication subscription).
 const sdkBytes=await readFile(join(platformRoot,'node_modules/@supabase/supabase-js/dist/umd/supabase.js'));
 const sdk=Buffer.concat([Buffer.from('if (!window.__review2SdkLoaded) {\n'),sdkBytes,Buffer.from('\nwindow.__review2SdkLoaded=true;\n}\n')]);
 const react=await readFile(join(platformRoot,'node_modules/react/umd/react.production.min.js'),'utf8');
 const reactDom=await readFile(join(platformRoot,'node_modules/react-dom/umd/react-dom.production.min.js'),'utf8');
 const transport=await readFile(new URL('transport.js',fixture));
 // Static copies are exact; optional unrelated scripts are disabled and only
 // the test config is substituted. The original controls and event handlers run.
 const optional=new Set(['/wf/js/info-feeds.js','/wf/js/akatsuki-client.js','/wf/js/akatsuki-banner.js','/wf/js/wf-logos.js','/wf/js/wf-cc-bridge-v2.js','/wf/js/wf-code-hl.js','/wf/js/wf-zip.js','/wf/js/wf-code.js','/ak/js/akatsuki-broadcast.js','/ak/js/akatsuki-broadcast-panel.js']);
 const server=createServer((req,res)=>{
  if(req.method!=='GET'){res.writeHead(405).end();return;}
  let path=new URL(req.url,'http://127.0.0.1').pathname;
  if(path==='/wf/'||path==='/ak/')path+='index.html';
  if(path==='/wf/js/config.js'||path==='/ak/js/config.js')return res.writeHead(200,{'Content-Type':'application/javascript','Cache-Control':'no-store'}).end(transport);
  if(path==='/wf/js/vendor/supabase-2.119.0.js')return res.writeHead(200,{'Content-Type':'application/javascript','Cache-Control':'no-store'}).end(sdk);
  if(optional.has(path))return res.writeHead(200,{'Content-Type':'application/javascript'}).end('');
  const body=files.get(path);
  if(!body){res.writeHead(404).end();return;}
  const type=path.endsWith('.html')?'text/html; charset=utf-8':path.endsWith('.css')?'text/css; charset=utf-8':'application/javascript; charset=utf-8';
  res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}).end(body);
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 const origin='http://127.0.0.1:'+server.address().port;
 let browser;const contexts=[],probes=[],traces=new Map();
 const config={url:local.url,key:local.anon,initial:a.id,actors:actors.map(x=>({id:x.id,email:x.email,access_token:x.token,refresh_token:x.refresh,expires_at:Math.floor(Date.now()/1000)+3600}))};
 async function open(app){
  const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});contexts.push(context);
  await context.addInitScript(c=>{window.__review2Config=c;},config);
  if(app==='ak')await context.addInitScript({content:react+'\n'+reactDom});
  const p=await context.newPage(),errors=[],unexpected=[];
  const trace={app,entries:[],drops:new Set(),failures:[]};traces.set(p,trace);
  p.on('pageerror',e=>errors.push(e.message));probes.push({app,errors,unexpected});
  // Reset evidence only for a new top-level document, not for account
  // transitions. The wire trace is independent of application JS logging.
  p.on('framenavigated',frame=>{if(frame===p.mainFrame())trace.entries=[];});
  await p.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.origin===origin)return route.continue();
   if(u.origin===local.url){
    const req=route.request(),name=u.pathname.split('/').at(-1);
    if(req.method()!=='POST'||!['ga_wf_purchase_plan_read',planWrite,'ga_place_visit_read',visitWrite].includes(name))return route.continue();
    const call={name,owner:null,args:null,http:null,result:null};
    trace.entries.push(call);
    try{
     const headers=await req.allHeaders(),actor=actors.find(a=>headers.authorization==='Bearer '+a.token);
     if(!actor)throw Error('Real RPC wire authorization did not match a review actor');
     call.owner=actor.id;call.args=req.postDataJSON();
     const response=await route.fetch({maxRedirects:0,maxRetries:0});
     call.http=response.status();call.result=await response.json();
     if(trace.drops.delete(name)){
      if(!response.ok())throw Error('Expected a committed HTTP outcome before response loss');
      return route.abort('failed');
     }
     return route.fulfill({response});
    }catch(e){
     trace.failures.push(name+': '+e.message);
     return route.abort('failed').catch(()=>{});
    }
   }
   if(app==='ak'&&u.hostname==='cdn.jsdelivr.net'&&u.pathname==='/npm/@supabase/supabase-js@2.118.0')return route.fulfill({contentType:'application/javascript',body:sdk});
   // Explicitly disabled cosmetic/font and unrelated remote scripts.
   if(u.hostname==='celeritas7.github.io'&&u.pathname.startsWith('/Akatsuki/js/akatsuki-broadcast'))return route.fulfill({contentType:'application/javascript',body:''});
   if(['fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname))return route.fulfill({contentType:'text/css',body:''});
   if(route.request().resourceType()==='image'||route.request().resourceType()==='font')return route.abort();
   unexpected.push(u.origin+u.pathname);return route.abort();
  });
  await p.goto(origin+'/'+app+'/',{waitUntil:'load'});
  await p.evaluate(()=>Review2.verify(__review2Config.actors[0]));
  return p;
 }
 const wfReady=async p=>{
  await p.locator('#wfStartup').waitFor({state:'hidden',timeout:20000});
  await p.locator('.htab[data-screen="scrRoutines"]').click();
  await p.locator('#wishRows').waitFor({state:'visible'});
 };
 const akReady=async p=>{
  await p.getByRole('heading',{name:'Today',exact:true}).waitFor({timeout:20000});
  await p.getByRole('navigation',{name:'Sections',exact:true}).getByRole('button',{name:'Hub',exact:true}).click();
 };
 const callList=(p,name)=>traces.get(p).entries.filter(c=>c.name===name);
 const writeCount=async(p,name)=>callList(p,name).length;
 const last=async(p,name)=>{
  const trace=traces.get(p),call=callList(p,name).at(-1);
  assert.ok(call,'Missing actual wire request '+trace.app+'/'+name+'; observed '+trace.entries.map(c=>c.name).join(',')+'; errors '+trace.failures.join(';'));
  assert.ok(call.http!==null&&call.result!==null,'Incomplete actual wire response '+trace.app+'/'+name);
  assert.equal(trace.failures.length,0,'Review transport failure '+trace.failures.join(';'));
  return call;
 };
 const pending=(p,prefix)=>p.evaluate(prefix=>{
  const entries=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith(prefix))entries.push(JSON.parse(localStorage.getItem(k)));}return entries;
 },prefix);
 const wfJournal='wf_purchase_plan:v1:',akJournal='akatsuki:place-visit:v1:';
 const setDrop=async(p,name)=>{traces.get(p).drops.add(name);};
 const switches=async(p,actor)=>{
  const r=await p.evaluate(id=>Review2.switchOwner(id),actor.id);
  assert.equal(r.owner,actor.id,'Auth fixture selected the wrong actor');
  assert.ok(r.delivered>0&&r.listeners>0,'Account change did not reach a live app authentication listener');
  return r;
 };
 const actual=(name,args,actor=a)=>rpcRead(actor,name,args).then(r=>data(r,'Review 2 '+name));
 const sourceEvidence=()=>sql("select jsonb_build_object('requests',(select coalesce(jsonb_agg(to_jsonb(r) order by seq),'[]') from akatsuki_requests r where user_id in ("+ids+")),'shops',(select coalesce(jsonb_agg(to_jsonb(s) order by user_id,id),'[]') from cost_management_shops s where user_id in ("+ids+")),'places',(select coalesce(jsonb_agg(to_jsonb(p) order by user_id,id),'[]') from akatsuki_places p where user_id in ("+ids+")),'visits',(select coalesce(jsonb_agg(to_jsonb(v) order by user_id,device,since),'[]') from akatsuki_visits v where user_id in ("+ids+")),'state',(select coalesce(jsonb_agg(to_jsonb(s) order by user_id,doc,path,item_key),'[]') from akatsuki_state s where user_id in ("+ids+")))");
 const otherEvidence=()=>sql("select jsonb_build_object('calendar_receipts',(select coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),'[]') from ga_private.calendar_shared_receipts r),'calendar_rejections',(select coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),'[]') from ga_private.calendar_shared_rejections r),'calendar_state',(select coalesce(jsonb_agg(to_jsonb(s) order by user_id,doc,path,item_key),'[]') from akatsuki_state s where doc='calapp_sukkiri'))");
 const outcome=(table,actor,id)=>sql("select coalesce(jsonb_agg(to_jsonb(r)),'[]') from ga_private."+table+" r where auth_user_id="+lit(actor.id)+" and request_id="+lit(id)).then(JSON.parse);
 let t,since,wf,ak,unchangedCalendar,original,placeTarget;
 async function reviewShop(name){
  const chip=wf.locator('#wishTray [data-wid]').filter({hasText:'Review 2 Book'});
  await chip.waitFor({timeout:20000});await chip.click();
  const box=wf.locator('[data-wshop]').filter({hasText:name});
  await box.waitFor();await box.click();
  await wf.getByRole('button',{name:'Confirm reviewed change',exact:true}).waitFor();
 }
 const wfConfirm=()=>wf.getByRole('button',{name:'Confirm reviewed change',exact:true}).click();
 const wfReview=()=>wf.locator('section[aria-label="Review purchase plan"]');
 const wfRecovery=()=>wf.locator('section[aria-label="Retained purchase plan"]');
 const akReview=()=>ak.getByRole('region',{name:'Review place and visits',exact:true});
 const akRecovery=()=>ak.getByRole('region',{name:'Retained place requests',exact:true});
 // Separate account-transition and exact-replay assertions. Diagnostics
 // include only synthetic request statuses, not coordinates or credentials.
 async function recoveryHidden(p,locator,stage){
  try{await locator.waitFor({state:'hidden',timeout:12000});}
  catch(error){
   const trace=traces.get(p);
   const browser=await p.evaluate(()=>{
    const journals=[];
    for(let i=0;i<localStorage.length;i++){
     const k=localStorage.key(i);
     if(!k.startsWith('wf_purchase_plan:v1:')&&!k.startsWith('akatsuki:place-visit:v1:'))continue;
     try{const row=JSON.parse(localStorage.getItem(k));journals.push({id:row.id,state:row.state,owner:row.owner||row.scope?.owner,code:row.response?.rejection_code});}catch{journals.push({state:'unreadable'});}
    }
    const selector='section[aria-label="Retained place requests"],section[aria-label="Retained purchase plan"]';
    const panels=[...document.querySelectorAll(selector)].map(e=>({
     text:e.innerText.split('\n').filter(x=>/awaiting|conflict|reject|unavailable|retained|confirm|retry|review/i.test(x)).slice(0,8).map(x=>x.slice(0,180))
    }));
    return {auth:window.Review2?.authState?.()??null,journals,panels,status:[...document.querySelectorAll('[role="status"],[role="alert"],#toast')].map(e=>e.innerText).filter(x=>/place|visit|review|confirm|request|account|journal|shop/i.test(x)).map(x=>x.slice(0,180)).slice(0,8)};
   });
   const wire=trace.entries.map(c=>({name:c.name,owner:c.owner===a.id?'A':c.owner===b.id?'B':'unknown',http:c.http,status:c.result?.status,replayed:c.result?.replayed,availability:c.result?.current?.availability,code:c.result?.rejection_code}));
   const journals=browser.journals.map(j=>({...j,owner:j.owner===a.id?'A':j.owner===b.id?'B':'unknown'}));
   throw Error('Review 2 recovery checkpoint '+stage+' did not clear: '+JSON.stringify({app:trace.app,auth:browser.auth&&{...browser.auth,owner:browser.auth.owner===a.id?'A':browser.auth.owner===b.id?'B':'unknown'},wire,journals,panels:browser.panels,status:browser.status,failures:trace.failures})+'; '+error.message);
  }
 }
 try{
  await check('Review 2 real owned fixtures, unchanged Calendar/Roadmap contracts and default-deny location/purchase capabilities',async()=>{
   await sql(await readFile(new URL('read-views.sql',fixture),'utf8'));
   since=await sql("select to_char((now()-interval '2 minutes') at time zone 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"')");
   for(const actor of actors){
    const own=actor===a;
    const seq=await sql("with r as (insert into akatsuki_requests(user_id,from_app,to_app,kind,src_addr,payload,idempotency_key) values("+[lit(actor.id),lit('sukkiri'),lit('cost'),lit('purchase_request'),lit({id:'review2-book'}),lit({id:'review2-book',items:[{name:own?'Review 2 Book':'Other account item',qty:2,price:750}],preferred_shop:'Original'})+'::jsonb',lit('review2:'+randomUUID())].join(',')+") returning seq) select seq from r");
    if(own)t={seq:Number(seq),key:purchaseKey};
    for(const name of own?[shop,rejectShop]:['Other account shop'])await sql("insert into cost_management_shops(user_id,name) values("+lit(actor.id)+","+lit(name)+")");
    await sql("insert into akatsuki_places(user_id,id,label,class,aliases,ord,lat,lng,radius_m,added_by) values("+[lit(actor.id),lit(placeId),lit(own?'Review Saved Cafe':'Other account place'),lit('cafe'),"array['Old label']",42,36.2,140.3,90,lit('rm')].join(',')+")");
    await sql("insert into akatsuki_vocab(user_id,ns,id,schema) values("+lit(actor.id)+",'enum','place_class','{\"values\":[\"home\",\"office\",\"transit\",\"cafe\",\"out\"]}')");
    for(const [device,lat,lng,closed] of own?[['review2-phone',35.1,139.2,false],['review2-near',35.1001,139.2,true],['review2-far',37,139.2,true]]:[['review2-other-phone',36,140,false]])await sql("insert into akatsuki_visits(user_id,device,since,last_seen_at,until,lat,lng,radius_m,acc_m,source_app) values("+[lit(actor.id),lit(device),lit(since),lit(since)+"::timestamptz+interval '30 seconds'",closed?lit(since)+"::timestamptz+interval '30 seconds'":"null",lat,lng,70,20,lit('akatsuki')].join(',')+")");
   }
   placeTarget={device:'review2-phone',since,place_id:placeId};
   await denied(await rpcRead(a,'ga_wf_purchase_plan_read',{p_target:t}),'Review 2 purchase gate empty');
   await denied(await rpcRead(a,'ga_place_visit_read',{p_target:placeTarget}),'Review 2 visit gate empty');
   for(const actor of actors){
    await sql(ownerGate('wf_purchase_plan_access',actor,true));await sql(ownerGate('place_visit_access',actor,true));
    await sql("insert into ga_private.roadmap_shared_access(auth_user_id,kind,doc,path,enabled,review_ref) values("+lit(actor.id)+",'place','','',true,'Disposable Review 2')");
   }
   let ready=false;
   for(let i=0;i<30;i++){const res=await a.client.from('akatsuki_where_now').select('*');if(!res.error&&res.data.some(x=>x.device==='review2-phone')){ready=true;break;}await pause(100);}
   assert.ok(ready,'Coordinate-free read view did not become available');
   assert.equal((await actual('ga_wf_purchase_plan_read',{p_target:t},b)).availability,'missing');
   assert.equal((await actual('ga_place_visit_read',{p_target:placeTarget},b)).availability,'missing');
   unchangedCalendar=await otherEvidence();original=JSON.parse(await sourceEvidence());
  });
  browser=await chromium.launch();
  await check('Review 2 actual Wishlist and Hub render real owner-specific rows and exact reviews without writes',async()=>{
   wf=await open('wf');await wfReady(wf);
   ak=await open('ak');await akReady(ak);
   await reviewShop(shop);assert.equal(await writeCount(wf,planWrite),0);
   const wfRead=await last(wf,'ga_wf_purchase_plan_read');
   assert.equal(wfRead.http,200);assert.deepEqual(wfRead.args.p_target,t);
   assert.match(await wfReview().innerText(),/Review 2 Book/);assert.match(await wfReview().innerText(),/750/);
   await ak.getByRole('button',{name:/^Review Saved Cafe/}).click();
   await akReview().waitFor();assert.equal(await writeCount(ak,visitWrite),0);
   const akRead=await last(ak,'ga_place_visit_read');
   assert.equal(akRead.http,200);assert.equal(akRead.args.p_target.device,placeTarget.device);assert.equal(akRead.args.p_target.place_id,placeId);
   assert.equal(Date.parse(akRead.args.p_target.since),Date.parse(since));
   assert.match(await akReview().innerText(),/36\.2, 140\.3/);assert.match(await akReview().innerText(),/35\.1, 139\.2/);
   assert.match(await akReview().innerText(),/2 affected visits/);assert.match(await akReview().innerText(),/review2-near/);
   assert.equal(await otherEvidence(),unchangedCalendar);
  });
  await check('Review 2 real source and Roadmap metadata races retain conflicts without blessing the old UI edit',async()=>{
   // Simulate the sender changing the source, and another actual reviewed
   // candidate-23 writer editing metadata, while both user reviews are open.
   await sql("update akatsuki_requests set payload=jsonb_set(payload,'{items,0,qty}','3') where user_id="+lit(a.id)+" and seq="+t.seq);
   const rmTarget={kind:'place',id:placeId},rm=await actual('ga_roadmap_shared_read',{p_target:rmTarget});
   const change={op:'edit',patch:{ord:43}};
   const rmResult=await actual('ga_roadmap_shared_write',{p_target:rmTarget,p_expected_revision:rm.revision,p_change:change,p_request_id:randomUUID()});
   assert.equal(rmResult.status,'saved');
   const before=await sourceEvidence();
   await Promise.all([wfConfirm(),akReview().getByRole('button',{name:'Confirm move place here',exact:true}).click()]);
   await wfRecovery().getByText(/Conflict —|Revision conflict/i).waitFor();
   await akRecovery().getByText('Revision conflict — review required',{exact:true}).waitFor();
   const [p,v]=await Promise.all([last(wf,planWrite),last(ak,visitWrite)]);
   exactOutcome(p.result,p.args,a.id,'conflict');exactOutcome(v.result,v.args,a.id,'conflict');
   assert.equal((await outcome('wf_purchase_plan_outcomes',a,p.args.p_request_id)).length,0);
   assert.equal((await outcome('place_visit_outcomes',a,v.args.p_request_id)).length,0);
   assert.equal(await sourceEvidence(),before);
   await wfRecovery().getByRole('button',{name:'Acknowledge and review again',exact:true}).click();
   await akRecovery().getByRole('button',{name:'Acknowledge and review again',exact:true}).click();
   await wfRecovery().waitFor({state:'hidden'});await akRecovery().waitFor({state:'hidden'});
   await wf.locator('[data-hact="wpbref"]').click();
   await wf.locator('#wishTray [data-wid]').filter({hasText:'Review 2 Book'}).filter({hasText:'3'}).waitFor();
  });
  await check('Review 2 real concurrent reviewed changes survive lost replies; both cold journals bind exact UUID and payload',async()=>{
   await reviewShop(shop);await ak.getByRole('button',{name:/^Review Saved Cafe/}).click();await akReview().waitFor();
   await setDrop(wf,planWrite);await setDrop(ak,visitWrite);
   await Promise.all([wfConfirm(),akReview().getByRole('button',{name:'Confirm move place here',exact:true}).click()]);
   await wfRecovery().getByText('Awaiting exact confirmation',{exact:true}).waitFor();
   await akRecovery().getByText('Awaiting exact confirmation',{exact:true}).waitFor();
   const p=await last(wf,planWrite),v=await last(ak,visitWrite);
   exactOutcome(p.result,p.args,a.id,'saved');exactOutcome(v.result,v.args,a.id,'saved');
   const pEntry=(await pending(wf,wfJournal))[0],vEntry=(await pending(ak,akJournal))[0];
   assert.equal(pEntry.state,'pending');assert.equal(vEntry.state,'pending');assert.deepEqual(pEntry.params,p.args);assert.deepEqual(vEntry.params,v.args);
   assert.equal((await outcome('wf_purchase_plan_outcomes',a,p.args.p_request_id)).length,1);
   assert.equal((await outcome('place_visit_outcomes',a,v.args.p_request_id)).length,1);
   const now=JSON.parse(await sourceEvidence());
   const oldRequest=original.requests.find(r=>r.seq===t.seq),request=now.requests.find(r=>r.seq===t.seq);
   assert.deepEqual(request.payload,{...oldRequest.payload,items:[{name:'Review 2 Book',qty:3,price:750}]});assert.equal(request.reply,null);
   const savedPlace=now.places.find(p=>p.user_id===a.id&&p.id===placeId);assert.equal(savedPlace.ord,43);assert.deepEqual(savedPlace.aliases,['Old label']);assert.equal(savedPlace.radius_m,90);
   for(const row of original.visits.filter(x=>x.user_id===b.id||x.device==='review2-far'))assert.deepEqual(now.visits.find(v=>v.user_id===row.user_id&&v.device===row.device),row);
   assert.deepEqual(now.requests.filter(r=>r.user_id===b.id),original.requests.filter(r=>r.user_id===b.id));
   assert.deepEqual(now.places.filter(r=>r.user_id===b.id),original.places.filter(r=>r.user_id===b.id));
   assert.equal(await otherEvidence(),unchangedCalendar);
   // Positive fixture control: duplicate the same bootstrap after the
   // pending location request already exists. The production caller must
   // still receive the next auth event through its original subscription.
   const beforeBoot=await ak.evaluate(()=>Review2.authState());
   assert.equal(beforeBoot.owner,a.id);assert.ok(beforeBoot.listeners>0);
   await ak.addScriptTag({url:origin+'/ak/js/config.js'});
   const afterBoot=await ak.evaluate(()=>Review2.authState());
   assert.equal(afterBoot.owner,a.id);
   assert.equal(afterBoot.listeners,beforeBoot.listeners);
   assert.equal(afterBoot.transitions,beforeBoot.transitions);
   assert.ok(afterBoot.installations>beforeBoot.installations);
   assert.deepEqual((await pending(ak,akJournal))[0],vEntry);
   assert.equal(await writeCount(ak,visitWrite),2);
   console.log('Review 2 checkpoint: repeated bootstrap preserves live authentication listeners and pending request');
   // Account transition must not display A's pending evidence or send it as B.
   await Promise.all([switches(wf,b),switches(ak,b)]);
   await recoveryHidden(wf,wfRecovery(),'A to B (WF)');await recoveryHidden(ak,akRecovery(),'A to B (Akatsuki)');
   console.log('Review 2 checkpoint: account B cannot see A recovery');
   await wf.locator('#wishTray [data-wid]').filter({hasText:'Other account item'}).waitFor({timeout:20000});
   await ak.getByRole('button',{name:/^Other account place/}).waitFor();
   assert.equal(await writeCount(wf,planWrite),2);assert.equal(await writeCount(ak,visitWrite),2);
   await Promise.all([switches(wf,a),switches(ak,a)]);
   await wfRecovery().getByText('Awaiting exact confirmation',{exact:true}).waitFor();await akRecovery().getByText('Awaiting exact confirmation',{exact:true}).waitFor();
   // Cost and detector make legitimate subsequent decisions. Replay must
   // acknowledge the original request without undoing either decision.
   await sql("update akatsuki_requests set reply=jsonb_build_object('status','logged','shop','Actual Cost Shop'),reply_seq=nextval('akatsuki_seq') where user_id="+lit(a.id)+" and seq="+t.seq);
   await sql("update akatsuki_visits set until=last_seen_at,updated_seq=nextval('akatsuki_seq') where user_id="+lit(a.id)+" and device='review2-phone'");
   const afterClose=await sourceEvidence();
   await Promise.all([wf.reload({waitUntil:'load'}),ak.reload({waitUntil:'load'})]);await Promise.all([wfReady(wf),akReady(ak)]);
   await wfRecovery().getByText('Awaiting exact confirmation',{exact:true}).waitFor();await akRecovery().getByText('Awaiting exact confirmation',{exact:true}).waitFor();
   assert.equal(await writeCount(wf,planWrite),0);assert.equal(await writeCount(ak,visitWrite),0);
   assert.deepEqual((await pending(wf,wfJournal))[0],pEntry);assert.deepEqual((await pending(ak,akJournal))[0],vEntry);
   console.log('Review 2 checkpoint: cold reload retains both exact pending requests after source closure');
   await Promise.all([wfRecovery().getByRole('button',{name:'Retry exact request',exact:true}).click(),akRecovery().getByRole('button',{name:'Retry exact request',exact:true}).click()]);
   await recoveryHidden(wf,wfRecovery(),'exact replay after Cost closure');await recoveryHidden(ak,akRecovery(),'exact replay after visit closure');
   const rp=await last(wf,planWrite),rv=await last(ak,visitWrite);
   assert.deepEqual(rp.args,p.args);assert.deepEqual(rv.args,v.args);
   exactOutcome(rp.result,rp.args,a.id,'saved');exactOutcome(rv.result,rv.args,a.id,'saved');
   assert.equal(rp.result.replayed,true);assert.equal(rv.result.replayed,true);
   assert.equal(rp.result.current.availability,'closed');assert.equal(rv.result.current.availability,'closed');
   assert.equal(await sourceEvidence(),afterClose);assert.equal(await otherEvidence(),unchangedCalendar);
  });
  await check('Review 2 real rejected exact shop change remains visible and cannot be retried as fresh after refresh',async()=>{
   // A fresh purchase row is necessary; Cost's closed source remains intact.
   const seq=await sql("with r as (insert into akatsuki_requests(user_id,from_app,to_app,kind,src_addr,payload,idempotency_key) values("+[lit(a.id),lit('sukkiri'),lit('cost'),lit('purchase_request'),lit({id:'review2-reject'}),lit({id:'review2-reject',items:[{name:'Review 2 Book',qty:1,price:100}]})+'::jsonb',lit('review2:'+randomUUID())].join(',')+") returning seq) select seq from r");
   await wf.locator('[data-hact="wpbref"]').click();await reviewShop(rejectShop);
   await sql("delete from cost_management_shops where user_id="+lit(a.id)+" and name="+lit(rejectShop));
   const before=await sourceEvidence();await wfConfirm();
   await wfRecovery().getByText(/Rejected.*shop_unavailable/i).waitFor();
   const p=await last(wf,planWrite);assert.equal(p.args.p_target.seq,Number(seq));exactOutcome(p.result,p.args,a.id,'rejected');assert.equal(p.result.rejection_code,'shop_unavailable');
   assert.equal(await sourceEvidence(),before);assert.equal((await outcome('wf_purchase_plan_outcomes',a,p.args.p_request_id)).length,1);
   assert.equal(await wfRecovery().getByRole('button',{name:'Retry exact request',exact:true}).count(),0);
   await wf.reload({waitUntil:'load'});await wfReady(wf);await wfRecovery().getByText(/Rejected.*shop_unavailable/i).waitFor();
   assert.equal(await writeCount(wf,planWrite),0);
   await wfRecovery().getByRole('button',{name:'Acknowledge and review again',exact:true}).click();await wfRecovery().waitFor({state:'hidden'});
   assert.equal(await sourceEvidence(),before);
  });
  await check('Review 2 actual clear-plan and retired-place restore controls save only their reviewed fields',async()=>{
   await wf.locator('[data-hact="wpbref"]').click();await reviewShop(shop);
   await wfConfirm();await wfReview().waitFor({state:'hidden'});
   const p=await last(wf,planWrite);exactOutcome(p.result,p.args,a.id,'saved');
   const shopBox=wf.locator('[data-wshop]').filter({hasText:shop});
   await shopBox.waitFor();await shopBox.click();
   const sheet=wf.locator('#wishSheet');await sheet.waitFor({state:'visible'});
   await sheet.getByRole('button',{name:'Move',exact:true}).click();
   await sheet.getByRole('button',{name:/Unsorted tray/}).click();await wfReview().waitFor();
   await wfConfirm();await wfReview().waitFor({state:'hidden'});
   const clear=await last(wf,planWrite);exactOutcome(clear.result,clear.args,a.id,'saved');
   assert.deepEqual(clear.args.p_change,{op:'remove'});assert.equal(clear.args.p_target.seq,p.args.p_target.seq);
   assert.ok(clear.result.current.plan.deleted_at);assert.deepEqual(clear.result.current.purchase,p.result.current.purchase);
   await wf.locator('#wishTray [data-wid]').filter({hasText:'Review 2 Book'}).waitFor();
   const nextSince=await sql("select to_char((now()-interval '1 minute') at time zone 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"')");
   await sql("insert into akatsuki_places(user_id,id,label,class,aliases,ord,added_by,retired_at) values("+lit(a.id)+",'review2-retired','Review Retired Cafe','cafe',array['Prior label'],17,'rm',now())");
   await sql("insert into akatsuki_visits(user_id,device,since,last_seen_at,lat,lng,radius_m,acc_m,source_app) values("+[lit(a.id),lit('review2-next'),lit(nextSince),lit(nextSince),34.5,135.6,70,20,lit('akatsuki')].join(',')+")");
   await ak.reload({waitUntil:'load'});await akReady(ak);
   await ak.getByRole('button',{name:/^Review Retired Cafe/}).click();await akReview().waitFor();
   assert.match(await akReview().innerText(),/retired/);
   await akReview().getByRole('button',{name:'Confirm restore and pin here',exact:true}).click();await akReview().waitFor({state:'hidden'});
   const v=await last(ak,visitWrite);exactOutcome(v.result,v.args,a.id,'saved');
   assert.equal(v.args.p_change.op,'restore_pin');assert.equal(v.result.current.place.retired_at,null);
   assert.equal(v.result.current.place.lat,34.5);assert.equal(v.result.current.place.lng,135.6);assert.equal(v.result.current.place.ord,17);assert.deepEqual(v.result.current.place.aliases,['Prior label']);
   assert.equal(await otherEvidence(),unchangedCalendar);
   for(const p of [wf,ak]){
    const blocked=await p.evaluate(()=>Review2.blocked);
    assert(!blocked.some(x=>/legacy purchase|akatsuki_place_here|ga_wf_purchase_plan|ga_place_visit/.test(x)),'Legacy or unpinned shared mutation attempted');
   }
   for(const probe of probes){assert.deepEqual(probe.errors,[],'Rendered caller page error '+probe.app);}
   for(const trace of traces.values())assert.deepEqual(trace.failures,[],'Wire transport failure '+trace.app);
  });
 }finally{
  for(const ctx of contexts)await ctx.close();
  if(browser)await browser.close();
  await new Promise(resolve=>server.close(resolve));
  for(const actor of actors){await sql(ownerGate('wf_purchase_plan_access',actor,false));await sql(ownerGate('place_visit_access',actor,false));await sql("update ga_private.roadmap_shared_access set enabled=false where auth_user_id="+lit(actor.id)+" and kind='place'");}
 }
}
