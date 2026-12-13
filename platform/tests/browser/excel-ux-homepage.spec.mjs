import { test, expect } from "@playwright/test";

const home = "/Office_work/Excel_study/index.html";
const tab = (page, name) => page.getByRole("tab", { name, exact: true });

test.beforeEach(async ({page}) => {
  await page.route("**/*", route => route.request().url().startsWith("http://127.0.0.1:4173/")
    ? route.continue() : route.abort());
});

test("UX-1B keeps illustrated curriculum compact and all modes available", async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto(home);
  const lessons = page.locator("#learn .lesson");
  await expect(lessons).toHaveCount(7);
  await expect(lessons.nth(1)).toHaveCSS("min-height","80px");
  expect((await lessons.nth(1).boundingBox()).height).toBeLessThanOrEqual(96);
  await expect(page.locator("#excel-modes")).toHaveCSS("position","sticky");
  await expect(page.locator("#excel-modes")).toBeVisible();
  await expect(page.locator(".hero-art")).toBeVisible();
  await expect(page.locator("#learn .mini svg use")).toHaveCount(7);
  for (const [name,id,count] of [["Practice","practice",7],["Workbooks","workbooks",8]]) {
    await tab(page,name).click();
    await expect(page.locator("#"+id+" .task")).toHaveCount(count);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await tab(page,"Roadmap").click();
  await expect(page.locator("#roadmap .planned-item")).toHaveCount(1);
  await expect(page.locator("#roadmap a")).toHaveCount(0);
  await page.setViewportSize({width:844,height:390});
  await expect(page.locator("#excel-modes")).not.toHaveCSS("position","sticky");
});

test("UX-1B pinned mode switching reveals the new pane without changing history semantics", async ({page}) => {
  await page.setViewportSize({width:390,height:700});
  await page.goto(home+"#workbooks");
  await page.evaluate(() => window.scrollTo(0,document.documentElement.scrollHeight));
  const nav = page.locator("#excel-modes");
  await expect.poll(async () => Math.abs((await nav.boundingBox()).y)).toBeLessThanOrEqual(6);
  await tab(page,"Practice").click();
  await expect(page).toHaveURL(/#practice$/);
  await expect(tab(page,"Practice")).toHaveAttribute("aria-selected","true");
  await expect.poll(async () => {
    const bar = await nav.boundingBox(), pane = await page.locator("#practice").boundingBox();
    return pane.y >= bar.y+bar.height-1 && pane.y < 240;
  }).toBe(true);
  await page.goBack();
  await expect(tab(page,"Workbooks")).toHaveAttribute("aria-selected","true");
  await page.goForward();
  await expect(tab(page,"Practice")).toHaveAttribute("aria-selected","true");
  await tab(page,"Practice").press("ArrowRight");
  await expect(tab(page,"Workbooks")).toBeFocused();
  await expect(page).toHaveURL(/#workbooks$/);
});

test.describe("Native navigation without scripts", () => {
  test.use({javaScriptEnabled:false});
  test("UX-1B leaves the ordinary links and unpinned navigation usable", async ({page}) => {
    await page.setViewportSize({width:390,height:844});
    await page.goto(home);
    await expect(page.locator("#excel-modes")).not.toHaveCSS("position","sticky");
    await page.locator("#mode-workbooks").click();
    await expect(page).toHaveURL(/#workbooks$/);
    await expect(page.locator("#workbooks .task")).toHaveCount(8);
    await expect(page.locator("#learn .lesson")).toHaveCount(7);
  });
});
