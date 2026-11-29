import {test,expect} from "@playwright/test";

const lesson="/Office_work/Excel_study/Section_2_Study.html#practice";
const tab=(page,name)=>page.getByRole("tab",{name,exact:true});
const button=(page,name)=>page.getByRole("button",{name,exact:true});
const formula=page=>page.getByLabel("Formula for B5",{exact:true});
const history=page=>page.locator("#f1-history li");
const bar=page=>page.locator("#f1-skill-progress");
const skill=(page,id)=>page.locator('#f1-progress-skills [data-skill="'+id+'"]');
const concept=page=>page.locator("#f1-concept-progress");

test.beforeEach(async ({page})=>{
  await page.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:4173/")?route.continue():route.abort());
  await page.goto(lesson);
});

async function counts(page,guided,independent){
  await expect(page.locator("#f1-guided-count")).toHaveText(String(guided));
  await expect(page.locator("#f1-independent-count")).toHaveText(String(independent));
  await expect(page.locator("#f1-total-count")).toHaveText(String(guided+independent));
}

test("UX-5B derives context-specific independent completion and separate session totals",async ({page})=>{
  // Keep the existing formula selector distinct from the new progress bar.
  await expect(page.getByLabel("Formula skill")).toHaveCount(1);
  await expect(page.getByLabel("Formula skill")).toHaveAttribute("id","f1-lesson");
  await expect(page.getByRole("progressbar",{name:"Independent skills passed for the current example",exact:true})).toHaveAttribute("id","f1-skill-progress");
  await counts(page,0,0);
  await expect(bar(page)).toHaveAttribute("value","0");
  await expect(page.locator("#f1-progress-skills li")).toHaveCount(5);
  await expect(page.locator("#f1-history-empty")).toBeVisible();
  await formula(page).fill("=SUM(B2:B4)");
  await button(page,"Apply formula").click();
  await counts(page,0,0);
  await button(page,"Submit task").click();
  await counts(page,1,0);
  await expect(bar(page)).toHaveAttribute("value","0");
  await expect(skill(page,"sum")).toHaveAttribute("data-state","pending");
  await button(page,"Start independent task").click();
  await formula(page).fill("=COUNT(B2:B4)");
  await button(page,"Submit task").click();
  await counts(page,1,1);
  await expect(bar(page)).toHaveAttribute("value","0");
  await formula(page).fill("=SUM(B2:B4)");
  await button(page,"Submit task").click();
  await counts(page,1,2);
  await expect(bar(page)).toHaveAttribute("value","1");
  await expect(skill(page,"sum")).toHaveAttribute("data-state","passed");
  await button(page,"Submit task").click();
  await counts(page,1,3);
  await expect(bar(page)).toHaveAttribute("value","1");
  await expect(history(page)).toHaveCount(4);
  await expect(history(page).first()).toContainText("Independent · 3/3");
  await expect(history(page).last()).toContainText("Guided · 2/2");
  await expect(page.locator("#f1-history-summary")).toHaveText("Showing 4 of 4 submissions · newest first.");
  await page.locator("#f1-lesson").selectOption("count");
  await formula(page).fill("=COUNT(B2:B4)");
  await button(page,"Submit task").click();
  await counts(page,1,4);
  await expect(bar(page)).toHaveAttribute("value","2");
  await expect(skill(page,"count")).toHaveAttribute("data-state","passed");
  await page.locator("#f1-scenario").selectOption("jp-ph-trade");
  await expect(bar(page)).toHaveAttribute("value","0");
  await expect(skill(page,"sum")).toHaveAttribute("data-state","pending");
  await counts(page,1,4);
  await page.locator("#f1-scenario").selectOption("general-office");
  await expect(bar(page)).toHaveAttribute("value","2");
  await button(page,"Reset worksheet").click();
  await expect(bar(page)).toHaveAttribute("value","2");
  await counts(page,1,4);
});

test("UX-5B concept feedback is current only and never counts as a task",async ({page,context})=>{
  await expect(concept(page)).toHaveText("Not checked");
  await tab(page,"Quiz").click();
  const answer=await page.evaluate(()=>window.CommonplaceExcelFormulaFoundations.list().find(l=>l.id==="sum").answer);
  const choices=page.locator("#f1-options input");
  await choices.nth(answer).check();
  await button(page,"Check answer").click();
  await expect(page.locator("#f1-quiz-feedback")).toContainText("Correct.");
  await context.setOffline(true);
  try{
    await tab(page,"Practice").click();
    await expect(concept(page)).toHaveText("Correct");
    await counts(page,0,0);
    await expect(bar(page)).toHaveAttribute("value","0");
    await button(page,"Focus mode").click();
    await expect(page.locator(".f1-session-progress")).toBeHidden();
    await button(page,"Focus mode").click();
    await expect(concept(page)).toHaveText("Correct");
    await tab(page,"Quiz").click();
    await choices.nth(answer===0?1:0).check();
    await expect(concept(page)).toHaveText("Not checked");
    await button(page,"Check answer").click();
    await expect(page.locator("#f1-quiz-feedback")).toContainText("Review.");
    await tab(page,"Workbooks").click();
    await page.locator("#f1-workbook-scenario").selectOption("monthly-expenses");
    await tab(page,"Practice").click();
    await expect(concept(page)).toHaveText("Review needed");
    await counts(page,0,0);
    await expect(history(page)).toHaveCount(0);
    await page.locator("#f1-lesson").selectOption("average");
    await expect(concept(page)).toHaveText("Not checked");
  }finally{await context.setOffline(false);}
  await page.reload();
  await expect(concept(page)).toHaveText("Not checked");
  await counts(page,0,0);
});

test("UX-5B capped history preserves all totals and latest ten entries",async ({page})=>{
  await button(page,"Start independent task").click();
  await formula(page).fill("=SUM(B2:B4)");
  await page.locator("#f1-submit").evaluate(node=>{for(let i=0;i<99;i++)node.click();});
  await formula(page).fill("=COUNT(B2:B4)");
  await button(page,"Submit task").click();
  await counts(page,0,100);
  await expect(bar(page)).toHaveAttribute("value","1");
  await expect(history(page)).toHaveCount(10);
  await expect(history(page).first()).toContainText("2/3");
  await expect(history(page).nth(1)).toContainText("3/3");
  await expect(page.locator("#f1-history-summary")).toHaveText("Showing 10 of 100 submissions · newest first.");
  await expect(page.locator("#f1-history")).toHaveAttribute("start","100");
  const before=await history(page).allTextContents();
  await button(page,"Submit task").click();
  await expect(page.locator("#f1-submission-ack")).toHaveText("Not recorded — session history is full.");
  await counts(page,0,100);
  expect(await history(page).allTextContents()).toEqual(before);
  await page.reload();
  await counts(page,0,0);
  await expect(history(page)).toHaveCount(0);
  await expect(bar(page)).toHaveAttribute("value","0");
});

test("UX-5B session progress stays readable at phone, iPad and desktop widths",async ({page})=>{
  await button(page,"Start independent task").click();
  await formula(page).fill("=SUM(B2:B4)");
  await button(page,"Submit task").click();
  for(const [width,height] of [[320,568],[390,844],[820,1180],[1024,768],[1280,900]]){
    await page.setViewportSize({width,height});
    await expect(bar(page)).toHaveAttribute("value","1");
    await expect(skill(page,"sum")).toContainText("Passed");
    await expect(page.locator("#f1-total-count")).toHaveText("1");
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    expect(await page.locator(".f1-session-progress").evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  }
});
