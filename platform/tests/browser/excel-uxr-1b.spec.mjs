import {test,expect} from "@playwright/test";

const lesson="/Office_work/Excel_study/Section_1_Study.html";
const root=page=>page.locator("#excel-preview");
const ribbonTab=(page,name)=>root(page).getByRole("tab",{name,exact:true});
const tool=(page,name)=>root(page).getByRole("button",{name,exact:true});
const button=(page,name)=>page.getByRole("button",{name,exact:true});
const cell=(page,id)=>root(page).locator('[data-cell="'+id+'"]');
const mode=(page,name)=>page.locator(".s1-mode-"+name);
const history=page=>page.locator("[data-assessment-history]");
const score=page=>page.locator("[data-assessment-results] > strong");
const instruction=page=>page.locator("[data-assessment-task]");

test.beforeEach(async ({page})=>{
  await page.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:4173/")?route.continue():route.abort());
});
async function fits(page){
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
}
async function focusVisible(page,locator){
  await expect(locator).toBeFocused();
  await expect.poll(()=>locator.evaluate(n=>{
    const b=n.getBoundingClientRect(),bar=document.querySelector(".progressbar").getBoundingClientRect();
    return b.width>0&&b.height>0&&b.top>=Math.max(0,bar.bottom)&&b.bottom<=innerHeight&&b.left>=0&&b.right<=innerWidth;
  })).toBe(true);
}
async function contextMode(page,name){
  await expect(mode(page,name)).toBeVisible();
  for(const other of ["explore","guided","assessment"].filter(x=>x!==name))await expect(mode(page,other)).toBeHidden();
}
for(const [width,height,side] of [[320,568,false],[390,844,false],[667,375,false],[820,1180,false],[1024,768,true],[1440,900,true]]){
  test("UXR-1B local ribbon and task layout at "+width+"x"+height,async ({page})=>{
    await page.setViewportSize({width,height});
    await page.goto(lesson+"#s1-practice");
    const left=await page.locator(".s1-task-column").boundingBox(),right=await page.locator(".s1-simulator-column").boundingBox();
    if(side){expect(right.x).toBeGreaterThanOrEqual(left.x+left.width);expect(Math.abs(right.y-left.y)).toBeLessThan(2);}
    else expect(right.y).toBeGreaterThanOrEqual(left.y+left.height);
    await contextMode(page,"explore");
    await expect(page.locator("#s1-ribbon-key")).toContainText("Location only");
    for(const selector of ["#excel-preview .excel-tab","#excel-preview .excel-tool","#excel-preview #formula","#excel-preview input[type=number]"]){
      const targets=await page.locator(selector).filter({visible:true}).evaluateAll(ns=>ns.map(n=>({id:n.id||n.getAttribute("aria-label"),w:n.getBoundingClientRect().width,h:n.getBoundingClientRect().height})));
      for(const t of targets){expect(t.w,t.id).toBeGreaterThanOrEqual(44);expect(t.h,t.id).toBeGreaterThanOrEqual(44);}
    }
    await expect(tool(page,"AutoSum")).toHaveClass(/excel-working/);
    await expect(tool(page,"AutoSum")).toHaveAttribute("aria-description","Practice tool — performs an operation");
    await expect(tool(page,"Sort & Filter")).not.toHaveClass(/excel-working/);
    await expect(tool(page,"Sort & Filter")).toHaveAttribute("aria-description","Location preview only");
    const strip=page.locator("#excel-preview .excel-ribbon");
    const dimensions=await strip.evaluate(n=>({scroll:n.scrollWidth,width:n.clientWidth,groups:[...n.querySelectorAll(".excel-group")].map(g=>({width:g.clientWidth,scroll:g.scrollWidth}))}));
    expect(dimensions.scroll).toBeGreaterThan(dimensions.width);
    expect(dimensions.groups.every(g=>g.scroll<=g.width+1)).toBe(true);
    // Locate the final control using the local strip; no document overflow.
    await tool(page,"Find & Select").scrollIntoViewIfNeeded();
    expect(await strip.evaluate(n=>n.scrollLeft)).toBeGreaterThan(0);
    await ribbonTab(page,"Insert").click();
    expect(await strip.evaluate(n=>n.scrollLeft)).toBe(0);
    await ribbonTab(page,"Insert").press("ArrowRight");
    await expect(ribbonTab(page,"Page Layout")).toBeFocused();
    await expect(ribbonTab(page,"Page Layout")).toHaveAttribute("aria-selected","true");
    await ribbonTab(page,"Home").click();
    expect(await strip.evaluate(n=>n.scrollLeft)).toBe(0);
    await fits(page);
  });
}

test("UXR-1B real tools preserve cell selection, edit, clipboard, formatting and result",async ({page,context})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto(lesson+"#excel-preview");
  const form=await page.locator("#practice").elementHandle();
  await cell(page,"A1").click();
  await expect(root(page).locator("[data-excel-name]")).toHaveText("A1");
  await expect(root(page).locator("[data-excel-value]")).toBeVisible();
  await expect(root(page).locator("#formula")).toBeHidden();
  await expect(root(page).locator("[data-excel-edit]")).toHaveCSS("min-height","44px");
  await tool(page,"Bold").click();
  await tool(page,"Fill Color").click();
  await expect(cell(page,"A1")).toHaveClass(/excel-bold/);
  await expect(cell(page,"A1")).toHaveClass(/excel-fill/);
  await tool(page,"Sort & Filter").click();
  await expect(root(page).locator(".excel-note")).toHaveText("Location preview only — this operation is not simulated yet.");
  await expect(cell(page,"A1")).toHaveClass(/excel-bold/);
  await cell(page,"B2").click();
  await root(page).locator("[data-excel-value]").fill("20");
  await button(page,"Set cell").click();
  await expect(page.locator("#b2")).toHaveValue("20");
  await tool(page,"Copy").click();
  await cell(page,"B3").click();
  await tool(page,"Paste").click();
  await expect(page.locator("#b3")).toHaveValue("20");
  await cell(page,"B5").click();
  await expect(root(page).locator("[data-excel-name]")).toHaveText("B5");
  await tool(page,"AutoSum").click();
  await expect(page.locator("#b5")).toHaveText("45");
  await expect(page.locator("#practice-feedback")).toContainText("45");
  await expect(history(page)).toBeHidden();
  await context.setOffline(true);
  try{
    await page.setViewportSize({width:1024,height:768});
    await page.getByRole("tab",{name:"Study",exact:true}).click();
    await page.getByRole("tab",{name:"Practice",exact:true}).click();
    expect(await form.evaluate(n=>n===document.getElementById("practice"))).toBe(true);
    await expect(page.locator("#b5")).toHaveText("45");
    await expect(cell(page,"A1")).toHaveClass(/excel-bold/);
    await expect(cell(page,"A1")).toHaveClass(/excel-fill/);
    await expect(root(page).locator("[data-excel-name]")).toHaveText("B5");
    await button(page,"Reset worksheet").click();
    await expect(page.locator("#b2")).toHaveValue("12");
    await expect(page.locator("#b3")).toHaveValue("8");
    await expect(cell(page,"A1")).not.toHaveClass(/excel-bold|excel-fill/);
    await expect(history(page)).toBeHidden();
    await fits(page);
  }finally{await context.setOffline(false);}
});

test("UXR-1B guided targets remain real and independent mode has no guidance highlights",async ({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto(lesson+"#s1-practice");
  await button(page,"Start guided lesson").click();
  await contextMode(page,"guided");
  await expect(root(page)).toHaveClass(/excel-guided-active/);
  await expect(root(page).locator(".excel-guided-target")).toHaveCount(1);
  await button(page,"Show target").click();
  await expect(root(page).locator(".excel-guided-target")).toBeVisible();
  await cell(page,"B5").click();
  await expect(page.locator("[data-guided-count]")).toHaveText("1 / 3 actions completed");
  await ribbonTab(page,"Home").click();
  await expect(page.locator("[data-guided-count]")).toHaveText("2 / 3 actions completed");
  await tool(page,"AutoSum").click();
  await expect(page.locator("[data-guided-count]")).toHaveText("3 / 3 actions completed");
  await expect(page.locator("#b5")).toHaveText("25");
  await expect(root(page).locator(".excel-guided-target")).toHaveCount(0);
  await contextMode(page,"explore");
  await expect(history(page)).toBeHidden();
  await button(page,"Practise again").click();
  await contextMode(page,"guided");
  await button(page,"Start assessment").click();
  await contextMode(page,"assessment");
  await expect(root(page)).not.toHaveClass(/excel-guided-active/);
  await expect(root(page).locator(".excel-guided-target")).toHaveCount(0);
  await expect(page.locator("[data-guided-hint]")).toBeHidden();
  await expect(page.locator("[data-guided-exit]")).toBeHidden();
  await expect(page.locator("#formula")).toHaveValue("");
  await expect(history(page)).toBeHidden();
  await button(page,"Cancel").click();
  await contextMode(page,"explore");
  await expect(history(page)).toBeHidden();
});

for(const [width,height] of [[390,844],[1024,768]]){
  test("UXR-1B assessment activation and submission keep useful visible focus at "+width+"x"+height,async ({page})=>{
    await page.setViewportSize({width,height});
    await page.goto(lesson+"#excel-assessment");
    const start=button(page,"Start assessment");
    await start.press("Enter");
    await contextMode(page,"assessment");
    await focusVisible(page,instruction(page));
    await expect(history(page)).toBeHidden();
    await page.locator("#b3").fill("10");
    await cell(page,"B5").click();
    await page.locator("#formula").fill("=SUM(B2:B4)");
    await button(page,"Apply formula").click();
    await expect(page.locator("#b5")).toHaveText("27");
    await expect(page.locator("#practice-feedback")).toContainText("27");
    await expect(page.locator(".s1-feedback-label")).toHaveText("Worksheet feedback · not an assessment score");
    await expect(history(page)).toBeHidden();
    await button(page,"Submit worksheet").press("Enter");
    await expect(score(page)).toHaveText("Score: 4 / 4 — all criteria met");
    await focusVisible(page,score(page));
    await contextMode(page,"explore");
    await expect(history(page).locator("ol li")).toHaveCount(1);
    await expect(history(page).locator("ol li")).toHaveText("General office · Update a value and recalculate — 4/4");
    await button(page,"Try again").press("Enter");
    await focusVisible(page,instruction(page));
    await contextMode(page,"assessment");
    await button(page,"Cancel").press("Enter");
    await contextMode(page,"explore");
    await focusVisible(page,button(page,"Start assessment"));
    await expect(history(page).locator("ol li")).toHaveCount(1);
    await fits(page);
  });
}
