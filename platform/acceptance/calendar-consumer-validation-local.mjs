import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {assertSharedEvidenceUnchanged} from './acceptance-evidence.mjs';
import {calendarRenderabilityReader} from './calendar-renderability-contract.mjs';

// After the candidate-30 server correction, with the same real signed
// synthetic accounts and preserved historical candidate-29 witness.
export async function calendarConsumerValidationAcceptance({actors,sql,check,data,denied}){
 const [a,b]=actors,reader=await calendarRenderabilityReader();
 const lit=x=>"'"+String(typeof x==='object'?JSON.stringify(x):x).replaceAll("'","''")+"'";
 const t=(path,key)=>({doc:'calapp_sukkiri',app:'sukkiri',path,key});
 const wide=t('cycles','sk_r1r-wide'),safe=t('cycles','sk_r1rb-safe'),g=t('garbage','r1rb-rule');
 const val=(id,every=7)=>({id,name:'Cleaning 日本語',kind:'home',every,anchor:'2028-02-29',color:'#123456',wk:true});
 const rule={id:g.key,label:'Synthetic paper',short:'紙',icon:'paper',color:'#123456',days:[1],weeks:[]};
 const put=value=>({op:'put',value}),remove={op:'remove'},guarded=s=>({op:'remove',replacement:{key:s.target.key,revision:s.revision}});
 const read=async(actor,target)=>data(await actor.client.rpc('ga_calendar_shared_read',{p_target:target}),'R1R-B1 read');
 const raw=(actor,target,rev,change,id=randomUUID())=>actor.client.rpc('ga_calendar_shared_write',{p_target:target,p_expected_revision:rev,p_change:change,p_request_id:id});
 const write=async(...args)=>data(await raw(...args),'R1R-B1 write');
 const gate=async(actor,on)=>{
  for(const path of ['cycles','garbage']){
   await sql("insert into ga_private.calendar_shared_access values("+lit(actor.id)+",'sukkiri',"+lit(path)+","+on+",'Disposable R1R-B1') on conflict(auth_user_id,owner_app,path) do update set enabled=excluded.enabled");
   await sql("insert into ga_private.calendar_collection_access values("+lit(actor.id)+",'cal',"+lit(path)+","+on+",'Disposable R1R-B1') on conflict(auth_user_id,consumer_app,path) do update set enabled=excluded.enabled");
  }
 };
 const collection=async(actor,path)=>data(await actor.client.rpc('ga_calendar_collection_read',{p_consumer:'cal',p_path:path}),'R1R-B1 collection');
 const projected=async(actor,path)=>reader.project(await collection(actor,path),actor.id,path);
 const evidence=(clock=true,ledger=true)=>sql("select jsonb_build_object('state',(select coalesce(jsonb_agg(to_jsonb(s) order by user_id,doc,path,item_key),'[]') from akatsuki_state s),'legacy',(select coalesce(jsonb_agg(to_jsonb(s) order by user_id),'[]') from calendar_app_sukkiri s),'receipts',(select coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),'[]') from ga_private.calendar_shared_receipts r),'roadmap_receipts',(select coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),'[]') from ga_private.roadmap_shared_receipts r),'writer_grants',(select coalesce(jsonb_agg(to_jsonb(g) order by auth_user_id,owner_app,path),'[]') from ga_private.calendar_shared_access g),'read_grants',(select coalesce(jsonb_agg(to_jsonb(g) order by auth_user_id,consumer_app,path),'[]') from ga_private.calendar_collection_access g)"+(clock?",'clock',(select jsonb_build_object('last_value',last_value,'is_called',is_called) from akatsuki_seq)":"")+(ledger?",'rejections',(select coalesce(jsonb_agg(to_jsonb(r) order by auth_user_id,request_id),'[]') from ga_private.calendar_shared_rejections r)":"")+")");
 const record=async(table,actor,request)=>JSON.parse(await sql("select coalesce(jsonb_agg(to_jsonb(r)),'[]') from ga_private."+table+" r where auth_user_id="+lit(actor.id)+" and request_id="+lit(request)));
 const reject=(r,actor,target,rev,change,req,code,replayed=false)=>{
  assert.equal(r.status,'rejected');assert.equal(r.protocol,'calendar.shared.v1');assert.equal(r.owner,actor.id);
  assert.deepEqual(r.target,target);assert.equal(r.request_id,req);assert.equal(r.expected_revision,rev);assert.deepEqual(r.change,change);
  assert.equal(r.rejection_code,code);assert.equal(r.rejected_revision,rev);assert.equal(r.replayed,replayed);
  assert.ok(!Object.hasOwn(r,'applied_revision')&&!Object.hasOwn(r,'applied_items'));
  assert.equal(r.current.owner,actor.id);assert.deepEqual(r.current.target,target);
  if(!replayed)assert.equal(r.current.revision,rev);
 };

 let historical,oldProof,oldEnvelope,legacyRule,legacyProof,legacyReq;
 try{
  await check('R1R-B1 real candidate 31 installation preserves historical unrenderable rows, receipts, ledgers, gates and clock',async()=>{
   await gate(a,true);await gate(b,true);
   historical=await read(a,wide);assert.equal(historical.record.value.every,36501);
   oldEnvelope=JSON.parse(await sql("select to_jsonb(r) from ga_private.calendar_shared_receipts r where auth_user_id="+lit(a.id)+" and target="+lit(wide)+"::jsonb and (change->'value'->>'every')='36501'"));
   oldProof=await write(a,wide,oldEnvelope.expected_revision,oldEnvelope.change,oldEnvelope.request_id);
   assert.equal(oldProof.status,'saved');assert.equal(oldProof.replayed,true);
   const oldRule={...rule,icon:'constructor'};legacyReq=randomUUID();legacyProof=await write(b,g,null,put(oldRule),legacyReq);
   assert.equal(legacyProof.status,'saved');legacyRule=legacyProof.current;
   const c=await collection(a,'cycles'),d=await collection(b,'garbage');
   assert.throws(()=>reader.project(c,a.id,'cycles'),/not safe to render/);
   assert.throws(()=>reader.project(d,b.id,'garbage'),/not safe to render/);
   const before=await evidence(),fn=await sql("select pg_get_functiondef('public.ga_calendar_shared_write(jsonb,text,jsonb,uuid)'::regprocedure)");
   await sql(await readFile(new URL('../operations/general-apps/31_calendar_consumer_validation.sql',import.meta.url),'utf8'));
   assertSharedEvidenceUnchanged(before,await evidence(),'R1R-B1 installation');
   assert.equal(await sql("select pg_get_functiondef('public.ga_calendar_shared_write(jsonb,text,jsonb,uuid)'::regprocedure)"),fn);
   assert.deepEqual(await write(a,wide,oldEnvelope.expected_revision,oldEnvelope.change,oldEnvelope.request_id),oldProof);
   assert.deepEqual(await write(b,g,null,put(oldRule),legacyReq),{...legacyProof,replayed:true});
   assert.deepEqual(await collection(a,'cycles'),c);assert.deepEqual(await collection(b,'garbage'),d);
   assertSharedEvidenceUnchanged(before,await evidence(),'R1R-B1 historical outcomes unchanged');
  });
  await check('R1R-B1 real signed invalid fresh values receive exact pre-DML evidence; explicit correction makes old rows renderable',async()=>{
   for(const [actor,target,current,invalid] of [
    [a,wide,historical,{...historical.record.value,name:'Still invalid'}],
    [b,g,legacyRule,{...rule,color:'orange'}]
   ]){
    const req=randomUUID(),change=put(invalid),before=await evidence(true,false);
    const result=await write(actor,target,current.revision,change,req);
    reject(result,actor,target,current.revision,change,req,'invalid_value');
    assert.deepEqual(result.current,current);assertSharedEvidenceUnchanged(before,await evidence(true,false),'R1R-B1 rejection preserves rows/clock/receipts');
    const ledger=await record('calendar_shared_rejections',actor,req);assert.equal(ledger.length,1);assert.deepEqual(ledger[0].change,change);
    assert.equal((await record('calendar_shared_receipts',actor,req)).length,0);
    const valid=target.path==='cycles'?{...historical.record.value,every:36500}:rule;
    await denied(await raw(actor,target,current.revision,put(valid),req),'Original rejected request changed','22023');
    const corrected=await write(actor,target,current.revision,put(valid));
    assert.equal(corrected.status,'saved');assert.deepEqual(corrected.current.record.value,valid);
    const values=await projected(actor,target.path);assert.deepEqual(values.find(x=>x.id===valid.id),valid);
    const replay=await write(actor,target,current.revision,change,req);reject(replay,actor,target,current.revision,change,req,'invalid_value',true);assert.deepEqual(replay.current,corrected.current);
    assert.deepEqual(await record('calendar_shared_rejections',actor,req),ledger);
   }
  });
  await check('R1R-B1 real positive boundary and invalid puts preserve Calendar consumer projection and owner isolation',async()=>{
   const good=val(safe.key,1),first=await write(b,safe,null,put(good));
   assert.equal(first.status,'saved');assert.deepEqual(await projected(b,'cycles'),[good]);
   const valid=val(safe.key,36500),limit=await write(b,safe,first.current.revision,put(valid));
   assert.equal(limit.status,'saved');assert.deepEqual(await projected(b,'cycles'),[valid]);
   const goodGarbage=await projected(b,'garbage');
   const invalid=[
    [safe,limit.current.revision,put({...valid,every:36501})],
    [safe,limit.current.revision,put({...valid,color:'red'})],
    [t('cycles','sk_bad id'),null,put(val('sk_bad id'))],
    [t('garbage','bad id'),null,put({...rule,id:'bad id'})],
    [g,(await read(b,g)).revision,put({...rule,short:42})],
    [g,(await read(b,g)).revision,put({...rule,icon:'constructor'})]
   ];
   for(const [target,rev,change] of invalid){
    const req=randomUUID(),before=await evidence(true,false),result=await write(b,target,rev,change,req);
    reject(result,b,target,rev,change,req,'invalid_value');
    assertSharedEvidenceUnchanged(before,await evidence(true,false),'R1R-B1 invalid value preserves existing collection');
    assert.deepEqual(await projected(b,'cycles'),[valid]);assert.deepEqual(await projected(b,'garbage'),goodGarbage);
    assert.equal((await record('calendar_shared_receipts',b,req)).length,0);
   }
   assert.equal((await read(a,safe)).record,null);
   await gate(b,false);const before=await evidence();
   await denied(await raw(b,safe,limit.current.revision,put({...valid,every:1})),'Revoked writer');
   assertSharedEvidenceUnchanged(before,await evidence(),'R1R-B1 revoked write');
  });
 }finally{await gate(a,false);await gate(b,false);}
}
