import {test,expect} from "@playwright/test";
const URL="/platform/tests/fixtures/excel-personal-f1-review.html";
const button=(p,name)=>p.getByRole("button",{name,exact:true});
const formula=p=>p.getByLabel("Formula for B5",{exact:true});
const save=p=>p.locator("#save-status");
const counts=p=>p.locator("#counts");
async function open(page){
  await page.goto(URL);
  await expect(page.locator("#workspace")).toBeVisible();
  await expect(page.locator("#fatal")).toBeHidden();
}
async function submit(page,text){
  await formula(page).fill(text);await button(page,"Submit task").click();
  await expect(save(page)).toContainText("Saved on this device");
  await expect(button(page,"Submit task")).toBeEnabled();
}
test("R4-2A actual learner workflow retains independent pass, failed retry, quiz and reading across reload",async({page,context})=>{
  await open(page);
  const installation=await page.locator("#scope").textContent();
  await formula(page).fill("=SUM(B2:B4)");
  await button(page,"Preview calculation").click();
  await expect(page.locator("#calculation")).toContainText("Preview only: 25");
  await expect(counts(page)).toContainText("Saved guided tasks: 0");
  await context.setOffline(true);
  // The loaded local review can save without networking. Cold offline
  // reopen of a released PWA is deliberately not claimed here.
  await submit(page,"=SUM(B2:B4)");
  await page.getByLabel("Study mode").selectOption("independent");
  await submit(page,"=SUM(B2:B4)");
  await submit(page,"=COUNT(B2:B4)");
  await expect(page.locator("#progress")).toHaveAttribute("value","1");
  await expect(page.locator("#skills")).toContainText("SUM — Passed · latest 2/3");
  await page.locator("#choices input").nth(0).check();
  await expect(counts(page)).toContainText("Quiz attempts: 0");
  await button(page,"Submit quiz").click();
  await expect(counts(page)).toContainText("Quiz attempts: 1");
  await button(page,"Mark as studied").click();
  await expect(page.locator("#reading-status")).toContainText("Reading: marked");
  await button(page,"Mark as not studied").click();
  await expect(page.locator("#reading-status")).toContainText("Reading: unmarked");
  await context.setOffline(false);
  await page.reload();
  await expect(page.locator("#workspace")).toBeVisible();
  await expect(page.locator("#scope")).toHaveText(installation);
  await expect(counts(page)).toHaveText("Saved guided tasks: 1 · Independent attempts: 2 · Quiz attempts: 1");
  await expect(page.locator("#progress")).toHaveAttribute("value","1");
  await expect(page.locator("#reading-status")).toContainText("Reading: unmarked");
  await expect(page.locator("#quiz-feedback")).toHaveText("Latest saved quiz: 1/1");
  await page.getByLabel("Professional context").selectOption("jp-ph-trade");
  await expect(page.locator("#progress")).toHaveAttribute("value","0");
  await expect(counts(page)).toContainText("Independent attempts: 2");
  await expect(page.locator("#history li")).toHaveCount(4);
});

test("R4-2A real IndexedDB save failure preserves earlier work and retries the same frozen event",async({page})=>{
  await open(page);await submit(page,"=SUM(B2:B4)");
  await page.evaluate(()=>{
    const add=IDBObjectStore.prototype.add;
    window.restoreAdd=()=>{IDBObjectStore.prototype.add=add;};
    IDBObjectStore.prototype.add=function(...args){
      if(this.name==="variants"){
        window.failedEvent=args[0].sealed;
        throw new DOMException("fixture quota failure","QuotaExceededError");
      }
      return add.apply(this,args);
    };
  });
  await formula(page).fill("=COUNT(B2:B4)");await button(page,"Submit task").click();
  await expect(save(page)).toContainText("Save not confirmed");
  await expect(button(page,"Retry same submission")).toBeVisible();
  await expect(formula(page)).toBeDisabled();
  await expect(counts(page)).toContainText("Saved guided tasks: 1");
  const failed=await page.evaluate(()=>window.failedEvent);
  await page.evaluate(()=>window.restoreAdd());
  await button(page,"Retry same submission").click();
  await expect(save(page)).toContainText("Saved on this device");
  await expect(counts(page)).toContainText("Saved guided tasks: 2");
  const result=await page.evaluate(async()=>{
    const files=await import("/platform/learning-records/personal-review-files.mjs");
    const store=await import("/platform/learning-records/companion-store.mjs");
    const scope=await files.openReviewInstallation(),signal=new AbortController().signal;
    const s=await store.openLearningRecords({scope,signal,assertActive:()=>true});
    const page=await s.readVerifiedPage();s.close();return page.rows.map(x=>x.sealed);
  });
  expect(result).toHaveLength(2);
  expect(result[1]).toEqual(failed);
  await page.reload();await expect(counts(page)).toContainText("Saved guided tasks: 2");
});

test("R4-2A two tabs refuse a stale reading decision and share a single local installation",async({page,context})=>{
  await open(page);
  const second=await context.newPage();await open(second);
  expect(await second.locator("#scope").textContent()).toEqual(await page.locator("#scope").textContent());
  await button(page,"Mark as studied").click();
  await expect(page.locator("#reading-status")).toContainText("Reading: marked");
  await button(second,"Mark as not studied").click();
  await expect(save(second)).toContainText("Reading history changed");
  await expect(button(second,"Retry same submission")).toBeVisible();
  await expect(button(second,"Mark as studied")).toBeDisabled();
  await button(page,"Refresh saved history").click();
  await expect(page.locator("#reading-status")).toContainText("Reading: marked");
  await expect(page.locator("#coverage")).toContainText("checkpoint 1.");
  await second.close();
});

test("R4-2A backup controls round trip the exact saved history without adding restored attempts to the current journal",async({page})=>{
  test.setTimeout(60000);
  await open(page);await submit(page,"=SUM(B2:B4)");
  await page.locator("#choices input").nth(0).check();await button(page,"Submit quiz").click();
  await expect(counts(page)).toContainText("Quiz attempts: 1");
  await button(page,"Prepare backup files").click();
  await expect(page.locator("#backup-status")).toContainText("Backup files prepared");
  const files=await page.locator("#downloads a").evaluateAll(async links=>Promise.all(links.map(async a=>({
    name:a.download,text:await (await fetch(a.href)).text()
  }))));
  expect(files.length).toBeGreaterThanOrEqual(2);
  const manifest=files.find(f=>f.name.endsWith(".manifest.json"));
  await page.locator("#backup-files").setInputFiles([{name:manifest.name,mimeType:"application/json",buffer:Buffer.from(manifest.text)}]);
  await expect(button(page,"Recover selected backup in isolation")).toBeEnabled();
  await button(page,"Recover selected backup in isolation").click();
  await expect(page.locator("#restore-status")).toContainText("Recovery incomplete");
  await page.locator("#backup-files").setInputFiles(files.map(f=>({name:f.name,mimeType:"application/json",buffer:Buffer.from(f.text)})));
  await expect(button(page,"Recover selected backup in isolation")).toBeEnabled();
  await button(page,"Recover selected backup in isolation").click();
  await expect(page.locator("#restore-status")).toContainText("Recovered isolated history: 2 attempt variants");
  await expect(page.locator("#recovered li")).toHaveCount(5);
  await expect(counts(page)).toHaveText("Saved guided tasks: 1 · Independent attempts: 0 · Quiz attempts: 1");
  await expect(button(page,"Recover selected backup in isolation")).toBeEnabled();
  await button(page,"Recover selected backup in isolation").click();
  await expect(page.locator("#restore-status")).toContainText("Current learning journal unchanged");
  await expect(counts(page)).toContainText("Quiz attempts: 1");
});

test("R4-2B existing recovery interface accepts disjoint sets of one capture and refuses incomplete coverage",async({page})=>{
  test.setTimeout(60000);
  await open(page);await submit(page,"=SUM(B2:B4)");
  await page.locator("#choices input").nth(0).check();await button(page,"Submit quiz").click();
  await expect(counts(page)).toContainText("Quiz attempts: 1");
  const files=await page.evaluate(async()=>{
    const {openReviewInstallation,manifestFilename,partFilename}=await import("/platform/learning-records/personal-review-files.mjs");
    const {openLearningRecords}=await import("/platform/learning-records/companion-store.mjs");
    const scope=await openReviewInstallation(),signal=new AbortController().signal;
    const journal=await openLearningRecords({scope,signal,assertActive:()=>true});
    const captureId=crypto.randomUUID(),capture=await journal.captureRecovery({captureId});
    const output=[];
    try{
      const upper=capture.coverage["journal-variants"].upper;
      const last=Object.fromEntries(Object.entries(capture.coverage).filter(([,v])=>v!==null).map(([k,v])=>[k,{after:v.after,through:v.through}]));
      last["journal-variants"]={after:1,through:upper};
      for(const ranges of [{"journal-variants":{after:0,through:1}},last]){
        const exportSetId=crypto.randomUUID();
        const result=await journal.exportCapture(captureId,{exportSetId,ranges,writePart:(p,raw)=>output.push({name:partFilename(exportSetId,p.index),text:raw,set:exportSetId})});
        output.push({name:manifestFilename(exportSetId),text:result.manifestText,set:exportSetId});
      }
      return output;
    }finally{journal.close();}
  });
  const upload=items=>page.locator("#backup-files").setInputFiles(items.map(f=>({name:f.name,mimeType:"application/json",buffer:Buffer.from(f.text)})));
  const first=files[0].set;
  await upload(files.filter(f=>f.set===first));
  await expect(button(page,"Recover selected backup in isolation")).toBeEnabled();
  await button(page,"Recover selected backup in isolation").click();
  await expect(page.locator("#restore-status")).toContainText("Recovery incomplete");
  await upload(files);
  await expect(page.locator("#restore-source")).toContainText("2 manifest(s)");
  await expect(button(page,"Recover selected backup in isolation")).toBeEnabled();
  await button(page,"Recover selected backup in isolation").click();
  await expect(page.locator("#restore-status")).toContainText("Recovered isolated history: 2 attempt variants");
  await expect(counts(page)).toHaveText("Saved guided tasks: 1 · Independent attempts: 0 · Quiz attempts: 1");
});

test("R4-2D explicit draft saves and resume survive reload without submitting an assessment",async({page,context})=>{
  await open(page);
  await page.getByLabel("Professional context").selectOption("jp-ph-trade");
  await page.getByRole("combobox",{name:"Formula skill",exact:true}).selectOption("average");
  await page.getByLabel("Study mode").selectOption("independent");
  await page.getByLabel("B2 value").fill("123");
  await formula(page).fill("=AVERAGE(B2:B4)");
  await page.locator("#choices input").nth(1).check();
  await context.setOffline(true);
  await button(page,"Save worksheet and resume place").click();
  await expect(page.locator("#draft-status")).toContainText("Worksheet and resume saved on this device");
  await expect(counts(page)).toHaveText("Saved guided tasks: 0 · Independent attempts: 0 · Quiz attempts: 0");
  await context.setOffline(false);
  await page.reload();await expect(page.locator("#workspace")).toBeVisible();
  await expect(page.getByLabel("Professional context")).toHaveValue("jp-ph-trade");
  await expect(page.getByRole("combobox",{name:"Formula skill",exact:true})).toHaveValue("average");
  await expect(page.getByLabel("Study mode")).toHaveValue("independent");
  await expect(page.getByLabel("B2 value")).toHaveValue("123");
  await expect(formula(page)).toHaveValue("=AVERAGE(B2:B4)");
  await expect(page.locator("#choices input").nth(1)).toBeChecked();
  await expect(counts(page)).toHaveText("Saved guided tasks: 0 · Independent attempts: 0 · Quiz attempts: 0");
  await expect(page.locator("#curriculum-progress")).toContainText("0 / 39 independent curriculum tasks");
});
test("R4-2D stale tab cannot replace saved study place; explicit load preserves the committed draft",async({page,context})=>{
  await open(page);const second=await context.newPage();await open(second);
  await formula(page).fill("=SUM(B2:B4)");await button(page,"Save worksheet and resume place").click();
  await expect(page.locator("#draft-status")).toContainText("Worksheet and resume saved");
  await formula(second).fill("=COUNT(B2:B4)");await button(second,"Save worksheet and resume place").click();
  await expect(second.locator("#draft-status")).toContainText("changed in another tab");
  await expect(formula(second)).toHaveValue("=COUNT(B2:B4)");
  await button(second,"Load saved worksheet").click();
  await expect(second.locator("#draft-status")).toContainText("Loaded saved worksheet revision 1");
  await expect(formula(second)).toHaveValue("=SUM(B2:B4)");
  await second.close();
});
