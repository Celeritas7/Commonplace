import {test, expect} from "@playwright/test";
import {readFile} from "node:fs/promises";

const root = "/Office_work/Excel_study/";
const lesson = root + "Section_7_Study.html";
const c = (page, name) => page.locator("#f6a-" + name);
const tab = (page, name) => page.getByRole("tab", {name, exact:true});
async function open(page) {
  await page.goto(lesson + "#f6a-practice-view");
  await expect(tab(page, "Practice")).toHaveAttribute("aria-selected", "true");
  await expect(c(page, "scenario")).toHaveValue("jp-ph-trade");
}
async function preview(page) { await c(page, "preview").click(); }
async function submit(page, score) {
  await c(page, "submit").click();
  await expect(c(page, "feedback")).toContainText(`${score} / 4`);
}

test.beforeEach(async ({page}) => {
  await page.route("**/*", route => route.request().url().startsWith("http://127.0.0.1:4173/")
    ? route.continue() : route.abort());
});

test("F6A real preview preserves text, rejects malformed drafts and grades only a fresh snapshot", async ({page}) => {
  const errors = []; page.on("pageerror", error => errors.push(error.message));
  await open(page);
  await expect(c(page, "submit")).toBeDisabled();
  await preview(page);
  await expect(c(page, "row-count")).toHaveText("6");
  await expect(c(page, "column-count")).toHaveText("4");
  await expect(c(page, "preview-table").locator("thead th")).toHaveText(["Row", "Code", "Description", "Group", "Amount"]);
  await expect(c(page, "preview-table").locator("tbody tr").first().locator("td")).toHaveText([
    "00201", "Used office chairs, fictional sample", "Manila", "1800.00",
  ]);
  await submit(page, 4);
  await expect(c(page, "progress")).toContainText("0 / 5");
  const original = await c(page, "source").inputValue();
  await c(page, "source").fill(original.replace("1800.00", "1801.00"));
  await expect(c(page, "freshness")).toContainText(/stale|out of date/i);
  await submit(page, 2);
  await preview(page);
  await expect(c(page, "preview-table").locator("tbody tr").first()).toContainText("1801.00");
  await submit(page, 3);
  const goodTable = await c(page, "preview-table").innerText();
  await c(page, "source").fill('Code,Description\n00201,"unfinished');
  await preview(page);
  await expect(c(page, "preview-status")).toContainText(/unclosed|quote/i);
  expect(await c(page, "preview-table").innerText()).toBe(goodTable);
  await expect(c(page, "source")).toHaveValue('Code,Description\n00201,"unfinished');
  await expect(c(page, "freshness")).toContainText(/stale|out of date/i);
  await c(page, "reset").click();
  await expect(c(page, "source")).toHaveValue(original);
  await expect(c(page, "history").locator(":scope > li")).toHaveCount(3);
  expect(errors).toEqual([]);
});

test("F6A all independent contexts pass through settings and quiz does not submit practice", async ({page}) => {
  await open(page);
  await c(page, "independent").click();
  const contexts = ["jp-ph-trade", "general-office", "ph-customer-quote", "mechanical-engineering", "monthly-expenses"];
  const firstCodes = ["01201", "01101", "01301", "01401", "01501"];
  for (const [index, id] of contexts.entries()) {
    if (index) {
      const previous = await c(page, "source").inputValue();
      await c(page, "scenario").selectOption(id);
      await expect(c(page, "source")).toHaveValue(previous);
      await c(page, "load-example").click();
    }
    await expect(c(page, "hint")).toBeHidden();
    await c(page, "delimiter").selectOption(";");
    await c(page, "headers").check();
    await preview(page);
    await expect(c(page, "preview-table").locator("tbody tr").first().locator("td").first()).toHaveText(firstCodes[index]);
    await submit(page, 4);
    await expect(c(page, "progress")).toContainText(`${index + 1} / 5`);
  }
  await tab(page, "Quiz").click();
  await c(page, "choices").locator("input").nth(1).check();
  await c(page, "check-quiz").click();
  await expect(c(page, "quiz-feedback")).toContainText("Correct");
  await tab(page, "Practice").click();
  await expect(c(page, "history").locator(":scope > li")).toHaveCount(5);
  await page.reload();
  await expect(c(page, "history").locator(":scope > li")).toHaveCount(0);
  await expect(c(page, "progress")).toContainText("0 / 5");
});

test("F6A local UTF-8 TSV stays literal and sample download never contains the user's file", async ({page}) => {
  await open(page);
  const fileSource = '\uFEFFCode\tDescription\tAmount\r\n00007\t"<img src=x onerror=alert(1)>\nSecond line"\t" 12.00 "\r\n00008\t=1+1\t0\r\n';
  const requests = []; page.on("request", request => requests.push({url:request.url(),body:request.postData()}));
  await c(page, "file").setInputFiles({name:"private-sample.tsv", mimeType:"text/tab-separated-values", buffer:Buffer.from(fileSource)});
  await expect.poll(() => c(page, "source").inputValue()).toContain("00007");
  await c(page, "delimiter").selectOption("\t");
  await c(page, "headers").check();
  await preview(page);
  await expect(c(page, "row-count")).toHaveText("2");
  await expect(c(page, "column-count")).toHaveText("3");
  expect(await c(page, "preview-table").locator("tbody tr").first().locator("td").allTextContents()).toEqual([
    "00007", "<img src=x onerror=alert(1)>\nSecond line", " 12.00 ",
  ]);
  await expect(c(page, "preview-table").locator("img,script")).toHaveCount(0);
  await expect(c(page, "preview-table").locator("tbody tr").nth(1)).toContainText("=1+1");
  await expect(c(page, "submit")).toBeDisabled();
  await expect(c(page, "history").locator(":scope > li")).toHaveCount(0);
  await tab(page, "Files").click();
  const downloadPromise = page.waitForEvent("download");
  await c(page, "download-sample").click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("Commonplace-Excel-jp-ph-trade-v1-F6A-guided.csv");
  const bytes = await readFile(await download.path());
  const text = bytes.toString("utf8");
  expect(text.startsWith('Code,Description,Group,Amount\r\n00201,"Used office chairs, fictional sample",Manila,1800.00\r\n')).toBe(true);
  expect(text).not.toContain("private-sample");
  expect(text).not.toContain("onerror");
  expect(requests.filter(request => request.body || request.url.includes("private-sample") || request.url.includes("onerror"))).toEqual([]);
});

test("F6A invalid and oversized files retain the source and last preview", async ({page}) => {
  await open(page); await preview(page);
  const original = await c(page, "source").inputValue();
  const originalTable = await c(page, "preview-table").innerText();
  for (const [name, buffer, message] of [
    ["bad.csv", Buffer.from([0xff, 0xfe, 0x00]), /UTF-8/i],
    ["too-large.csv", Buffer.alloc(65537, 97), /64 KiB|65536|too large/i],
  ]) {
    await c(page, "file").setInputFiles({name, mimeType:"text/csv", buffer});
    await expect(c(page, "preview-status")).toContainText(message);
    await expect(c(page, "source")).toHaveValue(original);
    expect(await c(page, "preview-table").innerText()).toBe(originalTable);
  }
  await c(page, "source").fill("Code,Description\n00001,good\n00002");
  await preview(page);
  await expect(c(page, "preview-status")).toContainText(/Row 3.*columns/i);
  expect(await c(page, "preview-table").innerText()).toBe(originalTable);
});

test("F6A pending local reads cannot overwrite newer edits, settings, resets, modes or contexts", async ({page}) => {
  await page.addInitScript(() => {
    const original = File.prototype.arrayBuffer;
    window.pendingImportReads = [];
    File.prototype.arrayBuffer = function () {
      const bytes = original.call(this);
      return new Promise((resolve, reject) => window.pendingImportReads.push(() => bytes.then(resolve, reject)));
    };
  });
  await open(page);
  async function hold(name) {
    await c(page, "file").setInputFiles({name, mimeType:"text/csv", buffer:Buffer.from("Code,Value\n99999,late")});
    await expect.poll(() => page.evaluate(() => window.pendingImportReads.length)).toBeGreaterThan(0);
  }
  async function release() {
    await page.evaluate(async () => { const pending = window.pendingImportReads.splice(0); await Promise.all(pending.map(resolve => resolve())); });
  }
  for (const change of ["edit", "settings", "reset", "mode", "context"]) {
    await hold(change + ".csv");
    if (change === "edit") await c(page, "source").fill("Code,Value\n00003,newer edit");
    if (change === "settings") await c(page, "delimiter").selectOption(";");
    if (change === "reset") await c(page, "reset").click();
    if (change === "mode") await c(page, "independent").click();
    if (change === "context") { await c(page, "scenario").selectOption("general-office"); await c(page, "load-example").click(); }
    const current = await c(page, "source").inputValue();
    await release();
    await expect(c(page, "source")).toHaveValue(current);
  }
  await hold("first.csv");
  await c(page, "file").setInputFiles({name:"second.csv", mimeType:"text/csv", buffer:Buffer.from("Code,Value\n00004,newer file")});
  await expect.poll(() => page.evaluate(() => window.pendingImportReads.length)).toBe(2);
  await page.evaluate(async () => { await window.pendingImportReads.pop()(); });
  await expect(c(page, "source")).toHaveValue("Code,Value\n00004,newer file");
  await release();
  await expect(c(page, "source")).toHaveValue("Code,Value\n00004,newer file");
});

test("F6A launcher deep links, keyboard navigation and responsive controls", async ({page}) => {
  await page.goto(root + "index.html#practice");
  await page.getByRole("link", {name:"Open import practice", exact:true}).click();
  await expect(tab(page, "Practice")).toHaveAttribute("aria-selected", "true");
  await preview(page);
  await tab(page, "Practice").press("ArrowRight");
  await expect(tab(page, "Quiz")).toBeFocused();
  await tab(page, "Quiz").press("End");
  await expect(tab(page, "Files")).toBeFocused();
  await page.goBack();
  await expect(tab(page, "Quiz")).toHaveAttribute("aria-selected", "true");
  for (const width of [320, 390, 820, 1280]) {
    await page.setViewportSize({width, height:900});
    for (const name of ["Study", "Practice", "Quiz", "Files"]) {
      await tab(page, name).click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} at ${width}px`).toBe(true);
    }
    await tab(page, "Practice").click();
    for (const id of ["load-example", "guided", "independent", "preview", "reset", "submit", "delimiter"]) {
      const box = await c(page, id).boundingBox();
      expect(box.width, `${id} width at ${width}`).toBeGreaterThanOrEqual(44);
      expect(box.height, `${id} height at ${width}`).toBeGreaterThanOrEqual(44);
    }
    await expect(c(page, "preview-table")).toBeVisible();
  }
  await page.getByRole("link", {name:"Return to Practice", exact:true}).click();
  await expect(page).toHaveURL(/index\.html#practice$/);
  await page.getByRole("link", {name:"Open CSV samples", exact:true}).click();
  await expect(tab(page, "Files")).toHaveAttribute("aria-selected", "true");
});
