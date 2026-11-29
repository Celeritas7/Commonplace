import { test, expect } from "@playwright/test";

const lesson="/Office_work/Excel_study/Section_2_Study.html";
const button=(page,name)=>page.getByRole("button",{name,exact:true});
const tab=(page,name)=>page.getByRole("tab",{name,exact:true});
const coach=page=>page.locator("#f1-guided-coach");
const status=page=>page.locator("#f1-coach-status");
const hint=page=>page.locator("#f1-coach-hint");
const formula=page=>page.getByLabel("Formula for B5",{exact:true});
const result=page=>page.getByLabel("B5 result",{exact:true});

test.beforeEach(async ({page})=>{
  await page.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:4173/")?route.continue():route.abort());
});

test("UX-4A guided steps reflect the actual calculation without recording attempts",async ({page})=>{
  await page.goto(lesson+"#practice");
  await expect(coach(page)).toBeVisible();
  await expect(hint(page)).toHaveJSProperty("open",false);
  await expect(page.locator("#f1-coach-enter")).toHaveAttribute("aria-current","step");
  await expect(page.locator("#f1-coach-example")).toBeHidden();
  await hint(page).locator("summary").press("Enter");
  await expect(page.locator("#f1-coach-example")).toHaveText("=SUM(B2:B4)");
  await expect(formula(page)).toHaveValue("");
  await formula(page).fill("=S U M(B2:B4)");
  await expect(page.locator("#f1-coach-apply")).toHaveAttribute("aria-current","step");
  await button(page,"Apply formula").click();
  await expect(status(page)).toHaveAttribute("data-state","invalid");
  await expect(result(page)).toHaveText("—");
  await expect(page.locator("#f1-feedback")).not.toBeEmpty();
  await formula(page).fill("=COUNT(B2:B4)");
  await button(page,"Apply formula").click();
  await expect(result(page)).toHaveText("3");
  await expect(status(page)).toHaveAttribute("data-state","different");
  await expect(status(page)).toContainText("different function");
  await formula(page).fill("=SUM(B2:B4)");
  await formula(page).press("Enter");
  await expect(result(page)).toHaveText("25");
  await expect(status(page)).toHaveAttribute("data-state","matched");
  await expect(page.locator("#f1-coach-explore")).toHaveAttribute("aria-current","step");
  await expect(page.locator("#f1-history li")).toHaveCount(0);
  await page.locator("#f1-value-0").fill("20");
  await expect(result(page)).toHaveText("—");
  await expect(status(page)).toHaveAttribute("data-state","pending");
  await button(page,"Apply formula").click();
  await expect(result(page)).toHaveText("33");
  await expect(status(page)).toHaveAttribute("data-state","matched");
  await button(page,"Submit task").click();
  await expect(page.locator("#f1-history li")).toHaveCount(1);
  await expect(page.locator("#f1-progress")).toContainText("0 / 5 independent formula skills passed");
  await button(page,"Reset worksheet").click();
  await expect(hint(page)).toHaveJSProperty("open",false);
  await expect(formula(page)).toHaveValue("");
  await expect(status(page)).toHaveAttribute("data-state","pending");
  await expect(page.locator("#f1-history li")).toHaveCount(1);
});

test("UX-4A all five skills and contexts use released formula hints, not a separate evaluator",async ({page})=>{
  test.setTimeout(60000);
  await page.goto(lesson+"#practice");
  for(const context of ["general-office","jp-ph-trade","ph-customer-quote","mechanical-engineering","monthly-expenses"]){
    await page.getByLabel("Professional example").selectOption(context);
    for(const skill of ["sum","average","count","min","max"]){
      await page.getByLabel("Formula skill").selectOption(skill);
      const fn=skill.toUpperCase(),expected="="+fn+"(B2:B4)";
      await expect(page.locator("#f1-coach-function")).toHaveText(fn);
      await expect(hint(page)).toHaveJSProperty("open",false);
      await hint(page).locator("summary").click();
      await expect(page.locator("#f1-coach-example")).toHaveText(expected);
      await expect(formula(page)).toHaveValue("");
      await formula(page).fill(expected);
      await button(page,"Apply formula").click();
      await expect(status(page)).toHaveAttribute("data-state","matched");
      await expect(result(page)).not.toHaveText("—");
    }
  }
  await expect(page.locator("#f1-history li")).toHaveCount(0);
  await page.getByLabel("Formula skill").selectOption("average");
  for(const i of [0,1,2])await page.locator("#f1-value-"+i).fill("");
  await formula(page).fill("=AVERAGE(B2:B4)");
  await button(page,"Apply formula").click();
  await expect(status(page)).toHaveAttribute("data-state","invalid");
  await expect(page.locator("#f1-feedback")).toContainText("AVERAGE requires at least one numeric cell");
});

test("UX-4A hints survive layout and offline navigation but never carry into independent practice",async ({page,context})=>{
  await page.goto(lesson+"#practice");
  await page.getByLabel("Professional example").selectOption("jp-ph-trade");
  await page.getByLabel("Formula skill").selectOption("count");
  await hint(page).locator("summary").click();
  await formula(page).fill("=COUNT(B2:B4)");
  await button(page,"Apply formula").click();
  await expect(result(page)).toHaveText("3");
  await context.setOffline(true);
  await button(page,"Focus mode").click();
  await expect(coach(page)).toBeVisible();
  await expect(hint(page)).toHaveJSProperty("open",true);
  await expect(status(page)).toHaveAttribute("data-state","matched");
  await tab(page,"Study").click();
  await tab(page,"Practice").click();
  await expect(hint(page)).toHaveJSProperty("open",true);
  await expect(formula(page)).toHaveValue("=COUNT(B2:B4)");
  await button(page,"Start independent task").click();
  await expect(coach(page)).toBeHidden();
  await expect(hint(page)).toHaveJSProperty("open",false);
  await expect(page.locator("#f1-coach-example")).toHaveText("");
  await expect(status(page)).toHaveText("");
  await expect(page.locator("#f1-coach-function")).toHaveText("");
  await expect(formula(page)).toHaveValue("");
  await formula(page).fill("=COUNT(B2:B4)");
  await button(page,"Submit task").click();
  await expect(result(page)).toHaveText("2");
  await expect(page.locator("#f1-result")).toContainText("Task score: 3 / 3");
  await expect(coach(page)).toBeHidden();
  await button(page,"Start guided practice").click();
  await expect(coach(page)).toBeVisible();
  await expect(hint(page)).toHaveJSProperty("open",false);
  await expect(page.locator("#f1-history li")).toHaveCount(1);
  await context.setOffline(false);
});

for(const [width,height] of [[320,568],[390,844],[820,1180],[1024,768],[1280,900]]){
  test(`UX-4A guide and worksheet fit ${width}x${height}`,async ({page})=>{
    await page.setViewportSize({width,height});
    await page.goto(lesson+"#practice");
    await hint(page).locator("summary").click();
    const guide=await coach(page).boundingBox();
    const bar=await page.locator(".f1-formula-bar").boundingBox();
    if(width>=900)expect(guide.x+guide.width).toBeLessThanOrEqual(bar.x);
    else expect(guide.y+guide.height).toBeLessThanOrEqual(bar.y);
    expect((await hint(page).locator("summary").boundingBox()).height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await button(page,"Focus mode").click();
    await expect(coach(page)).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await button(page,"Focus mode").click();
    await button(page,"Start independent task").click();
    await expect(coach(page)).toBeHidden();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  });
}
