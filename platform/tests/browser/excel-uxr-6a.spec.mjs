import {test,expect} from "@playwright/test";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
const root="/Office_work/Excel_study/",route=root+"Section_6_Study.html";
const names=["Study","Practice","Quiz","Workbooks"];
const tab=(page,name)=>page.getByRole("tab",{name,exact:true});
const id=(page,name)=>page.locator("#f5a-"+name);
const pins=JSON.parse(await readFile(new URL("../fixtures/excel-workbook-release-v1.json",import.meta.url),"utf8")).files;
const formulas=["=SUMIF(B2:B7,F2,D2:D7)","=SUMIFS(D2:D7,B2:B7,F2,C2:C7,F3)","=COUNTIF(B2:B7,F2)"];
const lessons=["sumif-status","sumifs-status-group","countif-status"];
const count=page=>id(page,"history").locator(":scope > li");
test.beforeEach(async({page})=>{
  await page.route("**/*",r=>r.request().url().startsWith("http://127.0.0.1:4173/")?r.continue():r.abort());
});
async function selected(page,name){
  for(const other of names){
    await expect(tab(page,other)).toHaveAttribute("aria-selected",String(other===name));
    await expect(tab(page,other)).toHaveAttribute("tabindex",other===name?"0":"-1");
  }
  await expect(page.locator(".summary-workspace").filter({visible:true})).toHaveCount(1);
  await expect(id(page,{Study:"study",Practice:"practice-view",Quiz:"quiz-view",Workbooks:"workbooks"}[name])).toBeVisible();
}
async function noOverflow(page){expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);}
const data={
  guided:[
    ["Ready|Manila|1800","Ready|Cebu|2400","Pending|Manila|1600","Ready|Manila|0","Completed|Cebu|2500","Pending|Cebu|900"],
    ["Ready|Cebu|2401","Pending|Manila|1601","Ready|Manila|0","Completed|Cebu|2501","Pending|Cebu|901","Ready|Manila|1801"],
    ["Pending|Manila|1602","Ready|Manila|0","Completed|Cebu|2502","Pending|Cebu|902","Ready|Manila|1802","Ready|Cebu|2402"]
  ],
  independent:[
    ["Ready|Manila|1602","Pending|Manila|0","Completed|Cebu|2502","Ready|Cebu|902","Pending|Manila|1802","Pending|Cebu|2402"],
    ["Pending|Manila|0","Completed|Cebu|2503","Ready|Cebu|903","Pending|Manila|1803","Pending|Cebu|2403","Ready|Manila|1603"],
    ["Completed|Cebu|2504","Ready|Cebu|904","Pending|Manila|1804","Pending|Cebu|2404","Ready|Manila|1604","Pending|Manila|0"]
  ]
};
async function fixture(page,mode,lesson){
  await expect(id(page,mode)).toHaveAttribute("aria-pressed","true");
  await expect(id(page,"lesson")).toHaveValue(lessons[lesson]);
  await expect(id(page,"F2")).toHaveValue(mode==="guided"?"Ready":"Pending");
  await expect(id(page,"F3")).toHaveValue("Manila");
  for(const [i,record] of data[mode][lesson].entries()){
    for(const [j,value] of record.split("|").entries())await expect(id(page,"BCD"[j]+(i+2))).toHaveValue(value);
    await expect(id(page,"A"+(i+2))).not.toHaveValue("");
  }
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
async function result(page,value,matched){
  await expect(id(page,"result")).toHaveText(value);
  await expect(page.locator(".matched-cell")).toHaveCount(matched.length);
  for(const address of matched)await expect(id(page,"cell-"+address)).toHaveClass(/matched-cell/);
}
for(const [width,height] of [[320,568],[390,844],[667,375],[820,1180],[1280,900]]){
  test("UXR-6A summary layout at "+width+"x"+height,async({page})=>{
    await page.setViewportSize({width,height});await page.goto(route);await selected(page,"Study");
    await expect(page.locator(".summary-concept-cards>div")).toHaveCount(3);
    for(const name of names){
      await tab(page,name).click();await selected(page,name);await noOverflow(page);
      for(const other of names){
        const box=await tab(page,other).boundingBox();expect(box.height).toBeGreaterThanOrEqual(44);expect(box.width).toBeGreaterThanOrEqual(44);
      }
    }
    await tab(page,"Practice").click();
    await expect(page.getByRole("group",{name:"Excel practice commands"})).toBeVisible();
    await expect(id(page,"hint")).toBeVisible();
    await expect(id(page,"criteria-note")).toContainText("The task uses F2;");
    const size=await id(page,"sheet").evaluate(n=>({client:n.clientWidth,scroll:n.scrollWidth}));
    if(width<=390)expect(size.scroll).toBeGreaterThan(size.client);
    for(const key of ["scenario","lesson","A2","B2","C2","D2","F2","F3","G2","preview","submit","reset"]){
      const box=await id(page,key).boundingBox();expect(box.height).toBeGreaterThanOrEqual(44);expect(box.width).toBeGreaterThanOrEqual(44);
    }
    await fixture(page,"guided",0);
    await id(page,"lesson").selectOption(lessons[1]);await fixture(page,"guided",1);await expect(id(page,"criteria-note")).toContainText("F2 and F3 together");
    await id(page,"lesson").selectOption(lessons[2]);await fixture(page,"guided",2);
    await id(page,"independent").click();await fixture(page,"independent",2);await expect(id(page,"hint")).toBeHidden();
    await noOverflow(page);
  });
}
test("UXR-6A legacy links, keyboard, history and workbook context",async({page})=>{
  await page.setViewportSize({width:667,height:375});
  for(const [fragment,name] of [["f5a-practice","Practice"],["f5a-G2","Practice"],["f5a-lesson","Practice"],["f5a-history-title","Practice"],["f5d1-workbook-title","Workbooks"],["f5a-scenario","Workbooks"],["f5a-question","Quiz"],["f5a-concept","Study"],["unknown","Study"]]){
    await page.goto(route+"#"+fragment);await selected(page,name);await expect(page).toHaveURL(new RegExp("#"+fragment+"$"));
  }
  await page.goto(root+"index.html#practice");await page.getByRole("link",{name:"Open summary practice"}).click();
  await expect(page).toHaveURL(/#f5a-practice$/);await selected(page,"Practice");
  await tab(page,"Practice").focus();await page.keyboard.press("ArrowRight");await selected(page,"Quiz");await expect(tab(page,"Quiz")).toBeFocused();
  await id(page,"choices").locator("input").first().focus();await page.goBack();await selected(page,"Practice");await expect(tab(page,"Practice")).toBeFocused();
  await page.goForward();await selected(page,"Quiz");await expect(tab(page,"Quiz")).toBeFocused();
  await page.keyboard.press("End");await selected(page,"Workbooks");await page.getByRole("link",{name:"Change example",exact:true}).click();
  await expect(page).toHaveURL(/#f5a-scenario$/);await selected(page,"Workbooks");
  await id(page,"scenario").selectOption("mechanical-engineering");
  await expect(page.locator("#f5d1-workbook-context")).toHaveText("Mechanical engineering");
  await page.getByRole("link",{name:"Return to summary practice →",exact:true}).click();
  await selected(page,"Practice");await expect(tab(page,"Practice")).toBeFocused();await noOverflow(page);
});
test("UXR-6A visible feedback, positional matches and independent summary scores",async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto(route+"#f5a-practice");
  await id(page,"independent").click();await fixture(page,"independent",0);await expect(id(page,"hint")).toBeHidden();
  await id(page,"G2").fill("=SUMIF(");await id(page,"preview").click();
  await expect(id(page,"result")).toHaveText("Check formula or inputs");await visibleStatus(page,"preview",["result","match"]);
  await expect(id(page,"G2")).toHaveValue("=SUMIF(");await expect(count(page)).toHaveCount(0);
  await id(page,"G2").fill(formulas[0]);await id(page,"preview").click();
  await result(page,"4204 JPY",["B3","D3","B6","D6","B7","D7"]);await visibleStatus(page,"preview",["result","match"]);
  await id(page,"G2").fill("=SUMIF(B2:B6,F2,D3:D7)");await id(page,"preview").click();
  await result(page,"4904 JPY",["B3","D4","B6","D7"]);await expect(id(page,"match")).toContainText("B3 → D4");
  await id(page,"G2").fill(formulas[0]);
  await id(page,"D6").fill("0");await id(page,"D7").fill("0");await expect(id(page,"result")).toHaveText("—");
  await id(page,"preview").click();await result(page,"0 JPY",["B3","D3","B6","D6","B7","D7"]);await expect(id(page,"match")).toContainText("3 matching position");
  await id(page,"F2").fill("Absent");await id(page,"preview").click();await result(page,"0 JPY",[]);await expect(id(page,"match")).toContainText("0 matching position");
  await id(page,"F2").fill("Pending");await id(page,"D6").fill("1802");await id(page,"D7").fill("2402");
  await expect(count(page)).toHaveCount(0);await id(page,"submit").click();await expect(id(page,"feedback")).toHaveText("Task score: 6 / 6");
  await visibleStatus(page,"submit",["feedback"]);await expect(id(page,"progress")).toContainText("1 / 15");
  await id(page,"lesson").selectOption(lessons[1]);await fixture(page,"independent",1);await expect(id(page,"G2")).toHaveValue("");
  await id(page,"G2").fill(formulas[1]);await id(page,"submit").click();await result(page,"1803 JPY",["B2","C2","D2","B5","C5","D5"]);
  await expect(id(page,"feedback")).toHaveText("Task score: 6 / 6");await expect(id(page,"progress")).toContainText("2 / 15");
  await id(page,"lesson").selectOption(lessons[2]);await fixture(page,"independent",2);
  await id(page,"G2").fill(formulas[2]);await id(page,"D7").fill("invalid");await id(page,"preview").click();
  await result(page,"3 matching records",["B4","B5","B7"]);await visibleStatus(page,"preview",["result","match"]);
  await expect(count(page)).toHaveCount(2);await id(page,"D7").fill("0");await id(page,"submit").click();
  await expect(id(page,"feedback")).toHaveText("Task score: 5 / 5");await expect(id(page,"progress")).toContainText("3 / 15");await expect(count(page)).toHaveCount(3);
  const snapshot=await id(page,"history").textContent();await id(page,"reset").click();
  await expect(id(page,"feedback")).toContainText("Worksheet reset.");await visibleStatus(page,"reset",["feedback"]);
  await fixture(page,"independent",2);await expect(id(page,"G2")).toHaveValue("");await result(page,"—",[]);await expect(id(page,"history")).toHaveText(snapshot);
});
test("UXR-6A loaded offline register, selected lesson, quiz and pinned downloads",async({page,context})=>{
  await page.setViewportSize({width:390,height:844});const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(route+"#f5a-practice");await id(page,"lesson").selectOption(lessons[2]);await id(page,"independent").click();await fixture(page,"independent",2);
  const editor=await id(page,"G2").elementHandle();
  await id(page,"G2").fill(formulas[2]);await id(page,"submit").click();await result(page,"3 matching records",["B4","B5","B7"]);
  await expect(id(page,"feedback")).toHaveText("Task score: 5 / 5");const snapshot=await id(page,"history").textContent();
  await context.setOffline(true);
  try{
    await tab(page,"Study").click();await tab(page,"Quiz").click();await id(page,"choices").locator("input").last().check();await id(page,"check-quiz").click();
    await expect(id(page,"quiz-feedback")).toContainText("Correct");const quiz=await id(page,"quiz-feedback").textContent();
    await tab(page,"Workbooks").click();await expect(page.locator("#f5d1-workbook-context")).toHaveText("Japan–Philippines second-hand trading");
    await page.getByText("After practice: review the solutions",{exact:true}).click();
    for(const kind of ["practice","solution"]){
      const pin=pins.find(p=>p.family==="F5D1"&&p.scenario==="jp-ph-trade"&&p.kind===kind);expect(pin).toBeTruthy();
      const pending=page.waitForEvent("download");await page.locator(kind==="practice"?"#f5d1-download":"#f5d1-solution").click();
      const download=await pending,bytes=await readFile(await download.path());
      expect(download.suggestedFilename()).toBe(pin.filename);expect(bytes.length).toBe(pin.bytes);expect(createHash("sha256").update(bytes).digest("hex")).toBe(pin.sha256);
    }
    await page.setViewportSize({width:820,height:1180});await page.getByRole("link",{name:"Return to summary practice →",exact:true}).click();await selected(page,"Practice");
    expect(await editor.evaluate(n=>n===document.getElementById("f5a-G2"))).toBe(true);
    await fixture(page,"independent",2);await expect(id(page,"G2")).toHaveValue(formulas[2]);await result(page,"3 matching records",["B4","B5","B7"]);
    await expect(id(page,"history")).toHaveText(snapshot);await expect(id(page,"feedback")).toHaveText("Task score: 5 / 5");
    await tab(page,"Quiz").click();await expect(id(page,"quiz-feedback")).toHaveText(quiz);await tab(page,"Practice").click();
    await expect(id(page,"history")).toHaveText(snapshot);await expect(id(page,"progress")).toContainText("1 / 15");await noOverflow(page);expect(errors).toEqual([]);
  }finally{await context.setOffline(false);}
  await page.reload();await selected(page,"Practice");await expect(count(page)).toHaveCount(0);await fixture(page,"guided",0);
});
test.describe("native fallback",()=>{
  test.use({javaScriptEnabled:false});
  test("UXR-6A native anchors and original content without script",async({page})=>{
    await page.goto(route);await expect(id(page,"workspace-modes")).not.toHaveAttribute("role","tablist");
    await expect(page.locator(".summary-workspace").filter({visible:true})).toHaveCount(4);
    await id(page,"tab-workbooks").click();await expect(page).toHaveURL(/#f5a-workbooks$/);await expect(page.locator("#f5d1-workbook-title")).toBeVisible();
    await id(page,"tab-practice").click();await expect(page).toHaveURL(/#f5a-practice-view$/);await expect(id(page,"G2")).toBeVisible();
  });
});
