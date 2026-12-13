import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

const lesson = "/Office_work/Excel_study/Section_2_Study.html";
const tab = (page, name) => page.getByRole("tab", {name, exact: true});

test.beforeEach(async ({page}) => {
  await page.route("**/*", route => route.request().url().startsWith("http://127.0.0.1:4173/")
    ? route.continue() : route.abort());
});

test("UX-2A separates views and preserves exercise, quiz and session state", async ({page, context}) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto(lesson);
  await expect(tab(page,"Study")).toHaveAttribute("aria-selected","true");
  await expect(page.locator("#f1-explain")).toBeVisible();
  await expect(page.locator("#practice")).toBeHidden();
  await expect(page.locator("#quiz")).toBeHidden();
  await expect(page.locator("#workbooks")).toBeHidden();
  await page.getByLabel("Professional example").selectOption("jp-ph-trade");
  await page.getByLabel("Formula skill").selectOption("count");
  await tab(page,"Practice").click();
  await page.getByRole("button",{name:"Start independent task",exact:true}).click();
  const formula=page.getByLabel("Formula for B5",{exact:true});
  await formula.fill("=COUNT(B2:B4)");
  await page.getByRole("button",{name:"Submit task",exact:true}).click();
  await expect(page.locator("#f1-result")).toContainText("Task score: 3 / 3");
  await expect(page.locator("#f1-progress")).toContainText("1 / 5 independent formula skills passed");
  await expect(page.locator("#f1-history li")).toHaveCount(1);
  await tab(page,"Quiz").click();
  const choice=page.locator("#f1-options input").first();
  await choice.check();
  await page.getByRole("button",{name:"Check answer",exact:true}).click();
  const feedback=await page.locator("#f1-quiz-feedback").textContent();
  expect(feedback).toBeTruthy();
  await tab(page,"Study").click();
  // Independent practice still does not open the formula example automatically.
  await expect(page.locator("#f1-concept")).not.toHaveAttribute("open","");
  await tab(page,"Practice").click();
  await expect(formula).toHaveValue("=COUNT(B2:B4)");
  await expect(page.getByLabel("B5 result",{exact:true})).toHaveText("2");
  await expect(page.locator("#f1-result")).toContainText("Task score: 3 / 3");
  await expect(page.locator("#f1-history li")).toHaveCount(1);
  // Unsubmitted edits are kept as well, without another submission or reset.
  await page.locator("#f1-value-1").fill("7");
  await formula.fill("=SUM(B2:B4)");
  await context.setOffline(true);
  await tab(page,"Workbooks").click();
  await expect(page.locator("#f1-workbook-context")).toContainText("Japan");
  const pending=page.waitForEvent("download");
  await page.getByRole("button",{name:"Download practice workbook (.xlsx)",exact:true}).click();
  const download=await pending;
  expect(download.suggestedFilename()).toBe("Commonplace-Excel-jp-ph-trade-v1-F1-practice.xlsx");
  expect((await readFile(await download.path())).subarray(0,4).toString("hex")).toBe("504b0304");
  await tab(page,"Quiz").click();
  await expect(choice).toBeChecked();
  await expect(page.locator("#f1-quiz-feedback")).toHaveText(feedback);
  await tab(page,"Practice").click();
  await expect(formula).toHaveValue("=SUM(B2:B4)");
  await expect(page.locator("#f1-value-1")).toHaveValue("7");
  await expect(page.locator("#f1-mode")).toHaveText("Independent self-assessment");
  await expect(page.locator("#f1-history li")).toHaveCount(1);
  await expect(page.locator("#f1-progress")).toContainText("1 / 5 independent formula skills passed");
  await page.getByRole("button",{name:"Reset worksheet",exact:true}).click();
  await expect(formula).toHaveValue("");
  await expect(page.locator("#f1-value-1")).toHaveValue("");
  await expect(page.locator("#f1-history li")).toHaveCount(1);
  await context.setOffline(false);
});

test("UX-2A supports legacy deep links, keyboard navigation and browser history", async ({page}) => {
  for (const [hash, name, id] of [
    ["", "Study", "study"], ["#f1-guided", "Practice", "practice"],
    ["#f1-tutorial", "Workbooks", "workbooks"], ["#f1-quiz", "Quiz", "quiz"],
    ["#f1-formula", "Practice", "practice"], ["#f1-progress", "Practice", "practice"],
    ["#f1-concept", "Study", "study"], ["#f1-scenario", "Workbooks", "workbooks"],
    ["#unknown-fragment", "Study", "study"]
  ]) {
    await page.goto(lesson+hash);
    await expect(tab(page,name)).toHaveAttribute("aria-selected","true");
    await expect(page.locator("#"+id)).toBeVisible();
    expect(await page.evaluate(() => location.hash)).toBe(hash);
    await expect(page.getByRole("tabpanel")).toHaveCount(1);
  }
  await page.goto(lesson);
  await tab(page,"Study").press("ArrowRight");
  await expect(tab(page,"Practice")).toBeFocused();
  await expect(page).toHaveURL(/#practice$/);
  await page.getByLabel("Formula for B5",{exact:true}).fill("=SUM(B2:B4)");
  await tab(page,"Practice").press("End");
  await expect(tab(page,"Workbooks")).toBeFocused();
  await expect(page).toHaveURL(/#workbooks$/);
  await page.goBack();
  await expect(tab(page,"Practice")).toHaveAttribute("aria-selected","true");
  await expect(page.getByLabel("Formula for B5",{exact:true})).toHaveValue("=SUM(B2:B4)");
  await page.goForward();
  await expect(tab(page,"Workbooks")).toHaveAttribute("aria-selected","true");
  await page.getByRole("link",{name:"Change example",exact:true}).click();
  await expect(page).toHaveURL(/#f1-scenario$/);
  await expect(tab(page,"Workbooks")).toHaveAttribute("aria-selected","true");
  await page.reload();
  await expect(tab(page,"Workbooks")).toHaveAttribute("aria-selected","true");
  await tab(page,"Practice").click();
  // Session-only data is not promoted to persisted records.
  await expect(page.getByLabel("Formula for B5",{exact:true})).toHaveValue("");
  await expect(page.locator("#f1-history li")).toHaveCount(0);
});

test("UX-2A tab controls fit phone, iPad and desktop widths", async ({page}) => {
  for (const [width,height] of [[320,568],[390,844],[820,1180],[1024,768],[1280,900]]) {
    await page.setViewportSize({width,height});
    await page.goto(lesson);
    for (const name of ["Study","Practice","Quiz","Workbooks"]) {
      const control=tab(page,name);
      await control.click();
      await expect(control).toHaveAttribute("aria-selected","true");
      const size=await control.boundingBox();
      expect(size.width).toBeGreaterThanOrEqual(44);
      expect(size.height).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth<=innerWidth),
        name+" at "+width).toBe(true);
    }
  }
});

test.describe("Native fragment fallback", () => {
  test.use({javaScriptEnabled:false});
  test("UX-2A does not conceal content when scripts are disabled", async ({page}) => {
    await page.goto(lesson);
    for (const id of ["study","practice","quiz","workbooks"]) {
      await expect(page.locator("#"+id)).toBeVisible();
    }
    await page.getByRole("navigation",{name:"Lesson workspace"}).getByRole("link",{name:"Workbooks"}).click();
    await expect(page).toHaveURL(/#workbooks$/);
    await expect(page.locator("#f1-tutorial")).toBeVisible();
  });
});
