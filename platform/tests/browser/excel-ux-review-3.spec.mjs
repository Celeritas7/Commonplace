import {test,expect} from "@playwright/test";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";

const root="/Office_work/Excel_study/",home=root+"index.html",lesson=root+"Section_2_Study.html";
const tab=(page,name)=>page.getByRole("tab",{name,exact:true});
const button=(page,name)=>page.getByRole("button",{name,exact:true});
const formula=page=>page.locator("#f1-formula");
const history=page=>page.locator("#f1-history li");
const pins=JSON.parse(await readFile(new URL("../fixtures/excel-workbook-release-v1.json",import.meta.url),"utf8")).files;

test.beforeEach(async ({page})=>{
  await page.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:4173/")?route.continue():route.abort());
});

async function fits(page){
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
}

async function visibleGeometry(locator){
  const measured=await geometry(locator);
  expect(measured,{message:"actual viewport bounds, without scrolling in the test"}).toMatchObject({fullyVisible:true,intersects:true});
  expect(measured.height).toBeGreaterThan(0);
  expect(measured.width).toBeGreaterThan(0);
  return measured;
}

// Native nearest scrolling can round to a whole CSS pixel. For the
// noninteractive submission card, tolerate only a half-pixel border
// discrepancy. Every text fragment and the focused action must still
// be wholly visible. Do not scroll or focus anything from this helper.
async function visibleSubmission(page,message){
  const ack=page.locator("#f1-submission-ack");
  const submit=button(page,"Submit task");
  await expect(ack).toHaveText(message);
  await expect(ack).toHaveAttribute("data-state","passed");
  await expect(ack).toHaveAttribute("aria-hidden","true");
  await expect(submit).toBeFocused();
  let measured;
  await expect.poll(async ()=>{
    measured=await ack.evaluate(n=>{
      const bounds=r=>({top:r.top,bottom:r.bottom,left:r.left,right:r.right,width:r.width,height:r.height});
      const box=n.getBoundingClientRect();
      const action=document.getElementById("f1-submit").getBoundingClientRect();
      const range=document.createRange();range.selectNodeContents(n);
      const glyphs=[...range.getClientRects()].filter(r=>r.width>0&&r.height>0);
      const whollyVisible=r=>r.width>0&&r.height>0&&r.top>=0&&r.left>=0&&r.bottom<=innerHeight&&r.right<=innerWidth;
      const overflow=Math.max(0,-box.top,-box.left,box.bottom-innerHeight,box.right-innerWidth);
      return {box:bounds(box),action:bounds(action),glyphs:glyphs.map(bounds),viewport:{width:innerWidth,height:innerHeight},
        borderOverflow:overflow,borderWithinHalfPixel:box.width>0&&box.height>0&&overflow<=0.5,
        completeTextVisible:glyphs.length>0&&glyphs.every(whollyVisible),actionVisible:whollyVisible(action)};
    });
    // Return the complete measurement so failures identify exact bounds.
    return measured;
  },{message:"submission text and action must be fully visible; only <=0.5 CSS px of non-text card border may lie beyond the viewport"}).toMatchObject({
    borderWithinHalfPixel:true,completeTextVisible:true,actionVisible:true
  });
  console.log("REVIEW3_SUBMISSION "+JSON.stringify(measured));
  await expect(submit).toBeFocused();
}

async function previewAt(page,anchor,message){
  const preview=page.locator("#f1-preview-ack");
  await expect(preview).toHaveText("Calculation preview — "+message);
  await expect(preview).toHaveAttribute("data-state","calculated");
  await expect(preview).toHaveAttribute("aria-hidden","true");
  await expect(page.locator("#f1-feedback")).toHaveText(message);
  await expect(anchor).toBeFocused();
  const action=await visibleGeometry(anchor);
  const acknowledgement=await visibleGeometry(preview);
  await expect(page.locator("#f1-submission-ack")).toBeHidden();
  await expect(page.locator("#f1-result")).toBeEmpty();
  return {action,acknowledgement};
}

async function exactNumber(locator,value){
  await expect(locator).toHaveText(value,{useInnerText:true});
  await expect(locator).toBeVisible();
  const measured=await textGeometry(locator);
  expect(measured).toMatchObject({lines:1,contained:true,selected:value,whiteSpace:"nowrap"});
  expect(measured.fontSize).toBeGreaterThanOrEqual(14);
  return measured;
}

test("Review 3 complete learner journey from launcher through Study, Practice, Quiz and offline workbook",async ({page,context})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto(home);
  await expect(page.locator("#learn .lesson")).toHaveCount(7);
  await expect(page.getByRole("link",{name:"07 · Data import and preparation",exact:true})).toHaveAttribute("href","Section_7_Study.html");
  await tab(page,"Workbooks").click();
  await expect(page.locator("#workbooks .task")).toHaveCount(8);
  await tab(page,"Learn").click();
  await page.getByRole("link",{name:"02 · Essential formulas",exact:true}).click();
  await expect(tab(page,"Study")).toHaveAttribute("aria-selected","true");
  await page.locator("#f1-scenario").selectOption("ph-customer-quote");
  await page.locator("#f1-lesson").selectOption("average");
  await expect(page.locator("#f1-example-result")).toHaveText("1983.33333333333");
  await exactNumber(page.locator("#f1-example-result"),"1983.33333333333");
  await expect(page.locator("#f1-example-unit")).toHaveText("PHP");
  await fits(page);
  await page.getByRole("link",{name:"Open practice →",exact:true}).click();
  await expect(tab(page,"Practice")).toBeFocused();
  await page.locator("#f1-coach-hint summary").click();
  await expect(page.locator("#f1-coach-example")).toHaveText("=AVERAGE(B2:B4)");
  await formula(page).fill("=AVERAGE(B2:B4)");
  await formula(page).press("Enter");
  await expect(page.locator("#f1-output")).toHaveText("1983.33333333333");
  await exactNumber(page.locator("#f1-output"),"1983.33333333333");
  await previewAt(page,formula(page),"AVERAGE returned 1983.33333333333 PHP.");
  await expect(history(page)).toHaveCount(0);
  await button(page,"Submit task").click();
  await expect(page.locator("#f1-result")).toContainText("Task score: 2 / 2");
  await expect(page.locator("#f1-preview-ack")).toBeHidden();
  await visibleSubmission(page,"Recorded: 2 / 2 — all requirements met.");
  await expect(history(page)).toHaveCount(1);
  await button(page,"Start independent task").click();
  await expect(page.locator("#f1-guided-coach")).toBeHidden();
  await expect(page.locator("#f1-coach-example")).toBeEmpty();
  await expect(page.locator("#f1-concept")).toHaveJSProperty("open",false);
  await expect(page.locator("#f1-value-1")).toHaveValue("");
  const original=await page.locator("#f1-form").elementHandle();
  await formula(page).fill("=AVERAGE(B2:B4)");
  await button(page,"Apply formula").click();
  await expect(page.locator("#f1-output")).toHaveText("1375");
  await previewAt(page,button(page,"Apply formula"),"AVERAGE returned 1375 PHP.");
  await expect(page.locator("#f1-result")).toBeEmpty();
  await expect(history(page)).toHaveCount(1);
  await context.setOffline(true);
  try{
    await button(page,"Focus mode").click();
    await page.setViewportSize({width:1024,height:768});
    await button(page,"Submit task").press("Enter");
    await expect(page.locator("#f1-submission-ack")).toHaveText("Recorded: 3 / 3 — all requirements met.");
    await expect(page.locator("#f1-result")).toContainText("Task score: 3 / 3");
    await expect(page.locator("#f1-preview-ack")).toBeHidden();
    await visibleSubmission(page,"Recorded: 3 / 3 — all requirements met.");
    await page.setViewportSize({width:320,height:568});
    await fits(page);
    await tab(page,"Quiz").click();
    await expect(page.locator("#f1-focus-toggle")).toHaveAttribute("aria-pressed","false");
    await page.getByRole("radio").first().check();
    await button(page,"Check answer").click();
    const quiz=await page.locator("#f1-quiz-feedback").textContent();
    expect(quiz).toBeTruthy();
    await tab(page,"Study").click();
    await page.locator("#f1-concept summary").click();
    await expect(page.locator("#f1-example-result")).toHaveText("1983.33333333333");
    await exactNumber(page.locator("#f1-example-result"),"1983.33333333333");
    await tab(page,"Workbooks").click();
    await page.locator("#f1-workbook-scenario").selectOption("monthly-expenses");
    const pin=pins.find(p=>p.family==="F1"&&p.scenario==="monthly-expenses"&&p.kind==="practice");
    expect(pin).toBeTruthy();
    const pending=page.waitForEvent("download");
    await button(page,"Download practice workbook (.xlsx)").click();
    const download=await pending;
    const bytes=await readFile(await download.path());
    expect(download.suggestedFilename()).toBe(pin.filename);
    expect(bytes.length).toBe(pin.bytes);
    expect(createHash("sha256").update(bytes).digest("hex")).toBe(pin.sha256);
    await page.getByRole("link",{name:"Return to practice →",exact:true}).click();
    await expect(formula(page)).toHaveValue("=AVERAGE(B2:B4)");
    await expect(page.locator("#f1-value-1")).toHaveValue("");
    await expect(page.locator("#f1-result")).toContainText("Task score: 3 / 3");
    await expect(page.locator("#f1-guided-count")).toHaveText("1");
    await expect(page.locator("#f1-independent-count")).toHaveText("1");
    await expect(page.locator("#f1-skill-progress")).toHaveAttribute("value","1");
    await expect(history(page)).toHaveCount(2);
    expect(await original.evaluate(n=>n===document.getElementById("f1-form"))).toBe(true);
    await page.goBack();
    await expect(tab(page,"Workbooks")).toHaveAttribute("aria-selected","true");
    await expect(page.locator("#f1-workbook-scenario")).toHaveValue("monthly-expenses");
    await page.goForward();
    await expect(tab(page,"Practice")).toHaveAttribute("aria-selected","true");
    await tab(page,"Quiz").click();
    await expect(page.getByRole("radio").first()).toBeChecked();
    await expect(page.locator("#f1-quiz-feedback")).toHaveText(quiz);
    await tab(page,"Practice").click();
    await expect(history(page)).toHaveCount(2);
    await fits(page);
  }finally{await context.setOffline(false);}
  await page.reload();
  await expect(formula(page)).toHaveValue("");
  await expect(history(page)).toHaveCount(0);
  await expect(page.locator("#f1-workbook-scenario")).toHaveValue("current");
  await expect(page.locator("#f1-preview-ack")).toBeHidden();
  await expect(page.locator("#f1-submission-ack")).toBeHidden();
});

// Review 3 recheck: retain the original diagnostic reproductions and
// measurements, but now require their corrected behavior. The focused
// UX-R3A/R3B/R3C regression suites remain independent and unchanged.
async function geometry(locator){
  return locator.evaluate(n=>{
    const r=n.getBoundingClientRect(),round=x=>Math.round(x*10)/10;
    return {top:round(r.top),bottom:round(r.bottom),left:round(r.left),right:round(r.right),
      height:round(r.height),width:round(r.width),
      viewport:innerHeight,viewportWidth:innerWidth,scrollY:round(scrollY),
      fullyVisible:r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth,
      intersects:r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth};
  });
}
test("Review 3 diagnostic: launcher keyboard focus after a document scroll",async ({page})=>{
  for(const [width,height] of [[844,390],[390,700]]){
    await page.setViewportSize({width,height});
    await page.goto(home+"#workbooks");
    await tab(page,"Workbooks").focus();
    await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
    const before=await geometry(tab(page,"Workbooks"));
    const position=await page.locator("#excel-modes").evaluate(n=>getComputedStyle(n).position);
    await expect(tab(page,"Workbooks")).toBeFocused();
    await page.keyboard.press("ArrowLeft");
    await expect(tab(page,"Practice")).toBeFocused();
    await expect(tab(page,"Practice")).toHaveAttribute("aria-selected","true");
    const after=await visibleGeometry(tab(page,"Practice"));
    expect(position).toBe(width===844?"static":"sticky");
    if(position==="static")expect(before.bottom).toBeLessThan(0);
    else expect(before.fullyVisible).toBe(true);
    expect(after.top).toBeGreaterThanOrEqual(5);
    expect(after.bottom).toBeLessThanOrEqual(height-5);
    expect(after.left).toBeGreaterThanOrEqual(5);
    expect(after.right).toBeLessThanOrEqual(width-5);
    await expect(tab(page,"Practice")).toHaveCSS("outline-style","solid");
    await expect(page).toHaveURL(/#practice$/);
    await fits(page);
    console.log("REVIEW3_FOCUS "+JSON.stringify({width,height,position,before,after}));
  }
});

async function textGeometry(locator){
  return locator.evaluate(n=>{
    const range=document.createRange();range.selectNodeContents(n);
    const rects=[...range.getClientRects()].filter(r=>r.width>0&&r.height>0);
    const outer=n.getBoundingClientRect(),style=getComputedStyle(n);
    const selectedRange=window.getSelection();
    selectedRange.removeAllRanges();selectedRange.addRange(range);
    const selected=selectedRange.toString();selectedRange.removeAllRanges();
    return {text:n.textContent,width:Math.round(outer.width),
      lines:new Set(rects.map(r=>Math.round(r.top))).size,
      fragments:rects.map(r=>({top:Math.round(r.top),width:Math.round(r.width)})),
      contained:rects.every(r=>r.left>=outer.left-1&&r.right<=outer.right+1&&r.top>=outer.top-1&&r.bottom<=outer.bottom+1),
      selected,whiteSpace:style.whiteSpace,fontSize:parseFloat(style.fontSize)};
  });
}
test("Review 3 diagnostic: exact repeating-decimal readability in Study and B5",async ({page})=>{
  for(const [width,height] of [[320,568],[390,844],[820,1180],[1024,768],[1440,900]]){
    await page.setViewportSize({width,height});
    await page.goto(lesson);
    await page.locator("#f1-scenario").selectOption("ph-customer-quote");
    await page.locator("#f1-lesson").selectOption("average");
    await expect(page.locator("#f1-example-result")).toHaveText("1983.33333333333");
    await expect(page.locator("#f1-example-result")).toBeVisible();
    const study=await exactNumber(page.locator("#f1-example-result"),"1983.33333333333");
    await expect(page.locator("#f1-example-unit")).toHaveText("PHP");
    await tab(page,"Practice").click();
    await formula(page).fill("=AVERAGE(B2:B4)");
    await formula(page).press("Enter");
    await expect(page.locator("#f1-output")).toHaveText("1983.33333333333");
    const worksheet=await exactNumber(page.locator("#f1-output"),"1983.33333333333");
    await expect(page.locator("#f1-result-cell")).toHaveAttribute("colspan","2");
    await expect(page.locator("#f1-expanded-result-label")).toBeVisible();
    expect(await page.locator(".f1-worksheet").evaluate(n=>n.scrollWidth<=n.clientWidth+1)).toBe(true);
    await fits(page);
    expect(await history(page).count()).toBe(0);
    console.log("REVIEW3_NUMBER "+JSON.stringify({width,height,study,worksheet}));
  }
});

test("Review 3 diagnostic: calculation preview placement after explicit Apply and Enter",async ({page})=>{
  for(const [width,height] of [[320,568],[390,844],[667,375],[1024,768]]){
    await page.setViewportSize({width,height});
    await page.goto(lesson+"#practice");
    await button(page,"Start independent task").click();
    await formula(page).fill("=SUM(B2:B4)");
    for(const method of ["pointer","enter"]){
      if(method==="pointer")await button(page,"Apply formula").click();
      else await formula(page).press("Enter");
      await expect(page.locator("#f1-output")).toHaveText("27");
      await expect(page.locator("#f1-feedback")).toHaveText("SUM returned 27 items.");
      await expect(page.locator("#f1-result")).toBeEmpty();
      await expect(history(page)).toHaveCount(0);
      // B5 and the original live region need not both be on screen:
      // UX-R3A supplies a single visual-only mirror beside the action.
      const measured=await previewAt(page,method==="pointer"?button(page,"Apply formula"):formula(page),"SUM returned 27 items.");
      console.log("REVIEW3_PREVIEW "+JSON.stringify({width,height,method,...measured,
        result:await geometry(page.locator("#f1-output")),
        feedback:await geometry(page.locator("#f1-feedback"))}));
      await fits(page);
    }
  }
});
