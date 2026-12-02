import {test, expect} from "@playwright/test";
import {readFile} from "node:fs/promises";

const root = "/Office_work/Excel_study/", lessonPage = root + "Section_7_Combine.html";
const lessons = ["append-imported-tables", "merge-left-outer", "merge-inner-matches"];
const contexts = ["jp-ph-trade", "general-office", "ph-customer-quote", "mechanical-engineering", "monthly-expenses"];
const c = (page, name) => page.locator("#f6c-" + name);
const tab = (page, name) => page.getByRole("tab", {name, exact:true});
const cells = (page, table, row) => c(page, table).locator("tbody tr").nth(row).locator("td");
const expanded = (page, name) => c(page, "expand-columns").locator('[data-column="' + name + '"]');
async function open(page) {
  await page.goto(lessonPage + "#f6c-practice-view");
  await expect(tab(page, "Practice")).toHaveAttribute("aria-selected", "true");
  await expect(c(page, "scenario")).toHaveValue("jp-ph-trade");
}
async function load(page, lesson, context = "jp-ph-trade") {
  await c(page, "lesson").selectOption(lesson); await c(page, "scenario").selectOption(context);
  await c(page, "load-example").click();
}
async function capture(page) { await c(page, "left-import").click(); await c(page, "right-import").click(); }
async function configure(page, lesson) {
  await c(page, "operation").selectOption(lesson === lessons[0] ? "append" : "merge");
  if (lesson === lessons[0]) await c(page, "append-order").selectOption("left-first");
  else {
    await c(page, "join").selectOption(lesson === lessons[1] ? "left" : "inner");
    await c(page, "left-key").selectOption("Code"); await c(page, "right-key").selectOption("ReferenceCode");
    await expanded(page, "Category").check(); await expanded(page, "Location").check();
  }
}
async function submit(page, score) {
  await c(page, "submit").click(); await expect(c(page, "feedback")).toContainText(`${score} / 4`);
}
test.beforeEach(async ({page}) => {
  await page.route("**/*", route => route.request().url().startsWith("http://127.0.0.1:4173/") ? route.continue() : route.abort());
});

test("F6C append aligns names across reordered columns, retains duplicate rows and distinguishes missing cells", async ({page}) => {
  await open(page); await expect(c(page, "operation")).toHaveValue("");
  await expect(c(page, "submit")).toBeDisabled();
  await c(page, "left-import").click(); await expect(c(page, "left-row-count")).toHaveText("3");
  await c(page, "right-import").click(); await expect(c(page, "right-row-count")).toHaveText("3");
  const left = await cells(page, "left-table", 0).allTextContents();
  const right = await cells(page, "right-table", 0).allTextContents();
  await configure(page, lessons[0]); await c(page, "combine").click();
  await expect(c(page, "row-count")).toHaveText("6"); await expect(c(page, "column-count")).toHaveText("5");
  expect((await c(page, "result-table").locator("thead th").allTextContents()).slice(1)).toEqual(["Code", "Description", "Units", "Amount", "Note"]);
  expect(await cells(page, "result-table", 0).allTextContents()).toEqual([...left, "blank (null)"]);
  expect(await cells(page, "result-table", 3).allTextContents()).toEqual([right[1], right[0], right[3], "blank (null)", right[2]]);
  expect(await cells(page, "result-table", 3).allTextContents()).toEqual(await cells(page, "result-table", 4).allTextContents());
  await expect(c(page, "result-table").locator("td").filter({hasText:/^blank \(null\)$/})).toHaveCount(6);
  await expect(c(page, "result-table")).toContainText("empty text");
  await expect(cells(page, "result-table", 0).first()).toHaveText(/^0\d+$/);
  await submit(page, 4); await expect(c(page, "progress")).toContainText("0 / 5");
  const result = await c(page, "result-table").innerText();
  await c(page, "append-order").selectOption("right-first");
  await expect(c(page, "freshness")).toContainText(/stale|out of date/i);
  expect(await c(page, "result-table").innerText()).toBe(result); await submit(page, 2);
  await c(page, "combine").click(); await submit(page, 3);
  expect(await cells(page, "result-table", 0).allTextContents()).toEqual([right[1], right[0], right[3], "blank (null)", right[2]]);
});

test("F6C left and inner joins expand every match and make unmatched sources visible", async ({page}) => {
  const errors = []; page.on("pageerror", error => errors.push(error.message));
  await open(page); await load(page, lessons[1]); await capture(page); await configure(page, lessons[1]);
  await c(page, "combine").click(); await submit(page, 4);
  await expect(c(page, "row-count")).toHaveText("8"); await expect(c(page, "column-count")).toHaveText("6");
  await expect(c(page, "result-table").locator("tbody th")).toHaveText([
    "L2 · R2", "L2 · R4", "L3 · R3", "L4 · R5", "L5 · no match", "L6 · R2", "L6 · R4", "L7 · no match",
  ]);
  expect((await c(page, "result-table").locator("thead th").allTextContents()).slice(-2)).toEqual(["Right.Category", "Right.Location"]);
  for (const [metric, value] of Object.entries({matchedLeftRows:4, unmatchedLeftRows:2, unmatchedRightRows:1, multipleMatchLeftRows:2, matchedPairs:6}))
    await expect(c(page, "diagnostics").locator('[data-metric="' + metric + '"]')).toHaveText(String(value));
  expect(await cells(page, "result-table", 0).first().textContent()).toBe(await cells(page, "result-table", 1).first().textContent());
  expect(await cells(page, "result-table", 0).last().textContent()).not.toBe(await cells(page, "result-table", 1).last().textContent());
  await expect(c(page, "result-table").locator("td").filter({hasText:/^blank \(null\)$/})).toHaveCount(4);
  await load(page, lessons[2]); await capture(page); await configure(page, lessons[2]);
  await c(page, "combine").click(); await submit(page, 4);
  await expect(c(page, "row-count")).toHaveText("6");
  await expect(c(page, "result-table").locator("tbody th")).toHaveText(["L2 · R2", "L2 · R4", "L3 · R3", "L4 · R5", "L6 · R2", "L6 · R4"]);
  await expect(c(page, "diagnostics").locator('[data-metric="unmatchedLeftRows"]')).toHaveText("2");
  expect(errors).toEqual([]);
});

test("F6C all independent lessons and contexts grade through real source and combination controls", async ({page}) => {
  test.setTimeout(90000); await open(page); await c(page, "independent").click();
  for (const lesson of lessons) {
    await load(page, lesson); await expect(c(page, "progress")).toContainText("0 / 5");
    for (const [index, context] of contexts.entries()) {
      if (index) await load(page, lesson, context);
      await expect(c(page, "hint")).toBeHidden();
      await expect(c(page, "left-delimiter")).toHaveValue(";"); await expect(c(page, "right-delimiter")).toHaveValue(";");
      await capture(page); await configure(page, lesson); await c(page, "combine").click(); await submit(page, 4);
      await expect(c(page, "row-count")).toHaveText(lesson === lessons[1] ? "8" : "6");
      await expect(c(page, "column-count")).toHaveText(lesson === lessons[0] ? "5" : "6");
      await expect(c(page, "progress")).toContainText(`${index + 1} / 5`);
    }
  }
  await expect(c(page, "history").locator(":scope > li")).toHaveCount(10);
  await load(page, lessons[0]); await expect(c(page, "progress")).toContainText("5 / 5");
});

test("F6C either source or delimiter can become stale and errors preserve both previews and the last result", async ({page}) => {
  await open(page); await load(page, lessons[1]); await capture(page); await configure(page, lessons[1]);
  await c(page, "combine").click(); await submit(page, 4);
  const left = await c(page, "left-source").inputValue(), right = await c(page, "right-source").inputValue();
  const key = await cells(page, "left-table", 0).first().textContent();
  expect(left).toContain(key);
  const result = await c(page, "result-table").innerText(), rightPreview = await c(page, "right-table").innerText();
  await c(page, "left-source").fill(left.replace(key, "09991"));
  await expect(c(page, "left-freshness")).toContainText(/stale|out of date/i);
  await c(page, "combine").click(); await expect(c(page, "combine-status")).toContainText(/import.*left|left.*import/i);
  expect(await c(page, "result-table").innerText()).toBe(result); await submit(page, 2);
  await c(page, "left-import").click(); await c(page, "combine").click(); await submit(page, 3);
  const changed = await c(page, "result-table").innerText();
  await c(page, "right-source").fill('ReferenceCode,Category,Location\n00001,"unfinished');
  await c(page, "right-import").click(); await expect(c(page, "right-status")).toContainText(/unclosed|quote/i);
  expect(await c(page, "right-table").innerText()).toBe(rightPreview);
  expect(await c(page, "result-table").innerText()).toBe(changed);
  await c(page, "right-source").fill(right); await c(page, "right-delimiter").selectOption(";");
  await expect(c(page, "right-freshness")).toContainText(/stale|out of date/i);
  await c(page, "combine").click(); await expect(c(page, "combine-status")).toContainText(/import.*right|right.*import/i);
  expect(await c(page, "result-table").innerText()).toBe(changed);
  await c(page, "reset").click();
  await expect(c(page, "left-source")).toHaveValue(left); await expect(c(page, "right-source")).toHaveValue(right);
  await expect(c(page, "history").locator(":scope > li")).toHaveCount(3);
});

test("F6C own text remains literal and both CSV downloads retain their canonical fictional sources", async ({page}) => {
  await open(page); await load(page, lessons[1]);
  const originals = {left:await c(page, "left-source").inputValue(), right:await c(page, "right-source").inputValue()};
  const requests = []; page.on("request", request => requests.push({url:request.url(), body:request.postData()}));
  await c(page, "left-source").fill('Code,Description\n00007,"<img src=x onerror=alert(1)>"\n');
  await c(page, "right-source").fill('ReferenceCode,Category,Location\n00007,=1+1,"<script>alert(2)</script>"\n');
  await capture(page); await configure(page, lessons[1]); await c(page, "combine").click(); await submit(page, 3);
  await expect(cells(page, "result-table", 0)).toHaveText(["00007", "<img src=x onerror=alert(1)>", "=1+1", "<script>alert(2)</script>"]);
  await expect(c(page, "result-table").locator("img,script")).toHaveCount(0);
  await expect(c(page, "progress")).toContainText("0 / 5");
  await tab(page, "Files").click();
  for (const side of ["left", "right"]) {
    const pending = page.waitForEvent("download"); await c(page, "download-" + side).click();
    const download = await pending;
    expect(download.suggestedFilename()).toBe(`Commonplace-Excel-jp-ph-trade-v1-F6C-merge-left-outer-guided-${side}.csv`);
    const source = (await readFile(await download.path())).toString("utf8");
    expect(source).toContain("\r\n"); expect(source.replace(/\r\n/g, "\n")).toBe(originals[side]);
    expect(source).not.toContain("onerror"); expect(source).not.toContain("alert(2)");
  }
  expect(requests.filter(request => request.body || /onerror|alert\(2\)/.test(request.url))).toEqual([]);
});

test("F6C excessive match expansion and column collisions fail atomically", async ({page}) => {
  const errors = []; page.on("pageerror", error => errors.push(error.message));
  await open(page); await load(page, lessons[1]); await capture(page); await configure(page, lessons[1]);
  await c(page, "combine").click(); const result = await c(page, "result-table").innerText();
  const left = 'Code,Description,Units,Amount\n' + Array.from({length:20}, (_, i) => `00001,Left ${i},1,2.00`).join('\n');
  const right = 'ReferenceCode,Category,Location\n' + Array.from({length:11}, (_, i) => `00001,Group,Room ${i}`).join('\n');
  await c(page, "left-source").fill(left); await c(page, "right-source").fill(right); await capture(page);
  await c(page, "combine").click(); await expect(c(page, "combine-status")).toContainText(/200.*row|row.*200/i);
  expect(await c(page, "result-table").innerText()).toBe(result);
  await expect(c(page, "left-row-count")).toHaveText("20"); await expect(c(page, "right-row-count")).toHaveText("11");
  await c(page, "left-source").fill('Code,Right.Category\n00001,Existing text');
  await c(page, "right-source").fill('ReferenceCode,Category,Location\n00001,New text,Room');
  await capture(page); await c(page, "combine").click();
  await expect(c(page, "combine-status")).toContainText(/colli|already|duplicate/i);
  expect(await c(page, "result-table").innerText()).toBe(result);
  await expect(c(page, "freshness")).toContainText(/stale|out of date/i);
  await submit(page, 2);
  expect(errors).toEqual([]);
});

test("F6C exact text keys keep case and spaces significant and match present empty text", async ({page}) => {
  await open(page); await load(page, lessons[1]);
  await c(page, "left-source").fill('Code,Description\n001,Exact code\n001 ,Trailing space\n,Empty key\nABC,Uppercase\n');
  await c(page, "right-source").fill('ReferenceCode,Category,Location\n001,First,North\n,Empty,South\n001,Second,West\nabc,Lowercase,East\n');
  await capture(page); await configure(page, lessons[1]); await c(page, "combine").click();
  await expect(c(page, "row-count")).toHaveText("5");
  await expect(c(page, "result-table").locator("tbody th")).toHaveText(["L2 · R2", "L2 · R4", "L3 · no match", "L4 · R3", "L5 · no match"]);
  expect(await cells(page, "result-table", 2).first().textContent()).toBe("001 ");
  await expect(cells(page, "result-table", 3).first()).toHaveText("empty text");
  await expect(c(page, "diagnostics").locator('[data-metric="matchedLeftRows"]')).toHaveText("2");
  await expect(c(page, "diagnostics").locator('[data-metric="matchedPairs"]')).toHaveText("3");
  await c(page, "join").selectOption("inner"); await c(page, "combine").click();
  await expect(c(page, "row-count")).toHaveText("3");
});

test("F6C session drafts, separate quiz and keyboard views remain usable at 320 pixels", async ({page}) => {
  await page.setViewportSize({width:320, height:568}); await open(page);
  const originals = {left:await c(page, "left-source").inputValue(), right:await c(page, "right-source").inputValue()};
  await c(page, "scenario").selectOption("monthly-expenses"); await c(page, "lesson").selectOption(lessons[2]);
  await expect(c(page, "left-source")).toHaveValue(originals.left); await expect(c(page, "right-source")).toHaveValue(originals.right);
  await c(page, "load-example").click(); await capture(page); await configure(page, lessons[2]);
  await c(page, "combine").click(); await submit(page, 4);
  const result = await c(page, "result-table").innerText();
  await c(page, "left-source").fill('Code,Description\n00007,Left draft');
  await c(page, "right-source").fill('ReferenceCode,Category,Location\n00007,Right draft,Here');
  for (const name of ["left-import", "right-import", "combine", "submit", "load-example", "reset", "guided", "independent"]) {
    const box = await c(page, name).boundingBox(); expect(box.height, name).toBeGreaterThanOrEqual(44); expect(box.width, name).toBeGreaterThanOrEqual(44);
  }
  await tab(page, "Practice").focus(); await page.keyboard.press("ArrowRight");
  await expect(tab(page, "Quiz")).toBeFocused(); await c(page, "choices").locator("input").first().check();
  await c(page, "check-quiz").click(); await expect(c(page, "quiz-feedback")).not.toBeEmpty();
  await tab(page, "Quiz").focus(); await page.keyboard.press("End"); await expect(tab(page, "Files")).toBeFocused();
  await page.keyboard.press("Home"); await expect(tab(page, "Study")).toBeFocused(); await tab(page, "Practice").click();
  await expect(c(page, "left-source")).toHaveValue('Code,Description\n00007,Left draft');
  await expect(c(page, "right-source")).toHaveValue('ReferenceCode,Category,Location\n00007,Right draft,Here');
  expect(await c(page, "result-table").innerText()).toBe(result);
  await expect(c(page, "history").locator(":scope > li")).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.reload(); await expect(tab(page, "Practice")).toHaveAttribute("aria-selected", "true");
  await expect(c(page, "history").locator(":scope > li")).toHaveCount(0); await expect(c(page, "progress")).toContainText("0 / 5");
});
