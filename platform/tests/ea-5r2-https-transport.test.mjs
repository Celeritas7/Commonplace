import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {PROJECT_REF} from '../acceptance/ea-5r2-runtime-transport.mjs';
import {HTTPS_RPC_URL,createReviewHttpsTransport} from '../acceptance/ea-5r2-https-transport.mjs';
const keys={admission:'1'.repeat(64),delivery:'2'.repeat(64),admin:'3'.repeat(64)};
const config={mode:'review-only',projectRef:PROJECT_REF,publishableKey:'sb_publishable_fixture_only_1234567890',keys};
const json=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{'Content-Type':'application/json'}});
test('EA-5R4 HTTPS exact operation whitelist, independent proof and fresh nonce',async()=>{
 const bodies=[];
 const invoke=createReviewHttpsTransport({...config,transport:async(url,opts)=>{
  assert.equal(url,HTTPS_RPC_URL);assert.equal(opts.method,'POST');assert.equal(opts.redirect,'error');assert.equal(opts.cache,'no-store');
  assert.equal(opts.headers.Authorization,undefined);
  const body=JSON.parse(opts.body);bodies.push(body);
  assert.equal(body.proof,createHmac('sha256',Buffer.from(keys.delivery,'hex')).update(['cp-excel-rpc-v1',body.capability,String(body.issued_at),body.nonce,body.request].join('\n')).digest('hex'));
  for(const secret of Object.values(keys))assert.ok(!opts.body.includes(secret));
  return json({accepted:true,value:4});
 }});
 assert.equal(await invoke('delivery','http_learner_sections',['a','b']),4);
 assert.equal(await invoke('delivery','http_learner_sections',['a','b']),4);
 assert.notEqual(bodies[0].nonce,bodies[1].nonce);
 for(const args of [['delivery','admin_action',['a','b','directory',[]]],['delivery','close_session',['a','b']],['admin','admin_action',['a','b','unknown',[]]],['admin','admin_action',['a','b','sections',['not-a-uuid',1,'active',4]]],['admin','select 1',[]],['owner','close_session',['a']]])await assert.rejects(()=>invoke(...args),/EA_HTTPS_UNAVAILABLE/);
 assert.equal(bodies.length,2);
});
test('EA-5R4 invalid configurations and uncertain HTTP outcomes fail closed without retry',async()=>{
 const transport=async()=>json({accepted:true,value:0});
 for(const patch of [{mode:'production'},{projectRef:'another-project'},{publishableKey:'sb_secret_fixture'},{keys:{...keys,delivery:keys.admin}},{transport:undefined}])
  assert.throws(()=>createReviewHttpsTransport({...config,transport,...patch}),/EA_HTTPS_UNAVAILABLE/);
 for(const respond of [
  ()=>json({accepted:false}),()=>json({accepted:true,value:0},503),()=>json({accepted:true,value:0,extra:'unexpected'}),
  ()=>new Response('bad',{status:200,headers:{'Content-Type':'text/plain'}}),
  ()=>new Response(' '.repeat(1024*1024+1),{status:200,headers:{'Content-Type':'application/json'}}),
  ()=>{throw Error('fixture sensitive response');}
 ]){
  let calls=0;
  const invoke=createReviewHttpsTransport({...config,transport:async()=>{calls++;return respond();}});
  await assert.rejects(()=>invoke('delivery','http_learner_sections',['a','b']),e=>e.message==='EA_HTTPS_UNAVAILABLE');
  assert.equal(calls,1);
 }
});
