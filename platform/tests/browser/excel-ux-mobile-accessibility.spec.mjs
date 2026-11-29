import {test,expect} from "@playwright/test";

const lesson="/Office_work/Excel_study/Section_2_Study.html";
const tab=(page,name)=>page.getByRole("tab",{name,exact:true});
const button=(page,name)=>page.getByRole("button",{name,exact:true});
const formula=page=>page.getByLabel("Formula for B5",{exact:true});
const focus=page=>button(page,"Focus mode");
const history=page=>page.locator("#f1-history li");

test.beforeEach(async ({page})=>{
  await page.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:4173/")?route.continue():route.abort());
});

async function noPageOverflow(page){
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
}
async function touchTargets(page){
  const small=await page.locator("main a[href], main button, main select, main input:not([type=radio]), main summary, main .options label").evaluateAll(nodes=>nodes.filter(n=>n.getClientRects().length&&getComputedStyle(n).visibility!=="hidden").map(n=>{
    const r=n.getBoundingClientRect();
    return {control:n.id||n.textContent.trim()||n.tagName,width:r.width,height:r.height};
  }).filter(n=>n.width<44||n.height<44));
  expect(small,"visible interactive targets (radio options use their full clickable label)").toEqual([]);
}
async function fullyInViewport(locator){
  await expect.poll(()=>locator.evaluate(n=>{
    const r=n.getBoundingClientRect();
    return r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth;
  })).toBe(true);
}

for(const [width,height] of [[320,568],[390,844],[667,375],[844,390],[540,720]]){
  test("UX-6B phone or split-window reflow at "+width+"x"+height,async ({page})=>{
    await page.setViewportSize({width,height});
    await page.goto(lesson);
    await page.locator("#f1-scenario").selectOption("ph-customer-quote");
    for(const name of ["Study","Practice","Quiz","Workbooks"]){
      await tab(page,name).click();
      await expect(tab(page,name)).toHaveAttribute("aria-selected","true");
      await noPageOverflow(page);
      await touchTargets(page);
    }
    await page.locator("#f1-workbook-solutions summary").click();
    await touchTargets(page);
    await expect(page.locator("#f1-workbook-scenario")).toHaveCSS("font-size","16px");
    await tab(page,"Practice").click();
    for(const active of [false,true]){
      if(active)await focus(page).click();
      await expect(focus(page)).toHaveAttribute("aria-pressed",String(active));
      await noPageOverflow(page);
      await touchTargets(page);
      const sheet=page.locator(".f1-worksheet");
      expect(await sheet.evaluate(n=>n.scrollWidth<=n.clientWidth+1),"worksheet fits locally at "+width).toBe(true);
      await expect(formula(page)).toHaveCSS("font-size","16px");
      await expect(page.locator("#f1-value-0")).toHaveCSS("font-size","16px");
      if(width<=420){
        await expect(tab(page,"Workbooks")).toHaveCSS("font-size","14px");
        expect(await tab(page,"Workbooks").evaluate(n=>{
          const range=document.createRange();range.selectNodeContents(n);return range.getClientRects().length;
        }),"longest tab label fits on one line").toBe(1);
      }
    }
  });
}

test("UX-6B short viewport keyboard navigation reveals focus and preserves native quiz interaction",async ({page})=>{
  await page.setViewportSize({width:667,height:375});
  await page.goto(lesson+"#practice");
  await tab(page,"Practice").focus();
  // Reproduce focus left outside the viewport by document scrolling.
  await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
  expect(await tab(page,"Practice").evaluate(n=>n.getBoundingClientRect().bottom<0)).toBe(true);
  await page.keyboard.press("ArrowRight");
  await expect(tab(page,"Quiz")).toBeFocused();
  await fullyInViewport(tab(page,"Quiz"));
  await expect(tab(page,"Quiz")).toHaveCSS("outline-style","solid");
  await expect(page.getByRole("tabpanel")).toHaveCount(1);
  await page.keyboard.press("Tab");
  await expect(page.locator("#f1-scenario")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator("#f1-lesson")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link",{name:/Back to Excel practice/})).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator("#quiz")).toBeFocused();
  await page.keyboard.press("Tab");
  const first=page.getByRole("radio").first();
  await expect(first).toBeFocused();
  await expect(first.locator("..")).toHaveCSS("outline-style","solid");
  await page.keyboard.press("Space");
  await expect(first).toBeChecked();
  await page.keyboard.press("ArrowDown");
  const second=page.getByRole("radio").nth(1);
  await expect(second).toBeFocused();
  await expect(second).toBeChecked();
  await page.keyboard.press("Tab");
  await expect(button(page,"Check answer")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#f1-quiz-feedback")).not.toBeEmpty();
  await expect(page.locator("#f1-quiz-feedback")).toHaveAttribute("role","status");
  await noPageOverflow(page);
});

test("UX-6B worksheet names and units follow the example without repeated pending live mutations",async ({page})=>{
  await page.goto(lesson+"#practice");
  await page.locator("#f1-scenario").selectOption("ph-customer-quote");
  const cell=page.getByRole("spinbutton",{name:"B2, Used bookshelf",exact:true});
  await expect(cell).toHaveAccessibleDescription("Line total (PHP)");
  await page.locator("#f1-scenario").selectOption("general-office");
  const b2=page.getByRole("spinbutton",{name:"B2, Notebooks",exact:true});
  await expect(b2).toHaveAccessibleDescription("Quantity");
  await expect(formula(page)).toHaveAttribute("autocapitalize","off");
  await expect(page.locator("#f1-feedback")).toHaveAttribute("role","status");
  await page.evaluate(()=>{
    window.ux6bChanges={feedback:0,output:0};
    for(const id of ["feedback","output"]){
      new MutationObserver(records=>window.ux6bChanges[id]+=records.length).observe(document.getElementById("f1-"+id),{childList:true,subtree:true,characterData:true});
    }
  });
  await formula(page).pressSequentially("=SUM(B2:B4)");
  expect(await page.evaluate(()=>window.ux6bChanges)).toEqual({feedback:0,output:0});
  await button(page,"Apply formula").click();
  await expect(page.locator("#f1-output")).toHaveText("25");
  await expect(page.locator("#f1-feedback")).toHaveText("SUM returned 25 items.");
  await b2.fill("0");
  await expect(page.locator("#f1-output")).toHaveText("—");
  await expect(page.locator("#f1-feedback")).toContainText("Apply the formula");
  const counts=await page.evaluate(()=>({...window.ux6bChanges}));
  expect(counts.feedback).toBeGreaterThan(0);
  expect(counts.output).toBeGreaterThan(0);
  await b2.fill("7");
  expect(await page.evaluate(()=>window.ux6bChanges)).toEqual(counts);
  await button(page,"Submit task").click();
  await expect(page.locator("#f1-result")).toHaveAttribute("aria-live","polite");
  await expect(page.locator("#f1-result")).toContainText("Task score:");
  await expect(page.locator("#f1-submission-ack")).toHaveAttribute("aria-hidden","true");
  await expect(history(page)).toHaveCount(1);
});

test("UX-6B phone rotation and offline split-screen preserve the same submitted worksheet",async ({page,context})=>{
  await page.setViewportSize({width:320,height:568});
  await page.goto(lesson+"#practice");
  await page.locator("#f1-scenario").selectOption("ph-customer-quote");
  await page.locator("#f1-lesson").selectOption("average");
  await button(page,"Start independent task").click();
  await formula(page).fill("=AVERAGE(B2:B4)");
  const form=await page.locator("#f1-form").elementHandle();
  await context.setOffline(true);
  try{
    await focus(page).click();
    await page.setViewportSize({width:667,height:375});
    await button(page,"Submit task").click();
    await expect(page.locator("#f1-result")).toContainText("Task score: 3 / 3");
    await expect(page.locator("#f1-submission-ack")).toHaveText("Recorded: 3 / 3 — all requirements met.");
    await fullyInViewport(page.locator("#f1-submission-ack"));
    await fullyInViewport(button(page,"Submit task"));
    await page.setViewportSize({width:540,height:720});
    await tab(page,"Workbooks").click();
    await page.locator("#f1-workbook-scenario").selectOption("monthly-expenses");
    await tab(page,"Quiz").click();
    await page.getByRole("radio").first().check();
    await button(page,"Check answer").click();
    const quizFeedback=await page.locator("#f1-quiz-feedback").textContent();
    await tab(page,"Practice").click();
    await expect(focus(page)).toHaveAttribute("aria-pressed","false");
    await expect(formula(page)).toHaveValue("=AVERAGE(B2:B4)");
    await expect(page.locator("#f1-value-1")).toHaveValue("");
    await expect(page.locator("#f1-result")).toContainText("Task score: 3 / 3");
    await expect(page.locator("#f1-skill-progress")).toHaveAttribute("value","1");
    await expect(history(page)).toHaveCount(1);
    expect(await form.evaluate(n=>n===document.getElementById("f1-form"))).toBe(true);
    await page.locator("#f1-value-1").fill("0");
    await page.setViewportSize({width:320,height:568});
    await focus(page).click();
    await expect(page.locator("#f1-value-1")).toHaveValue("0");
    await expect(page.locator("#f1-result")).toBeEmpty();
    await expect(history(page)).toHaveCount(1);
    await noPageOverflow(page);
    await tab(page,"Quiz").click();
    await expect(page.getByRole("radio").first()).toBeChecked();
    await expect(page.locator("#f1-quiz-feedback")).toHaveText(quizFeedback);
    await tab(page,"Workbooks").click();
    await expect(page.locator("#f1-workbook-scenario")).toHaveValue("monthly-expenses");
    await tab(page,"Practice").click();
    await expect(page.locator("#f1-value-1")).toHaveValue("0");
    await expect(history(page)).toHaveCount(1);
  }finally{await context.setOffline(false);}
});
