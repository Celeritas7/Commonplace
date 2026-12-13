import {test,expect} from "@playwright/test";
async function load(page){
  await page.goto("/platform/package.json");
  await page.evaluate(async()=>{
    const store=await import("/platform/learning-records/companion-store.mjs");
    const capture=await import("/platform/learning-records/recovery-capture.mjs");
    const stage=await import("/platform/learning-records/recovery-staging.mjs");
    const format=await import("/platform/learning-records/backup-format.mjs");
    const records=await import("/platform/learning-records/record-contracts.mjs");
    const typed=await import("/platform/learning-records/typed-events.mjs");
    const personal=await import("/platform/tests/fixtures/excel-learning-typed.mjs");
    const central=await import("/platform/tests/fixtures/excel-learning-source.mjs");
    const u8=await import("/platform/offline/database.mjs");
    window.lr={...store,...capture,...stage,...format,...records,...typed,...personal,central,u8};
  });
}
test("R4-1C3 real isolated recovery of split sets, original personal evidence, collisions and interrupted promotion",async({page})=>{
  test.setTimeout(60000);
  await load(page);
  const result=await page.evaluate(async()=>{
    const l=window.lr,scope=l.personal,guard={signal:new AbortController().signal,assertActive:()=>true};
    const s=await l.openLearningRecords({scope,...guard});
    const q=await l.sealTypedEvent(l.quizRecord(),scope);
    await s.retainTypedEvent(q);
    const altered=structuredClone(q.record);altered.payload.responses[0].selected_choice=0;
    await s.retainTypedEvent(await l.sealTypedEvent(altered,scope));
    await s.retainTypedEvent(await l.sealTypedEvent(l.quizRecord(2),scope));
    const reading=await l.fact(10,"reading-change",true);
    await s.retainTypedEvent(reading);await s.retainTypedEvent(await l.fact(11,"reading-change",false,[l.parent(reading)]));
    const original=JSON.stringify([l.legacy(31),l.legacy(31),{...l.legacy(32),schema_version:99}],null,2);
    const source=await s.capturePersonalSource({origin:"personal-section1-session",locator:"fixture/section1",raw:original});
    await s.importNextPersonal(source.id);
    const weak=JSON.stringify(l.weakSummary);
    await s.capturePersonalSource({origin:"personal-f1-summary",locator:"fixture/weak",raw:weak});
    const cid="82000000-0000-4000-8000-000000000010";
    const meta=await s.captureRecovery({captureId:cid,createdAt:l.time});
    const a=new Map(),b=new Map();
    const first=await s.exportCapture(cid,{exportSetId:"82000000-0000-4000-8000-000000000011",
      ranges:{"journal-variants":{after:0,through:2}},writePart:(p,raw)=>a.set(p.index,raw)});
    const rest=Object.fromEntries(Object.entries(meta.coverage).filter(([,r])=>r!==null).map(([k,r])=>[k,{after:0,through:r.through}]));
    rest["journal-variants"].after=2;
    const last=await s.exportCapture(cid,{exportSetId:"82000000-0000-4000-8000-000000000012",
      ranges:rest,writePart:(p,raw)=>b.set(p.index,raw)});
    const local=l.otherPersonal.installation_id;
    const openStage=()=>l.openRecoveryStaging({sourceScope:scope,installationId:local,...guard});
    let stage=await openStage();
    await stage.stageBackup({manifestText:first.manifestText,readPart:p=>a.get(p.index)});
    let missing=false;try{await stage.prepareRecovery([first.manifest_sha256]);}catch{missing=true;}
    await stage.stageBackup({manifestText:last.manifestText,readPart:p=>b.get(p.index)});
    const ids=[first.manifest_sha256,last.manifest_sha256];
    const prepared=await stage.prepareRecovery(ids);
    let closedBefore=false;try{await stage.readRecoveredPage(cid);}catch{closedBefore=true;}
    const add=IDBObjectStore.prototype.add;let added=0,aborted=false;
    IDBObjectStore.prototype.add=function(...args){
      if(this.name==="recovered"&&++added===2)throw new DOMException("fixture quota interruption","QuotaExceededError");
      return add.apply(this,args);
    };
    try{await stage.promoteRecoveryNext(cid,{limit:3});}catch(e){aborted=e.name==="QuotaExceededError";}
    finally{IDBObjectStore.prototype.add=add;}
    const unchanged=await stage.recoveryStatus(cid);
    const checkpoint=await stage.promoteRecoveryNext(cid,{limit:3});
    stage.close();stage=await openStage();
    let status=await stage.recoveryStatus(cid);
    while(status.status!=="recovered-isolated")status=await stage.promoteRecoveryNext(cid,{limit:3});
    let cursor=0,records=[];
    while(cursor<status.total){
      const p=await stage.readRecoveredPage(cid,{after:cursor,limit:4});
      records.push(...p.rows);cursor=p.next;
    }
    const replay=await stage.prepareRecovery(ids.slice().reverse());
    const repeated=await stage.promoteRecoveryNext(cid);
    const variants=records.filter(r=>r.stream==="journal-variants"),sources=records.filter(r=>r.stream==="source-text");
    const origin=await s.readVerifiedPage();
    const destination=await l.openLearningRecords({scope:l.otherPersonal,...guard}),empty=await destination.readPage();
    destination.close();stage.close();s.close();
    return {missing,closedBefore,aborted,unchanged:unchanged.next,checkpoint:checkpoint.next,
      prepared:prepared.status,final:status.status,total:status.total,next:status.next,read:records.length,
      totals:status.totals,collisions:variants.filter(r=>r.classification==="collided-variant").length,
      raw:sources.some(r=>r.text===original)&&sources.some(r=>r.text===weak),
      replay:replay.next,repeated:repeated.next,original:origin.upper,destination:empty.upper,
      retainedScope:records.every(r=>r.source_scope.installation_id===scope.installation_id),
      liveRestored:status.liveRestored,completeHistory:status.completeHistory};
  });
  expect(result).toMatchObject({missing:true,closedBefore:true,aborted:true,unchanged:0,checkpoint:3,
    prepared:"restore-in-progress",final:"recovered-isolated",total:19,next:19,read:19,
    totals:{attemptVariants:4,factVariants:2,collidedIdentities:1,archiveSources:2,unsupportedVariants:0,legacyRows:0},
    collisions:2,raw:true,replay:19,repeated:19,original:6,destination:0,retainedScope:true,
    liveRestored:false,completeHistory:false});
});
test("R4-1C3 central material refusal and revoked access block recovery; older legacy drafts remain isolated alternatives",async({page})=>{
  test.setTimeout(60000);
  await load(page);
  const result=await page.evaluate(async()=>{
    const l=window.lr,{scope,fixture}=l.central,f=await fixture(),guard={signal:new AbortController().signal,assertActive:()=>true};
    const old=await l.u8.openOwnedDatabase(scope.namespace);await old.put("study",f.row.key,f.row.data);
    const s=await l.openLearningRecords({scope,...guard}),source=await s.captureLegacySource(f.capture);
    await s.importNext(source.id,f.binding);
    const cid="82000000-0000-4000-8000-000000000020";
    await s.captureRecovery({captureId:cid,createdAt:l.time,assertDraftsPaused:()=>true,
      readLegacyStudy:()=>l.readOwnedExcelStudy(scope,guard)});
    const parts=new Map(),set=await s.exportCapture(cid,{exportSetId:"82000000-0000-4000-8000-000000000021",
      writePart:(p,raw)=>parts.set(p.index,raw)});
    await old.update("study",f.row.key,r=>({...r,local_version:9,dirty:false,value:{...r.value,completed:false}}));
    let allow=false,requests=0;
    const stage=await l.openRecoveryStaging({sourceScope:scope,installationId:l.personal.installation_id,...guard,
      authorizeMaterial:r=>{requests++;return allow&&r.material_id===f.row.data.material&&r.identity.section==="office.excel"&&
        r.scope.owner_id===scope.owner_id&&r.identity.id===f.row.data.identity.id;}});
    await stage.stageBackup({manifestText:set.manifestText,readPart:p=>parts.get(p.index)});
    let refused=false;try{await stage.prepareRecovery([set.manifest_sha256]);}catch(e){refused=/authorized/.test(e.message);}
    allow=true;const prepared=await stage.prepareRecovery([set.manifest_sha256]);
    allow=false;let deniedPromotion=false;try{await stage.promoteRecoveryNext(cid);}catch(e){deniedPromotion=/authorized/.test(e.message);}
    allow=true;const afterDenial=await stage.recoveryStatus(cid);
    let status=afterDenial;while(status.status!=="recovered-isolated")status=await stage.promoteRecoveryNext(cid);
    allow=false;let deniedRead=false;try{await stage.readRecoveredPage(cid);}catch(e){deniedRead=/authorized/.test(e.message);}
    allow=true;
    const p=await stage.readRecoveredPage(cid),legacy=p.rows.find(r=>r.stream==="legacy-study");
    const restored=JSON.parse(legacy.text),current=await old.get("study",f.row.key);
    const original=await s.readPage();stage.close();s.close();old.close();
    return {refused,deniedPromotion,deniedRead,requests,prepared:prepared.status,cursor:afterDenial.next,
      final:status.status,original:original.upper,legacyExact:JSON.stringify(restored)===JSON.stringify(f.row),
      alternative:legacy.classification,revision:current.local_version,completed:current.value.completed,
      pendingOriginal:restored.data.pending.id,liveRestored:status.liveRestored};
  });
  expect(result).toMatchObject({refused:true,deniedPromotion:true,deniedRead:true,prepared:"restore-in-progress",cursor:0,
    final:"recovered-isolated",original:6,legacyExact:true,alternative:"legacy-study-alternative",
    revision:9,completed:false,liveRestored:false});
  expect(result.requests).toBeGreaterThan(0);
  expect(result.pendingOriginal).toBe("30000000-0000-4000-8000-000000000100");
});
test("R4-1C3 large-history recovery: real journal variants survive capture, durable staging and reopen reads",async({page})=>{
  const count=process.env.CP_LR_LARGE_RECOVERY==="1"?10001:1001;
  test.setTimeout(count===10001?480000:180000);
  await load(page);
  const result=await page.evaluate(async N=>{
    const l=window.lr,scope=l.personal,sk=l.scopeKey(scope),guard={signal:new AbortController().signal,assertActive:()=>true};
    const s=await l.openLearningRecords({scope,...guard});
    // Synthetic fixture seeding only. All actual events are sealed by the
    // current typed codec. The recovery path below uses actual IndexedDB,
    // not a mock or a framing-only array. It does not claim N live saves.
    const db=await new Promise((resolve,reject)=>{
      const r=indexedDB.open(l.journalDatabaseName(scope),l.JOURNAL_DB_VERSION);
      r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
    });
    for(let start=1;start<=N;start+=100){
      const end=Math.min(start+99,N);
      const items=await Promise.all(Array.from({length:end-start+1},(_,i)=>l.sealTypedEvent(l.quizRecord(start+i),scope)));
      await new Promise((resolve,reject)=>{
        const tx=db.transaction(["variants","identities","counters"],"readwrite");
        items.forEach((sealed,i)=>{
          const eventId=sealed.record.event_id.toLowerCase(),sequence=start+i;
          tx.objectStore("variants").add({key:[sk,eventId,sealed.digest],scope:sk,sequence,sealed,retained_at:l.time});
          tx.objectStore("identities").add({key:[sk,eventId],eventId,variantCount:1});
        });
        tx.objectStore("counters").put({key:sk,sequence:end});
        tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
      });
    }
    db.close();
    const cid="82000000-0000-4000-8000-000000000030";
    const meta=await s.captureRecovery({captureId:cid,createdAt:l.time});
    const parts=new Map(),set=await s.exportCapture(cid,{exportSetId:"82000000-0000-4000-8000-000000000031",writePart:(p,raw)=>parts.set(p.index,raw)});
    const local=l.otherPersonal.installation_id,open=()=>l.openRecoveryStaging({sourceScope:scope,installationId:local,...guard});
    let stage=await open();
    const staged=await stage.stageBackup({manifestText:set.manifestText,readPart:p=>parts.get(p.index)});
    let status=await stage.prepareRecovery([set.manifest_sha256]);
    status=await stage.promoteRecoveryNext(cid);stage.close();stage=await open();
    while(status.status!=="recovered-isolated")status=await stage.promoteRecoveryNext(cid);
    const seen=new Set();let after=0,ordered=true,max=0;
    while(after<status.total){
      const p=await stage.readRecoveredPage(cid,{after});
      max=Math.max(max,p.rows.length);
      for(const r of p.rows)if(r.stream==="journal-variants"){
        const v=JSON.parse(r.text);
        if(v.sequence!==seen.size+1)ordered=false;
        seen.add(v.sealed.record.event_id);
      }
      after=p.next;
    }
    stage.close();s.close();
    return {captured:meta.journalUpper,staged:staged.status,final:status.status,total:status.total,
      variants:seen.size,ordered,max,completeHistory:status.completeHistory,liveRestored:status.liveRestored};
  },count);
  expect(result).toEqual({captured:count,staged:"integrity-verified",final:"recovered-isolated",total:2*count+1,
    variants:count,ordered:true,max:100,completeHistory:false,liveRestored:false});
});

test("R4-1C3 additive recovery-stage v1 upgrade retains existing verified parts and exact records",async({page})=>{
  await load(page);
  const result=await page.evaluate(async()=>{
    const l=window.lr,scope=l.personal,sk=l.scopeKey(scope),guard={signal:new AbortController().signal,assertActive:()=>true};
    const s=await l.openLearningRecords({scope,...guard});
    await s.retainTypedEvent(await l.sealTypedEvent(l.quizRecord(),scope));
    const cid="82000000-0000-4000-8000-000000000040";
    await s.captureRecovery({captureId:cid,createdAt:l.time});
    const parts=new Map(),set=await s.exportCapture(cid,{exportSetId:"82000000-0000-4000-8000-000000000041",writePart:(p,raw)=>parts.set(p.index,raw)});
    const items=[];
    await l.verifyBackupSet({manifestText:set.manifestText,expectedScope:scope,readPart:p=>parts.get(p.index),
      stageRecord:i=>items.push(i),...guard});
    const installation=l.otherPersonal.installation_id;
    // Seed the exact earlier C2 v1 schema and receipt shapes in this
    // disposable origin, then exercise the real v2 opener.
    const db=await new Promise((resolve,reject)=>{
      const r=indexedDB.open(l.recoveryStagingDatabaseName(installation),1);
      r.onupgradeneeded=()=>{for(const n of ["sets","manifests","parts","records"])r.result.createObjectStore(n,{keyPath:"key"});};
      r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
    });
    await new Promise((resolve,reject)=>{
      const tx=db.transaction(["sets","manifests","parts","records"],"readwrite"),id=set.manifest_sha256,m=set.manifest;
      tx.objectStore("sets").add({key:[sk,m.export_set_id],manifest_sha256:id});
      tx.objectStore("manifests").add({key:[sk,id],manifest_sha256:id,export_set_id:m.export_set_id,
        capture_id:m.capture_id,source_scope:scope,raw:set.manifestText,status:"integrity-verified",partCount:m.parts.length,recordCount:items.length});
      for(const p of m.parts)tx.objectStore("parts").add({key:[sk,id,p.index],...p,raw:parts.get(p.index)});
      for(const item of items)tx.objectStore("records").add({key:[sk,id,item.stream,item.ordinal],item});
      tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
    });db.close();
    const stage=await l.openRecoveryStaging({sourceScope:scope,installationId:installation,...guard});
    const before=await stage.status(set.manifest_sha256);
    let requested=0;
    const replay=await stage.stageBackup({manifestText:set.manifestText,readPart:()=>{requested++;return null;}});
    const prepared=await stage.prepareRecovery([set.manifest_sha256]),completed=await stage.promoteRecoveryNext(cid);
    const page=await stage.readRecoveredPage(cid);
    stage.close();s.close();
    return {version:l.RECOVERY_STAGE_DB_VERSION,before:before.status,replay:replay.status,requested,
      prepared:prepared.status,completed:completed.status,records:page.rows.length,
      same:page.rows.every((r,i)=>r.sha256===items[i].sha256&&r.text===items[i].text)};
  });
  expect(result).toEqual({version:2,before:"integrity-verified",replay:"integrity-verified",requested:0,
    prepared:"restore-in-progress",completed:"recovered-isolated",records:3,same:true});
});
