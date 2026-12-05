import {test} from "node:test";
import assert from "node:assert/strict";
import {createCentralTransportHandler} from "../learning-records/central-transport-handler.mjs";
import {verifyCentralReadResponse,CENTRAL_TRANSPORT_BYTES} from "../learning-records/central-transport-contract.mjs";
import {sealTypedEvent} from "../learning-records/typed-events.mjs";
import {recordDigest,canonicalRecordJSON} from "../learning-records/record-contracts.mjs";
import {createCentralTransportDatabase,APPEND_SQL,READ_SQL,users} from "./excel-central-transport-database-fixture.mjs";

const origin="https://learning.example.invalid";
async function setup(){
  const db=await createCentralTransportDatabase(),state={actor:users.a,authCalls:0,calls:[],loseAck:false,omitReceipt:false};
  const handler=createCentralTransportHandler({origin,namespace:db.scope.namespace,clients:authorization=>{
    assert.equal(authorization,"Bearer synthetic-fixture-token");
    return {user:{auth:{async getUser(){state.authCalls++;return {data:{user:state.actor?{id:state.actor}:null}};}}},
      service:{async rpc(name,args){
        state.calls.push({name,args:structuredClone(args)});
        try{
          let result;
          if(name==="cp_service_learning_append"){
            result=await db.service(APPEND_SQL,[args.authenticated_owner,args.expected_owner,args.namespace,args.target,JSON.stringify(args.entries)]);
            if(state.loseAck){state.loseAck=false;return {error:{code:"08006",message:"Synthetic lost connection after commit"}};}
            if(state.omitReceipt)result.rows[0].data.results=[];
          }else if(name==="cp_service_learning_read"){
            result=await db.service(READ_SQL,[args.authenticated_owner,args.expected_owner,args.namespace,args.target,
              JSON.stringify(args.expected_target),args.expected_authorization===null?null:JSON.stringify(args.expected_authorization),
              args.after_cursor,args.captured_upper,args.row_limit,args.byte_limit]);
          }else throw Error("Unexpected service primitive");
          return {data:result.rows[0].data};
        }catch(error){return {error:{code:error.code,message:error.message}};}
      }}};
  }});
  const common={version:1,namespace:db.scope.namespace,expected_owner:users.a,material_id:db.target.material_id};
  const invoke=async(body,{headers={},method="POST",raw}={})=>{
    const response=await handler(new Request("https://api.example.invalid/functions/v1/learning-records",{
      method,headers:{Origin:origin,Authorization:"Bearer synthetic-fixture-token","Content-Type":"application/json",...headers},
      ...(["GET","HEAD"].includes(method)?{}:{body:raw??JSON.stringify(body)})}));
    return {status:response.status,headers:response.headers,body:response.status===204?null:await response.json()};
  };
  const append=(events,extra={})=>invoke({...common,operation:"append",events,...extra});
  const read=(extra={})=>invoke({...common,operation:"read",target:db.target,authorization:null,after:"0",upper:null,limit:64,max_bytes:65536,...extra});
  return {...db,state,handler,common,invoke,append,read};
}

test("R4-4 trusted gateway verifies caller, exact JS evidence and durable SQL receipts",async t=>{
  const f=await setup();t.after(()=>f.db.close());
  await t.test("origin, methods, bearer verification, expected owner and pinned namespace gate all service calls",async()=>{
    assert.throws(()=>createCentralTransportHandler({origin:"http://learning.example.invalid",namespace:"x",clients:()=>{}}));
    const body={...f.common,operation:"append",events:[await f.makeEvent(1)]};
    assert.equal((await f.invoke(body,{headers:{Origin:"https://elsewhere.invalid"}})).status,403);
    assert.equal((await f.invoke(body,{method:"GET"})).status,405);
    const preflight=await f.invoke({}, {method:"OPTIONS"});assert.equal(preflight.status,204);
    assert.equal(preflight.headers.get("Access-Control-Allow-Origin"),origin);
    assert.equal((await f.invoke(body,{headers:{Authorization:""}})).status,401);
    f.state.actor=null;assert.equal((await f.invoke(body)).status,401);f.state.actor=users.a;
    assert.equal((await f.append(body.events,{expected_owner:users.b})).status,403);
    assert.equal((await f.append(body.events,{namespace:"another-deployment"})).status,400);
    assert.equal(f.state.calls.length,0);
  });
  await t.test("streaming byte bound, fatal UTF-8, duplicate batch identity and unrecognized envelopes fail before service writes",async()=>{
    const event=await f.makeEvent(2),body={...f.common,operation:"append",events:[event]};
    assert.equal((await f.invoke(body,{raw:" ".repeat(CENTRAL_TRANSPORT_BYTES+1)})).status,400);
    assert.equal((await f.invoke(body,{raw:new Uint8Array([0xc0,0xaf])})).status,400);
    assert.equal((await f.invoke(body,{headers:{"Content-Type":"text/plain"}})).status,400);
    assert.equal((await f.append([event,event])).status,400);
    assert.equal((await f.append([event],{verified_owner:users.a})).status,400);
    assert.equal(f.state.calls.length,0);
  });
  const first=await f.makeEvent(10);
  let firstReceipt;
  await t.test("lost acknowledgment and intervening events return the immutable original receipt",async()=>{
    f.state.loseAck=true;const lost=await f.append([first]);assert.equal(lost.status,503);
    assert.equal(lost.body.code,"unavailable");
    await f.append([await f.makeEvent(11)]);
    const replay=await f.append([first]);assert.equal(replay.status,200);
    assert.equal(replay.body.results[0].status,"replay");firstReceipt=replay.body.results[0].receipt;
    assert.equal(firstReceipt.cursor,"1");
    assert.deepEqual((await f.append([first])).body.results[0].receipt,firstReceipt);
    const changed=await f.makeEvent(10,{calculation:{accepted:true,result:26,error:null}});
    const collision=await f.append([changed]);assert.equal(collision.body.results[0].status,"collision");
    assert.deepEqual(collision.body.results[0].existing,{event_id:first.record.event_id,digest:first.digest});
    assert.equal(collision.body.results[0].receipt,null);
    assert.deepEqual((await f.append([first])).body.results[0].receipt,firstReceipt);
  });
  await t.test("mixed invalid schema, forged digest and unsupported fact retain explicit rejections beside valid acceptance",async()=>{
    const valid=await f.makeEvent(20),forged=structuredClone(await f.makeEvent(21));
    forged.record.payload.evidence.values[0]="999";
    const invalid=structuredClone(await f.makeEvent(22));invalid.record.payload.extra=true;invalid.digest=await recordDigest(invalid.record);
    const base=await f.makeEvent(23),fact=await sealTypedEvent({...base.record,kind:"reading-change",source_type:"native-progress-fact",
      payload:{marked:true,parents:[],occurred_at:"2026-12-05T01:02:03.000Z"}},f.scope);
    const result=await f.append([forged,valid,invalid,fact]);assert.equal(result.status,200);
    assert.deepEqual(result.body.results.map(r=>r.status),["rejected","accepted","rejected","rejected"]);
    assert.deepEqual(f.state.calls.at(-1).args.entries.map(e=>e.event_id),[valid.record.event_id]);
    const allInvalid=await f.append([forged]);assert.equal(allInvalid.status,200);
    assert.deepEqual(f.state.calls.at(-1).args.entries,[]);
    assert.equal(allInvalid.body.results[0].reason,"unsupported_event");
  });
  let special;
  await t.test("canonical text preserves JS exponent numbers, Unicode, NUL and lone surrogates through SQL text storage",async()=>{
    special=await f.makeEvent(30,{evidence:{values:["\u0000\ud800🧮","1e-7","日本語"],formula:" =SUM(B2:B4) ",tool_state:null},
      calculation:{accepted:true,result:1e-7,error:null}});
    const legacy=await f.makeLegacy(31,{values:["1e-7","0","0"]});
    const result=await f.append([special,legacy]);assert.equal(result.status,200);
    assert.deepEqual(result.body.results.map(r=>r.status),["accepted","accepted"]);
    const calls=f.state.calls.at(-1).args.entries;
    assert.equal(calls[0].canonical_record,canonicalRecordJSON(special.record));
    assert.match(calls[0].canonical_record,/1e-7/);assert.match(calls[0].canonical_record,/\\u0000\\ud800/);
    const page=await f.read();assert.equal(page.status,200);
    assert.equal(page.body.bytes,new TextEncoder().encode(JSON.stringify(page.body)).byteLength);
    await verifyCentralReadResponse(f.scope,{target:f.target,authorization:null,after:"0",upper:null,page:page.body,limit:64,maxBytes:65536});
    assert.equal(page.body.rows.find(r=>r.receipt.digest===special.digest).canonical_record,canonicalRecordJSON(special.record));
  });
  await t.test("invalid historical evaluator evidence cannot reach the service append primitive",async()=>{
    const event=structuredClone(await f.makeLegacy(32));event.record.original.result=999;
    event.record.recorded_outcome.calculation_result=999;event.digest=await recordDigest(event.record);
    const result=await f.append([event]);assert.equal(result.status,200);assert.equal(result.body.results[0].status,"rejected");
    assert.deepEqual(f.state.calls.at(-1).args.entries,[]);
  });
  await t.test("omitted SQL acknowledgment cannot be presented as acceptance",async()=>{
    f.state.omitReceipt=true;assert.equal((await f.append([await f.makeEvent(40)])).status,503);f.state.omitReceipt=false;
    assert.equal((await f.append([await f.makeEvent(40)])).body.results[0].status,"replay");
  });
  await t.test("revoked access denies even old receipt replay; renewed access yields explicit context change",async()=>{
    const old=(await f.read({limit:1})).body;
    await f.as(users.admin,"select cp_set_section_grant($1,'office.excel','deny')",[users.a]);
    assert.equal((await f.append([first])).status,403);assert.equal((await f.read()).status,403);
    await f.as(users.admin,"select cp_set_section_grant($1,'office.excel','allow')",[users.a]);
    const changed=await f.read({authorization:old.authorization,after:old.next,upper:old.upper,limit:1});
    assert.equal(changed.status,200);assert.equal(changed.body.status,"authorization_changed");
    assert.equal(changed.body.next,old.next);assert.equal(changed.body.upper,null);assert.deepEqual(changed.body.rows,[]);
    assert.deepEqual((await f.append([first])).body.results[0].receipt,firstReceipt);
  });
});
