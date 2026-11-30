import {test,expect} from "@playwright/test";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
const root="/Office_work/Excel_study/";
const route=root+"Section_5_Conditional_Formatting.html";
const names=["Study","Practice","Quiz","Workbooks"];
const tab=(page,name)=>page.getByRole("tab",{name,exact:true});
const id=(page,name)=>page.locator("#f4b-"+name);
const pins=JSON.parse(await readFile(new URL("../fixtures/excel-workbook-release-v1.json",import.meta.url),"utf8")).files;
test.beforeEach(async({page})=>{
  await page.route("**/*",r=>r.request().url().startsWith("http://127.0.0.1:4173/")?r.continue():r.abort());
});
async function selected(page,name){
  for(const other of names){
    await expect(tab(page,other)).toHaveAttribute("aria-selected",String(other===name));
    await expect(tab(page,other)).toHaveAttribute("tabindex",other===name?"0":"-1");
  }
  await expect(page.locator(".conditional-workspace").filter({visible:true})).toHaveCount(1);
  await expect(id(page,{Study:"study",Practice:"practice-view",Quiz:"quiz-view",Workbooks:"workbooks"}[name])).toBeVisible();
}
async function noOverflow(page){
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
}
async function rule(page,threshold="7"){
  await id(page,"range").selectOption("B2:B4");
  await id(page,"operator").selectOption("lt");
  await id(page,"threshold").fill(threshold);
  await id(page,"style").selectOption("red");
}
async function fixture(page,mode){
  if(mode==="independent")await id(page,"independent").click();
  const expected=mode==="independent"?["7","9","4"]:["6","3","5"];
  for(const [i,value] of expected.entries())await expect(id(page,"B"+(i+2))).toHaveValue(value);
  await expect(id(page,"task")).toContainText("Target: "+(mode==="independent"?"7":"5")+" items.");
}
async function visibleFeedback(page,button,expected){
  await expect(id(page,"feedback")).toContainText(expected);
  await expect(id(page,button)).toBeFocused();
  await expect.poll(()=>id(page,"feedback").evaluate(n=>{
    const range=document.createRange();range.selectNodeContents(n);
    const boxes=[...range.getClientRects()];
    return boxes.length>0&&boxes.every(r=>r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth);
  })).toBe(true);
}
for(const [width,height] of [[320,568],[390,844],[667,375],[820,1180],[1280,900]]){
  test("UXR-5B conditional formatting layout at "+width+"x"+height,async({page})=>{
    await page.setViewportSize({width,height});
    await page.goto(route);
    await selected(page,"Study");
    await expect(id(page,"concept")).toBeVisible();
    await expect(page.locator(".conditional-examples>div")).toHaveCount(3);
    for(const name of names){
      await tab(page,name).click();await selected(page,name);await noOverflow(page);
      for(const other of names){
        const box=await tab(page,other).boundingBox();
        expect(box.height).toBeGreaterThanOrEqual(44);expect(box.width).toBeGreaterThanOrEqual(44);
      }
    }
    await tab(page,"Practice").click();
    await expect(page.getByRole("group",{name:"Home · Conditional Formatting"})).toBeVisible();
    await expect(id(page,"hint")).toBeVisible();
    const size=await id(page,"sheet").evaluate(n=>({client:n.clientWidth,scroll:n.scrollWidth}));
    if(width<=390)expect(size.scroll).toBeGreaterThan(size.client);
    for(const name of ["B2","B3","B4","range","operator","threshold","style","apply","clear","submit","reset"]){
      const box=await id(page,name).boundingBox();
      expect(box.height).toBeGreaterThanOrEqual(44);expect(box.width).toBeGreaterThanOrEqual(44);
    }
    await fixture(page,"guided");
    await fixture(page,"independent");
    await expect(id(page,"hint")).toBeHidden();
    await noOverflow(page);
  });
}
test("UXR-5B legacy links, keyboard, history and workbook context",async({page})=>{
  await page.setViewportSize({width:667,height:375});
  for(const [fragment,name] of [["f4b-practice","Practice"],["f4b-threshold","Practice"],["f4b-history-title","Practice"],["f4-workbook-title","Workbooks"],["f4b-scenario","Workbooks"],["f4b-question","Quiz"],["f4b-concept","Study"],["unknown","Study"]]){
    await page.goto(route+"#"+fragment);await selected(page,name);
    await expect(page).toHaveURL(new RegExp("#"+fragment+"$"));
  }
  await page.goto(root+"index.html#practice");
  await page.getByRole("link",{name:"Open conditional formatting practice"}).click();
  await expect(page).toHaveURL(/#f4b-practice$/);await selected(page,"Practice");
  await tab(page,"Practice").focus();await page.keyboard.press("ArrowRight");
  await selected(page,"Quiz");await expect(tab(page,"Quiz")).toBeFocused();
  await id(page,"choices").locator("input").first().focus();
  await page.goBack();await selected(page,"Practice");await expect(tab(page,"Practice")).toBeFocused();
  await page.goForward();await selected(page,"Quiz");await expect(tab(page,"Quiz")).toBeFocused();
  await page.keyboard.press("End");await selected(page,"Workbooks");
  await page.locator("#f4-change-example").click();
  await expect(page).toHaveURL(/#f4b-scenario$/);await selected(page,"Workbooks");
  await id(page,"scenario").selectOption("mechanical-engineering");
  await expect(page.locator("#f4-workbook-context")).toHaveText("Mechanical engineering");
  await page.getByRole("link",{name:"Return to conditional-formatting practice →",exact:true}).click();
  await selected(page,"Practice");await expect(tab(page,"Practice")).toBeFocused();await noOverflow(page);
});
test("UXR-5B active rule, invalid draft, grading and command feedback",async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto(route+"#f4b-practice");
  await fixture(page,"independent");await expect(id(page,"hint")).toBeHidden();
  await rule(page);await expect(id(page,"active")).toHaveText("No rule applied.");
  await expect(id(page,"draft-status")).toContainText("Unapplied");
  await id(page,"apply").click();await visibleFeedback(page,"apply","Rule applied.");
  for(const row of [2,3])await expect(id(page,"state-"+row)).toHaveText("Not highlighted");
  await expect(id(page,"state-4")).toHaveText("Highlighted");await expect(id(page,"cell-4")).toHaveClass(/highlight-red/);
  await id(page,"threshold").fill("invalid");await id(page,"apply").click();
  await visibleFeedback(page,"apply","Previous applied rule retained.");
  await expect(id(page,"active")).toContainText("less than 7");
  await expect(id(page,"threshold")).toHaveValue("invalid");
  await expect(id(page,"state-4")).toHaveText("Highlighted");
  await id(page,"operator").selectOption("lte");await id(page,"threshold").fill("7");
  await expect(id(page,"draft-status")).toContainText("Unapplied");
  await expect(id(page,"state-2")).toHaveText("Not highlighted");
  await expect(id(page,"history").locator(":scope > li")).toHaveCount(0);
  await id(page,"submit").click();await visibleFeedback(page,"submit","Task score: 6 / 6 (applied rule)");
  await expect(id(page,"progress")).toContainText("1 / 5");await expect(id(page,"criteria").locator("li.correct")).toHaveCount(6);
  const snapshot=await id(page,"history").textContent();
  await id(page,"B2").fill("6");await expect(id(page,"state-2")).toHaveText("Highlighted");
  await id(page,"B3").fill("invalid");await expect(id(page,"B3")).toHaveAttribute("aria-invalid","true");
  await expect(id(page,"state-3")).toHaveText("Invalid value");
  await id(page,"clear").click();await visibleFeedback(page,"clear","Rule cleared.");
  await expect(id(page,"B2")).toHaveValue("6");await expect(id(page,"B3")).toHaveValue("invalid");
  await expect(id(page,"state-4")).toHaveText("No rule");await expect(id(page,"active")).toHaveText("No rule applied.");
  await expect(id(page,"history")).toHaveText(snapshot);
  await id(page,"reset").click();await visibleFeedback(page,"reset","Worksheet reset.");
  for(const [i,value] of ["7","9","4"].entries())await expect(id(page,"B"+(i+2))).toHaveValue(value);
  await expect(id(page,"B3")).toHaveAttribute("aria-invalid","false");
  await expect(id(page,"threshold")).toHaveValue("");
  await expect(id(page,"history")).toHaveText(snapshot);
});
test("UXR-5B loaded offline worksheet, unapplied draft, quiz and pinned F4 downloads",async({page,context})=>{
  await page.setViewportSize({width:390,height:844});const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(route+"#f4b-practice");await fixture(page,"independent");
  const editor=await id(page,"B2").elementHandle();
  await rule(page);await id(page,"apply").click();await id(page,"submit").click();
  await expect(id(page,"feedback")).toContainText("6 / 6");
  const history=await id(page,"history").textContent();
  await id(page,"threshold").fill("8");
  await context.setOffline(true);
  try{
    await tab(page,"Study").click();await tab(page,"Quiz").click();
    await id(page,"choices").locator("input").first().check();await id(page,"check-quiz").click();
    await expect(id(page,"quiz-feedback")).toContainText("Correct");
    const quiz=await id(page,"quiz-feedback").textContent();
    await tab(page,"Workbooks").click();
    await expect(page.locator("#f4-workbook-context")).toHaveText("Japan–Philippines second-hand trading");
    await page.getByText("After practice: review the solutions",{exact:true}).click();
    for(const kind of ["practice","solution"]){
      const pin=pins.find(p=>p.family==="F4"&&p.scenario==="jp-ph-trade"&&p.kind===kind);expect(pin).toBeTruthy();
      const pending=page.waitForEvent("download");
      await page.locator(kind==="practice"?"#f4-download":"#f4-solution").click();
      const download=await pending,bytes=await readFile(await download.path());
      expect(download.suggestedFilename()).toBe(pin.filename);expect(bytes.length).toBe(pin.bytes);
      expect(createHash("sha256").update(bytes).digest("hex")).toBe(pin.sha256);
    }
    await page.setViewportSize({width:820,height:1180});
    await page.getByRole("link",{name:"Return to conditional-formatting practice →",exact:true}).click();await selected(page,"Practice");
    expect(await editor.evaluate(n=>n===document.getElementById("f4b-B2"))).toBe(true);
    await expect(id(page,"threshold")).toHaveValue("8");await expect(id(page,"draft-status")).toContainText("Unapplied");
    await expect(id(page,"active")).toContainText("less than 7");
    await expect(id(page,"state-2")).toHaveText("Not highlighted");await expect(id(page,"state-4")).toHaveText("Highlighted");
    await expect(id(page,"hint")).toBeHidden();await expect(id(page,"history")).toHaveText(history);
    await id(page,"submit").click();await expect(id(page,"feedback")).toContainText("6 / 6");
    await expect(id(page,"history").locator(":scope > li")).toHaveCount(2);
    await tab(page,"Quiz").click();await expect(id(page,"quiz-feedback")).toHaveText(quiz);
    await tab(page,"Practice").click();await expect(id(page,"feedback")).toContainText("6 / 6");
    await noOverflow(page);expect(errors).toEqual([]);
  }finally{await context.setOffline(false);}
  await page.reload();await selected(page,"Practice");await expect(id(page,"history").locator(":scope > li")).toHaveCount(0);
});
test.describe("native fallback",()=>{
  test.use({javaScriptEnabled:false});
  test("UXR-5B native anchors and original content without script",async({page})=>{
    await page.goto(route);await expect(id(page,"workspace-modes")).not.toHaveAttribute("role","tablist");
    await expect(page.locator(".conditional-workspace").filter({visible:true})).toHaveCount(4);
    await id(page,"tab-workbooks").click();await expect(page).toHaveURL(/#f4b-workbooks$/);
    await expect(page.locator("#f4-workbook-title")).toBeVisible();
    await id(page,"tab-practice").click();await expect(page).toHaveURL(/#f4b-practice-view$/);await expect(id(page,"B2")).toBeVisible();
  });
});
