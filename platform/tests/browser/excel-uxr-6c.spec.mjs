import {test,expect} from "@playwright/test";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
const root="/Office_work/Excel_study/",route=root+"Section_6_Charts.html";
const names=["Study","Practice","Quiz","Workbooks"];
const tab=(page,name)=>page.getByRole("tab",{name,exact:true});
const id=(page,name)=>page.locator("#f5c-"+name);
const pins1=JSON.parse(await readFile(new URL("../fixtures/excel-workbook-release-v1.json",import.meta.url),"utf8")).files;
const pins2=JSON.parse(await readFile(new URL("../fixtures/excel-chart-workbook-release-v2.json",import.meta.url),"utf8")).files;
const lessons=["chart-group-amounts","chart-status-counts","chart-ready-report"];
const count=page=>id(page,"history").locator(":scope > li");
test.beforeEach(async({page})=>{
  await page.route("**/*",r=>r.request().url().startsWith("http://127.0.0.1:4173/")?r.continue():r.abort());
});
async function selected(page,name){
  for(const other of names){
    await expect(tab(page,other)).toHaveAttribute("aria-selected",String(other===name));
    await expect(tab(page,other)).toHaveAttribute("tabindex",other===name?"0":"-1");
  }
  await expect(page.locator(".chart-workspace").filter({visible:true})).toHaveCount(1);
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
  for(const [i,record] of data[mode].entries())for(const [j,value] of record.entries())await expect(id(page,"ABCD"[j]+(i+2))).toHaveValue(value);
}
async function config(page,type="column",category="group",measure="sum-amount",filter="all"){
  for(const [key,value] of Object.entries({type,category,measure,filter}))await id(page,key).selectOption(value);
}
async function visibleStatus(page,focus,key,message){
  const status=id(page,key);await expect(status).toContainText(message);await expect(id(page,focus)).toBeFocused();
  await expect.poll(()=>status.evaluate(n=>{
    const range=document.createRange();range.selectNodeContents(n);
    const boxes=[...range.getClientRects()];
    return boxes.length>0&&boxes.every(r=>r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth);
  })).toBe(true);
}
async function report(page,total,rows){
  await expect(id(page,"total")).toHaveText("Report total: "+total);
  await expect(id(page,"chart").locator("rect[data-category]")).toHaveCount(rows.length);
  await expect(id(page,"data").locator("tbody tr")).toHaveCount(rows.length);
  for(const [i,[label,value]] of rows.entries()){
    const row=id(page,"data").locator("tbody tr").nth(i);
    await expect(row.locator("th")).toHaveText(String(i+1));
    await expect(row.locator("td").nth(0)).toHaveText(label);
    await expect(row.locator("td").nth(1)).toHaveText(String(value));
  }
}
for(const [width,height] of [[320,568],[390,844],[667,375],[820,1180],[1280,900]]){
  test("UXR-6C chart workspace layout at "+width+"x"+height,async({page})=>{
    await page.setViewportSize({width,height});await page.goto(route);await selected(page,"Study");
    await expect(page.locator(".chart-concept-cards>div")).toHaveCount(3);
    for(const name of names){
      await tab(page,name).click();await selected(page,name);await noOverflow(page);
      for(const other of names){
        const box=await tab(page,other).boundingBox();expect(box.height).toBeGreaterThanOrEqual(44);expect(box.width).toBeGreaterThanOrEqual(44);
      }
    }
    await tab(page,"Practice").click();await fixture(page,"guided",0);await expect(id(page,"hint")).toBeVisible();
    await expect(page.getByRole("group",{name:"2 · Chart settings"})).toBeVisible();
    await config(page);await id(page,"build").click();
    await report(page,"9200 JPY",[["Cebu",5800],["Manila",3400]]);
    for(const key of ["scenario","lesson","A2","B2","C2","D2","type","category","measure","filter","build","clear","insight","submit","reset"]){
      const box=await id(page,key).boundingBox();expect(box.height).toBeGreaterThanOrEqual(44);expect(box.width).toBeGreaterThanOrEqual(44);
    }
    for(const key of ["sheet","chart"]){
      const size=await id(page,key).evaluate(n=>({client:n.clientWidth,scroll:n.scrollWidth}));
      if(width<=390)expect(size.scroll).toBeGreaterThan(size.client);
    }
    await id(page,"lesson").selectOption(lessons[1]);await id(page,"independent").click();await fixture(page,"independent",1);
    await expect(id(page,"hint")).toBeHidden();await config(page,"bar","status","count-records");await id(page,"build").click();
    await expect(id(page,"total")).toHaveText("Report total: 6 records");await expect(id(page,"chart").locator("rect[data-category]")).toHaveCount(3);
    await noOverflow(page);
  });
}
test("UXR-6C legacy links, keyboard, history and workbook context",async({page})=>{
  await page.setViewportSize({width:667,height:375});
  for(const [fragment,name] of [["f5c-practice","Practice"],["f5c-type","Practice"],["f5c-chart","Practice"],["f5c-lesson","Practice"],["f5c-history-title","Practice"],["f5d3-workbook-title","Workbooks"],["f5d3-version","Workbooks"],["f5c-scenario","Workbooks"],["f5c-question","Quiz"],["f5c-concept","Study"],["unknown","Study"]]){
    await page.goto(route+"#"+fragment);await selected(page,name);await expect(page).toHaveURL(new RegExp("#"+fragment+"$"));
  }
  await page.goto(root+"index.html#practice");await page.getByRole("link",{name:"Open chart and report practice"}).click();
  await expect(page).toHaveURL(/#f5c-practice$/);await selected(page,"Practice");
  await tab(page,"Practice").focus();await page.keyboard.press("ArrowRight");await selected(page,"Quiz");await expect(tab(page,"Quiz")).toBeFocused();
  await id(page,"choices").locator("input").first().focus();await page.goBack();await selected(page,"Practice");await expect(tab(page,"Practice")).toBeFocused();
  await page.goForward();await selected(page,"Quiz");await expect(tab(page,"Quiz")).toBeFocused();
  await page.keyboard.press("End");await selected(page,"Workbooks");await page.getByRole("link",{name:"Change example",exact:true}).click();
  await expect(page).toHaveURL(/#f5c-scenario$/);await selected(page,"Workbooks");
  await id(page,"scenario").selectOption("mechanical-engineering");await expect(page.locator("#f5d3-workbook-context")).toHaveText("Mechanical engineering");
  await page.getByRole("link",{name:"Return to chart practice →",exact:true}).click();await selected(page,"Practice");await expect(tab(page,"Practice")).toBeFocused();await noOverflow(page);
});
test("UXR-6C visible feedback, exact reports, draft rejection and clear focus",async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto(route+"#f5c-practice");
  await id(page,"independent").click();await fixture(page,"independent",0);
  await id(page,"build").click();await visibleStatus(page,"build","build-feedback","Choose the chart type, category and measure first.");
  for(const key of ["type","category","measure"])await expect(id(page,key)).toHaveAttribute("aria-invalid","true");
  await expect(id(page,"report")).toBeHidden();await expect(id(page,"clear")).toBeDisabled();
  await config(page);await id(page,"build").click();await visibleStatus(page,"build","build-feedback","Chart built");
  await report(page,"9210 JPY",[["Cebu",5806],["Manila",3404]]);
  await id(page,"type").selectOption("bar");await expect(id(page,"source-status")).toContainText("settings changes");
  await id(page,"insight").selectOption("row:0");await id(page,"submit").click();await visibleStatus(page,"submit","feedback","Build / refresh the chart to apply your settings");
  await expect(count(page)).toHaveCount(0);await id(page,"type").selectOption("column");
  await id(page,"D2").fill("bad");await id(page,"build").click();await visibleStatus(page,"build","build-feedback","Previous chart retained");
  await report(page,"9210 JPY",[["Cebu",5806],["Manila",3404]]);await expect(id(page,"D2")).toHaveValue("bad");
  await id(page,"D2").fill("1702");await id(page,"build").click();await report(page,"9310 JPY",[["Cebu",5806],["Manila",3504]]);
  await expect(id(page,"insight")).toHaveValue("");await id(page,"D2").fill("1602");await id(page,"build").click();
  await id(page,"insight").selectOption("row:0");await id(page,"submit").click();await visibleStatus(page,"submit","feedback","Report score: 8 / 8");
  await expect(id(page,"progress")).toContainText("1 / 15");
  const snapshot=await id(page,"history").textContent();await id(page,"D2").fill("1702");await id(page,"clear").click();
  await visibleStatus(page,"build","build-feedback","Chart cleared.");await expect(id(page,"clear")).toBeDisabled();await expect(id(page,"report")).toBeHidden();
  await expect(id(page,"D2")).toHaveValue("1702");await expect(id(page,"history")).toHaveText(snapshot);
  await id(page,"reset").click();await visibleStatus(page,"reset","feedback","Worksheet reset.");await fixture(page,"independent",0);await expect(id(page,"history")).toHaveText(snapshot);
  await id(page,"lesson").selectOption(lessons[1]);await fixture(page,"independent",1);await config(page,"bar","status","count-records");await id(page,"build").click();
  await report(page,"6 records",[["Completed",1],["Pending",3],["Ready",2]]);
  await id(page,"insight").selectOption("row:1");await id(page,"submit").click();await expect(id(page,"feedback")).toHaveText("Report score: 8 / 8");await expect(id(page,"progress")).toContainText("2 / 15");
  await id(page,"lesson").selectOption(lessons[2]);await fixture(page,"independent",2);await config(page,"bar","group","sum-amount","Ready");await id(page,"build").click();
  await report(page,"2504 JPY",[["Cebu",902],["Manila",1602]]);await expect(id(page,"scope")).toContainText("Ready only");
  await id(page,"insight").selectOption("row:1");await id(page,"submit").click();await expect(id(page,"feedback")).toHaveText("Report score: 8 / 8");
  await expect(id(page,"progress")).toContainText("3 / 15");await expect(count(page)).toHaveCount(3);
  const finalHistory=await id(page,"history").textContent();await id(page,"clear").focus();await page.keyboard.press("Enter");
  await visibleStatus(page,"build","build-feedback","Chart cleared.");await expect(id(page,"clear")).toBeDisabled();await expect(id(page,"report")).toBeHidden();await fixture(page,"independent",2);await expect(id(page,"history")).toHaveText(finalHistory);
});
test("UXR-6C chart scope, ties, negative values and no matching records",async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto(route+"#f5c-practice");
  await id(page,"lesson").selectOption(lessons[2]);await fixture(page,"guided",2);
  await config(page,"bar","group","sum-amount","Ready");await id(page,"build").click();
  await report(page,"4200 JPY",[["Cebu",2400],["Manila",1800]]);
  await id(page,"D2").fill("-2400");await id(page,"D3").fill("-2400");await id(page,"build").click();
  await report(page,"-4800 JPY",[["Cebu",-2400],["Manila",-2400]]);
  await expect(id(page,"chart-note")).toContainText("axis range -2400 to 0 JPY");
  await id(page,"insight").selectOption("tie");await id(page,"submit").click();await expect(id(page,"feedback")).toHaveText("Report score: 7 / 7");
  for(let i=2;i<=7;i++)await id(page,"B"+i).selectOption("Pending");
  await id(page,"build").click();await report(page,"0 JPY",[]);await expect(id(page,"chart")).toContainText("No records match");
  await id(page,"insight").selectOption("none");await id(page,"submit").click();await expect(id(page,"feedback")).toHaveText("Report score: 7 / 7");
  await expect(id(page,"progress")).toContainText("0 / 15");await expect(count(page)).toHaveCount(2);await noOverflow(page);
});
test("UXR-6C loaded offline chart, pending settings, quiz and both pinned workbook releases",async({page,context})=>{
  await page.setViewportSize({width:390,height:844});const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(route+"#f5c-practice");await id(page,"lesson").selectOption(lessons[2]);await id(page,"independent").click();await fixture(page,"independent",2);
  const editor=await id(page,"D2").elementHandle();
  await config(page,"bar","group","sum-amount","Ready");await id(page,"build").click();await id(page,"insight").selectOption("row:1");await id(page,"submit").click();
  await expect(id(page,"feedback")).toHaveText("Report score: 8 / 8");const snapshot=await id(page,"history").textContent();
  await id(page,"type").selectOption("column");await id(page,"D2").fill("1702");await context.setOffline(true);
  try{
    await tab(page,"Study").click();await tab(page,"Quiz").click();await id(page,"choices").locator("input").first().check();await id(page,"check-quiz").click();
    await expect(id(page,"quiz-feedback")).toContainText("Correct");const quiz=await id(page,"quiz-feedback").textContent();
    await tab(page,"Workbooks").click();await expect(page.locator("#f5d3-version")).toHaveValue("2");
    await expect(page.locator("#f5d3-workbook-context")).toHaveText("Japan–Philippines second-hand trading");
    await page.getByText("After practice: review the solutions",{exact:true}).click();
    for(const [version,pins] of [["2",pins2],["1",pins1]]){
      await page.locator("#f5d3-version").selectOption(version);
      for(const kind of ["practice","solution"]){
        const pin=pins.find(p=>(version==="2"||p.family==="F5D3")&&p.scenario==="jp-ph-trade"&&p.kind===kind);expect(pin).toBeTruthy();
        const pending=page.waitForEvent("download");await page.locator(kind==="practice"?"#f5d3-download":"#f5d3-solution").click();
        const download=await pending,bytes=await readFile(await download.path());
        expect(download.suggestedFilename()).toBe(pin.filename);expect(bytes.length).toBe(pin.bytes);expect(createHash("sha256").update(bytes).digest("hex")).toBe(pin.sha256);
      }
    }
    await page.setViewportSize({width:820,height:1180});await page.getByRole("link",{name:"Return to chart practice →",exact:true}).click();await selected(page,"Practice");
    expect(await editor.evaluate(n=>n===document.getElementById("f5c-D2"))).toBe(true);
    await expect(id(page,"lesson")).toHaveValue(lessons[2]);await expect(id(page,"hint")).toBeHidden();await expect(id(page,"type")).toHaveValue("column");
    await expect(id(page,"D2")).toHaveValue("1702");await report(page,"2504 JPY",[["Cebu",902],["Manila",1602]]);
    await expect(id(page,"insight")).toHaveValue("row:1");await expect(id(page,"scope")).toContainText("Horizontal bar chart");
    await expect(id(page,"source-status")).toContainText("source and settings changes");await expect(id(page,"history")).toHaveText(snapshot);
    await tab(page,"Quiz").click();await expect(id(page,"quiz-feedback")).toHaveText(quiz);await tab(page,"Practice").click();
    await id(page,"build").click();await report(page,"2604 JPY",[["Cebu",902],["Manila",1702]]);
    await expect(id(page,"scope")).toContainText("Column chart");await expect(id(page,"insight")).toHaveValue("");await expect(id(page,"history")).toHaveText(snapshot);await noOverflow(page);expect(errors).toEqual([]);
  }finally{await context.setOffline(false);}
  await page.reload();await selected(page,"Practice");await expect(count(page)).toHaveCount(0);await fixture(page,"guided",0);await expect(id(page,"report")).toBeHidden();
  await tab(page,"Workbooks").click();await expect(page.locator("#f5d3-version")).toHaveValue("2");
});
test.describe("native fallback",()=>{
  test.use({javaScriptEnabled:false});
  test("UXR-6C native anchors and original content without script",async({page})=>{
    await page.goto(route);await expect(id(page,"workspace-modes")).not.toHaveAttribute("role","tablist");
    await expect(page.locator(".chart-workspace").filter({visible:true})).toHaveCount(4);
    await id(page,"tab-workbooks").click();await expect(page).toHaveURL(/#f5c-workbooks$/);await expect(page.locator("#f5d3-workbook-title")).toBeVisible();
    await id(page,"tab-practice").click();await expect(page).toHaveURL(/#f5c-practice-view$/);await expect(id(page,"type")).toBeVisible();
  });
});
