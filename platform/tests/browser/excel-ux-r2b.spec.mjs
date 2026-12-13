import { test, expect } from "@playwright/test";

const path="/Office_work/Excel_study/Section_2_Study.html#practice";
const button=(page,name)=>page.getByRole("button",{name,exact:true});
const formula=page=>page.getByLabel("Formula for B5",{exact:true});
const ack=page=>page.locator("#f1-submission-ack");
const result=page=>page.locator("#f1-result");
const history=page=>page.locator("#f1-history li");
const progress=page=>page.locator("#f1-progress");
const submit=page=>button(page,"Submit task");

test.beforeEach(async ({page})=>{
  await page.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:4173/")?route.continue():route.abort());
});

async function visibleAck(page){
  // Measure the actual viewport without scrolling the element into view in the test.
  await expect.poll(()=>ack(page).evaluate(el=>{
    const r=el.getBoundingClientRect();
    return r.width>0&&r.height>0&&r.top>=0&&r.left>=0&&r.bottom<=innerHeight&&r.right<=innerWidth;
  })).toBe(true);
  await expect.poll(()=>submit(page).evaluate(el=>{
    const r=el.getBoundingClientRect();
    return r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth;
  })).toBe(true);
}

for(const [width,height,focus,scenario,skill,answer] of [
  [1024,768,true,"general-office","sum","=SUM(B2:B4)"],
  [390,844,false,"ph-customer-quote","average","=AVERAGE(B2:B4)"]
]){
  for(const method of ["pointer","keyboard"]){
    test("UX-R2B "+width+"x"+height+" "+method+" submission has visible acknowledgement",async ({page})=>{
      await page.setViewportSize({width,height});
      await page.goto(path);
      await page.getByLabel("Professional example").selectOption(scenario);
      await page.getByLabel("Formula skill").selectOption(skill);
      await button(page,"Start independent task").click();
      if(focus)await button(page,"Focus mode").click();
      await formula(page).fill(answer);
      await expect(ack(page)).toBeHidden();
      const original=await page.locator("#f1-value-0, #f1-value-1, #f1-value-2").evaluateAll(nodes=>nodes.map(n=>n.value));
      if(method==="pointer")await submit(page).click();
      else{
        await submit(page).focus();
        await page.keyboard.press("Enter");
        await expect(submit(page)).toBeFocused();
      }
      await expect(ack(page)).toHaveText("Recorded: 3 / 3 — all requirements met.");
      await visibleAck(page);
      await expect(result(page)).toContainText("Task score: 3 / 3");
      await expect(history(page)).toHaveCount(1);
      await expect(formula(page)).toHaveValue(answer);
      expect(await page.locator("#f1-value-0, #f1-value-1, #f1-value-2").evaluateAll(nodes=>nodes.map(n=>n.value))).toEqual(original);
      await expect(button(page,"Focus mode")).toHaveAttribute("aria-pressed",String(focus));
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      // The visual acknowledgement is not an additional live announcement.
      await expect(ack(page)).toHaveAttribute("aria-hidden","true");
      await expect(result(page)).toHaveAttribute("aria-live","polite");
      await expect(page.locator("#f1-feedback")).toHaveAttribute("role","status");
      await formula(page).press("Enter");
      await expect(ack(page)).toBeHidden();
      await expect(result(page)).toBeEmpty();
      await expect(history(page)).toHaveCount(1);
      await submit(page).click();
      await expect(ack(page)).toHaveAttribute("data-state","passed");
      await formula(page).fill("=COUNT(B2:B4)");
      await expect(ack(page)).toBeHidden();
      await expect(history(page)).toHaveCount(2);
      await submit(page).click();
      await expect(ack(page)).toHaveAttribute("data-state","review");
      await expect(ack(page)).toContainText("review the criteria");
      await visibleAck(page);
      await button(page,"Reset worksheet").click();
      await expect(ack(page)).toBeHidden();
      await expect(result(page)).toBeEmpty();
      await expect(history(page)).toHaveCount(3);
    });
  }
}

test("UX-R2B refused numeric submission never shows stale success or records a task",async ({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto(path);
  await page.getByLabel("Formula skill").selectOption("count");
  await button(page,"Start independent task").click();
  await formula(page).fill("=COUNT(B2:B4)");
  await submit(page).click();
  await expect(ack(page)).toHaveAttribute("data-state","passed");
  const b3=page.locator("#f1-value-1");
  await b3.pressSequentially("1e");
  expect(await b3.evaluate(n=>n.validity.badInput)).toBe(true);
  await expect(ack(page)).toBeHidden();
  const prior=await history(page).allTextContents();
  await submit(page).click();
  await expect(ack(page)).toHaveText("Not recorded — correct the incomplete number.");
  await visibleAck(page);
  await expect(result(page)).toBeEmpty();
  await expect(page.locator("#f1-feedback")).toContainText("Complete the number in B3");
  expect(await history(page).allTextContents()).toEqual(prior);
  await button(page,"Reset worksheet").click();
  await expect(ack(page)).toBeHidden();
  await expect(history(page)).toHaveCount(1);
});

test("UX-R2B history-full refusal replaces displayed success while retaining records",async ({page})=>{
  await page.goto(path);
  await button(page,"Start independent task").click();
  await formula(page).fill("=SUM(B2:B4)");
  await submit(page).evaluate(node=>{for(let i=0;i<100;i++)node.click();});
  await expect(ack(page)).toHaveText("Recorded: 3 / 3 — all requirements met.");
  const prior=await history(page).allTextContents();
  await submit(page).click();
  await expect(ack(page)).toHaveText("Not recorded — session history is full.");
  await visibleAck(page);
  await expect(page.locator("#f1-assessment-state")).toHaveAttribute("data-state","history-full");
  await expect(result(page)).toBeEmpty();
  await expect(progress(page)).toContainText("100 submitted tasks this session.");
  expect(await history(page).allTextContents()).toEqual(prior);
});

test("UX-R2B guided acknowledgement survives loaded offline view changes and clears on mode change",async ({page,context})=>{
  await page.goto(path);
  await formula(page).fill("=SUM(B2:B4)");
  await button(page,"Apply formula").click();
  await expect(ack(page)).toBeHidden();
  await submit(page).click();
  await expect(ack(page)).toHaveText("Recorded: 2 / 2 — all requirements met.");
  await context.setOffline(true);
  try{
    await button(page,"Focus mode").click();
    await expect(ack(page)).toHaveAttribute("data-state","passed");
    for(const name of ["Study","Quiz","Workbooks"]){
      await page.getByRole("tab",{name,exact:true}).click();
      await page.getByRole("tab",{name:"Practice",exact:true}).click();
      await expect(ack(page)).toHaveText("Recorded: 2 / 2 — all requirements met.");
      await expect(history(page)).toHaveCount(1);
    }
    await button(page,"Start independent task").click();
    await expect(ack(page)).toBeHidden();
    await expect(result(page)).toBeEmpty();
    await expect(history(page)).toHaveCount(1);
  }finally{await context.setOffline(false);}
});
