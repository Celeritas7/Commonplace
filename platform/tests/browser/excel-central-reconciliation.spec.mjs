import {test,expect} from "@playwright/test";

// Disposable browser-owned databases only. This suite exercises the new
// orchestrator against the actual U8-v1 and companion IndexedDB transactions.
async function load(page){
  await page.goto("/platform/package.json");
  await page.evaluate(async()=>{
    const [store,source,database,reconciliation]=await Promise.all([
      import("/platform/learning-records/companion-store.mjs"),
      import("/platform/tests/fixtures/excel-learning-source.mjs"),
      import("/platform/offline/database.mjs"),
      import("/platform/learning-records/central-reconciliation.mjs")]);
    window.centralReconciliation={...store,...source,...database,...reconciliation};
  });
}

test("LR-05 actual central reconciliation resumes after quota/reopen and observes later old-shell writes without changing U8",async({page})=>{
  await load(page);
  const result=await page.evaluate(async()=>{
    const x=window.centralReconciliation,f=await x.fixture(),controller=new AbortController();
    const legacy=await x.openOwnedDatabase(x.scope.namespace);
    await legacy.put("study",f.row.key,f.row.data);
    await legacy.put("packs","retained-v1-pack",{marker:"complete old shell"});
    const open=()=>x.openLearningRecords({scope:x.scope,signal:controller.signal,assertActive:()=>true});
    const adapter=journal=>x.createCentralReconciler({journal,scope:x.scope,binding:f.binding,assertActive:()=>true,
      readRow:async key=>({key,data:await legacy.get("study",key)})});
    let journal=await open(),reconciler=adapter(journal);
    const first=await reconciler.reconcile({maxChunks:1,limit:2});
    journal.close();journal=await open();reconciler=adapter(journal);
    const original=IDBObjectStore.prototype.add;let links=0,failed=false;
    IDBObjectStore.prototype.add=function(...args){
      if(this.name==="links"&&++links===2)throw new DOMException("synthetic quota interruption","QuotaExceededError");
      return original.apply(this,args);
    };
    try{await reconciler.reconcile({maxChunks:1,limit:3});}catch(e){failed=e.name==="QuotaExceededError";}
    finally{IDBObjectStore.prototype.add=original;}
    const interrupted=await journal.readSource(first.sourceId),beforeResume=await journal.readPage();
    journal.close();journal=await open();reconciler=adapter(journal);
    const finished=await reconciler.reconcile({limit:2}),all=await journal.readPage(),collision=await journal.readIdentity(x.id(1));
    const source=await journal.readSource(finished.sourceId),sourceLinks=await journal.readLinks(finished.sourceId);
    const unchanged=JSON.stringify(await legacy.get("study",f.row.key))===JSON.stringify(f.row.data);
    const repeated=await reconciler.reconcile();
    await legacy.update("study",f.row.key,d=>{
      d.value=x.state([x.attempt(1),x.attempt(2),x.attempt(6)]);d.local_version++;return d;
    });
    const laterBefore=await legacy.get("study",f.row.key),later=await reconciler.reconcile(),after=await journal.readPage();
    const pending=await legacy.get("study",f.row.key),pack=await legacy.get("packs","retained-v1-pack");
    const values={first:first.cursor.ordinal,firstComplete:first.complete,failed,interrupted:interrupted.meta.cursor.ordinal,
      beforeResume:beforeResume.rows.length,finished:finished.status,counts:finished.counts,variants:all.rows.length,
      collision,paths:sourceLinks.rows.map(l=>l.path),originalUnknown:source.raw.includes('"evaluation_version":99'),
      unchanged,repeatedChunks:repeated.chunks,sameSource:repeated.sourceId===finished.sourceId,
      laterDifferent:later.sourceId!==finished.sourceId,laterVariants:after.rows.length,
      laterUnchanged:JSON.stringify(pending)===JSON.stringify(laterBefore),
      pendingUnchanged:JSON.stringify(pending.pending)===JSON.stringify(f.row.data.pending),pack};
    journal.close();legacy.close();return values;
  });
  expect(result).toMatchObject({first:2,firstComplete:false,failed:true,interrupted:2,beforeResume:2,
    finished:"complete-with-quarantine",counts:{new:5,duplicate:2,collision:1,quarantined:2,empty:0},variants:6,
    collision:{variantCount:2,collision:true},originalUnknown:true,unchanged:true,repeatedChunks:0,sameSource:true,
    laterDifferent:true,laterVariants:7,laterUnchanged:true,pendingUnchanged:true,pack:{marker:"complete old shell"}});
  expect(result.paths).toEqual([
    "/value/worksheet/attempts/0","/value/worksheet/attempts/1","/value/worksheet/attempts/2",
    "/pending/value/worksheet/attempts/0","/pending/value/worksheet/attempts/1","/base_value/worksheet/attempts/0",
    "/conflicts/0/value/worksheet/attempts/0","/history/0/value/worksheet/attempts/0",
    "/history/0/conflicts/0/value/worksheet/attempts/0","/history/0/conflicts/1/value"]);
});

test("LR-08 owner loss after durable source archive hides completion and leaves resumable records under the original owner",async({page})=>{
  await load(page);
  const result=await page.evaluate(async()=>{
    const x=window.centralReconciliation,f=await x.fixture(),a=new AbortController();let active=true;
    const journal=await x.openLearningRecords({scope:x.scope,signal:a.signal,assertActive:()=>active});
    let sourceId;
    const wrapped={...journal,captureLegacySource:async input=>{
      const meta=await journal.captureLegacySource(input);sourceId=meta.id;active=false;a.abort();return meta;
    }};
    const reconciler=x.createCentralReconciler({journal:wrapped,scope:x.scope,binding:f.binding,
      readRow:async()=>f.row,assertActive:()=>active});
    let blocked=false;try{await reconciler.reconcile();}catch(e){blocked=/inactive/.test(e.message);}
    journal.close();
    const b=new AbortController(),original=await x.openLearningRecords({scope:x.scope,signal:b.signal,assertActive:()=>true});
    const captured=await original.readSource(sourceId),before=await original.readPage();
    const other=await x.openLearningRecords({scope:x.other,signal:b.signal,assertActive:()=>true});
    const otherPage=await other.readPage(),otherSources=await other.listSources();
    let crossReadBlocked=false;try{await other.readSource(sourceId);}catch{crossReadBlocked=true;}
    const resumed=x.createCentralReconciler({journal:original,scope:x.scope,binding:f.binding,
      readRow:async()=>f.row,assertActive:()=>true});
    const done=await resumed.reconcile(),after=await original.readPage();original.close();other.close();
    return {blocked,capturedStatus:captured.meta.status,before:before.rows.length,other:otherPage.rows.length,
      otherSources:otherSources.rows.length,crossReadBlocked,done:done.complete,after:after.rows.length};
  });
  expect(result).toEqual({blocked:true,capturedStatus:"pending",before:0,other:0,otherSources:0,
    crossReadBlocked:true,done:true,after:6});
});
