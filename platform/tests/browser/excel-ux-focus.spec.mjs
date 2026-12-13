import { test, expect } from "@playwright/test";

const lesson = "/Office_work/Excel_study/Section_2_Study.html";
const tab = (page, name) => page.getByRole("tab", {name,exact:true});
const button = (page, name) => page.getByRole("button", {name,exact:true});
const focus = page => button(page,"Focus mode");
const formula = page => page.getByLabel("Formula for B5",{exact:true});
const output = page => page.getByLabel("B5 result",{exact:true});

test.beforeEach(async ({page}) => {
  await page.route("**/*", route => route.request().url().startsWith("http://127.0.0.1:4173/")
    ? route.continue() : route.abort());
});

test("UX-3B focus mode keeps the same worksheet, task, scores and ribbon state offline", async ({page,context}) => {
  await page.goto(lesson);
  await page.getByLabel("Professional example").selectOption("jp-ph-trade");
  await page.getByLabel("Formula skill").selectOption("count");
  await tab(page,"Practice").click();
  await button(page,"Start independent task").click();
  await formula(page).fill("=COUNT(B2:B4)");
  await button(page,"Submit task").click();
  await expect(output(page)).toHaveText("2");
  await expect(page.locator("#f1-result")).toContainText("Task score: 3 / 3");
  await expect(page.locator("#f1-history li")).toHaveCount(1);
  const original = await page.locator("#f1-form").elementHandle();
  const guide = page.locator("#f1-ribbon-guide");
  await guide.locator("summary").click();
  await expect(guide).toHaveJSProperty("open",false);
  await context.setOffline(true);
  await focus(page).click();
  await expect(focus(page)).toHaveAttribute("aria-pressed","true");
  await expect(focus(page)).toBeFocused();
  await expect(page.locator("#f1-focus-context")).toContainText("Japan");
  await expect(page.locator("#f1-focus-context")).toContainText("COUNT");
  for(const selector of [".hero",".f1-lesson-picker",".f1-task-setup",".f1-session-progress","#f1-ribbon-guide"]){
    await expect(page.locator(selector)).toBeHidden();
  }
  for(const selector of ["#f1-task","#f1-formula","#f1-feedback","#f1-result","#f1-output","#f1-submit","#f1-reset"]){
    await expect(page.locator(selector)).toBeVisible();
  }
  await expect(output(page)).toHaveText("2");
  await expect(page.locator("#f1-result")).toContainText("Task score: 3 / 3");
  await expect(page.locator("#f1-mode")).toHaveText("Independent self-assessment");
  await expect(page.locator("#f1-history li")).toHaveCount(1);
  await page.locator("#f1-value-1").fill("7");
  await formula(page).fill("=SUM(B2:B4)");
  await focus(page).press("Space");
  await expect(focus(page)).toHaveAttribute("aria-pressed","false");
  await expect(focus(page)).toBeFocused();
  await expect(page.locator(".f1-lesson-picker")).toBeVisible();
  await expect(page.locator(".f1-task-setup")).toBeVisible();
  await expect(page.locator(".f1-session-progress")).toBeVisible();
  await expect(guide).toBeVisible();
  await expect(guide).toHaveJSProperty("open",false);
  await expect(page.locator("#f1-value-1")).toHaveValue("7");
  await expect(formula(page)).toHaveValue("=SUM(B2:B4)");
  expect(await original.evaluate(node=>node===document.getElementById("f1-form"))).toBe(true);
  await guide.locator("summary").click();
  await focus(page).click();
  await button(page,"Apply formula").click();
  await expect(output(page)).not.toHaveText("—");
  await expect(page.locator("#f1-history li")).toHaveCount(1);
  await tab(page,"Study").click();
  await expect(page.locator(".f1-lesson-picker")).toBeVisible();
  await expect(page.locator("body")).not.toHaveClass(/f1-focus-mode/);
  await tab(page,"Practice").click();
  await expect(focus(page)).toHaveAttribute("aria-pressed","false");
  await expect(guide).toHaveJSProperty("open",true);
  await expect(formula(page)).toHaveValue("=SUM(B2:B4)");
  await expect(page.locator("#f1-value-1")).toHaveValue("7");
  await expect(page.locator("#f1-history li")).toHaveCount(1);
  await button(page,"Reset worksheet").click();
  await expect(formula(page)).toHaveValue("");
  await expect(page.locator("#f1-value-1")).toHaveValue("");
  await expect(page.locator("#f1-history li")).toHaveCount(1);
  await context.setOffline(false);
});

test("UX-3B cell and B5 formula focus indicators follow real editors", async ({page}) => {
  await page.goto(lesson+"#practice");
  const cell=page.locator("#f1-value-0");
  await cell.focus();
  await expect(cell).toBeFocused();
  await expect(cell).toHaveCSS("outline-style","solid");
  await expect(cell).toHaveCSS("outline-color","rgb(33, 115, 70)");
  const header=page.locator(".f1-worksheet tbody tr").nth(1).locator("th");
  await expect(header).toHaveCSS("background-color","rgb(220, 235, 224)");
  await formula(page).focus();
  await expect(formula(page)).toBeFocused();
  await expect(page.locator(".f1-worksheet .answer")).toHaveCSS("background-color","rgb(217, 235, 221)");
  await expect(header).toHaveCSS("background-color","rgb(238, 242, 239)");
  await expect(page.getByRole("table",{name:"Formula practice worksheet"})).toHaveCount(1);
  await expect(page.locator(".f1-sheet-tab")).toHaveText("Sheet1");
  await page.goto("/Office_work/Excel_study/Section_3_Study.html");
  await expect(page.locator("#f1-focus-toggle")).toHaveCount(0);
});

for(const [width,height] of [[320,568],[390,844],[820,1180],[1024,768],[1280,900]]){
  test(`UX-3B worksheet and focus mode fit ${width}x${height}`,async ({page})=>{
    await page.setViewportSize({width,height});
    await page.goto(lesson+"#practice");
    const sheet=page.locator(".f1-worksheet");
    const normal=(await sheet.boundingBox()).width;
    for(const active of [false,true]){
      if(active) await focus(page).click();
      await expect(focus(page)).toHaveAttribute("aria-pressed",String(active));
      const size=await sheet.boundingBox();
      expect(size.width).toBeGreaterThanOrEqual(normal-1);
      if(active && width>=1280) expect(size.width).toBeGreaterThan(normal+100);
      for(const selector of ["#f1-value-0","#f1-value-1","#f1-value-2","#f1-formula","#f1-focus-toggle","#f1-submit"]){
        const control=page.locator(selector);
        await expect(control).toBeVisible();
        const rect=await control.boundingBox();
        expect(rect.height).toBeGreaterThanOrEqual(44);
        expect(rect.width).toBeGreaterThanOrEqual(44);
      }
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      // The existing minimum table width can use a local scroller on tiny phones.
      expect(await sheet.evaluate(el=>el.getBoundingClientRect().right<=innerWidth+1)).toBe(true);
    }
    await focus(page).click();
    await expect(focus(page)).toHaveAttribute("aria-pressed","false");
    await expect(page.locator(".f1-lesson-picker")).toBeVisible();
  });
}

test.describe("Native fallback",()=>{
  test.use({javaScriptEnabled:false});
  test("UX-3B does not hide content or present a dead focus button without scripts",async ({page})=>{
    await page.goto(lesson);
    await expect(page.locator("#f1-focus-toggle")).toBeHidden();
    await expect(page.locator(".f1-lesson-picker")).toBeVisible();
    await expect(page.locator(".f1-session-progress")).toBeVisible();
    await expect(page.locator("#f1-ribbon-guide")).toBeVisible();
    await expect(page.getByRole("table",{name:"Formula practice worksheet"})).toBeVisible();
  });
});
