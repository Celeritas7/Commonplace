import { test, expect } from "@playwright/test";

const section2 = "/Office_work/Excel_study/Section_2_Study.html";
const section3 = "/Office_work/Excel_study/Section_3_Study.html";

test.beforeEach(async ({ page }) => {
  await page.route("**/*", route => route.request().url().startsWith("http://127.0.0.1:4173/")
    ? route.continue() : route.abort());
});

test("UX-1A visual foundation is readable and scoped to the Section 2 pilot", async ({ page }) => {
  for (const [width, height] of [[320,568], [390,844], [820,1180], [1024,768], [1280,900]]) {
    await page.setViewportSize({ width, height });
    await page.goto(section2);
    await expect(page.locator("body")).toHaveClass(/excel-ux-pilot/);
    await expect(page.locator(".hero")).toHaveCSS("background-color", "rgb(24, 92, 55)");
    await expect(page.locator(".panel").first()).toHaveCSS("border-radius", "10px");
    await page.keyboard.press("Tab");
    await expect(page.locator('nav.crumb a').first()).toBeFocused();
    await expect(page.locator('nav.crumb a').first()).toHaveCSS("outline-color", "rgb(33, 115, 70)");
    await page.getByRole("tab", { name: "Practice", exact: true }).click();
    await expect(page.locator("#f1-guided")).toHaveCSS("min-height", "44px");
    await expect(page.locator("#f1-scenario")).toHaveCSS("min-height", "44px");
    await expect(page.getByRole("table", { name: "Formula practice worksheet" })).toBeVisible();
    await page.getByRole("tab", { name: "Workbooks", exact: true }).click();
    await expect(page.locator("#f1-tutorial")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      "No document-level horizontal overflow at " + width).toBe(true);
  }
  await page.goto(section3);
  await expect(page.locator("body")).not.toHaveClass(/excel-ux-pilot/);
  expect(await page.locator("body").evaluate(el =>
    getComputedStyle(el).getPropertyValue("--excel-ui-primary").trim())).toBe("");
});

test("UX-1A retains independent calculation, session results and workbook actions", async ({ page }) => {
  await page.setViewportSize({ width:390, height:844 });
  await page.goto(section2);
  await page.getByLabel("Professional example").selectOption("jp-ph-trade");
  await page.getByLabel("Formula skill").selectOption("count");
  await page.getByRole("tab", { name: "Practice", exact: true }).click();
  await page.getByRole("button", { name:"Start independent task", exact:true }).click();
  await page.getByLabel("Formula for B5", { exact:true }).fill("=COUNT(B2:B4)");
  await page.getByRole("button", { name:"Submit task", exact:true }).click();
  await expect(page.getByLabel("B5 result", { exact:true })).toHaveText("2");
  await expect(page.locator("#f1-result")).toContainText("Task score: 3 / 3");
  await expect(page.locator("#f1-progress")).toContainText("1 / 5 independent formula skills passed");
  await page.getByRole("tab", { name: "Workbooks", exact: true }).click();
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name:"Download practice workbook (.xlsx)", exact:true }).click();
  expect((await pending).suggestedFilename()).toBe("Commonplace-Excel-jp-ph-trade-v1-F1-practice.xlsx");
  await expect(page.locator("#f1-progress")).toContainText("1 / 5 independent formula skills passed");
  await page.locator("#f1-tutorial details summary").click();
  await expect(page.getByRole("button", { name:"Download solution workbook (.xlsx)", exact:true })).toBeVisible();
});
