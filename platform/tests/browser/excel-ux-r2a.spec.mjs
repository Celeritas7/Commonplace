import { test, expect } from "@playwright/test";

const path="/Office_work/Excel_study/Section_2_Study.html#practice";
const button=(page,name)=>page.getByRole("button",{name,exact:true});
const formula=page=>page.getByLabel("Formula for B5",{exact:true});
const output=page=>page.getByLabel("B5 result",{exact:true});
const cell=page=>page.locator("#f1-value-1");
const feedback=page=>page.locator("#f1-feedback");
const progress=page=>page.locator("#f1-progress");
const result=page=>page.locator("#f1-result");
const history=page=>page.locator("#f1-history li");

test.beforeEach(async ({page})=>{
  await page.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:4173/")?route.continue():route.abort());
  await page.goto(path);
});

async function invalidEdit(page){
  await cell(page).fill("");
  await cell(page).pressSequentially("1e");
  expect(await cell(page).evaluate(input=>({bad:input.validity.badInput,value:input.value}))).toEqual({bad:true,value:""});
}

for(const [skill,answer] of [["count","2"],["average","8.5"]]){
  test("UX-R2A "+skill+" rejects incomplete number without scoring and recovers",async ({page})=>{
    await page.getByLabel("Formula skill").selectOption(skill);
    await button(page,"Start independent task").click();
    const correct="="+skill.toUpperCase()+"(B2:B4)";
    // Create a prior non-passing submission to prove preservation.
    await formula(page).fill("=SUM(B2:B4)");
    await button(page,"Submit task").click();
    await expect(history(page)).toHaveCount(1);
    await expect(progress(page)).toContainText("0 / 5 independent formula skills passed");
    const prior=await history(page).allTextContents();
    await formula(page).fill(correct);
    await invalidEdit(page);
    const otherValues=await page.locator("#f1-value-0, #f1-value-2").evaluateAll(nodes=>nodes.map(n=>n.value));
    await button(page,"Apply formula").click();
    await expect(feedback(page)).toContainText("Complete the number in B3");
    await expect(output(page)).toHaveText("—");
    await expect(result(page)).toBeEmpty();
    await formula(page).press("Enter");
    await expect(output(page)).toHaveText("—");
    await button(page,"Submit task").click();
    await expect(feedback(page)).toContainText("No assessment recorded.");
    await expect(output(page)).toHaveText("—");
    await expect(result(page)).toBeEmpty();
    await expect(page.locator("#f1-assessment-state")).toHaveAttribute("data-state","pending");
    await expect(progress(page)).toContainText("0 / 5 independent formula skills passed");
    await expect(progress(page)).toContainText("1 submitted tasks this session.");
    expect(await history(page).allTextContents()).toEqual(prior);
    expect(await cell(page).evaluate(input=>input.validity.badInput)).toBe(true);
    await expect(formula(page)).toHaveValue(correct);
    expect(await page.locator("#f1-value-0, #f1-value-2").evaluateAll(nodes=>nodes.map(n=>n.value))).toEqual(otherValues);
    // A truly empty cell remains a valid original worksheet input.
    await cell(page).press("ControlOrMeta+a");
    await cell(page).press("Backspace");
    expect(await cell(page).evaluate(input=>input.validity.badInput)).toBe(false);
    await button(page,"Apply formula").click();
    await expect(output(page)).toHaveText(answer);
    await expect(history(page)).toHaveCount(1);
    await button(page,"Submit task").click();
    await expect(result(page)).toContainText("Task score: 3 / 3");
    await expect(progress(page)).toContainText("1 / 5 independent formula skills passed");
    await expect(history(page)).toHaveCount(2);
    expect((await history(page).allTextContents()).slice(1)).toEqual(prior);
  });
}

test("UX-R2A guided invalid input is not calculated or recorded; reset recovers",async ({page})=>{
  await formula(page).fill("=SUM(B2:B4)");
  await invalidEdit(page);
  await button(page,"Apply formula").click();
  await expect(feedback(page)).toContainText("Complete the number in B3");
  await expect(page.locator("#f1-coach-status")).toHaveAttribute("data-state","invalid");
  await button(page,"Submit task").click();
  await expect(output(page)).toHaveText("—");
  await expect(result(page)).toBeEmpty();
  await expect(history(page)).toHaveCount(0);
  await button(page,"Reset worksheet").click();
  expect(await cell(page).evaluate(input=>input.validity.badInput)).toBe(false);
  await formula(page).fill("=SUM(B2:B4)");
  await button(page,"Submit task").click();
  await expect(result(page)).toContainText("Task score: 2 / 2");
  await expect(history(page)).toHaveCount(1);
});

test("UX-R2A zero and parseable out-of-bounds values keep existing rubric behavior",async ({page})=>{
  await page.getByLabel("Formula skill").selectOption("count");
  await button(page,"Start independent task").click();
  await formula(page).fill("=COUNT(B2:B4)");
  await cell(page).fill("0");
  await button(page,"Submit task").click();
  await expect(output(page)).toHaveText("3");
  await expect(result(page)).toContainText("Task score: 2 / 3");
  await cell(page).fill("1000000000001");
  expect(await cell(page).evaluate(input=>({bad:input.validity.badInput,overflow:input.validity.rangeOverflow}))).toEqual({bad:false,overflow:true});
  const expected=await page.evaluate(()=>{
    const E=window.CommonplaceExcelFormulaFoundations;
    const ex=E.exercise("count","general-office",1,"independent");
    return E.grade(ex,document.querySelector("#f1-formula").value,[0,1,2].map(i=>document.querySelector("#f1-value-"+i).value)).score;
  });
  await button(page,"Submit task").click();
  await expect(result(page)).toContainText("Task score: "+expected+" / 3");
  await expect(history(page)).toHaveCount(2);
});
