import {test,expect} from "@playwright/test";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
const root="/Office_work/Excel_study/",route=root+"Section_6_PivotTables.html";
const names=["Study","Practice","Quiz","Workbooks"];
const tab=(page,name)=>page.getByRole("tab",{name,exact:true});
const id=(page,name)=>page.locator("#f5b-"+name);
const pins=JSON.parse(await readFile(new URL("../fixtures/excel-workbook-release-v1.json",import.meta.url),"utf8")).files;
const lessons=["pivot-group-total","pivot-status-count","pivot-filtered-total"];
const count=page=>id(page,"history").locator(":scope > li");
test.beforeEach(async({page})=>{
  await page.route("**/*",r=>r.request().url().startsWith("http://127.0.0.1:4173/")?r.continue():r.abort());
});
async function selected(page,name){
  for(const other of names){
    await expect(tab(page,other)).toHaveAttribute("aria-selected",String(other===name));
    await expect(tab(page,other)).toHaveAttribute("tabindex",other===name?"0":"-1");
  }
  await expect(page.locator(".pivot-workspace").filter({visible:true})).toHaveCount(1);
  await expect(id(page,{Study:"study",Practice:"practice-view",Quiz:"quiz-view",Workbooks:"workbooks"}[name])).toBeVisible();
}
async function noOverflow(page){expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);}
const data={
  guided:[
    ["Used office chairs","Ready","Manila","1800"],["Used rice cookers","Ready","Cebu","2400"],["Used electric fans","Pending","Manila","1600"],
    ["Sample accessories","Ready","Manila","0"],["Used bookshelves","Completed","Cebu","2500"],["Used tables","Pending","Cebu","900"]
  ],
  independent:[
    ["Used electric fans","Ready","Manila","1602"],["Sample accessories","Pending","Manila","0"],["Used bookshelves","Completed","Cebu","2502"],
    ["Used tables","Ready","Cebu","902"],["Used office chairs","Pending","Manila","1802"],["Used rice cookers","Pending","Cebu","2402"]
  ]
};
async function fixture(page,mode,lesson){
  await expect(id(page,mode)).toHaveAttribute("aria-pressed","true");
  await expect(id(page,"lesson")).toHaveValue(lessons[lesson]);
  for(const [i,record] of data[mode].entries()){
    for(const [j,value] of record.entries())await expect(id(page,"ABCD"[j]+(i+2))).toHaveValue(value);
  }
}
async function layout(page,rows="group",columns="none",values="sum-amount",filter="all"){
  for(const [field,value] of Object.entries({rows,columns,values,filter}))await id(page,field).selectOption(value);
}
async function visibleStatus(page,button,key,message,expectedFocus=button){
  const status=id(page,key);await expect(status).toContainText(message);
  await expect(id(page,expectedFocus)).toBeFocused();
  await expect.poll(()=>status.evaluate(n=>{
    const range=document.createRange();range.selectNodeContents(n);
    const boxes=[...range.getClientRects()];
    return boxes.length>0&&boxes.every(r=>r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth);
  })).toBe(true);
}
for(const [width,height] of [[320,568],[390,844],[667,375],[820,1180],[1280,900]]){
  test("UXR-6B PivotTable layout at "+width+"x"+height,async({page})=>{
    await page.setViewportSize({width,height});await page.goto(route);await selected(page,"Study");
    await expect(page.locator(".pivot-concept-cards>div")).toHaveCount(3);
    for(const name of names){
      await tab(page,name).click();await selected(page,name);await noOverflow(page);
      for(const other of names){
        const box=await tab(page,other).boundingBox();expect(box.height).toBeGreaterThanOrEqual(44);expect(box.width).toBeGreaterThanOrEqual(44);
      }
    }
    await tab(page,"Practice").click();await fixture(page,"guided",0);
    await expect(page.getByRole("group",{name:"2 · PivotTable fields"})).toBeVisible();
    await expect(id(page,"hint")).toBeVisible();
    const size=await id(page,"sheet").evaluate(n=>({client:n.clientWidth,scroll:n.scrollWidth}));
    if(width<=390)expect(size.scroll).toBeGreaterThan(size.client);
    await layout(page);await id(page,"apply").click();await expect(id(page,"grand-total")).toHaveText("9200");
    for(const key of ["scenario","lesson","A2","B2","C2","D2","rows","columns","values","filter","apply","refresh","clear","submit","reset"]){
      const box=await id(page,key).boundingBox();expect(box.height).toBeGreaterThanOrEqual(44);expect(box.width).toBeGreaterThanOrEqual(44);
    }
    await id(page,"lesson").selectOption(lessons[1]);await id(page,"independent").click();await fixture(page,"independent",1);
    await expect(id(page,"hint")).toBeHidden();
    await layout(page,"group","status","count-records");await id(page,"apply").click();
    await expect(id(page,"grand-total")).toHaveText("6");
    await expect(id(page,"result").getByRole("table",{name:"PivotTable summary"})).toBeVisible();
    const report=await id(page,"result").evaluate(n=>({client:n.clientWidth,scroll:n.scrollWidth}));
    if(width<=390)expect(report.scroll).toBeGreaterThan(report.client);
    await noOverflow(page);
  });
}
test("UXR-6B legacy links, keyboard, history and workbook context",async({page})=>{
  await page.setViewportSize({width:667,height:375});
  for(const [fragment,name] of [["f5b-practice","Practice"],["f5b-rows","Practice"],["f5b-result","Practice"],["f5b-lesson","Practice"],["f5b-history-title","Practice"],["f5d2-workbook-title","Workbooks"],["f5b-scenario","Workbooks"],["f5b-question","Quiz"],["f5b-concept","Study"],["unknown","Study"]]){
    await page.goto(route+"#"+fragment);await selected(page,name);await expect(page).toHaveURL(new RegExp("#"+fragment+"$"));
  }
  await page.goto(root+"index.html#practice");await page.getByRole("link",{name:"Open PivotTable practice"}).click();
  await expect(page).toHaveURL(/#f5b-practice$/);await selected(page,"Practice");
  await tab(page,"Practice").focus();await page.keyboard.press("ArrowRight");await selected(page,"Quiz");await expect(tab(page,"Quiz")).toBeFocused();
  await id(page,"choices").locator("input").first().focus();await page.goBack();await selected(page,"Practice");await expect(tab(page,"Practice")).toBeFocused();
  await page.goForward();await selected(page,"Quiz");await expect(tab(page,"Quiz")).toBeFocused();
  await page.keyboard.press("End");await selected(page,"Workbooks");await page.getByRole("link",{name:"Change example",exact:true}).click();
  await expect(page).toHaveURL(/#f5b-scenario$/);await selected(page,"Workbooks");
  await id(page,"scenario").selectOption("mechanical-engineering");await expect(page.locator("#f5d2-workbook-context")).toHaveText("Mechanical engineering");
  await page.getByRole("link",{name:"Return to PivotTable practice →",exact:true}).click();await selected(page,"Practice");await expect(tab(page,"Practice")).toBeFocused();await noOverflow(page);
});
test("UXR-6B visible feedback, draft and cached source isolation, independent scores",async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto(route+"#f5b-practice");
  await id(page,"independent").click();await fixture(page,"independent",0);await expect(id(page,"hint")).toBeHidden();
  await id(page,"apply").click();await visibleStatus(page,"apply","layout-feedback","Choose a Rows field and a Values summary first.");
  await expect(id(page,"rows")).toHaveAttribute("aria-invalid","true");await expect(id(page,"values")).toHaveAttribute("aria-invalid","true");
  await expect(id(page,"grand-total")).toHaveCount(0);await expect(id(page,"refresh")).toBeDisabled();
  await layout(page);await id(page,"apply").click();await visibleStatus(page,"apply","layout-feedback","Layout applied.");
  await expect(id(page,"grand-total")).toHaveText("9210");await expect(id(page,"draft-status")).toHaveText("No unapplied layout changes.");
  await id(page,"D2").fill("1702");await id(page,"filter").selectOption("Ready");
  await expect(id(page,"source-status")).toContainText("Refresh required");await expect(id(page,"draft-status")).toContainText("Unapplied");
  await expect(id(page,"grand-total")).toHaveText("9210");
  await id(page,"D2").fill("bad");await id(page,"refresh").click();await visibleStatus(page,"refresh","layout-feedback","Refresh failed. Previous PivotTable retained.");
  await expect(id(page,"grand-total")).toHaveText("9210");await expect(id(page,"D2")).toHaveValue("bad");
  await id(page,"D2").fill("1702");await id(page,"refresh").click();await visibleStatus(page,"refresh","layout-feedback","PivotTable refreshed");
  await expect(id(page,"grand-total")).toHaveText("9310");await expect(id(page,"active")).toContainText("Status: All");await expect(id(page,"draft-status")).toContainText("Unapplied");
  await id(page,"D2").fill("1602");await id(page,"refresh").click();await expect(id(page,"grand-total")).toHaveText("9210");
  await expect(id(page,"filter")).toHaveValue("Ready");await expect(count(page)).toHaveCount(0);
  await id(page,"submit").click();await visibleStatus(page,"submit","feedback","Task score: 7 / 7 (applied layout)");
  await expect(id(page,"progress")).toContainText("1 / 15");await expect(count(page)).toHaveCount(1);
  const snapshot=await id(page,"history").textContent();
  await id(page,"columns").selectOption("group");await id(page,"apply").click();await visibleStatus(page,"apply","layout-feedback","Previous PivotTable retained.");
  await expect(id(page,"grand-total")).toHaveText("9210");
  await id(page,"D2").fill("1702");await id(page,"clear").click();await visibleStatus(page,"clear","layout-feedback","PivotTable cleared.","apply");
  await expect(id(page,"clear")).toBeDisabled();await expect(id(page,"refresh")).toBeDisabled();
  await expect(id(page,"grand-total")).toHaveCount(0);await expect(id(page,"D2")).toHaveValue("1702");await expect(id(page,"history")).toHaveText(snapshot);
  await id(page,"reset").click();await visibleStatus(page,"reset","feedback","Worksheet reset.");await fixture(page,"independent",0);
  await expect(id(page,"grand-total")).toHaveCount(0);await expect(id(page,"history")).toHaveText(snapshot);
  await id(page,"lesson").selectOption(lessons[1]);await fixture(page,"independent",1);
  await layout(page,"group","status","count-records");await id(page,"apply").click();await id(page,"submit").click();
  await expect(id(page,"grand-total")).toHaveText("6");await expect(id(page,"feedback")).toHaveText("Task score: 7 / 7 (applied layout)");
  await expect(id(page,"progress")).toContainText("2 / 15");
  await id(page,"lesson").selectOption(lessons[2]);await fixture(page,"independent",2);
  await layout(page,"group","none","sum-amount","Ready");await id(page,"apply").click();await id(page,"submit").click();
  await expect(id(page,"grand-total")).toHaveText("2504");await expect(id(page,"feedback")).toHaveText("Task score: 7 / 7 (applied layout)");
  await expect(id(page,"progress")).toContainText("3 / 15");await expect(count(page)).toHaveCount(3);
  // A keyboard-activated Clear must likewise move focus to the next
  // enabled command, not to body or the newly disabled Clear control.
  const finalHistory=await id(page,"history").textContent();
  await id(page,"clear").focus();await expect(id(page,"clear")).toBeFocused();
  await page.keyboard.press("Enter");
  await visibleStatus(page,"clear","layout-feedback","PivotTable cleared.","apply");
  await expect(id(page,"clear")).toBeDisabled();await expect(id(page,"refresh")).toBeDisabled();
  await expect(id(page,"grand-total")).toHaveCount(0);await fixture(page,"independent",2);
  await expect(id(page,"history")).toHaveText(finalHistory);
});
test("UXR-6B loaded offline source, applied layout, pending draft, quiz and pinned downloads",async({page,context})=>{
  await page.setViewportSize({width:390,height:844});const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(route+"#f5b-practice");await id(page,"lesson").selectOption(lessons[1]);await id(page,"independent").click();await fixture(page,"independent",1);
  const editor=await id(page,"D2").elementHandle();
  await layout(page,"group","status","count-records");await id(page,"apply").click();await id(page,"submit").click();
  await expect(id(page,"grand-total")).toHaveText("6");await expect(id(page,"feedback")).toHaveText("Task score: 7 / 7 (applied layout)");
  const snapshot=await id(page,"history").textContent();await id(page,"values").selectOption("sum-amount");await id(page,"D2").fill("1702");
  await context.setOffline(true);
  try{
    await tab(page,"Study").click();await tab(page,"Quiz").click();await id(page,"choices").locator("input").nth(1).check();await id(page,"check-quiz").click();
    await expect(id(page,"quiz-feedback")).toContainText("Correct");const quiz=await id(page,"quiz-feedback").textContent();
    await tab(page,"Workbooks").click();await expect(page.locator("#f5d2-workbook-context")).toHaveText("Japan–Philippines second-hand trading");
    await page.getByText("After practice: review the solutions",{exact:true}).click();
    for(const kind of ["practice","solution"]){
      const pin=pins.find(p=>p.family==="F5D2"&&p.scenario==="jp-ph-trade"&&p.kind===kind);expect(pin).toBeTruthy();
      const pending=page.waitForEvent("download");await page.locator(kind==="practice"?"#f5d2-download":"#f5d2-solution").click();
      const download=await pending,bytes=await readFile(await download.path());
      expect(download.suggestedFilename()).toBe(pin.filename);expect(bytes.length).toBe(pin.bytes);expect(createHash("sha256").update(bytes).digest("hex")).toBe(pin.sha256);
    }
    await page.setViewportSize({width:820,height:1180});await page.getByRole("link",{name:"Return to PivotTable practice →",exact:true}).click();await selected(page,"Practice");
    expect(await editor.evaluate(n=>n===document.getElementById("f5b-D2"))).toBe(true);
    await expect(id(page,"lesson")).toHaveValue(lessons[1]);await expect(id(page,"hint")).toBeHidden();
    await expect(id(page,"D2")).toHaveValue("1702");await expect(id(page,"values")).toHaveValue("sum-amount");
    await expect(id(page,"active")).toContainText("Count of Record");await expect(id(page,"grand-total")).toHaveText("6");
    await expect(id(page,"source-status")).toContainText("Refresh required");await expect(id(page,"draft-status")).toContainText("Unapplied");
    await expect(id(page,"history")).toHaveText(snapshot);await expect(id(page,"progress")).toContainText("1 / 15");
    await tab(page,"Quiz").click();await expect(id(page,"quiz-feedback")).toHaveText(quiz);await tab(page,"Practice").click();
    await id(page,"refresh").click();await expect(id(page,"source-status")).toContainText("snapshot is current");await expect(id(page,"grand-total")).toHaveText("6");
    await expect(id(page,"draft-status")).toContainText("Unapplied");await expect(id(page,"history")).toHaveText(snapshot);
    await noOverflow(page);expect(errors).toEqual([]);
  }finally{await context.setOffline(false);}
  await page.reload();await selected(page,"Practice");await expect(count(page)).toHaveCount(0);await fixture(page,"guided",0);await expect(id(page,"grand-total")).toHaveCount(0);
});
test.describe("native fallback",()=>{
  test.use({javaScriptEnabled:false});
  test("UXR-6B native anchors and original content without script",async({page})=>{
    await page.goto(route);await expect(id(page,"workspace-modes")).not.toHaveAttribute("role","tablist");
    await expect(page.locator(".pivot-workspace").filter({visible:true})).toHaveCount(4);
    await id(page,"tab-workbooks").click();await expect(page).toHaveURL(/#f5b-workbooks$/);await expect(page.locator("#f5d2-workbook-title")).toBeVisible();
    await id(page,"tab-practice").click();await expect(page).toHaveURL(/#f5b-practice-view$/);await expect(id(page,"rows")).toBeVisible();
  });
});
