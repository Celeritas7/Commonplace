// Guarded real disposable stack only; no hosted database, jobs or credentials.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {assertSharedEvidenceUnchanged} from './acceptance-evidence.mjs';
import {streamTables,streamEvidence,streamAuthority} from './hub-stream-authority-evidence.mjs';
const lit=x=>"'"+String(x).replaceAll("'","''")+"'";
export async function hubStreamPrivilegesAcceptance({actors,sql,check,data}){
 const [a,b]=actors;
 await check('Review 3 hub whole-table and sequence reset closure preserves pending work, exact receipts and retained legacy publication',async()=>{
  const extra=[['ga_private.roadmap_consumer_received','auth_user_id,seq'],['ga_private.roadmap_consumer_acknowledged','auth_user_id,seq'],['ga_private.state_recovery_receipts','auth_user_id,request_id'],['ga_private.roadmap_shared_receipts','auth_user_id,request_id']];
  const evidence=()=>sql(streamEvidence(extra)),row=n=>sql('select to_jsonb(q) from public.akatsuki_requests q where seq='+n).then(JSON.parse);
  const publish=async(owner,label,reject=false)=>{
   const key='review3-stream41-'+label+'-'+randomUUID(),address={key};
   const created=data(await owner.client.from('akatsuki_requests').insert({from_app:'wf',to_app:'rm',kind:'fixture.stream',src_addr:address,payload:{retained:true},idempotency_key:key}).select('seq,user_id,status').single(),'Stream legacy publication');
   assert.equal(created.user_id,owner.id);assert.equal(created.status,'pending');assert.ok(Number.isSafeInteger(Number(created.seq)));
   if(reject){
    const r=await owner.client.rpc('akatsuki_ack',{p_app:'rm',p_seq:created.seq,p_b_addr:{id:key},p_reply:{retained:true},p_status:'rejected'});
    assert.equal(r.error,null,'Retained legacy acknowledgement failed');
   }
   return row(created.seq);
  };
  const pending=await publish(a,'pending'),rejected=await publish(b,'rejected',true);
  assert.equal(rejected.status,'rejected');assert.deepEqual(rejected.reply,{retained:true});
  const before=await evidence(),retained=await sql(streamAuthority(true));
  // Exercise only a privilege actually present in the disposable baseline.
  // Never add a broad grant to the combined stack to manufacture a witness.
  for(const role of ['anon','authenticated'])for(const table of streamTables)
   if(await sql("select has_table_privilege("+lit(role)+","+lit('public.'+table)+",'TRUNCATE')")==='t')
    await sql('begin;set local role '+role+';truncate public.'+table+';rollback;');
  assertSharedEvidenceUnchanged(before,await evidence(),'stream rollback-only historical control');
  await sql(await readFile(new URL('../operations/general-apps/41_hub_stream_privileges.sql',import.meta.url),'utf8'));
  assertSharedEvidenceUnchanged(before,await evidence(),'stream closure');
  assert.equal(await sql(streamAuthority()),retained,'Stream closure changed retained privileges, routines or sequence parameters');
  const clock=JSON.parse(await sql("select jsonb_build_object('last_value',last_value,'is_called',is_called) from public.akatsuki_seq"));
  for(const role of ['anon','authenticated']){
   for(const table of streamTables){
    assert.equal(await sql("select has_table_privilege("+lit(role)+","+lit('public.'+table)+",'TRUNCATE,REFERENCES,TRIGGER,MAINTAIN') or has_any_column_privilege("+lit(role)+","+lit('public.'+table)+",'REFERENCES')"),'f');
    await assert.rejects(()=>sql('begin;set local role '+role+';truncate public.'+table+';rollback;'),/permission denied/);
   }
   assert.equal(await sql("select has_sequence_privilege("+lit(role)+",'public.akatsuki_seq','UPDATE')"),'f');
   // Even a successful call would use the identical current value/flag;
   // this is a denial probe only, not a reset or a sequence repair.
   await assert.rejects(()=>sql("begin;set local role "+role+";select setval('public.akatsuki_seq',"+clock.last_value+","+clock.is_called+");rollback;"),/permission denied/);
  }
  assertSharedEvidenceUnchanged(before,await evidence(),'stream mutation denial');
  assert.deepEqual(await row(pending.seq),pending);assert.deepEqual(await row(rejected.seq),rejected);
  assert.deepEqual(data(await b.client.from('akatsuki_requests').select('seq').eq('seq',pending.seq),'Foreign stream read'),[]);
  const own=data(await a.client.from('akatsuki_requests').select('seq,status').eq('seq',pending.seq).single(),'Owned pending read');
  assert.equal(Number(own.seq),Number(pending.seq));assert.equal(own.status,'pending');
  const next=await publish(a,'after',true);
  assert.equal(next.status,'rejected');assert.deepEqual(next.reply,{retained:true});assert.ok(Number(next.seq)>Number(clock.last_value));
  assert.deepEqual(await row(pending.seq),pending);assert.deepEqual(await row(rejected.seq),rejected);
  const closed=await evidence(),acl=await sql(streamAuthority());
  await sql(await readFile(new URL('../operations/general-apps/41_hub_stream_privileges.sql',import.meta.url),'utf8'));
  assertSharedEvidenceUnchanged(closed,await evidence(),'stream exact repeat');assert.equal(await sql(streamAuthority()),acl);
 });
}
