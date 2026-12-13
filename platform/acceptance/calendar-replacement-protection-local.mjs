import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {assertSharedEvidenceUnchanged} from './acceptance-evidence.mjs';

// After the historical candidate-29 browser review, in the same disposable
// stack. Actual signed REST clients; no hosted target or credential input.
export async function calendarReplacementProtectionAcceptance({actors,sql,check,data,denied,client,withBlockedWriter}){
 const [a,b]=actors,otherB={...b,client:client(b.token)};
 const lit=x=>"'"+String(typeof x==='object'?JSON.stringify(x):x).replaceAll("'","''")+"'";
 const t=key=>({doc:'calapp_sukkiri',app:'sukkiri',path:'garbage',key});
 const g1=t('r1ra-g1'),g2=t('r1ra-g2'),g3=t('r1ra-g3'),g4=t('r1ra-g4');
 const val=(id,days=[1,4])=>({id,label:'Synthetic '+id,short:'紙',icon:'paper',color:'#123456',days,weeks:[]});
 const put=value=>({op:'put',value}),remove={op:'remove'},guarded=s=>({op:'remove',replacement:{key:s.target.key,revision:s.revision}});
 const read=async(actor,target)=>data(await actor.client.rpc('ga_calendar_shared_read',{p_target:target}),'R1R-A read');
 const raw=(actor,target,rev,change,id=randomUUID())=>actor.client.rpc('ga_calendar_shared_write',{p_target:target,p_expected_revision:rev,p_change:change,p_request_id:id});
 const write=async(...args)=>data(await raw(...args),'R1R-A write');
 const gate=(actor,on)=>sql("insert into ga_private.calendar_shared_access values("+lit(actor.id)+",'sukkiri','garbage',"+on+",'Disposable R1R-A') on conflict(auth_user_id,owner_app,path) do update set enabled=excluded.enabled");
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
 let oldBare,oldRejected,r1,r2,r3,r4;
 try{
  await check('R1R-A real candidate 30 installation preserves candidate 29 outcomes, rows, clock and ACLs',async()=>{
   await gate(a,true);await gate(b,true);
   const prior=JSON.parse(await sql("select coalesce(jsonb_agg(to_jsonb(r)),'[]') from ga_private.calendar_shared_receipts r where auth_user_id="+lit(a.id)+" and target->>'path'='garbage' and change='{\"op\":\"remove\"}'::jsonb"));
   assert.ok(prior.length>0,'Review 1R historical bare receipt missing');oldBare=prior[0];
   const beforeLegacy=await write(a,oldBare.target,oldBare.expected_revision,oldBare.change,oldBare.request_id);
   assert.equal(beforeLegacy.status,'saved');assert.equal(beforeLegacy.replayed,true);
   const req=randomUUID(),bad=put(val(g1.key,[7]));oldRejected=await write(b,g1,null,bad,req);assert.equal(oldRejected.rejection_code,'invalid_value');
   const before=await evidence();
   await sql(await readFile(new URL('../operations/general-apps/30_calendar_replacement_protection.sql',import.meta.url),'utf8'));
   assertSharedEvidenceUnchanged(before,await evidence(),'R1R-A candidate installation');
   const replay=await write(a,oldBare.target,oldBare.expected_revision,oldBare.change,oldBare.request_id);
   assert.deepEqual(replay,beforeLegacy);
   assert.deepEqual(await write(b,g1,null,bad,req),{...oldRejected,replayed:true});
   assertSharedEvidenceUnchanged(before,await evidence(),'R1R-A legacy exact outcomes');
   assert.equal(await sql("select has_function_privilege('anon','public.ga_calendar_shared_write(jsonb,text,jsonb,uuid)','execute') or has_function_privilege('service_role','public.ga_calendar_shared_write(jsonb,text,jsonb,uuid)','execute') or has_table_privilege('authenticated','ga_private.calendar_shared_rejections','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN')"),'f');
  });
  await check('R1R-A actual signed competing guarded removals serialize; exactly one saves and its replacement survives',async()=>{
   r1=(await write(b,g1,null,put(val(g1.key)))).current;r2=(await write(b,g2,null,put(val(g2.key,[5])))).current;
   const one=randomUUID(),two=randomUUID(),c1=guarded(r2),c2=guarded(r1);
   const replies=await Promise.all([write(b,g1,r1.revision,c1,one),write(otherB,g2,r2.revision,c2,two)]);
   assert.deepEqual(replies.map(r=>r.status).sort(),['rejected','saved']);
   const saved=replies.find(r=>r.status==='saved'),rejected=replies.find(r=>r.status==='rejected');
   const target=saved.target.key===g1.key?r1:r2,replacement=target===r1?r2:r1;
   assert.ok(saved.current.record.deleted_at);assert.deepEqual(await read(b,replacement.target),replacement);
   reject(rejected,b,replacement.target,replacement.revision,guarded(target),rejected.request_id,'replacement_changed');
   assert.equal((await record('calendar_shared_receipts',b,saved.request_id)).length,1);
   assert.equal((await record('calendar_shared_receipts',b,rejected.request_id)).length,0);
   const stored=await record('calendar_shared_rejections',b,rejected.request_id);assert.equal(stored.length,1);
   assert.deepEqual(stored[0].change,guarded(target));
   const before=await evidence();
   const replay=await write(otherB,saved.target,saved.expected_revision,saved.change,saved.request_id);
   assert.deepEqual(replay,{...saved,replayed:true});
   reject(await write(b,rejected.target,rejected.expected_revision,rejected.change,rejected.request_id),b,rejected.target,rejected.expected_revision,rejected.change,rejected.request_id,'replacement_changed',true);
   assertSharedEvidenceUnchanged(before,await evidence(),'R1R-A concurrent outcome replay');
  });
  await check('R1R-A reviewed replacement changed by committed legacy writer is refused after the existing relation lock',async()=>{
   r3=(await write(b,g3,null,put(val(g3.key)))).current;r4=(await write(b,g4,null,put(val(g4.key,[5])))).current;
   const req=randomUUID(),change=guarded(r4),claim="set local role authenticated;select set_config('request.jwt.claim.sub',"+lit(b.id)+",true);select set_config('request.jwt.claims',"+lit({sub:b.id,role:'authenticated',is_anonymous:false})+",true);";
   const invoke="public.ga_calendar_shared_write("+lit(g3)+"::jsonb,"+lit(r3.revision)+","+lit(change)+"::jsonb,"+lit(req)+"::uuid)";
   // Hold an actual legacy UPDATE transaction while the RPC's state-table
   // lock waits; assert the post-wait result inside the transaction, then
   // roll it back deliberately and submit the same signed request via REST.
   const hold="update public.akatsuki_state set value=jsonb_set(value,'{days}','[]'::jsonb),updated_by='sukkiri' where user_id="+lit(b.id)+" and doc='calapp_sukkiri' and path='garbage' and item_key="+lit(g4.key);
   const wait="begin;"+claim+"do $$declare r jsonb;begin r:="+invoke+";if r->>'status'='rejected' and r->>'rejection_code'='replacement_changed' and r->'current'->>'revision'="+lit(r3.revision)+" then raise exception 'observed exact replacement refusal after lock';end if;end$$;commit;";
   await withBlockedWriter(94,hold,wait,/observed exact replacement refusal after lock/);
   const changed=await read(b,g4);assert.notEqual(changed.revision,r4.revision);assert.deepEqual(changed.record.value.days,[]);
   const before=await evidence(true,false);
   const refused=await write(b,g3,r3.revision,change,req);reject(refused,b,g3,r3.revision,change,req,'replacement_changed');
   assertSharedEvidenceUnchanged(before,await evidence(true,false),'R1R-A no mutation on stale replacement');
   assert.deepEqual(await read(b,g3),r3);assert.equal((await record('calendar_shared_receipts',b,req)).length,0);
   const exact=await record('calendar_shared_rejections',b,req);assert.equal(exact.length,1);assert.deepEqual(exact[0].change,change);
   const fixed=(await write(b,g4,changed.revision,put(val(g4.key,[3])))).current;
   await denied(await raw(b,g3,r3.revision,guarded(fixed),req),'Original UUID changed guard','22023');
   const replay=await write(b,g3,r3.revision,change,req);reject(replay,b,g3,r3.revision,change,req,'replacement_changed',true);
   assert.deepEqual(await record('calendar_shared_rejections',b,req),exact);
   const saved=await write(b,g3,r3.revision,guarded(fixed));assert.equal(saved.status,'saved');assert.deepEqual(await read(b,g4),fixed);
  });
  await check('R1R-A old caller bare requests fail closed, cross-account guards and revoked replay cannot bypass the invariant',async()=>{
   const live=await read(b,g4),req=randomUUID(),before=await evidence(true,false);
   reject(await write(b,g4,live.revision,remove,req),b,g4,live.revision,remove,req,'replacement_required');
   assertSharedEvidenceUnchanged(before,await evidence(true,false),'R1R-A old bare refusal preserves state');
   const foreign=(await write(a,t('r1ra-only-a'),null,put(val('r1ra-only-a')))).current;
   const cross=guarded(foreign),id=randomUUID();
   const prior=await evidence(true,false);reject(await write(b,g4,live.revision,cross,id),b,g4,live.revision,cross,id,'replacement_changed');
   assertSharedEvidenceUnchanged(prior,await evidence(true,false),'R1R-A cross-owner replacement refused');
   await gate(b,false);const disabled=await evidence();
   await denied(await raw(b,g4,live.revision,remove,req),'Revoked exact rejection replay');
   assertSharedEvidenceUnchanged(disabled,await evidence(),'R1R-A revoked replay no mutation');
   await gate(b,true);
   const ready=await evidence();
   reject(await write(b,g4,live.revision,remove,req),b,g4,live.revision,remove,req,'replacement_required',true);
   assertSharedEvidenceUnchanged(ready,await evidence(),'R1R-A old rejection immutable');
  });
 }finally{
  await gate(a,false);await gate(b,false);
 }
}
