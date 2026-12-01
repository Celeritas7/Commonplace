import {test, expect} from "@playwright/test";
import {readFile} from "node:fs/promises";

const root = "/Office_work/Excel_study/";
const lessonPage = root + "Section_7_Transform.html";
const lessons = ["clean-imported-text", "convert-imported-types", "shape-imported-table"];
const contexts = ["jp-ph-trade", "general-office", "ph-customer-quote", "mechanical-engineering", "monthly-expenses"];
const columns = ["Code", "Description", "Group", "Units", "Amount"];
const c = (page, name) => page.locator("#f6b-" + name);
const tab = (page, name) => page.getByRole("tab", {name, exact:true});
const column = (page, name) => c(page, "column-controls").locator('[data-column="' + name + '"]');
const control = (page, name, kind) => column(page, name).locator('[data-transform="' + kind + '"]');
async function open(page) {
  await page.goto(lessonPage + "#f6b-practice-view");
  await expect(tab(page, "Practice")).toHaveAttribute("aria-selected", "true");
  await expect(c(page, "scenario")).toHaveValue("jp-ph-trade");
}
async function load(page, lesson, context = "jp-ph-trade") {
  await c(page, "lesson").selectOption(lesson);
  await c(page, "scenario").selectOption(context);
  await c(page, "load-example").click();
}
async function recipe(page, lesson) {
  for (const name of columns) {
    await control(page, name, "trim").setChecked(["Description", "Group"].includes(name));
    await control(page, name, "type").selectOption(lesson === lessons[0] ? "text" : name === "Units" ? "whole" : name === "Amount" ? "decimal" : "text");
    await control(page, name, "keep").setChecked(lesson !== lessons[2] || ["Code", "Description", "Amount"].includes(name));
  }
  await c(page, "remove-blank").check();
  if (lesson === lessons[2]) {
    const target = (await c(page, "source-table").locator("tbody tr").first().locator("td").nth(2).textContent()).trim();
    await c(page, "filter-column").selectOption("Group");
    await c(page, "filter-value").fill(target);
  } else await c(page, "filter-column").selectOption("");
}
async function submit(page, score) {
  await c(page, "submit").click();
  await expect(c(page, "feedback")).toContainText(`${score} / 5`);
}

test.beforeEach(async ({page}) => {
  await page.route("**/*", route => route.request().url().startsWith("http://127.0.0.1:4173/")
    ? route.continue() : route.abort());
});

test("F6B source capture and cleaning retain the last result and expose stale work", async ({page}) => {
  const errors = []; page.on("pageerror", error => errors.push(error.message));
  await open(page);
  await expect(c(page, "submit")).toBeDisabled();
  await c(page, "import").click();
  await expect(c(page, "source-row-count")).toHaveText("7");
  await expect(c(page, "source-column-count")).toHaveText("5");
  await recipe(page, lessons[0]);
  await c(page, "apply").click();
  await expect(c(page, "row-count")).toHaveText("6");
  await expect(c(page, "column-count")).toHaveText("5");
  const first = c(page, "result-table").locator("tbody tr").first().locator("td");
  await expect(first.first()).toHaveText("00201");
  expect(await first.nth(1).textContent()).toBe((await c(page, "source-table").locator("tbody tr").first().locator("td").nth(1).textContent()).trim());
  await submit(page, 5);
  await expect(c(page, "progress")).toContainText("0 / 5");
  const result = await c(page, "result-table").innerText();
  await control(page, "Description", "trim").uncheck();
  await expect(c(page, "freshness")).toContainText(/stale|out of date/i);
  expect(await c(page, "result-table").innerText()).toBe(result);
  await submit(page, 3);
  await control(page, "Description", "trim").check();
  await c(page, "apply").click();
  const original = await c(page, "source").inputValue();
  const captured = await c(page, "source-table").innerText();
  await c(page, "source").fill(original.replace("1800.50", "1801.50"));
  await expect(c(page, "source-freshness")).toContainText(/stale|out of date/i);
  await c(page, "apply").click();
  await expect(c(page, "transform-status")).toContainText(/import.*(current|again)|current.*import/i);
  expect(await c(page, "result-table").innerText()).toBe(result);
  await submit(page, 3);
  await c(page, "import").click();
  await c(page, "apply").click();
  await submit(page, 4);
  const changed = await c(page, "result-table").innerText();
  await c(page, "source").fill('Code,Description\n00201,"unfinished');
  await c(page, "import").click();
  await expect(c(page, "import-status")).toContainText(/unclosed|quote/i);
  expect(await c(page, "result-table").innerText()).toBe(changed);
  expect(await c(page, "source-table").innerText()).not.toBe(captured);
  await c(page, "reset").click();
  await expect(c(page, "source")).toHaveValue(original);
  await expect(c(page, "history").locator(":scope > li")).toHaveCount(4);
  expect(errors).toEqual([]);
});

test("F6B all three lessons complete independent examples in every context with separate progress", async ({page}) => {
  test.setTimeout(90000);
  await open(page);
  await c(page, "independent").click();
  for (const lesson of lessons) {
    await load(page, lesson);
    await expect(c(page, "progress")).toContainText("0 / 5");
    for (const [index, context] of contexts.entries()) {
      if (index) await load(page, lesson, context);
      await expect(c(page, "hint")).toBeHidden();
      await c(page, "delimiter").selectOption(";");
      await c(page, "import").click();
      await recipe(page, lesson);
      await c(page, "apply").click();
      await expect(c(page, "row-count")).toHaveText(lesson === lessons[2] ? "3" : "6");
      await expect(c(page, "column-count")).toHaveText(lesson === lessons[2] ? "3" : "5");
      await submit(page, 5);
      await expect(c(page, "progress")).toContainText(`${index + 1} / 5`);
    }
  }
  await expect(c(page, "history").locator(":scope > li")).toHaveCount(10);
  await load(page, lessons[0]);
  await expect(c(page, "progress")).toContainText("5 / 5");
});

test("F6B explicit types distinguish null and zero, and filtering cannot conceal a conversion error", async ({page}) => {
  await open(page); await load(page, lessons[1]);
  await c(page, "import").click(); await recipe(page, lessons[1]);
  await c(page, "apply").click(); await submit(page, 5);
  await expect(c(page, "result-table").locator("thead")).toContainText("Units · Whole number");
  await expect(c(page, "result-table").locator("thead")).toContainText("Amount · Decimal number");
  await expect(c(page, "result-table")).toContainText("blank (null)");
  await expect(c(page, "result-table").locator("tbody td").filter({hasText:/^0$/})).toHaveCount(2);
  await expect(c(page, "result-table").locator("tbody tr").first().locator("td").first()).toHaveText("00201");
  const result = await c(page, "result-table").innerText();
  const original = await c(page, "source").inputValue();
  await c(page, "source").fill(original.replace("1800.50", "JPY1800"));
  await c(page, "import").click();
  await c(page, "filter-column").selectOption("Group");
  await c(page, "filter-value").fill("no rows match");
  await control(page, "Amount", "keep").uncheck();
  await c(page, "apply").click();
  await expect(c(page, "transform-status")).toContainText(/Source row 2, column Amount/);
  expect(await c(page, "result-table").innerText()).toBe(result);
  await expect(c(page, "freshness")).toContainText(/stale|out of date/i);
  // The source remains text; conversion never edits the imported preview.
  await expect(c(page, "source-table").locator("tbody tr").first()).toContainText("JPY1800");
  await c(page, "source").fill(original);
  await c(page, "import").click(); await recipe(page, lessons[1]);
  await c(page, "apply").click(); await submit(page, 5);
  expect(await c(page, "result-table").innerText()).toBe(result);
});

test("F6B own text stays literal and Files downloads only the canonical source", async ({page}) => {
  await open(page); await load(page, lessons[2]);
  const original = await c(page, "source").inputValue();
  const requests = []; page.on("request", request => requests.push({url:request.url(), body:request.postData()}));
  await c(page, "source").fill('Code,Description,Group,Units,Amount\n00007,"  <img src=x onerror=alert(1)>  ",Manila,,0\n00008,=1+1,Cebu,0,\n');
  await c(page, "import").click();
  await recipe(page, lessons[2]);
  await c(page, "apply").click();
  await expect(c(page, "row-count")).toHaveText("1");
  await expect(c(page, "result-table").locator("tbody tr").first().locator("td")).toHaveText(["00007", "<img src=x onerror=alert(1)>", "0"]);
  await expect(c(page, "result-table").locator("img,script")).toHaveCount(0);
  await submit(page, 4);
  await expect(c(page, "progress")).toContainText("0 / 5");
  await tab(page, "Files").click();
  const pending = page.waitForEvent("download");
  await c(page, "download-sample").click();
  const download = await pending;
  expect(download.suggestedFilename()).toMatch(/^Commonplace-Excel-jp-ph-trade-v1-F6B-.*guided\.csv$/);
  const source = (await readFile(await download.path())).toString("utf8");
  expect(source).toContain("\r\n");
  expect(source.replace(/\r\n/g, "\n")).toBe(original);
  expect(source).not.toContain("onerror");
  expect(requests.filter(request => request.body || request.url.includes("onerror"))).toEqual([]);
});

test("F6B selection, quiz and workspace changes preserve drafts without adding practice attempts", async ({page}) => {
  await open(page);
  const draft = await c(page, "source").inputValue();
  await c(page, "scenario").selectOption("monthly-expenses");
  await c(page, "lesson").selectOption(lessons[2]);
  await expect(c(page, "source")).toHaveValue(draft);
  await c(page, "load-example").click();
  const loaded = await c(page, "source").inputValue();
  expect(loaded).not.toBe(draft);
  await c(page, "import").click(); await recipe(page, lessons[2]);
  await c(page, "apply").click(); await submit(page, 5);
  const result = await c(page, "result-table").innerText();
  await tab(page, "Quiz").click();
  await c(page, "choices").locator("input").first().check();
  await c(page, "check-quiz").click();
  await expect(c(page, "quiz-feedback")).not.toBeEmpty();
  for (const name of ["Files", "Study", "Practice"]) await tab(page, name).click();
  await expect(c(page, "source")).toHaveValue(loaded);
  expect(await c(page, "result-table").innerText()).toBe(result);
  await expect(c(page, "history").locator(":scope > li")).toHaveCount(1);
  await c(page, "delimiter").selectOption(";");
  await expect(c(page, "source-freshness")).toContainText(/stale|out of date/i);
  await c(page, "apply").click();
  await expect(c(page, "transform-status")).toContainText(/import.*(current|again)|current.*import/i);
  expect(await c(page, "result-table").innerText()).toBe(result);
  await page.reload();
  await expect(tab(page, "Practice")).toHaveAttribute("aria-selected", "true");
  await expect(c(page, "history").locator(":scope > li")).toHaveCount(0);
  await expect(c(page, "progress")).toContainText("0 / 5");
});

test("F6B narrow layouts and keyboard tabs keep transformation controls reachable", async ({page}) => {
  await page.setViewportSize({width:320, height:568});
  await open(page); await c(page, "import").click();
  for (const name of ["import", "apply", "submit", "load-example", "reset", "guided", "independent"]) {
    const box = await c(page, name).boundingBox();
    expect(box.height, name).toBeGreaterThanOrEqual(44);
    expect(box.width, name).toBeGreaterThanOrEqual(44);
  }
  for (const name of columns) {
    const select = control(page, name, "type");
    await select.focus(); await expect(select).toBeFocused();
    expect((await select.boundingBox()).height).toBeGreaterThanOrEqual(44);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await tab(page, "Practice").focus(); await page.keyboard.press("ArrowRight");
  await expect(tab(page, "Quiz")).toBeFocused();
  await expect(tab(page, "Quiz")).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("End");
  await expect(tab(page, "Files")).toBeFocused();
  await page.keyboard.press("Home");
  await expect(tab(page, "Study")).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
