import {test,expect} from "@playwright/test";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {fileURLToPath} from "node:url";

const lesson="/Office_work/Excel_study/Section_2_Study.html";
const home="/Office_work/Excel_study/index.html";
const tab=(page,name)=>page.getByRole("tab",{name,exact:true});
const button=(page,name)=>page.getByRole("button",{name,exact:true});
const choice=page=>page.getByLabel("Workbook example",{exact:true});
const formula=page=>page.getByLabel("Formula for B5",{exact:true});
const pins=JSON.parse(await readFile(fileURLToPath(new URL("../fixtures/excel-workbook-release-v1.json",import.meta.url)),"utf8")).files.filter(f=>f.family==="F1");

test.beforeEach(async ({page})=>{
  await page.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:4173/")?route.continue():route.abort());
});

test("UX-5A all ten F1 releases download exact pinned bytes from the loaded offline library",async ({page,context})=>{
  test.setTimeout(60000);
  await page.goto(lesson+"#f1-tutorial");
  await expect(tab(page,"Workbooks")).toHaveAttribute("aria-selected","true");
  await expect(choice(page)).toHaveValue("current");
  await expect(choice(page).locator("option")).toHaveCount(6);
  await context.setOffline(true);
  try{
    for(const scenario of [...new Set(pins.map(f=>f.scenario))]){
      await choice(page).selectOption(scenario);
      await expect(page.locator("#f1-workbook-version")).toHaveText("Scenario version 1 · F1 formula foundations 1 · 6 sheets");
      await expect(page.locator("#f1-workbook-solutions")).not.toHaveAttribute("open","");
      for(const kind of ["practice","solution"]){
        const pin=pins.find(f=>f.scenario===scenario&&f.kind===kind);
        if(kind==="solution")await page.locator("#f1-workbook-solutions summary").click();
        await expect(page.locator("#f1-"+kind+"-filename")).toHaveText(pin.filename);
        const pending=page.waitForEvent("download");
        await button(page,"Download "+kind+" workbook (.xlsx)").click();
        const download=await pending;
        expect(download.suggestedFilename()).toBe(pin.filename);
        const bytes=await readFile(await download.path());
        expect(bytes.length).toBe(pin.bytes);
        expect(createHash("sha256").update(bytes).digest("hex")).toBe(pin.sha256);
        await expect(page.locator("#f1-download-status")).toContainText(pin.filename);
      }
    }
    // The shared labels wrap populated selects, so their exact label text
    // includes option text in Playwright. Assert the original controls by ID.
    await expect(page.locator("#f1-scenario")).toHaveValue("general-office");
    await expect(page.locator("#f1-lesson")).toHaveValue("sum");
  }finally{await context.setOffline(false);}
});

test("UX-5A download-only choice leaves lesson inputs, assessments, quiz and history unchanged",async ({page})=>{
  await page.goto(lesson+"#practice");
  await page.getByLabel("Professional example").selectOption("jp-ph-trade");
  await page.getByLabel("Formula skill").selectOption("count");
  await button(page,"Start independent task").click();
  await formula(page).fill("=COUNT(B2:B4)");
  await button(page,"Submit task").click();
  const result=await page.locator("#f1-result").textContent();
  const history=await page.locator("#f1-history").textContent();
  await tab(page,"Quiz").click();
  await page.locator("#f1-options input").first().check();
  await button(page,"Check answer").click();
  const quiz=await page.locator("#f1-quiz-feedback").textContent();
  await tab(page,"Workbooks").click();
  await expect(page.locator("#f1-workbook-context")).toContainText("Japan");
  await choice(page).selectOption("monthly-expenses");
  await expect(page.locator("#f1-workbook-context")).toHaveText("Finance and expenses · JPY");
  await expect(page.locator("#f1-workbook-situation")).toContainText("monthly office expense");
  await expect(page.locator("#f1-workbook-lesson-context")).toContainText("Japan");
  await page.getByRole("link",{name:"Return to practice →",exact:true}).click();
  await expect(tab(page,"Practice")).toBeFocused();
  await expect(formula(page)).toHaveValue("=COUNT(B2:B4)");
  await expect(page.locator("#f1-result")).toHaveText(result);
  await expect(page.locator("#f1-history")).toHaveText(history);
  await expect(page.locator("#f1-submission-ack")).toHaveAttribute("data-state","passed");
  await page.locator("#f1-value-1").fill("7");
  await formula(page).fill("=SUM(B2:B4)");
  await tab(page,"Workbooks").click();
  await expect(choice(page)).toHaveValue("monthly-expenses");
  await choice(page).selectOption("current");
  await expect(page.locator("#f1-workbook-context")).toContainText("Japan");
  await tab(page,"Quiz").click();
  await expect(page.locator("#f1-options input").first()).toBeChecked();
  await expect(page.locator("#f1-quiz-feedback")).toHaveText(quiz);
  await tab(page,"Practice").click();
  await expect(formula(page)).toHaveValue("=SUM(B2:B4)");
  await expect(page.locator("#f1-value-1")).toHaveValue("7");
  await expect(page.locator("#f1-history")).toHaveText(history);
  await expect(page.locator("#f1-result")).toBeEmpty();
});

test("UX-5A current example follows shared selector and legacy links remain functional",async ({page})=>{
  await page.goto(lesson+"#f1-tutorial");
  await page.getByRole("link",{name:"Change example",exact:true}).click();
  await expect(page).toHaveURL(/#f1-scenario$/);
  await expect(tab(page,"Workbooks")).toHaveAttribute("aria-selected","true");
  await page.getByLabel("Professional example").selectOption("mechanical-engineering");
  await expect(page.locator("#f1-workbook-context")).toHaveText("Mechanical engineering · pieces");
  await choice(page).selectOption("ph-customer-quote");
  await page.getByLabel("Formula skill").selectOption("max");
  await expect(choice(page)).toHaveValue("ph-customer-quote");
  await expect(page.locator("#f1-workbook-context")).toContainText("PHP");
  await page.reload();
  await expect(tab(page,"Workbooks")).toHaveAttribute("aria-selected","true");
  await expect(choice(page)).toHaveValue("current");
});

test("UX-5A homepage retains eight described library categories and existing destinations",async ({page})=>{
  await page.goto(home+"#workbooks");
  const cards=page.locator("#workbooks .task");
  await expect(cards).toHaveCount(8);
  const links=await cards.locator("a").evaluateAll(nodes=>nodes.map(n=>n.getAttribute("href")));
  expect(links).toEqual(["Section_1_Study.html#excel-tutorials","Section_2_Study.html#f1-tutorial","Section_3_Study.html#f2-workbook-title","Section_4_Study.html#f3-workbook-title","Section_5_Study.html#f4-workbook-title","Section_6_Study.html#f5d1-workbook-title","Section_6_PivotTables.html#f5d2-workbook-title","Section_6_Charts.html#f5d3-workbook-title"]);
  await expect(cards.locator(".workbook-description")).toHaveCount(8);
  for(const card of await cards.all())await expect(card.locator(".workbook-description")).not.toBeEmpty();
  await page.getByRole("link",{name:"Open Section 2 tutorial files"}).click();
  await expect(tab(page,"Workbooks")).toHaveAttribute("aria-selected","true");
  await page.getByRole("link",{name:"← Back to Excel workbooks",exact:true}).click();
  await expect(page).toHaveURL(/index\.html#workbooks$/);
});

for(const [width,height] of [[320,568],[390,844],[820,1180],[1024,768],[1280,900]]){
  test("UX-5A library fits "+width+"x"+height,async ({page})=>{
    await page.setViewportSize({width,height});
    await page.goto(lesson+"#workbooks");
    await choice(page).selectOption("jp-ph-trade");
    await page.locator("#f1-workbook-solutions summary").click();
    for(const control of [choice(page),button(page,"Download practice workbook (.xlsx)"),button(page,"Download solution workbook (.xlsx)")]){
      const box=await control.boundingBox();
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.width).toBeGreaterThanOrEqual(44);
    }
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  });
}
