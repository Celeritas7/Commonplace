import {test,expect} from "@playwright/test";

async function load(page){
  await page.goto("/platform/package.json");
  await page.evaluate(async()=>{
    const store=await import("/platform/learning-records/companion-store.mjs");
    const typed=await import("/platform/learning-records/typed-events.mjs");
    const fixture=await import("/platform/tests/fixtures/excel-learning-typed.mjs");
    const central=await import("/platform/tests/fixtures/excel-learning-source.mjs");
    const legacy=await import("/platform/learning-records/record-contracts.mjs");
    window.lr={...store,...typed,...fixture,central,legacyContracts:legacy};
  });
}
test("R4-1B2 real IndexedDB: typed submissions and facts, retry, collisions, causal links and scope isolation",async({page})=>{
  await load(page);
  const result=await page.evaluate(async()=>{
    const lr=window.lr,controller=new AbortController();
    const open=scope=>lr.openLearningRecords({scope,signal:controller.signal,assertActive:()=>true});
    let s=await open(lr.personal);
    const q=await lr.sealTypedEvent(lr.quizRecord(),lr.personal);
    const first=await s.retainTypedEvent(q),retry=await s.retainTypedEvent(q);
    const changed=structuredClone(q.record);changed.payload.responses[0].selected_choice=0;
    const collision=await s.retainTypedEvent(await lr.sealTypedEvent(changed,lr.personal));
    const distinct=await s.retainTypedEvent(await lr.sealTypedEvent(lr.quizRecord(2),lr.personal));
    const root=await lr.fact(10,"reading-change",true);
    const left=await lr.fact(11,"reading-change",false,[lr.parent(root)]);
    const right=await lr.fact(12,"reading-change",true,[lr.parent(root)]);
    let missing=false,crossTarget=false,crossScope=false;
    try{await s.retainTypedEvent(left);}catch(e){missing=/parent/.test(e.message);}
    await s.retainTypedEvent(root);
    const wrongTarget=await lr.fact(20,"reading-change",true,[lr.parent(root)],lr.personal,lr.target("min"));
    try{await s.retainTypedEvent(wrongTarget);}catch(e){crossTarget=/parent/.test(e.message);}
    const wrongScope=await lr.fact(20,"reading-change",true,[],lr.otherPersonal);
    try{await s.retainTypedEvent(wrongScope);}catch(e){crossScope=/scope/.test(e.message);}
    const otherStore=await open(lr.otherPersonal);
    await otherStore.retainTypedEvent(wrongScope);
    const isolated=await otherStore.readVerifiedPage();otherStore.close();
    await Promise.all([s.retainTypedEvent(left),s.retainTypedEvent(right)]);
    const resolution=await lr.fact(13,"progress-resolution",false,[lr.parent(left),lr.parent(right)]);
    await s.retainTypedEvent(resolution);
    await s.retainTypedEvent(await lr.fact(14,"guided-completion",null));
    const sameIdFact=await lr.fact(1,"reading-change",true);
    await s.retainTypedEvent(sameIdFact);
    const identity=await s.readIdentity(lr.eventId(1));
    s.close();s=await open(lr.personal);
    const page=await s.readVerifiedPage(),all=page.rows.map(x=>x.sealed.record.kind);
    const sampleStore=await open(lr.sample),samplePage=await sampleStore.readPage();sampleStore.close();
    s.close();
    return {first:first.outcome,retry:retry.outcome,receiptSame:first.sequence===retry.sequence&&first.retained_at===retry.retained_at,
      collision:collision.outcome,distinct:distinct.outcome,missing,crossTarget,crossScope,identity,upper:page.upper,
      attempts:all.filter(x=>x==="attempt").length,facts:all.filter(x=>x!=="attempt").length,
      verification:page.verification.every(x=>x==="supported"),isolated:isolated.rows.length,sample:samplePage.rows.length};
  });
  expect(result).toMatchObject({first:"new",retry:"duplicate",receiptSame:true,collision:"collision",distinct:"new",
    missing:true,crossTarget:true,crossScope:true,identity:{variantCount:3,collision:true},upper:9,
    attempts:3,facts:6,verification:true,isolated:1,sample:0});
});

test("R4-1B2 real personal source: resume, retain unknown original, archive weak history, no fabricated attempts",async({page})=>{
  await load(page);
  const result=await page.evaluate(async()=>{
    const lr=window.lr,controller=new AbortController(),open=()=>lr.openLearningRecords({
      scope:lr.personal,signal:controller.signal,assertActive:()=>true});
    const records=[lr.legacy(31),lr.legacy(31),{...lr.legacy(32),schema_version:99},lr.legacy(33,false)];
    const raw=JSON.stringify(records,null,2),capture={origin:"personal-section1-session",locator:"fixture/session",raw};
    let s=await open();const source=await s.capturePersonalSource(capture);
    await s.importNextPersonal(source.id,{limit:1});
    s.close();s=await open();
    const resumed=await s.readSource(source.id);
    let status="pending";while(status!=="complete")status=(await s.importNextPersonal(source.id,{limit:2})).status;
    const completed=await s.readSource(source.id),links=await s.readLinks(source.id);
    const again=await s.capturePersonalSource({...capture,raw:JSON.stringify(records)});
    await s.importNextPersonal(again.id);
    const duplicate=await s.readSource(again.id);
    const summaryRaw=JSON.stringify(lr.weakSummary),summary=await s.capturePersonalSource({
      origin:"personal-f1-summary",locator:"fixture/summary",raw:summaryRaw});
    const summaryRead=await s.readSource(summary.id),summaryResult=await s.importNextPersonal(summary.id);
    const preview=await s.capturePersonalSource({origin:"personal-preview-checklist",locator:"fixture/preview",raw:'{"read":["lesson"]}'});
    const unknown=await s.capturePersonalSource({origin:"personal-f1-summary",locator:"fixture/bad",raw:"{"});
    const page=await s.readVerifiedPage();
    const direct=await lr.adaptLegacyPersonalAssessment(lr.personal,lr.legacy(34));
    let refused=false;try{await s.retainTypedEvent(direct);}catch{refused=true;}
    s.close();
    const centralStore=await lr.openLearningRecords({scope:lr.central.scope,signal:controller.signal,assertActive:()=>true});
    let centralRefused=false;try{await centralStore.capturePersonalSource(capture);}catch{centralRefused=true;}
    const empty=await centralStore.readPage();centralStore.close();
    return {resumed:resumed.meta.cursor.ordinal,raw:completed.raw===raw,counts:completed.meta.counts,
      status:completed.meta.status,links:links.rows.map(x=>x.outcome),duplicate:duplicate.meta.counts,
      summaryRaw:summaryRead.raw===summaryRaw,summaryStatus:summaryResult.status,coverage:summary.coverage,
      preview:preview.coverage.kind,unknown:unknown.status,attempts:page.rows.length,
      verified:page.verification.every(x=>x==="supported"),refused,centralRefused,centralRows:empty.rows.length};
  });
  expect(result).toMatchObject({resumed:1,raw:true,counts:{new:2,duplicate:1,collision:0,quarantined:1,empty:0},
    status:"complete-with-quarantine",links:["new","duplicate","quarantined","new"],
    duplicate:{new:0,duplicate:3,collision:0,quarantined:1,empty:0},summaryRaw:true,summaryStatus:"archive-only",
    coverage:{kind:"legacy-session-summaries",count:1,attempts:"not_recorded"},preview:"unowned-checklist-archive",
    unknown:"archive-only-unsupported",attempts:2,verified:true,refused:true,centralRefused:true,centralRows:0});
});

test("R4-1B2 real IndexedDB: old legacy records and new typed records share one cursor; abort and reader refusal preserve prior evidence",async({page})=>{
  await load(page);
  const result=await page.evaluate(async()=>{
    const lr=window.lr,controller=new AbortController(),scope=lr.central.scope;
    const s=await lr.openLearningRecords({scope,signal:controller.signal,assertActive:()=>true});
    const f=await lr.central.fixture(),c=await s.captureLegacySource(f.capture);
    await s.importNext(c.id,f.binding,{limit:1});
    const first=await s.readVerifiedPage(),old=first.rows[0].sealed;
    const v=await lr.sealTypedEvent(lr.envelope(scope,50,"reading-change","native-progress-fact",old.record.target,
      {marked:true,parents:[],occurred_at:lr.time}),scope);
    const add=IDBObjectStore.prototype.add;
    let aborted=false;
    IDBObjectStore.prototype.add=function(...args){
      if(this.name==="variants")throw new DOMException("synthetic quota injection","QuotaExceededError");
      return add.apply(this,args);
    };
    try{await s.retainTypedEvent(v);}catch(e){aborted=e.name==="QuotaExceededError";}
    finally{IDBObjectStore.prototype.add=add;}
    const after=await s.readVerifiedPage();
    const receipt=await s.retainTypedEvent(v);
    const mixed=await s.readVerifiedPage();
    // Deliberately damage one synthetic row to simulate an unsupported future
    // schema. The raw record remains available for recovery and is not graded.
    const database=await new Promise((resolve,reject)=>{
      const request=indexedDB.open(lr.journalDatabaseName(scope),lr.CENTRAL_JOURNAL_DB_VERSION);
      request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
    });
    await new Promise((resolve,reject)=>{
      const tx=database.transaction("variants","readwrite"),store=tx.objectStore("variants");
      const request=store.get([lr.legacyContracts.scopeKey(scope),v.record.event_id.toLowerCase(),v.digest]);
      request.onsuccess=()=>{const row=request.result;row.sealed.record.schema_version=99;store.put(row);};
      tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
    });
    database.close();
    const preserved=await s.readVerifiedPage();s.close();
    return {aborted,oldRetained:after.rows.length===1&&after.rows[0].sealed.digest===old.digest,
      receipt:receipt.sequence,mixed:mixed.rows.map(x=>x.sealed.record.kind),verified:mixed.verification,
      damaged:preserved.rows[1].sealed.record.schema_version,remaining:preserved.rows.length,reader:preserved.verification};
  });
  expect(result).toEqual({aborted:true,oldRetained:true,receipt:2,mixed:["attempt","reading-change"],
    verified:["supported","supported"],damaged:99,remaining:2,reader:["supported","unsupported-or-invalid"]});
});
