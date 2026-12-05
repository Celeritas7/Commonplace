// R4-4 candidate-only native PostgreSQL qualification. This runner installs
// immutable U1-U9 and the uninstalled journal candidate only in its own fresh
// disposable database. No hosted service, account or application is contacted.
import assert from "node:assert/strict";
import {openNativeTransportDatabase,waitForBlocked,observeOperation} from "./excel-central-transport-native-support.mjs";
import {prepareCentralTransportDatabase,APPEND_SQL,READ_SQL,users,eventId,entry} from "../tests/excel-central-transport-database-fixture.mjs";

const runtime=await openNativeTransportDatabase();
const observations=[];
let primaryFailure;
try{
  const f=await prepareCentralTransportDatabase(runtime.db);
  await runtime.db.exec("reset role");
  const observer=await runtime.connect("observer");
  const check=async(name,work)=>{await work();console.log("PASS "+name);};
  const append=async(client,events,options={})=>(await client.query(APPEND_SQL,f.appendParameters(events,options))).rows[0].data;
  const read=async(client,options={})=>(await client.query(READ_SQL,f.readParameters(options))).rows[0].data;
  const serviceTransaction=async client=>client.query("begin;set local role service_role;");
  const administratorTransaction=async client=>{
    await client.query("begin");
    await client.query("select set_config('request.jwt.claim.sub',$1,true)",[users.admin]);
    await client.query("set local role authenticated");
  };
  const grant=(client,decision)=>client.query("select public.cp_set_section_grant($1,'office.excel',$2)",[users.a,decision]);
  const restoreAccess=async()=>{
    await f.as(users.admin,"select public.cp_set_section_grant($1,'office.excel','allow')",[users.a]);
    await runtime.db.exec("reset role");
  };
  const makeFor=(source,n,options={})=>f.makeEvent(n,{scope:source.scope,target:source.target,...options});
  const asTarget=source=>({owner:source.scope.owner_id,materialId:source.material.id,target:source.target});
  const connections=async(names,work)=>{
    const clients=await Promise.all(names.map(name=>runtime.connect(name)));
    try{return await work(...clients);}finally{
      // Roll back every owned connection together: an idle holder must release
      // its lock even when another connection is still waiting on that holder.
      await Promise.all(clients.map(client=>client.query("rollback").catch(()=>{})));
      await Promise.all(clients.map(client=>runtime.disconnect(client)));
    }
  };
  const success=operation=>{
    assert.equal(operation.ok,true,operation.error?.message);
    return operation.value;
  };
  const denied=operation=>{
    assert.equal(operation.ok,false,"A currently revoked request was accepted.");
    assert.equal(operation.error.code,"42501");
  };
  const retained=async(owner,material)=>(await observer.query(
    "select e.event_id,e.cursor::text,e.digest,r.receipt from cp_private.learning_record_events e join cp_private.learning_record_receipts r using(owner_id,event_id) where e.owner_id=$1 and e.material_id=$2 order by e.cursor",
    [owner,material])).rows;
  const rowCount=async(owner,material)=>(await observer.query(
    "select count(*)::integer count from cp_private.learning_record_events where owner_id=$1 and material_id=$2",[owner,material])).rows[0].count;

  await check("browser roles cannot bypass the trusted gateway or write journal tables",async()=>{
    const event=await f.makeEvent(1000);
    await connections(["role-probe"],async client=>{
      for(const role of ["anon","authenticated"]){
        await client.query("set role "+role);
        await assert.rejects(append(client,[event]),error=>error.code==="42501");
        await assert.rejects(read(client),error=>error.code==="42501");
        await assert.rejects(client.query("select * from cp_private.learning_record_events"),error=>error.code==="42501");
        await client.query("reset role");
      }
      await client.query("set role service_role");
      await assert.rejects(client.query("delete from cp_private.learning_record_events"),error=>error.code==="42501");
    });
    assert.equal(await rowCount(users.a,f.material.id),0);
  });

  let firstReceipt;
  await check("competing appends and a reader observe only committed, ordered cursors",async()=>{
    const first=await f.makeEvent(1001),second=await f.makeEvent(1002);
    const empty=await f.read();assert.equal(empty.upper,"0");assert.equal(empty.complete,true);
    await connections(["cursor-first","cursor-second","cursor-reader"],async(a,b,reader)=>{
      await serviceTransaction(a);
      firstReceipt=(await append(a,[first])).results[0].receipt;
      assert.equal(firstReceipt.cursor,"1");
      await serviceTransaction(b);
      const secondOperation=observeOperation(append(b,[second]));
      const secondWait=await waitForBlocked(observer,b,a,"Second append");
      assert.equal(secondOperation.settled,false);
      assert.equal(await rowCount(users.a,f.material.id),0,"Uncommitted allocated event became visible.");
      await a.query("commit");
      const secondResult=success(await secondOperation.done);
      assert.equal(secondResult.results[0].receipt.cursor,"2");
      assert.equal(await rowCount(users.a,f.material.id),1,"An uncommitted later event became visible.");
      await serviceTransaction(reader);
      const readOperation=observeOperation(read(reader));
      const readWait=await waitForBlocked(observer,reader,b,"Reader behind uncommitted append");
      await b.query("commit");
      const page=success(await readOperation.done);await reader.query("commit");
      assert.equal(page.upper,"2");assert.equal(page.next,"2");assert.equal(page.complete,true);
      assert.deepEqual(page.rows.map(row=>row.receipt.cursor),["1","2"]);
      observations.push({case:"commit-order",append_wait:secondWait,read_wait:readWait,cursors:["1","2"]});
    });
    const firstPage=await f.read({limit:1});assert.equal(firstPage.upper,"2");assert.equal(firstPage.complete,false);
    const late=await f.makeEvent(1003,{submittedAt:"2020-01-01T00:00:00.000Z"});
    assert.equal((await f.append([late])).results[0].receipt.cursor,"3");
    const continuation=await f.read({authorization:firstPage.authorization,after:firstPage.next,upper:firstPage.upper});
    assert.equal(continuation.upper,"2");assert.equal(continuation.complete,true);
    assert.deepEqual(continuation.rows.map(row=>row.receipt.cursor),["2"]);
    const renewal=await f.read({authorization:firstPage.authorization,after:"2"});
    assert.deepEqual(renewal.rows.map(row=>row.receipt.cursor),["3"]);
    assert.equal(JSON.parse(renewal.rows[0].canonical_record).payload.submitted_at,"2020-01-01T00:00:00.000Z");
    assert.deepEqual((await f.append([first])).results[0].receipt,firstReceipt,"Lost acknowledgement did not return the original durable receipt.");
  });

  await check("rollback releases the earlier allocation without a skipped stream position",async()=>{
    const source=await f.seedMaterial(),first=await makeFor(source,2001),second=await makeFor(source,2002),options=asTarget(source);
    await connections(["rollback-first","rollback-second"],async(a,b)=>{
      await serviceTransaction(a);
      assert.equal((await append(a,[first],options)).results[0].receipt.cursor,"1");
      await serviceTransaction(b);
      const operation=observeOperation(append(b,[second],options));
      const wait=await waitForBlocked(observer,b,a,"Append behind rolled-back allocation");
      assert.equal(await rowCount(users.a,source.material.id),0);
      await a.query("rollback");
      const result=success(await operation.done);
      assert.equal(result.results[0].receipt.cursor,"1");await b.query("commit");
      const rows=await retained(users.a,source.material.id);
      assert.equal(rows.length,1);assert.equal(rows[0].event_id,second.record.event_id);
      observations.push({case:"allocation-rollback",wait,cursor:"1"});
    });
  });

  const revokedSource=await f.seedMaterial(),revokedOptions=asTarget(revokedSource);
  const retainedEvent=await makeFor(revokedSource,3001);
  const retainedReceipt=(await f.append([retainedEvent],revokedOptions)).results[0].receipt;
  await check("a waiting durable replay follows committed or rolled-back revocation",async()=>{
    const oldPage=await f.read(revokedOptions),before=await retained(users.a,revokedSource.material.id);
    for(const commit of [false,true]){
      await connections(["revocation-first","replay-after-revocation"],async(revoker,replayer)=>{
        await administratorTransaction(revoker);await grant(revoker,"deny");
        await serviceTransaction(replayer);
        const operation=observeOperation(append(replayer,[retainedEvent],revokedOptions));
        const wait=await waitForBlocked(observer,replayer,revoker,"Replay behind revocation");
        await revoker.query(commit?"commit":"rollback");
        const result=await operation.done;
        if(commit){denied(result);await replayer.query("rollback");}
        else{assert.deepEqual(success(result).results[0].receipt,retainedReceipt);await replayer.query("commit");}
        assert.deepEqual(await retained(users.a,revokedSource.material.id),before);
        observations.push({case:commit?"revocation-first-commit":"revocation-first-rollback",wait,result:commit?"42501":"original receipt"});
      });
    }
    await assert.rejects(f.read(revokedOptions),error=>error.code==="42501");
    await restoreAccess();
    const changed=await f.read({...revokedOptions,authorization:oldPage.authorization,after:oldPage.next,upper:oldPage.upper});
    assert.equal(changed.status,"authorization_changed");assert.equal(changed.rows.length,0);assert.equal(changed.next,oldPage.next);
    assert.equal((await f.read(revokedOptions)).rows.length,1);
  });

  await check("revocation waits for an admitted append, then denies its next replay and read",async()=>{
    const event=await makeFor(revokedSource,3002);
    await connections(["append-before-revocation","revocation-after-append"],async(writer,revoker)=>{
      await serviceTransaction(writer);
      const receipt=(await append(writer,[event],revokedOptions)).results[0].receipt;
      await administratorTransaction(revoker);
      const operation=observeOperation(grant(revoker,"deny"));
      const wait=await waitForBlocked(observer,revoker,writer,"Revocation behind admitted append");
      await writer.query("commit");success(await operation.done);await revoker.query("commit");
      await assert.rejects(f.append([event],revokedOptions),error=>error.code==="42501");
      await assert.rejects(f.read(revokedOptions),error=>error.code==="42501");
      const rows=await retained(users.a,revokedSource.material.id);
      assert.deepEqual(rows.find(row=>row.event_id===event.record.event_id).receipt,receipt);
      observations.push({case:"append-first-revocation",wait,retained_cursor:receipt.cursor,replay:"42501"});
    });
    await restoreAccess();
  });

  let sharedSource;
  await check("owner-wide identity and independent material streams preserve hidden history",async()=>{
    sharedSource=await f.seedMaterial({owners:[users.a,users.b]});
    const sharedA=await makeFor(sharedSource,4001),sharedB=await makeFor(sharedSource,4001,{scope:{...sharedSource.scope,owner_id:users.b}});
    assert.equal((await f.append([sharedA],asTarget(sharedSource))).results[0].receipt.cursor,"1");
    assert.equal((await f.append([sharedB],{...asTarget(sharedSource),owner:users.b})).results[0].receipt.cursor,"1");
    const ownerA=await f.read(asTarget(sharedSource)),ownerB=await f.read({...asTarget(sharedSource),owner:users.b});
    assert.equal(ownerA.rows.length,1);assert.equal(ownerB.rows.length,1);
    assert.equal(JSON.parse(ownerA.rows[0].canonical_record).scope.owner_id,users.a);
    assert.equal(JSON.parse(ownerB.rows[0].canonical_record).scope.owner_id,users.b);
    const previous=await retained(users.a,f.material.id);
    const collision=await makeFor(sharedSource,1001);
    const result=(await f.append([collision],asTarget(sharedSource))).results[0];
    assert.equal(result.status,"collision");assert.equal(result.reason,"identity_collision");assert.equal(result.receipt,null);
    assert.deepEqual(result.existing,{event_id:eventId(1001),digest:firstReceipt.digest});
    assert.deepEqual(await retained(users.a,f.material.id),previous);
    assert.equal((await f.read(asTarget(sharedSource))).rows.length,1);
    await assert.rejects(f.read({owner:users.b,materialId:f.material.id}),error=>error.code==="42501");
    // A separate previously hidden material begins at its own cursor 1, even
    // after this owner's visible stream has already advanced to cursor 3.
    const hidden=await f.seedMaterial({owners:[users.b]}),bEvent=await makeFor(hidden,4002);
    assert.equal((await f.append([bEvent],asTarget(hidden))).results[0].receipt.cursor,"1");
    await assert.rejects(f.read({materialId:hidden.material.id,target:hidden.target}),error=>error.code==="42501");
    await f.as(users.admin,"select cp_admin_material_assign($1,3,$2)",[hidden.material.id,
      {learners:[users.a,users.b],groups:[],excluded:[],release_answers:false}]);
    await runtime.db.exec("reset role");
    const aEvent=await makeFor(hidden,4003,{scope:{...hidden.scope,owner_id:users.a}});
    assert.equal((await f.append([aEvent],{materialId:hidden.material.id})).results[0].receipt.cursor,"1");
    const newlyVisible=await f.read({materialId:hidden.material.id,target:hidden.target});
    assert.equal(newlyVisible.upper,"1");assert.equal(newlyVisible.rows[0].receipt.event_id,aEvent.record.event_id);
  });

  await check("a failure between event and receipt rolls back only that item and its counter",async()=>{
    const source=await f.seedMaterial(),options=asTarget(source);
    const events=await Promise.all([5001,5002,5003,5004].map(n=>makeFor(source,n)));
    await observer.query(`create function cp_private.r4_fixture_receipt_failure() returns trigger language plpgsql as $$
      begin if new.event_id='${eventId(5002)}'::uuid then raise exception 'synthetic_receipt_failure' using errcode='22023';end if;return new;end;$$;
      create trigger r4_fixture_receipt_failure before insert on cp_private.learning_record_receipts for each row execute function cp_private.r4_fixture_receipt_failure();`);
    try{
      const malformed={...entry(events[3]),source_type:null};
      const result=await f.append([events[0],events[1],malformed,events[2]],options);
      assert.deepEqual(result.results.map(row=>row.status),["accepted","rejected","rejected","accepted"]);
      assert.deepEqual(result.results.filter(row=>row.receipt).map(row=>row.receipt.cursor),["1","2"]);
      const rows=await retained(users.a,source.material.id);
      assert.deepEqual(rows.map(row=>row.event_id),[events[0].record.event_id,events[2].record.event_id]);
      assert.equal((await observer.query("select last_cursor::text from cp_private.learning_record_streams where owner_id=$1 and material_id=$2",[users.a,source.material.id])).rows[0].last_cursor,"2");
      assert.equal((await observer.query("select count(*)::integer count from cp_private.learning_record_events where event_id=$1",[events[1].record.event_id])).rows[0].count,0);
      assert.equal((await f.read(options)).complete,true);
    }finally{
      await observer.query("drop trigger r4_fixture_receipt_failure on cp_private.learning_record_receipts;drop function cp_private.r4_fixture_receipt_failure();");
    }
  });

  await check("bounded reads use the owner, material and cursor index despite unrelated histories",async()=>{
    const otherMaterial=await f.seedMaterial({owners:[users.a]});
    async function fill(source,owner,start){
      const scope={...source.scope,owner_id:owner},sealed=await makeFor(source,start,{scope}),row=entry(sealed),count=5000;
      await observer.query("insert into cp_private.learning_record_streams(owner_id,material_id,namespace,last_cursor) values($1,$2,$3,$4) on conflict(owner_id,material_id) do update set last_cursor=excluded.last_cursor",
        [owner,source.material.id,scope.namespace,count]);
      await observer.query(`with generated as (
        select n,'30000000-0000-4000-8000-'||lpad(($7::integer+n)::text,12,'0') id,
          replace($4,$5,'30000000-0000-4000-8000-'||lpad(($7::integer+n)::text,12,'0')) body from generate_series(2,$8::integer) n
       ), inserted as (
        insert into cp_private.learning_record_events(owner_id,event_id,namespace,material_id,target,kind,source_type,digest,canonical_record,cursor,accepted_at)
        select $1,id::uuid,$2,$3,$6::jsonb,'attempt','native-formula','lr1:sha256:'||encode(sha256(convert_to(body,'UTF8')),'hex'),body,n,'2026-12-05T01:02:03.000Z' from generated
        returning *
       ) insert into cp_private.learning_record_receipts(owner_id,event_id,receipt)
        select owner_id,event_id,jsonb_build_object('version',1,'owner_id',owner_id::text,'namespace',namespace,'material_id',material_id::text,
          'event_id',event_id::text,'kind',kind,'source_type',source_type,'target',target,'digest',digest,'cursor',cursor::text,'accepted_at',accepted_at) from inserted`,
      [owner,scope.namespace,source.material.id,row.canonical_record,sealed.record.event_id,JSON.stringify(source.target),start,count]);
    }
    // Existing cursor 1 in the shared stream belongs to owner B. Fill the rest
    // without changing owner A's one-row stream or its independent checkpoint.
    await fill(sharedSource,users.b,600000);
    const firstOther=await makeFor(otherMaterial,700001);await f.append([firstOther],asTarget(otherMaterial));
    await fill(otherMaterial,users.a,700000);
    await observer.query("analyze cp_private.learning_record_events;analyze cp_private.learning_record_receipts;");
    const query=`explain (analyze,buffers,format json) select e.canonical_record,e.cursor,r.receipt
      from cp_private.learning_record_events e join cp_private.learning_record_receipts r on r.owner_id=e.owner_id and r.event_id=e.event_id
      where e.owner_id=$1 and e.material_id=$2 and e.cursor>$3::bigint and e.cursor<=$4::bigint order by e.cursor limit 64`;
    const plan=(await observer.query(query,[users.a,sharedSource.material.id,"0","1"])).rows[0]["QUERY PLAN"][0].Plan;
    const nodes=[];function walk(node){nodes.push(node);for(const child of node.Plans??[])walk(child);}walk(plan);
    const scan=nodes.find(node=>node["Relation Name"]==="learning_record_events");
    assert.ok(scan&&/Index/.test(scan["Node Type"]),"Journal traversal did not use an index.");
    assert.match(scan["Index Cond"],/owner_id/);assert.match(scan["Index Cond"],/material_id/);assert.match(scan["Index Cond"],/cursor/);
    assert.equal(scan["Actual Rows"],1);assert.equal(scan["Rows Removed by Filter"]??0,0);
    const page=await f.read({...asTarget(sharedSource),limit:1,maxBytes:65536});
    assert.equal(page.rows.length,1);assert.equal(page.upper,"1");assert.equal(page.complete,true);
    assert.ok(page.bytes<=65536);assert.ok(Buffer.byteLength(JSON.stringify(page))<=page.bytes);
    observations.push({case:"bounded-traversal",unrelated_events:9998,node:scan["Node Type"],index:scan["Index Name"],rows:scan["Actual Rows"],filtered:scan["Rows Removed by Filter"]??0});
  });
  console.log(JSON.stringify({status:"passed",mode:runtime.mode,scope:"uninstalled R4-4 SQL candidate",
    nativeTransactions:true,hosted:false,observations},null,2));
}catch(error){primaryFailure=error;throw error;}
finally{
  try{await runtime.close();console.log("PASS disposable PostgreSQL database and owned process cleanup");}
  catch(error){if(primaryFailure)primaryFailure.message+="\nCleanup also failed: "+error.message;else throw error;}
}
