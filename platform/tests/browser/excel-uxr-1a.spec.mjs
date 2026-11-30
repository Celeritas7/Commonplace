import {test,expect} from "@playwright/test";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";

const home="/Office_work/Excel_study/index.html";
const lesson="/Office_work/Excel_study/Section_1_Study.html";
const tab=(page,name)=>page.getByRole("tab",{name,exact:true});
const button=(page,name)=>page.getByRole("button",{name,exact:true});
const readingKey="commonplace_excel_preview_v1";
const names=["Study","Practice","Quiz","Workbooks"];
const pins=JSON.parse(await readFile(new URL("../fixtures/excel-workbook-release-v1.json",import.meta.url),"utf8")).files;
const panes=page=>page.locator(".s1-workspace");
test.beforeEach(async ({page})=>{
  await page.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:4173/")?route.continue():route.abort());
});
async function selected(page,name){
  await expect(tab(page,name)).toHaveAttribute("aria-selected","true");
  await expect(tab(page,name)).toHaveAttribute("tabindex","0");
  for(const other of names.filter(n=>n!==name)){
    await expect(tab(page,other)).toHaveAttribute("aria-selected","false");
    await expect(tab(page,other)).toHaveAttribute("tabindex","-1");
  }
  await expect(panes(page).filter({visible:true})).toHaveCount(1);
  await expect(page.locator("#s1-"+name.toLowerCase())).toBeVisible();
}
async function noOverflow(page){
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
}
async function visibleFocus(page,name){
  const active=tab(page,name);
  await expect(active).toBeFocused();
  await expect.poll(()=>active.evaluate(n=>{
    const r=n.getBoundingClientRect(),bar=document.querySelector(".progressbar").getBoundingClientRect();
    return r.top>=Math.max(0,bar.bottom)+4&&r.bottom<=innerHeight-4&&r.left>=4&&r.right<=innerWidth-4;
  }),{message:"active tab and outline must clear the reading bar"}).toBe(true);
}
async function reading(page){return page.evaluate(key=>localStorage.getItem(key),readingKey);}

test("UXR-1A reading progress and checklist use the existing storage and survive mode changes",async ({page})=>{
  await page.goto(lesson);
  const seed=JSON.stringify({read:["cells"],open:[],tasks:["calculate"]});
  await page.evaluate(({key,seed})=>localStorage.setItem(key,seed),{key:readingKey,seed});
  await page.reload();
  await selected(page,"Study");
  await expect(page.locator("#ptext")).toHaveText("Reading progress 50%");
  await expect(page.locator('[data-track="cells"]')).toHaveClass(/done/);
  await expect(page.locator("#concept-cells")).toBeHidden();
  await expect(page.locator("#excel-preview")).toBeHidden();
  await expect(page.locator("#scenario-picker")).toBeVisible();
  for(const name of ["Practice","Quiz","Workbooks","Study"]){
    await tab(page,name).click();
    await selected(page,name);
    expect(await reading(page)).toBe(seed);
  }
  await page.locator('[data-track="sum"] .head').click();
  await expect(page.locator("#concept-sum")).toBeVisible();
  await expect(page.locator("#ptext")).toHaveText("Reading progress 100%");
  await page.getByRole("link",{name:"Open practice →",exact:true}).click();
  await selected(page,"Practice");
  await visibleFocus(page,"Practice");
  await expect(page.locator('[data-task="calculate"]')).toBeChecked();
  await page.locator('[data-task="locate"]').check();
  const saved=await reading(page);
  expect(JSON.parse(saved)).toEqual({read:["cells","sum"],open:["sum"],tasks:["calculate","locate"]});
  await tab(page,"Study").click();
  await expect(page.locator("#concept-sum")).toBeVisible();
  await page.reload();
  await selected(page,"Study");
  await expect(page.locator("#concept-sum")).toBeVisible();
  await expect(page.locator("#ptext")).toHaveText("Reading progress 100%");
  expect(await reading(page)).toBe(saved);
  await tab(page,"Practice").click();
  await expect(page.locator('[data-task="locate"]')).toBeChecked();
});

for(const [width,height] of [[320,568],[390,844],[667,375],[820,1180],[1440,900]]){
  test("UXR-1A four views and reading layout at "+width+"x"+height,async ({page})=>{
    await page.setViewportSize({width,height});
    await page.goto(lesson);
    await selected(page,"Study");
    for(const card of await page.locator(".s1-workspace .card > .head").all()){
      await card.click();
      expect((await card.boundingBox()).height).toBeGreaterThanOrEqual(44);
    }
    await expect(page.locator("#concept-cells")).toBeVisible();
    await expect(page.locator("#concept-sum")).toBeVisible();
    for(const name of names){
      await tab(page,name).click();
      await selected(page,name);
      await noOverflow(page);
      for(const other of names){
        const box=await tab(page,other).boundingBox();
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.width).toBeGreaterThanOrEqual(44);
      }
      const rects=await tab(page,"Workbooks").evaluate(n=>{
        const range=document.createRange();range.selectNodeContents(n);
        return [...range.getClientRects()].filter(r=>r.width>0&&r.height>0).length;
      });
      expect(rects).toBe(1);
    }
    await page.locator("#excel-tutorials summary").click();
    for(const control of [button(page,"Download practice workbook (.xlsx)"),button(page,"Download solution workbook (.xlsx)")]){
      const box=await control.boundingBox();
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
    await noOverflow(page);
  });
}

test("UXR-1A legacy launcher shortcuts and shared example links retain their destinations",async ({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto(home+"#practice");
  await page.getByRole("link",{name:"Worksheet simulator",exact:true}).click();
  await expect(page).toHaveURL(/#excel-preview$/);
  await selected(page,"Practice");
  await expect(page.locator("#excel-preview")).toBeVisible();
  for(const id of ["excel-guided","excel-assessment","practice","quiz","excel-tutorials","scenario-picker"]){
    await page.goto(lesson+"#"+id);
    await selected(page,id==="quiz"?"Quiz":["excel-tutorials","scenario-picker"].includes(id)?"Workbooks":"Practice");
    await expect(page.locator("#"+id)).toBeVisible();
  }
  await page.locator("#excel-tutorials").getByRole("link",{name:"Change example",exact:true}).click();
  await expect(page).toHaveURL(/#scenario-picker$/);
  await selected(page,"Workbooks");
  await page.locator("#scenario-picker").selectOption("jp-ph-trade");
  await expect(page.locator("[data-tutorial-context]")).toContainText("General office");
  await button(page,"Apply example (reset worksheet)").click();
  await expect(page.locator("[data-tutorial-context]")).toContainText("Japan–Philippines second-hand trading");
  await page.getByRole("link",{name:"Return to practice →",exact:true}).click();
  await selected(page,"Practice");
  await expect(page.locator("#b2")).toHaveValue("6");
  await page.goto(lesson+"#unknown");
  await selected(page,"Study");
  await expect(page).toHaveURL(/#unknown$/);
});

test("UXR-1A keyboard selection and history recovery clear the sticky reading bar",async ({page})=>{
  await page.setViewportSize({width:667,height:375});
  await page.goto(lesson+"#s1-practice");
  await tab(page,"Practice").focus();
  await page.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));
  await expect(tab(page,"Practice")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await selected(page,"Quiz");
  await visibleFocus(page,"Quiz");
  await expect(tab(page,"Quiz")).toHaveCSS("outline-style","solid");
  const answer=page.locator('#quiz input[name="q2"]').first();
  await answer.focus();
  await expect(answer).toBeFocused();
  const length=await page.evaluate(()=>history.length);
  await page.goBack();
  await selected(page,"Practice");
  await visibleFocus(page,"Practice");
  await page.goForward();
  await selected(page,"Quiz");
  await visibleFocus(page,"Quiz");
  expect(await page.evaluate(()=>history.length)).toBe(length);
  await page.keyboard.press("End");
  await selected(page,"Workbooks");
  await visibleFocus(page,"Workbooks");
  await page.keyboard.press("Home");
  await selected(page,"Study");
  await visibleFocus(page,"Study");
  await page.keyboard.press("ArrowLeft");
  await selected(page,"Workbooks");
  await visibleFocus(page,"Workbooks");
  const finalLength=await page.evaluate(()=>history.length);
  await page.keyboard.press("Space");
  await page.keyboard.press("Enter");
  expect(await page.evaluate(()=>history.length)).toBe(finalLength);
  await noOverflow(page);
});

test("UXR-1A one simulator preserves guide, assessment, quiz and offline workbook state",async ({page,context})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto(lesson+"#excel-preview");
  await selected(page,"Practice");
  const root=await page.locator("#excel-preview").elementHandle();
  const form=await page.locator("#practice").elementHandle();
  await button(page,"Start guided lesson").click();
  const instruction=await page.locator("[data-guided-instruction]").textContent();
  const count=await page.locator("[data-guided-count]").textContent();
  await expect(page.locator("[data-guided-picker]")).toBeDisabled();
  await context.setOffline(true);
  try{
    await tab(page,"Study").click();
    await tab(page,"Practice").click();
    await expect(page.locator("[data-guided-instruction]")).toHaveText(instruction);
    await expect(page.locator("[data-guided-count]")).toHaveText(count);
    await expect(page.locator("[data-guided-picker]")).toBeDisabled();
    await button(page,"Exit guide").click();
    await button(page,"Start assessment").click();
    await page.locator("#b3").fill("10");
    await page.locator('[data-cell="B5"]').click();
    await page.locator("#formula").fill("=SUM(B2:B4)");
    await button(page,"Apply formula").click();
    await expect(page.locator("#b5")).toHaveText("27");
    await expect(page.locator("[data-assessment-history]")).toBeHidden();
    await tab(page,"Quiz").click();
    await page.locator('#quiz input[name="q1"][value="b"]').check();
    await page.locator('#quiz input[name="q2"][value="a"]').check();
    await button(page,"Check answers").click();
    await expect(page.locator("#score")).toHaveText("Score: 2 / 2");
    await tab(page,"Workbooks").click();
    const pin=pins.find(p=>p.family==="D2"&&p.scenario==="general-office"&&p.kind==="practice");
    expect(pin).toBeTruthy();
    const pending=page.waitForEvent("download");
    await button(page,"Download practice workbook (.xlsx)").click();
    const download=await pending,bytes=await readFile(await download.path());
    expect(download.suggestedFilename()).toBe(pin.filename);
    expect(bytes.length).toBe(pin.bytes);
    expect(createHash("sha256").update(bytes).digest("hex")).toBe(pin.sha256);
    await page.setViewportSize({width:820,height:1180});
    await page.getByRole("link",{name:"Return to practice →",exact:true}).click();
    await selected(page,"Practice");
    await expect(page.locator("#b3")).toHaveValue("10");
    await expect(page.locator("#formula")).toHaveValue("=SUM(B2:B4)");
    await expect(page.locator("#b5")).toHaveText("27");
    await expect(button(page,"Submit worksheet")).toBeVisible();
    await expect(page.locator("[data-assessment-history]")).toBeHidden();
    expect(await root.evaluate(n=>n===document.getElementById("excel-preview"))).toBe(true);
    expect(await form.evaluate(n=>n===document.getElementById("practice"))).toBe(true);
    await button(page,"Submit worksheet").click();
    await expect(page.locator("[data-assessment-results]")).toContainText("Score: 4 / 4");
    await expect(page.locator("[data-assessment-history] > strong")).toHaveText("This session — 1 submitted attempt");
    await expect(page.locator("[data-assessment-history] ol li")).toHaveCount(1);
    await expect(page.locator("[data-assessment-history] ol li")).toHaveText("General office · Update a value and recalculate — 4/4");
    await tab(page,"Quiz").click();
    await expect(page.locator("#score")).toHaveText("Score: 2 / 2");
    await tab(page,"Practice").click();
    await expect(page.locator("[data-assessment-results]")).toContainText("Score: 4 / 4");
    await expect(page.locator("[data-assessment-history] > strong")).toHaveText("This session — 1 submitted attempt");
    await expect(page.locator("[data-assessment-history] ol li")).toHaveCount(1);
    await expect(page.locator("[data-assessment-history] ol li")).toHaveText("General office · Update a value and recalculate — 4/4");
    await noOverflow(page);
  }finally{await context.setOffline(false);}
  await page.reload();
  await selected(page,"Practice");
  await expect(page.locator("[data-assessment-history]")).toBeHidden();
  await expect(page.locator("#b3")).toHaveValue("8");
});

test.describe("Native workspace links without scripts",()=>{
  test.use({javaScriptEnabled:false});
  test("UXR-1A leaves all four original areas and anchor links available",async ({page})=>{
    await page.goto(lesson);
    await expect(page.locator("#s1-workspace-modes")).not.toHaveAttribute("role","tablist");
    await expect(panes(page).filter({visible:true})).toHaveCount(4);
    await page.locator("#s1-mode-workbooks").click();
    await expect(page).toHaveURL(/#s1-workbooks$/);
    await expect(page.locator("#excel-tutorials")).toBeVisible();
    await page.locator("#s1-mode-practice").click();
    await expect(page).toHaveURL(/#s1-practice$/);
    await expect(page.locator("#excel-preview")).toBeVisible();
  });
});
