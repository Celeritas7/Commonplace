// Combined candidate-35 qualification. Called only by the guarded disposable
// full-stack runner, after the complete historical review and CAP-A witness.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {join} from 'node:path';
import {chromium} from 'playwright';
import {platformRoot} from './local-stack-support.mjs';
import {assertSharedEvidenceUnchanged} from './acceptance-evidence.mjs';
import {capacityCallers} from './review-capacity-pins.mjs';

const lit=x=>"'"+String(typeof x==='object'?JSON.stringify(x):x).replaceAll("'","''")+"'";
const target=(app,path,key='')=>({doc:'calapp_sukkiri',app,path,key});
const put=value=>({op:'put',value});
const home={id:'cap-live',name:'Capacity home 日本語',days:7,last:Date.parse('2026-11-24T00:00Z'),anchor:'2026-12-01',wk:true,color:'#123456'};
const garbage={id:'cap-g',label:'Capacity paper 紙',short:'P',icon:'paper',days:[1],weeks:[]};
const localKey=(owner,app,path)=>(app==='cal'?'cal-n5r-c-v1:':'sk-n5r-d1-calendar-v1:')+owner+':'+path;
const rowWhere=(actor,app,path)=>"user_id="+lit(actor.id)+" and doc='calapp_sukkiri' and owner_app="+lit(app)+" and path="+lit(path);
export async function calendarCapacityReview({actors,local,sql,check,data}){
 const verify=(name,fn)=>check('R1R-CAP '+name,fn);
 assert.equal(local.url,'http://127.0.0.1:54321');
 assert.equal(actors.length,2);const [a,b]=actors;
 for(const actor of actors){assert.match(actor.id,/^[0-9a-f-]{36}$/);assert.ok(actor.token&&actor.refresh);}
 const ids=actors.map(x=>lit(x.id)).join(',');
 const where=" where user_id in ("+ids+")",ledgerWhere=" where auth_user_id in ("+ids+")";
 for(const [table,filter] of [['public.akatsuki_state',where],['ga_private.calendar_shared_access',ledgerWhere],['ga_private.calendar_collection_access',ledgerWhere],['ga_private.calendar_shared_receipts',ledgerWhere],['ga_private.calendar_shared_rejections',ledgerWhere]])
  assert.equal(await sql("select count(*) from "+table+filter),'0');
 const evidence=()=>sql("select jsonb_build_object('rows',(select coalesce(jsonb_agg(to_jsonb(s) order by user_id,doc,path,item_key),'[]') from public.akatsuki_state s"+where+"),'receipts',(select coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),'[]') from ga_private.calendar_shared_receipts r"+ledgerWhere+"),'clock',(select jsonb_build_object('last_value',last_value,'is_called',is_called) from akatsuki_seq))");
 const unchanged=async(before,label)=>assertSharedEvidenceUnchanged(before,await evidence(),label);
 const ledger=(actor,id)=>sql("select coalesce(jsonb_agg(to_jsonb(r)),'[]') from ga_private.calendar_shared_rejections r where auth_user_id="+lit(actor.id)+" and request_id="+lit(id)).then(JSON.parse);
 const receipts=(actor,id)=>sql("select coalesce(jsonb_agg(to_jsonb(r)),'[]') from ga_private.calendar_shared_receipts r where auth_user_id="+lit(actor.id)+" and request_id="+lit(id)).then(JSON.parse);
 const rawWrite=(actor,t,rev,change,id=randomUUID())=>actor.client.rpc('ga_calendar_shared_write',{p_target:t,p_expected_revision:rev,p_change:change,p_request_id:id});
 const write=async(...args)=>data(await rawWrite(...args),'CAP real write');
 const read=async(actor,t)=>data(await actor.client.rpc('ga_calendar_shared_read',{p_target:t}),'CAP real row');
 const rawCollection=(actor,consumer,path)=>actor.client.rpc('ga_calendar_collection_read',{p_consumer:consumer,p_path:path});
 const remote=async(...args)=>data(await rawCollection(...args),'CAP real collection');
 const gate=(table,col,paths)=>sql("insert into ga_private."+table+"(auth_user_id,"+col+",path,enabled,review_ref) values "+
  actors.flatMap(o=>Object.entries(paths).flatMap(([app,ps])=>ps.map(p=>"("+[lit(o.id),lit(app),lit(p),"true",lit('Disposable R1R-CAP')].join(',')+")"))).join(','));
 const enable=async()=>{
  await gate('calendar_shared_access','owner_app',{cal:['away','done','overrides','block','show','wm','cycles'],sukkiri:['cycles','garbage']});
  await gate('calendar_collection_access','consumer_app',{cal:['cycles','garbage'],sukkiri:['away','done','overrides','block','show','wm','garbage']});
 };
 const deny=async(actor,consumer,path)=>{const r=await rawCollection(actor,consumer,path);assert.equal(r.error?.code,'22023');assert.equal(r.error?.message,'calendar collection exceeds review limit');assert.equal(r.data,null);};
 const exactReject=async(actor,p,r,replayed=true)=>{
  assert.equal(r.protocol,'calendar.shared.v1');assert.equal(r.owner,actor.id);assert.equal(r.status,'rejected');
  assert.equal(r.replayed,replayed);assert.equal(r.rejection_code,'collection_capacity');assert.equal(r.request_id,p.requestId);
  assert.deepEqual(r.target,p.target);assert.deepEqual(r.change,p.change);
  assert.equal(r.expected_revision,p.expectedRevision);assert.equal(r.rejected_revision,p.expectedRevision);
  assert.equal(Object.hasOwn(r,'applied_revision'),false);assert.equal(Object.hasOwn(r,'applied_items'),false);
  const records=await ledger(actor,p.requestId);
  assert.equal(records.length,1);assert.equal(records[0].reason,'collection_capacity');
  assert.deepEqual(records[0].target,p.target);assert.deepEqual(records[0].change,p.change);
  assert.equal(records[0].expected_revision,p.expectedRevision);assert.equal((await receipts(actor,p.requestId)).length,0);
  return records;
 };
 const files=await capacityCallers();
 files.set('/sdk.js',await readFile(join(platformRoot,'node_modules/@supabase/supabase-js/dist/umd/supabase.js')));
 files.set('/review.js',await readFile(new URL('./review-1r/browser.js',import.meta.url)));
 const html='<!doctype html><html><head><meta charset="utf-8"><title>R1R-CAP real backend</title></head><body><main>R1R-CAP real signed controllers</main>'+
  ['/sdk.js','/calendar/calendar-writer.js','/calendar/calendar-collection-cache.js','/calendar/cal-adapter.js','/sukkiri/sukkiri-writer.js','/sukkiri/calendar-collection-cache.js','/sukkiri/sukkiri-adapter.js','/review.js'].map(x=>'<script src="'+x+'"></script>').join('')+'</body></html>';
 const server=createServer((req,res)=>{
  if(req.method!=='GET'){res.writeHead(405).end();return;}
  const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src http://127.0.0.1:54321; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"};
  if(req.url==='/'){res.writeHead(200,{...headers,'Content-Type':'text/html; charset=utf-8'}).end(html);return;}
  const body=files.get(req.url);if(!body){res.writeHead(404).end();return;}
  res.writeHead(200,{...headers,'Content-Type':'text/javascript; charset=utf-8'}).end(body);
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 let browser;const contexts=[],probes=[],origin='http://127.0.0.1:'+server.address().port;
 const config=actor=>({url:local.url,key:local.anon,actor:{id:actor.id,access_token:actor.token,refresh_token:actor.refresh}});
 const rebind=(p,actor)=>p.evaluate(c=>Review.bind(c),config(actor));
 const reload=async(p,actor)=>{await p.reload({waitUntil:'load'});await rebind(p,actor);};
 const open=async actor=>{
  const ctx=await browser.newContext({serviceWorkers:'block'});contexts.push(ctx);
  const p=await ctx.newPage(),errors=[],escaped=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))errors.push(m.text());});
  await p.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin===origin||u.origin===local.url)return route.continue();escaped.push(u.origin);return route.abort();});
  await p.goto(origin,{waitUntil:'load'});await rebind(p,actor);probes.push({errors,escaped});
  return p;
 };
 const stageHome=(p,c)=>p.evaluate(async c=>{
  const R=Review,w=R.sk.writer,old=await w.state(),before=old.local??R.privateState();
  await w.capture(before,{...before,cycles:[...before.cycles,c]});
  const d=(await w.state()).drafts.find(x=>x.desired.value?.id==='sk_'+c.id&&!x.intent);R.must(d);
  return R.prepareSk(d);
 },c);
 const stageCal=(p,path,value)=>p.evaluate(async ({path,value})=>{
  const R=Review,w=R.cal.writer,s=w.state(),before=s.view??R.view();
  await w.capture(before,{...before,[path]:value},s.reviews);
  const d=w.state().drafts.find(x=>x.target.path===path&&!x.intent);R.must(d);
  return R.prepareCal(d);
 },{path,value});
 const stageGarbage=(p,g)=>p.evaluate(async g=>{
  const R=Review,w=R.sk.writer,s=await w.state(),before=s.local??R.privateState();
  await w.capture(before,{...before,garbage:[...before.garbage,g]});
  const d=(await w.state()).drafts.find(x=>x.desired.value?.id===g.id&&!x.intent);R.must(d);
  return R.prepareSk(d);
 },g);
 const metrics=async(actor,path)=>{
  const w=rowWhere(actor,'sukkiri',path);
  return JSON.parse(await sql("select jsonb_build_object('n',count(*),'raw',coalesce(sum(octet_length(to_jsonb(s)::text)),0),'snapshots',coalesce(sum(octet_length(jsonb_build_object('protocol','calendar.shared.v1','owner',s.user_id,'target',jsonb_build_object('doc',s.doc,'app',s.owner_app,'path',s.path,'key',s.item_key),'revision',repeat('0',32),'record',to_jsonb(s))::text)),0)+greatest(count(*)-1,0)*2+2) from public.akatsuki_state s where "+w));
 };
 const slot=async(p,key,collection)=>p.evaluate(({key,collection})=>{
  const raw=localStorage.getItem(key);Review.must(raw!==null,'Complete cache missing');
  Review.eq(JSON.parse(raw).collection,collection);return new TextEncoder().encode(raw).length;
 },{key,collection});
 let p,savedHome,savedAway;
 try{
  browser=await chromium.launch();
  await verify('fresh signed accounts, separate reviewed gates and current pinned callers',async()=>{
   const denied=await rawCollection(a,'cal','cycles');assert.equal(denied.error?.code,'42501');
   assert.equal((await rawWrite(a,target('cal','away'),null,put([]))).error?.code,'42501');
   await enable();
   assert.equal((await remote(a,'cal','cycles')).status,'absent');
   assert.equal((await remote(b,'sukkiri','away')).status,'absent');
   p=await open(a);
  });
  await verify('actual 1024th-row publication and practical scalar sync preserve complete history and private data',async()=>{
   await sql("insert into public.akatsuki_state(user_id,doc,path,item_key,owner_app,updated_by,value,deleted_at) select "+lit(a.id)+",'calapp_sukkiri','cycles',k,'sukkiri','sukkiri',jsonb_build_object('id',k,'kind','home','name','Retained 日本語','every',7,'anchor','2026-12-01'),now() from (select 'sk_cap_hist_'||lpad(i::text,5,'0') k from generate_series(1,1023) i) q");
   const prepared=await p.evaluate(async home=>{
    const R=Review,w=R.sk.writer,initial=R.privateState(),next={...initial,cycles:[home],areas:[{id:'bed',ideal:'data:image/jpeg;base64,'+'x'.repeat(1300000)}],log:[{text:'private completion'}],points:123};
    await w.capture(initial,next);
    return R.prepareSk((await w.state()).drafts[0]);
   },home);
   const ca=await stageCal(p,'away',['2026-12-01']);
   const result=await p.evaluate(async ({prepared,ca})=>{
    const R=Review,w=R.sk.writer,cal=R.cal.writer;
    const [h,c]=await Promise.all([w.run(prepared.id),cal.run(ca.id)]);
    R.must(h.result.status==='saved'&&c.status==='saved','Valid at-boundary saves failed');
    await w.resolve(prepared.id,h,'confirm');await cal.resolve(ca.id,c,'confirm');
    await Promise.all([R.cal.pullSukkiri(),R.sk.pullCalendar()]);
    R.eq(R.cal.cachedSukkiri().cycles,R.project((await w.state()).local).cycles);
    R.eq(R.sk.calendarCache().away,['2026-12-01']);
    return [h.result,c];
   },{prepared,ca});
   [savedHome,savedAway]=result;
   assert.equal((await receipts(a,savedHome.request_id)).length,1);assert.equal((await receipts(a,savedAway.request_id)).length,1);
   const at=await remote(a,'cal','cycles');assert.equal(at.records.length,1024);
   assert.equal(at.records.filter(x=>x.record.deleted_at!==null).length,1023);
   assert.ok(await slot(p,localKey(a.id,'cal','cycles'),at)<=2400000);
   await slot(p,localKey(a.id,'sukkiri','away'),await remote(a,'sukkiri','away'));
  });
  await verify('1025th retained row exact rejection, lost reply, cold offline retry and immutable caller archival',async()=>{
   const next=await stageHome(p,{...home,id:'cap-extra'});
   const before=await evidence(),old=await remote(a,'cal','cycles');
   const local=await p.evaluate(async()=>{const R=Review,w=R.sk.writer;const d=(await w.state()).drafts.find(d=>d.intent);R.loseNext('sukkiri');await R.reject(()=>w.run(d.id));return (await w.state()).local;});
   const first=await ledger(a,next.intent.requestId);assert.equal(first.length,1);
   await unchanged(before,'row capacity rejection');
   await reload(p,a);
   const proof=await p.evaluate(async ({next,local})=>{
    const R=Review,w=R.sk.writer;R.eq((await w.state()).drafts.find(x=>x.id===next.id),next);
    R.offline=true;await R.reject(()=>w.run(next.id));await R.cal.pullSukkiri();
    R.eq((await w.state()).local,local);R.must(R.cal.cachedSukkiri().cycles.length===1);
    R.offline=false;const proof=await w.run(next.id);R.must(proof.result.status==='rejected'&&proof.result.replayed);
    await R.reject(()=>w.resolve(next.id,structuredClone(proof),'keep-rejected'));
    await R.reject(()=>w.resolve(next.id,proof,'confirm'));
    await w.resolve(next.id,proof,'keep-rejected');
    R.eq((await w.state()).local,local);R.eq((await w.state()).history.at(-1),{draft:next,resolution:'rejected-local-only',rejection:proof.result});
    return proof.result;
   },{next,local});
   assert.deepEqual(await exactReject(a,next.intent,proof),first);
   await unchanged(before,'exact replay and archive');
   assert.deepEqual(await remote(a,'cal','cycles'),old);
   await slot(p,localKey(a.id,'cal','cycles'),old);
   await reload(p,a);
   await p.evaluate(async ({next,proof,local})=>{const s=await Review.sk.writer.state();Review.eq(s.local,local);Review.eq(s.history.at(-1).rejection,proof);Review.must(s.drafts.every(x=>x.id!==next.id));},{next,proof,local});
   const changed=await rawWrite(a,next.intent.target,next.intent.expectedRevision,{...next.intent.change,value:{...next.intent.change.value,name:'different'}},next.intent.requestId);
   assert.equal(changed.error?.code,'22023');await unchanged(before,'changed UUID payload denial');
  });
  await verify('real backend cache growth under genuine Chromium origin quota preserves both callers and owner journals',async()=>{
   // Prepare independent local work; the only next operation on A is a
   // read-only refresh, not a local draft or history replacement.
   const pending=await stageCal(p,'wm',true);
   const other=await write(b,target('cal','away'),null,put(['2026-12-03']));assert.equal(other.status,'saved');
   await rebind(p,b);await p.evaluate(async()=>{const R=Review;R.eq(R.cal.writer.state().drafts,[]);R.must((await R.sk.writer.state()).local===null);await R.sk.pullCalendar();R.eq(R.sk.calendarCache().away,['2026-12-03']);});
   await rebind(p,a);
   const beforeLocal=await p.evaluate(async()=>({cal:Review.cal.writer.state(),sk:await Review.sk.writer.state()}));
   // Real same-key edits remain admissible at the row cap. Increase both
   // full snapshots while keeping their semantic data valid.
   const h=await read(a,savedHome.target);
   const larger=await write(a,h.target,h.revision,put({...h.record.value,name:'日本語'+'x'.repeat(20000)}));assert.equal(larger.status,'saved');
   const days=Array.from({length:1000},(_,i)=>new Date(Date.UTC(2027,0,1+i)).toISOString().slice(0,10));
   const c=await read(a,savedAway.target);const growth=await write(a,c.target,c.revision,put(days));assert.equal(growth.status,'saved');
   const newerHome=await remote(a,'cal','cycles'),newerAway=await remote(a,'sukkiri','away');
   assert.equal(newerHome.records.length,1024);
   const quota=await p.evaluate(()=>{
    const filler='cap-disposable-quota-filler';Review.must(localStorage.getItem(filler)===null);
    localStorage.setItem('calapp_sukkiri','historical unscoped bytes');
    const entries=Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)]));
    let lo=0,hi=6*1024*1024,hit=false;
    while(lo<hi){const mid=Math.ceil((lo+hi)/2);try{localStorage.setItem(filler,'x'.repeat(mid));lo=mid;}catch(e){if(e.name!=='QuotaExceededError')throw e;hit=true;hi=mid-1;}}
    Review.must(hit&&lo>0,'Actual Chromium origin quota not reached');
    localStorage.setItem(filler,'x'.repeat(lo));return {filler,entries};
   });
   const before=await evidence();
   const entries=()=>p.evaluate(filler=>Object.fromEntries(Object.keys(localStorage).filter(k=>k!==filler).sort().map(k=>[k,localStorage.getItem(k)])),quota.filler);
   await p.evaluate(async()=>{const R=Review;await Promise.all([R.cal.pullSukkiri(),R.sk.pullCalendar()]);R.must(/storage quota reached/.test(R.cal.cachedSukkiri().details.cycles.note),'Calendar quota hold not disclosed');R.must(/storage quota reached/.test(R.sk.calendarState().details.away.note),'Sukkiri quota hold not disclosed');});
   assert.deepEqual(await entries(),quota.entries);
   await reload(p,a);
   await p.evaluate(async before=>{const R=Review;R.offline=true;await Promise.all([R.cal.pullSukkiri(),R.sk.pullCalendar()]);R.eq(R.cal.writer.state(),before.cal);R.eq(await R.sk.writer.state(),before.sk);R.eq(R.sk.calendarCache().away,['2026-12-01']);R.eq(R.cal.cachedSukkiri().cycles.map(x=>x.id),['sk_cap-live']);},{...beforeLocal});
   assert.deepEqual(await entries(),quota.entries);
   await p.evaluate(async filler=>{const R=Review;localStorage.removeItem(filler);R.offline=false;await Promise.all([R.cal.pullSukkiri(),R.sk.pullCalendar()]);R.must(R.cal.cachedSukkiri().details.cycles.note==='confirmed');R.must(R.sk.calendarState().details.away.note==='confirmed');},quota.filler);
   await slot(p,localKey(a.id,'cal','cycles'),newerHome);await slot(p,localKey(a.id,'sukkiri','away'),newerAway);
   const after=await entries();
   for(const k of [localKey(a.id,'cal','cycles'),localKey(a.id,'sukkiri','away')])after[k]=quota.entries[k];
   assert.deepEqual(after,quota.entries);
   await p.evaluate(async ({before,pending})=>{const R=Review;R.eq(R.cal.writer.state(),before.cal);R.eq(await R.sk.writer.state(),before.sk);R.eq(R.cal.writer.state().drafts.find(x=>x.id===pending.id),pending);R.must(R.calls.every(c=>c.name!=='ga_calendar_shared_write'));},{before:beforeLocal,pending});
   await unchanged(before,'quota and offline cache recovery');
   await rebind(p,b);await p.evaluate(async()=>{const R=Review;R.eq(R.sk.calendarCache().away,['2026-12-03']);R.must((await R.sk.writer.state()).local===null);R.eq(R.cal.writer.state().drafts,[]);});
   await rebind(p,a);
  });
  await verify('historical over-limit collections are held; actual Calendar scalar capacity refusal archives without overwriting local view',async()=>{
   const oldHome=await remote(a,'cal','cycles'),oldAway=await remote(a,'sukkiri','away');
   await sql("insert into public.akatsuki_state(user_id,doc,path,item_key,owner_app,updated_by,value,deleted_at) values("+[lit(a.id),lit('calapp_sukkiri'),lit('cycles'),lit('sk_cap_legacy_extra'),lit('sukkiri'),lit('sukkiri'),lit({id:'sk_cap_legacy_extra',kind:'home',name:'Historical retained',every:7,anchor:'2026-12-01'})+'::jsonb','now()'].join(',')+")");
   // These extra keys are deliberately invalid historical scalar-path
   // structure. Fresh reviewed scalar puts cannot erase those tombstones.
   await sql("insert into public.akatsuki_state(user_id,doc,path,item_key,owner_app,updated_by,value,deleted_at) select "+lit(a.id)+",'calapp_sukkiri','away','historic_'||i,'cal','cal','[]'::jsonb,now() from generate_series(1,1024) i");
   await deny(a,'cal','cycles');await deny(a,'sukkiri','away');
   await p.evaluate(async()=>{const R=Review;await Promise.all([R.cal.pullSukkiri(),R.sk.pullCalendar()]);R.must(/reviewed server capacity/.test(R.cal.cachedSukkiri().details.cycles.note));R.must(/reviewed server capacity/.test(R.sk.calendarState().details.away.note));});
   await slot(p,localKey(a.id,'cal','cycles'),oldHome);await slot(p,localKey(a.id,'sukkiri','away'),oldAway);
   const prepared=await stageCal(p,'away',['2026-12-10']),before=await evidence(),state=await p.evaluate(()=>Review.cal.writer.state());
   await p.evaluate(async id=>{Review.loseNext('cal');await Review.reject(()=>Review.cal.writer.run(id));},prepared.id);
   const first=await ledger(a,prepared.intent.requestId);assert.equal(first.length,1);
   await unchanged(before,'historical scalar capacity refusal');
   await reload(p,a);
   const proof=await p.evaluate(async ({prepared,state})=>{
    const R=Review,w=R.cal.writer;R.eq(w.state(),state);
    R.offline=true;await R.reject(()=>w.run(prepared.id));await R.sk.pullCalendar();R.offline=false;
    const proof=await w.run(prepared.id);R.must(proof.status==='rejected'&&proof.replayed);
    await R.reject(()=>w.resolve(prepared.id,structuredClone(proof),'keep-rejected'));
    await w.resolve(prepared.id,proof,'keep-rejected');
    const closed=w.state();R.eq(closed.view,state.view);R.eq(closed.reviews,state.reviews);R.eq(closed.localDrafts,state.localDrafts);R.eq(closed.localHistory,state.localHistory);
    R.eq(closed.drafts,state.drafts.filter(x=>x.id!==prepared.id));
    R.eq(closed.history.at(-1),{draft:prepared,resolution:'rejected-local-only',rejection:proof});
    return proof;
   },{prepared,state});
   assert.deepEqual(await exactReject(a,prepared.intent,proof),first);
   await unchanged(before,'historical scalar replay and archive');
   await slot(p,localKey(a.id,'cal','cycles'),oldHome);await slot(p,localKey(a.id,'sukkiri','away'),oldAway);
   const old=await write(a,savedHome.target,savedHome.expected_revision,savedHome.change,savedHome.request_id);
   assert.equal(old.status,'saved');assert.equal(old.replayed,true);assert.equal(old.applied_revision,savedHome.applied_revision);
   await unchanged(before,'historical receipt replay');
  });
  await verify('independent raw-row byte boundary rejects valid fresh Sukkiri publication before mutation',async()=>{
   await sql("insert into public.akatsuki_state(user_id,doc,path,item_key,owner_app,updated_by,value,deleted_at) select "+lit(b.id)+",'calapp_sukkiri','cycles',k,'sukkiri','sukkiri',jsonb_build_object('id',k,'kind','home','name',repeat('x',32000),'every',7,'anchor','2026-12-01'),now() from (select 'sk_cap_bytes_'||lpad(i::text,5,'0') k from generate_series(1,64) i) q");
   const sizes=await metrics(b,'cycles');assert.equal(sizes.n,64);assert.ok(sizes.raw<=2097152&&sizes.raw+32000>2097152&&sizes.snapshots+33000<2398976,JSON.stringify(sizes));
   const at=await remote(b,'cal','cycles');assert.equal(at.status,'deleted');assert.equal(at.records.length,64);
   const page=await open(b);await page.evaluate(()=>Review.cal.pullSukkiri());await slot(page,localKey(b.id,'cal','cycles'),at);
   const prepared=await stageHome(page,{...home,id:'cap-raw',name:'x'.repeat(32000)});
   const before=await evidence();
   const proof=await page.evaluate(async d=>{const w=Review.sk.writer,proof=await w.run(d.id);Review.must(proof.result.status==='rejected'&&!proof.result.replayed);await w.resolve(d.id,proof,'keep-rejected');Review.eq((await w.state()).history.at(-1).rejection,proof.result);return proof.result;},prepared);
   await exactReject(b,prepared.intent,proof,false);await unchanged(before,'raw bytes');assert.deepEqual(await metrics(b,'cycles'),sizes);
   await slot(page,localKey(b.id,'cal','cycles'),at);
  });
  await verify('snapshot-envelope byte boundary independently refuses publication while raw row bytes fit',async()=>{
   const w=rowWhere(b,'sukkiri','garbage');
   await sql("insert into public.akatsuki_state(user_id,doc,path,item_key,owner_app,updated_by,value,deleted_at) select "+lit(b.id)+",'calapp_sukkiri','garbage',k,'sukkiri','sukkiri',jsonb_build_object('id',k,'label','','days',jsonb_build_array(1),'weeks','[]'::jsonb),now() from (select 'g_cap_'||lpad(i::text,5,'0')||repeat('k',175) k from generate_series(1,1000) i) q");
   const first=await metrics(b,'garbage'),padding=Math.floor((2390000-first.snapshots)/first.n);assert.ok(padding>0);
   await sql("update public.akatsuki_state set value=jsonb_set(value,'{label}',to_jsonb(repeat('x',"+padding+"))),updated_by=owner_app where "+w);
   const sizes=await metrics(b,'garbage');assert.equal(sizes.n,1000);assert.ok(sizes.raw+30000<2097152&&sizes.snapshots<2398976&&sizes.snapshots+20000>2398976,JSON.stringify(sizes));
   const at=await remote(b,'cal','garbage');assert.equal(at.status,'deleted');assert.equal(at.records.length,1000);
   // Fresh context: the complete two-path cache must fit this disposable
   // Chromium origin. Do not evict either path to make a test pass.
   const checkPage=await open(b);
   await checkPage.evaluate(()=>Review.cal.pullSukkiri());
   await slot(checkPage,localKey(b.id,'cal','garbage'),at);
   const prepared=await stageGarbage(checkPage,{...garbage,id:'cap-envelope',label:'x'.repeat(20000)});
   const before=await evidence();
   const proof=await checkPage.evaluate(async d=>{const w=Review.sk.writer,proof=await w.run(d.id);Review.must(proof.result.status==='rejected');await w.resolve(d.id,proof,'keep-rejected');return proof.result;},prepared);
   await exactReject(b,prepared.intent,proof,false);await unchanged(before,'snapshot bytes');assert.deepEqual(await metrics(b,'garbage'),sizes);
   await slot(checkPage,localKey(b.id,'cal','garbage'),at);
   // Reproduce existing oversized historical envelope without deleting
   // the original cache or treating a read error as deletion.
   await sql("insert into public.akatsuki_state(user_id,doc,path,item_key,owner_app,updated_by,value,deleted_at) values("+[lit(b.id),lit('calapp_sukkiri'),lit('garbage'),lit(prepared.intent.target.key),lit('sukkiri'),lit('sukkiri'),lit(prepared.intent.change.value)+'::jsonb','now()'].join(',')+")");
   const over=await metrics(b,'garbage');assert.ok(over.n<=1024&&over.raw<=2097152&&over.snapshots>2398976,JSON.stringify(over));
   const preserved=await evidence();await deny(b,'cal','garbage');
   await checkPage.evaluate(async()=>{await Review.cal.pullSukkiri();Review.must(/reviewed server capacity/.test(Review.cal.cachedSukkiri().details.garbage.note));});
   await slot(checkPage,localKey(b.id,'cal','garbage'),at);await unchanged(preserved,'oversized historical envelope read');
  });
  await verify('account-scoped exact evidence and private ledgers remain isolated; all real browser requests stay local',async()=>{
   for(const actor of actors){
    const r=await actor.client.from('calendar_shared_rejections').select('*');assert.ok(r.error);assert.equal(r.data,null);
   }
   assert.equal(await sql("select count(*) from public.akatsuki_state"+where+" and value::text like '%private completion%'"),'0');
   for(const e of probes){assert.deepEqual(e.escaped,[]);assert.deepEqual(e.errors,[]);}
  });
 }finally{
  try{for(const c of contexts)await c.close();if(browser)await browser.close();}
  finally{await new Promise(resolve=>server.close(resolve));}
  await sql("update ga_private.calendar_shared_access set enabled=false"+ledgerWhere+";update ga_private.calendar_collection_access set enabled=false"+ledgerWhere);
 }
}
