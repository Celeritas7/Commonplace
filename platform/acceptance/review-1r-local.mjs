// Review only. Historical candidate 29 and current candidate 31 in the guarded full-stack runner.
// Real signed accounts, exact caller copies, real Chromium locks and IndexedDB.
// No standalone hosted target, credentials from env, production writes or fake RPC outcomes.
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
import {platformRoot} from './local-stack-support.mjs';
import {join} from 'node:path';
import {assertSharedEvidenceUnchanged} from './acceptance-evidence.mjs';

const fixture=new URL('./review-1r/',import.meta.url),currentFixture=new URL('./review-1r-current/',import.meta.url);
export async function reviewedCallers(current=false){
 const pins=JSON.parse(await readFile(new URL('sources.json',current?currentFixture:fixture),'utf8'));
 assert.equal(pins.length,6);
 const files=new Map();
 for(const p of pins){
  assert.match(p.file,/^(calendar|sukkiri)\/[a-z-]+\.js$/);
  assert.match(p.blob,/^[a-f0-9]{40}$/);
  assert.match(p.commit,/^[a-f0-9]{40}$/);
  if(current){
   assert.equal(p.repository,p.file.startsWith('calendar/')?'Celeritas7/Calender_app':'Celeritas7/Sukkiri');
   assert.equal(p.commit,p.file.startsWith('calendar/')?'268e0d8ea3eecb8425d32c82ff6b19af81f775d6':'133b1fc9a2cd1bf11e40520663f1dc378b956e00');
   assert.equal(p.source,'access/staging/'+p.file.split('/')[1]);
   assert.equal(p.storage,p.file==='sukkiri/sukkiri-writer.js'?'current':'historical');
  }
  const bytes=await readFile(new URL(p.file,current&&p.storage==='current'?currentFixture:fixture));
  assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),p.blob,'Reviewed caller drift: '+p.file);
  assert.ok(!files.has('/'+p.file));
  files.set('/'+p.file,bytes);
 }
 return files;
}
const lit=x=>"'"+String(typeof x==='object'?JSON.stringify(x):x).replaceAll("'","''")+"'";
const target=(app,path,key='')=>({doc:'calapp_sukkiri',app,path,key});
const put=value=>({op:'put',value});
const rule={id:'r1r-g1',label:'Burnable 日本語',short:'BURN',icon:'flame',color:'#123456',days:[1],weeks:[]};
const home={id:'r1r-home',name:'Room cleaning',days:7,last:Date.parse('2026-11-20T00:00Z'),wk:true,color:'#123456'};
const digital={id:'r1r-digital',name:'Digital work',kind:'digital',every:7,anchor:'2026-11-29',color:'#123456'};

export async function calendarCombinedReview({actors,local,sql,check,data,current=false}){
 const reviewName=current?'Review 1R-R':'Review 1R';
 const verify=(name,fn)=>check(reviewName+' '+name,fn);
 assert.equal(local.url,'http://127.0.0.1:54321');
 assert.equal(actors.length,2);const [a,b]=actors;
 for(const actor of actors){assert.match(actor.id,/^[0-9a-f-]{36}$/);assert.ok(actor.token&&actor.refresh);}
 // Fresh synthetic identities were created before the signup guard tests.
 // No resetting another acceptance group's rows, ledgers or sequence.
 const ids=actors.map(x=>lit(x.id)).join(',');
 assert.equal(await sql("select count(*) from akatsuki_state where user_id in ("+ids+")"),'0');
 assert.equal(await sql("select count(*) from ga_private.calendar_shared_access where auth_user_id in ("+ids+")"),'0');
 assert.equal(await sql("select count(*) from ga_private.calendar_collection_access where auth_user_id in ("+ids+")"),'0');
 const writerPaths={cal:['away','done','overrides','block','show','wm','cycles'],sukkiri:['cycles','garbage']};
 const readerPaths={cal:['cycles','garbage'],sukkiri:['away','done','overrides','block','show','wm','garbage']};
 const gate=async(table,col,paths)=>sql("insert into ga_private."+table+"(auth_user_id,"+col+",path,enabled,review_ref) values "+
  actors.flatMap(o=>Object.entries(paths).flatMap(([app,ps])=>ps.map(p=>"("+[lit(o.id),lit(app),lit(p),"true",lit('Disposable '+reviewName)].join(',')+")"))).join(','));
 const read=async(actor,t)=>data(await actor.client.rpc('ga_calendar_shared_read',{p_target:t}),'Review 1R read');
 const write=async(actor,t,rev,change,id=randomUUID())=>data(await actor.client.rpc('ga_calendar_shared_write',{p_target:t,p_expected_revision:rev,p_change:change,p_request_id:id}),'Review 1R write');
 const remote=async(actor,consumer,path)=>data(await actor.client.rpc('ga_calendar_collection_read',{p_consumer:consumer,p_path:path}),'Review 1R collection');
 const ledger=async(actor,id)=>JSON.parse(await sql("select coalesce(jsonb_agg(to_jsonb(r)),'[]') from ga_private.calendar_shared_rejections r where auth_user_id="+lit(actor.id)+" and request_id="+lit(id)));
 const receipts=async(actor,id)=>JSON.parse(await sql("select coalesce(jsonb_agg(to_jsonb(r)),'[]') from ga_private.calendar_shared_receipts r where auth_user_id="+lit(actor.id)+" and request_id="+lit(id)));
 const files=await reviewedCallers(current);
 if(current){
  // Use the exact historical writer to prepare old-version intents in
  // the same browser origin, then reload the current caller. Never
  // manufacture a local journal or a successful/rejected RPC result.
  const historic=await reviewedCallers();
  files.set('/legacy-sukkiri-writer.js',historic.get('/sukkiri/sukkiri-writer.js'));
 }
 // Use exactly the SDK pinned by platform/package-lock.json. No CDN.
 files.set('/sdk.js',await readFile(join(platformRoot,'node_modules/@supabase/supabase-js/dist/umd/supabase.js')));
 files.set('/review.js',await readFile(new URL('browser.js',fixture)));
 const html='<!doctype html><html><head><meta charset="utf-8"><title>'+reviewName+' isolated caller fixture</title></head><body><main>'+reviewName+' real disposable backend</main>'+
  ['/sdk.js','/calendar/calendar-writer.js','/calendar/calendar-collection-cache.js','/calendar/cal-adapter.js','/sukkiri/sukkiri-writer.js','/sukkiri/calendar-collection-cache.js','/sukkiri/sukkiri-adapter.js','/review.js'].map(s=>'<script src="'+s+'"></script>').join('')+'</body></html>';
 const server=createServer((req,res)=>{
  if(req.method!=='GET'){res.writeHead(405).end();return;}
  const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src http://127.0.0.1:54321; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"};
  if(req.url==='/'||current&&req.url==='/legacy'){
   res.writeHead(200,{...headers,'Content-Type':'text/html; charset=utf-8'}).end(req.url==='/legacy'?html.replace('/sukkiri/sukkiri-writer.js','/legacy-sukkiri-writer.js'):html);return;
  }
  const body=files.get(req.url);
  if(!body){res.writeHead(404).end();return;}
  res.writeHead(200,{...headers,'Content-Type':'text/javascript; charset=utf-8'}).end(body);
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 let browser;const contexts=[],probes=[];
 const origin='http://127.0.0.1:'+server.address().port;
 const config=actor=>({url:local.url,key:local.anon,actor:{id:actor.id,access_token:actor.token,refresh_token:actor.refresh}});
 const open=async(actor,context)=>{
  const ctx=context||await browser.newContext({serviceWorkers:'block'});if(!context)contexts.push(ctx);
  const p=await ctx.newPage(),errors=[],escaped=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',route=>{
   const u=new URL(route.request().url());
   if(u.origin===origin||u.origin===local.url)return route.continue();
   escaped.push(u.origin);return route.abort();
  });
  await p.goto(origin,{waitUntil:'load'});await p.evaluate(c=>Review.bind(c),config(actor));
  probes.push({errors,escaped});return {p,ctx};
 };
 const rebind=(p,actor)=>p.evaluate(c=>Review.bind(c),config(actor));
 const reload=async(p,actor)=>{await p.reload({waitUntil:'load'});await rebind(p,actor);};
 const version=async(p,actor,legacy)=>{
  assert.equal(current,true,'Version switching is for the corrected review only');
  await p.goto(origin+(legacy?'/legacy':'/'),{waitUntil:'load'});await rebind(p,actor);
 };
 const writes=async p=>p.evaluate(()=>Review.calls.filter(x=>x.name==='ga_calendar_shared_write'));
 const stateEvidence=()=>sql("select jsonb_build_object('rows',(select coalesce(jsonb_agg(to_jsonb(s) order by user_id,doc,path,item_key),'[]') from akatsuki_state s where user_id in ("+ids+")),'receipts',(select coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),'[]') from ga_private.calendar_shared_receipts r where auth_user_id in ("+ids+")),'clock',(select jsonb_build_object('last_value',last_value,'is_called',is_called) from akatsuki_seq))");
 try{
  browser=await chromium.launch();
  await verify('pinned actual browser callers use real Auth and separate read/write gates',async()=>{
   const denied=await a.client.rpc('ga_calendar_collection_read',{p_consumer:'cal',p_path:'cycles'});
   assert.equal(denied.error?.code,'42501');
   await gate('calendar_shared_access','owner_app',writerPaths);await gate('calendar_collection_access','consumer_app',readerPaths);
   await sql("insert into akatsuki_state(user_id,doc,path,item_key,owner_app,updated_by,value) values("+[lit(a.id),lit('calapp_sukkiri'),lit('garbage'),lit(''),lit('sukkiri'),lit('sukkiri'),lit([rule])+'::jsonb'].join(',')+")");
   const c=await remote(a,'cal','garbage');assert.equal(c.status,'scalar');assert.deepEqual(c.records[0].record.value,[rule]);
   assert.equal((await remote(b,'cal','garbage')).status,'absent');
  });
  const {p,ctx}=await open(a);
  let idsWritten;
  await verify('simultaneous Calendar practical and Sukkiri home writes reach the other real caller without private leakage',async()=>{
   idsWritten=await p.evaluate(async({home,digital,rule})=>{
    const R=Review,cal=R.cal.writer,sk=R.sk.writer;
    const before=R.view(),after={...before,away:['2026-12-01'],cycles:[digital],garbage:[{...rule,id:'local-fallback'}]};
    const own=R.privateState([], [rule]);
    const next={...own,cycles:[home],areas:[{id:'bed',ideal:'data:image/jpeg;base64,'+'a'.repeat(1300000)}],points:113,log:[{text:'private completion'}]};
    await Promise.all([cal.capture(before,after,[]),sk.capture(own,next)]);
    const away=cal.state().drafts.find(x=>x.target.path==='away'),cd=cal.state().drafts.find(x=>x.target.path==='cycles'),sd=(await sk.state()).drafts[0];
    await R.prepareCal(away);await R.prepareCal(cd);await R.prepareSk(sd);
    const [cr,sr]=await Promise.all([cal.run(away.id),sk.run(sd.id)]);
    R.must(cr.status==='saved'&&sr.result.status==='saved','cross-app writes did not save');
    await cal.resolve(away.id,cr,'confirm');await sk.resolve(sd.id,sr,'confirm');
    const digitalResult=await cal.run(cd.id);await cal.resolve(cd.id,digitalResult,'confirm');
    await Promise.all([R.cal.pullSukkiri(),R.sk.pullCalendar()]);
    R.eq(R.sk.calendarCache().away,after.away);
    R.eq(R.cal.cachedSukkiri().cycles,[R.project(next).cycles[0]]);
    R.eq(R.cal.cachedSukkiri().garbage,[rule]);
    R.eq((await sk.state()).local,next);
    R.must(localStorage.getItem(sk.storageKey).length<20000,'private photo leaked into journal');
    R.must(R.calls.every(c=>!JSON.stringify(c.args).includes('base64')&&!JSON.stringify(c.args).includes('private completion')),'private data entered shared RPC');
    return {home:sr.result.request_id,away:cr.request_id,digital:digitalResult.request_id,homeTarget:sr.result.target};
   },{home,digital,rule});
   for(const id of [idsWritten.home,idsWritten.away,idsWritten.digital])assert.equal((await receipts(a,id)).length,1);
   assert.equal((await read(a,idsWritten.homeTarget)).record.value.kind,'home');
  });
  await verify('actual Sukkiri legacy scalar migration and Calendar collection transition retain exact rows and receipts',async()=>{
   const result=await p.evaluate(async rule=>{
    const R=Review,w=R.sk.writer,previous=await w.state();
    const d=await w.prepareMigration(await w.inventory('garbage'));
    R.loseNext('sukkiri');await R.reject(()=>w.run(d.id));
    R.eq((await w.state()).drafts.find(x=>x.id===d.id).intent,d.intent);
    const replay=await w.run(d.id);R.must(replay.result.status==='saved'&&replay.result.replayed,'conversion replay missing');
    R.eq(replay.result.applied_items.map(x=>x.record.value),[rule]);
    R.must(!!replay.result.current.record.deleted_at,'scalar was not tombstoned');
    await w.resolve(d.id,replay,'confirm');await R.cal.pullSukkiri();
    R.eq(R.cal.cachedSukkiri().garbage,[rule]);R.eq((await w.state()).local,previous.local);
    return replay.result;
   },rule);
   const c=await remote(a,'cal','garbage');assert.equal(c.status,'items');assert.deepEqual(c.records,[result.current,...result.applied_items]);assert.equal((await receipts(a,result.request_id)).length,1);
  });
  let rejected;
  await verify(current?'current callers resolve old-version prepared invalid values and real Calendar rejection; exact cold retries':'real candidate 29 rejects both caller payloads; lost replies and cold reload preserve original intents',async()=>{
   // Candidate 31's current Sukkiri preflight correctly blocks the old
   // invalid anchor. Create that exact pre-upgrade intent using the old
   // caller, not a hand-crafted saved journal, and switch before send.
   if(current)await version(p,a,true);
   rejected=await p.evaluate(async()=>{
    const R=Review,cal=R.cal.writer,sk=R.sk.writer,c=cal.state(),s=await sk.state();
    await cal.capture(c.view,{...c.view,cycles:c.view.cycles.map(x=>({...x,every:0}))},c.reviews);
    await sk.capture(s.local,{...s.local,cycles:s.local.cycles.map(x=>({...x,anchor:'2026-02-30'}))});
    const cd=cal.state().drafts.find(x=>x.target.path==='cycles'),sd=(await sk.state()).drafts.find(x=>x.path==='cycles');
    const cp=await R.prepareCal(cd),sp=await R.prepareSk(sd);
    return {cal:{id:cd.id,intent:cp.intent},sk:{id:sd.id,intent:sp.intent}};
   });
   if(current){
    const retained=await p.evaluate(async()=>({cal:localStorage.getItem(Review.cal.writer.storageKey),sk:localStorage.getItem(Review.sk.writer.storageKey),local:(await Review.sk.writer.state()).local}));
    await version(p,a,false);
    await p.evaluate(async retained=>{
     const R=Review;R.eq(localStorage.getItem(R.cal.writer.storageKey),retained.cal);
     R.eq(localStorage.getItem(R.sk.writer.storageKey),retained.sk);R.eq((await R.sk.writer.state()).local,retained.local);
     R.must(typeof SkN5C.checkPublishValue==='function','current writer not loaded');
    },retained);
   }
   await p.evaluate(async rejected=>{
    const R=Review,cal=R.cal.writer,sk=R.sk.writer;
    R.loseNext('cal');R.loseNext('sukkiri');
    await Promise.all([R.reject(()=>cal.run(rejected.cal.id)),R.reject(()=>sk.run(rejected.sk.id))]);
    R.eq(cal.state().drafts.find(x=>x.id===rejected.cal.id).intent,rejected.cal.intent);
    R.eq((await sk.state()).drafts.find(x=>x.id===rejected.sk.id).intent,rejected.sk.intent);
   },rejected);
   for(const entry of Object.values(rejected)){
    assert.equal((await receipts(a,entry.intent.requestId)).length,0);
    const proof=await ledger(a,entry.intent.requestId);assert.equal(proof.length,1);assert.equal(proof[0].reason,'invalid_value');
   }
   await reload(p,a);
   await p.evaluate(async rejected=>{
    const R=Review,cal=R.cal.writer,sk=R.sk.writer;
    R.eq(cal.state().drafts.find(x=>x.id===rejected.cal.id).intent,rejected.cal.intent);
    R.eq((await sk.state()).drafts.find(x=>x.id===rejected.sk.id).intent,rejected.sk.intent);
    R.offline=true;
    await Promise.all([R.reject(()=>cal.run(rejected.cal.id)),R.reject(()=>sk.run(rejected.sk.id))]);
    await Promise.all([R.cal.pullSukkiri(),R.sk.pullCalendar()]);
    R.eq(R.sk.calendarCache().away,['2026-12-01']);
    R.must(R.cal.cachedSukkiri().cycles.length===1&&R.cal.cachedSukkiri().garbage.length===1,'offline collection lost');
    R.must((await sk.state()).local.areas[0].ideal.length>1300000,'private photo lost');
    R.offline=false;
    const [c,s]=await Promise.all([cal.run(rejected.cal.id),sk.run(rejected.sk.id)]);
    R.must(c.status==='rejected'&&c.replayed&&s.result.status==='rejected'&&s.result.replayed,'exact real rejection not replayed');
    await R.reject(()=>cal.resolve(rejected.cal.id,structuredClone(c),'keep-rejected'));
    await R.reject(()=>sk.resolve(rejected.sk.id,structuredClone(s),'keep-rejected'));
   },rejected);
  });
  await verify('corrected Calendar and Sukkiri drafts need fresh reviewed UUIDs and keep rejection histories',async()=>{
   const corrected=await p.evaluate(async rejected=>{
    const R=Review,cal=R.cal.writer,sk=R.sk.writer,c=cal.state(),s=await sk.state();
    await cal.capture(c.view,{...c.view,cycles:c.view.cycles.map(x=>({...x,every:9}))},c.reviews);
    await sk.capture(s.local,{...s.local,cycles:s.local.cycles.map(x=>({...x,anchor:'2026-12-01'}))});
    const cd=cal.state().drafts.find(x=>!x.intent&&x.target.path==='cycles'),sd=(await sk.state()).drafts.find(x=>!x.intent&&x.path==='cycles');
    const oldCal=await cal.read(cd.target),oldSk=await sk.review(sd.id,await sk.inventory(sd.path));
    const [cProof,sProof]=await Promise.all([cal.run(rejected.cal.id),sk.run(rejected.sk.id)]);
    await cal.resolve(rejected.cal.id,cProof,'correct-rejected',cd.id);
    await sk.resolve(rejected.sk.id,sProof,'correct-rejected',sd.id);
    await R.reject(()=>cal.prepare(cd.id,oldCal));await R.reject(()=>sk.prepare(sd.id,oldSk));
    const cp=await R.prepareCal(cd),sp=await R.prepareSk(sd);
    R.must(cp.intent.requestId!==rejected.cal.intent.requestId&&sp.intent.requestId!==rejected.sk.intent.requestId,'correction reused UUID');
    const [cr,sr]=await Promise.all([cal.run(cd.id),sk.run(sd.id)]);
    R.must(cr.status==='saved'&&sr.result.status==='saved','corrected request not saved');
    await cal.resolve(cd.id,cr,'confirm');await sk.resolve(sd.id,sr,'confirm');
    R.eq(cal.state().history.find(h=>h.draft.id===rejected.cal.id).rejection,cProof);
    R.eq((await sk.state()).history.find(h=>h.draft.id===rejected.sk.id).rejection,sProof.result);
    return [cp.intent.requestId,sp.intent.requestId];
   },rejected);
   for(const id of corrected)assert.equal((await receipts(a,id)).length,1);
   for(const e of Object.values(rejected))assert.equal((await ledger(a,e.intent.requestId)).length,1);
  });
  await verify('same owner concurrent real CAS in independent browser contexts yields one save and one conflict',async()=>{
   const left=await open(b),right=await open(b);
   const stage=async(page,day)=>page.evaluate(async day=>{
    const R=Review,w=R.cal.writer,v=R.view();
    await w.capture(v,{...v,away:[day]},[]);const d=w.state().drafts[0];await R.prepareCal(d);return d.id;
   },day);
   const [l,r]=await Promise.all([stage(left.p,'2026-12-02'),stage(right.p,'2026-12-03')]);
   const run=(page,id)=>page.evaluate(async id=>{const w=Review.cal.writer;const result=await w.run(id);await w.resolve(id,result,result.status==='saved'?'confirm':'keep');return result;},id);
   const results=await Promise.all([run(left.p,l),run(right.p,r)]);
   assert.deepEqual(results.map(x=>x.status).sort(),['conflict','saved']);
   assert.deepEqual(results[0].current,results[1].current);
   for(const x of results)assert.equal((await receipts(b,x.request_id)).length,x.status==='saved'?1:0);
   const current=await read(b,target('cal','away'));assert.equal(current.owner,b.id);
   assert.deepEqual((await read(a,target('cal','away'))).record.value,['2026-12-01']);
  });
  await verify('browser owner isolation and delayed old-owner read cannot overwrite a new account',async()=>{
   await p.evaluate(()=>{const R=Review;R.holdNext('sukkiri','ga_calendar_collection_read','after');window.oldRead=R.sk.pullCalendar().then(()=>false,()=>true);});
   await p.waitForFunction(()=>Review.held('sukkiri'));
   await rebind(p,b);
   await p.evaluate(async()=>{const R=Review;R.must(R.cal.writer.state().drafts.length===0,'A calendar draft leaked');R.must((await R.sk.writer.state()).local===null,'A private state leaked');R.must(R.cal.cachedSukkiri().cycles===null,'A cache leaked');R.release('sukkiri');R.must(await window.oldRead,'old read was not fenced');await R.sk.pullCalendar();R.must(R.sk.calendarCache().away?.[0]!=='2026-12-01','A away day leaked');});
   await rebind(p,a);
   await p.evaluate(async()=>{const R=Review;R.must((await R.sk.writer.state()).local.areas[0].ideal.length>1300000,'A private data disappeared');R.eq(R.sk.calendarCache().away,['2026-12-01']);});
  });
  await verify('actual Sukkiri home deletion reaches Calendar as an explicit tombstone without deleting private history',async()=>{
   const gone=await p.evaluate(async()=>{
    const R=Review,w=R.sk.writer,s=await w.state();
    await w.capture(s.local,{...s.local,cycles:[]});
    const d=(await w.state()).drafts.find(d=>d.desired.op==='remove'&&d.path==='cycles');
    await R.prepareSk(d);const result=await w.run(d.id);await w.resolve(d.id,result,'confirm');
    await R.cal.pullSukkiri();R.eq(R.cal.cachedSukkiri().cycles,[]);
    R.must((await w.state()).local.areas[0].ideal.length>1300000,'private photo lost on deletion');
    return result.result;
   });
   assert.ok(gone.current.record.deleted_at);assert.equal((await remote(a,'cal','cycles')).status,'deleted');
  });
  if(!current){
  // Review finding, not a safety PASS: prove the actual target-only CAS race
  // using a second signed real connection at the exact browser dispatch boundary.
  await verify('reproduces R1R-A target-only CAS replacement race (activation blocker)',async()=>{
   const prepared=await p.evaluate(async rule=>{
    const R=Review,w=R.sk.writer,s=await w.state(),next={...s.local,garbage:[]};
    await w.capture(s.local,next);const original=(await w.state()).drafts.find(x=>x.hold&&x.desired.op==='remove');
    const replacement={...rule,id:'r1r-g2',label:'Replacement paper',days:[5]};
    await w.capture(next,{...next,garbage:[replacement]});
    const d=(await w.state()).drafts.find(x=>x.itemId===replacement.id);
    await R.prepareSk(d);const saved=await w.run(d.id);await w.resolve(d.id,saved,'confirm');
    await R.prepareSk(original);const pending=(await w.state()).drafts.find(x=>x.id===original.id);
    R.must(pending.hold&&pending.release&&!pending.release.attempted,'held provenance missing');
    R.holdNext('sukkiri','ga_calendar_shared_write','before');
    window.race=w.run(original.id);
    return {id:original.id,intent:pending.intent,replacement:pending.release.replacement};
   },rule);
   await p.waitForFunction(()=>Review.held('sukkiri'));
   // Separate signed PostgREST connection deletes the reviewed replacement
   // after the caller's final recheck, before the original target RPC.
   const current=await read(a,prepared.replacement.target);
   assert.deepEqual(current,prepared.replacement);
   const second=await write(a,current.target,current.revision,{op:'remove'});
   assert.equal(second.status,'saved');assert.ok(second.current.record.deleted_at);
   const outcome=await p.evaluate(async id=>{
    Review.release('sukkiri');const result=await window.race;const w=Review.sk.writer;
    Review.must(result.result.status==='saved','race no longer reproduced; review invariant changed');
    await w.resolve(id,result,'confirm');await Review.cal.pullSukkiri();
    Review.must(Review.cal.cachedSukkiri().garbage===null,'expected no configured remote garbage');
    return {result:result.result,history:(await w.state()).history.at(-1),status:Review.cal.cachedSukkiri().details.garbage.status};
   },prepared.id);
   assert.equal(outcome.result.request_id,prepared.intent.requestId);assert.ok(outcome.result.current.record.deleted_at);
   assert.equal(outcome.history.draft.release.attempted,true);assert.deepEqual(outcome.history.draft.release.replacement,prepared.replacement);
   assert.equal(outcome.status,'deleted');
   assert.equal((await remote(a,'cal','garbage')).status,'deleted');
   console.log('FINDING R1R-A: target deletion saved after replacement was deleted; atomic cross-row guard required before activation.');
  });
  await verify('reproduces R1R-B writer/reader home interval mismatch (activation blocker)',async()=>{
   const outcome=await p.evaluate(async home=>{
    const R=Review,w=R.sk.writer,s=await w.state();
    await w.capture(s.local,{...s.local,cycles:[{...home,id:'r1r-wide',days:36501,anchor:'2026-12-01'}]});
    const d=(await w.state()).drafts.find(x=>x.itemId==='sk_r1r-wide');
    await R.prepareSk(d);const saved=await w.run(d.id);await w.resolve(d.id,saved,'confirm');
    await R.cal.pullSukkiri();
    const cache=R.cal.cachedSukkiri();
    return {result:saved.result,cache};
   },home);
   assert.equal(outcome.result.status,'saved');assert.equal(outcome.result.current.record.value.every,36501);
   assert.deepEqual(outcome.cache.cycles,[]);assert.match(outcome.cache.details.cycles.note,/held.*not safe to render/);
   console.log('FINDING R1R-B: server accepts interval 36501 while Calendar consumer retains previous collection; align safe value contract.');
  });

  }else{
   let held;
   await verify('actual guarded held removal loses a real replacement race, then exact rejection survives reply loss and reload',async()=>{
    held=await p.evaluate(async rule=>{
     const R=Review,w=R.sk.writer,s=await w.state(),next={...s.local,garbage:[]};
     await w.capture(s.local,next);const original=(await w.state()).drafts.find(x=>x.hold&&x.desired.op==='remove');
     const replacement={...rule,id:'r1r-g2',label:'Replacement paper',days:[5]};
     await w.capture(next,{...next,garbage:[replacement]});
     const d=(await w.state()).drafts.find(x=>x.itemId===replacement.id);
     await R.prepareSk(d);const saved=await w.run(d.id);R.must(saved.result.status==='saved');await w.resolve(d.id,saved,'confirm');
     await R.prepareSk(original);const pending=(await w.state()).drafts.find(x=>x.id===original.id);
     R.must(pending.hold&&pending.release&&!pending.release.attempted,'held provenance missing');
     R.eq(pending.intent.change,{op:'remove',replacement:{key:pending.release.replacement.target.key,revision:pending.release.replacement.revision}});
     await R.cal.pullSukkiri();R.eq(R.cal.cachedSukkiri().garbage,[rule,replacement]);
     R.holdNext('sukkiri','ga_calendar_shared_write','before');
     R.loseNext('sukkiri');window.race=R.reject(()=>w.run(original.id));
     return {draft:pending,original:pending.base,replacement:pending.release.replacement,local:(await w.state()).local};
    },rule);
    await p.waitForFunction(()=>Review.held('sukkiri'));
    const competing=await write(a,held.replacement.target,held.replacement.revision,{op:'remove',replacement:{key:held.original.target.key,revision:held.original.revision}});
    assert.equal(competing.status,'saved');assert.ok(competing.current.record.deleted_at);assert.deepEqual(await read(a,held.original.target),held.original);
    const before=await stateEvidence();
    await p.evaluate(async()=>{Review.release('sukkiri');await window.race;});
    assertSharedEvidenceUnchanged(before,await stateEvidence(),'current guarded refusal leaves rows, clock and saved receipts unchanged');
    assert.equal((await receipts(a,held.draft.intent.requestId)).length,0);
    const entries=await ledger(a,held.draft.intent.requestId);assert.equal(entries.length,1);assert.equal(entries[0].reason,'replacement_changed');
    assert.deepEqual(entries[0].change,held.draft.intent.change);
    await reload(p,a);
    const proof=await p.evaluate(async held=>{
     const R=Review,w=R.sk.writer,d=(await w.state()).drafts.find(d=>d.id===held.draft.id);
     R.eq(d,{...held.draft,release:{...held.draft.release,attempted:true}});
     R.eq((await w.state()).local,held.local);
     await R.reject(()=>w.resetHeldDeletion(d.id));await R.reject(()=>w.localOnly(d.id));
     const proof=await w.run(d.id);R.must(proof.result.status==='rejected'&&proof.result.replayed&&proof.result.rejection_code==='replacement_changed');
     R.eq(proof.result.change,held.draft.intent.change);R.eq(proof.result.current,held.original);
     await R.reject(()=>w.resolve(d.id,structuredClone(proof),'review-removal-again'));
     await R.cal.pullSukkiri();R.eq(R.cal.cachedSukkiri().garbage,[held.original.record.value]);
     return proof.result;
    },held);
    assert.equal(proof.request_id,held.draft.intent.requestId);
    assertSharedEvidenceUnchanged(before,await stateEvidence(),'current guarded replay leaves rows and clock unchanged');
    assert.deepEqual(await ledger(a,held.draft.intent.requestId),entries);
   });
   await verify('actual Sukkiri explicit replacement re-review creates a fresh guarded UUID and Calendar sees the safe deletion',async()=>{
    const result=await p.evaluate(async held=>{
     const R=Review,w=R.sk.writer,old=held.draft,stale=await w.inventory('garbage'),proof=await w.run(old.id);
     const opened=await w.resolve(old.id,proof,'review-removal-again'),n=opened.drafts.find(d=>d.itemId===old.itemId);
     R.must(n&&n.id!==old.id&&n.hold&&n.intent===null&&n.base===null,'reopened draft did not retain hold');
     R.eq(opened.history.at(-1),{draft:{...old,release:{...old.release,attempted:true}},resolution:'rejected-removal-reopened',rejection:proof.result,correctedDraftId:n.id});
     R.eq(opened.local,held.local);await R.reject(()=>w.review(n.id,stale));await R.reject(()=>R.prepareSk(n));
     const replacement=await w.stageItem('garbage',held.replacement.target.key,opened.local);
     await R.prepareSk(replacement);const restored=await w.run(replacement.id);R.must(restored.result.status==='saved');
     await w.resolve(replacement.id,restored,'confirm');
     const fresh=await R.prepareSk(n);R.must(fresh.intent.requestId!==old.intent.requestId,'old terminal UUID reused');
     R.eq(fresh.intent.change,{op:'remove',replacement:{key:restored.result.target.key,revision:restored.result.current.revision}});
     const outcome=await w.run(n.id);R.must(outcome.result.status==='saved');
     await w.resolve(n.id,outcome,'confirm');await R.cal.pullSukkiri();
     R.eq(R.cal.cachedSukkiri().garbage,[restored.result.current.record.value]);
     R.eq((await w.state()).local,held.local);
     return {saved:outcome.result,replacement:restored.result.current,proof:proof.result};
    },held);
    assert.ok(result.saved.current.record.deleted_at);assert.deepEqual(await read(a,result.replacement.target),result.replacement);
    assert.equal((await receipts(a,result.saved.request_id)).length,1);
    assert.equal((await ledger(a,held.draft.intent.requestId)).length,1);
    assert.equal((await receipts(a,held.draft.intent.requestId)).length,0);
    assert.equal((await remote(a,'cal','garbage')).status,'items');
   });
   await verify('actual ordinary removal and pre-upgrade bare uncertain intent preserve exact outcome and private history',async()=>{
    const setup=await p.evaluate(async rule=>{
     const R=Review,w=R.sk.writer,s=await w.state(),third={...rule,id:'r1r-g3',days:[2]},fourth={...rule,id:'r1r-g4',days:[4]};
     await w.capture(s.local,{...s.local,garbage:[...s.local.garbage,third,fourth]});
     for(const id of [third.id,fourth.id]){
      const d=(await w.state()).drafts.find(d=>d.itemId===id);await R.prepareSk(d);
      const proof=await w.run(d.id);R.must(proof.result.status==='saved');await w.resolve(d.id,proof,'confirm');
     }
     const before=(await w.state()).local,next={...before,garbage:[third,fourth]};
     await w.capture(before,next);const d=(await w.state()).drafts.find(d=>d.desired.op==='remove');
     R.must(!d.hold);const prepared=await R.prepareSk(d);
     R.eq(prepared.intent.change.replacement.key,third.id);
     const proof=await w.run(d.id);R.must(proof.result.status==='saved');await w.resolve(d.id,proof,'confirm');
     await R.cal.pullSukkiri();R.eq(R.cal.cachedSukkiri().garbage,[third,fourth]);
     return {ordinary:proof.result,third,fourth};
    },rule);
    assert.ok(setup.ordinary.current.record.deleted_at);
    // The historical code cannot decode a *new* guarded history entry.
    // Use a separate context with a previously prepared old bare draft,
    // rather than rolling back the upgraded user's current journal.
    const legacy=await open(b);
    await version(legacy.p,b,true);
    const bareRule={...rule,id:'r1rr-old-bare',days:[3]},keepRule={...rule,id:'r1rr-keep-bare',days:[4]};
    const first=await write(b,target('sukkiri','garbage',bareRule.id),null,put(bareRule));
    const keep=await write(b,target('sukkiri','garbage',keepRule.id),null,put(keepRule));
    assert.equal(first.status,'saved');assert.equal(keep.status,'saved');
    const bare=await legacy.p.evaluate(async({bareRule,keepRule})=>{
     const R=Review,w=R.sk.writer,initial=R.privateState([], [bareRule,keepRule]),next={...initial,garbage:[keepRule]};
     await w.capture(initial,next);
     const d=(await w.state()).drafts.find(d=>d.itemId===bareRule.id);R.must(!d.hold);
     const prepared=await R.prepareSk(d);R.eq(prepared.intent.change,{op:'remove'});R.must(!prepared.release);
     return {draft:prepared,local:(await w.state()).local,journal:localStorage.getItem(w.storageKey)};
    },{bareRule,keepRule});
    await version(legacy.p,b,false);
    const updated=await legacy.p.evaluate(async bare=>{
     const R=Review,w=R.sk.writer;R.eq(localStorage.getItem(w.storageKey),bare.journal);R.eq((await w.state()).local,bare.local);
     R.eq((await w.state()).drafts.find(d=>d.id===bare.draft.id),bare.draft);
     await R.reject(()=>w.resetHeldDeletion(bare.draft.id));
     R.loseNext('sukkiri');await R.reject(()=>w.run(bare.draft.id));
     const proof=await w.run(bare.draft.id);R.must(proof.result.status==='rejected'&&proof.result.replayed&&proof.result.rejection_code==='replacement_required');
     R.eq(proof.result.change,{op:'remove'});R.eq(proof.result.request_id,bare.draft.intent.requestId);
     const opened=await w.resolve(bare.draft.id,proof,'review-removal-again'),n=opened.drafts[0];
     R.must(!n.hold&&n.intent===null&&n.id!==bare.draft.id);
     R.eq(opened.history.at(-1).draft,bare.draft);
     const fresh=await R.prepareSk(n);R.must(fresh.intent.requestId!==bare.draft.intent.requestId);
     const saved=await w.run(n.id);R.must(saved.result.status==='saved');await w.resolve(n.id,saved,'confirm');
     R.eq((await w.state()).local,bare.local);return {proof:proof.result,saved:saved.result};
    },bare);
    assert.equal(updated.proof.rejection_code,'replacement_required');assert.equal((await ledger(b,updated.proof.request_id)).length,1);
    assert.equal((await receipts(b,updated.proof.request_id)).length,0);assert.equal((await receipts(b,updated.saved.request_id)).length,1);
    assert.deepEqual(await read(b,keep.current.target),keep.current);
   });
   await verify('fresh invalid Sukkiri draft cannot prepare or send; direct real invalid request is rejected; valid boundary renders in Calendar',async()=>{
    const before=await stateEvidence(),count=(await writes(p)).length;
    const invalid=await p.evaluate(async home=>{
     const R=Review,w=R.sk.writer,s=await w.state();
     const bad={...home,id:'r1rr-wide',days:36501,anchor:'2028-02-29'};
     const next={...s.local,cycles:[bad]};await w.capture(s.local,next);
     const d=(await w.state()).drafts.find(x=>x.itemId==='sk_r1rr-wide');
     R.must(d.intent===null&&d.desired.value.every===36501);
     const raw=localStorage.getItem(w.storageKey);
     await R.reject(()=>R.prepareSk(d));
     R.eq(localStorage.getItem(w.storageKey),raw);R.eq((await w.state()).local,next);
     return {draft:d,local:next,journal:raw};
    },home);
    assert.equal((await writes(p)).length,count);
    assertSharedEvidenceUnchanged(before,await stateEvidence(),'invalid caller preflight has no server effects');
    await reload(p,a);
    await p.evaluate(async invalid=>{
     const R=Review,w=R.sk.writer;
     R.eq(localStorage.getItem(w.storageKey),invalid.journal);R.eq((await w.state()).local,invalid.local);
     R.eq((await w.state()).drafts.find(d=>d.id===invalid.draft.id),invalid.draft);
     await R.reject(()=>R.prepareSk(invalid.draft));
    },invalid);
    const badTarget=target('sukkiri','cycles',invalid.draft.itemId);
    const refusal=await write(a,badTarget,null,invalid.draft.desired);
    assert.equal(refusal.status,'rejected');assert.equal(refusal.rejection_code,'invalid_value');assert.deepEqual(refusal.change,invalid.draft.desired);
    assert.equal((await receipts(a,refusal.request_id)).length,0);assert.equal((await ledger(a,refusal.request_id)).length,1);
    assertSharedEvidenceUnchanged(before,await stateEvidence(),'invalid direct publication leaves rows, clock and successful receipts unchanged');
    const valid=await p.evaluate(async invalid=>{
     const R=Review,w=R.sk.writer;await w.localOnly(invalid.draft.id);
     const s=await w.state(),next={...s.local,cycles:[{...s.local.cycles[0],days:36500}]};
     await w.capture(s.local,next);const d=(await w.state()).drafts.find(d=>d.itemId===invalid.draft.itemId);
     await R.prepareSk(d);const proof=await w.run(d.id);R.must(proof.result.status==='saved');await w.resolve(d.id,proof,'confirm');
     await R.cal.pullSukkiri();R.eq(R.cal.cachedSukkiri().cycles,R.project(next).cycles);R.eq((await w.state()).local,next);
     R.eq((await w.state()).history.find(h=>h.draft.id===invalid.draft.id).draft,invalid.draft);return proof.result;
    },invalid);
    assert.equal(valid.current.record.value.every,36500);assert.equal((await receipts(a,valid.request_id)).length,1);
    assert.equal((await ledger(a,refusal.request_id)).length,1);
   });
   await verify('unsafe legacy value stays unmodified until explicit repair and retains opaque metadata',async()=>{
    const c=await open(b);
    // B already has historical item rows, so use a different fresh
    // owned path example for the final-merged-value hold (not a mixed
    // scalar conversion that would fail for the wrong reason).
    const oldTarget=target('sukkiri','cycles','sk_r1rr-bad-color');
    const value={id:oldTarget.key,name:'Legacy color',every:7,kind:'home',wk:true,anchor:'2026-12-01',color:'red',extra:{keep:'日本語'}};
    await sql("insert into akatsuki_state(user_id,doc,path,item_key,owner_app,updated_by,value) values("+[lit(b.id),lit('calapp_sukkiri'),lit('cycles'),lit(oldTarget.key),lit('sukkiri'),lit('sukkiri'),lit(value)+'::jsonb'].join(',')+")");
    const baseline=await read(b,oldTarget),before=await stateEvidence();
    // Exact source snapshot remains visible but the unrenderable
    // collection must not be mistaken for an empty or confirmed cache.
    await c.p.evaluate(async()=>{
     const R=Review;await R.cal.pullSukkiri();
     R.must(R.cal.cachedSukkiri().cycles===null&&/held/.test(R.cal.cachedSukkiri().details.cycles.note),'unsafe legacy color was accepted');
    });
    assertSharedEvidenceUnchanged(before,await stateEvidence(),'legacy unsafe read is nonmutating');
    const repaired=await c.p.evaluate(async home=>{
     const R=Review,w=R.sk.writer,first=R.privateState([{...home,id:'r1rr-bad-color',name:'Legacy color',anchor:'2026-12-01',color:'red'}],[]);
     const next={...first,cycles:[{...first.cycles[0],color:'#123456'}]};
     await w.capture(first,next);const d=(await w.state()).drafts[0];
     const prepared=await R.prepareSk(d);R.eq(prepared.intent.change.value.extra,{keep:'日本語'});
     const proof=await w.run(d.id);R.must(proof.result.status==='saved');await w.resolve(d.id,proof,'confirm');await R.cal.pullSukkiri();
     R.eq(R.cal.cachedSukkiri().cycles,[proof.result.current.record.value]);return proof.result;
    },home);
    assert.equal(repaired.expected_revision,baseline.revision);assert.equal(repaired.current.record.value.color,'#123456');
   });
   // Existing capacity gap is a separate release gate, not an invented
   // success. Reproduce with real writer and actual cache; retain all
   // tombstones, exact receipts, and previous cache across reload.
   await verify('documents current collection row-capacity boundary and non-destructive cache hold (pre-cutover blocker)',async()=>{
    // B has exactly one repaired live home row from the preceding group.
    // Seed retained historic tombstones with no private data; use a
    // separate browser context to avoid quota coupling with other tests.
    assert.equal(await sql("select count(*) from akatsuki_state where user_id="+lit(b.id)+" and doc='calapp_sukkiri' and path='cycles' and owner_app='sukkiri'"),'1');
    await sql("insert into akatsuki_state(user_id,doc,path,item_key,owner_app,updated_by,value,deleted_at) select "+lit(b.id)+",'calapp_sukkiri','cycles','sk_r1rr-cap-'||n,'sukkiri','sukkiri',jsonb_build_object('id','sk_r1rr-cap-'||n,'name','Retained historic cycle','kind','home','every',7,'anchor','2026-12-01'),now() from generate_series(1,1023) n");
    const c=await open(b);
    const previous=await c.p.evaluate(async()=>{
     const R=Review;await R.cal.pullSukkiri();const cache=R.cal.cachedSukkiri();
     R.must(cache.details.cycles.status==='items'&&cache.cycles.length===1,'at-limit collection not confirmed');
     return cache;
    });
    assert.equal((await remote(b,'cal','cycles')).records.length,1024);
    const saved=await c.p.evaluate(async home=>{
     const R=Review,w=R.sk.writer,initial=R.privateState(),next={...initial,cycles:[{...home,id:'r1rr-cap-new',anchor:'2026-12-01'}]};
     await w.capture(initial,next);const d=(await w.state()).drafts[0];await R.prepareSk(d);
     const proof=await w.run(d.id);R.must(proof.result.status==='saved');await w.resolve(d.id,proof,'confirm');return proof.result;
    },home);
    assert.equal((await receipts(b,saved.request_id)).length,1);
    assert.equal(await sql("select count(*) from akatsuki_state where user_id="+lit(b.id)+" and doc='calapp_sukkiri' and path='cycles' and owner_app='sukkiri'"),'1025');
    const result=await b.client.rpc('ga_calendar_collection_read',{p_consumer:'cal',p_path:'cycles'});
    assert.equal(result.error?.code,'22023');assert.match(result.error.message,/collection exceeds review limit/);assert.equal(result.data,null);
    await c.p.evaluate(async previous=>{
     const R=Review;await R.cal.pullSukkiri();const cache=R.cal.cachedSukkiri();
     R.eq(cache.cycles,previous.cycles);R.eq(cache.details.cycles.revision,previous.details.cycles.revision);
     R.must(/held/.test(cache.details.cycles.note),'capacity hold not disclosed');
    },previous);
    await reload(c.p,b);
    await c.p.evaluate(async previous=>{
     const R=Review;R.eq(R.cal.cachedSukkiri().cycles,previous.cycles);
     await R.cal.pullSukkiri();R.eq(R.cal.cachedSukkiri().cycles,previous.cycles);
     R.must(/held/.test(R.cal.cachedSukkiri().details.cycles.note));
     R.must((await R.sk.writer.state()).history.at(-1).draft.intent.target.key==='sk_r1rr-cap-new');
    },previous);
    console.log('LIMIT R1R-CAP: valid 1025th retained row saves but collection read holds at 1024; no row or receipt discarded. Required before hosted cutover, not a dependency of N6 preparation.');
   });
   // Preserve the historical candidate-31 witness above. Only now install
   // candidate 35 in the disposable stack, without rewriting that evidence.
   await verify('R1R-CAP-A installs the bounded contract without changing historical records, receipts or sequence',async()=>{
    const before=await stateEvidence();
    await sql(await readFile(new URL('../operations/general-apps/35_calendar_collection_capacity.sql',import.meta.url),'utf8'));
    assert.equal(await stateEvidence(),before);
    const old=await b.client.rpc('ga_calendar_collection_read',{p_consumer:'cal',p_path:'cycles'});
    assert.equal(old.error?.code,'22023');assert.equal(old.data,null);
    const receipt=JSON.parse(await sql("select to_jsonb(r) from ga_private.calendar_shared_receipts r where auth_user_id="+lit(b.id)+" and target->>'key'='sk_r1rr-cap-new'"));
    const replay=await write(b,receipt.target,receipt.expected_revision,receipt.change,receipt.request_id);
    assert.equal(replay.status,'saved');assert.equal(replay.replayed,true);assert.equal(replay.applied_revision,receipt.applied_revision);
    assert.equal(await stateEvidence(),before);
   });
   await verify('R1R-CAP-A 1024th retained row confirms; exact 1025th rejection survives lost reply, offline reload and signed retry',async()=>{
    const where="user_id="+lit(a.id)+" and doc='calapp_sukkiri' and path='cycles' and owner_app='sukkiri'";
    const n=Number(await sql("select count(*) from akatsuki_state where "+where));assert.ok(n<1023);
    await sql("insert into akatsuki_state(user_id,doc,path,item_key,owner_app,updated_by,value,deleted_at) select "+lit(a.id)+",'calapp_sukkiri','cycles','sk_cap_a_hist_'||i,'sukkiri','sukkiri',jsonb_build_object('id','sk_cap_a_hist_'||i,'name','Retained history','kind','home','every',7,'anchor','2026-12-01'),now() from generate_series(1,"+(1023-n)+") i");
    const last=target('sukkiri','cycles','sk_cap_a_last');
    const saved=await write(a,last,null,put({id:last.key,name:'Last capacity slot',kind:'home',every:7,anchor:'2026-12-01'}));
    assert.equal(saved.status,'saved');
    const at=await remote(a,'cal','cycles');assert.equal(at.records.length,1024);
    const c=await open(a);
    const previous=await c.p.evaluate(async()=>{
     const R=Review;await R.cal.pullSukkiri();const cache=R.cal.cachedSukkiri();
     R.must(cache.details.cycles.note==='confirmed','1024-row cache was not confirmed');
     return cache;
    });
    assert.equal(previous.details.cycles.revision,at.revision);
    const draft=await c.p.evaluate(async home=>{
     const R=Review,w=R.sk.writer,initial=R.privateState(),next={...initial,cycles:[{...home,id:'cap-a-new',anchor:'2026-12-01'}]};
     await w.capture(initial,next);const d=(await w.state()).drafts[0];await R.prepareSk(d);
     return (await w.state()).drafts.find(x=>x.id===d.id);
    },home);
    const before=await stateEvidence();
    await c.p.evaluate(async d=>{const R=Review;R.loseNext('sukkiri');await R.reject(()=>R.sk.writer.run(d.id));},draft);
    const rejection=await ledger(a,draft.intent.requestId);
    assert.equal(rejection.length,1);assert.equal(rejection[0].reason,'collection_capacity');
    assert.deepEqual(rejection[0].target,draft.intent.target);assert.deepEqual(rejection[0].change,draft.intent.change);
    assert.equal(rejection[0].expected_revision,draft.intent.expectedRevision);
    assert.equal((await receipts(a,draft.intent.requestId)).length,0);
    assert.equal(await stateEvidence(),before);assert.deepEqual(await remote(a,'cal','cycles'),at);
    await reload(c.p,a);
    await c.p.evaluate(async ({draft,previous})=>{
     const R=Review,w=R.sk.writer;
     R.eq((await w.state()).drafts.find(x=>x.id===draft.id).intent,draft.intent);
     R.offline=true;await R.reject(()=>w.run(draft.id));await R.cal.pullSukkiri();
     R.eq(R.cal.cachedSukkiri().cycles,previous.cycles);
     R.eq(R.cal.cachedSukkiri().details.cycles.revision,previous.details.cycles.revision);
     R.must((await w.state()).local.cycles[0].id==='cap-a-new','local draft disappeared');
     R.offline=false;
     // Old caller must not reinterpret the new outcome as saved or discard
     // the pending request. The subsequent caller PR will recognize it.
     await R.reject(()=>w.run(draft.id));
     R.eq((await w.state()).drafts.find(x=>x.id===draft.id).intent,draft.intent);
     await R.cal.pullSukkiri();R.eq(R.cal.cachedSukkiri().cycles,previous.cycles);
    },{draft,previous});
    const intent=draft.intent,replay=await write(a,intent.target,intent.expectedRevision,intent.change,intent.requestId);
    assert.equal(replay.status,'rejected');assert.equal(replay.replayed,true);assert.equal(replay.rejection_code,'collection_capacity');
    assert.equal(replay.owner,a.id);assert.equal(replay.request_id,intent.requestId);assert.deepEqual(replay.change,intent.change);
    assert.deepEqual(await ledger(a,intent.requestId),rejection);assert.equal(await stateEvidence(),before);
   });
  }
  await verify('local browser transport isolation and private ledger access denial',async()=>{
   for(const e of probes){assert.deepEqual(e.escaped,[]);assert.deepEqual(e.errors,[]);}
   for(const actor of actors){const denied=await actor.client.from('calendar_shared_rejections').select('*');assert.ok(denied.error);assert.equal(denied.data,null);}
   assert.equal(await sql("select count(*) from akatsuki_state where user_id in ("+ids+") and value::text like '%private completion%'"),'0');
  });
 }finally{
  try{for(const c of contexts)await c.close();if(browser)await browser.close();}
  finally{await new Promise(resolve=>server.close(resolve));}
  // Test-only gates, always disabled before containment tests, no evidence deletion.
  await sql("update ga_private.calendar_shared_access set enabled=false where auth_user_id in ("+ids+");update ga_private.calendar_collection_access set enabled=false where auth_user_id in ("+ids+")");
 }
}
