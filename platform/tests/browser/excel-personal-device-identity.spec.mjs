import {test,expect} from "@playwright/test";
import {readFile} from "node:fs/promises";
import {buildPersonalStudyRelease} from "../../excel-release/build.mjs";
import {servePersonalStudyRelease} from "../fixtures/excel-personal-release-server.mjs";

const APP="/Office_work/Excel_study/";
async function installation(page){
  return page.evaluate(async()=>{
    const {openPersonalInstallation}=await import("/platform/learning-records/personal-device-runtime.mjs");
    return openPersonalInstallation();
  });
}

test("R4-2L concurrent first tabs share one device identity without adopting review or legacy history",async({page,context})=>{
  await page.goto(APP+"index.html");
  const original=await page.evaluate(async()=>{
    const {openReviewInstallation}=await import("/platform/learning-records/personal-review-files.mjs");
    const scope=await openReviewInstallation();
    const legacy='{"read":["cells","sum"],"tasks":["sum"]}';
    localStorage.setItem("commonplace_excel_preview_v1",legacy);
    return {scope,legacy};
  });
  const other=await context.newPage();await other.goto(APP+"index.html");
  const many=async p=>p.evaluate(async()=>{
    const {openPersonalInstallation}=await import("/platform/learning-records/personal-device-runtime.mjs");
    return Promise.all(Array.from({length:10},()=>openPersonalInstallation()));
  });
  const scopes=(await Promise.all([many(page),many(other)])).flat();
  expect(new Set(scopes.map(scope=>scope.installation_id)).size).toBe(1);
  expect(scopes[0].installation_id).not.toBe(original.scope.installation_id);
  await other.close();await page.reload();expect(await installation(page)).toEqual(scopes[0]);
  const saved=await page.evaluate(async()=>{
    const {openReviewInstallation}=await import("/platform/learning-records/personal-review-files.mjs");
    const {openPersonalInstallation}=await import("/platform/learning-records/personal-device-runtime.mjs");
    const {openLearningRecords}=await import("/platform/learning-records/companion-store.mjs");
    const scope=await openPersonalInstallation(),journal=await openLearningRecords({scope,signal:new AbortController().signal,assertActive:()=>true});
    try{return {review:await openReviewInstallation(),legacy:localStorage.getItem("commonplace_excel_preview_v1"),upper:(await journal.readPage()).upper,resume:await journal.readStudyCheckpoint("resume")};}
    finally{journal.close();}
  });
  expect(saved).toEqual({review:original.scope,legacy:original.legacy,upper:0,resume:null});
});

test("R4-2L corrupt device identity refuses reopen and retains the original journal and identity row",async({page})=>{
  await page.goto(APP+"index.html");
  const result=await page.evaluate(async()=>{
    const {openPersonalInstallation,PERSONAL_IDENTITY_DB,PERSONAL_IDENTITY_KEY}=await import("/platform/learning-records/personal-device-runtime.mjs");
    const {openLearningRecords}=await import("/platform/learning-records/companion-store.mjs");
    const {createPersonalFactAdapter}=await import("/platform/learning-records/personal-progress-facts.mjs");
    const scope=await openPersonalInstallation(),journal=await openLearningRecords({scope,signal:new AbortController().signal,assertActive:()=>true});
    const fact=await createPersonalFactAdapter({scope}).reading({lesson:"sum",scenario:"general-office",marked:true,heads:[]});
    await journal.retainTypedEvent(fact);journal.close();
    const db=await new Promise((resolve,reject)=>{const r=indexedDB.open(PERSONAL_IDENTITY_DB,1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
    const corrupt={key:PERSONAL_IDENTITY_KEY,schemaVersion:1,installation_id:"invalid-device-identity"};
    await new Promise((resolve,reject)=>{const tx=db.transaction("installation","readwrite");tx.objectStore("installation").put(corrupt);tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);});
    const errors=[];
    for(let i=0;i<2;i++)try{await openPersonalInstallation();errors.push(null);}catch(e){errors.push(e.message);}
    const retained=await new Promise((resolve,reject)=>{const r=db.transaction("installation").objectStore("installation").get(PERSONAL_IDENTITY_KEY);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
    db.close();
    const original=await openLearningRecords({scope,signal:new AbortController().signal,assertActive:()=>true});
    try{return {errors,retained,corrupt,records:(await original.readVerifiedPage()).rows.map(row=>row.sealed.digest),digest:fact.digest};}
    finally{original.close();}
  });
  expect(result.errors).toHaveLength(2);expect(result.errors.every(error=>error?.includes("identity is invalid"))).toBe(true);
  expect(result.retained).toEqual(result.corrupt);expect(result.records).toEqual([result.digest]);
});

test("R4-2L the source dashboard cannot create a device installation outside the generated app",async({page})=>{
  await page.goto("/platform/learning-records/personal-study-home.html");
  await expect(page.locator("#fatal")).toContainText("only in the generated Excel Study package");
  await expect(page.locator("#workspace")).toBeHidden();
  const names=await page.evaluate(async()=>(await indexedDB.databases()).map(db=>db.name));
  expect(names).not.toContain("commonplace-excel-personal-study-installation");
});

test("R4-2L persisted page lifecycle retains frozen retries, unsaved editors and prepared backup links",async({page})=>{
  test.setTimeout(60000);
  const host=await servePersonalStudyRelease(await buildPersonalStudyRelease());host.select("candidate");
  const persisted=()=>page.evaluate(()=>{
    // Playwright disables real BFCache by default. Exercise its documented
    // persisted lifecycle deterministically without discarding the live DOM.
    window.dispatchEvent(new PageTransitionEvent("pagehide",{persisted:true}));
    window.dispatchEvent(new PageTransitionEvent("pageshow",{persisted:true}));
  });
  try{
    await page.goto(host.root+"Section_2_Study.html");
    await expect(page.locator("#r4-review-status")).toContainText("Study records ready on this device.");
    await page.getByRole("tab",{name:"Practice",exact:true}).click();
    await page.locator("#f1-independent").click();await page.locator("#f1-formula").fill("=SUM(B2:B4)");
    await page.evaluate(()=>{
      const original=IDBDatabase.prototype.transaction;
      window.restoreIdentityTestStorage=()=>{IDBDatabase.prototype.transaction=original;};
      IDBDatabase.prototype.transaction=function(stores,mode,...rest){
        if(this.name.startsWith("commonplace-lr:")&&mode==="readwrite")throw Error("Simulated storage interruption");
        return original.call(this,stores,mode,...rest);
      };
    });
    await page.locator("#f1-submit").click();
    await expect(page.locator("#r4-review-status")).toContainText("Save unconfirmed");
    const downloadPromise=page.waitForEvent("download");await page.locator("#r4-review-export").click();
    const pending=JSON.parse(await readFile(await (await downloadPromise).path(),"utf8")).event;
    const pendingStatus=await page.locator("#r4-review-status").textContent();
    await page.locator("#f1-formula").fill("=MAX(B2:B4)");
    await persisted();
    await expect(page.locator("#r4-review-status")).toHaveText(pendingStatus);
    await expect(page.locator("#f1-formula")).toHaveValue("=MAX(B2:B4)");
    await expect(page.locator("#r4-review-retry")).toBeEnabled();
    await page.evaluate(()=>window.restoreIdentityTestStorage());await page.locator("#r4-review-retry").click();
    await expect(page.locator("#r4-review-status")).toContainText("Saved on this device");
    const retained=await page.evaluate(async()=>{
      const {openPersonalInstallation}=await import("/platform/learning-records/personal-device-runtime.mjs");
      const {openLearningRecords}=await import("/platform/learning-records/companion-store.mjs");
      const scope=await openPersonalInstallation(),journal=await openLearningRecords({scope,signal:new AbortController().signal,assertActive:()=>true});
      try{return (await journal.readVerifiedPage()).rows.map(row=>row.sealed);}finally{journal.close();}
    });
    expect(retained).toEqual([pending]);
    await expect(page.locator("#f1-formula")).toHaveValue("=MAX(B2:B4)");

    await page.goto(host.root+"Section_5_Study.html");
    await expect(page.locator("#r4-curriculum-status")).toContainText("Study records ready on this device.");
    await page.getByRole("tab",{name:"Practice",exact:true}).click();
    await page.locator("#f4a-D2").fill('=IF(B2>=C2,"Later","Pending")');
    await persisted();await expect(page.locator("#r4-curriculum-save-draft")).toBeEnabled();
    await expect(page.locator("#f4a-D2")).toHaveValue('=IF(B2>=C2,"Later","Pending")');
    await page.locator("#r4-curriculum-save-draft").click();
    await expect(page.locator("#r4-curriculum-status")).toContainText("worksheet and resume saved");

    await page.goto(host.root+"personal-study.html");
    await expect(page.locator("#workspace")).toBeVisible();await page.locator("#backup").click();
    await expect(page.locator("#backup-status")).toContainText("Backup files prepared");
    const links=await page.locator("#downloads a").evaluateAll(nodes=>nodes.map(node=>node.href));
    expect(links.length).toBeGreaterThan(1);
    await persisted();await expect(page.locator("#refresh")).toBeEnabled();
    expect(await page.locator("#downloads a").evaluateAll(nodes=>nodes.map(node=>node.href))).toEqual(links);
    expect(await page.evaluate(async urls=>Promise.all(urls.map(async url=>(await fetch(url)).ok)),links)).toEqual(links.map(()=>true));
    await page.locator("#refresh").click();await expect(page.locator("#counts")).toContainText("1 independent attempts");
  }finally{await host.stop();}
});

test("R4-2L F1/F2 delayed draft reads retain edits, selection changes and withdrawn consent",async({page})=>{
  test.setTimeout(60000);
  const host=await servePersonalStudyRelease(await buildPersonalStudyRelease());host.select("candidate");
  async function holdNextCheckpointRead(){
    await page.evaluate(()=>{
      const original=IDBDatabase.prototype.transaction;
      const complete=Object.getOwnPropertyDescriptor(IDBTransaction.prototype,"oncomplete");
      let held=false;window.checkpointReadWaiting=false;
      IDBDatabase.prototype.transaction=function(stores,mode,...rest){
        const transaction=original.call(this,stores,mode,...rest);
        const names=typeof stores==="string"?[stores]:Array.from(stores);
        if(!held&&this.name.startsWith("commonplace-lr:")&&mode==="readonly"&&names.includes("studyCheckpoints")){
          held=true;
          Object.defineProperty(transaction,"oncomplete",{configurable:true,set(handler){
            complete.set.call(transaction,event=>{
              window.checkpointReadWaiting=true;
              window.releaseCheckpointRead=()=>{
                IDBDatabase.prototype.transaction=original;window.checkpointReadWaiting=false;handler.call(transaction,event);
              };
            });
          }});
        }
        return transaction;
      };
    });
  }
  async function begin(action){
    await page.locator("#r4-review-confirm-load").check();await holdNextCheckpointRead();
    await page.locator("#r4-review-"+action).click();
    await expect.poll(()=>page.evaluate(()=>window.checkpointReadWaiting)).toBe(true);
  }
  async function release(){
    await page.evaluate(()=>window.releaseCheckpointRead());
    await expect(page.locator("#r4-review-status")).toContainText("Current inputs retained");
  }
  try{
    for(const [file,input,saved,changed] of [["Section_2_Study.html","#f1-formula","=SUM(B2:B4)","=MAX(B2:B4)"],
      ["Section_3_Study.html","#f2-source-formula","=B2*C2","=B2+C2"]]){
      await page.goto(host.root+file);await expect(page.locator("#r4-review-status")).toContainText("Study records ready on this device.");
      await page.getByRole("tab",{name:"Practice",exact:true}).click();await page.locator(input).fill(saved);
      await page.locator("#r4-review-save-draft").click();await expect(page.locator("#r4-review-status")).toContainText("Worksheet and resume saved");
      await begin("load");await page.locator(input).fill(changed);await release();
      await expect(page.locator(input)).toHaveValue(changed);
      // Resume has its own first read. Consent withdrawn during that read must
      // still be rejected after any subsequent read, before resetting inputs.
      await begin("resume");await page.locator("#r4-review-confirm-load").uncheck();
      await page.evaluate(()=>window.releaseCheckpointRead());
      await expect(page.locator("#r4-review-status")).toContainText(/Confirm replacement|Current inputs retained/);
      await expect(page.locator(input)).toHaveValue(changed);
      await expect(page.locator("#r4-review-confirm-load")).not.toBeChecked();
      // The selection itself is included in the same signature.
      await begin("resume");await page.getByRole("tab",{name:"Quiz",exact:true}).click();await release();
      await expect(page.getByRole("tab",{name:"Quiz",exact:true})).toHaveAttribute("aria-selected","true");
      await expect(page.locator(input)).toHaveValue(changed);
      await expect(page.locator("#r4-review-progress")).toContainText("Independent attempts: 0");
    }
  }finally{await host.stop();}
});
