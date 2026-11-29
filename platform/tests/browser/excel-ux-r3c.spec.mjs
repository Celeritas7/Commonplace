import {test,expect} from "@playwright/test";

const lesson="/Office_work/Excel_study/Section_2_Study.html";
const tab=(page,name)=>page.getByRole("tab",{name,exact:true});
const button=(page,name)=>page.getByRole("button",{name,exact:true});
const formula=page=>page.locator("#f1-formula");
const output=page=>page.getByLabel("B5 result",{exact:true});
const study=page=>page.locator("#f1-example-result");
const resultCell=page=>page.locator("#f1-result-cell");
const history=page=>page.locator("#f1-history li");
const exactAverage="1983.33333333333";

test.beforeEach(async ({page})=>{
  await page.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:4173/")?route.continue():route.abort());
});

async function readable(locator,text,container){
  await expect(locator).toHaveText(text,{useInnerText:true});
  await expect(locator).toBeVisible();
  const geometry=await locator.evaluate((node,selector)=>{
    const range=document.createRange();range.selectNodeContents(node);
    const rects=[...range.getClientRects()].filter(r=>r.width>0&&r.height>0);
    const outer=node.closest(selector).getBoundingClientRect();
    const own=node.getBoundingClientRect();
    const style=getComputedStyle(node);
    // Measure actual glyph fragments, not only the element's outer box.
    const contained=rects.every(r=>r.left>=outer.left-1&&r.right<=outer.right+1&&r.top>=outer.top-1&&r.bottom<=outer.bottom+1);
    const unclipped=rects.every(r=>r.left>=own.left-1&&r.right<=own.right+1);
    const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);
    const selected=sel.toString();sel.removeAllRanges();
    return {lines:new Set(rects.map(r=>Math.round(r.top))).size,contained,unclipped,
      font:parseFloat(style.fontSize),whiteSpace:style.whiteSpace,selected,
      fits:node.scrollWidth<=node.clientWidth+1||style.display==="inline"};
  },container);
  expect(geometry,{message:"exact number must fit without wrapping, clipping or hidden digits"}).toMatchObject({lines:1,contained:true,unclipped:true,whiteSpace:"nowrap",selected:text,fits:true});
  expect(geometry.font).toBeGreaterThanOrEqual(14);
}

async function fits(page,worksheet=false){
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  if(worksheet)expect(await page.locator(".f1-worksheet").evaluate(n=>n.scrollWidth<=n.clientWidth+1)).toBe(true);
}
async function selectExample(page){
  await page.locator("#f1-scenario").selectOption("ph-customer-quote");
  await page.locator("#f1-lesson").selectOption("average");
}
async function expanded(page,text){
  await expect(resultCell(page)).toHaveAttribute("colspan","2");
  await expect(page.locator("#f1-result-label")).toBeHidden();
  await expect(page.locator("#f1-expanded-result-label")).toHaveText("B5 · Expanded result");
  await expect(page.locator("#f1-expanded-result-label")).toBeVisible();
  await expect(page.locator("#f1-output")).toHaveCount(1);
  await readable(output(page),text,"#f1-result-cell");
  await fits(page,true);
}
async function ordinary(page,text){
  await expect(resultCell(page)).toHaveAttribute("colspan","1");
  await expect(page.locator("#f1-result-label")).toBeVisible();
  await expect(page.locator("#f1-expanded-result-label")).toBeHidden();
  await readable(output(page),text,"#f1-result-cell");
  await fits(page,true);
}
for(const [width,height] of [[320,568],[390,844],[667,375],[820,1180],[1024,768],[1440,900]]){
  test("UX-R3C released exact repeating decimal fits Study and B5 at "+width+"x"+height,async ({page})=>{
    await page.setViewportSize({width,height});
    await page.goto(lesson);
    await selectExample(page);
    await readable(study(page),exactAverage,".excel-concept-result");
    await expect(page.locator("#f1-example-unit")).toHaveText("PHP");
    await expect(page.locator("#f1-example-unit")).toBeVisible();
    await fits(page);
    await tab(page,"Practice").click();
    const original=await output(page).elementHandle();
    await ordinary(page,"—");
    await formula(page).fill("=AVERAGE(B2:B4)");
    await formula(page).press("Enter");
    await expanded(page,exactAverage);
    await expect(page.locator("#f1-feedback")).toHaveText("AVERAGE returned "+exactAverage+" PHP.");
    await expect(page.locator("#f1-preview-ack")).toContainText(exactAverage);
    await expect(history(page)).toHaveCount(0);
    await button(page,"Focus mode").click();
    await expanded(page,exactAverage);
    expect(await original.evaluate(n=>n===document.getElementById("f1-output"))).toBe(true);
    await button(page,"Focus mode").click();
    await formula(page).fill("=COUNT(B2:B4)");
    await ordinary(page,"—");
    await formula(page).press("Enter");
    await ordinary(page,"3");
    await expect(history(page)).toHaveCount(0);
  });
}

test("UX-R3C valid large, signed, fractional and exponent results remain exact at 320px",async ({page})=>{
  await page.setViewportSize({width:320,height:568});
  await page.goto(lesson+"#practice");
  const cells=[0,1,2].map(i=>page.locator("#f1-value-"+i));
  const cases=[
    {values:["1000000000000","1000000000000","1000000000000"],expected:"3000000000000"},
    {values:["-1000000000000","-1000000000000","-1000000000000"],expected:"-3000000000000"},
    {values:["-0.00000123456789012345","",""],expected:"-0.00000123456789012345"},
    {values:["-1.23456789012345e-100","",""],expected:"-1.23456789012345e-100"},
    {values:["1234567","",""],expected:"1234567",short:true},
    {values:["0","",""],expected:"0",short:true}
  ];
  await formula(page).fill("=SUM(B2:B4)");
  for(const {values,expected,short} of cases){
    for(let i=0;i<3;i++)await cells[i].fill(values[i]);
    await ordinary(page,"—");
    await button(page,"Apply formula").click();
    if(short)await ordinary(page,expected);else await expanded(page,expected);
    await expect(page.locator("#f1-feedback")).toHaveText("SUM returned "+expected+" items.");
    expect(await page.locator("#f1-value-0,#f1-value-1,#f1-value-2").evaluateAll(ns=>ns.map(n=>n.value))).toEqual(values);
    await expect(history(page)).toHaveCount(0);
  }
  // Malformed formula and native badInput never leave an expanded old result.
  await cells[0].fill("1000000000000");
  await formula(page).press("Enter");
  await expanded(page,"1000000000000");
  await formula(page).fill("=WRONG(B2:B4)");
  await formula(page).press("Enter");
  await ordinary(page,"—");
  await formula(page).fill("=SUM(B2:B4)");
  await cells[1].fill("");
  await cells[1].pressSequentially("1e");
  expect(await cells[1].evaluate(n=>n.validity.badInput)).toBe(true);
  await button(page,"Apply formula").click();
  await ordinary(page,"—");
  await expect(page.locator("#f1-preview-ack")).toHaveAttribute("data-state","refused");
  await button(page,"Reset worksheet").click();
  await ordinary(page,"—");
  await expect(history(page)).toHaveCount(0);
});

test("UX-R3C expanded output retains score, original node and state across offline resize and view changes",async ({page,context})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto(lesson+"#practice");
  await selectExample(page);
  // Guided correct formula has the original long result and a 2/2 score.
  await formula(page).fill("=AVERAGE(B2:B4)");
  await button(page,"Submit task").click();
  await expanded(page,exactAverage);
  await expect(page.locator("#f1-result")).toContainText("Task score: 2 / 2");
  await expect(page.locator("#f1-submission-ack")).toHaveText("Recorded: 2 / 2 — all requirements met.");
  await expect(history(page)).toHaveCount(1);
  const node=await output(page).elementHandle(),originalValues=await page.locator("#f1-value-0,#f1-value-1,#f1-value-2").evaluateAll(ns=>ns.map(n=>n.value));
  await context.setOffline(true);
  try{
    await page.setViewportSize({width:320,height:568});
    await expanded(page,exactAverage);
    await button(page,"Focus mode").click();
    await expanded(page,exactAverage);
    await page.setViewportSize({width:1024,height:768});
    await expanded(page,exactAverage);
    for(const name of ["Quiz","Workbooks","Study"]){
      await tab(page,name).click();
      if(name==="Study")await readable(study(page),exactAverage,".excel-concept-result");
      await tab(page,"Practice").click();
      await expanded(page,exactAverage);
      await expect(page.locator("#f1-result")).toContainText("Task score: 2 / 2");
      await expect(history(page)).toHaveCount(1);
    }
    expect(await node.evaluate(n=>n===document.getElementById("f1-output"))).toBe(true);
    expect(await page.locator("#f1-value-0,#f1-value-1,#f1-value-2").evaluateAll(ns=>ns.map(n=>n.value))).toEqual(originalValues);
    await expect(formula(page)).toHaveValue("=AVERAGE(B2:B4)");
    await button(page,"Start independent task").click();
    await ordinary(page,"—");
    await formula(page).fill("=AVERAGE(B2:B4)");
    await button(page,"Submit task").click();
    await ordinary(page,"1375");
    await expect(page.locator("#f1-result")).toContainText("Task score: 3 / 3");
    await expect(page.locator("#f1-skill-progress")).toHaveAttribute("value","1");
    await expect(history(page)).toHaveCount(2);
    await page.locator("#f1-scenario").selectOption("general-office");
    await ordinary(page,"—");
    await expect(history(page)).toHaveCount(2);
  }finally{await context.setOffline(false);}
});
