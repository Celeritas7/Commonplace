import {test,expect} from "@playwright/test";

const lesson="/Office_work/Excel_study/Section_2_Study.html#practice";
const button=(page,name)=>page.getByRole("button",{name,exact:true});
const tab=(page,name)=>page.getByRole("tab",{name,exact:true});
const formula=page=>page.locator("#f1-formula");
const preview=page=>page.locator("#f1-preview-ack");
const output=page=>page.locator("#f1-output");
const feedback=page=>page.locator("#f1-feedback");
const history=page=>page.locator("#f1-history li");
const submit=page=>button(page,"Submit task");
const apply=page=>button(page,"Apply formula");
const result=page=>page.locator("#f1-result");

test.beforeEach(async ({page})=>{
  await page.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:4173/")?route.continue():route.abort());
});

async function inViewport(locator){
  await expect.poll(()=>locator.evaluate(n=>{
    const r=n.getBoundingClientRect();
    return r.width>0&&r.height>0&&r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth;
  })).toBe(true);
}

async function visiblePreview(page,anchor,state){
  await expect(preview(page)).toHaveAttribute("data-state",state);
  await expect(preview(page)).toHaveAttribute("aria-hidden","true");
  await expect(preview(page)).toHaveCount(1);
  await expect(preview(page)).not.toHaveAttribute("aria-live",/./);
  await expect(preview(page)).not.toHaveAttribute("role",/./);
  await expect(feedback(page)).toHaveAttribute("role","status");
  await expect(result(page)).toHaveAttribute("aria-live","polite");
  await inViewport(preview(page));
  await inViewport(anchor);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
}

for(const [width,height] of [[320,568],[390,844],[667,375],[1024,768]]){
  for(const method of ["pointer","enter"]){
    test("UX-R3A "+width+"x"+height+" "+method+" reveals calculation feedback with its action",async ({page})=>{
      await page.setViewportSize({width,height});
      await page.goto(lesson);
      await button(page,"Start independent task").click();
      await formula(page).fill("=SUM(B2:B4)");
      const anchor=method==="pointer"?apply(page):formula(page);
      const values=await page.locator("#f1-value-0,#f1-value-1,#f1-value-2").evaluateAll(nodes=>nodes.map(n=>n.value));
      const prior=await page.locator("#f1-progress").textContent();
      await expect(preview(page)).toBeHidden();
      if(method==="pointer")await anchor.click();
      else await anchor.press("Enter");
      await expect(anchor).toBeFocused();
      await expect(output(page)).toHaveText("27");
      await expect(feedback(page)).toHaveText("SUM returned 27 items.");
      await expect(preview(page)).toHaveText("Calculation preview — SUM returned 27 items.");
      await visiblePreview(page,anchor,"calculated");
      await expect(preview(page).locator("..")).toHaveClass(method==="pointer"?/f1-ribbon/:/f1-formula-bar/);
      await expect(result(page)).toBeEmpty();
      await expect(page.locator("#f1-submission-ack")).toBeHidden();
      await expect(history(page)).toHaveCount(0);
      await expect(page.locator("#f1-progress")).toHaveText(prior);
      await expect(formula(page)).toHaveValue("=SUM(B2:B4)");
      expect(await page.locator("#f1-value-0,#f1-value-1,#f1-value-2").evaluateAll(nodes=>nodes.map(n=>n.value))).toEqual(values);
      // Repeat via the other input method, moving the same visual node.
      const node=await preview(page).elementHandle();
      const other=method==="pointer"?formula(page):apply(page);
      if(method==="pointer")await other.press("Enter");else await other.press("Space");
      await expect(other).toBeFocused();
      await visiblePreview(page,other,"calculated");
      expect(await node.evaluate(n=>n===document.getElementById("f1-preview-ack"))).toBe(true);
      await expect(history(page)).toHaveCount(0);
    });
  }
}

test("UX-R3A invalid formula, zero, blank and prior submission remain distinct",async ({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto(lesson);
  await page.locator("#f1-lesson").selectOption("count");
  await button(page,"Start independent task").click();
  await formula(page).fill("=COUNT(B2:B4)");
  await submit(page).click();
  await expect(result(page)).toContainText("Task score: 3 / 3");
  const prior=await history(page).allTextContents(),progress=await page.locator("#f1-progress").textContent();
  await formula(page).press("Enter");
  await expect(page.locator("#f1-submission-ack")).toBeHidden();
  await expect(result(page)).toBeEmpty();
  await expect(preview(page)).toHaveText("Calculation preview — COUNT returned 2 numeric cells.");
  await visiblePreview(page,formula(page),"calculated");
  await formula(page).fill("=WRONG(B2:B4)");
  await expect(preview(page)).toBeHidden();
  await formula(page).press("Enter");
  await expect(output(page)).toHaveText("—");
  await expect(preview(page)).toHaveText("Calculation not completed — "+await feedback(page).textContent());
  await visiblePreview(page,formula(page),"invalid");
  await formula(page).fill("=COUNT(B2:B4)");
  const b3=page.locator("#f1-value-1");
  await b3.fill("0");
  await b3.press("Enter");
  await expect(output(page)).toHaveText("3");
  await expect(preview(page)).toHaveText("Calculation preview — COUNT returned 3 numeric cells.");
  await expect(b3).toBeFocused();
  await visiblePreview(page,b3,"calculated");
  await b3.fill("");
  await expect(preview(page)).toBeHidden();
  await apply(page).press("Enter");
  await expect(output(page)).toHaveText("2");
  await visiblePreview(page,apply(page),"calculated");
  expect(await history(page).allTextContents()).toEqual(prior);
  await expect(page.locator("#f1-progress")).toHaveText(progress);
  await submit(page).click();
  await expect(preview(page)).toBeHidden();
  await expect(page.locator("#f1-submission-ack")).toHaveText("Recorded: 3 / 3 — all requirements met.");
  await expect(history(page)).toHaveCount(2);
  await button(page,"Reset worksheet").click();
  await expect(preview(page)).toBeHidden();
  await expect(page.locator("#f1-submission-ack")).toBeHidden();
  await expect(history(page)).toHaveCount(2);
});

test("UX-R3A native incomplete numeric input refuses preview with visible cell feedback",async ({page})=>{
  await page.setViewportSize({width:320,height:568});
  await page.goto(lesson);
  await page.locator("#f1-lesson").selectOption("count");
  await button(page,"Start independent task").click();
  await formula(page).fill("=COUNT(B2:B4)");
  const b3=page.locator("#f1-value-1");
  for(const method of ["pointer","enter"]){
    await b3.fill("");
    await b3.pressSequentially("1e");
    expect(await b3.evaluate(n=>({bad:n.validity.badInput,value:n.value}))).toEqual({bad:true,value:""});
    if(method==="pointer")await apply(page).click();else await formula(page).press("Enter");
    await expect(b3).toBeFocused();
    await expect(preview(page)).toContainText("Complete the number in B3");
    await visiblePreview(page,b3,"refused");
    await expect(output(page)).toHaveText("—");
    await expect(history(page)).toHaveCount(0);
    await expect(result(page)).toBeEmpty();
    expect(await b3.evaluate(n=>n.validity.badInput)).toBe(true);
    await b3.press("ControlOrMeta+a");
    await b3.press("Backspace");
    await expect(preview(page)).toBeHidden();
  }
  await apply(page).click();
  await expect(output(page)).toHaveText("2");
  await visiblePreview(page,apply(page),"calculated");
  // Native min/max refusal is still native, not an assessment or a fabricated blank.
  await b3.fill("1000000000001");
  await apply(page).click();
  expect(await b3.evaluate(n=>n.validity.rangeOverflow)).toBe(true);
  await expect(preview(page)).toBeHidden();
  await expect(history(page)).toHaveCount(0);
});

test("UX-R3A guided and offline focus/navigation retain the single preview until an explicit invalidation",async ({page,context})=>{
  await page.setViewportSize({width:1024,height:768});
  await page.goto(lesson);
  await page.locator("#f1-lesson").selectOption("average");
  await formula(page).fill("=AVERAGE(B2:B4)");
  await apply(page).click();
  await expect(page.locator("#f1-coach-status")).toHaveAttribute("data-state","matched");
  const node=await preview(page).elementHandle(),prior=await preview(page).textContent();
  await context.setOffline(true);
  try{
    await button(page,"Focus mode").click();
    await page.setViewportSize({width:390,height:844});
    await expect(preview(page)).toHaveText(prior);
    for(const name of ["Study","Quiz","Workbooks"]){
      await tab(page,name).click();
      await expect(preview(page)).toBeHidden();
      await tab(page,"Practice").click();
      await expect(preview(page)).toHaveText(prior);
      expect(await node.evaluate(n=>n===document.getElementById("f1-preview-ack"))).toBe(true);
    }
    for(let i=0;i<3;i++)await page.locator("#f1-value-"+i).fill("");
    await expect(preview(page)).toBeHidden();
    await formula(page).press("Enter");
    await expect(output(page)).toHaveText("#DIV/0!");
    await expect(preview(page)).toContainText("AVERAGE requires at least one numeric cell.");
    await visiblePreview(page,formula(page),"invalid");
    await expect(page.locator("#f1-coach-status")).toHaveAttribute("data-state","invalid");
    await expect(history(page)).toHaveCount(0);
    await button(page,"Start independent task").click();
    await expect(preview(page)).toBeHidden();
    await expect(output(page)).toHaveText("—");
    await formula(page).fill("=AVERAGE(B2:B4)");
    await formula(page).press("Enter");
    await expect(preview(page)).toHaveAttribute("data-state","calculated");
    await page.locator("#f1-scenario").selectOption("monthly-expenses");
    await expect(preview(page)).toBeHidden();
    await expect(history(page)).toHaveCount(0);
  }finally{await context.setOffline(false);}
});
