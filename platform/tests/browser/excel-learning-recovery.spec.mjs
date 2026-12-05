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
test("R4-1C2 real capture freezes journal, mutable provenance, pending study values, notes and bookmarks without touching U8",async({page})=>{
  await load(page);
  const result=await page.evaluate(async()=>{
    const l=window.lr,{scope,other,fixture}=l.central,f=await fixture();
    const signal=new AbortController().signal,guard={signal,assertActive:()=>true},open=(s=scope)=>l.openLearningRecords({scope:s,...guard});
    const old=await l.u8.openOwnedDatabase(scope.namespace);
    const studyId=f.row.data.identity.id;
    const row=(kind,value,owner=scope.owner_id,section="office.excel")=>({
      owner,identity:{section,kind,id:studyId},material:f.row.data.material,value,
      local_version:1,base_revision:"0",base_value:null,dirty:true,pending:null,conflicts:[],history:[]
    });
    const note=row("note",{version:1,text:"原本のメモ・halaga ₱"});
    const bookmark=row("bookmark",{version:1,bookmarked:true});
    const noteKey=l.u8.ownedKey(scope.owner_id,"office.excel","note",studyId),bookmarkKey=l.u8.ownedKey(scope.owner_id,"office.excel","bookmark",studyId);
    await old.put("study",f.row.key,f.row.data);
    await old.put("study",noteKey,note);await old.put("study",bookmarkKey,bookmark);
    await old.put("study",l.u8.ownedKey(other.owner_id,"office.excel","note",studyId),row("note",{version:1,text:"OTHER OWNER"},other.owner_id));
    await old.put("study",l.u8.ownedKey(scope.owner_id,"coding.python","note",studyId),row("note",{version:1,text:"OTHER SECTION"},scope.owner_id,"coding.python"));
    await old.put("packs","old-pack",{marker:"pack untouched"});
    let s=await open();
    const source=await s.captureLegacySource(f.capture);
    await s.importNext(source.id,f.binding,{limit:2});
    const originalMeta=await s.readSource(source.id);
    const cid="81000000-0000-4000-8000-000000000001";
    const meta=await s.captureRecovery({captureId:cid,createdAt:l.time,assertDraftsPaused:()=>true,
      readLegacyStudy:()=>l.readOwnedExcelStudy(scope,guard)});
    // Continue the import and edit the original note after the capture.
    await s.importNext(source.id,f.binding);
    await old.update("study",noteKey,r=>({...r,value:{version:1,text:"newer note"},local_version:2}));
    const current=await s.readVerifiedPage();
    s.close();s=await open();
    const saved=await s.readCapture(cid),parts=new Map();
    const set=await s.exportCapture(cid,{exportSetId:"81000000-0000-4000-8000-000000000002",
      writePart:(p,raw)=>parts.set(p.index,raw)});
    const items=[];
    const v=await l.verifyBackupSet({manifestText:set.manifestText,expectedScope:scope,readPart:p=>parts.get(p.index),
      stageRecord:item=>items.push(item),...guard});
    const records=stream=>items.filter(x=>x.stream===stream);
    const capturedMeta=JSON.parse(records("source-metadata")[0].text);
    const study=records("legacy-study").map(x=>JSON.parse(x.text));
    const otherStore=await open(other);let denied=false;try{await otherStore.readCapture(cid);}catch{denied=true;}otherStore.close();
    const pack=await old.get("packs","old-pack"),newNote=await old.get("study",noteKey),still=await old.get("study",f.row.key);
    old.close();s.close();
    return {version:l.JOURNAL_DB_VERSION,ready:meta.status,saved:saved.status,upper:saved.journalUpper,current:current.upper,
      coverage:set.manifest.coverage,integrity:v.status,capturedMetaSame:JSON.stringify(capturedMeta)===JSON.stringify(originalMeta.meta),
      sourceRaw:records("source-text")[0].text===f.capture.raw,links:records("source-links").length,
      oldNote:study.find(x=>x.key===noteKey)?.data.value.text,bookmark:study.find(x=>x.key===bookmarkKey)?.data.value.bookmarked,
      wholeProgress:JSON.stringify(study.find(x=>x.key===f.row.key)?.data)===JSON.stringify(f.row.data),
      noOther:study.length===3,denied,pack,newNote:newNote.value.text,still:JSON.stringify(still)===JSON.stringify(f.row.data)};
  });
  expect(result).toMatchObject({version:3,ready:"capture-ready",saved:"capture-ready",upper:2,current:6,
    integrity:"integrity-verified",capturedMetaSame:true,sourceRaw:true,links:2,oldNote:"原本のメモ・halaga ₱",
    bookmark:true,wholeProgress:true,noOther:true,denied:true,pack:{marker:"pack untouched"},newNote:"newer note",still:true});
  expect(result.coverage["journal-variants"]).toEqual({after:0,through:2,upper:2,count:2});
  expect(result.coverage["legacy-study"].count).toBe(3);
  expect(result.coverage["delivery-metadata"]).toEqual({after:0,through:2,upper:2,count:2});
});
test("R4-1C2 old-client U8 change refuses export, and interrupted capture never modifies original rows",async({page})=>{
  await load(page);
  const result=await page.evaluate(async()=>{
    const l=window.lr,{scope,fixture}=l.central,f=await fixture();
    const guard={signal:new AbortController().signal,assertActive:()=>true};
    const old=await l.u8.openOwnedDatabase(scope.namespace);await old.put("study",f.row.key,f.row.data);
    const s=await l.openLearningRecords({scope,...guard});
    const source=await s.captureLegacySource(f.capture);await s.importNext(source.id,f.binding,{limit:1});
    let reads=0,changed=false,blocked=false,notPaused=false;
    const cid="81000000-0000-4000-8000-000000000003";
    try{await s.captureRecovery({captureId:cid,assertDraftsPaused:()=>true,readLegacyStudy:async()=>{
      if(++reads===2)await old.update("study",f.row.key,r=>({...r,local_version:2,dirty:false}));
      return l.readOwnedExcelStudy(scope,guard);
    }});}catch(e){changed=/changed during capture/.test(e.message);}
    const meta=await s.readCapture(cid);
    try{await s.exportCapture(cid,{exportSetId:"81000000-0000-4000-8000-000000000004",writePart:()=>{throw Error("must not write");}});}
    catch(e){blocked=/Incomplete capture/.test(e.message);}
    try{await s.captureRecovery({captureId:"81000000-0000-4000-8000-000000000005",assertDraftsPaused:()=>false,readLegacyStudy:()=>[]});}
    catch(e){notPaused=/Pause/.test(e.message);}
    const retained=await s.readVerifiedPage(),original=await old.get("study",f.row.key);
    const sourceMeta=await s.readSource(source.id);
    s.close();old.close();
    return {changed,blocked,notPaused,status:meta.status,upper:retained.upper,revision:original.local_version,
      raw:sourceMeta.raw===f.capture.raw,reads};
  });
  expect(result).toEqual({changed:true,blocked:true,notPaused:true,status:"journal-captured",upper:1,revision:2,raw:true,reads:2});
});
test("R4-1C2 additive companion v1 upgrade preserves old variants; capture range export and durable staged recovery on replacement installation",async({page})=>{
  await load(page);
  const result=await page.evaluate(async()=>{
    const l=window.lr,scope=l.personal,sk=l.scopeKey(scope),guard={signal:new AbortController().signal,assertActive:()=>true};
    const q=await l.sealTypedEvent(l.quizRecord(),scope),eid=q.record.event_id.toLowerCase();
    const old=await new Promise((resolve,reject)=>{
      const r=indexedDB.open(l.journalDatabaseName(scope),1);
      r.onupgradeneeded=()=>{
        for(const s of ["variants","identities","sources","rawSources","links","counters"])r.result.createObjectStore(s,{keyPath:"key"});
        r.transaction.objectStore("variants").createIndex("sequence",["scope","sequence"],{unique:true});
      };r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
    });
    await new Promise((resolve,reject)=>{
      const t=old.transaction(["variants","identities","counters"],"readwrite");
      t.objectStore("variants").add({key:[sk,eid,q.digest],scope:sk,sequence:1,sealed:q});
      t.objectStore("identities").add({key:[sk,eid],eventId:eid,variantCount:1});
      t.objectStore("counters").add({key:sk,sequence:1});
      t.oncomplete=resolve;t.onabort=()=>reject(t.error);
    });old.close();
    const s=await l.openLearningRecords({scope,...guard});
    const oldPage=await s.readVerifiedPage();
    // >8 MiB raw UTF-8 forces multiple backup parts; keep it as an inert
    // historical source rather than a fabricated set of attempts.
    const raw="日".repeat(Math.floor(l.PART_BYTES/3)+5)+"\r\nhalaga ₱";
    await s.capturePersonalSource({origin:"personal-f1-summary",locator:"fixture/oversized",raw});
    const cid="81000000-0000-4000-8000-000000000006";
    const meta=await s.captureRecovery({captureId:cid,createdAt:l.time});
    const parts=new Map(),set=await s.exportCapture(cid,{exportSetId:"81000000-0000-4000-8000-000000000007",writePart:(p,raw)=>parts.set(p.index,raw)});
    const partial=await s.exportCapture(cid,{exportSetId:"81000000-0000-4000-8000-000000000008",ranges:{"journal-variants":{after:0,through:1}},writePart:()=>{}});
    const local=l.otherPersonal.installation_id;
    const openStage=(sourceScope=scope)=>l.openRecoveryStaging({sourceScope,installationId:local,...guard});
    let stage=await openStage(),firstReads=0;
    const incomplete=await stage.stageBackup({manifestText:set.manifestText,readPart:p=>{
      firstReads++;return p.index===1?null:parts.get(p.index);
    }});
    const before=await stage.status(set.manifest_sha256);stage.close();stage=await openStage();
    let replayReads=[];
    const verified=await stage.stageBackup({manifestText:set.manifestText,readPart:p=>{replayReads.push(p.index);return parts.get(p.index);}});
    const status=await stage.status(set.manifest_sha256);
    let reread=0;
    await stage.stageBackup({manifestText:set.manifestText,readPart:()=>{reread++;throw Error("all parts already staged");}});
    const again=await stage.status(set.manifest_sha256);
    const wrong=await openStage(l.otherPersonal);let wrongScope=false;
    try{await wrong.stageBackup({manifestText:set.manifestText,readPart:()=>{throw Error("must not read");}});}catch{wrongScope=true;}
    wrong.close();
    // Inspect ONLY the synthetic staging store to prove exact recovery.
    const db=await new Promise((resolve,reject)=>{
      const r=indexedDB.open(l.recoveryStagingDatabaseName(local),l.RECOVERY_STAGE_DB_VERSION);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
    });
    const stored=await new Promise((resolve,reject)=>{
      const t=db.transaction("records","readonly"),r=t.objectStore("records").get([sk,set.manifest_sha256,"source-text",1]);
      r.onsuccess=()=>resolve(r.result?.item);r.onerror=()=>reject(r.error);
    });db.close();
    const current=await s.readVerifiedPage();s.close();stage.close();
    return {old:oldPage.rows.length,oldDigest:oldPage.rows[0].sealed.digest===q.digest,
      sourceScope:status.source_scope,localDifferent:local!==scope.installation_id,ready:meta.status,
      partialCoverage:partial.manifest.coverage["source-text"],parts:parts.size,
      incomplete:incomplete.status,before:before.status,beforeParts:before.partCount,
      verified:verified.status,status:status.status,records:status.recordCount,partCount:status.partCount,
      repeatCount:again.recordCount,firstReads,replayReads,reread,wrongScope,
      raw:stored?.text===raw,promoted:status.promoted,completeHistory:status.completeHistory,current:current.upper};
  });
  expect(result).toMatchObject({old:1,oldDigest:true,localDifferent:true,ready:"capture-ready",partialCoverage:null,
    incomplete:"incomplete",before:"staging",beforeParts:1,verified:"integrity-verified",status:"integrity-verified",
    records:5,repeatCount:5,firstReads:2,reread:0,wrongScope:true,raw:true,promoted:false,completeHistory:false,current:1});
  expect(result.parts).toBeGreaterThanOrEqual(2);expect(result.partCount).toBe(result.parts);
  expect(result.replayReads).not.toContain(0);
  expect(result.sourceScope.installation_id).toBe("60000000-0000-4000-8000-000000000001");
});
test("R4-1C2 durable staging refuses corrupt parts and resumes after injected record-store failure",async({page})=>{
  await load(page);
  const result=await page.evaluate(async()=>{
    const l=window.lr,scope=l.personal,guard={signal:new AbortController().signal,assertActive:()=>true};
    const s=await l.openLearningRecords({scope,...guard});
    const q=await l.sealTypedEvent(l.quizRecord(),scope);await s.retainTypedEvent(q);
    const cid="81000000-0000-4000-8000-000000000009";
    await s.captureRecovery({captureId:cid,createdAt:l.time});
    const parts=new Map(),set=await s.exportCapture(cid,{exportSetId:"81000000-0000-4000-8000-000000000010",writePart:(p,raw)=>parts.set(p.index,raw)});
    const stage=await l.openRecoveryStaging({sourceScope:scope,installationId:scope.installation_id,...guard});
    const corrupt=await stage.stageBackup({manifestText:set.manifestText,readPart:p=>parts.get(p.index)+" "});
    const zero=await stage.status(set.manifest_sha256);
    const add=IDBObjectStore.prototype.add;let calls=0;
    IDBObjectStore.prototype.add=function(...args){
      if(this.name==="records"&&++calls===2)throw new DOMException("synthetic quota failure","QuotaExceededError");
      return add.apply(this,args);
    };
    let interrupted;
    try{interrupted=await stage.stageBackup({manifestText:set.manifestText,readPart:p=>parts.get(p.index)});}
    finally{IDBObjectStore.prototype.add=add;}
    const midway=await stage.status(set.manifest_sha256);
    const resumed=await stage.stageBackup({manifestText:set.manifestText,readPart:()=>{throw Error("part receipt already exists");}});
    const end=await stage.status(set.manifest_sha256);
    stage.close();s.close();
    return {corrupt:corrupt.status,zero:zero.partCount,interrupted:interrupted.status,
      midway:midway.status,midCount:midway.recordCount,midParts:midway.partCount,
      resumed:resumed.status,endCount:end.recordCount,endParts:end.partCount,promoted:end.promoted};
  });
  expect(result).toEqual({corrupt:"incomplete",zero:0,interrupted:"incomplete",midway:"staging",
    midCount:1,midParts:1,resumed:"integrity-verified",endCount:3,endParts:1,promoted:false});
});
