import { test, expect } from "@playwright/test";

const lesson="/Office_work/Excel_study/Section_2_Study.html";
const button=(page,name)=>page.getByRole("button",{name,exact:true});
const tab=(page,name)=>page.getByRole("tab",{name,exact:true});
const formula=page=>page.getByLabel("Formula for B5",{exact:true});
const output=page=>page.getByLabel("B5 result",{exact:true});
const state=page=>page.locator("#f1-assessment-state");
const result=page=>page.locator("#f1-result");
const history=page=>page.locator("#f1-history li");
const brief=page=>page.locator("#f1-task-brief");

test.beforeEach(async ({page})=>{
  await page.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:4173/")?route.continue():route.abort());
});

test("UX-4B independent brief uses released business contexts and requirements, without worked answers",async ({page})=>{
  test.setTimeout(60000);
  await page.goto(lesson+"#practice");
  await expect(page.locator("#f1-independent-context")).toBeHidden();
  await expect(state(page)).toBeHidden();
  await button(page,"Start independent task").click();
  for(const scenario of ["general-office","jp-ph-trade","ph-customer-quote","mechanical-engineering","monthly-expenses"]){
    await page.getByLabel("Professional example").selectOption(scenario);
    for(const skill of ["sum","average","count","min","max"]){
      await page.getByLabel("Formula skill").selectOption(skill);
      const expected=await page.evaluate(({scenario,skill})=>{
        const s=window.CommonplaceExcelScenarios.list().find(x=>x.id===scenario);
        const ex=window.CommonplaceExcelFormulaFoundations.exercise(skill,s.id,s.version,"independent");
        return {context:s.context,instruction:ex.instruction,formula:ex.formula,values:ex.values};
      },{scenario,skill});
      await expect(page.locator("#f1-independent-business")).toHaveText(expected.context);
      await expect(page.locator("#f1-task")).toHaveText(expected.instruction);
      await expect(brief(page)).toContainText("Business objective");
      await expect(brief(page)).toContainText("Task requirements");
      await expect(brief(page)).not.toContainText(expected.formula);
      await expect(page.locator("#f1-guided-coach")).toBeHidden();
      await expect(page.locator("#f1-coach-example")).toHaveText("");
      await expect(page.locator("#f1-coach-function")).toHaveText("");
      await expect(formula(page)).toHaveValue("");
      for(let i=0;i<3;i++)await expect(page.locator("#f1-value-"+i)).toHaveValue(expected.values[i]);
      await expect(output(page)).toHaveText("—");
      await expect(state(page)).toHaveAttribute("data-state","pending");
      await expect(result(page)).toBeEmpty();
      await expect(page.locator("#f1-preview-label")).toContainText("not an assessment score");
    }
  }
  await expect(history(page)).toHaveCount(0);
});

test("UX-4B preview is not graded; explicit submissions retain rubric, history and partial credit",async ({page})=>{
  await page.goto(lesson+"#practice");
  await page.getByLabel("Formula skill").selectOption("count");
  await button(page,"Start independent task").click();
  await formula(page).fill("=SUM(B2:B4)");
  await button(page,"Apply formula").click();
  await expect(output(page)).toHaveText("17");
  await expect(state(page)).toHaveAttribute("data-state","pending");
  await expect(result(page)).toBeEmpty();
  await expect(history(page)).toHaveCount(0);
  await button(page,"Submit task").click();
  await expect(state(page)).toHaveText("Submitted — review the criteria below.");
  await expect(result(page)).toContainText("Task score: 2 / 3");
  await expect(result(page)).toContainText("Review: Correct function and B2:B4 range");
  await expect(result(page)).not.toContainText("=COUNT(B2:B4)");
  await expect(history(page)).toHaveCount(1);
  await formula(page).press("Enter");
  await expect(state(page)).toHaveAttribute("data-state","pending");
  await expect(state(page)).toContainText("No current assessment displayed.");
  await expect(result(page)).toBeEmpty();
  await expect(history(page)).toHaveCount(1);

  await formula(page).fill("=C O U N T(B2:B4)");
  await button(page,"Apply formula").click();
  await expect(output(page)).toHaveText("—");
  await expect(state(page)).toHaveAttribute("data-state","pending");
  await expect(history(page)).toHaveCount(1);
  await button(page,"Submit task").click();
  await expect(result(page)).toContainText("Task score: 1 / 3");
  await expect(history(page)).toHaveCount(2);

  await formula(page).fill("=COUNT(B2:B4)");
  await page.locator("#f1-value-1").fill("0");
  await expect(state(page)).toHaveAttribute("data-state","pending");
  await expect(result(page)).toBeEmpty();
  await button(page,"Submit task").click();
  await expect(output(page)).toHaveText("3");
  await expect(result(page)).toContainText("Task score: 2 / 3");
  await expect(result(page)).toContainText("Review: Original exercise inputs preserved");
  await expect(history(page)).toHaveCount(3);
  await expect(page.locator("#f1-progress")).toContainText("0 / 5 independent formula skills passed");

  await button(page,"Reset worksheet").click();
  await expect(formula(page)).toHaveValue("");
  await expect(page.locator("#f1-value-1")).toHaveValue("");
  await expect(state(page)).toHaveAttribute("data-state","pending");
  await expect(result(page)).toBeEmpty();
  await expect(history(page)).toHaveCount(3);
  await formula(page).fill("=COUNT(B2:B4)");
  await button(page,"Apply formula").click();
  await expect(output(page)).toHaveText("2");
  await expect(result(page)).toBeEmpty();
  await button(page,"Submit task").click();
  await expect(state(page)).toHaveText("Submitted — all requirements met.");
  await expect(result(page)).toContainText("Task score: 3 / 3");
  await expect(history(page)).toHaveCount(4);
  await expect(page.locator("#f1-progress")).toContainText("1 / 5 independent formula skills passed");
});

test("UX-4B independent assessment survives focus and loaded offline navigation; task restart clears current feedback only",async ({page,context})=>{
  await page.goto(lesson+"#practice");
  await page.getByLabel("Professional example").selectOption("jp-ph-trade");
  await page.getByLabel("Formula skill").selectOption("count");
  await button(page,"Start independent task").click();
  await formula(page).fill("=COUNT(B2:B4)");
  await button(page,"Submit task").click();
  await context.setOffline(true);
  try{
    await button(page,"Focus mode").click();
    await expect(brief(page)).toBeVisible();
    await expect(page.locator("#f1-independent-business")).toContainText("Manila");
    await expect(state(page)).toBeVisible();
    await expect(result(page)).toContainText("Task score: 3 / 3");
    for(const name of ["Study","Quiz","Workbooks"]){
      await tab(page,name).click();
      await tab(page,"Practice").click();
      await expect(formula(page)).toHaveValue("=COUNT(B2:B4)");
      await expect(output(page)).toHaveText("2");
      await expect(state(page)).toHaveAttribute("data-state","submitted");
      await expect(result(page)).toContainText("Task score: 3 / 3");
      await expect(history(page)).toHaveCount(1);
    }
    await button(page,"Start guided practice").click();
    await expect(page.locator("#f1-independent-context")).toBeHidden();
    await expect(page.locator("#f1-independent-business")).toBeEmpty();
    await expect(state(page)).toBeHidden();
    await expect(state(page)).toBeEmpty();
    await expect(page.locator("#f1-preview-label")).toBeHidden();
    await expect(result(page)).toBeEmpty();
    await expect(history(page)).toHaveCount(1);
    await expect(page.locator("#f1-guided-coach")).toBeVisible();
    await button(page,"Start independent task").click();
    await expect(state(page)).toHaveAttribute("data-state","pending");
    await expect(history(page)).toHaveCount(1);
  }finally{await context.setOffline(false);}
});

test("UX-4B full session refuses an additional record without reporting a new assessment",async ({page})=>{
  await page.goto(lesson+"#practice");
  await button(page,"Start independent task").click();
  await formula(page).fill("=SUM(B2:B4)");
  await page.locator("#f1-submit").evaluate(node=>{for(let i=0;i<100;i++)node.click();});
  await expect(page.locator("#f1-progress")).toContainText("100 submitted tasks this session.");
  await expect(history(page)).toHaveCount(10);
  await button(page,"Reset worksheet").click();
  await button(page,"Submit task").click();
  await expect(state(page)).toHaveAttribute("data-state","history-full");
  await expect(result(page)).toBeEmpty();
  await expect(page.locator("#f1-progress")).toContainText("100 submitted tasks this session.");
  await expect(history(page)).toHaveCount(10);
});

for(const [width,height] of [[320,568],[390,844],[820,1180],[1024,768],[1280,900]]){
  test("UX-4B independent task fits "+width+"x"+height+", including focus",async ({page})=>{
    await page.setViewportSize({width,height});
    await page.goto(lesson+"#practice");
    await button(page,"Start independent task").click();
    await formula(page).fill("=SUM(B2:B4)");
    await button(page,"Submit task").click();
    for(let i=0;i<2;i++){
      await expect(brief(page)).toBeVisible();
      await expect(page.locator("#f1-preview-label")).toBeVisible();
      await expect(state(page)).toBeVisible();
      await expect(result(page)).toContainText("Task score: 3 / 3");
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      await button(page,"Focus mode").click();
    }
    await expect(history(page)).toHaveCount(1);
  });
}
