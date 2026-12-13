import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {assertSharedEvidenceUnchanged} from './acceptance-evidence.mjs';

// Invoked only by the guarded disposable Supabase runner.
export async function placeVisitAcceptance({actors,sql,check,data,denied,client,withBlockedWriter,pause}){
 const [a,b]=actors,other={...a,client:client(a.token)};
 const lit=x=>"'"+String(typeof x==='object'?JSON.stringify(x):x).replaceAll("'","''")+"'";
 const rawRead=(actor,target)=>actor.client.rpc('ga_place_visit_read',{p_target:target});
 const read=async(actor,target)=>data(await rawRead(actor,target),'N7A read');
 const raw=(actor,target,rev,change,req)=>actor.client.rpc('ga_place_visit_write',{p_target:target,p_expected_revision:rev,p_change:change,p_request_id:req});
 const write=async(...args)=>data(await raw(...args),'N7A write');
 const gate=(actor,on)=>sql("insert into ga_private.place_visit_access values("+lit(actor.id)+","+on+",'Disposable N7A') on conflict(auth_user_id) do update set enabled=excluded.enabled");
 const evidence=(clock=true)=>sql("select jsonb_build_object('places',(select coalesce(jsonb_agg(to_jsonb(p) order by user_id,id),'[]') from akatsuki_places p),'visits',(select coalesce(jsonb_agg(to_jsonb(v) order by user_id,device,since),'[]') from akatsuki_visits v),'vocab',(select coalesce(jsonb_agg(to_jsonb(v) order by user_id,ns,id),'[]') from akatsuki_vocab v),'other_receipts',(select coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),'[]') from ga_private.wf_purchase_plan_outcomes r)"+(clock?",'clock',(select jsonb_build_object('last_value',last_value,'is_called',is_called) from akatsuki_seq)":"")+")");
 const records=()=>sql("select coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),'[]') from ga_private.place_visit_outcomes r");
 const visit=async(actor,t,lat=35,lng=139,place=null,closed=false)=>sql("insert into akatsuki_visits(user_id,device,since,last_seen_at,until,lat,lng,place_id,source_app) values("+[lit(actor.id),lit(t.device),lit(t.since)+"::timestamptz",lit(t.since)+"::timestamptz+interval '1 minute'",closed?lit(t.since)+"::timestamptz+interval '1 minute'":"null",lat,lng,place?lit(place):"null",lit('akatsuki')].join(',')+")");
 const place=(actor,id,lat,lng,retired=false)=>sql("insert into akatsuki_places(user_id,id,label,class,aliases,ord,lat,lng,radius_m,added_by,retired_at) values("+[lit(actor.id),lit(id),lit(id),lit('cafe'),"array['old alias']",42,lat??"null",lng??"null",90,lit('rm'),retired?"now()":"null"].join(',')+")");
 let t,initial;
 const create={op:'create',label:'N7A 静かな Café',class:'cafe'};
 const rejection=async(actor,t,s,c,code)=>{
  const prior=await evidence(),req=randomUUID(),r=await write(actor,t,s.revision,c,req);
  assert.equal(r.status,'rejected');assert.equal(r.rejection_code,code);assert.equal(r.request_id,req);assert.equal(r.owner,actor.id);assert.deepEqual(r.target,t);assert.deepEqual(r.change,c);assert.deepEqual(r.current,s);
  assert.equal(r.rejected_revision,s.revision);assert.equal(r.replayed,false);
  assertSharedEvidenceUnchanged(prior,await evidence(),'N7A refusal leaves all source rows and sequence unchanged');
  const ledger=await records();assert.deepEqual(await write(actor,t,s.revision,c,req),{...r,replayed:true});assert.equal(await records(),ledger);
  return r;
 };
 await check('N7A real installation preserves rows and clocks; default deny and exact owned visit identity',async()=>{
  await sql(await readFile(new URL('../tests/place-visit-fixture.sql',import.meta.url),'utf8'));
  t={device:'n7a-phone',since:await sql("select to_char((now()-interval '5 minutes') at time zone 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"')"),place_id:'n7a-cafe'};
  await visit(a,t);await visit(b,t,36,140);
  await visit(a,{...t,device:'n7a-near'},35.0001,139,null,true);
  await visit(a,{...t,device:'n7a-far'},35.1,139,null,true);
  await visit(a,{...t,device:'n7a-labelled'},35,139,'elsewhere',true);
  await place(b,t.place_id,36,140);
  for(const actor of actors)await sql("insert into akatsuki_vocab(user_id,ns,id,schema) values("+lit(actor.id)+",'enum','place_class','{\"values\":[\"home\",\"office\",\"transit\",\"cafe\",\"out\"]}') on conflict(user_id,ns,id) do update set schema=excluded.schema");
  const prior=await evidence();await sql(await readFile(new URL('../operations/general-apps/33_place_visit.sql',import.meta.url),'utf8'));
  assertSharedEvidenceUnchanged(prior,await evidence(),'N7A install preserves state');
  let ready=false;for(let i=0;i<30;i++){if((await rawRead(a,t)).error?.code==='42501'){ready=true;break;}await pause(100);}assert.ok(ready,'N7A not available/default denied');
  await gate(a,true);await denied(await rawRead(b,t),'B not enrolled');await gate(b,true);
  const foreign=await read(b,t);assert.equal(foreign.visit.lat,36);assert.equal(foreign.place.user_id,b.id);
  initial=await read(a,t);assert.equal(initial.visit.user_id,a.id);assert.equal(initial.visit.lat,35);assert.equal(initial.place,null);assert.deepEqual(initial.affected.map(x=>x.device),['n7a-near','n7a-phone']);
  const missing=await read(b,{...t,device:'n7a-near'});assert.equal(missing.availability,'missing');assert.equal(missing.visit,null);assert.equal(missing.place,null);assert.deepEqual(missing.affected,[]);
  await rejection(a,t,initial,{...create,class:'unregistered'},'class_unavailable');
 });
 try{
  await check('N7A real concurrent creation and retry label the exact reviewed set once; preserve other owners and existing visits',async()=>{
   const before=JSON.parse(await evidence()),req=randomUUID();
   const pair=await Promise.all([write(a,t,initial.revision,create,req),write(other,t,initial.revision,create,req)]);
   assert.deepEqual(pair.map(x=>x.replayed).sort(),[false,true]);assert.ok(pair.every(x=>x.status==='saved'));
   const saved=pair.find(x=>!x.replayed);assert.deepEqual(pair[0].current,pair[1].current);assert.deepEqual(pair[0].labelled,pair[1].labelled);
   assert.equal(saved.current.place.label,create.label);assert.equal(saved.current.place.lat,35);assert.equal(saved.current.place.lng,139);
   assert.deepEqual(saved.labelled.map(x=>x.device),['n7a-near','n7a-phone']);
   const after=JSON.parse(await evidence());
   for(const old of before.visits){const now=after.visits.find(x=>x.user_id===old.user_id&&x.device===old.device&&x.since===old.since);
    if(old.user_id===a.id&&['n7a-near','n7a-phone'].includes(old.device)){assert.equal(now.place_id,t.place_id);assert.notEqual(now.updated_seq,old.updated_seq);assert.deepEqual({...now,place_id:old.place_id,updated_seq:old.updated_seq},old);}else assert.deepEqual(now,old);}
   assert.deepEqual(after.places.filter(p=>p.user_id!==a.id||p.id!==t.place_id),before.places);
   assert.deepEqual(after.vocab,before.vocab);assert.deepEqual(after.other_receipts,before.other_receipts);
   await denied(await raw(a,t,initial.revision,{...create,label:'altered'},req),'Reused request UUID','22023');
   const stale=await write(a,t,initial.revision,create,randomUUID());assert.equal(stale.status,'conflict');
   await sql("update akatsuki_visits set until=last_seen_at,updated_seq=nextval('akatsuki_seq') where user_id="+lit(a.id)+" and device="+lit(t.device)+" and since="+lit(t.since));
   const closed=await read(a,t),replay=await write(a,t,initial.revision,create,req);
   assert.equal(closed.availability,'closed');assert.equal(replay.replayed,true);assert.deepEqual(replay.current,closed);assert.deepEqual(replay.labelled,saved.labelled);
   await rejection(a,t,closed,{op:'move'},'visit_closed');
  });
  await check('N7A real competing legacy heartbeat/nearby visit conflicts; pin, move and retirement require reviewed intent',async()=>{
   const t2={...t,device:'n7a-second',place_id:'n7a-second-place'};
   await visit(a,t2);await place(a,t2.place_id,null,null);
   let s=await read(a,t2);const req=randomUUID();
   const claim="set local role authenticated;select set_config('request.jwt.claim.sub',"+lit(a.id)+",true);select set_config('request.jwt.claims',"+lit({sub:a.id,role:'authenticated',is_anonymous:false})+",true);";
   const holding="update akatsuki_visits set last_seen_at=last_seen_at+interval '1 second',updated_seq=nextval('akatsuki_seq') where user_id="+lit(a.id)+" and device="+lit(t2.device);
   const waiting="begin;"+claim+"do $$declare r jsonb;begin r:=public.ga_place_visit_write("+lit(t2)+"::jsonb,"+lit(s.revision)+",'"+JSON.stringify({op:'pin'})+"'::jsonb,"+lit(req)+"::uuid);if r->>'status'='conflict' then raise exception 'observed exact visit conflict';end if;end$$;commit;";
   await withBlockedWriter(97,holding,waiting,/observed exact visit conflict/);
   const stale=await write(a,t2,s.revision,{op:'pin'},req);assert.equal(stale.status,'conflict');
   s=await read(a,t2);await rejection(a,t2,s,{op:'move'},'coordinate_review');
   const pinned=await write(a,t2,s.revision,{op:'pin'},randomUUID());assert.equal(pinned.current.place.lat,35);assert.equal(pinned.current.place.radius_m,90);
   await sql("update akatsuki_places set lat=36,lng=140,seq=nextval('akatsuki_seq') where user_id="+lit(a.id)+" and id="+lit(t2.place_id));
   s=await read(a,t2);await rejection(a,t2,s,{op:'assign'},'place_far');
   const moved=await write(a,t2,s.revision,{op:'move'},randomUUID());assert.equal(moved.current.place.lat,35);assert.equal(moved.current.place.lng,139);
   for(const k of ['id','label','class','aliases','ord','added_by','created_at','radius_m'])assert.deepEqual(moved.current.place[k],pinned.current.place[k]);
   await sql("update akatsuki_places set retired_at=now(),seq=nextval('akatsuki_seq') where user_id="+lit(a.id)+" and id="+lit(t2.place_id));
   s=await read(a,t2);await rejection(a,t2,s,{op:'assign'},'place_retired');
   const restoreReq=randomUUID(),restored=await write(a,t2,s.revision,{op:'restore'},restoreReq);assert.equal(restored.current.place.retired_at,null);
   await gate(a,false);await denied(await raw(a,t2,s.revision,{op:'restore'},restoreReq),'Revoked replay');
   await gate(a,true);assert.equal((await write(a,t2,s.revision,{op:'restore'},restoreReq)).replayed,true);
  });
 }finally{await gate(a,false);await gate(b,false);}
}
