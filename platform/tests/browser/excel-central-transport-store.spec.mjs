import {test,expect} from "@playwright/test";

async function load(page){
  await page.goto("/platform/package.json");
  await page.evaluate(async()=>{
    const paths=["learning-records/companion-store.mjs","learning-records/record-contracts.mjs","learning-records/typed-events.mjs",
      "learning-records/central-transport-contract.mjs","learning-records/central-bridge-contract.mjs",
      "learning-records/central-comparison-token.mjs",
      "learning-records/legacy-source.mjs",
      "learning-records/recovery-capture.mjs","learning-records/recovery-staging.mjs","offline/database.mjs",
      "tests/fixtures/excel-central-bridge.mjs","tests/fixtures/excel-central-transport.mjs","tests/fixtures/excel-learning-source.mjs"];
    window.ct=Object.assign({},...await Promise.all(paths.map(p=>import("/platform/"+p))));
  });
}

test("R4-4 submitted event, v4 bridge and frozen append intent commit atomically under quota and account abort",async({page})=>{
  await load(page);
  const result=await page.evaluate(async()=>{
    const l=window.ct,f=await l.centralSubmissionFixture(),abort=new AbortController(),
      s=await l.openLearningRecords({scope:f.scope,signal:abort.signal,assertActive:()=>true}),pointer={event_id:f.event.record.event_id,digest:f.event.digest},
      original=IDBObjectStore.prototype.add;let quota=false,stopped=false;
    IDBObjectStore.prototype.add=function(...args){if(this.name==="centralAppends")throw new DOMException("synthetic append quota","QuotaExceededError");return original.apply(this,args);};
    try{await s.retainCentralSubmission({event:f.event,bridge:f.bridge});}catch(e){quota=e.name==="QuotaExceededError";}finally{IDBObjectStore.prototype.add=original;}
    const empty=await s.readPage(),noBridge=await s.readCentralBridge(pointer),noAppend=await s.readCentralAppend(pointer);
    IDBObjectStore.prototype.add=function(...args){if(this.name==="centralAppends")abort.abort();return original.apply(this,args);};
    try{await s.retainCentralSubmission({event:f.event,bridge:f.bridge});}catch{stopped=true;}finally{IDBObjectStore.prototype.add=original;}
    s.close();const reopened=await l.openLearningRecords({scope:f.scope,signal:new AbortController().signal,assertActive:()=>true}),abortedUpper=(await reopened.readPage()).upper;
    await reopened.retainCentralSubmission({event:f.event,bridge:f.bridge});reopened.close();
    const retryStore=await l.openLearningRecords({scope:f.scope,signal:new AbortController().signal,assertActive:()=>true});
    const retry=await retryStore.retainCentralSubmission({event:f.event,bridge:f.bridge}),intent=await retryStore.readCentralAppend(pointer);
    const pending=await retryStore.readCentralAppends({target:f.event.record.target,status:"pending"});retryStore.close();
    return {quota,stopped,upper:empty.upper,noBridge,noAppend,abortedUpper,retry:retry.outcome,pending:pending.rows.length,
      exact:intent.canonical_record===l.canonicalRecordJSON(f.event.record),origin:intent.origin};
  });
  expect(result).toEqual({quota:true,stopped:true,upper:0,noBridge:null,noAppend:null,abortedUpper:0,retry:"duplicate",pending:1,exact:true,origin:"local"});
});

test("R4-4 acknowledgments touch only matching intents; collisions and revocation evidence remain local across reopen",async({page})=>{
  await load(page);
  const result=await page.evaluate(async()=>{
    const l=window.ct,f=await l.centralSubmissionFixture(),other=await l.centralSubmissionFixture({values:["99","8","5"]}),
      later=await l.centralSubmissionFixture({eventNumber:503}),guard={signal:new AbortController().signal,assertActive:()=>true},
      s=await l.openLearningRecords({scope:f.scope,...guard}),pointer=e=>({event_id:e.record.event_id,digest:e.digest});
    for(const item of [f,other,later])await s.retainCentralAppend({event:item.event});
    const wrong=l.transportResult(f.event);wrong.request_digest=other.event.digest;let refused=false;
    try{await s.settleCentralAppend(pointer(f.event),wrong);}catch{refused=true;}
    const before=(await s.readCentralAppend(pointer(f.event))).status;
    await s.settleCentralAppend(pointer(f.event),l.transportResult(f.event));
    let duplicateIdentity=false;
    try{await s.settleCentralAppend(pointer(other.event),l.transportResult(other.event,{cursor:"2"}));}catch(e){duplicateIdentity=e.name==="ConstraintError";}
    const collision=await s.settleCentralAppend(pointer(other.event),l.transportResult(other.event,{status:"collision",reason:"identity_collision",existing:pointer(f.event)}));
    const denied=await s.settleCentralAppend(pointer(later.event),l.transportResult(later.event,{status:"rejected",reason:"material_revoked"}));
    const unrelated=(await s.readCentralAppend(pointer(later.event))).status;
    const retry=await s.requeueCentralAppend(pointer(later.event));
    await s.settleCentralAppend(pointer(later.event),l.transportResult(later.event,{cursor:"2"}));
    const fixed=await s.requeueCentralAppend(pointer(other.event));s.close();
    const reopened=await l.openLearningRecords({scope:f.scope,...guard}),accepted=await reopened.readCentralAppend(pointer(later.event)),all=await reopened.readPage();
    const foreign=await l.openLearningRecords({scope:l.other,...guard}),absent=await foreign.readCentralAppend(pointer(f.event));
    foreign.close();reopened.close();
    return {refused,before,duplicateIdentity,collision:collision.status,collisionOriginal:collision.response.existing.digest===f.event.digest,
      noProtectedTarget:!Object.hasOwn(collision.response.existing,"target"),denied:denied.status,unrelated,retry:retry.status,
      frozen:retry.canonical_record===l.canonicalRecordJSON(later.event.record),fixed:fixed.status,accepted:accepted.status,
      retainedReasons:accepted.denials.map(d=>d.reason),upper:all.upper,absent};
  });
  expect(result).toEqual({refused:true,before:"pending",duplicateIdentity:true,collision:"collision",collisionOriginal:true,noProtectedTarget:true,
    denied:"denied",unrelated:"denied",retry:"pending",frozen:true,fixed:"collision",accepted:"accepted",retainedReasons:["material_revoked"],upper:3,absent:null});
});

test("R4-4 downloaded events, accepted receipts and cursor commit together; retries and renewed authorization cannot skip history",async({page})=>{
  await load(page);
  const result=await page.evaluate(async()=>{
    const l=window.ct,f=await l.centralSubmissionFixture(),g=await l.centralSubmissionFixture({eventNumber:502}),
      guard={signal:new AbortController().signal,assertActive:()=>true},target=f.event.record.target,authorization=l.transportAuthorization(f.event),
      s=await l.openLearningRecords({scope:f.scope,...guard}),first=l.transportPage([f.event],{upper:"2",complete:false}),put=IDBObjectStore.prototype.put;
    let failed=false;
    IDBObjectStore.prototype.put=function(...args){if(this.name==="centralStreams")throw new DOMException("synthetic cursor quota","QuotaExceededError");return put.apply(this,args);};
    try{await s.commitCentralPage({target,authorization,page:first});}catch(e){failed=e.name==="QuotaExceededError";}finally{IDBObjectStore.prototype.put=put;}
    const zero=(await s.readPage()).upper,missing=await s.readCentralCheckpoint({target,authorization}),
      noReceipt=await s.readCentralAppend({event_id:f.event.record.event_id,digest:f.event.digest});
    const committed=await s.commitCentralPage({target,authorization,page:first});s.close();
    const reopened=await l.openLearningRecords({scope:f.scope,...guard}),repeat=await reopened.commitCentralPage({target,authorization,page:first}),
      checkpoint=await reopened.readCentralCheckpoint({target,authorization}),last=l.transportPage([g.event],{after:"1",upper:"2"});
    let truncated=false;const bad=structuredClone(last);bad.rows=[];bad.next="1";bad.complete=false;
    try{await reopened.commitCentralPage({target,authorization,expected:checkpoint,page:l.finalizeCentralReadPage(bad)});}catch{truncated=true;}
    const stayed=(await reopened.readCentralCheckpoint({target,authorization})).after;
    const complete=await reopened.commitCentralPage({target,authorization,expected:checkpoint,page:last});
    const renewed=l.transportAuthorization(f.event,"b".repeat(64)),fresh=await reopened.readCentralCheckpoint({target,authorization:renewed});
    let foreign=false;try{await reopened.commitCentralPage({target,authorization:renewed,expected:complete.checkpoint,page:last});}catch{foreign=true;}
    const pending=await reopened.readCentralAppends({target,status:"pending"}),accepted=await reopened.readCentralAppends({target,status:"accepted"}),
      stored=await reopened.readCentralAppend({event_id:f.event.record.event_id,digest:f.event.digest}),upper=(await reopened.readPage()).upper;reopened.close();
    return {failed,zero,missing,noReceipt,committed:committed.outcome,repeat:repeat.outcome,truncated,stayed,through:complete.checkpoint.after,
      complete:complete.checkpoint.complete,fresh,foreign,pending:pending.rows.length,accepted:accepted.rows.length,origin:stored.origin,
      exact:stored.canonical_record===first.rows[0].canonical_record,upper};
  });
  expect(result).toEqual({failed:true,zero:0,missing:null,noReceipt:null,committed:"committed",repeat:"duplicate",truncated:true,stayed:"1",through:"2",
    complete:true,fresh:null,foreign:true,pending:0,accepted:2,origin:"download",exact:true,upper:2});
});

test("R4-4 central v4 bridge upgrade is additive and old attempts enter durable bounded discovery without target leakage",async({page})=>{
  test.setTimeout(60000);await load(page);
  const result=await page.evaluate(async()=>{
    const l=window.ct,f=await l.centralSubmissionFixture(),prepared=await l.prepareCentralBridgeSubmission({...f,retainedAt:l.bridgeTime}),
      sk=l.scopeKey(f.scope),name=l.journalDatabaseName(f.scope),events=[f.event];
    for(let i=1;i<70;i++){const record=structuredClone(f.event.record);record.event_id=l.id(1000+i);events.push(await l.sealTypedEvent(record,f.scope));}
    const old=await new Promise((resolve,reject)=>{
      const request=indexedDB.open(name,4);request.onerror=()=>reject(request.error);
      request.onupgradeneeded=()=>{
        for(const n of ["variants","identities","sources","rawSources","links","counters","captureMeta","captureRows","studyCheckpoints","centralBridges"])
          request.result.createObjectStore(n,{keyPath:"key"});
        request.transaction.objectStore("variants").createIndex("sequence",["scope","sequence"],{unique:true});
        request.transaction.objectStore("centralBridges").createIndex("bySourceStatus",["source_key","status","event_id","digest"],{unique:true});
      };request.onsuccess=()=>resolve(request.result);
    });
    const originalBridge={...prepared.row,status:"complete",settled_at:l.bridgeTime};
    await new Promise((resolve,reject)=>{
      const tx=old.transaction(["variants","identities","counters","centralBridges"],"readwrite");tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
      events.forEach((sealed,index)=>{
        tx.objectStore("variants").add({key:[sk,sealed.record.event_id,sealed.digest],scope:sk,sequence:index+1,sealed});
        tx.objectStore("identities").add({key:[sk,sealed.record.event_id],eventId:sealed.record.event_id,variantCount:1});
        tx.objectStore("centralBridges").add({...originalBridge,key:[sk,sealed.record.event_id,sealed.digest],event_id:sealed.record.event_id,digest:sealed.digest});
      });
      tx.objectStore("counters").add({key:sk,sequence:events.length});
    });old.close();
    const guard={signal:new AbortController().signal,assertActive:()=>true};let s=await l.openLearningRecords({scope:f.scope,...guard});
    const target=f.event.record.target,empty=(await s.readCentralAppends({target,status:"pending"})).rows.length;
    const first=await s.enqueueCentralPage({target,limit:7});s.close();s=await l.openLearningRecords({scope:f.scope,...guard});
    const second=await s.enqueueCentralPage({target,limit:7});let step=second;
    while(!step.complete)step=await s.enqueueCentralPage({target,limit:7});
    for(let i=0;i<64;i++)await s.settleCentralAppend({event_id:events[i].record.event_id,digest:events[i].digest},l.transportResult(events[i],{cursor:String(i+1)}));
    const pending=await s.readCentralAppends({target,status:"pending",limit:64}),bridge=await s.readCentralBridge({event_id:f.event.record.event_id,digest:f.event.digest});
    const foreignTarget=structuredClone(target);foreignTarget.material_id="20000000-0000-4000-8000-000000000002";
    const isolated=await s.readCentralAppends({target:foreignTarget,status:"pending"});
    const repeated=await s.enqueueCentralPage({target,limit:7});s.close();
    const dbs=await indexedDB.databases();
    return {version:dbs.find(d=>d.name===name).version,empty,first:first.checkpoint.after,second:second.checkpoint.after,last:step.checkpoint.after,
      queued:pending.rows.length,onlyLater:pending.rows.every(r=>events.slice(64).some(e=>e.digest===r.digest)),
      isolated:isolated.rows.length,bridgeExact:l.canonicalCentralSource(bridge)===l.canonicalCentralSource(originalBridge),repeated:repeated.queued};
  });
  expect(result).toEqual({version:5,empty:0,first:7,second:14,last:70,queued:6,onlyLater:true,isolated:0,bridgeExact:true,repeated:0});
});

test("R4-4 live legacy reconciliation queues supported attempts atomically and account loss rolls back downloaded pages",async({page})=>{
  await load(page);
  const result=await page.evaluate(async()=>{
    const l=window.ct,f=await l.centralSubmissionFixture(),abort=new AbortController(),guard={signal:abort.signal,assertActive:()=>true},
      s=await l.openLearningRecords({scope:f.scope,...guard}),source=await s.captureLegacySource(f.capture);
    let progress=await s.importNext(source.id,f.binding);while(progress.status!=="complete")progress=await s.importNext(source.id,f.binding);
    const pending=await s.readCentralAppends({target:f.event.record.target,status:"pending"});
    const original=IDBObjectStore.prototype.add;let stopped=false;
    IDBObjectStore.prototype.add=function(...args){if(this.name==="centralAppends")abort.abort();return original.apply(this,args);};
    const auth=l.transportAuthorization(f.event);
    try{await s.commitCentralPage({target:f.event.record.target,authorization:auth,page:l.transportPage([f.event])});}catch{stopped=true;}
    finally{IDBObjectStore.prototype.add=original;}
    s.close();const reopened=await l.openLearningRecords({scope:f.scope,signal:new AbortController().signal,assertActive:()=>true});
    const all=await reopened.readPage(),checkpoint=await reopened.readCentralCheckpoint({target:f.event.record.target,authorization:auth});reopened.close();
    return {pending:pending.rows.length,legacyId:pending.rows[0].event_id,stopped,upper:all.upper,checkpoint};
  });
  expect(result).toEqual({pending:1,legacyId:"30000000-0000-4000-8000-000000000001",stopped:true,upper:1,checkpoint:null});
});

test("R4-4 complete recovery preserves mixed bridge, local denial, downloaded legacy receipt and stream metadata only as inert alternatives",async({page})=>{
  await load(page);
  const result=await page.evaluate(async()=>{
    const l=window.ct,f=await l.centralSubmissionFixture(),guard={signal:new AbortController().signal,assertActive:()=>true},
      old=await l.openOwnedDatabase(f.scope.namespace),s=await l.openLearningRecords({scope:f.scope,...guard});
    await old.put("study",f.row.key,f.row.data);
    await s.retainCentralSubmission({event:f.event,bridge:f.bridge});
    await s.settleCentralAppend({event_id:f.event.record.event_id,digest:f.event.digest},l.transportResult(f.event,{status:"rejected",reason:"material_revoked"}));
    const legacy=await l.adaptLegacyAssignedAttempt({...f.binding,scope:f.scope,originalProgressIdentity:f.row.data.identity.id,attempt:l.attempt(73)}),
      authorization=l.transportAuthorization(legacy),target=f.event.record.target;
    await s.commitCentralPage({target,authorization,page:l.transportPage([legacy])});
    await s.enqueueCentralPage({target});
    const captureId=l.id(790),exportSetId=l.id(791),captured=await s.captureRecovery({captureId,createdAt:l.transportTime,
      assertDraftsPaused:()=>true,readLegacyStudy:()=>l.readOwnedExcelStudy(f.scope,guard)}),parts=new Map(),
      backup=await s.exportCapture(captureId,{exportSetId,writePart:(p,raw)=>parts.set(p.index,raw)});
    const stage=await l.openRecoveryStaging({sourceScope:f.scope,installationId:l.id(792),...guard,authorizeMaterial:()=>true});
    const staged=await stage.stageBackup({manifestText:backup.manifestText,readPart:p=>parts.get(p.index)});
    await stage.prepareRecovery([staged.manifest_sha256]);let promoted=await stage.promoteRecoveryNext(captureId);
    while(promoted.status!=="recovered-isolated")promoted=await stage.promoteRecoveryNext(captureId);
    const recovered=await stage.readRecoveredPage(captureId),metadata=recovered.rows.filter(r=>r.stream==="delivery-metadata"),
      rows=metadata.map(r=>JSON.parse(r.text)),live=await s.readCentralAppend({event_id:f.event.record.event_id,digest:f.event.digest}),
      unchanged=JSON.stringify(await old.get("study",f.row.key))===JSON.stringify(f.row.data);
    stage.close();s.close();old.close();
    return {count:captured.coverage["delivery-metadata"].count,classes:metadata.map(r=>r.classification).sort(),
      denial:rows.find(r=>r.type==="central-append"&&r.origin==="local").denials[0].reason,
      downloaded:rows.find(r=>r.type==="central-append"&&r.origin==="download").response.receipt.digest===legacy.digest,
      live:live.status,unchanged,status:promoted.status,liveRestored:promoted.liveRestored};
  });
  expect(result).toEqual({count:5,classes:["central-append-alternative","central-append-alternative","central-draft-alternative",
    "central-stream-alternative","central-stream-alternative"],denial:"material_revoked",downloaded:true,live:"denied",unchanged:true,
    status:"recovered-isolated",liveRestored:false});
});

test("R4-4 discovery leaves backup-only and generic native evidence inert until explicit adoption",async({page})=>{
  await load(page);
  const result=await page.evaluate(async()=>{
    const l=window.ct,f=await l.centralSubmissionFixture(),submitted=await l.centralSubmissionFixture({eventNumber:502}),
      guard={signal:new AbortController().signal,assertActive:()=>true},s=await l.openLearningRecords({scope:f.scope,...guard});
    await s.retainTypedEvent(f.event);
    await s.retainCentralSubmission({event:submitted.event,bridge:submitted.bridge});
    const data=structuredClone(f.row.data);data.value.worksheet.attempts=[l.attempt(73)];
    const captured=await s.captureLegacySource({...f.capture,origin:"v1-backup-record",locator:"old-backup",raw:JSON.stringify(data)});
    let imported=await s.importNext(captured.id,f.binding);while(imported.status!=="complete")imported=await s.importNext(captured.id,f.binding);
    const before=await s.readCentralAppends({target:f.event.record.target,status:"pending"});
    const discovered=await s.enqueueCentralPage({target:f.event.record.target,limit:8});
    const legacy=await l.adaptLegacyAssignedAttempt({...f.binding,scope:f.scope,originalProgressIdentity:f.row.data.identity.id,attempt:l.attempt(73)}),
      nativeAbsent=await s.readCentralAppend({event_id:f.event.record.event_id,digest:f.event.digest}),
      backupAbsent=await s.readCentralAppend({event_id:legacy.record.event_id,digest:legacy.digest}),
      pending=await s.readCentralAppends({target:f.event.record.target,status:"pending"});
    await s.retainCentralAppend({event:legacy});
    const explicit=await s.readCentralAppend({event_id:legacy.record.event_id,digest:legacy.digest});s.close();
    return {before:before.rows.length,queued:discovered.queued,complete:discovered.complete,nativeAbsent,backupAbsent,
      pending:pending.rows.map(r=>r.event_id),explicit:explicit.status};
  });
  expect(result).toEqual({before:1,queued:0,complete:true,nativeAbsent:null,backupAbsent:null,
    pending:["30000000-0000-4000-8000-000000000502"],explicit:"pending"});
});

test("R4-4 pre-v5 legacy discovery resumes bounded source-link scans past backup-only prefixes to verified live evidence",async({page})=>{
  test.setTimeout(60000);await load(page);
  const result=await page.evaluate(async()=>{
    const l=window.ct,f=await l.centralSubmissionFixture(),guard={signal:new AbortController().signal,assertActive:()=>true},
      data=structuredClone(f.row.data);data.value.worksheet.attempts=[l.attempt(73)];
    const liveInput={...f.capture,locator:"pre-v5-live-source",raw:JSON.stringify({key:f.row.key,data})},
      live=await l.prepareLegacyCapture(f.scope,liveInput),backups=[];
    for(let i=0;backups.length<6&&i<256;i++){
      const input={...f.capture,origin:"v1-backup-record",locator:"pre-v5-backup-"+i,raw:JSON.stringify(data)},
        meta=await l.prepareLegacyCapture(f.scope,input);
      if(meta.id<live.id)backups.push(input);
    }
    if(backups.length!==6)throw Error("Source fixture did not produce a bounded prefix.");
    let s=await l.openLearningRecords({scope:f.scope,...guard});
    for(const input of [...backups,liveInput]){
      const capture=await s.captureLegacySource(input);let p=await s.importNext(capture.id,f.binding);
      while(p.status!=="complete")p=await s.importNext(capture.id,f.binding);
    }
    const legacy=await l.adaptLegacyAssignedAttempt({...f.binding,scope:f.scope,originalProgressIdentity:f.row.data.identity.id,attempt:l.attempt(73)}),
      key=[l.scopeKey(f.scope),"append",legacy.record.event_id,legacy.digest];s.close();
    // Model the identical pre-v5 source/variant/link inventory, which has no
    // append store row until the additive discovery pass finds live evidence.
    await new Promise((resolve,reject)=>{
      const request=indexedDB.open(l.journalDatabaseName(f.scope),l.CENTRAL_JOURNAL_DB_VERSION);request.onerror=()=>reject(request.error);
      request.onsuccess=()=>{const db=request.result,tx=db.transaction("centralAppends","readwrite");
        tx.objectStore("centralAppends").delete(key);tx.oncomplete=()=>{db.close();resolve();};tx.onabort=()=>{db.close();reject(tx.error);};};
    });
    s=await l.openLearningRecords({scope:f.scope,...guard});const first=await s.enqueueCentralPage({target:legacy.record.target,limit:2});s.close();
    s=await l.openLearningRecords({scope:f.scope,...guard});let step=await s.enqueueCentralPage({target:legacy.record.target,limit:2}),pages=2;
    while(!step.complete&&pages<8){step=await s.enqueueCentralPage({target:legacy.record.target,limit:2});pages++;}
    const append=await s.readCentralAppend({event_id:legacy.record.event_id,digest:legacy.digest});s.close();
    return {firstAfter:first.checkpoint.after,firstPending:first.checkpoint.pending.event_id,firstQueued:first.queued,pages,
      lastAfter:step.checkpoint.after,lastPending:step.checkpoint.pending,complete:step.complete,append:append.status};
  });
  expect(result).toEqual({firstAfter:0,firstPending:"30000000-0000-4000-8000-000000000073",firstQueued:0,pages:4,
    lastAfter:1,lastPending:null,complete:true,append:"pending"});
});

test("R4-4 durable denied retry pages advance past repeatedly rejected prefixes and retain all denial evidence",async({page})=>{
  test.setTimeout(60000);await load(page);
  const result=await page.evaluate(async()=>{
    const l=window.ct,f=await l.centralSubmissionFixture(),guard={signal:new AbortController().signal,assertActive:()=>true},
      target=f.event.record.target,events=[];let s=await l.openLearningRecords({scope:f.scope,...guard});
    for(let i=0;i<20;i++){
      const record=structuredClone(f.event.record);record.event_id=l.id(1000+i);const event=await l.sealTypedEvent(record,f.scope);
      events.push(event);await s.retainCentralAppend({event});
      await s.settleCentralAppend({event_id:record.event_id,digest:event.digest},l.transportResult(event,{status:"rejected",reason:"material_revoked"}));
    }
    const put=IDBObjectStore.prototype.put;let failed=false;
    IDBObjectStore.prototype.put=function(...args){if(this.name==="centralStreams")throw new DOMException("synthetic retry cursor quota","QuotaExceededError");return put.apply(this,args);};
    try{await s.requeueCentralAppendsPage({target});}catch(e){failed=e.name==="QuotaExceededError";}finally{IDBObjectStore.prototype.put=put;}
    const afterFailure=(await s.readCentralAppends({target,status:"pending"})).rows.length;
    const first=await s.requeueCentralAppendsPage({target});
    for(const event of events.slice(0,16))await s.settleCentralAppend({event_id:event.record.event_id,digest:event.digest},
      l.transportResult(event,{status:"rejected",reason:"unsupported_contract"}));
    s.close();s=await l.openLearningRecords({scope:f.scope,...guard});const second=await s.requeueCentralAppendsPage({target});
    const pending=await s.readCentralAppends({target,status:"pending"}),prefix=await s.readCentralAppend({event_id:events[0].record.event_id,digest:events[0].digest});
    const captureId=l.id(890),parts=new Map(),captured=await s.captureRecovery({captureId,createdAt:l.transportTime,
      assertDraftsPaused:()=>true,readLegacyStudy:()=>[]}),backup=await s.exportCapture(captureId,{exportSetId:l.id(891),writePart:(p,raw)=>parts.set(p.index,raw)});
    const stage=await l.openRecoveryStaging({sourceScope:f.scope,installationId:l.id(892),...guard,authorizeMaterial:()=>true});
    const staged=await stage.stageBackup({manifestText:backup.manifestText,readPart:p=>parts.get(p.index)}),prepared=await stage.prepareRecovery([staged.manifest_sha256]);
    stage.close();s.close();
    return {failed,afterFailure,first:first.requeued,firstComplete:first.complete,firstAfter:first.checkpoint.after.event_id,
      second:second.requeued,secondComplete:second.complete,secondAfter:second.checkpoint.after,
      pending:pending.rows.map(r=>r.event_id),prefix:prefix.status,reasons:prefix.denials.map(d=>d.reason),
      deliveryCount:captured.coverage["delivery-metadata"].count,recovery:prepared.status};
  });
  expect(result).toEqual({failed:true,afterFailure:0,first:16,firstComplete:false,firstAfter:"30000000-0000-4000-8000-000000001015",
    second:4,secondComplete:true,secondAfter:null,pending:["30000000-0000-4000-8000-000000001016","30000000-0000-4000-8000-000000001017",
      "30000000-0000-4000-8000-000000001018","30000000-0000-4000-8000-000000001019"],prefix:"denied",
    reasons:["material_revoked","unsupported_contract"],deliveryCount:21,recovery:"restore-in-progress"});
});
