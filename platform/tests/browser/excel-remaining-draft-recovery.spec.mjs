import {test,expect} from "@playwright/test";
import {buildPersonalOfflineCandidate,servePersonalOfflineCandidate} from "../fixtures/excel-personal-offline-candidate.mjs";

const review=(page,name)=>page.locator("#r4-curriculum-"+name);
const tab=(page,name)=>page.getByRole("tab",{name,exact:true});
const count=(page,name,n)=>expect(review(page,"counts")).toContainText(name+": "+n+" ·");
const ready=page=>expect(review(page,"status")).toContainText("Local curriculum review ready",{timeout:15000});
async function cold(page,url){
  await page.goto("about:blank");const response=await page.goto(url);
  expect(response?.ok()).toBe(true);expect(response?.fromServiceWorker()).toBe(true);await ready(page);
}
async function prepare(page,context,host){
  host.select("candidate");await page.goto(host.root+"index.html");
  const panel=page.locator("#excel-offline");await expect(panel).toHaveAttribute("data-state","available",{timeout:45000});
  await page.locator("#excel-offline-download").click();await expect(panel).toHaveAttribute("data-state","ready",{timeout:45000});
  await page.locator("#excel-offline-reload").click();await expect(panel).toHaveAttribute("data-state","ready",{timeout:45000});
  const cdp=await context.newCDPSession(page);await cdp.send("Network.enable");await cdp.send("Network.clearBrowserCache");await cdp.detach();
  await context.setOffline(true);await host.stop();
}
async function save(page){await review(page,"save-draft").click();await expect(review(page,"status")).toContainText("worksheet and resume saved");}
async function resume(page){await review(page,"confirm-load").check();await review(page,"resume").click();await expect(review(page,"status")).toContainText("Saved worksheet loaded");}
async function open(panel){if(!await panel.evaluate(el=>el.open))await panel.locator("summary").click();}

test("R4-2K table cold recovery preserves stale filters, exact order, blank values and pending controls",async({page,context})=>{
  test.setTimeout(150000);
  const build=await buildPersonalOfflineCandidate({curriculumWide:true}),host=await servePersonalOfflineCandidate(build);
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  const c=name=>page.locator("#f3-"+name),url=host.root+"Section_4_Study.html?r4-review=1";
  try{
    await prepare(page,context,host);await cold(page,url);await tab(page,"Practice").click();
    await c("scenario").selectOption("mechanical-engineering");await c("lesson").selectOption("filter-records");await c("independent").click();
    await open(c("sort-panel"));await c("sort").click();
    await c("filter-status").selectOption("Ready");await c("filter-minimum").fill("5");await c("filter").click();
    await open(c("edit-panel"));await c("edit-row").selectOption("ME-001");await c("edit-value").fill("");await c("edit").click();
    await expect(c("sheet").locator('[data-row-id="ME-001"]')).toBeVisible();
    await expect(c("sheet").locator('[data-row-id="ME-001"] [data-column="quantity"]')).toHaveAttribute("data-raw-value","");
    const sheet=await c("sheet").innerText(),visible=await c("visible-count").innerText();
    await c("edit-value").fill("unfinished quantity");await c("filter-minimum").fill("unfinished filter");await c("sort-direction").selectOption("desc");
    await tab(page,"Quiz").click();await c("options").locator("input").nth(2).check();await save(page);
    await cold(page,url);await resume(page);await expect(tab(page,"Quiz")).toHaveAttribute("aria-selected","true");
    await expect(c("options").locator("input").nth(2)).toBeChecked();await tab(page,"Practice").click();
    await expect(c("scenario")).toHaveValue("mechanical-engineering");await expect(c("lesson")).toHaveValue("filter-records");
    await expect(c("mode")).toHaveText("Independent self-assessment");
    expect(await c("sheet").innerText()).toBe(sheet);expect(await c("visible-count").innerText()).toBe(visible);
    await expect(c("sort-direction")).toHaveValue("desc");await expect(c("filter-minimum")).toHaveValue("unfinished filter");
    await expect(c("edit-value")).toHaveValue("unfinished quantity");await expect(c("edit-row")).toHaveValue("ME-001");
    await count(page,"Independent attempts",0);await count(page,"Guided tasks",0);await count(page,"Quiz attempts",0);
    await c("submit").click();await expect(review(page,"status")).toContainText("Saved on this device");await count(page,"Independent attempts",1);
    await c("reapply-filter").click();await expect(c("sheet").locator('[data-row-id="ME-001"]')).toHaveCount(0);
    expect(errors).toEqual([]);
  }finally{await host.stop();await context.setOffline(false);}
});

test("R4-2K query cold recovery preserves failed refresh history and requires another explicit export",async({page,context})=>{
  test.setTimeout(150000);
  const build=await buildPersonalOfflineCandidate({curriculumWide:true}),host=await servePersonalOfflineCandidate(build);
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  const c=name=>page.locator("#f6d-"+name),out=name=>page.locator("#f6e-"+name),url=host.root+"Section_7_Refresh.html?r4-review=1";
  try{
    await prepare(page,context,host);await cold(page,url);await tab(page,"Practice").click();
    await c("scenario").selectOption("monthly-expenses");await c("load").click();await c("create").click();
    await c("updated-source").click();await c("refresh").click();
    for(const kind of ["missing","invalid"]){await c(kind+"-source").click();await c("refresh").click();}
    const original=await c("original-result").innerText(),last=await c("last-result").innerText(),error=await c("error").innerText();
    expect(error.length).toBeGreaterThan(0);
    await c("source").fill("unfinished source");await c("trim").selectOption("no");await c("comparison").selectOption("1");
    await tab(page,"Quiz").click();await page.locator('[name="f6d-question-0"][value="0"]').check();await page.locator('[name="f6d-question-2"][value="2"]').check();
    await tab(page,"Files").click();await out("answer").selectOption("new-export");await save(page);
    await cold(page,url);await resume(page);await expect(tab(page,"Files")).toHaveAttribute("aria-selected","true");
    await expect(out("answer")).toHaveValue("new-export");await expect(out("download")).toBeDisabled();
    await tab(page,"Quiz").click();await expect(page.locator('[name="f6d-question-0"][value="0"]')).toBeChecked();
    await expect(page.locator('[name="f6d-question-1"]:checked')).toHaveCount(0);await expect(page.locator('[name="f6d-question-2"][value="2"]')).toBeChecked();
    await tab(page,"Practice").click();await expect(c("scenario")).toHaveValue("monthly-expenses");await expect(c("source")).toHaveValue("unfinished source");
    await expect(c("trim")).toHaveValue("no");await expect(c("comparison")).toHaveValue("1");
    expect(await c("original-result").innerText()).toBe(original);expect(await c("last-result").innerText()).toBe(last);expect(await c("error").innerText()).toBe(error);
    await expect(c("freshness")).toContainText("out of date");await expect(c("draft-status")).toContainText("Draft differs");
    await count(page,"Guided tasks",0);await count(page,"Quiz attempts",0);
    await c("trim").selectOption("yes");await c("updated-source").click();await c("refresh").click();
    await c("submit").click();await expect(review(page,"status")).toContainText("Saved on this device");await expect(c("feedback")).toContainText("6/6");await count(page,"Guided tasks",1);
    await tab(page,"Files").click();let download=page.waitForEvent("download");await out("download").click();await download;
    await save(page);await cold(page,url);await resume(page);
    await out("check").click();await expect(review(page,"status")).toContainText("Saved on this device");await expect(out("feedback")).toContainText("2/3");
    download=page.waitForEvent("download");await out("download").click();await download;
    await out("check").click();await expect(review(page,"status")).toContainText("Saved on this device");await expect(out("feedback")).toContainText("3/3");
    await count(page,"Guided tasks",3);await count(page,"Quiz attempts",0);expect(errors).toEqual([]);
  }finally{await host.stop();await context.setOffline(false);}
});
