import {test,expect} from "@playwright/test";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
const root="/Office_work/Excel_study/";
const route=root+"Section_5_Lookups.html";
const names=["Study","Practice","Quiz","Workbooks"];
const tab=(page,name)=>page.getByRole("tab",{name,exact:true});
const id=(page,name)=>page.locator("#f4c-"+name);
const pins=JSON.parse(await readFile(new URL("../fixtures/excel-workbook-release-v1.json",import.meta.url),"utf8")).files;
const x="=XLOOKUP(E2,A2:A4,C2:C4)",v="=VLOOKUP(E2,A2:C4,3,FALSE)";
const count=page=>id(page,"history").locator(":scope > li");
test.beforeEach(async({page})=>{
  await page.route("**/*",r=>r.request().url().startsWith("http://127.0.0.1:4173/")?r.continue():r.abort());
});
async function selected(page,name){
  for(const other of names){
    await expect(tab(page,other)).toHaveAttribute("aria-selected",String(other===name));
    await expect(tab(page,other)).toHaveAttribute("tabindex",other===name?"0":"-1");
  }
  await expect(page.locator(".lookup-workspace").filter({visible:true})).toHaveCount(1);
  await expect(id(page,{Study:"study",Practice:"practice-view",Quiz:"quiz-view",Workbooks:"workbooks"}[name])).toBeVisible();
}
async function noOverflow(page){
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
}
const datasets={
  "guided-x":{A2:"JP-204",A3:"JP-101",A4:"JP-307",C2:"2400",C3:"1800",C4:"1600",E2:"JP-101"},
  "independent-x":{A2:"JP-307",A3:"JP-204",A4:"JP-101",C2:"1750",C3:"2650",C4:"1950",E2:"JP-204"},
  "guided-v":{A2:"JP-204",A3:"JP-101",A4:"JP-307",C2:"2410",C3:"1820",C4:"1630",E2:"JP-307"},
  "independent-v":{A2:"JP-307",A3:"JP-204",A4:"JP-101",C2:"1780",C3:"2660",C4:"1970",E2:"JP-101"}
};
async function fixture(page,mode,kind){
  await expect(id(page,mode)).toHaveAttribute("aria-pressed","true");
  await expect(id(page,"lesson")).toHaveValue(kind==="x"?"xlookup-exact":"vlookup-exact");
  for(const [cell,value] of Object.entries(datasets[mode+"-"+kind]))await expect(id(page,cell)).toHaveValue(value);
  for(const row of [2,3,4])await expect(id(page,"B"+row)).not.toHaveValue("");
}
async function visibleStatus(page,button,ids){
  await expect(id(page,button)).toBeFocused();
  for(const key of ids){
    await expect(id(page,key)).not.toHaveText("");
    await expect.poll(()=>id(page,key).evaluate(n=>{
      const range=document.createRange();range.selectNodeContents(n);
      const boxes=[...range.getClientRects()];
      return boxes.length>0&&boxes.every(r=>r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth);
    })).toBe(true);
  }
}
async function result(page,value,cell){
  await expect(id(page,"result")).toHaveText(value);
  await expect(id(page,"match")).toContainText("Returned from "+cell+".");
  for(const row of [2,3,4]){
    const amount=id(page,"cell-C"+row);
    if(cell==="C"+row)await expect(amount).toHaveClass(/matched-amount/);
    else await expect(amount).not.toHaveClass(/matched-amount/);
  }
}
for(const [width,height] of [[320,568],[390,844],[667,375],[820,1180],[1280,900]]){
  test("UXR-5C lookup layout at "+width+"x"+height,async({page})=>{
    await page.setViewportSize({width,height});await page.goto(route);await selected(page,"Study");
    await expect(page.locator(".lookup-concept-cards>div")).toHaveCount(2);
    for(const name of names){
      await tab(page,name).click();await selected(page,name);await noOverflow(page);
      for(const other of names){
        const box=await tab(page,other).boundingBox();
        expect(box.height).toBeGreaterThanOrEqual(44);expect(box.width).toBeGreaterThanOrEqual(44);
      }
    }
    await tab(page,"Practice").click();await expect(page.getByRole("group",{name:"Excel practice commands"})).toBeVisible();
    await expect(id(page,"hint")).toBeVisible();await fixture(page,"guided","x");
    const size=await id(page,"sheet").evaluate(n=>({client:n.clientWidth,scroll:n.scrollWidth}));
    if(width<=390)expect(size.scroll).toBeGreaterThan(size.client);
    for(const name of ["scenario","lesson","A2","B2","C2","E2","F2","preview","submit","reset"]){
      const box=await id(page,name).boundingBox();expect(box.height).toBeGreaterThanOrEqual(44);expect(box.width).toBeGreaterThanOrEqual(44);
    }
    await id(page,"lesson").selectOption("vlookup-exact");await fixture(page,"guided","v");
    await id(page,"independent").click();await fixture(page,"independent","v");await expect(id(page,"hint")).toBeHidden();
    await noOverflow(page);
  });
}
test("UXR-5C legacy links, keyboard, history and workbook context",async({page})=>{
  await page.setViewportSize({width:667,height:375});
  for(const [fragment,name] of [["f4c-practice","Practice"],["f4c-F2","Practice"],["f4c-lesson","Practice"],["f4c-history-title","Practice"],["f4-workbook-title","Workbooks"],["f4c-scenario","Workbooks"],["f4c-question","Quiz"],["f4c-concept","Study"],["unknown","Study"]]){
    await page.goto(route+"#"+fragment);await selected(page,name);await expect(page).toHaveURL(new RegExp("#"+fragment+"$"));
  }
  await page.goto(root+"index.html#practice");await page.getByRole("link",{name:"Open lookup practice"}).click();
  await expect(page).toHaveURL(/#f4c-practice$/);await selected(page,"Practice");
  await tab(page,"Practice").focus();await page.keyboard.press("ArrowRight");await selected(page,"Quiz");await expect(tab(page,"Quiz")).toBeFocused();
  await id(page,"choices").locator("input").first().focus();await page.goBack();await selected(page,"Practice");await expect(tab(page,"Practice")).toBeFocused();
  await page.goForward();await selected(page,"Quiz");await expect(tab(page,"Quiz")).toBeFocused();
  await page.keyboard.press("End");await selected(page,"Workbooks");await page.locator("#f4-change-example").click();
  await expect(page).toHaveURL(/#f4c-scenario$/);await selected(page,"Workbooks");
  await id(page,"scenario").selectOption("mechanical-engineering");await expect(page.locator("#f4-workbook-context")).toHaveText("Mechanical engineering");
  await page.getByRole("link",{name:"Return to lookup practice →",exact:true}).click();
  await selected(page,"Practice");await expect(tab(page,"Practice")).toBeFocused();await noOverflow(page);
});
test("UXR-5C visible preview, matched cells, exact errors and independent scores",async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto(route+"#f4c-practice");
  await id(page,"independent").click();await fixture(page,"independent","x");await expect(id(page,"hint")).toBeHidden();
  await id(page,"F2").fill("=XLOOKUP(");await id(page,"preview").click();
  await expect(id(page,"result")).toHaveText("Check formula or inputs");await visibleStatus(page,"preview",["result","match"]);
  await expect(id(page,"F2")).toHaveValue("=XLOOKUP(");await expect(count(page)).toHaveCount(0);
  await id(page,"F2").fill(x);await id(page,"preview").click();await result(page,"2650 JPY","C3");
  await visibleStatus(page,"preview",["result","match"]);await expect(count(page)).toHaveCount(0);
  await id(page,"C3").fill("0");await expect(id(page,"result")).toHaveText("—");
  await id(page,"preview").click();await result(page,"0 JPY","C3");
  await id(page,"E2").fill("MISSING-999");await id(page,"preview").click();await expect(id(page,"result")).toHaveText("#N/A");
  await expect(id(page,"match")).toContainText("No exact code match");await expect(page.locator(".matched-amount")).toHaveCount(0);await expect(count(page)).toHaveCount(0);
  await id(page,"C3").fill("2650");await id(page,"E2").fill("JP-204");
  await id(page,"submit").click();await expect(id(page,"feedback")).toHaveText("Task score: 6 / 6");await visibleStatus(page,"submit",["feedback"]);
  await expect(id(page,"progress")).toContainText("1 / 10");await expect(count(page)).toHaveCount(1);
  await id(page,"lesson").selectOption("vlookup-exact");await fixture(page,"independent","v");
  await expect(id(page,"F2")).toHaveValue("");await expect(id(page,"result")).toHaveText("—");
  await id(page,"F2").fill("=VLOOKUP(E2,A2:C4,3,TRUE)");await id(page,"preview").click();
  await expect(id(page,"result")).toHaveText("Check formula or inputs");await visibleStatus(page,"preview",["result","match"]);await expect(count(page)).toHaveCount(1);
  await id(page,"F2").fill(v);await id(page,"submit").click();await result(page,"1970 JPY","C4");
  await expect(id(page,"feedback")).toHaveText("Task score: 6 / 6");await visibleStatus(page,"submit",["feedback"]);
  await expect(id(page,"progress")).toContainText("2 / 10");await expect(count(page)).toHaveCount(2);
  const snapshot=await id(page,"history").textContent();await id(page,"reset").click();
  await expect(id(page,"feedback")).toContainText("Worksheet reset.");await visibleStatus(page,"reset",["feedback"]);
  await fixture(page,"independent","v");await expect(id(page,"F2")).toHaveValue("");await expect(id(page,"result")).toHaveText("—");
  await expect(page.locator(".matched-amount")).toHaveCount(0);await expect(id(page,"history")).toHaveText(snapshot);
});
test("UXR-5C loaded offline lookup worksheet, selected lesson, quiz and pinned downloads",async({page,context})=>{
  await page.setViewportSize({width:390,height:844});const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(route+"#f4c-practice");await id(page,"lesson").selectOption("vlookup-exact");await id(page,"independent").click();await fixture(page,"independent","v");
  const editor=await id(page,"F2").elementHandle();
  await id(page,"F2").fill(v);await id(page,"submit").click();await result(page,"1970 JPY","C4");await expect(id(page,"feedback")).toHaveText("Task score: 6 / 6");
  const snapshot=await id(page,"history").textContent();
  await context.setOffline(true);
  try{
    await tab(page,"Study").click();await tab(page,"Quiz").click();
    await id(page,"choices").locator("input").last().check();await id(page,"check-quiz").click();
    await expect(id(page,"quiz-feedback")).toContainText("Correct");const quiz=await id(page,"quiz-feedback").textContent();
    await tab(page,"Workbooks").click();await expect(page.locator("#f4-workbook-context")).toHaveText("Japan–Philippines second-hand trading");
    await page.getByText("After practice: review the solutions",{exact:true}).click();
    for(const kind of ["practice","solution"]){
      const pin=pins.find(p=>p.family==="F4"&&p.scenario==="jp-ph-trade"&&p.kind===kind);expect(pin).toBeTruthy();
      const pending=page.waitForEvent("download");
      await page.locator(kind==="practice"?"#f4-download":"#f4-solution").click();
      const download=await pending,bytes=await readFile(await download.path());
      expect(download.suggestedFilename()).toBe(pin.filename);expect(bytes.length).toBe(pin.bytes);expect(createHash("sha256").update(bytes).digest("hex")).toBe(pin.sha256);
    }
    await page.setViewportSize({width:820,height:1180});await page.getByRole("link",{name:"Return to lookup practice →",exact:true}).click();await selected(page,"Practice");
    expect(await editor.evaluate(n=>n===document.getElementById("f4c-F2"))).toBe(true);
    await fixture(page,"independent","v");await expect(id(page,"F2")).toHaveValue(v);await result(page,"1970 JPY","C4");
    await expect(id(page,"history")).toHaveText(snapshot);await expect(id(page,"feedback")).toHaveText("Task score: 6 / 6");
    await tab(page,"Quiz").click();await expect(id(page,"quiz-feedback")).toHaveText(quiz);await tab(page,"Practice").click();
    await expect(id(page,"history")).toHaveText(snapshot);await expect(id(page,"progress")).toContainText("1 / 10");await noOverflow(page);expect(errors).toEqual([]);
  }finally{await context.setOffline(false);}
  await page.reload();await selected(page,"Practice");await expect(count(page)).toHaveCount(0);await fixture(page,"guided","x");
});
test.describe("native fallback",()=>{
  test.use({javaScriptEnabled:false});
  test("UXR-5C native anchors and original content without script",async({page})=>{
    await page.goto(route);await expect(id(page,"workspace-modes")).not.toHaveAttribute("role","tablist");
    await expect(page.locator(".lookup-workspace").filter({visible:true})).toHaveCount(4);
    await id(page,"tab-workbooks").click();await expect(page).toHaveURL(/#f4c-workbooks$/);await expect(page.locator("#f4-workbook-title")).toBeVisible();
    await id(page,"tab-practice").click();await expect(page).toHaveURL(/#f4c-practice-view$/);await expect(id(page,"F2")).toBeVisible();
  });
});
