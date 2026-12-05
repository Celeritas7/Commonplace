import {test,expect} from "@playwright/test";
import {routeCentralAssignedCandidate,CENTRAL_ASSIGNED_FIXTURE} from "../fixtures/excel-central-assigned-candidate.mjs";

async function open(page,query=""){
  await routeCentralAssignedCandidate(page);
  await page.goto(CENTRAL_ASSIGNED_FIXTURE+query);
  await expect(page.locator("#fixture-status")).toHaveText("Verified fictional assignment opened. Local journal review is ready.");
}
const formula=page=>page.getByLabel("Formula for B5",{exact:true});
const apply=page=>page.getByRole("button",{name:"Apply formula",exact:true});
const saveStatus=page=>page.locator("[data-journal-save-status]");
async function evidence(page){
  return page.evaluate(async()=>{
    const rows=[];let p=await central.host.readPage({limit:100,maxBytes:524288});
    for(;;){rows.push(...p.rows);if(p.complete)break;p=await central.host.readPage({after:p.next,upper:p.upper,limit:100,maxBytes:524288});}
    return rows.map(({sealed})=>({id:sealed.record.event_id,digest:sealed.digest,source:sealed.record.source_type,
      payload:sealed.record.payload??null,original:sealed.record.original??null}));
  });
}

test("R4-3 actual assigned form passes the old cap, pages complete retained history and reopens the saved assignment offline",async({page,context})=>{
  test.setTimeout(60000);
  await open(page,"?legacy=40");
  await expect(page.locator("[data-journal-history] > li")).toHaveCount(20);
  await expect(page.getByRole("button",{name:"Start guided SUM (reset worksheet)",exact:true})).toBeEnabled();
  const before=await page.evaluate(async()=>(await central.row()).value.worksheet.attempts);
  await formula(page).fill("=SUM(B2:B4)");await page.evaluate(()=>central.flush());
  for(let i=1;i<=3;i++){
    await apply(page).click();
    await expect.poll(()=>page.evaluate(()=>central.receipts.length)).toBe(i);
    await expect(saveStatus(page)).toHaveText("Saved on this device; cloud history not enabled.");
  }
  let rows=await evidence(page);
  expect(rows).toHaveLength(43);expect(new Set(rows.map(row=>row.id)).size).toBe(43);
  expect(rows.filter(row=>row.source==="native-formula").map(row=>row.payload.evidence.values)).toEqual(Array(3).fill(["12","8","5"]));
  expect(await page.evaluate(async()=>(await central.row()).value.worksheet.attempts)).toEqual(before);
  await page.getByRole("button",{name:"Next history page",exact:true}).click();
  await expect(page.locator("[data-journal-history] > li")).toHaveCount(20);
  await page.getByRole("button",{name:"Next history page",exact:true}).click();
  await expect(page.locator("[data-journal-history] > li")).toHaveCount(3);
  await expect(page.getByRole("button",{name:"Next history page",exact:true})).toBeDisabled();
  await page.getByRole("button",{name:"Previous history page",exact:true}).click();
  await expect(page.locator("[data-journal-history] > li")).toHaveCount(20);
  await page.evaluate(()=>central.prepareOffline());
  await context.setOffline(true);
  await page.evaluate(()=>central.reopenOffline());
  await expect(page.locator("#fixture-status")).toHaveText("Verified fictional saved assignment reopened offline.");
  await expect(page.getByLabel("B5 total",{exact:true})).toHaveText("25");
  rows=await evidence(page);expect(rows).toHaveLength(43);
  const old=await page.evaluate(async()=>{
    const {openOwnedDatabase}=await import("/platform/offline/database.mjs"),db=await openOwnedDatabase(central.scope.namespace);
    const row=await db.get("study",central.sourceKey);db.close();
    return {attempts:row.value.worksheet.attempts.length,format:row.value.version};
  });
  expect(old).toEqual({attempts:40,format:1});
});

test("R4-3 failed actual-controller commit retains one frozen retry while later edits make its draft bridge stale",async({page})=>{
  await open(page,"?legacy=2");
  await formula(page).fill("=SUM(B2:B4)");await page.evaluate(()=>central.flush());
  await page.evaluate(()=>{
    const add=IDBObjectStore.prototype.add;
    IDBObjectStore.prototype.add=function(...args){
      if(this.name==="variants"){
        IDBObjectStore.prototype.add=add;throw new DOMException("Injected local quota failure","QuotaExceededError");
      }
      return add.apply(this,args);
    };
  });
  await apply(page).click();
  await expect(saveStatus(page)).toContainText("Save not confirmed.");
  await expect(page.getByRole("button",{name:"Retry frozen submission",exact:true})).toBeVisible();
  expect((await evidence(page)).length).toBe(2);
  await page.getByLabel("B2, Used cameras",{exact:true}).fill("99");await page.evaluate(()=>central.flush());
  const downloadPromise=page.waitForEvent("download");
  await page.getByRole("button",{name:"Download unsaved submission",exact:true}).click();
  expect((await downloadPromise).suggestedFilename()).toBe("commonplace-unsaved-assigned-submission.json");
  await page.getByRole("button",{name:"Retry frozen submission",exact:true}).click();
  await expect(saveStatus(page)).toContainText("Attempt saved; worksheet draft needs review.");
  await expect(page.getByLabel("B2, Used cameras",{exact:true})).toHaveValue("99");
  const retry=await page.evaluate(async()=>({freezeCount:central.freezeCount,saveCalls:central.saveCandidates.length,
    same:central.saveCandidates[0]===central.saveCandidates[1],input:JSON.parse(central.frozenInputs[0]),
    receipt:central.receipts[0],row:await central.row()}));
  expect(retry.freezeCount).toBe(1);expect(retry.saveCalls).toBe(2);expect(retry.same).toBe(true);
  expect(retry.input.worksheet.values).toEqual(["12","8","5"]);
  expect(retry.row.value.worksheet.values).toEqual(["99","8","5"]);
  expect(retry.receipt.bridge.status).toBe("retained");
  let rows=await evidence(page);expect(rows).toHaveLength(3);
  expect(rows.at(-1).id).toBe(retry.input.legacyEntry.id);
  expect(rows.at(-1).payload.evidence.values).toEqual(["12","8","5"]);
  await apply(page).click();await expect.poll(()=>page.evaluate(()=>central.receipts.length)).toBe(2);
  rows=await evidence(page);expect(rows).toHaveLength(4);
  expect(rows.at(-1).id).not.toBe(rows.at(-2).id);
  expect(rows.at(-1).payload.evidence.values).toEqual(["99","8","5"]);
  await expect(apply(page)).toBeEnabled();await page.evaluate(()=>central.panels.refreshComparison());
  const retainedChoice=page.getByRole("button",{name:"Resume worksheet: Retained submitted worksheet",exact:true}).first();
  await expect(retainedChoice).toBeVisible();await retainedChoice.click();
  await expect(page.getByLabel("B2, Used cameras",{exact:true})).toHaveValue("12");
  expect(await page.evaluate(async()=>(await central.row()).value.worksheet.values)).toEqual(["12","8","5"]);
  rows=await evidence(page);expect(rows).toHaveLength(4);
  expect(rows.filter(row=>row.source==="native-formula").map(row=>row.payload.evidence.values)).toEqual([["12","8","5"],["99","8","5"]]);
});

test("R4-3 a failed v1 bridge reports the committed attempt and reopens without duplicating it",async({page})=>{
  await open(page);
  await formula(page).fill("=SUM(B2:B4)");await page.evaluate(()=>central.flush());
  await page.evaluate(()=>{
    const db=central.sample.db,update=db.update.bind(db);let blocked=true;
    db.update=async(name,...args)=>{
      if(name==="study"&&blocked){blocked=false;throw new DOMException("Injected U8 quota failure","QuotaExceededError");}
      return update(name,...args);
    };
  });
  await apply(page).click();
  await expect(saveStatus(page)).toContainText("Attempt saved; worksheet draft needs review.");
  expect((await evidence(page)).length).toBe(1);
  expect(await page.evaluate(()=>central.receipts[0].bridge.status)).toBe("pending");
  expect(await page.evaluate(async()=>(await central.row()).value.worksheet.applied)).toBe(false);
  await page.evaluate(()=>central.editorBeforeBridgeRetry=document.querySelector('[aria-label="Formula for B5"]'));
  await page.getByRole("button",{name:"Retry pending worksheet updates",exact:true}).click();
  await expect(page.locator("[data-bridge-status]")).toContainText("Worksheet updates applied: 1.");
  expect(await page.evaluate(()=>central.editorBeforeBridgeRetry===document.querySelector('[aria-label="Formula for B5"]'))).toBe(true);
  expect(await page.evaluate(async()=>(await central.row()).value.worksheet.applied)).toBe(true);
  await page.evaluate(()=>central.reopen());
  await expect(page.getByLabel("B5 total",{exact:true})).toHaveText("25");
  expect((await evidence(page)).length).toBe(1);
  expect(await page.evaluate(async()=>(await central.row()).value.worksheet.applied)).toBe(true);
});

test("R4-3 actual Ribbon formatting and clipboard submissions retain failed and passed criteria beyond forty",async({page})=>{
  await open(page,"?legacy=40");
  await page.getByRole("button",{name:"Start heading formatting (reset worksheet)",exact:true}).click();
  await page.evaluate(()=>central.flush());
  await page.getByRole("button",{name:"Submit formatting",exact:true}).click();
  await expect.poll(()=>page.evaluate(()=>central.receipts.length)).toBe(1);
  await expect(page.getByText("Last formatting submission: 1 / 4",{exact:true})).toBeVisible();
  await page.locator('[data-cell="A1"]').click();
  for(const name of ["Bold","Fill Color","Borders"])await page.getByRole("button",{name,exact:true}).click();
  await page.evaluate(()=>central.flush());
  await page.getByRole("button",{name:"Submit formatting",exact:true}).click();
  await expect.poll(()=>page.evaluate(()=>central.receipts.length)).toBe(2);
  await expect(page.getByText("Last formatting submission: 4 / 4",{exact:true})).toBeVisible();
  await page.getByRole("button",{name:"Start clipboard practice (reset worksheet)",exact:true}).click();
  await page.locator('[data-cell="B2"]').click();await page.getByRole("button",{name:"Copy",exact:true}).click();
  await page.locator('[data-cell="B3"]').click();await page.getByRole("button",{name:"Paste",exact:true}).click();
  await page.locator('[data-cell="B5"]').click();await formula(page).fill("=SUM(B2:B4)");
  await page.evaluate(()=>central.flush());await apply(page).click();
  await expect.poll(()=>page.evaluate(()=>central.receipts.length)).toBe(3);
  await expect(page.getByText("Last clipboard submission: 5 / 5",{exact:true})).toBeVisible();
  const rows=(await evidence(page)).filter(row=>row.source==="native-formula");
  expect(rows.map(row=>[row.payload.activity,row.payload.recorded_outcome.grade.score,row.payload.recorded_outcome.grade.max_score]))
    .toEqual([["independent-format-v1",1,4],["independent-format-v1",4,4],["independent-copy-v1",5,5]]);
  expect(rows[0].payload.evidence.tool_state).toEqual({bold:false,fill:false,border:false,copy_used:false});
  expect(rows[2].payload.evidence.tool_state.copy_used).toBe(true);
  expect(rows[2].payload.recorded_outcome.grade.criteria.at(-1)).toEqual({criterion_id:"observed-copy-paste",passed:true});
  expect(await page.evaluate(async()=>(await central.row()).value.worksheet.attempts.length)).toBe(40);
});

async function conflict(page){
  return page.evaluate(async()=>{
    const {appendCalculation}=await import("/Office_work/Excel_study/calculation-history.mjs"),
      {id,attempt,state}=await import("/platform/tests/fixtures/excel-learning-source.mjs");
    const submittedAt="2026-11-26T12:00:00.000Z",values=["12","12","5"],formula="=SUM(B2:B4)",
      empty={bold:false,fill:false,border:false,copy_used:false};
    const shared=attempt(201),left=appendCalculation([],values,formula,{id:id(202),submittedAt,activity:"independent-match-v1"})[0],
      right=appendCalculation([],values,formula,{id:id(203),submittedAt,activity:"independent-copy-v1",toolState:empty})[0],
      collision=appendCalculation([],["13","12","5"],formula,{id:id(202),submittedAt,activity:"independent-match-v1"})[0];
    const local=state([shared,left]),remote=state([shared,right,collision]);
    local.worksheet={...local.worksheet,values,practice_mode:"independent-match-v1",tool_state:{...empty,bold:true,fill:true}};
    remote.worksheet={...remote.worksheet,values,practice_mode:"independent-copy-v1",tool_state:empty};
    const pending={id:id(290),value:state([attempt(204)]),revision:"0",local_version:1};
    const row=await central.sample.db.update("study",central.sourceKey,current=>({...current,local_version:current.local_version+1,
      value:local,dirty:true,pending,conflicts:[{id:id(299),source:"cloud",revision:"1",value:remote}],history:[{value:state([attempt(205)]),conflicts:[]}]}));
    await central.host.reconcile();await central.panels.refreshComparison();
    return {pending,local:row.value,remote,ids:[shared.id,left.id,right.id,id(204),id(205)]};
  });
}

test("R4-3 conflict comparison separates worksheet choice from raw evidence, retains collisions and rejects a stale keyboard choice",async({page})=>{
  await page.setViewportSize({width:390,height:900});await open(page);
  const f=await conflict(page);
  const fields=page.locator("[data-comparison-fields]"),attempts=page.locator("[data-comparison-attempts]");
  await expect(fields).toContainText("Practice mode — different");
  await expect(fields).toContainText("Heading bold — different");
  await expect(fields).toContainText("Ribbon Copy B2 and Paste B3");
  await expect(fields).toContainText("1 identity collision(s), 2 collision variant(s)");
  await expect(attempts).toContainText("Original practice score: Not recorded");
  await expect(attempts).toContainText("Current practice review: 4/5");
  await expect(attempts).toContainText("observed-copy-paste — Used Ribbon Copy B2 and Paste B3: Review");
  await expect(attempts).toContainText("Identity collision");
  const choose=page.getByRole("button",{name:"Resume worksheet: Cloud saved version",exact:true});
  await page.evaluate(()=>central.sample.db.update("study",central.sourceKey,current=>({...current,local_version:current.local_version+1,
    value:{...current.value,worksheet:{...current.value.worksheet,tool_state:{...current.value.worksheet.tool_state,border:true}}}})));
  await choose.focus();await page.keyboard.press("Enter");
  await expect(page.locator("[data-comparison-status]")).toContainText("Refresh the comparison before choosing again.");
  expect(await page.evaluate(async()=>(await central.row()).conflicts.length)).toBe(1);
  await page.getByRole("button",{name:"Refresh conflict comparison",exact:true}).click();
  await expect(choose).toBeEnabled();await choose.focus();await page.keyboard.press("Enter");
  await expect.poll(()=>page.evaluate(async()=>(await central.row()).conflicts.length)).toBe(0);
  const resolved=await page.evaluate(()=>central.row());
  expect(resolved.value).toEqual(f.remote);expect(resolved.pending).toEqual(f.pending);
  const rows=await evidence(page);
  expect(new Set(rows.map(row=>row.id))).toEqual(new Set(f.ids));
  expect(rows.filter(row=>row.id===f.ids[1])).toHaveLength(2);
  await expect(page.locator("[data-comparison-status]")).toContainText("No worksheet conflict currently needs a choice.");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});

test("R4-3 revocation during a pending submission clears private evidence and cannot adopt it into another account",async({page,context})=>{
  await open(page,"?legacy=2");
  await formula(page).fill("=SUM(B2:B4)");await page.evaluate(()=>central.flush());
  await page.evaluate(()=>{central.hooks.beforeSave=()=>new Promise(resolve=>central.releaseSave=resolve);});
  await apply(page).click();await expect(saveStatus(page)).toHaveText("Saving frozen submission on this device…");
  await expect.poll(()=>page.evaluate(()=>typeof central.releaseSave)).toBe("function");
  await page.evaluate(async()=>{await central.session.deny();central.releaseSave();});
  await expect(page.locator("#central-editor")).toBeEmpty();await expect(page.locator("#central-records")).toBeEmpty();
  expect(await page.evaluate(()=>central.receipts.length)).toBe(0);
  const other=await context.newPage();await open(other,"?owner=b");
  expect(await evidence(other)).toEqual([]);
  const retained=await other.evaluate(async()=>{
    const {openLearningRecords}=await import("/platform/learning-records/companion-store.mjs"),controller=new AbortController(),
      scope={...central.scope,owner_id:"10000000-0000-4000-8000-000000000002"};
    const store=await openLearningRecords({scope,signal:controller.signal,assertActive:()=>true});
    const page=await store.readVerifiedPage();store.close();return page.rows.length;
  });
  expect(retained).toBe(2);
});

test("R4-3 revoked material blocks a later journal read and removes previously rendered private evidence",async({page})=>{
  await open(page,"?legacy=2");
  await expect(page.locator("[data-journal-history] > li")).toHaveCount(2);
  await page.evaluate(()=>central.sample.state.allowed.delete(central.binding.material.id));
  await page.getByRole("button",{name:"Refresh retained history",exact:true}).click();
  await expect(page.locator("#central-editor")).toBeEmpty();await expect(page.locator("#central-records")).toBeEmpty();
  await expect(page.locator("#fixture-status")).toHaveText("Account view closed. Reopen an authorized account to continue.");
});

test("R4-3 host checks offline expiry even before a suspended session timer fires",async({page,context})=>{
  await open(page,"?legacy=2");await page.evaluate(()=>central.prepareOffline());
  await context.setOffline(true);await page.evaluate(()=>central.reopenOffline());
  const result=await page.evaluate(async()=>{
    const now=Date.now;Date.now=()=>now()+8*86400000;
    try{await central.host.readPage();return {rejected:false};}
    catch(error){return {rejected:true,message:error.message,aborted:central.host.signal.aborted};}
    finally{Date.now=now;}
  });
  expect(result.rejected).toBe(true);expect(result.aborted).toBe(true);
  expect(result.message).toMatch(/access changed|closed|expired/i);
  await expect(page.locator("#central-editor")).toBeEmpty();await expect(page.locator("#central-records")).toBeEmpty();
});

test("R4-3 owner-wide pages never expose another assigned material's evidence or its counts",async({page})=>{
  await open(page,"?legacy=2");
  const result=await page.evaluate(async()=>{
    const {openCentralAssignedJournal}=await import("/platform/learning-records/central-assigned-host.mjs"),
      {appendCalculation}=await import("/Office_work/Excel_study/calculation-history.mjs"),
      {openLearningRecords}=await import("/platform/learning-records/companion-store.mjs");
    const foreignId="20000000-0000-4000-8000-000000000099",copy=structuredClone(central.sample.state.items.get(central.binding.material.id));
    copy.id=foreignId;copy.payload.title="A separate protected assignment";
    central.sample.state.items.set(foreignId,copy);central.sample.state.allowed.add(foreignId);
    const other=await openCentralAssignedJournal({context:central.context,session:central.session,store:central.accountStore,
      namespace:central.scope.namespace,db:central.sample.db,materialId:foreignId});
    const values=["991","992","993"],formula="=SUM(B2:B4)",
      entry=appendCalculation([],values,formula,{id:crypto.randomUUID(),submittedAt:new Date().toISOString()})[0];
    const frozen=await other.submission.freeze({worksheet:{...other.state.worksheet,values,formula,applied:true},legacyEntry:entry});
    await other.submission.save(frozen);other.close();
    const visible=await central.host.readPage({limit:100}),empty=await central.host.readPage({after:2,upper:visible.upper});
    const controller=new AbortController(),store=await openLearningRecords({scope:central.scope,signal:controller.signal,assertActive:()=>true});
    const all=await store.readVerifiedPage();store.close();await central.panels.refreshHistory();
    return {foreignId,foreignEvent:entry.id,stored:all.rows.length,visible:visible.rows.length,
      serialized:JSON.stringify(visible.rows),empty:empty.rows.length,emptyBytes:empty.bytes};
  });
  expect(result.stored).toBe(3);expect(result.visible).toBe(2);expect(result.empty).toBe(0);
  expect(result.serialized).not.toContain(result.foreignId);expect(result.serialized).not.toContain(result.foreignEvent);
  await expect(page.locator("[data-journal-history] > li")).toHaveCount(2);
  await expect(page.locator("[data-journal-history]")).not.toContainText("991");
  await expect(page.locator("[data-journal-history-status]")).not.toContainText("sequence");
});

test("R4-3 unsupported current legacy evidence is archived before the strict editor refuses it",async({page})=>{
  await open(page,"?legacy=2");
  const result=await page.evaluate(async()=>{
    const {attempt}=await import("/platform/tests/fixtures/excel-learning-source.mjs"),
      {openLearningRecords}=await import("/platform/learning-records/companion-store.mjs");
    await central.sample.db.update("study",central.sourceKey,current=>({...current,
      value:{...current.value,worksheet:{...current.value.worksheet,attempts:[...current.value.worksheet.attempts,
        {...attempt(999),evaluation_version:99}]}}}));
    const before=JSON.stringify(await central.row());let message;
    try{await central.reopen();}catch(error){message=error.message;}
    const unchanged=JSON.stringify(await central.row())===before,controller=new AbortController(),
      store=await openLearningRecords({scope:central.scope,signal:controller.signal,assertActive:()=>true});
    const sources=await store.listSources(),matches=[];
    for(const meta of sources.rows){const source=await store.readSource(meta.id);
      if(source.raw.includes('"evaluation_version":99'))matches.push({status:source.meta.status,counts:source.meta.counts,
        rawRetained:JSON.parse(source.raw).data.value.worksheet.attempts.at(-1).evaluation_version===99});}
    const retained=await store.readVerifiedPage();store.close();
    return {message,unchanged,matches,retained:retained.rows.length};
  });
  expect(result.message).toMatch(/history could not be restored|invalid/i);expect(result.unchanged).toBe(true);
  expect(result.matches).toHaveLength(1);
  expect(result.matches[0]).toMatchObject({status:"complete-with-quarantine",counts:{quarantined:1},rawRetained:true});
  expect(result.retained).toBe(2);
  await expect(page.locator("#central-editor")).toBeEmpty();await expect(page.locator("#central-records")).toBeEmpty();
});

test("R4-3 a queued obsolete edit cannot overwrite an async worksheet choice and a later render error keeps the durable outcome truthful",async({page})=>{
  await open(page);const f=await conflict(page);
  await page.evaluate(()=>{
    central.sample.state.hooks.cp_read_material=()=>{
      delete central.sample.state.hooks.cp_read_material;
      return new Promise(resolve=>central.releaseResolution=resolve);
    };
  });
  await page.getByRole("button",{name:"Resume worksheet: Cloud saved version",exact:true}).click();
  await expect.poll(()=>page.evaluate(()=>typeof central.releaseResolution)).toBe("function");
  await expect(formula(page)).toBeDisabled();
  await expect(page.getByRole("button",{name:"Reset worksheet",exact:true})).toBeDisabled();
  await page.evaluate(()=>{
    central.queuedObsoleteEdit=central.host.saveDraft({...central.currentDraft,values:["77","8","5"]})
      .then(()=>({applied:true}),error=>({applied:false,code:error.code}));
    central.releaseResolution();
  });
  expect(await page.evaluate(()=>central.queuedObsoleteEdit)).toEqual({applied:false,code:"CENTRAL_DRAFT_CONFLICT"});
  let row=await page.evaluate(()=>central.row());
  expect(row.value).toEqual(f.remote);
  expect(row.conflicts.some(item=>item.source==="tab"&&item.value.worksheet.values[0]==="77")).toBe(true);
  await expect(formula(page)).toBeEnabled();
  await page.evaluate(async()=>{await central.panels.refreshComparison();central.hooks.beforeRemount=()=>{throw Error("Injected post-commit editor error");};});
  await page.getByRole("button",{name:"Resume worksheet: Another tab on this device",exact:true}).click();
  await expect(page.locator("[data-comparison-status]")).toContainText("Worksheet choice saved. The editor could not be refreshed");
  await expect(page.locator("[data-comparison-status]")).not.toContainText("was not applied");
  row=await page.evaluate(()=>central.row());expect(row.value.worksheet.values).toEqual(["77","8","5"]);
  await expect(formula(page)).toBeDisabled();
});

test("R4-3 a frozen unconfirmed submission blocks worksheet replacement until its explicit discard",async({page})=>{
  await open(page,"?legacy=2");await formula(page).fill("=SUM(B2:B4)");await page.evaluate(()=>central.flush());
  await page.evaluate(()=>{
    const add=IDBObjectStore.prototype.add;
    IDBObjectStore.prototype.add=function(...args){if(this.name==="variants"){
      IDBObjectStore.prototype.add=add;throw new DOMException("Injected pre-commit failure","QuotaExceededError");}
      return add.apply(this,args);};
  });
  await apply(page).click();await expect(saveStatus(page)).toContainText("Save not confirmed.");
  const frozenId=await page.evaluate(()=>JSON.parse(central.frozenInputs[0]).legacyEntry.id);
  const f=await conflict(page),choose=page.getByRole("button",{name:"Resume worksheet: Cloud saved version",exact:true});
  await choose.click();
  await expect(page.locator("[data-comparison-status]")).toHaveText("Finish saving or explicitly discard the frozen submission before choosing a worksheet.");
  expect(await page.evaluate(()=>central.hasPending())).toBe(true);
  expect(await page.evaluate(async()=>(await central.row()).conflicts.length)).toBe(1);
  await page.getByRole("button",{name:"Discard unsaved submission",exact:true}).click();
  expect(await page.evaluate(()=>central.hasPending())).toBe(false);
  await choose.click();await expect.poll(()=>page.evaluate(async()=>(await central.row()).conflicts.length)).toBe(0);
  expect(await page.evaluate(async()=>(await central.row()).value)).toEqual(f.remote);
  expect((await evidence(page)).some(row=>row.id===frozenId)).toBe(false);
});

test("R4-3 lost acknowledgement retries the same durable event and keeps submission controls locked through post-save refresh",async({page})=>{
  await open(page);await formula(page).fill("=SUM(B2:B4)");await page.evaluate(()=>central.flush());
  await page.evaluate(()=>{central.hooks.afterSave=()=>{delete central.hooks.afterSave;throw Error("Injected lost acknowledgement after commit");};});
  await apply(page).click();await expect(saveStatus(page)).toContainText("Save not confirmed.");
  expect(await page.evaluate(()=>central.receipts.length)).toBe(0);expect(await evidence(page)).toHaveLength(1);
  await page.getByLabel("B2, Used cameras",{exact:true}).fill("99");await page.evaluate(()=>central.flush());
  await page.evaluate(()=>{central.hooks.beforeSavedRefresh=()=>{
    delete central.hooks.beforeSavedRefresh;return new Promise(resolve=>central.releaseSavedRefresh=resolve);
  };});
  await page.getByRole("button",{name:"Retry frozen submission",exact:true}).click();
  await expect.poll(()=>page.evaluate(()=>typeof central.releaseSavedRefresh)).toBe("function");
  expect(await page.evaluate(()=>central.receipts.length)).toBe(1);expect(await page.evaluate(()=>central.hasPending())).toBe(true);
  await expect(apply(page)).toBeDisabled();
  await expect(page.getByRole("button",{name:"Start heading formatting (reset worksheet)",exact:true})).toBeDisabled();
  expect(await page.evaluate(()=>central.freezeCount)).toBe(1);
  expect(await page.evaluate(()=>central.saveCandidates[0]===central.saveCandidates[1])).toBe(true);
  await page.evaluate(()=>central.releaseSavedRefresh());await expect(apply(page)).toBeEnabled();
  expect(await page.evaluate(()=>central.hasPending())).toBe(false);
  expect(await page.evaluate(async()=>(await central.row()).value.worksheet.values)).toEqual(["99","8","5"]);
  expect(await evidence(page)).toHaveLength(1);
  await apply(page).click();await expect.poll(()=>page.evaluate(()=>central.receipts.length)).toBe(2);
  expect(await evidence(page)).toHaveLength(2);
});

test("R4-3 stale asynchronous read failures cannot erase a newer history or conflict comparison",async({page})=>{
  await open(page,"?legacy=2");await conflict(page);
  await page.evaluate(()=>{
    central.hooks.afterHistoryRead=()=>{delete central.hooks.afterHistoryRead;return new Promise((resolve,reject)=>central.rejectOldHistory=()=>reject(Error("Older read failed")));};
    central.oldHistoryRead=central.panels.refreshHistory();
  });
  await expect.poll(()=>page.evaluate(()=>typeof central.rejectOldHistory)).toBe("function");
  await page.evaluate(()=>central.panels.refreshHistory());
  const history=await page.locator("[data-journal-history]").textContent();
  await page.evaluate(async()=>{central.rejectOldHistory();await central.oldHistoryRead;});
  await expect(page.locator("[data-journal-history]")).toHaveText(history);
  await expect(page.locator("[data-journal-history-status]")).not.toContainText("could not be displayed");
  await page.evaluate(()=>{
    central.hooks.afterComparisonRead=()=>{delete central.hooks.afterComparisonRead;return new Promise((resolve,reject)=>central.rejectOldComparison=()=>reject(Error("Older comparison failed")));};
    central.oldComparison=central.panels.refreshComparison();
  });
  await expect.poll(()=>page.evaluate(()=>typeof central.rejectOldComparison)).toBe("function");
  await page.evaluate(()=>central.panels.refreshComparison());
  const comparison=await page.locator("[data-comparison-fields]").textContent();
  await page.evaluate(async()=>{central.rejectOldComparison();await central.oldComparison;});
  await expect(page.locator("[data-comparison-fields]")).toHaveText(comparison);
  await expect(page.locator("[data-comparison-status]")).not.toContainText("could not be displayed");
});

test("R4-3 bounded source reconciliation stays visibly incomplete until refreshed and labels retained unsupported evidence",async({page})=>{
  await open(page,"?legacy=40");
  await page.evaluate(async()=>{
    const {attempt,state}=await import("/platform/tests/fixtures/excel-learning-source.mjs");
    const history=Array.from({length:20},(_,part)=>({value:state(Array.from({length:40},(_,i)=>attempt(1000+part*40+i))),conflicts:[]}));
    history.push({value:state([{...attempt(9000),evaluation_version:99}]),conflicts:[]});
    await central.sample.db.update("study",central.sourceKey,current=>({...current,history}));
    await central.reopen();
  });
  await expect(page.locator("[data-journal-history-status]")).toContainText("Legacy source reconciliation is still pending; Refresh retained history continues it.");
  await page.getByRole("button",{name:"Next history page",exact:true}).click();
  await expect(page.locator("[data-journal-history-status]")).toContainText("Legacy source reconciliation is still pending");
  await page.getByRole("button",{name:"Refresh retained history",exact:true}).click();
  await expect(page.locator("[data-journal-history-status]")).not.toContainText("still pending");
  await expect(page.locator("[data-journal-history-status]")).toContainText("1 original source item(s) are retained for recovery review; they are not counted as failed attempts.");
});
