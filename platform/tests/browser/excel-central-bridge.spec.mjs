import {test,expect} from "@playwright/test";

async function load(page){
  await page.goto("/platform/package.json");
  await page.evaluate(async()=>{
    const paths=["learning-records/companion-store.mjs","learning-records/record-contracts.mjs",
      "learning-records/typed-events.mjs","content/contracts.mjs",
      "learning-records/central-comparison-token.mjs","learning-records/recovery-capture.mjs",
      "learning-records/backup-format.mjs","learning-records/recovery-staging.mjs",
      "tests/fixtures/excel-central-bridge.mjs","tests/fixtures/excel-learning-source.mjs",
      "offline/database.mjs"];
    window.cb=Object.assign({},...await Promise.all(paths.map(p=>import("/platform/"+p))));
  });
}

test("R4-3 central event and draft marker commit together; quota and marker failures retain exact retry evidence",async({page})=>{
  await load(page);
  const result=await page.evaluate(async()=>{
    const l=window.cb,f=await l.centralSubmissionFixture(),guard={signal:new AbortController().signal,assertActive:()=>true};
    let s=await l.openLearningRecords({scope:f.scope,...guard}),failed=false;
    const original=IDBObjectStore.prototype.add;
    IDBObjectStore.prototype.add=function(...args){
      if(this.name==="centralBridges")throw new DOMException("synthetic bridge quota","QuotaExceededError");
      return original.apply(this,args);
    };
    try{await s.retainCentralSubmission({event:f.event,bridge:f.bridge});}catch(e){failed=e.name==="QuotaExceededError";}
    finally{IDBObjectStore.prototype.add=original;}
    const afterFailure=await s.readPage(),missing=await s.readCentralBridge({event_id:f.event.record.event_id,digest:f.event.digest});
    // Simulate a lost acknowledgement after the successful local commit.
    await s.retainCentralSubmission({event:f.event,bridge:f.bridge});s.close();
    s=await l.openLearningRecords({scope:f.scope,...guard});
    const retry=await s.retainCentralSubmission({event:f.event,bridge:f.bridge});
    const put=IDBObjectStore.prototype.put;let markerFailed=false;
    IDBObjectStore.prototype.put=function(...args){
      if(this.name==="centralBridges")throw new DOMException("synthetic marker quota","QuotaExceededError");
      return put.apply(this,args);
    };
    try{await s.settleCentralBridge({event_id:f.event.record.event_id,digest:f.event.digest},"complete");}
    catch(e){markerFailed=e.name==="QuotaExceededError";}finally{IDBObjectStore.prototype.put=put;}
    const pending=await s.readCentralBridge({event_id:f.event.record.event_id,digest:f.event.digest});
    const done=await s.settleCentralBridge({event_id:f.event.record.event_id,digest:f.event.digest},"complete");
    const noDowngrade=await s.settleCentralBridge({event_id:f.event.record.event_id,digest:f.event.digest},"retained");
    const page=await s.readPage();s.close();
    return {failed,failedUpper:afterFailure.upper,missing,retry:retry.outcome,upper:page.upper,
      sameDigest:page.rows[0].sealed.digest===f.event.digest,markerFailed,pending:pending.status,
      complete:done.status,terminal:noDowngrade.status};
  });
  expect(result).toEqual({failed:true,failedUpper:0,missing:null,retry:"duplicate",upper:1,
    sameDigest:true,markerFailed:true,pending:"pending",complete:"complete",terminal:"complete"});
});

test("R4-3 bridge schema survives central v5; old U8 and personal v3 remain readable with their original data",async({page})=>{
  await load(page);
  const result=await page.evaluate(async()=>{
    const l=window.cb,f=await l.centralSubmissionFixture(),sk=l.scopeKey(f.scope),name=l.journalDatabaseName(f.scope);
    // An existing central v3 journal is upgraded additively.
    const prior=await new Promise((resolve,reject)=>{
      const r=indexedDB.open(name,3);r.onerror=()=>reject(r.error);
      r.onupgradeneeded=()=>{
        for(const n of ["variants","identities","sources","rawSources","links","counters","captureMeta","captureRows","studyCheckpoints"])
          r.result.createObjectStore(n,{keyPath:"key"});
        r.transaction.objectStore("variants").createIndex("sequence",["scope","sequence"],{unique:true});
      };r.onsuccess=()=>resolve(r.result);
    });
    await new Promise((resolve,reject)=>{
      const tx=prior.transaction(["variants","identities","counters"],"readwrite");
      tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
      tx.objectStore("variants").add({key:[sk,f.event.record.event_id,f.event.digest],scope:sk,sequence:1,sealed:f.event});
      tx.objectStore("identities").add({key:[sk,f.event.record.event_id],eventId:f.event.record.event_id,variantCount:1});
      tx.objectStore("counters").add({key:sk,sequence:1});
    });prior.close();
    const old=await l.openOwnedDatabase(f.scope.namespace);
    await old.put("study",f.row.key,f.row.data);await old.put("packs","old-shell-pack",{revision:"fixed-v1"});old.close();
    const guard={signal:new AbortController().signal,assertActive:()=>true};
    const s=await l.openLearningRecords({scope:f.scope,...guard});
    const next=await l.centralSubmissionFixture({eventNumber:502});
    await s.retainCentralSubmission({event:next.event,bridge:next.bridge});
    const kept=await s.readPage();s.close();
    const personal={kind:"personal",installation_id:"60000000-0000-4000-8000-000000000001"};
    const p=await l.openLearningRecords({scope:personal,...guard});let personalDenied=false;
    try{await p.retainCentralSubmission({event:next.event,bridge:next.bridge});}catch{personalDenied=true;}p.close();
    const info=async(dbName,version)=>new Promise((resolve,reject)=>{
      const r=indexedDB.open(dbName,version);r.onerror=()=>reject(r.error);r.onsuccess=()=>{
        const db=r.result;resolve({version:db.version,stores:[...db.objectStoreNames]});db.close();};
    });
    const central=await info(name,l.CENTRAL_JOURNAL_DB_VERSION),local=await info(l.journalDatabaseName(personal),3),u8=await info("commonplace-u8:"+f.scope.namespace,1);
    const reopened=await l.openOwnedDatabase(f.scope.namespace),unchanged=await reopened.get("study",f.row.key),pack=await reopened.get("packs","old-shell-pack");reopened.close();
    return {central:central.version,hasBridge:central.stores.includes("centralBridges"),personal:local.version,
      personalHasBridge:local.stores.includes("centralBridges"),u8:u8.version,personalDenied,upper:kept.upper,
      oldEvent:kept.rows[0].sealed.digest===f.event.digest,unchanged:JSON.stringify(unchanged)===JSON.stringify(f.row.data),pack};
  });
  expect(result).toEqual({central:5,hasBridge:true,personal:3,personalHasBridge:false,u8:1,personalDenied:true,
    upper:2,oldEvent:true,unchanged:true,pack:{revision:"fixed-v1"}});
});

test("R4-3 duplicate tabs share one bridge, same-ID collisions retain both, and account abort rolls back the complete write",async({page})=>{
  await load(page);
  const result=await page.evaluate(async()=>{
    const l=window.cb,f=await l.centralSubmissionFixture(),a=new AbortController(),b=new AbortController();
    const x=await l.openLearningRecords({scope:f.scope,signal:a.signal,assertActive:()=>true});
    const y=await l.openLearningRecords({scope:f.scope,signal:b.signal,assertActive:()=>true});
    const receipts=await Promise.all([x.retainCentralSubmission({event:f.event,bridge:f.bridge}),y.retainCentralSubmission({event:f.event,bridge:f.bridge})]);
    const altered=await l.centralSubmissionFixture({values:["13","8","5"]});
    await y.retainCentralSubmission({event:altered.event,bridge:altered.bridge});
    const changed=structuredClone(f.row);changed.data.local_version++;
    const newToken=await l.prepareCentralComparisonToken(changed);let rebound=false;
    try{await y.retainCentralSubmission({event:f.event,bridge:{...f.bridge,expected:newToken}});}catch{rebound=true;}
    const abort=await l.centralSubmissionFixture({eventNumber:503}),original=IDBObjectStore.prototype.add;
    IDBObjectStore.prototype.add=function(...args){if(this.name==="centralBridges")a.abort();return original.apply(this,args);};
    let blocked=false;
    try{await x.retainCentralSubmission({event:abort.event,bridge:abort.bridge});}catch{blocked=true;}
    finally{IDBObjectStore.prototype.add=original;}
    const all=await y.readPage(),bridges=await y.readCentralBridges(),collision=await y.readIdentity(f.event.record.event_id);
    const pointer={event_id:f.event.record.event_id,digest:f.event.digest};
    const retained=await y.settleCentralBridge(pointer,"retained"),noRevive=await y.settleCentralBridge(pointer,"complete");
    const other=await l.openLearningRecords({scope:l.other,signal:b.signal,assertActive:()=>true});
    const foreign=await other.readCentralBridge(pointer),foreignList=await other.readCentralBridges();other.close();x.close();y.close();
    return {outcomes:receipts.map(r=>r.outcome).sort(),rebound,blocked,upper:all.upper,bridges:bridges.rows.length,
      variants:collision.variantCount,retained:retained.status,noRevive:noRevive.status,foreign,other:foreignList.rows.length};
  });
  expect(result).toEqual({outcomes:["duplicate","new"],rebound:true,blocked:true,upper:2,bridges:2,
    variants:2,retained:"retained",noRevive:"retained",foreign:null,other:0});
});

test("R4-3 bridge summaries page past the old history cap without returning source-sized tokens",async({page})=>{
  await load(page);
  const result=await page.evaluate(async()=>{
    const l=window.cb,f=await l.centralSubmissionFixture(),s=await l.openLearningRecords({scope:f.scope,
      signal:new AbortController().signal,assertActive:()=>true});
    for(let i=0;i<101;i++){
      const next=await l.centralSubmissionFixture({eventNumber:1000+i});
      await s.retainCentralSubmission({event:next.event,bridge:next.bridge});
    }
    const large=await l.centralSubmissionFixture({eventNumber:2001,entry:{history:[{value:{future:"x".repeat(100000)},conflicts:[]}]}});
    await s.retainCentralSubmission({event:large.event,bridge:large.bridge});
    const rows=[];let p=await s.readCentralBridges({limit:17,maxBytes:65536}),maxBytes=p.bytes;
    while(true){rows.push(...p.rows);if(p.complete)break;p=await s.readCentralBridges({after:p.next,limit:17,maxBytes:65536});maxBytes=Math.max(maxBytes,p.bytes);}
    const full=await s.readCentralBridge({event_id:large.event.record.event_id,digest:large.event.digest});
    const attempts=await s.readPage({limit:100});s.close();
    return {count:rows.length,unique:new Set(rows.map(r=>r.event_id+":"+r.digest)).size,maxBytes,
      noTokens:rows.every(r=>!Object.hasOwn(r,"expected")&&!Object.hasOwn(r,"candidate")),
      fullBytes:full.expected.canonical.length,upper:attempts.upper};
  });
  expect(result).toMatchObject({count:102,unique:102,noTokens:true,upper:102});
  expect(result.maxBytes).toBeLessThanOrEqual(65536);
  expect(result.fullBytes).toBeGreaterThan(100000);
});

test("R4-3 pending source index reaches later work beyond100 completed intents and excludes other assignments",async({page})=>{
  await load(page);
  const result=await page.evaluate(async()=>{
    const l=window.cb,f=await l.centralSubmissionFixture(),s=await l.openLearningRecords({scope:f.scope,
      signal:new AbortController().signal,assertActive:()=>true});
    for(let i=0;i<100;i++){
      const next=await l.centralSubmissionFixture({eventNumber:1000+i});
      await s.retainCentralSubmission({event:next.event,bridge:next.bridge});
      await s.settleCentralBridge({event_id:next.event.record.event_id,digest:next.event.digest},"complete");
    }
    const later=await l.centralSubmissionFixture({eventNumber:2001});
    await s.retainCentralSubmission({event:later.event,bridge:later.bridge});
    const other=await l.centralSubmissionFixture({eventNumber:2002}),materialId="20000000-0000-4000-8000-000000000002";
    const assignment={...other.binding.assignment,id:"material."+materialId};
    const progressId=await l.progressIdentity(assignment,other.binding.bundle,other.binding.activityId);
    other.row.key=l.ownedKey(f.scope.owner_id,"office.excel","progress",progressId);
    other.row.data.material=materialId;other.row.data.identity.id=progressId;
    const record=structuredClone(other.event.record);
    Object.assign(record.target,{material_id:materialId,assignment_ref:{id:assignment.id,version:1},progress_identity:progressId});
    const foreignEvent=await l.sealTypedEvent(record,f.scope);
    const foreignBridge={...other.bridge,source_key:other.row.key,expected:await l.prepareCentralComparisonToken(other.row)};
    await s.retainCentralSubmission({event:foreignEvent,bridge:foreignBridge});
    const first=await s.readCentralBridges(),filtered=await s.readCentralBridges({sourceKey:f.row.key,status:"pending",limit:1});
    let ownerRefused=false,pairRequired=false,statusRefused=false;
    try{await s.readCentralBridges({sourceKey:l.ownedKey(l.other.owner_id,"office.excel","progress",progressId),status:"pending"});}catch{ownerRefused=true;}
    try{await s.readCentralBridges({sourceKey:f.row.key});}catch{pairRequired=true;}
    try{await s.readCentralBridges({status:"pending"});}catch{statusRefused=true;}
    s.close();
    return {firstCount:first.rows.length,firstComplete:first.complete,firstOnlyComplete:first.rows.every(r=>r.status==="complete"),
      pending:filtered.rows.map(r=>r.event_id),filteredComplete:filtered.complete,
      matching:filtered.rows.every(r=>r.source_key===f.row.key&&r.status==="pending"),ownerRefused,pairRequired,statusRefused};
  });
  expect(result).toEqual({firstCount:100,firstComplete:false,firstOnlyComplete:true,
    pending:["30000000-0000-4000-8000-000000002001"],filteredComplete:true,matching:true,
    ownerRefused:true,pairRequired:true,statusRefused:true});
});

test("R4-3 recovery captures bridge states with their journal and promotes only inert alternatives",async({page})=>{
  await load(page);
  const result=await page.evaluate(async()=>{
    const l=window.cb,f=await l.centralSubmissionFixture(),guard={signal:new AbortController().signal,assertActive:()=>true};
    const old=await l.openOwnedDatabase(f.scope.namespace);await old.put("study",f.row.key,f.row.data);
    const s=await l.openLearningRecords({scope:f.scope,...guard});
    const submitted=await s.retainCentralSubmission({event:f.event,bridge:f.bridge});
    const other=await l.centralSubmissionFixture({eventNumber:502});await s.retainCentralSubmission({event:other.event,bridge:other.bridge});
    await s.settleCentralBridge({event_id:other.event.record.event_id,digest:other.event.digest},"retained");
    const captureId="84000000-0000-4000-8000-000000000001",exportSetId="84000000-0000-4000-8000-000000000002";
    const captured=await s.captureRecovery({captureId,createdAt:l.bridgeTime,assertDraftsPaused:()=>true,
      readLegacyStudy:()=>l.readOwnedExcelStudy(f.scope,guard)});
    await s.settleCentralBridge({event_id:f.event.record.event_id,digest:f.event.digest},"complete");
    const parts=new Map(),set=await s.exportCapture(captureId,{exportSetId,writePart:(p,raw)=>parts.set(p.index,raw)});
    const stage=await l.openRecoveryStaging({sourceScope:f.scope,installationId:"84000000-0000-4000-8000-000000000003",
      ...guard,authorizeMaterial:request=>request.material_id===f.event.record.target.material_id});
    const staged=await stage.stageBackup({manifestText:set.manifestText,readPart:p=>parts.get(p.index)});
    const plan=await stage.prepareRecovery([staged.manifest_sha256]);
    let progress=await stage.promoteRecoveryNext(captureId);
    while(progress.status!=="recovered-isolated")progress=await stage.promoteRecoveryNext(captureId);
    const recovered=await stage.readRecoveredPage(captureId);
    const alternatives=recovered.rows.filter(r=>r.classification==="central-draft-alternative");
    const rows=alternatives.map(r=>JSON.parse(r.text));
    const live=await s.readCentralBridge({event_id:f.event.record.event_id,digest:f.event.digest});
    const current=await old.get("study",f.row.key);stage.close();s.close();old.close();
    return {coverage:captured.coverage["delivery-metadata"],prepared:plan.status,recovered:progress.status,
      classifications:alternatives.map(r=>r.classification),states:rows.map(r=>r.status).sort(),
      sameFrozen:rows.some(r=>r.candidate_digest===submitted.bridge.candidate_digest),live:live.status,
      unchanged:JSON.stringify(current)===JSON.stringify(f.row.data),completeHistory:progress.completeHistory,liveRestored:progress.liveRestored};
  });
  expect(result).toMatchObject({coverage:{after:0,through:4,upper:4,count:4},recovered:"recovered-isolated",
    classifications:["central-draft-alternative","central-draft-alternative"],states:["pending","retained"],
    sameFrozen:true,live:"complete",unchanged:true,completeHistory:false,liveRestored:false});
});
