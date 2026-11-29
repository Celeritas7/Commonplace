import {test,expect} from "@playwright/test";

const root="/Office_work/Excel_study/";
const lesson=root+"Section_2_Study.html#practice";
const button=(page,name)=>page.getByRole("button",{name,exact:true});
const tab=(page,name)=>page.getByRole("tab",{name,exact:true});
const formula=page=>page.locator("#f1-formula");
const focus=page=>button(page,"Focus mode");
const box=(page,selector)=>page.locator(selector).boundingBox();

test.beforeEach(async ({page})=>{
  await page.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:4173/")?route.continue():route.abort());
});

async function noPageOverflow(page){
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
}

async function controls(page){
  for(const selector of ["#f1-value-0","#f1-value-1","#f1-value-2","#f1-formula","#f1-submit","#f1-reset","#f1-focus-toggle"]){
    const b=await box(page,selector);
    expect(b.width,selector+" width").toBeGreaterThanOrEqual(44);
    expect(b.height,selector+" height").toBeGreaterThanOrEqual(44);
  }
}

for(const [width,height] of [[1280,900],[1440,900]]){
  test("UX-6A desktop progress alongside the worksheet at "+width+"x"+height,async ({page})=>{
    await page.setViewportSize({width,height});
    await page.goto(lesson);
    const practice=await box(page,".f1-practice-panel"),progress=await box(page,".f1-session-progress");
    expect(practice.x+practice.width).toBeLessThanOrEqual(progress.x);
    expect(Math.abs(practice.y-progress.y)).toBeLessThanOrEqual(1);
    await expect(page.locator("#f1-guided-coach")).toBeVisible();
    await controls(page);
    await noPageOverflow(page);
    await formula(page).fill("=SUM(B2:B4)");
    await button(page,"Submit task").click();
    await expect(page.locator("#f1-guided-count")).toHaveText("1");
    await expect(page.locator("#f1-result")).toContainText("Task score: 2 / 2");
    await focus(page).click();
    await expect(page.locator(".f1-session-progress")).toBeHidden();
    await expect(page.locator("#f1-history li")).toHaveCount(1);
    await expect(page.locator("#f1-formula")).toHaveValue("=SUM(B2:B4)");
    await focus(page).click();
    await expect(page.locator(".f1-session-progress")).toBeVisible();
    await expect(page.locator("#f1-guided-count")).toHaveText("1");
    await noPageOverflow(page);
  });
}

for(const [width,height] of [[1024,768],[1180,820]]){
  test("UX-6A landscape focus brings the independent worksheet beside its brief at "+width+"x"+height,async ({page,context})=>{
    await page.setViewportSize({width,height});
    await page.goto(lesson);
    await page.locator("#f1-scenario").selectOption("ph-customer-quote");
    await page.locator("#f1-lesson").selectOption("average");
    await button(page,"Start independent task").click();
    await formula(page).fill("=AVERAGE(B2:B4)");
    await focus(page).click();
    const form=await page.locator("#f1-form").elementHandle();
    await page.evaluate(()=>window.scrollTo(0,0));
    const brief=await box(page,"#f1-task-brief"),work=await box(page,"#f1-form");
    expect(brief.x+brief.width).toBeLessThanOrEqual(work.x);
    expect(Math.abs(brief.y-work.y)).toBeLessThanOrEqual(1);
    const sheet=await box(page,".f1-worksheet");
    expect(sheet.y+sheet.height,"complete worksheet inside the landscape viewport at its top").toBeLessThanOrEqual(height+1);
    await controls(page);
    await noPageOverflow(page);
    await context.setOffline(true);
    try{
      await button(page,"Submit task").click();
      await expect(page.locator("#f1-submission-ack")).toHaveText("Recorded: 3 / 3 — all requirements met.");
      await expect(page.locator("#f1-result")).toContainText("Task score: 3 / 3");
      await expect(page.locator("#f1-history li")).toHaveCount(1);
      await page.setViewportSize({width:820,height:1180});
      const portraitBrief=await box(page,"#f1-task-brief"),portraitForm=await box(page,"#f1-form");
      expect(portraitBrief.y+portraitBrief.height).toBeLessThanOrEqual(portraitForm.y+1);
      await expect(focus(page)).toHaveAttribute("aria-pressed","true");
      await expect(formula(page)).toHaveValue("=AVERAGE(B2:B4)");
      await expect(page.locator("#f1-value-1")).toHaveValue("");
      await expect(page.locator("#f1-result")).toContainText("Task score: 3 / 3");
      expect(await form.evaluate(n=>n===document.getElementById("f1-form"))).toBe(true);
      await noPageOverflow(page);
      await page.setViewportSize({width,height});
      await tab(page,"Workbooks").click();
      await page.locator("#f1-workbook-scenario").selectOption("monthly-expenses");
      await tab(page,"Practice").click();
      await expect(focus(page)).toHaveAttribute("aria-pressed","false");
      await expect(formula(page)).toHaveValue("=AVERAGE(B2:B4)");
      await expect(page.locator("#f1-independent-count")).toHaveText("1");
      await expect(page.locator("#f1-skill-progress")).toHaveAttribute("value","1");
      await expect(page.locator("#f1-history li")).toHaveCount(1);
      await noPageOverflow(page);
    }finally{await context.setOffline(false);}
  });
}

test("UX-6A portrait reading and progress remain stacked and other lessons are not opted in",async ({page})=>{
  await page.setViewportSize({width:820,height:1180});
  await page.goto(lesson);
  const practice=await box(page,".f1-practice-panel"),progress=await box(page,".f1-session-progress");
  expect(practice.y+practice.height).toBeLessThanOrEqual(progress.y+1);
  const attempts=await box(page,".f1-progress-attempts"),concept=await box(page,".f1-progress-concept");
  expect(attempts.x+attempts.width).toBeLessThanOrEqual(concept.x);
  await tab(page,"Study").click();
  await expect(page.locator("#f1-example-result")).toBeVisible();
  await noPageOverflow(page);
  await page.goto(root+"Section_3_Study.html");
  await expect(page.locator("body")).not.toHaveClass(/excel-ux-pilot/);
  await expect(page.locator("#f1-focus-toggle")).toHaveCount(0);
});
