import { test, expect } from "@playwright/test";

const lesson="/Office_work/Excel_study/Section_2_Study.html";
const tab=(page,name)=>page.getByRole("tab",{name,exact:true});
const cases=[
  ["general-office","General office","items",["Notebooks","Pens","Folders"],[12,8,5]],
  ["jp-ph-trade","Japan–Philippines second-hand trading","items",["Used office chairs","Used rice cookers","Used electric fans"],[6,4,9]],
  ["ph-customer-quote","Philippines customer quotation","PHP",["Used bookshelf","Used dining table","Used electric fan"],[1800,3200,950]],
  ["mechanical-engineering","Mechanical engineering","pieces",["M8 bolts","Bearings","Spacers"],[24,4,14]],
  ["monthly-expenses","Finance and expenses","JPY",["Rent","Electricity","Transport"],[50000,8000,12000]]
];

test.beforeEach(async ({page})=>{
  await page.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:4173/")
    ? route.continue() : route.abort());
});

test("UX-2B worked examples follow all five released skills and professional contexts",async ({page})=>{
  test.setTimeout(60000);
  await page.goto(lesson);
  await expect(tab(page,"Study")).toHaveAttribute("aria-selected","true");
  const table=page.getByRole("table",{name:"Worked formula example"});
  for(const [id,title,unit,labels,values] of cases){
    await page.getByLabel("Professional example").selectOption(id);
    await expect(page.locator("#f1-example-context")).toContainText(title);
    const sum=values.reduce((a,b)=>a+b,0);
    for(const [skill,expected] of [["sum",sum],["average",sum/3],["count",3],["min",Math.min(...values)],["max",Math.max(...values)]]){
      await page.getByLabel("Formula skill").selectOption(skill);
      await expect(page.locator("#f1-title")).toContainText(skill.toUpperCase());
      await expect(page.locator("#f1-explain")).not.toBeEmpty();
      await expect(page.locator("#f1-example-formula")).toHaveText("="+skill.toUpperCase()+"(B2:B4)");
      await expect(table.locator("tbody tr")).toHaveCount(3);
      for(let i=0;i<3;i++){
        const row=table.locator("tbody tr").nth(i);
        await expect(row.locator("th")).toHaveText("B"+(i+2));
        await expect(row.locator("td").nth(0)).toHaveText(labels[i]);
        await expect(row.locator("td").nth(1)).toHaveText(String(values[i]));
      }
      const result=await page.locator("#f1-example-result").textContent();
      expect(result).not.toBe("");
      expect(Number(result)).toBeCloseTo(expected,8);
      await expect(page.locator("#f1-example-unit")).toHaveText(skill==="count"?"numeric cells":unit);
      await expect(table.locator("input,button,select,textarea")).toHaveCount(0);
    }
  }
  await tab(page,"Practice").click();
  await expect(page.locator("#f1-history li")).toHaveCount(0);
  await expect(page.locator("#f1-progress")).toContainText("0 / 5 independent formula skills passed");
});

test("UX-2B Study example is isolated from independent inputs, edits and results",async ({page,context})=>{
  await page.goto(lesson);
  await page.getByLabel("Professional example").selectOption("jp-ph-trade");
  await page.getByLabel("Formula skill").selectOption("count");
  await page.getByRole("link",{name:"Open practice →",exact:true}).click();
  await expect(tab(page,"Practice")).toBeFocused();
  await expect(page).toHaveURL(/#practice$/);
  await page.getByRole("button",{name:"Start independent task",exact:true}).click();
  const formula=page.getByLabel("Formula for B5",{exact:true});
  await formula.fill("=COUNT(B2:B4)");
  await page.getByRole("button",{name:"Submit task",exact:true}).click();
  await expect(page.getByLabel("B5 result",{exact:true})).toHaveText("2");
  await expect(page.locator("#f1-result")).toContainText("Task score: 3 / 3");
  await expect(page.locator("#f1-history li")).toHaveCount(1);
  await context.setOffline(true);
  await tab(page,"Study").click();
  await expect(page.locator("#f1-concept")).toHaveJSProperty("open",false);
  await expect(page.locator("#f1-example-result")).toBeHidden();
  await page.locator("#f1-concept summary").click();
  await expect(page.locator("#f1-example-result")).toHaveText("3");
  await expect(page.locator("#f1-example-rows tr").nth(1).locator("td").nth(1)).toHaveText("4");
  await page.getByRole("link",{name:"Open practice →",exact:true}).click();
  await expect(formula).toHaveValue("=COUNT(B2:B4)");
  await expect(page.locator("#f1-value-1")).toHaveValue("");
  await expect(page.locator("#f1-result")).toContainText("Task score: 3 / 3");
  await page.locator("#f1-value-1").fill("7");
  await formula.fill("=SUM(B2:B4)");
  await tab(page,"Study").click();
  await expect(page.locator("#f1-example-result")).toHaveText("3");
  await expect(page.locator("#f1-example-rows tr").nth(1).locator("td").nth(1)).toHaveText("4");
  await page.getByRole("link",{name:"Open practice →",exact:true}).click();
  await expect(formula).toHaveValue("=SUM(B2:B4)");
  await expect(page.locator("#f1-value-1")).toHaveValue("7");
  await expect(page.locator("#f1-mode")).toHaveText("Independent self-assessment");
  await expect(page.locator("#f1-history li")).toHaveCount(1);
  await expect(page.locator("#f1-progress")).toContainText("1 / 5 independent formula skills passed");
  await context.setOffline(false);
});

test("UX-2B concept presentation fits narrow phones, iPad and desktop",async ({page})=>{
  for(const [width,height] of [[320,568],[390,844],[820,1180],[1024,768],[1280,900]]){
    await page.setViewportSize({width,height});
    await page.goto(lesson);
    await page.getByLabel("Professional example").selectOption("ph-customer-quote");
    await page.getByLabel("Formula skill").selectOption("average");
    await expect(page.locator("#f1-example-formula")).toBeVisible();
    await expect(page.locator("#f1-example-result")).toBeVisible();
    const link=page.getByRole("link",{name:"Open practice →",exact:true});
    const size=await link.boundingBox();
    expect(size.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),
      "Study width "+width).toBe(true);
    expect(await page.locator(".excel-concept-example").evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  }
});

test.describe("Native navigation fallback",()=>{
  test.use({javaScriptEnabled:false});
  test("UX-2B practice link remains a native fragment link",async ({page})=>{
    await page.goto(lesson);
    await page.getByRole("link",{name:"Open practice →",exact:true}).click();
    await expect(page).toHaveURL(/#practice$/);
    await expect(page.locator("#practice")).toBeVisible();
  });
});
