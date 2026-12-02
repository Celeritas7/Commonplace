import {test,expect} from "@playwright/test";
const root="/Office_work/Excel_study/";
test.beforeEach(async({page})=>{await page.route("**/*",r=>r.request().url().startsWith("http://127.0.0.1:4173/")?r.continue():r.abort());});
const controls=(page,id)=>page.locator("#f6d-"+id);
test("F6D guided refresh preserves the successful result on each error and recovers",async({page})=>{
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(root+"Section_7_Refresh.html#f6d-practice-view");
  const c=id=>controls(page,id);
  await c("create").click();await expect(c("counts")).toContainText("Original: 3 rows");
  await c("updated-source").click();await expect(c("freshness")).toContainText("out of date");
  await c("refresh").click();await expect(c("counts")).toContainText("last successful: 4 rows");
  const good=await c("last-result").innerText();
  await c("missing-source").click();await c("refresh").click();await expect(c("error")).toContainText("Missing columns: Amount");
  await expect(c("last-result")).toHaveText(good,{useInnerText:true});
  await c("updated-source").click();await c("refresh").click();
  await c("invalid-source").click();await c("refresh").click();await expect(c("error")).toContainText("column Amount");
  await expect(c("last-result")).toHaveText(good,{useInnerText:true});
  await c("updated-source").click();await c("refresh").click();
  await c("comparison").selectOption("1");await c("submit").click();await expect(c("feedback")).toContainText("6/6");
  await page.getByRole("tab",{name:"Quiz"}).click();
  await page.locator('[name="f6d-question-0"][value="0"]').check();
  await page.locator('[name="f6d-question-1"][value="1"]').check();
  await page.locator('[name="f6d-question-2"][value="2"]').check();
  await c("quiz-check").click();await expect(c("quiz-feedback")).toContainText("3/3");
  await page.getByRole("tab",{name:"Practice"}).click();await expect(c("feedback")).toContainText("6/6");
  expect(errors).toEqual([]);
});
test("F6D independent exercise, unsaved settings and responsive touch controls",async({page})=>{
  await page.setViewportSize({width:320,height:568});
  await page.goto(root+"Section_7_Refresh.html#f6d-practice-view");
  const c=id=>controls(page,id);
  for(const context of ["general-office","jp-ph-trade","ph-customer-quote","mechanical-engineering","monthly-expenses"]){
    await c("scenario").selectOption(context);await c("mode").selectOption("independent");await c("load").click();
    await expect(c("hint")).toBeHidden();
    await c("delimiter").selectOption(";");await c("trim").selectOption("yes");await c("blank").selectOption("yes");
    await c("units").selectOption("whole");await c("amount").selectOption("decimal");
    await c("group").selectOption("target");await c("projection").selectOption("report");await c("create").click();
    await c("updated-source").click();await c("projection").selectOption("all");
    await expect(c("draft-status")).toContainText("Draft differs");
    await c("refresh").click();await expect(c("last-result")).toContainText("3 columns");
    await c("projection").selectOption("report");
    for(const source of ["missing","invalid"]){await c(source+"-source").click();await c("refresh").click();await expect(c("freshness")).toContainText("out of date");await c("updated-source").click();await c("refresh").click();}
    await c("comparison").selectOption("1");await c("submit").click();await expect(c("feedback")).toContainText("6/6");
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    expect((await c("refresh").boundingBox()).height).toBeGreaterThanOrEqual(44);
  }
  await expect(c("progress")).toContainText("5 / 5");
});
