import {test,expect} from "@playwright/test";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";

const route="/Office_work/Excel_study/Section_4_Study.html";
const names=["Study","Practice","Quiz","Workbooks"];
const tab=(page,name)=>page.getByRole("tab",{name,exact:true});
const id=(page,name)=>page.locator("#f3-"+name);
const pins=JSON.parse(await readFile(new URL("../fixtures/excel-workbook-release-v1.json",import.meta.url),"utf8")).files;
const rows=page=>id(page,"sheet").locator("[data-row-id]").evaluateAll(nodes=>nodes.map(n=>({
  id:n.dataset.rowId,values:[...n.querySelectorAll("[data-column]")].map(c=>[c.dataset.column,c.dataset.rawValue])
})));
test.beforeEach(async({page})=>{
  await page.route("**/*",r=>r.request().url().startsWith("http://127.0.0.1:4173/")?r.continue():r.abort());
});
async function selected(page,name){
  for(const other of names){
    await expect(tab(page,other)).toHaveAttribute("aria-selected",String(other===name));
    await expect(tab(page,other)).toHaveAttribute("tabindex",other===name?"0":"-1");
  }
  await expect(page.locator(".table-workspace").filter({visible:true})).toHaveCount(1);
  await expect(id(page,name==="Quiz"?"quiz-view":name.toLowerCase())).toBeVisible();
}
async function noOverflow(page){
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
}
for(const [width,height] of [[320,568],[390,844],[667,375],[820,1180],[1280,900]]){
  test("UXR-4 business table layout at "+width+"x"+height,async({page})=>{
    await page.setViewportSize({width,height});
    await page.goto(route);
    await selected(page,"Study");
    await expect(id(page,"concept")).toBeVisible();
    await expect(id(page,"excel-steps")).not.toHaveText("");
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
    await expect(page.getByRole("group",{name:"Excel practice tools"})).toBeVisible();
    await expect(id(page,"sheet").locator("[data-row-id]")).toHaveCount(6);
    const size=await id(page,"sheet").evaluate(n=>({client:n.clientWidth,scroll:n.scrollWidth}));
    if(width<=820)expect(size.scroll).toBeGreaterThan(size.client);
    for(const summary of await page.locator(".table-tool > summary").all()){
      const box=await summary.boundingBox();
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
    for(const name of ["format","submit","reset"]){
      const box=await id(page,name).boundingBox();
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.width).toBeGreaterThanOrEqual(44);
    }
    await noOverflow(page);
  });
}
test("UXR-4 legacy fragments, keyboard, history and workbook context",async({page})=>{
  await page.setViewportSize({width:667,height:375});
  for(const [fragment,name] of [["f3-choose-title","Practice"],["f3-format","Practice"],["f3-workbook-title","Workbooks"],["f3-scenario","Workbooks"],["f3-question","Quiz"],["f3-explain","Study"],["unknown","Study"]]){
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
  await expect(page).toHaveURL(/#f3-scenario$/);
  await selected(page,"Workbooks");
  await id(page,"scenario").selectOption("mechanical-engineering");
  await expect(id(page,"workbook-context")).toHaveText("Mechanical engineering");
  await page.getByRole("link",{name:"Return to practice →",exact:true}).click();
  await selected(page,"Practice");
  await expect(tab(page,"Practice")).toBeFocused();
  await noOverflow(page);
});
test("UXR-4 explicit tool actions show the original operation feedback beside the initiating control",async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto(route+"#f3-practice");
  await id(page,"lesson").selectOption("create-table");
  await id(page,"independent").click();
  const initial=await rows(page);
  await id(page,"table-name").fill("Two Words");
  await id(page,"table-name").press("Enter");
  await expect(id(page,"feedback")).toContainText("Change not applied.");
  const mirror=id(page,"tool-feedback");
  await expect(mirror).toHaveText(await id(page,"feedback").textContent());
  await expect(mirror).toBeVisible();
  await expect(mirror).toHaveAttribute("aria-hidden","true");
  expect(await mirror.evaluate(n=>n.previousElementSibling?.contains(document.getElementById("f3-create-table")))).toBe(true);
  expect(await rows(page)).toEqual(initial);
  await expect(id(page,"history").locator("li")).toHaveCount(0);
  await id(page,"table-name").fill("PracticeItems");
  await expect(mirror).toBeHidden();
  await id(page,"create-table").click();
  await expect(mirror).toContainText("Table settings applied");
  await expect(mirror).toHaveText(await id(page,"feedback").textContent());
  await expect.poll(()=>mirror.evaluate(n=>{
    const range=document.createRange();range.selectNodeContents(n);
    return [...range.getClientRects()].every(r=>r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth);
  })).toBe(true);
  await expect(id(page,"create-table")).toBeFocused();
  await expect(id(page,"history").locator("li")).toHaveCount(0);
  await id(page,"submit").click();
  await expect(id(page,"results")).toContainText("Task score: 5 / 5");
  await expect(id(page,"history").locator("li")).toHaveCount(1);
  await expect(page.locator("#f3-tool-feedback")).toHaveCount(1);
  await id(page,"reset").click();
  await expect(mirror).toContainText("Worksheet reset");
  await expect(id(page,"history").locator("li")).toHaveCount(1);
  await noOverflow(page);
});
test("UXR-4 existing table, unapplied draft, quiz and pinned workbook survive loaded offline view changes",async({page,context})=>{
  await page.setViewportSize({width:390,height:844});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(route+"#f3-practice");
  await id(page,"lesson").selectOption("filter-records");
  await id(page,"independent").click();
  const sheet=await id(page,"sheet").elementHandle(),form=await id(page,"filter-form").elementHandle();
  const before=await rows(page);
  expect(before).toHaveLength(6);
  await id(page,"filter-status").selectOption("Ready");
  await id(page,"filter-minimum").fill("5");
  await id(page,"filter").click();
  const expected=before.filter(row=>{
    const v=Object.fromEntries(row.values);return v.status==="Ready"&&Number(v.quantity)>=5;
  });
  expect(await rows(page)).toEqual(expected);
  await expect(id(page,"history").locator("li")).toHaveCount(0);
  await id(page,"filter-minimum").fill("99");
  await context.setOffline(true);
  try{
    await tab(page,"Study").click();
    await tab(page,"Quiz").click();
    await id(page,"options").locator("input").first().check();
    await id(page,"quiz").locator("button[type=submit]").click();
    const quizFeedback=await id(page,"quiz-feedback").textContent();
    await tab(page,"Workbooks").click();
    await expect(id(page,"workbook-context")).toHaveText("Japan–Philippines second-hand trading");
    const pin=pins.find(p=>p.family==="F3"&&p.scenario==="jp-ph-trade"&&p.kind==="practice");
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
    expect(await sheet.evaluate(n=>n===document.getElementById("f3-sheet"))).toBe(true);
    expect(await form.evaluate(n=>n===document.getElementById("f3-filter-form"))).toBe(true);
    await expect(id(page,"filter-minimum")).toHaveValue("99");
    expect(await rows(page)).toEqual(expected);
    await id(page,"filter-minimum").fill("5");
    await id(page,"submit").click();
    await expect(id(page,"results")).toContainText("Task score: 5 / 5");
    await expect(id(page,"progress")).toContainText("1 / 5");
    await expect(id(page,"history").locator("li")).toHaveCount(1);
    const history=await id(page,"history").textContent();
    await tab(page,"Quiz").click();
    await expect(id(page,"quiz-feedback")).toHaveText(quizFeedback);
    await tab(page,"Practice").click();
    await expect(id(page,"results")).toContainText("Task score: 5 / 5");
    await id(page,"clear-filter").click();
    expect(await rows(page)).toEqual(before);
    await expect(id(page,"history")).toHaveText(history);
    await noOverflow(page);
    expect(errors).toEqual([]);
  }finally{await context.setOffline(false);}
  await page.reload();
  await selected(page,"Practice");
  await expect(id(page,"history").locator("li")).toHaveCount(0);
});
test.describe("native fallback",()=>{
  test.use({javaScriptEnabled:false});
  test("UXR-4 preserves the original areas and native anchors without script",async({page})=>{
    await page.goto(route);
    await expect(id(page,"workspace-modes")).not.toHaveAttribute("role","tablist");
    await expect(page.locator(".table-workspace").filter({visible:true})).toHaveCount(4);
    await id(page,"tab-workbooks").click();
    await expect(page).toHaveURL(/#f3-workbooks$/);
    await expect(id(page,"workbook-title")).toBeVisible();
    await id(page,"tab-practice").click();
    await expect(page).toHaveURL(/#f3-practice$/);
    await expect(id(page,"sheet")).toBeVisible();
    await expect(id(page,"format-panel")).toBeVisible();
  });
});
