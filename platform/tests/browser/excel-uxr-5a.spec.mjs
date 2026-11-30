import {test,expect} from "@playwright/test";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";

const root="/Office_work/Excel_study/";
const route=root+"Section_5_Study.html";
const names=["Study","Practice","Quiz","Workbooks"];
const tab=(page,name)=>page.getByRole("tab",{name,exact:true});
const id=(page,name)=>page.locator("#f4a-"+name);
const pins=JSON.parse(await readFile(new URL("../fixtures/excel-workbook-release-v1.json",import.meta.url),"utf8")).files;
const formula=row=>'=IF(B'+row+'>=C'+row+',"Ready","Review")';
test.beforeEach(async({page})=>{
  await page.route("**/*",r=>r.request().url().startsWith("http://127.0.0.1:4173/")?r.continue():r.abort());
});
async function selected(page,name){
  for(const other of names){
    await expect(tab(page,other)).toHaveAttribute("aria-selected",String(other===name));
    await expect(tab(page,other)).toHaveAttribute("tabindex",other===name?"0":"-1");
  }
  await expect(page.locator(".decision-workspace").filter({visible:true})).toHaveCount(1);
  const pane={Study:"study",Practice:"practice-view",Quiz:"quiz-view",Workbooks:"workbooks"}[name];
  await expect(id(page,pane)).toBeVisible();
}
async function noOverflow(page){
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
}
async function enter(page){
  for(const row of [2,3,4])await id(page,"D"+row).fill(formula(row));
}
for(const [width,height] of [[320,568],[390,844],[667,375],[820,1180],[1280,900]]){
  test("UXR-5A IF decision layout at "+width+"x"+height,async({page})=>{
    await page.setViewportSize({width,height});
    await page.goto(route);
    await selected(page,"Study");
    await expect(id(page,"concept")).toBeVisible();
    await expect(page.locator(".decision-parts>div")).toHaveCount(3);
    for(const name of names){
      await tab(page,name).click();
      await selected(page,name);
      await noOverflow(page);
      for(const other of names){
        const box=await tab(page,other).boundingBox();
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.width).toBeGreaterThanOrEqual(44);
      }
    }
    await tab(page,"Practice").click();
    await expect(page.getByRole("group",{name:"Excel practice commands"})).toBeVisible();
    await expect(id(page,"hint")).toBeVisible();
    const size=await id(page,"sheet").evaluate(n=>({client:n.clientWidth,scroll:n.scrollWidth}));
    if(width<=820)expect(size.scroll).toBeGreaterThan(size.client);
    for(const name of ["D2","D3","D4","B2","C2","preview","submit","reset"]){
      const box=await id(page,name).boundingBox();
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.width).toBeGreaterThanOrEqual(44);
    }
    await id(page,"independent").click();
    await expect(id(page,"hint")).toBeHidden();
    await noOverflow(page);
  });
}
test("UXR-5A legacy entries, keyboard navigation and workbook context",async({page})=>{
  await page.setViewportSize({width:667,height:375});
  for(const [fragment,name] of [["f4a-practice","Practice"],["f4a-D2","Practice"],["f4-workbook-title","Workbooks"],["f4a-scenario","Workbooks"],["f4a-question","Quiz"],["f4a-concept","Study"],["unknown","Study"]]){
    await page.goto(route+"#"+fragment);
    await selected(page,name);
    await expect(page).toHaveURL(new RegExp("#"+fragment+"$"));
  }
  await page.goto(root+"index.html#practice");
  await page.getByRole("link",{name:"Open IF practice"}).click();
  await expect(page).toHaveURL(/#f4a-practice$/);
  await selected(page,"Practice");
  await tab(page,"Practice").focus();
  await page.keyboard.press("ArrowRight");
  await selected(page,"Quiz");
  await expect(tab(page,"Quiz")).toBeFocused();
  await id(page,"choices").locator("input").first().focus();
  await page.goBack();
  await selected(page,"Practice");
  await expect(tab(page,"Practice")).toBeFocused();
  await page.goForward();
  await selected(page,"Quiz");
  await expect(tab(page,"Quiz")).toBeFocused();
  await page.keyboard.press("End");
  await selected(page,"Workbooks");
  await page.locator("#f4-change-example").click();
  await expect(page).toHaveURL(/#f4a-scenario$/);
  await selected(page,"Workbooks");
  await id(page,"scenario").selectOption("mechanical-engineering");
  await expect(page.locator("#f4-workbook-context")).toHaveText("Mechanical engineering");
  await page.getByRole("link",{name:"Return to IF practice →",exact:true}).click();
  await selected(page,"Practice");
  await expect(tab(page,"Practice")).toBeFocused();
  await noOverflow(page);
});
test("UXR-5A original calculation status is visible without recording a preview",async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto(route+"#f4a-practice");
  await id(page,"independent").click();
  await expect(id(page,"independent")).toHaveAttribute("aria-pressed","true");
  await expect(id(page,"hint")).toBeHidden();
  // Pin the released independent JP–PH fixture, not the guided fixture.
  for(const [cell,value] of Object.entries({B2:"3",C2:"4",B3:"8",C3:"5",B4:"6",C4:"6"}))
    await expect(id(page,cell)).toHaveValue(value);
  await enter(page);
  await id(page,"D2").fill("=IF(");
  await id(page,"preview").click();
  await expect(id(page,"result-2")).toHaveText("Check formula/input");
  await expect(id(page,"feedback")).not.toHaveText("");
  await expect(id(page,"D2")).toHaveValue("=IF(");
  await expect(id(page,"history").locator(":scope > li")).toHaveCount(0);
  await id(page,"D2").fill(formula(2));
  await id(page,"preview").click();
  await expect(id(page,"feedback")).toContainText("Preview complete.");
  await expect(id(page,"result-2")).toHaveText("Review");
  await expect(id(page,"result-3")).toHaveText("Ready");
  await expect(id(page,"result-4")).toHaveText("Ready");
  await expect.poll(()=>id(page,"feedback").evaluate(n=>{
    const range=document.createRange();range.selectNodeContents(n);
    const boxes=[...range.getClientRects()];
    return boxes.length>0&&boxes.every(r=>r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth);
  })).toBe(true);
  await expect(id(page,"preview")).toBeFocused();
  await expect(id(page,"criteria").locator("li")).toHaveCount(0);
  await expect(id(page,"history").locator(":scope > li")).toHaveCount(0);
  await id(page,"submit").click();
  await expect(id(page,"feedback")).toHaveText("Task score: 7 / 7");
  await expect(id(page,"history").locator(":scope > li")).toHaveCount(1);
  await id(page,"reset").click();
  await expect(id(page,"D2")).toHaveValue("");
  await expect(id(page,"result-2")).toHaveText("—");
  await expect(id(page,"history").locator(":scope > li")).toHaveCount(1);
});
test("UXR-5A IF worksheet, quiz and pinned native downloads survive loaded offline view changes",async({page,context})=>{
  await page.setViewportSize({width:390,height:844});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(route+"#f4a-practice");
  await id(page,"independent").click();
  const editor=await id(page,"D2").elementHandle();
  await enter(page);
  await id(page,"preview").click();
  const result=await id(page,"result-2").textContent();
  await context.setOffline(true);
  try{
    await tab(page,"Study").click();
    await tab(page,"Quiz").click();
    await id(page,"choices").locator("input").first().check();
    await id(page,"check-quiz").click();
    const quiz=await id(page,"quiz-feedback").textContent();
    await tab(page,"Workbooks").click();
    await expect(page.locator("#f4-workbook-context")).toHaveText("Japan–Philippines second-hand trading");
    await page.getByText("After practice: review the solutions",{exact:true}).click();
    for(const kind of ["practice","solution"]){
      const pin=pins.find(p=>p.family==="F4"&&p.scenario==="jp-ph-trade"&&p.kind===kind);
      expect(pin).toBeTruthy();
      const pending=page.waitForEvent("download");
      await page.locator(kind==="practice"?"#f4-download":"#f4-solution").click();
      const download=await pending,bytes=await readFile(await download.path());
      expect(download.suggestedFilename()).toBe(pin.filename);
      expect(bytes.length).toBe(pin.bytes);
      expect(createHash("sha256").update(bytes).digest("hex")).toBe(pin.sha256);
    }
    await page.setViewportSize({width:820,height:1180});
    await page.getByRole("link",{name:"Return to IF practice →",exact:true}).click();
    await selected(page,"Practice");
    expect(await editor.evaluate(n=>n===document.getElementById("f4a-D2"))).toBe(true);
    for(const row of [2,3,4])await expect(id(page,"D"+row)).toHaveValue(formula(row));
    await expect(id(page,"result-2")).toHaveText(result);
    await expect(id(page,"hint")).toBeHidden();
    await expect(id(page,"history").locator(":scope > li")).toHaveCount(0);
    await id(page,"submit").click();
    await expect(id(page,"feedback")).toHaveText("Task score: 7 / 7");
    await expect(id(page,"progress")).toContainText("1 / 5");
    const history=await id(page,"history").textContent();
    await tab(page,"Quiz").click();
    await expect(id(page,"quiz-feedback")).toHaveText(quiz);
    await tab(page,"Practice").click();
    await expect(id(page,"feedback")).toHaveText("Task score: 7 / 7");
    await expect(id(page,"history")).toHaveText(history);
    await noOverflow(page);
    expect(errors).toEqual([]);
  }finally{await context.setOffline(false);}
  await page.reload();
  await selected(page,"Practice");
  await expect(id(page,"history").locator(":scope > li")).toHaveCount(0);
});
test.describe("native fallback",()=>{
  test.use({javaScriptEnabled:false});
  test("UXR-5A preserves native anchors and existing content without script",async({page})=>{
    await page.goto(route);
    await expect(id(page,"workspace-modes")).not.toHaveAttribute("role","tablist");
    await expect(page.locator(".decision-workspace").filter({visible:true})).toHaveCount(4);
    await id(page,"tab-workbooks").click();
    await expect(page).toHaveURL(/#f4a-workbooks$/);
    await expect(page.locator("#f4-workbook-title")).toBeVisible();
    await id(page,"tab-practice").click();
    await expect(page).toHaveURL(/#f4a-practice-view$/);
    await expect(id(page,"D2")).toBeVisible();
  });
});
