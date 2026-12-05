import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createCentralTransportDatabase,APPEND_SQL,READ_SQL,eventId,users,entry} from "./excel-central-transport-database-fixture.mjs";
import {canonicalRecordJSON,recordDigest} from "../learning-records/record-contracts.mjs";
import {verifyLearningEvent} from "../learning-records/typed-events.mjs";

const denied=code=>error=>error.code===code;
const sha=text=>"lr1:sha256:"+createHash("sha256").update(text,"utf8").digest("hex");
const clone=value=>structuredClone(value);
const utf8=value=>new TextEncoder().encode(JSON.stringify(value)).byteLength;
const counts=async db=>(await db.query(`select
 (select count(*)::int from cp_private.learning_record_events) events,
 (select count(*)::int from cp_private.learning_record_receipts) receipts,
 (select coalesce(sum(last_cursor),0)::int from cp_private.learning_record_streams) cursors`)).rows[0];

test("R4-4 isolated SQL journal preserves authority, immutable receipts and bounded stream reads",async t=>{
  const f=await createCentralTransportDatabase();
  const {db,scope,target}=f;
  try{
    await t.test("broad fixture defaults cannot expose service-only functions or private tables",async()=>{
      const functions=["public.cp_service_learning_append(uuid,uuid,text,uuid,jsonb)",
        "public.cp_service_learning_read(uuid,uuid,text,uuid,jsonb,jsonb,bigint,bigint,integer,integer)"];
      for(const fn of functions)for(const role of ["anon","authenticated","service_role"]){
        const allowed=(await db.query("select has_function_privilege($1,$2,'EXECUTE') allowed",[role,fn])).rows[0].allowed;
        assert.equal(allowed,role==="service_role",role+" "+fn);
      }
      for(const table of ["learning_record_streams","learning_record_events","learning_record_receipts"]){
        const name="cp_private."+table;
        assert.equal((await db.query("select relrowsecurity enabled from pg_class where oid=$1::regclass",[name])).rows[0].enabled,true);
        for(const role of ["anon","authenticated","service_role"])
          for(const privilege of ["SELECT","INSERT","UPDATE","DELETE"])
            assert.equal((await db.query("select has_table_privilege($1,$2,$3) allowed",[role,name,privilege])).rows[0].allowed,false);
        for(const user of [null,users.a,users.admin])for(const sql of [
          "select * from "+name,"update "+name+" set owner_id=owner_id","delete from "+name])
          await assert.rejects(()=>f.as(user,sql),denied("42501"));
      }
      const event=await f.makeEvent(1);
      for(const user of [null,users.a,users.admin]){
        await assert.rejects(()=>f.as(user,APPEND_SQL,f.appendParameters([event])),denied("42501"));
        await assert.rejects(()=>f.as(user,READ_SQL,f.readParameters()),denied("42501"));
      }
      await assert.rejects(()=>f.service("select * from cp_private.learning_record_events"),denied("42501"));
      await assert.rejects(()=>f.service("select cp_private.learning_authorized_material($1,$2)",[users.a,target.material_id]),denied("42501"));
      assert.deepEqual(await counts(db),{events:0,receipts:0,cursors:0});
    });

    await t.test("permanent receipt survives lost acknowledgement, intervening events and collision variants",async()=>{
      const original=await f.makeEvent(10),first=await f.append([original]);
      assert.equal(first.results[0].status,"accepted");
      assert.equal(first.results[0].receipt.cursor,"1");
      assert.deepEqual(first.results[0].receipt.target,target);
      const other=await f.makeEvent(11),legacy=await f.makeLegacy(12);
      assert.deepEqual((await f.append([other,legacy])).results.map(r=>r.status),["accepted","accepted"]);
      const retry=(await f.append([original])).results[0];
      assert.equal(retry.status,"replay");
      assert.deepEqual(retry.receipt,first.results[0].receipt,"including the original cursor and accepted_at");
      const changed=await f.makeEvent(10,{calculation:{accepted:true,result:26,error:null}}),mixed=await f.append([changed,await f.makeEvent(13)]);
      assert.equal(mixed.results[0].status,"collision");
      assert.equal(mixed.results[0].reason,"identity_collision");
      assert.equal(mixed.results[0].receipt,null);
      assert.deepEqual(mixed.results[0].existing,{event_id:eventId(10),digest:original.digest});
      assert.equal(mixed.results[1].status,"accepted");
      assert.equal(mixed.results[1].receipt.cursor,"4");
      const second=await f.seedMaterial({variant:"mechanical"}),moved=await f.makeEvent(10,{target:second.target});
      const collision=(await f.append([moved],{materialId:second.material.id})).results[0];
      assert.deepEqual(collision.existing,{event_id:eventId(10),digest:original.digest});
      assert.equal(collision.receipt,null);
      assert.ok(!JSON.stringify(collision).includes(target.material_id),"collision exposes no original material or target");
      assert.deepEqual((await f.append([original])).results[0].receipt,first.results[0].receipt);
      assert.deepEqual(await counts(db),{events:4,receipts:4,cursors:4});
    });

    await t.test("server verifies the exact published material references, kind and UTF-8 hash per item",async()=>{
      const valid=await f.makeEvent(20),badTarget=entry(await f.makeEvent(21)),badHash=entry(await f.makeEvent(22)),
        badKind=entry(await f.makeEvent(23)),nullSource=entry(await f.makeEvent(24)),tooLarge=entry(await f.makeEvent(25));
      badTarget.target.dataset_ref.version++;
      badHash.digest="lr1:sha256:"+"0".repeat(64);
      badKind.kind="guided-completion";
      nullSource.source_type=null;
      tooLarge.canonical_record="x".repeat(32769);tooLarge.digest=sha(tooLarge.canonical_record);
      const result=await f.append([badTarget,badHash,badKind,nullSource,tooLarge,valid]);
      assert.deepEqual(result.results.map(r=>r.status),["rejected","rejected","rejected","rejected","rejected","accepted"]);
      assert.deepEqual(result.results.slice(0,5).map(r=>r.reason),["target_mismatch","digest_mismatch","unsupported_event","unsupported_event","event_too_large"]);
      assert.equal(result.results[5].receipt.cursor,"5");
      const before=await counts(db);
      await assert.rejects(()=>f.append(Array.from({length:17},()=>valid)),denied("22023"));
      await assert.rejects(()=>f.append([valid],{expectedOwner:users.b}),denied("42501"));
      await assert.rejects(()=>f.append([valid],{owner:users.b}),denied("42501"));
      await assert.rejects(()=>f.read({owner:users.b}),denied("42501"));
      assert.deepEqual(await counts(db),before);
    });

    await t.test("failure after inserting an event rolls back only that item and its cursor",async()=>{
      const failed=await f.makeEvent(30),next=await f.makeEvent(31),before=await counts(db);
      await db.exec(`create function cp_private.r44_fixture_fail_receipt() returns trigger language plpgsql as $$
        begin if new.event_id='${eventId(30)}'::uuid then raise exception 'injected item failure' using errcode='22023'; end if;return new;end;$$;
        create trigger r44_fixture_fail_receipt before insert on cp_private.learning_record_receipts
          for each row execute function cp_private.r44_fixture_fail_receipt();`);
      try{
        const batch=await f.append([failed,next]);
        assert.deepEqual(batch.results.map(r=>r.status),["rejected","accepted"]);
        assert.equal(batch.results[1].receipt.cursor,"6");
        assert.equal((await db.query("select count(*)::int n from cp_private.learning_record_events where event_id=$1",[eventId(30)])).rows[0].n,0);
        assert.deepEqual(await counts(db),{events:before.events+1,receipts:before.receipts+1,cursors:before.cursors+1});
      }finally{await db.exec("drop trigger r44_fixture_fail_receipt on cp_private.learning_record_receipts;drop function cp_private.r44_fixture_fail_receipt();");}
      const retry=(await f.append([failed])).results[0];
      assert.equal(retry.status,"accepted");assert.equal(retry.receipt.cursor,"7");
    });

    await t.test("transaction rollback never consumes a cursor or leaves an acknowledgement",async()=>{
      const source=await f.seedMaterial({variant:"finance"}),event=await f.makeEvent(40,{target:source.target}),before=await counts(db);
      await db.exec("begin;set local role service_role;");
      try{
        const transient=(await db.query(APPEND_SQL,f.appendParameters([event],{materialId:source.material.id}))).rows[0].data;
        assert.equal(transient.results[0].receipt.cursor,"1");
      }finally{await db.exec("rollback;");}
      assert.deepEqual(await counts(db),before);
      const empty=await f.read({materialId:source.material.id});
      assert.equal(empty.upper,"0");assert.equal(empty.complete,true);assert.deepEqual(empty.rows,[]);
      const retry=(await f.append([event],{materialId:source.material.id})).results[0];
      assert.equal(retry.status,"accepted");assert.equal(retry.receipt.cursor,"1");
    });

    await t.test("silently suppressed or altered writes never produce accepted receipts",async()=>{
      for(const [index,mode] of ["event-suppress","receipt-suppress","receipt-alter"].entries()){
        const source=await f.seedMaterial(),options={materialId:source.material.id},
          failed=await f.makeEvent(300+index*10,{target:source.target}),good=await f.makeEvent(301+index*10,{target:source.target}),
          table=mode.startsWith("event")?"learning_record_events":"learning_record_receipts",before=await counts(db);
        await db.exec(`create function cp_private.r44_fixture_silent_write() returns trigger language plpgsql as $$
          begin ${mode.endsWith("alter")?"new.receipt:=jsonb_set(new.receipt,'{cursor}','\"999\"');return new;":"return null;"} end;$$;
          create trigger r44_fixture_silent_write before insert on cp_private.${table}
            for each row when (new.event_id='${failed.record.event_id}'::uuid)
            execute function cp_private.r44_fixture_silent_write();`);
        try{
          const direct=(await f.append([failed],options)).results[0];
          assert.equal(direct.status,"rejected",mode);assert.equal(direct.reason,"journal_integrity_failure",mode);
          assert.equal(direct.receipt,null);assert.deepEqual(await counts(db),before,mode);
          const mixed=await f.append([failed,good],options);
          assert.deepEqual(mixed.results.map(r=>r.status),["rejected","accepted"],mode);
          assert.equal(mixed.results[1].receipt.cursor,"1",mode);
          assert.deepEqual(await counts(db),{events:before.events+1,receipts:before.receipts+1,cursors:before.cursors+1},mode);
          const page=await f.read(options);
          assert.equal(page.rows.length,1);assert.equal(page.rows[0].receipt.event_id,good.record.event_id);
        }finally{await db.exec(`drop trigger r44_fixture_silent_write on cp_private.${table};drop function cp_private.r44_fixture_silent_write();`);}
        const retry=(await f.append([failed],options)).results[0];
        assert.equal(retry.status,"accepted");assert.equal(retry.receipt.cursor,"2");
      }
      for(const [index,mode] of ["suppress","alter"].entries()){
        const source=await f.seedMaterial(),options={materialId:source.material.id},
          event=await f.makeEvent(340+index,{target:source.target}),before=await counts(db);
        await db.exec(`create function cp_private.r44_fixture_silent_counter() returns trigger language plpgsql as $$
          begin ${mode==="alter"?"new.last_cursor:=new.last_cursor+5;return new;":"return null;"} end;$$;
          create trigger r44_fixture_silent_counter before update on cp_private.learning_record_streams
            for each row when (new.material_id='${source.material.id}'::uuid)
            execute function cp_private.r44_fixture_silent_counter();`);
        try{
          const result=(await f.append([event],options)).results[0];
          assert.equal(result.status,"rejected");assert.equal(result.reason,"journal_integrity_failure");
          assert.deepEqual(await counts(db),before);
          assert.equal((await f.read(options)).upper,"0");
        }finally{await db.exec("drop trigger r44_fixture_silent_counter on cp_private.learning_record_streams;drop function cp_private.r44_fixture_silent_counter();");}
        assert.equal((await f.append([event],options)).results[0].receipt.cursor,"1");
      }
    });

    await t.test("published integral number lexemes produce the exact JS target and empty reads still check it",async()=>{
      for(const [index,versionLexeme] of ["1.0","1e0","9007199254740991.0"].entries()){
        const source=await f.seedMaterial({versionLexeme}),options={materialId:source.material.id},
          raw=(await db.query("select payload#>>'{content,bundle,lesson,version}' version from cp_material_versions where id=$1",[source.material.id])).rows[0].version;
        if(versionLexeme.endsWith(".0"))assert.equal(raw,versionLexeme,"admin RPC retained the decimal numeric lexeme");
        const wrong={...source.target,material_version:2};
        await assert.rejects(()=>f.read({...options,target:wrong}),denied("22023"));
        const empty=await f.read(options);assert.equal(empty.upper,"0");assert.deepEqual(empty.rows,[]);
        const event=await f.makeEvent(360+index,{target:source.target}),receipt=(await f.append([event],options)).results[0].receipt;
        assert.deepEqual(receipt.target,source.target);
        assert.equal(receipt.target.lesson_ref.version,Number(versionLexeme));
        const page=await f.read(options);assert.equal(page.rows[0].canonical_record,canonicalRecordJSON(event.record));
        if(index===2)assert.match(source.target.progress_identity,/^cp-content-v1:sha256:/);
      }
      const invalidId=clone(f.material.payload);
      invalidId.content.bundle.dataset.id="dataset.é";invalidId.content.bundle.lesson.dataset_ref.id="dataset.é";
      await assert.rejects(()=>f.scalar(users.admin,"select cp_admin_material_save(null,0,$1) data",[invalidId]),denied("22023"));
      const unsafeVersion=clone(f.material.payload);
      unsafeVersion.content.bundle.dataset.version=9007199254740992;unsafeVersion.content.bundle.lesson.dataset_ref.version=9007199254740992;
      await assert.rejects(()=>f.scalar(users.admin,"select cp_admin_material_save(null,0,$1) data",[unsafeVersion]),denied("22023"));
      await db.exec("reset role");
    });

    await t.test("JS canonical number and string bytes survive PostgreSQL without JSONB reserialization",async()=>{
      const source=await f.seedMaterial(),numbers=[0,Number.MIN_VALUE,1e-7,1e-6,1e20,1e21,1e23,
        1000000000000000100,Number.MAX_SAFE_INTEGER,Number.MAX_VALUE,Math.PI,-Number.MIN_VALUE,-1e21];
      const events=[];
      for(let i=0;i<numbers.length;i++)events.push(await f.makeEvent(100+i,{target:source.target,
        calculation:{accepted:true,result:numbers[i],error:null},
        evidence:{values:["\u0000","\ud800","尾\udfff🙂\\\"\n"],formula:"\t=SUM(B2:B4)\r\n",tool_state:null}}));
      events.push(await f.makeEvent(119,{target:source.target,
        evidence:{values:["é","e\u0301","\u2028\u2029"],formula:"=SUM(B2:B4)",tool_state:null},
        calculation:{accepted:false,result:null,error:"記録\u0000\udfff🙂"}}));
      for(const event of events)await verifyLearningEvent(event,scope);
      assert.ok(events.some(e=>entry(e).canonical_record.includes("1e+21")));
      assert.ok(events.some(e=>entry(e).canonical_record.includes("5e-324")));
      assert.ok(entry(events[0]).canonical_record.includes("\\ud800"));
      assert.ok(entry(events[0]).canonical_record.includes("\\u0000"));
      const accepted=await f.append(events,{materialId:source.material.id});
      assert.ok(accepted.results.every(r=>r.status==="accepted"));
      const page=await f.read({materialId:source.material.id});
      assert.equal(page.rows.length,events.length);
      for(let i=0;i<events.length;i++){
        const row=page.rows[i];
        assert.equal(row.canonical_record,canonicalRecordJSON(events[i].record));
        assert.equal(sha(row.canonical_record),events[i].digest);
        const restored=await verifyLearningEvent({record:JSON.parse(row.canonical_record),digest:row.receipt.digest},scope);
        assert.deepEqual(restored,events[i]);
        assert.equal(await recordDigest(restored.record),row.receipt.digest);
      }
      const sqlBytes=(await db.query("select octet_length($1::jsonb::text) n",[JSON.stringify(page)])).rows[0].n;
      assert.equal(page.bytes,sqlBytes);assert.ok(utf8(page)<=page.bytes);
    });

    await t.test("owner UUID namespaces are independent while receipts remain globally unique within an owner",async()=>{
      const source=await f.seedMaterial({owners:[users.a,users.b]}),a=await f.makeEvent(150,{target:source.target}),
        bScope={...scope,owner_id:users.b},b=await f.makeEvent(150,{target:source.target,scope:bScope});
      const ar=await f.append([a],{materialId:source.material.id}),br=await f.append([b],{owner:users.b,materialId:source.material.id});
      assert.equal(ar.results[0].receipt.cursor,"1");assert.equal(br.results[0].receipt.cursor,"1");
      assert.notEqual(ar.results[0].receipt.digest,br.results[0].receipt.digest);
      const page=await f.read({owner:users.b,materialId:source.material.id});
      assert.equal(page.rows.length,1);assert.equal(page.rows[0].receipt.owner_id,users.b);
      const stale=await f.read({owner:users.b,materialId:source.material.id,authorization:ar.authorization,after:"1",upper:"1"});
      assert.equal(stale.status,"authorization_changed");assert.deepEqual(stale.rows,[]);assert.equal(stale.next,"1");assert.equal(stale.upper,null);
      const namespaceCollision=await f.append([a],{namespace:"another-configured-project",materialId:source.material.id});
      assert.equal(namespaceCollision.results[0].status,"collision");
      await assert.rejects(()=>f.read({namespace:"another-configured-project",materialId:source.material.id}),denied("42501"));
    });

    await t.test("revocation is checked before durable replay and read; renewed authorization changes context",async()=>{
      const event=await f.makeEvent(200),accepted=await f.append([event]),originalReceipt=accepted.results[0].receipt,
        checkpoint=await f.read({limit:2});
      await f.as(users.admin,"select cp_set_section_grant($1,'office.excel','deny')",[users.a]);
      try{
        await assert.rejects(()=>f.append([event]),denied("42501"));
        await assert.rejects(()=>f.read({authorization:checkpoint.authorization,after:checkpoint.next,upper:checkpoint.upper}),denied("42501"));
      }finally{await f.as(users.admin,"select cp_set_section_grant($1,'office.excel','allow')",[users.a]);await db.exec("reset role");}
      const changed=await f.read({authorization:checkpoint.authorization,after:checkpoint.next,upper:checkpoint.upper});
      assert.equal(changed.status,"authorization_changed");assert.equal(changed.next,checkpoint.next);
      assert.equal(changed.upper,null);assert.equal(changed.complete,false);assert.deepEqual(changed.rows,[]);
      assert.notDeepEqual(changed.authorization,checkpoint.authorization);
      const restart=await f.read({authorization:changed.authorization});
      assert.equal(restart.after,"0");assert.equal(restart.rows[0].receipt.cursor,"1");
      assert.deepEqual((await f.append([event])).results[0].receipt,originalReceipt);
      const before=await counts(db);
      await f.as(users.admin,"select cp_set_learner($1,'suspended','Synthetic journal learner')",[users.a]);
      try{await assert.rejects(()=>f.append([event]),denied("42501"));}
      finally{await f.as(users.admin,"select cp_set_learner($1,'active','Synthetic journal learner')",[users.a]);await db.exec("reset role");}
      assert.deepEqual(await counts(db),before);
    });

    await t.test("material assignment and publication revocation also deny original receipt lookups",async()=>{
      const source=await f.seedMaterial(),event=await f.makeEvent(210,{target:source.target}),options={materialId:source.material.id};
      const first=await f.append([event],options);
      let revision=(await db.query("select revision::text value from cp_material_versions where id=$1",[source.material.id])).rows[0].value;
      await f.as(users.admin,"select cp_admin_material_assign($1,$2,$3)",[source.material.id,revision,
        {learners:[],groups:[],excluded:[users.a],release_answers:false}]);
      await assert.rejects(()=>f.append([event],options),denied("42501"));await assert.rejects(()=>f.read(options),denied("42501"));
      await db.exec("reset role");
      revision=(await db.query("select revision::text value from cp_material_versions where id=$1",[source.material.id])).rows[0].value;
      await f.as(users.admin,"select cp_admin_material_assign($1,$2,$3)",[source.material.id,revision,
        {learners:[users.a],groups:[],excluded:[],release_answers:false}]);
      const renewed=await f.read({...options,authorization:first.authorization});
      assert.equal(renewed.status,"authorization_changed");
      assert.deepEqual((await f.append([event],options)).results[0].receipt,first.results[0].receipt);
      await db.exec("reset role");
      revision=(await db.query("select revision::text value from cp_material_versions where id=$1",[source.material.id])).rows[0].value;
      await f.as(users.admin,"select cp_admin_material_transition($1,$2,'archived',false)",[source.material.id,revision]);
      await assert.rejects(()=>f.append([event],options),denied("42501"));await assert.rejects(()=>f.read(options),denied("42501"));
    });

    await t.test("effective groups, explicit denies and answer release match U8; profile changes invalidate checkpoints",async()=>{
      const source=await f.seedMaterial({materialType:"answer_sheet"}),options={materialId:source.material.id},
        gid=await f.scalar(users.admin,"select cp_admin_save_profile_group(null,0,'R4-4 synthetic journal group','') data");
      const profile=async groups=>{
        await db.exec("reset role");
        const revision=(await db.query("select coalesce((select revision::text from cp_learning_profiles where user_id=$1),'0') value",[users.a])).rows[0].value;
        await f.as(users.admin,"select cp_admin_save_profile($1,$2,'{}',$3::uuid[])",[users.a,revision,groups]);
        await db.exec("reset role");
      };
      const audience=async({learners=[],groups=[gid],excluded=[],release_answers=false}={})=>{
        await db.exec("reset role");
        const revision=(await db.query("select revision::text value from cp_material_versions where id=$1",[source.material.id])).rows[0].value;
        await f.as(users.admin,"select cp_admin_material_assign($1,$2,$3)",[source.material.id,revision,{learners,groups,excluded,release_answers}]);
        await db.exec("reset role");
      };
      const parity=async(allowed,owner=users.a)=>{
        if(allowed){
          assert.equal((await f.scalar(owner,"select cp_read_material($1) data",[source.material.id])).id,source.material.id);
          assert.equal((await f.append([],{...options,owner})).owner_id,owner);
          assert.equal((await f.read({...options,owner})).owner_id,owner);
        }else{
          await assert.rejects(()=>f.scalar(owner,"select cp_read_material($1) data",[source.material.id]),denied("42501"));
          await assert.rejects(()=>f.append([],{...options,owner}),denied("42501"));
          await assert.rejects(()=>f.read({...options,owner}),denied("42501"));
        }
        await db.exec("reset role");
      };
      await profile([gid]);await audience();await parity(false);await parity(true,users.admin);
      await audience({release_answers:true});await parity(true);await parity(false,users.b);
      const event=await f.makeEvent(400,{target:source.target}),first=await f.append([event],options),checkpoint=await f.read(options);
      const before=(await db.query(`select m.access_revision::text access_revision,v.revision::text material_revision
        from cp_memberships m cross join cp_material_versions v where m.user_id=$1 and v.id=$2`,[users.a,source.material.id])).rows[0];
      await profile([]);await parity(false);await assert.rejects(()=>f.append([event],options),denied("42501"));
      await profile([gid]);await parity(true);
      const after=(await db.query(`select m.access_revision::text access_revision,v.revision::text material_revision
        from cp_memberships m cross join cp_material_versions v where m.user_id=$1 and v.id=$2`,[users.a,source.material.id])).rows[0];
      assert.deepEqual(after,before,"only the profile revision changed during group removal and renewal");
      const changed=await f.read({...options,authorization:checkpoint.authorization,after:"1",upper:"1"});
      assert.equal(changed.status,"authorization_changed");assert.equal(changed.next,"1");assert.equal(changed.upper,null);assert.deepEqual(changed.rows,[]);
      assert.deepEqual((await f.append([event],options)).results[0].receipt,first.results[0].receipt);
      await audience({excluded:[users.a],release_answers:true});await parity(false);
      await audience({learners:[users.a],groups:[],release_answers:false});await parity(false);
      await audience({learners:[users.a],groups:[],release_answers:true});await parity(true);
    });

    await t.test("captured upper checkpoints, UTF-8 page bounds and real indexed traversal retain late offline events",async()=>{
      const source=await f.seedMaterial(),options={materialId:source.material.id},events=[];
      for(let i=0;i<512;i++)events.push(await f.makeEvent(1000+i,{target:source.target,
        evidence:{values:["漢".repeat(40),"🙂".repeat(20),"₱".repeat(40)],formula:"=SUM(B2:B4)",tool_state:null},
        calculation:{accepted:false,result:null,error:"未検証".repeat(80)}}));
      for(let i=0;i<events.length;i+=16){
        const batch=await f.append(events.slice(i,i+16),options);
        assert.ok(batch.results.every(r=>r.status==="accepted"));
      }
      let page=await f.read({...options,limit:64,maxBytes:65536}),seen=[];
      const captured=page.upper,authorization=page.authorization;
      assert.equal(captured,"512");assert.ok(page.rows.length<64,"UTF-8 bound, not only row count, limits this page");
      const late=await f.makeEvent(1999,{target:source.target,submittedAt:"2000-01-01T00:00:00.000Z"});
      assert.equal((await f.append([late],options)).results[0].receipt.cursor,"513");
      let previous=0,pages=0;
      for(;;){
        pages++;
        assert.equal(page.upper,captured);assert.ok(page.rows.length<=64);assert.ok(page.bytes<=65536);
        assert.ok(utf8(page)<=page.bytes);assert.ok(page.rows.length>0);
        for(const row of page.rows){assert.equal(Number(row.receipt.cursor),++previous);seen.push(row.receipt.event_id);}
        assert.equal(page.next,String(previous));assert.equal(page.complete,page.next===page.upper);
        if(page.complete)break;
        page=await f.read({...options,authorization,after:page.next,upper:captured,limit:64,maxBytes:65536});
      }
      assert.ok(pages>1);assert.equal(new Set(seen).size,512);assert.ok(!seen.includes(late.record.event_id));
      const next=await f.read({...options,authorization,after:captured,upper:null});
      assert.equal(next.upper,"513");assert.equal(next.rows.length,1);assert.equal(next.rows[0].receipt.event_id,late.record.event_id);
      assert.equal(JSON.parse(next.rows[0].canonical_record).payload.submitted_at,"2000-01-01T00:00:00.000Z");
      const end=await f.read({...options,authorization,after:"513",upper:"513"});
      assert.equal(end.complete,true);assert.deepEqual(end.rows,[]);
      await assert.rejects(()=>f.read({...options,after:"1"}),denied("22023"));
      await assert.rejects(()=>f.read({...options,authorization,upper:"514"}),denied("22023"));
      await assert.rejects(()=>f.read({...options,authorization,after:"5",upper:"4"}),denied("22023"));
      for(const limits of [{limit:0},{limit:65},{maxBytes:65535},{maxBytes:524289}])
        await assert.rejects(()=>f.read({...options,...limits}),denied("22023"));
      await db.exec("analyze cp_private.learning_record_events;analyze cp_private.learning_record_receipts;");
      const plan=(await db.query(`explain (analyze,buffers,format json)
        select e.canonical_record,e.cursor,r.receipt from cp_private.learning_record_events e
        join cp_private.learning_record_receipts r on r.owner_id=e.owner_id and r.event_id=e.event_id
        where e.owner_id=$1 and e.material_id=$2 and e.cursor>$3 and e.cursor<=$4 order by e.cursor limit 8`,
        [scope.owner_id,source.material.id,"500","513"])).rows[0]["QUERY PLAN"][0].Plan;
      const flatten=node=>[node,...(node.Plans??[]).flatMap(flatten)],nodes=flatten(plan),
        index=nodes.find(n=>n["Index Name"]==="learning_record_events_owner_id_material_id_cursor_key");
      assert.ok(index,JSON.stringify(plan));
      for(const field of ["owner_id","material_id","cursor"])assert.ok(index["Index Cond"].includes(field));
      assert.ok(index["Actual Rows"]<=13);assert.equal(plan["Actual Rows"],8);
      t.diagnostic("512-event history traversed by UTF-8 bounded pages; real EXPLAIN ANALYZE used owner/material/cursor index.");
    });
  }finally{await db.close();}
});
