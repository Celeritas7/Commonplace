import {test,expect} from "@playwright/test";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";

const route="/Office_work/Excel_study/Section_3_Study.html";
const names=["Study","Practice","Quiz","Workbooks"];
const tab=(page,name)=>page.getByRole("tab",{name,exact:true});
const id=(page,name)=>page.locator("#f2-"+name);
const pins=JSON.parse(await readFile(new URL("../fixtures/excel-workbook-release-v1.json",import.meta.url),"utf8")).files;

test.beforeEach(async ({page})=>{
  await page.route("**/*",r=>r.request().url().startsWith("http://127.0.0.1:4173/")?r.continue():r.abort());
});
async function selected(page,name){
  for(const other of names){
    await expect(tab(page,other)).toHaveAttribute("aria-selected",String(other===name));
    await expect(tab(page,other)).toHaveAttribute("tabindex",other===name?"0":"-1");
  }
  await expect(page.locator(".reference-workspace").filter({visible:true})).toHaveCount(1);
  await expect(id(page,name==="Quiz"?"quiz-view":name.toLowerCase())).toBeVisible();
}
async function noOverflow(page){
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
}
for(const [width,height] of [[320,568],[390,844],[667,375],[820,1180],[1280,900]]){
  test("UXR-3 responsive reference workspace at "+width+"x"+height,async({page})=>{
    await page.setViewportSize({width,height});
    await page.goto(route);
    await selected(page,"Study");
    await expect(id(page,"concept")).toBeVisible();
    await expect(id(page,"example")).toContainText("Example:");
    for(const name of names){
      await tab(page,name).click();
      await selected(page,name);
      await noOverflow(page);
      for(const other of names){
        const rect=await tab(page,other).boundingBox();
        expect(rect.height).toBeGreaterThanOrEqual(44);
        expect(rect.width).toBeGreaterThanOrEqual(44);
      }
    }
    await tab(page,"Practice").click();
    for(const name of ["copy","apply","submit","reset","source-formula"]){
      const rect=await id(page,name).boundingBox();
      expect(rect.height).toBeGreaterThanOrEqual(44);
      expect(rect.width).toBeGreaterThanOrEqual(44);
    }
    await expect(page.getByRole("group",{name:"Excel reference practice commands"})).toBeVisible();
    const sizes=await id(page,"sheet").evaluate(n=>({client:n.clientWidth,scroll:n.scrollWidth}));
    if(width<=390)expect(sizes.scroll).toBeGreaterThan(sizes.client);
    await noOverflow(page);
  });
}
test("UXR-3 legacy fragments, shared selector, keyboard and history keep the correct pane",async({page})=>{
  await page.setViewportSize({width:667,height:375});
  for(const [fragment,name] of [["f2-choose-title","Practice"],["f2-copy","Practice"],["f2-workbook-title","Workbooks"],["f2-scenario","Workbooks"],["f2-question","Quiz"],["f2-example","Study"],["unknown","Study"]]){
    await page.goto(route+"#"+fragment);
    await selected(page,name);
    await expect(page).toHaveURL(new RegExp("#"+fragment+"$"));
  }
  await tab(page,"Practice").click();
  await tab(page,"Practice").focus();
  await page.keyboard.press("ArrowRight");
  await selected(page,"Quiz");
  await expect(tab(page,"Quiz")).toBeFocused();
  await id(page,"options").locator("input").first().focus();
  await page.goBack();
  await selected(page,"Practice");
  await expect(tab(page,"Practice")).toBeFocused();
  await page.goForward();
  await selected(page,"Quiz");
  await expect(tab(page,"Quiz")).toBeFocused();
  await page.keyboard.press("End");
  await selected(page,"Workbooks");
  await page.getByRole("link",{name:"Change example",exact:true}).click();
  await selected(page,"Workbooks");
  await expect(page).toHaveURL(/#f2-scenario$/);
  await id(page,"scenario").selectOption("mechanical-engineering");
  await expect(id(page,"workbook-context")).toHaveText("Mechanical engineering");
  await page.getByRole("link",{name:"Return to practice →",exact:true}).click();
  await selected(page,"Practice");
  await expect(tab(page,"Practice")).toBeFocused();
  await noOverflow(page);
});
test("UXR-3 one live copy worksheet, grading, quiz and pinned workbook survive offline view changes",async({page,context})=>{
  await page.setViewportSize({width:390,height:844});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(route);
  await tab(page,"Practice").click();
  await id(page,"lesson").selectOption("mixed-quotation");
  await id(page,"independent").click();
  const form=await id(page,"form").elementHandle(),source=await id(page,"source-formula").elementHandle();
  await id(page,"source-formula").fill("=$B3*C$2");
  await id(page,"copy").click();
  await expect(page.locator('[data-formula-cell="D4"]')).toHaveValue("=$B4*D$2");
  await id(page,"apply").click();
  await expect(id(page,"feedback")).toContainText("Calculated all 4 answer cells");
  await expect(id(page,"results")).toBeEmpty();
  await expect(id(page,"history").locator("li")).toHaveCount(0);
  const outputs=await page.locator("[data-result-cell]").allTextContents();
  await context.setOffline(true);
  try{
    await tab(page,"Study").click();
    await tab(page,"Quiz").click();
    await id(page,"options").locator("input").first().check();
    await id(page,"quiz").locator("button[type=submit]").click();
    const feedback=await id(page,"quiz-feedback").textContent();
    await tab(page,"Workbooks").click();
    await expect(id(page,"workbook-context")).toHaveText("Japan–Philippines second-hand trading");
    const pin=pins.find(p=>p.family==="F2"&&p.scenario==="jp-ph-trade"&&p.kind==="practice");
    expect(pin).toBeTruthy();
    const pending=page.waitForEvent("download");
    await id(page,"download").click();
    const download=await pending,bytes=await readFile(await download.path());
    expect(download.suggestedFilename()).toBe(pin.filename);
    expect(bytes.length).toBe(pin.bytes);
    expect(createHash("sha256").update(bytes).digest("hex")).toBe(pin.sha256);
    await page.setViewportSize({width:820,height:1180});
    await page.getByRole("link",{name:"Return to practice →",exact:true}).click();
    await selected(page,"Practice");
    expect(await form.evaluate(n=>n===document.getElementById("f2-form"))).toBe(true);
    expect(await source.evaluate(n=>n===document.getElementById("f2-source-formula"))).toBe(true);
    await expect(id(page,"source-formula")).toHaveValue("=$B3*C$2");
    expect(await page.locator("[data-result-cell]").allTextContents()).toEqual(outputs);
    await id(page,"submit").click();
    await expect(id(page,"results")).toContainText("Task score: 9 / 9");
    await expect(id(page,"progress")).toContainText("1 / 4");
    await expect(id(page,"history").locator("li")).toHaveCount(1);
    await tab(page,"Quiz").click();
    await expect(id(page,"quiz-feedback")).toHaveText(feedback);
    await tab(page,"Practice").click();
    await expect(id(page,"results")).toContainText("Task score: 9 / 9");
    await expect(id(page,"history").locator("li")).toHaveCount(1);
    await id(page,"reset").click();
    await expect(id(page,"source-formula")).toHaveValue("");
    await expect(id(page,"history").locator("li")).toHaveCount(1);
    await noOverflow(page);
    expect(errors).toEqual([]);
  }finally{await context.setOffline(false);}
  await page.reload();
  await selected(page,"Practice");
  await expect(id(page,"history").locator("li")).toHaveCount(0);
});
test.describe("native fallback",()=>{
  test.use({javaScriptEnabled:false});
  test("UXR-3 all original areas remain reachable by native anchors",async({page})=>{
    await page.goto(route);
    await expect(id(page,"workspace-modes")).not.toHaveAttribute("role","tablist");
    await expect(page.locator(".reference-workspace").filter({visible:true})).toHaveCount(4);
    await id(page,"tab-workbooks").click();
    await expect(page).toHaveURL(/#f2-workbooks$/);
    await expect(id(page,"workbook-title")).toBeVisible();
    await id(page,"tab-practice").click();
    await expect(page).toHaveURL(/#f2-practice$/);
    await expect(id(page,"form")).toBeVisible();
  });
});
