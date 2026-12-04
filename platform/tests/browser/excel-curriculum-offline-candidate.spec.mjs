import {test,expect} from "@playwright/test";
import {buildPersonalOfflineCandidate,servePersonalOfflineCandidate} from "../fixtures/excel-personal-offline-candidate.mjs";
const id=(p,name)=>p.locator("#r4-curriculum-"+name);
const button=(p,name)=>p.getByRole("button",{name,exact:true});
const tab=(p,name)=>p.getByRole("tab",{name,exact:true});
const ready=p=>expect(id(p,"status")).toContainText("Local curriculum review ready",{timeout:15000});
const saved=p=>expect(id(p,"status")).toContainText("Saved on this device");
const count=(p,kind,value)=>expect(id(p,"counts")).toContainText(kind+": "+value+" ·");
async function cold(page,url){
  await page.goto("about:blank");
  const response=await page.goto(url);
  expect(response?.ok()).toBe(true);
  expect(response?.fromServiceWorker()).toBe(true);
}
async function prepare(page,context,host){
  host.select("candidate");
  await page.goto(host.root+"index.html");
  const panel=page.locator("#excel-offline");
  await expect(panel).toHaveAttribute("data-state","available",{timeout:45000});
  await page.evaluate(()=>localStorage.setItem("commonplace_excel_preview_v1",'{"read":["cells"],"open":[],"tasks":[]}'));
  await page.locator("#excel-offline-download").click();
  await expect(panel).toHaveAttribute("data-state","ready",{timeout:45000});
  await page.locator("#excel-offline-reload").click();
  await expect(panel).toHaveAttribute("data-state","ready",{timeout:45000});
  const cdp=await context.newCDPSession(page);
  await cdp.send("Network.enable");await cdp.send("Network.clearBrowserCache");await cdp.detach();
  await context.setOffline(true);await host.stop();
}
async function lesson(page,host,file){
  await cold(page,host.root+file+"?r4-review=1");
  await ready(page);
  await tab(page,"Practice").click();
}
const cases=[
  ["Section_4_Study.html","f3",async c=>{}],
  ["Section_5_Study.html","f4a",async c=>{for(const row of [2,3,4])await c("D"+row).fill('=IF(B'+row+'>=C'+row+',"Ready","Review")');await c("preview").click();}],
  ["Section_5_Conditional_Formatting.html","f4b",async c=>{await c("range").selectOption("B2:B4");await c("operator").selectOption("lt");await c("threshold").fill("7");await c("style").selectOption("red");await c("apply").click();}],
  ["Section_5_Lookups.html","f4c",async c=>{await c("F2").fill("=XLOOKUP(E2,A2:A4,C2:C4)");await c("preview").click();}],
  ["Section_6_Study.html","f5a",async c=>{await c("G2").fill("=SUMIF(B2:B7,F2,D2:D7)");await c("preview").click();}],
  ["Section_6_PivotTables.html","f5b",async c=>{for(const [key,value] of Object.entries({rows:"group",columns:"none",values:"sum-amount",filter:"all"}))await c(key).selectOption(value);await c("apply").click();}],
  ["Section_6_Charts.html","f5c",async c=>{for(const [key,value] of Object.entries({type:"column",category:"group",measure:"sum-amount",filter:"all"}))await c(key).selectOption(value);await c("build").click();await c("insight").selectOption("row:0");}],
  ["Section_7_Study.html","f6a",async c=>{await c("preview").click();}],
  ["Section_7_Transform.html","f6b",async c=>{await c("import").click();await c("apply").click();}],
  ["Section_7_Combine.html","f6c",async c=>{await c("left-import").click();await c("right-import").click();await c("operation").selectOption("append");await c("append-order").selectOption("left-first");await c("combine").click();}]
];
test("R4-2H cold-offline curriculum candidate records actual assessments and explicit quizzes across all advanced families",async({page,context})=>{
  test.setTimeout(180000);
  const build=await buildPersonalOfflineCandidate({curriculumWide:true}),host=await servePersonalOfflineCandidate(build);
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  try{
    await prepare(page,context,host);
    for(const [index,[file,prefix,setup]] of cases.entries()){
      await lesson(page,host,file);
      const c=name=>page.locator("#"+prefix+"-"+name);
      await count(page,"Guided tasks",index);
      await setup(c);
      await count(page,"Guided tasks",index);
      await c("submit").click();await saved(page);
      await count(page,"Guided tasks",index+1);
      await tab(page,"Quiz").click();
      await count(page,"Quiz attempts",index);
      await c(prefix==="f3"?"options":"choices").locator("input").first().check();
      await count(page,"Quiz attempts",index);
      if(prefix==="f3")await c("quiz").locator('button[type="submit"]').click();
      else await c("check-quiz").click();
      await saved(page);await count(page,"Quiz attempts",index+1);
      await expect(id(page,"counts")).toContainText("Unsupported: 0 · Collided variants: 0");
    }
    await lesson(page,host,"Section_4_Study.html");
    await count(page,"Guided tasks",10);await count(page,"Quiz attempts",10);
    await id(page,"mark").click();await saved(page);await count(page,"Reading decisions",1);
    await id(page,"unmark").click();await saved(page);await count(page,"Reading decisions",2);
    const backup=await page.getByRole("link",{name:"Open local backup and recovery review",exact:true}).getAttribute("href");
    await cold(page,backup);
    await expect(page.locator("#workspace")).toBeVisible();
    await page.locator("#backup").click();
    await expect(page.locator("#backup-status")).toContainText("Backup files prepared: set 1 / 1");
    const files=await page.locator("#downloads a").evaluateAll(async links=>Promise.all(links.map(async a=>({name:a.download,text:await (await fetch(a.href)).text()}))));
    await page.locator("#backup-files").setInputFiles(files.map(f=>({name:f.name,mimeType:"application/json",buffer:Buffer.from(f.text)})));
    await page.locator("#restore").click();
    await expect(page.locator("#restore-status")).toContainText("Recovered isolated history: 20 attempt variants");
    await page.locator("#recover-progress").click();
    await expect(page.locator("#recovery-progress")).toContainText("10 guided tasks");
    await expect(page.locator("#recovery-progress")).toContainText("10 quiz attempts");
    expect(errors).toEqual([]);
  }finally{await host.stop();await context.setOffline(false);}
});
test("R4-2H Section 1 actual guide and assessment plus query refresh and export share the journal",async({page,context})=>{
  test.setTimeout(150000);
  const build=await buildPersonalOfflineCandidate({curriculumWide:true}),host=await servePersonalOfflineCandidate(build);
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  try{
    await prepare(page,context,host);
    await lesson(page,host,"Section_1_Study.html");
    await button(page,"Start guided lesson").click();
    await page.locator('[data-cell="B5"]').click();
    await page.locator('#excel-preview [data-excel-tab="Home"]').click();
    await page.locator('#excel-preview [data-excel-tool="AutoSum"]').click();
    await saved(page);await count(page,"Guide completions",1);
    await button(page,"Start assessment").click();
    await page.locator("#b3").fill("10");await page.locator('[data-cell="B5"]').click();
    await page.locator("#formula").fill("=SUM(B2:B4)");
    await button(page,"Apply formula").click();await button(page,"Submit worksheet").click();
    await expect(page.locator("[data-assessment-results]")).toContainText("Score: 4 / 4");
    await saved(page);await count(page,"Independent attempts",1);
    await tab(page,"Quiz").click();
    await page.locator('#quiz input[name="q1"][value="b"]').check();
    await page.locator('#quiz input[name="q2"][value="a"]').check();
    await button(page,"Check answers").click();await saved(page);await count(page,"Quiz attempts",1);
    await id(page,"reading-topic").selectOption("section1-sum");await id(page,"mark").click();await saved(page);
    await count(page,"Reading decisions",1);
    await tab(page,"Study").click();await page.locator('[data-track="sum"] .head').click();
    expect(await page.evaluate(()=>localStorage.getItem("commonplace_excel_preview_v1"))).toBe('{"read":["cells"],"open":[],"tasks":[]}');
    await lesson(page,host,"Section_7_Refresh.html");
    const c=name=>page.locator("#f6d-"+name),out=name=>page.locator("#f6e-"+name);
    await c("create").click();await c("updated-source").click();await c("refresh").click();
    for(const source of ["missing","invalid"]){await c(source+"-source").click();await c("refresh").click();await c("updated-source").click();await c("refresh").click();}
    await c("comparison").selectOption("1");await c("submit").click();await saved(page);
    await expect(c("feedback")).toContainText("6/6");await count(page,"Guided tasks",1);
    await tab(page,"Quiz").click();
    for(let i=0;i<3;i++)await page.locator('[name="f6d-question-'+i+'"][value="'+i+'"]').check();
    await c("quiz-check").click();await saved(page);await count(page,"Quiz attempts",2);
    await tab(page,"Files").click();await out("answer").selectOption("new-export");
    await out("check").click();await saved(page);await expect(out("feedback")).toContainText("2/3");await count(page,"Guided tasks",2);
    const download=page.waitForEvent("download");await out("download").click();await download;
    await out("check").click();await saved(page);await expect(out("feedback")).toContainText("3/3");await count(page,"Guided tasks",3);
    await lesson(page,host,"Section_1_Study.html");
    await count(page,"Guide completions",1);await count(page,"Independent attempts",1);await count(page,"Guided tasks",3);await count(page,"Quiz attempts",2);
    await expect(id(page,"counts")).toContainText("Unsupported: 0 · Collided variants: 0");
    expect(errors).toEqual([]);
  }finally{await host.stop();await context.setOffline(false);}
});
