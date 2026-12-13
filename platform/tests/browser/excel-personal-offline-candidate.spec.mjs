import {test,expect} from "@playwright/test";
import {APP,RECOVERY_PAGE,buildPersonalOfflineCandidate,incompleteCandidateManifest,servePersonalOfflineCandidate} from "../fixtures/excel-personal-offline-candidate.mjs";

const id=(page,name)=>page.locator("#r4-review-"+name);
const panel=page=>page.locator("#excel-offline");
const waitReady=page=>expect(panel(page)).toHaveAttribute("data-state","ready",{timeout:45000});
const waitReview=page=>expect(id(page,"status")).toContainText("Local review ready",{timeout:15000});
const complete=page=>page.evaluate(async()=>{
  const cache=await caches.open("cp-excel-study-offline-v1");
  return (await (await cache.match(new URL("__offline/complete.json",location.href))).json()).revision;
});
async function cold(page,url){
  await page.goto("about:blank");
  const response=await page.goto(url);
  expect(response?.ok()).toBe(true);
  expect(response?.fromServiceWorker()).toBe(true);
}
test("R4-2G real standalone worker upgrades v6, cold-opens persistent F1/F2 and backup recovery, then rolls back and reopens retained work",async({page,context})=>{
  test.setTimeout(150000);
  const build=await buildPersonalOfflineCandidate(),host=await servePersonalOfflineCandidate(build);
  const home=host.root+"index.html",f1=host.root+"Section_2_Study.html?r4-review=1#practice",f2=host.root+"Section_3_Study.html?r4-review=1#f2-practice";
  const errors=[],failed=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.on("requestfailed",request=>{if(request.url().startsWith(host.root)&&!request.url().includes("__r4_uncached_probe"))failed.push(request.url());});
  try{
    await page.goto(home);
    await expect(panel(page)).toHaveAttribute("data-state","available",{timeout:45000});
    await page.evaluate(async()=>{
      localStorage.setItem("commonplace_excel_preview_v1",'{"read":["cells"],"open":[],"tasks":[]}');
      await (await caches.open("r4-unrelated")).put(new URL("r4-sentinel",location.href),new Response("keep"));
    });
    await page.locator("#excel-offline-download").click();await waitReady(page);
    await page.locator("#excel-offline-reload").click();await waitReady(page);
    expect(await complete(page)).toBe(build.legacy.manifest.revision);
    const oldLesson=await context.newPage();
    await oldLesson.goto(f1);await expect(oldLesson.locator("#r4-released-review")).toHaveCount(0);
    host.select("candidate");
    host.overrideManifest(incompleteCandidateManifest(build.candidate.manifest,"/platform/learning-records/released-personal-study.mjs"));
    const denied=await page.evaluate(()=>ExcelOffline.status().then(()=>null,e=>e.message));
    expect(denied).toContain("Incomplete or unreviewed persistent study candidate");
    expect(await complete(page)).toBe(build.legacy.manifest.revision);
    host.overrideManifest(null);
    await page.locator("#excel-offline-check").click();
    await expect(panel(page)).toHaveAttribute("data-state","update",{timeout:45000});
    await page.locator("#excel-offline-download").click();await waitReady(page);
    expect(await complete(page)).toBe(build.candidate.manifest.revision);
    // Existing document still receives its original pinned controller bytes.
    const oldHash=await oldLesson.evaluate(async()=>{
      const bytes=await (await fetch("excel-formula-page.js")).arrayBuffer();
      return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),n=>n.toString(16).padStart(2,"0")).join("");
    });
    expect(oldHash).toBe(build.legacy.manifest.files.find(x=>x.url==="excel-formula-page.js").sha256);
    await oldLesson.close();
    const cdp=await context.newCDPSession(page);
    await cdp.send("Network.enable");await cdp.send("Network.clearBrowserCache");await cdp.detach();
    await context.setOffline(true);await host.stop();
    await cold(page,f1);await waitReview(page);
    await expect.poll(()=>page.evaluate(()=>navigator.onLine)).toBe(false);
    expect(await page.evaluate(()=>fetch("/__r4_uncached_probe",{cache:"no-store"}).then(()=>false,()=>true))).toBe(true);
    await page.locator("#f1-independent").click();
    await page.locator("#f1-formula").fill("=SUM(B2:B4)");
    await page.locator("#f1-submit").click();
    await expect(id(page,"progress")).toContainText("Independent attempts: 1");
    await id(page,"save-draft").click();
    await expect(id(page,"status")).toContainText("Worksheet and resume saved");
    await cold(page,f2);await waitReview(page);
    await page.getByRole("tab",{name:"Practice",exact:true}).click();
    await page.locator("#f2-source-formula").fill("=B2*C2");
    await page.locator("#f2-copy").click();await page.locator("#f2-submit").click();
    await expect(id(page,"progress")).toContainText("Saved guided tasks: 1");
    await id(page,"save-draft").click();
    await expect(id(page,"status")).toContainText("Worksheet and resume saved");
    await cold(page,f2);await waitReview(page);
    await id(page,"confirm-load").check();await id(page,"resume").click();
    await expect(id(page,"status")).toContainText("Saved worksheet loaded");
    await expect(page.locator("#f2-source-formula")).toHaveValue("=B2*C2");
    const href=await page.getByRole("link",{name:"Open local backup and recovery review",exact:true}).getAttribute("href");
    expect(new URL(href).pathname).toBe(RECOVERY_PAGE);
    await cold(page,href);
    await expect(page.locator("#workspace")).toBeVisible();
    await page.locator("#backup").click();
    await expect(page.locator("#backup-status")).toContainText("Backup files prepared: set 1 / 1");
    const files=await page.locator("#downloads a").evaluateAll(async links=>Promise.all(links.map(async a=>({name:a.download,text:await (await fetch(a.href)).text()}))));
    expect(files.some(f=>f.name.endsWith(".manifest.json"))).toBe(true);
    expect(files.length).toBeGreaterThan(1);
    await page.locator("#backup-files").setInputFiles(files.map(f=>({name:f.name,mimeType:"application/json",buffer:Buffer.from(f.text)})));
    await page.locator("#restore").click();
    await expect(page.locator("#restore-status")).toContainText("Recovered isolated history: 2 attempt variants");
    await expect(page.locator("#restore-status")).toContainText("3 saved worksheet/resume alternatives");
    await page.locator("#recover-progress").click();
    await expect(page.locator("#recovery-progress")).toContainText("1 guided tasks, 1 independent attempts");
    await expect(page.locator("#recovery-progress")).toContainText("Not added to current learning totals");
    // Re-select the fully retained old pack under the candidate worker,
    // without removing any cache or journal. This is not a worker downgrade.
    host.select("legacy");await host.start();await context.setOffline(false);
    await page.goto(home);await waitReady(page);
    expect(await complete(page)).toBe(build.legacy.manifest.revision);
    await cold(page,f1);await expect(page.locator("#r4-released-review")).toHaveCount(0);
    expect(await page.evaluate(async()=>localStorage.getItem("commonplace_excel_preview_v1")==='{"read":["cells"],"open":[],"tasks":[]}'&&
      await (await (await caches.open("r4-unrelated")).match(new URL("r4-sentinel",location.href))).text()==="keep")).toBe(true);
    host.select("candidate");
    await page.goto(home);await waitReady(page);
    expect(await complete(page)).toBe(build.candidate.manifest.revision);
    await context.setOffline(true);await host.stop();
    await cold(page,f1);await waitReview(page);
    await expect(id(page,"progress")).toContainText("Independent attempts: 1");
    await page.locator("#f1-independent").click();
    await id(page,"confirm-load").check();await id(page,"load").click();
    await expect(id(page,"status")).toContainText("Saved worksheet loaded");
    await expect(page.locator("#f1-formula")).toHaveValue("=SUM(B2:B4)");
    await cold(page,f2);await waitReview(page);
    await expect(id(page,"progress")).toContainText("Saved guided tasks: 1");
    expect(errors).toEqual([]);expect(failed).toEqual([]);
  }finally{
    await host.stop();
    await context.setOffline(false);
  }
});
