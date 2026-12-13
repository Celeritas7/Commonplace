// C4-R-B calls the exact prepared client factories through real signed local
// Supabase sessions. Full adapter/sync/render ordering is tested separately in
// Roadmap; this fixture does not replace or simulate that UI integration.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {join} from 'node:path';
import {chromium} from 'playwright';
import {platformRoot} from './local-stack-support.mjs';
import {assertSharedEvidenceUnchanged} from './acceptance-evidence.mjs';
import {exactCallerFiles} from './roadmap-exact-callers-pins.mjs';
import {review3StudyCaller} from './review3-study-pins.mjs';
import {installExactCallerPublisher} from './roadmap-exact-callers-publisher.mjs';

const lit=x=>"'"+String(typeof x==='object'?JSON.stringify(x):x).replaceAll("'","''")+"'";
const expected=(seq,kind,outcome,replayed=false)=>({seq,kind,status:'delivered',outcome,replayed});
const signed=actor=>({id:actor.id,access_token:actor.token,refresh_token:actor.refresh});

export async function roadmapExactCallersAcceptance({actors,local,sql,check,data,client,withBlockedWriter,legacyActor}){
 assert.equal(local.url,'http://127.0.0.1:54321');assert.equal(actors.length,2);
 const [a,b]=actors,day='2026-11-30',nextDay='2026-12-01',task=randomUUID(),deletedTask=randomUUID();
 for(const actor of actors){assert.match(actor.id,/^[0-9a-f-]{36}$/);assert.ok(actor.token&&actor.refresh);}
 const verify=(name,fn)=>check('C4-R-B '+name,fn),ids=actors.map(x=>lit(x.id)).join(',');
 const clock=()=>sql("select jsonb_build_object('last_value',last_value,'is_called',is_called) from akatsuki_seq");
 const tables=[['akatsuki_requests','seq'],['akatsuki_links','id'],['akatsuki_cursors','user_id,app'],['roadmap_suggestions','id'],['roadmap_suggestion_answers','id'],['roadmap_study_sessions','id'],['roadmap_tasks','id'],
  ['ga_private.roadmap_consumer_access','auth_user_id,from_app,kind'],['ga_private.roadmap_study_sources','auth_user_id,from_app'],['ga_private.roadmap_consumer_received','auth_user_id,seq'],['ga_private.roadmap_consumer_acknowledged','auth_user_id,seq'],['ga_private.roadmap_answer_receipts','auth_user_id,request_id'],['ga_private.roadmap_study_report_receipts','auth_user_id,seq'],['ga_private.roadmap_study_report_pairs','auth_user_id,task_id,day_key']];
 const evidence=(protocolOnly=false)=>sql("select jsonb_build_object("+tables.filter(([t])=>!protocolOnly||!['roadmap_tasks','roadmap_study_sessions'].includes(t)).map(([t,order])=>lit(t)+",(select coalesce(jsonb_agg(to_jsonb(r) order by "+order+"),'[]') from "+t+" r where "+(t.startsWith('ga_private.')?'auth_user_id':'user_id')+" in ("+ids+"))").join(',')+",'clock',(select jsonb_build_object('last_value',last_value,'is_called',is_called) from akatsuki_seq))");
 const row=seq=>sql('select to_jsonb(r) from akatsuki_requests r where seq='+seq).then(JSON.parse);
 const count=(table,where)=>sql('select count(*) from '+table+' where '+where);
 const deny=(r,code='42501')=>{assert.equal(r.error?.code,code);assert.equal(r.data,null);};
 const privateStatus=seq=>a.client.rpc('ga_roadmap_consumer_status',{p_seq:seq}).then(r=>data(r,'C4-R-B private sender status'));
 const insertEvent=async(owner,from,kind,address,payload,key)=>{
  const n=await sql('with i as (insert into akatsuki_requests(user_id,from_app,to_app,kind,src_addr,payload,idempotency_key) values('+[lit(owner.id),lit(from),"'rm'",lit(kind),lit(address),lit(payload),lit(key)].join(',')+') returning seq) select seq from i');
  assert.match(n,/^[1-9][0-9]*$/);return Number(n);
 };
 const suggestion=async(action,reason=null)=>{
  const id='c4rb-'+randomUUID(),address={board_id:'wf',item_key:'study:日本語',sub_id:'one',opaque:{keep:'exact'}},at='2026-11-30T01:00:00Z';
  await sql('insert into roadmap_suggestions(id,user_id,rm_task_id,task,title,say,until) values('+[lit(id),lit(a.id),lit(task),lit(address),"'C4-R-B answer'","'Keep 日本語'","now()+interval '1 day'"].join(',')+')');
  const seq=await insertEvent(a,'wf','suggestion.answered',{suggestion_id:id,opaque:{retained:true}},{suggestion_id:id,action,reason,at,app:'wf'},'wf:ans:'+id);
  return {suggestion_id:id,action,reason,at,seq,from_app:'wf',day_key:day};
 };
 const files=await exactCallerFiles();
 files.set('/sdk.js',await readFile(join(platformRoot,'node_modules/@supabase/supabase-js/dist/umd/supabase.js')));
 const historicalBrowser=await readFile(new URL('./roadmap-exact-callers/browser.js',import.meta.url));
 files.set('/review.js',historicalBrowser);
 files.set('/roadmap/review3-study-caller.mjs',await review3StudyCaller());
 const historicalImport="'./roadmap/study-caller.mjs'",source=historicalBrowser.toString('utf8');
 assert.equal(source.split(historicalImport).length,2);
 files.set('/review3.js',Buffer.from(source.replace(historicalImport,"'./roadmap/review3-study-caller.mjs'")));
 const html='<!doctype html><html><head><meta charset="utf-8"><title>C4-R-B disposable callers</title></head><body><main>Exact prepared callers with real local sessions</main><script src="/sdk.js"></script><script type="module" src="/review.js"></script></body></html>';
 const server=createServer((req,res)=>{
  if(req.method!=='GET'){res.writeHead(405).end();return;}
  const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src http://127.0.0.1:54321; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"};
  if(req.url==='/'||req.url==='/review3'){res.writeHead(200,{...headers,'Content-Type':'text/html; charset=utf-8'}).end(req.url==='/'?html:html.replace('src="/review.js"','src="/review3.js"'));return;}
  const body=files.get(req.url);if(!body){res.writeHead(404).end();return;}
  res.writeHead(200,{...headers,'Content-Type':'text/javascript; charset=utf-8'}).end(body);
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 const origin='http://127.0.0.1:'+server.address().port,contexts=[],probes=[];
 let browser,cleanupPublisher,p,q,s,skip,firstIntent,secondIntent,studySeq,studyIntent,studyRaw,studyLaunch,boundSeq,boundEffect;
 const config=actor=>({url:local.url,key:local.anon,actor:signed(actor)});
 const bind=(page,actor)=>page.evaluate(c=>ExactReview.bind(c),config(actor));
 const reload=async(page,actor)=>{await page.reload({waitUntil:'load'});await bind(page,actor);};
 const open=async(actor,review3=false)=>{
  const context=await browser.newContext({serviceWorkers:'block'});contexts.push(context);
  const page=await context.newPage(),errors=[],escaped=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))errors.push(m.text());});
  await page.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin===origin||u.origin===local.url)return route.continue();escaped.push(u.origin);return route.abort();});
  await page.goto(origin+(review3?'/review3':''),{waitUntil:'load'});await page.waitForFunction(()=>!!globalThis.ExactReview?.bind);await bind(page,actor);probes.push({errors,escaped});return page;
 };
 const prepare=(page,payload)=>page.evaluate(payload=>ExactReview.answers.prepare(payload),payload);
 const answerRun=(page,intent)=>page.evaluate(async intent=>{const R=ExactReview;R.answerResult=await R.answers.run(intent);return R.answerResult;},intent);
 const answerConfirm=page=>page.evaluate(async()=>{const R=ExactReview;await R.answers.confirm(R.answerResult);R.answers.acknowledge(R.answerResult);return R.calls.filter(c=>c.name==='ga_roadmap_ack_consumer_event').at(-1).body;});
 const arm=(page,name,mode)=>page.evaluate(({name,mode})=>ExactReview.arm(name,mode),{name,mode});
 const journals=page=>page.evaluate(()=>ExactReview.journals());
 const waitHeld=async page=>{await page.waitForFunction(()=>ExactReview.held||ExactReview.holdFailure);assert.equal(await page.evaluate(()=>ExactReview.holdFailure),null);};
 const holdAnswer=async(page,intent)=>{
  await arm(page,'ga_roadmap_receive_suggestion_event','hold');
  await page.evaluate(intent=>{const R=ExactReview;R.flight=R.answers.run(intent).then(result=>{R.answerResult=result;return {ok:true,result};},error=>({ok:false,error:{message:error.message,code:error.code??null}}));},intent);
  await waitHeld(page);
 };
 const release=page=>page.evaluate(async()=>{const R=ExactReview;R.must(R.held&&R.release);R.release();return await R.flight;});
 const senderLaunch=async(page,taskId,logicalDay,lose=false)=>page.evaluate(async({taskId,logicalDay,lose})=>{
  const R=ExactReview,owner=R.answers.context().owner;
  const url=R.studyLaunchUrl('https://celeritas7.github.io/Japanese_study_app_advanced/',taskId,logicalDay,owner,crypto.randomUUID(),'https://celeritas7.github.io/Roadmap_advanced/');
  R.caller.init(url);if(lose)R.arm('akatsuki_publish','lose');
  const result=lose?await R.reject(()=>R.caller.complete({durationMin:17,feedback:{mode:'goi',words:20,correct:16}})):await R.caller.complete({durationMin:17,feedback:{mode:'goi',words:20,correct:16}});
  return {url,result,intent:R.caller.list().at(-1),journals:R.journals()};
 },{taskId,logicalDay,lose});
 const eventFor=intent=>sql('select seq from akatsuki_requests where user_id='+lit(intent.owner)+' and idempotency_key='+lit(intent.effect.idempotency_key)).then(Number);
 const studyRun=(page,seq,taskId=task,logicalDay=nextDay)=>page.evaluate(async event=>{const R=ExactReview;R.studyIntent=R.reports.prepare(event);R.studyResult=await R.reports.run(R.studyIntent);return R.studyResult;},{seq,taskId,day:logicalDay});

 try{
  browser=await chromium.launch();
  await verify('fresh signed accounts and exact caller pins retain default-deny consumer gates',async()=>{
   for(const table of ['ga_private.roadmap_consumer_access','ga_private.roadmap_consumer_received','ga_private.roadmap_consumer_acknowledged'])assert.equal(await count(table,'auth_user_id in ('+ids+')'),'0');
   await sql('insert into roadmap_tasks(id,user_id,title) values('+lit(task)+','+lit(a.id)+",'C4-R-B retained study'),("+lit(deletedTask)+','+lit(a.id)+",'C4-R-B deletion probe')");
   cleanupPublisher=await installExactCallerPublisher({sql,actors});
   let visible=false;
   for(let attempt=0;attempt<30;attempt++){
    const probe=await a.client.rpc('akatsuki_publish',{p:{}});
    if(probe.error?.code==='AK106'){visible=true;break;}
    assert.equal(probe.error?.code,'PGRST202','Unexpected publisher schema probe result');
    await new Promise(resolve=>setTimeout(resolve,100));
   }
   assert.ok(visible,'Exact publisher RPC schema did not refresh');
   await sql('insert into akatsuki_vocab(user_id,ns,id,schema) values '+actors.flatMap(actor=>[
    ['kind','suggestion.answered',{required:['suggestion_id','action','at','app'],optional:['reason']}],['enum','answer_action',{values:['start','skip','dismiss']}],
    ['kind','session.completed',{required:['task_id','day_key','duration','mode'],optional:['words','level','correct','test_type','source']}],['enum','jlpt_mode',{values:['goi','kanji','self_study','srs']}]]
    .map(([ns,id,schema])=>'('+[lit(actor.id),lit(ns),lit(id),lit(schema)].join(',')+')')).join(',')+' on conflict(user_id,ns,id) do update set schema=excluded.schema');
   skip=await suggestion('skip','Keep 日本語');p=await open(a);q=await open(a);s=await open(a);
   firstIntent=await prepare(p,skip);const before=await evidence(),localBefore=await journals(p);
   assert.equal((await p.evaluate(p=>ExactReview.reject(()=>ExactReview.answers.run(p)),firstIntent)).code,'42501');
   assert.deepEqual(await journals(p),localBefore);assertSharedEvidenceUnchanged(before,await evidence(),'C4-R-B default deny');
   await sql('insert into ga_private.roadmap_consumer_access values '+actors.flatMap(actor=>['wf','jlpt'].map(from=>'('+[lit(actor.id),lit(from),lit(from==='wf'?'suggestion.answered':'session.completed'),'true',lit('Disposable C4-R-B')].join(',')+')')).join(',')+';insert into ga_private.roadmap_study_sources values '+actors.map(actor=>'('+lit(actor.id)+",'jlpt','japanese-study-app-advanced',true,'request','Disposable C4-R-B')").join(','));
   deny(await b.client.rpc('ga_roadmap_receive_suggestion_event',{p_seq:skip.seq,p_request_id:randomUUID(),p_day_key:day}));
   deny(await client().rpc('ga_roadmap_ack_consumer_event',{p_seq:skip.seq}));
  });
  await verify('two actual caller devices retain the first committed day and publish one exact concurrent skip follow-up',async()=>{
   secondIntent=await prepare(q,{...skip,day_key:nextDay});assert.notEqual(secondIntent.requestId,firstIntent.requestId);
   const localBefore=await Promise.all([journals(p),journals(q)]);
   await holdAnswer(p,firstIntent);await holdAnswer(q,secondIntent);
   const results=await Promise.all([release(p),release(q)]);assert.ok(results.every(r=>r.ok));
   for(const result of results)assert.deepEqual(result.result.normalized,skip);
   assert.deepEqual(await Promise.all([journals(p),journals(q)]),localBefore);
   assert.equal(await count('roadmap_suggestion_answers','user_id='+lit(a.id)+' and seq='+skip.seq),'1');
   assert.equal(await count('ga_private.roadmap_answer_receipts','auth_user_id='+lit(a.id)+' and seq='+skip.seq),'1');
   const outgoing=JSON.parse(await sql('select coalesce(jsonb_agg(to_jsonb(r)),\'[]\') from akatsuki_requests r where user_id='+lit(a.id)+" and from_app='rm' and kind='task.skipped'"));
   assert.equal(outgoing.length,1);assert.equal(outgoing[0].idempotency_key,'rm:answer:'+firstIntent.requestId);assert.equal(outgoing[0].src_clock,null);
   const savedEffect=JSON.parse(await sql('select effect from ga_private.roadmap_consumer_received where auth_user_id='+lit(a.id)+' and seq='+skip.seq));
   assert.deepEqual(Object.fromEntries(Object.keys(savedEffect).map(k=>[k,outgoing[0][k]])),savedEffect);
   const attempts=await Promise.all([p,q].map(page=>page.evaluate(()=>ExactReview.calls.filter(c=>c.name==='akatsuki_publish'))));
   for(const attempted of attempts){assert.equal(attempted.length,1);assert.equal(attempted[0].status,200);assert.deepEqual(attempted[0].args,{p:savedEffect});}
   assert.deepEqual(attempts.map(([attempt])=>attempt.body[0].status).sort(),['pending','skipped']);
   const unrelated=await suggestion('dismiss'),unrelatedBefore=await row(unrelated.seq),beforeClock=await clock();
   const proofs=await Promise.all([answerConfirm(p),answerConfirm(q)]);
   assert.deepEqual(proofs.sort((x,y)=>Number(x.replayed)-Number(y.replayed)),[expected(skip.seq,'suggestion.answered','applied'),expected(skip.seq,'suggestion.answered','applied',true)]);
   assert.equal(await clock(),beforeClock);assert.deepEqual(await row(unrelated.seq),unrelatedBefore);
   const delivered=await row(skip.seq);assert.equal(delivered.status,'delivered');assert.equal(delivered.reply,null);assert.equal(delivered.reply_seq,null);
   assert.equal(await count('ga_private.roadmap_consumer_acknowledged','auth_user_id='+lit(a.id)+' and seq='+skip.seq),'1');
   assert.deepEqual(await Promise.all([journals(p),journals(q)]),[{},{}]);
  });
  await verify('committed acknowledgement loss survives a cold browser retry without replacing journal identity or consuming a clock',async()=>{
   const payload=await suggestion('dismiss'),intent=await prepare(p,payload);await answerRun(p,intent);
   await p.evaluate(()=>ExactReview.reject(()=>ExactReview.answers.acknowledge(ExactReview.answerResult)));
   const beforeLocal=await journals(p);await arm(p,'ga_roadmap_ack_consumer_event','lose');
   await p.evaluate(()=>ExactReview.reject(()=>ExactReview.answers.confirm(ExactReview.answerResult)));
   assert.deepEqual(await journals(p),beforeLocal);assert.deepEqual(await privateStatus(payload.seq),expected(payload.seq,'suggestion.answered','applied',true));
   const before=await evidence();await reload(p,a);await p.evaluate(()=>ExactReview.now=Date.parse('2027-02-05T19:00:00Z'));
   const retry=await prepare(p,{...payload,day_key:'2027-02-05'});assert.deepEqual(retry,intent);
   await answerRun(p,retry);assert.deepEqual(await answerConfirm(p),expected(payload.seq,'suggestion.answered','applied',true));
   assert.deepEqual(await journals(p),{});assertSharedEvidenceUnchanged(before,await evidence(),'C4-R-B cold exact acknowledgement replay');
  });
  await verify('actual consumer refuses legacy reply-shaped proof and retains its original journal until exact private confirmation',async()=>{
   const payload=await suggestion('dismiss'),intent=await prepare(p,payload);await answerRun(p,intent);const beforeLocal=await journals(p);
   await arm(p,'ga_roadmap_ack_consumer_event','legacy-ack');
   await p.evaluate(()=>ExactReview.reject(()=>ExactReview.answers.confirm(ExactReview.answerResult)));
   await p.evaluate(()=>ExactReview.reject(()=>ExactReview.answers.acknowledge(ExactReview.answerResult)));
   assert.deepEqual(await journals(p),beforeLocal);
   const before=await evidence();assert.deepEqual(await answerConfirm(p),expected(payload.seq,'suggestion.answered','applied',true));assertSharedEvidenceUnchanged(before,await evidence(),'C4-R-B old proof hold');
   if(legacyActor){
    const old=await row(22000010);assert.ok(old.reply&&old.reply_seq);
    deny(await legacyActor.client.rpc('ga_roadmap_consumer_status',{p_seq:22000010}),'40001');assert.deepEqual(await row(22000010),old);
   }
  });
  await verify('actual study sender cold-retries a lost publication and the consumer confirms immutable outcome beside newer local work',async()=>{
   const launch=await senderLaunch(s,task,nextDay,true);studyLaunch=launch.url;studyIntent=launch.intent;studyRaw=launch.journals;studySeq=await eventFor(studyIntent);assert.ok(studySeq>0);
   assert.equal((await row(studySeq)).reply,null);assert.equal((await row(studySeq)).reply_seq,null);
   await reload(s,a);await s.evaluate(()=>ExactReview.now=Date.parse('2027-03-15T15:00:00Z'));
   const pending=await s.evaluate(async({url,intent})=>{const R=ExactReview;const handshake=R.caller.init(url);R.eq(handshake,intent);const value=await R.caller.retry(intent);return {value,journals:R.journals(),published:R.calls.filter(c=>c.name==='akatsuki_publish').length};},{url:studyLaunch,intent:studyIntent});
   assert.equal(pending.value,false);assert.equal(pending.published,0);assert.deepEqual(pending.journals,studyRaw);
   const first=await studyRun(p,studySeq);assert.equal(first.outcome,'reported');assert.equal(first.deliveryOutcome,'reported');
   await p.evaluate(()=>ExactReview.reject(()=>ExactReview.reports.acknowledge(ExactReview.studyResult)));
   await sql('update roadmap_study_sessions set feedback=feedback||'+lit({notes:'Keep newer local 日本語 work'})+'::jsonb where user_id='+lit(a.id)+' and task_id='+lit(task)+' and day_key='+lit(nextDay));
   await reload(p,a);const replay=await studyRun(p,studySeq);assert.equal(replay.outcome,'superseded');assert.equal(replay.deliveryOutcome,'reported');assert.equal(replay.session.feedback.notes,'Keep newer local 日本語 work');
   const beforeClock=await clock();
   const proof=await p.evaluate(async()=>{const R=ExactReview;await R.reports.confirm(R.studyResult);R.reports.acknowledge(R.studyResult);return R.calls.filter(c=>c.name==='ga_roadmap_ack_consumer_event').at(-1).body;});
   assert.deepEqual(proof,expected(studySeq,'session.completed','reported'));assert.equal(await clock(),beforeClock);
   assert.deepEqual(await privateStatus(studySeq),expected(studySeq,'session.completed','reported',true));
   assert.equal((await row(studySeq)).reply,null);assert.equal((await row(studySeq)).reply_seq,null);
   assert.equal(await count('akatsuki_requests','user_id='+lit(a.id)+' and idempotency_key='+lit(studyIntent.effect.idempotency_key)),'1');
  });
  await verify('study sender rejects old public and private reply evidence, lost status and delayed A-to-B-to-A responses',async()=>{
   const before=await evidence();
   await arm(s,'ga_roadmap_consumer_status','legacy-ack');
   await s.evaluate(intent=>ExactReview.reject(()=>ExactReview.caller.retry(intent)),studyIntent);assert.deepEqual(await journals(s),studyRaw);
   await sql('update akatsuki_requests set reply='+lit({protocol:'roadmap.consumer.v1',request_seq:studySeq,kind:'session.completed',status:'reported'})+'::jsonb,reply_seq='+studySeq+' where seq='+studySeq);
   const callsBefore=await s.evaluate(()=>ExactReview.calls.filter(c=>c.name==='ga_roadmap_consumer_status').length);
   await s.evaluate(intent=>ExactReview.reject(()=>ExactReview.caller.retry(intent)),studyIntent);
   assert.equal(await s.evaluate(()=>ExactReview.calls.filter(c=>c.name==='ga_roadmap_consumer_status').length),callsBefore);
   assert.deepEqual(await journals(s),studyRaw);await sql('update akatsuki_requests set reply=null,reply_seq=null where seq='+studySeq);
   await arm(s,'ga_roadmap_consumer_status','lose');await s.evaluate(intent=>ExactReview.reject(()=>ExactReview.caller.retry(intent)),studyIntent);assert.deepEqual(await journals(s),studyRaw);
   await arm(s,'ga_roadmap_consumer_status','hold');
   await s.evaluate(intent=>{const R=ExactReview;R.flight=R.caller.retry(intent).then(value=>({ok:true,value}),error=>({ok:false,error:error.message}));},studyIntent);await waitHeld(s);
   await bind(s,b);assert.deepEqual(await s.evaluate(()=>ExactReview.caller.list()),[]);await bind(s,a);
   const delayed=await release(s);assert.equal(delayed.ok,false);assert.match(delayed.error,/Account changed/);assert.deepEqual(await journals(s),studyRaw);
   await reload(s,a);await s.evaluate(()=>ExactReview.now=Date.parse('2028-01-01T00:00:00Z'));
   assert.equal(await s.evaluate(intent=>ExactReview.caller.retry(intent),studyIntent),true);
   const confirmed=Object.values(await journals(s)).map(JSON.parse).find(x=>x.launch===studyIntent.launch);assert.deepEqual(confirmed,{...studyIntent,confirmed:true});
   assert.deepEqual(await s.evaluate(()=>ExactReview.caller.list()),[]);assertSharedEvidenceUnchanged(before,await evidence(),'C4-R-B sender fail-closed retries');
  });
  await verify('consumer account epochs preserve saved answers across delayed receive and acknowledgement owner changes',async()=>{
   const payload=await suggestion('dismiss'),intent=await prepare(p,payload),beforeLocal=await journals(p);
   await holdAnswer(p,intent);await bind(p,b);assert.deepEqual(await p.evaluate(()=>ExactReview.answers.list()),[]);await bind(p,a);
   const receive=await release(p);assert.equal(receive.ok,false);assert.match(receive.error.message,/Account changed/);assert.deepEqual(await journals(p),beforeLocal);
   await answerRun(p,intent);await arm(p,'ga_roadmap_ack_consumer_event','hold');
   await p.evaluate(()=>{const R=ExactReview;R.flight=R.answers.confirm(R.answerResult).then(()=>({ok:true}),error=>({ok:false,error:error.message}));});await waitHeld(p);
   await bind(p,b);await bind(p,a);const ack=await release(p);assert.equal(ack.ok,false);assert.match(ack.error,/Account changed/);assert.deepEqual(await journals(p),beforeLocal);
   const before=await evidence();await reload(p,a);await answerRun(p,intent);await answerConfirm(p);assert.deepEqual(await journals(p),{});assertSharedEvidenceUnchanged(before,await evidence(),'C4-R-B restored owner exact retry');
  });
  await verify('Postgres role and JWT-claim probes recheck owner, clock and deleted task after lock waits on an actual signed caller receipt',async()=>{
   const launch=await senderLaunch(s,deletedTask,'2026-12-02');assert.equal(launch.result,false);
   const seq=await eventFor(launch.intent);await studyRun(p,seq,deletedTask,'2026-12-02');
   const before=await evidence(true),beforeLocal=await journals(p),senderLocal=await journals(s);
   const claim="set local role authenticated;select set_config('request.jwt.claim.sub',"+lit(a.id)+",true);select set_config('request.jwt.claims',"+lit({sub:a.id,role:'authenticated',is_anonymous:false})+",true);";
   const waiting='begin;'+claim+'select ga_roadmap_ack_consumer_event('+seq+');commit;';
   await withBlockedWriter(171,'update akatsuki_requests set user_id='+lit(b.id)+' where seq='+seq,waiting,/consumer event unavailable/);
   await sql('update akatsuki_requests set user_id='+lit(a.id)+' where seq='+seq);assertSharedEvidenceUnchanged(before,await evidence(true),'C4-R-B owner-after-wait hold');
   await withBlockedWriter(172,"update akatsuki_requests set src_clock='changed-clock' where seq="+seq,waiting,/consumer evidence changed/);
   await sql('update akatsuki_requests set src_clock=null where seq='+seq);assertSharedEvidenceUnchanged(before,await evidence(true),'C4-R-B clock-after-wait hold');
   await withBlockedWriter(173,'delete from roadmap_tasks where id='+lit(deletedTask),waiting,/study task unavailable/);
   assert.equal(await count('roadmap_tasks','id='+lit(deletedTask)),'0');assertSharedEvidenceUnchanged(before,await evidence(true),'C4-R-B deleted-task-after-wait hold');
   await p.evaluate(()=>ExactReview.reject(()=>ExactReview.reports.confirm(ExactReview.studyResult)));assert.deepEqual(await journals(p),beforeLocal);
   assert.deepEqual(await journals(s),senderLocal);assert.equal((await row(seq)).status,'pending');assert.equal((await row(seq)).reply,null);assert.equal((await row(seq)).reply_seq,null);
   assert.equal(await count('ga_private.roadmap_consumer_acknowledged','auth_user_id='+lit(a.id)+' and seq='+seq),'0');
  });
  await verify('review revocation and foreign owners retain private receipts, journals and every acknowledgement clock',async()=>{
   const before=await evidence(),beforeLocal=await journals(s);
   await sql('update ga_private.roadmap_consumer_access set enabled=false where auth_user_id='+lit(a.id)+" and kind='session.completed'");
   deny(await a.client.rpc('ga_roadmap_consumer_status',{p_seq:studySeq}));
   await s.evaluate(()=>{const R=ExactReview;return R.reject(()=>R.caller.retry(R.caller.list()[0]));});
   assert.equal((await p.evaluate(()=>{const R=ExactReview;return R.reject(()=>R.reports.run(R.studyIntent));})).code,'42501');
   await sql('update ga_private.roadmap_consumer_access set enabled=true where auth_user_id='+lit(a.id)+" and kind='session.completed'");
   deny(await b.client.rpc('ga_roadmap_consumer_status',{p_seq:studySeq}));deny(await b.client.rpc('ga_roadmap_ack_consumer_event',{p_seq:studySeq}));
   assert.deepEqual(data(await b.client.from('akatsuki_requests').select('seq').eq('seq',studySeq),'Foreign original stream read'),[]);
   for(const table of ['roadmap_consumer_received','roadmap_consumer_acknowledged','roadmap_answer_receipts','roadmap_study_report_receipts'])assert.ok((await a.client.schema('ga_private').from(table).select('*')).error);
   assert.deepEqual(await journals(s),beforeLocal);assertSharedEvidenceUnchanged(before,await evidence(),'C4-R-B private authorization hold');
   for(const probe of probes){assert.deepEqual(probe.escaped,[]);assert.deepEqual(probe.errors,[]);}
  });

  await check('Review 3 actual pinned sender refuses a different committed event after a genuine public-row read',async()=>{
   const raceTask=randomUUID(),t=await open(a,true);
   await sql('insert into roadmap_tasks(id,user_id,title) values('+lit(raceTask)+','+lit(a.id)+",'Review 3 changed original')");
   const launch=await senderLaunch(t,raceTask,day);assert.equal(launch.result,false);
   const original=launch.intent,seq=await eventFor(original),saved=await journals(t);
   assert.equal((await row(seq)).status,'pending');
   // Pause the real public-row response, then commit a different valid report
   // using the legacy mutation authority and actual signed consumer RPCs.
   await arm(t,'/rest/v1/akatsuki_requests','hold');
   await t.evaluate(intent=>{const R=ExactReview;R.flight=R.caller.retry(intent).then(result=>({ok:true,result}),error=>({ok:false,error:{message:error.message,code:error.code??null}}));},original);
   await waitHeld(t);
   await sql('update akatsuki_requests set payload='+lit({...original.effect.payload,duration:18})+'::jsonb where seq='+seq);
   const received=data(await a.client.rpc('ga_roadmap_receive_study_event',{p_seq:seq}),'Review 3 changed event receive');
   assert.equal(received.receipt_outcome,'reported');
   assert.deepEqual(data(await a.client.rpc('ga_roadmap_ack_consumer_event',{p_seq:seq}),'Review 3 changed event ack'),expected(seq,'session.completed','reported'));
   // Historical sequence-only status truthfully reports the changed event, but
   // is not proof for the original saved effect. Preserve that witness.
   assert.deepEqual(await privateStatus(seq),expected(seq,'session.completed','reported',true));
   const before=await evidence();
   const rejected=await release(t);assert.equal(rejected.ok,false);assert.match(rejected.error.message,/not confirmed/);
   assert.deepEqual(await journals(t),saved);assertSharedEvidenceUnchanged(before,await evidence(),'Review 3 changed original hold');
   const calls=await t.evaluate(()=>ExactReview.calls);
   assert.deepEqual(calls.filter(c=>c.name==='ga_roadmap_study_status').at(-1).args,{p_seq:seq,p_expected:original.effect});
   assert.equal(calls.filter(c=>c.name==='ga_roadmap_consumer_status').length,0);
   assert.equal(calls.filter(c=>c.name==='akatsuki_publish').length,1);
  });
  await check('Review 3 exact pending and delivered proof, event lock recheck, foreign denial and retained evidence',async()=>{
   const taskId=randomUUID(),u=await open(a,true);
   await sql('insert into roadmap_tasks(id,user_id,title) values('+lit(taskId)+','+lit(a.id)+",'Review 3 original study')");
   const launch=await senderLaunch(u,taskId,day);assert.equal(launch.result,false);
   const original=launch.intent,saved=await journals(u);
   boundSeq=await eventFor(original);boundEffect=original.effect;
   const args={p_seq:boundSeq,p_expected:boundEffect};
   assert.deepEqual(data(await a.client.rpc('ga_roadmap_study_status',args),'Review 3 pending status'),{seq:boundSeq,kind:'session.completed',status:'pending'});
   assert.equal(await u.evaluate(p=>ExactReview.caller.retry(p),original),false);assert.deepEqual(await journals(u),saved);
   deny(await b.client.rpc('ga_roadmap_study_status',args));
   deny(await client().rpc('ga_roadmap_study_status',args));
   deny(await a.client.rpc('ga_roadmap_study_status',{...args,p_expected:null}),'22023');
   deny(await a.client.rpc('ga_roadmap_study_status',{...args,p_expected:{...boundEffect,extra:true}}),'40001');
   const before=await evidence();
   const claim="set local role authenticated;select set_config('request.jwt.claim.sub',"+lit(a.id)+",true);select set_config('request.jwt.claims',"+lit({sub:a.id,role:'authenticated',is_anonymous:false})+",true);";
   await withBlockedWriter(181,"update akatsuki_requests set src_clock='review3-changed' where seq="+boundSeq,
    'begin;'+claim+'select ga_roadmap_study_status('+boundSeq+','+lit(boundEffect)+'::jsonb);commit;',/study original event evidence differs/);
   await sql('update akatsuki_requests set src_clock=null where seq='+boundSeq);
   assertSharedEvidenceUnchanged(before,await evidence(),'Review 3 locked event evidence recheck');
   data(await a.client.rpc('ga_roadmap_receive_study_event',{p_seq:boundSeq}),'Review 3 original receive');
   assert.deepEqual(data(await a.client.rpc('ga_roadmap_ack_consumer_event',{p_seq:boundSeq}),'Review 3 original ack'),expected(boundSeq,'session.completed','reported'));
   const delivered=await evidence();
   assert.deepEqual(data(await a.client.rpc('ga_roadmap_study_status',args),'Review 3 delivered status'),expected(boundSeq,'session.completed','reported',true));
   assert.equal(await u.evaluate(p=>ExactReview.caller.retry(p),original),true);
   assert.equal(await u.evaluate(()=>ExactReview.caller.list().length),0);
   assertSharedEvidenceUnchanged(delivered,await evidence(),'Review 3 exact confirmation is nonmutating');
   await sql('update ga_private.roadmap_consumer_access set enabled=false where auth_user_id='+lit(a.id)+" and kind='session.completed'");
   deny(await a.client.rpc('ga_roadmap_study_status',args));
   await sql('update ga_private.roadmap_consumer_access set enabled=true where auth_user_id='+lit(a.id)+" and kind='session.completed'");
   assertSharedEvidenceUnchanged(delivered,await evidence(),'Review 3 source revocation hold');
   for(const probe of probes){assert.deepEqual(probe.escaped,[]);assert.deepEqual(probe.errors,[]);}
  });
 }finally{
  for(const context of contexts)await context.close();if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));
  if(cleanupPublisher)await cleanupPublisher();
 }
 return {actor:a,seq:studySeq,evidence,boundSeq,boundEffect};
}
