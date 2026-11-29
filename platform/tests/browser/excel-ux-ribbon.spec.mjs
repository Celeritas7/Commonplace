import { test, expect } from "@playwright/test";

const lesson = "/Office_work/Excel_study/Section_2_Study.html";
const guide = page => page.locator("#f1-ribbon-guide");
const command = (page, name) => page.getByRole("button", { name, exact: true });
const tab = (page, name) => page.getByRole("tab", { name, exact: true });

test.beforeEach(async ({page}) => {
  await page.route("**/*", route => route.request().url().startsWith("http://127.0.0.1:4173/")
    ? route.continue() : route.abort());
});

test("UX-3A ribbon distinguishes working commands from native Excel references", async ({page}) => {
  await page.goto(lesson+"#practice");
  const ribbon = page.getByRole("group", {name:"Excel practice ribbon",exact:true});
  await expect(ribbon).toBeVisible();
  await expect(guide(page)).toHaveJSProperty("open",true);
  await expect(guide(page)).toContainText("reference only, not simulated here");
  await expect(guide(page).locator(".f1-ribbon-previews")).toContainText("Insert Function, AutoSum");
  await expect(guide(page).locator("button,input,a,select,textarea,[tabindex]")).toHaveCount(0);
  for(const name of ["Apply formula","Reset worksheet","Submit task"]){
    await expect(ribbon.getByRole("button",{name,exact:true})).toHaveCount(1);
    await expect(command(page,name)).toBeEnabled();
  }
  await expect(page.getByLabel("Formula for B5",{exact:true})).toBeVisible();
  const bar = await page.locator(".f1-formula-bar").boundingBox();
  const sheet = await page.getByRole("table",{name:"Formula practice worksheet"}).boundingBox();
  expect(bar.y+bar.height).toBeLessThanOrEqual(sheet.y);
  const height=await ribbon.evaluate(el=>el.getBoundingClientRect().height);
  const summary=guide(page).locator("summary");
  await summary.focus();
  await summary.press("Enter");
  await expect(guide(page)).toHaveJSProperty("open",false);
  await expect(summary).toBeFocused();
  await expect(guide(page).locator(".f1-ribbon-previews")).toBeHidden();
  expect(await ribbon.evaluate(el=>el.getBoundingClientRect().height)).toBeLessThan(height);
  for(const name of ["Apply formula","Reset worksheet","Submit task"]) await expect(command(page,name)).toBeVisible();
  await summary.press("Space");
  await expect(guide(page)).toHaveJSProperty("open",true);
  await page.goto("/Office_work/Excel_study/Section_3_Study.html");
  await expect(page.locator(".f1-ribbon")).toHaveCount(0);
});

test("UX-3A folding and offline workspace navigation retain edits, calculation and scores", async ({page,context}) => {
  await page.goto(lesson);
  await page.getByLabel("Professional example").selectOption("jp-ph-trade");
  await page.getByLabel("Formula skill").selectOption("count");
  await tab(page,"Practice").click();
  await command(page,"Start independent task").click();
  const formula=page.getByLabel("Formula for B5",{exact:true});
  await formula.fill("=COUNT(B2:B4)");
  await formula.press("Enter");
  await expect(page.getByLabel("B5 result",{exact:true})).toHaveText("2");
  await expect(page.locator("#f1-history li")).toHaveCount(0);
  await guide(page).locator("summary").click();
  await expect(guide(page)).toHaveJSProperty("open",false);
  await command(page,"Submit task").click();
  await expect(page.locator("#f1-result")).toContainText("Task score: 3 / 3");
  await expect(page.locator("#f1-history li")).toHaveCount(1);
  await guide(page).locator("summary").click();
  await expect(page.locator("#f1-result")).toContainText("Task score: 3 / 3");
  await expect(page.getByLabel("B5 result",{exact:true})).toHaveText("2");
  await expect(page.locator("#f1-history li")).toHaveCount(1);
  await page.locator("#f1-value-1").fill("7");
  await formula.fill("=SUM(B2:B4)");
  await guide(page).locator("summary").click();
  await context.setOffline(true);
  await tab(page,"Study").click();
  await tab(page,"Practice").click();
  await expect(guide(page)).toHaveJSProperty("open",false);
  await expect(formula).toHaveValue("=SUM(B2:B4)");
  await expect(page.locator("#f1-value-1")).toHaveValue("7");
  await expect(page.locator("#f1-mode")).toHaveText("Independent self-assessment");
  await expect(page.locator("#f1-history li")).toHaveCount(1);
  await command(page,"Apply formula").click();
  await expect(page.getByLabel("B5 result",{exact:true})).not.toHaveText("—");
  await expect(page.locator("#f1-history li")).toHaveCount(1);
  await command(page,"Reset worksheet").click();
  await expect(formula).toHaveValue("");
  await expect(page.locator("#f1-value-1")).toHaveValue("");
  await expect(page.locator("#f1-history li")).toHaveCount(1);
  await context.setOffline(false);
});

// Use a fresh Playwright page for each viewport. Navigating to the same
// fragment can retain the previous document and its native details state.
for(const [width,height] of [[320,568],[390,844],[820,1180],[1024,768],[1280,900]]){
  test(`UX-3A working controls and formula bar fit ${width}x${height}`, async ({page}) => {
    await page.setViewportSize({width,height});
    await page.goto(lesson+"#practice");
    for(const open of [true,false]){
      await expect(guide(page)).toHaveJSProperty("open",open);
      for(const name of ["Apply formula","Reset worksheet","Submit task"]){
        const size=await command(page,name).boundingBox();
        expect(size.width).toBeGreaterThanOrEqual(44);
        expect(size.height).toBeGreaterThanOrEqual(44);
      }
      const input=page.getByLabel("Formula for B5",{exact:true});
      expect((await input.boundingBox()).height).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth), "width "+width).toBe(true);
      expect(await page.locator(".f1-ribbon").evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
      if(open) await guide(page).locator("summary").click();
    }
  });
}
