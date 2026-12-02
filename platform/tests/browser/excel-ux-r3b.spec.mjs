import {test,expect} from "@playwright/test";

const home="/Office_work/Excel_study/index.html";
const tab=(page,name)=>page.getByRole("tab",{name,exact:true});
const nav=page=>page.locator("#excel-modes");
const names=["Learn","Practice","Workbooks","Roadmap"];

test.beforeEach(async ({page})=>{
  await page.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:4173/")?route.continue():route.abort());
});
async function scrollBottom(page){
  await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
}
async function fullyVisible(locator){
  await expect.poll(()=>locator.evaluate(n=>{
    const r=n.getBoundingClientRect();
    return r.width>=44&&r.height>=44&&r.top>=5&&r.bottom<=innerHeight-5&&r.left>=5&&r.right<=innerWidth-5;
  }),{message:"focused tab including its outline is inside the viewport"}).toBe(true);
}
async function frames(page){
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
}
async function selected(page,name){
  const active=tab(page,name);
  await expect(active).toBeFocused();
  await expect(active).toHaveAttribute("aria-selected","true");
  await expect(active).toHaveAttribute("tabindex","0");
  await expect(page).toHaveURL(new RegExp("#"+name.toLowerCase()+"$"));
  for(const other of names.filter(n=>n!==name)){
    await expect(tab(page,other)).toHaveAttribute("aria-selected","false");
    await expect(tab(page,other)).toHaveAttribute("tabindex","-1");
  }
  await expect(page.getByRole("tabpanel")).toHaveCount(1);
  await expect(page.locator("#"+name.toLowerCase())).toBeVisible();
  await fullyVisible(active);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
}

for(const [width,height,position] of [[844,390,"static"],[667,375,"static"],[390,700,"sticky"]]){
  test("UX-R3B keyboard moves visible focus in "+width+"x"+height,async ({page})=>{
    await page.setViewportSize({width,height});
    await page.goto(home+"#workbooks");
    await expect(nav(page)).toHaveCSS("position",position);
    await tab(page,"Workbooks").focus();
    await scrollBottom(page);
    await expect(tab(page,"Workbooks")).toBeFocused();
    if(position==="static"){
      expect(await tab(page,"Workbooks").evaluate(n=>n.getBoundingClientRect().bottom<0)).toBe(true);
    }else await fullyVisible(tab(page,"Workbooks"));
    const initialLength=await page.evaluate(()=>history.length);
    await page.keyboard.press("ArrowLeft");
    await selected(page,"Practice");
    await expect(tab(page,"Practice")).toHaveCSS("outline-style","solid");
    expect(await page.evaluate(()=>history.length)).toBe(initialLength+1);
    if(position==="sticky"){
      const bar=await nav(page).boundingBox(),pane=await page.locator("#practice").boundingBox();
      expect(pane.y).toBeGreaterThanOrEqual(bar.y+bar.height-1);
      expect(pane.y).toBeLessThan(240);
    }
    await page.keyboard.press("End");
    await selected(page,"Roadmap");
    await page.keyboard.press("Home");
    await selected(page,"Learn");
    await page.keyboard.press("ArrowLeft");
    await selected(page,"Roadmap");
    await page.keyboard.press("ArrowRight");
    await selected(page,"Learn");
    await page.keyboard.press("End");
    await selected(page,"Roadmap");
    await page.keyboard.press("ArrowLeft");
    await selected(page,"Workbooks");
    const length=await page.evaluate(()=>history.length);
    await scrollBottom(page);
    await page.keyboard.press("Space");
    await selected(page,"Workbooks");
    await scrollBottom(page);
    await page.keyboard.press("Enter");
    await selected(page,"Workbooks");
    expect(await page.evaluate(()=>history.length)).toBe(length);
  });
}

for(const [width,height] of [[844,390],[390,700]]){
  test("UX-R3B Back and Forward recover focus from hidden content at "+width+"x"+height,async ({page})=>{
    await page.setViewportSize({width,height});
    await page.goto(home+"#practice");
    await tab(page,"Practice").focus();
    await scrollBottom(page);
    await page.keyboard.press("ArrowRight");
    await selected(page,"Workbooks");
    const link=page.locator("#workbooks .task a").last();
    await link.focus();
    await scrollBottom(page);
    await expect(link).toBeFocused();
    const length=await page.evaluate(()=>history.length);
    await page.goBack();
    await frames(page);
    await selected(page,"Practice");
    await expect(page.locator("#workbooks")).toBeHidden();
    // Forward deactivates the previously selected tab. Recovery must
    // survive native fragment restoration clearing the focused element.
    await page.goForward();
    await frames(page);
    await selected(page,"Workbooks");
    expect(await page.evaluate(()=>history.length)).toBe(length);
    await page.reload();
    await expect(tab(page,"Workbooks")).toHaveAttribute("aria-selected","true");
    await expect(page.locator("#workbooks .task")).toHaveCount(8);
    await page.goto(home+"#unknown");
    await expect(tab(page,"Learn")).toHaveAttribute("aria-selected","true");
    await expect(page).toHaveURL(/#unknown$/);
  });
}

test("UX-R3B history without focus recovery leaves native focus and scroll restoration alone",async ({page})=>{
  await page.setViewportSize({width:844,height:390});
  await page.goto(home);
  await tab(page,"Workbooks").click();
  const footer=page.locator(".foot a");
  await footer.focus();
  await page.evaluate(()=>window.scrollTo(0,600));
  await frames(page);
  const first=await page.evaluate(()=>scrollY);
  expect(first).toBeGreaterThan(500);
  await expect(footer).toBeFocused();
  // Use two enhanced history entries and an outside-pane focus target.
  await page.locator("#mode-practice").evaluate(n=>n.click());
  await expect(tab(page,"Practice")).toHaveAttribute("aria-selected","true");
  await page.evaluate(()=>window.scrollTo(0,450));
  await frames(page);
  const second=await page.evaluate(()=>scrollY);
  expect(second).toBeGreaterThan(400);
  await expect(footer).toBeFocused();
  // Native Chromium may focus the destination panel itself, clear focus,
  // or align the fragment instead of the saved scroll position. Verify
  // zero app-driven calls in each independent no-recovery traversal.
  await page.evaluate(()=>{
    window.r3bHistoryCalls=[];
    for(const [owner,name] of [[HTMLElement.prototype,"focus"],[Element.prototype,"scrollIntoView"],[window,"scrollTo"],[window,"scrollBy"],[window,"scroll"]]){
      const original=owner[name];
      owner[name]=function(...args){
        window.r3bHistoryCalls.push({name,target:this.id||this.tagName||"window"});
        return original.apply(this,args);
      };
    }
  });
  const length=await page.evaluate(()=>history.length);
  await page.goBack();
  await frames(page);
  await expect(tab(page,"Workbooks")).toHaveAttribute("aria-selected","true");
  await expect(page.getByRole("tabpanel")).toHaveCount(1);
  expect(await page.evaluate(()=>{
    const n=document.activeElement;
    return [document.body,document.documentElement,document.querySelector(".foot a"),document.getElementById("workbooks")].includes(n);
  })).toBe(true);
  expect(await page.evaluate(()=>window.r3bHistoryCalls)).toEqual([]);
  const back=await page.evaluate(()=>({scroll:scrollY,pane:document.getElementById("workbooks").getBoundingClientRect().top}));
  expect(Math.abs(back.scroll-first)<=1||Math.abs(back.pane)<=1).toBe(true);
  // The native fragment may have focused Workbooks itself. Re-establish
  // the outside-pane precondition for the independent Forward check.
  // Otherwise Forward legitimately requires focus recovery.
  await footer.evaluate(n=>n.focus({preventScroll:true}));
  await expect(footer).toBeFocused();
  await page.evaluate(()=>{window.r3bHistoryCalls=[];});
  await page.goForward();
  await frames(page);
  await expect(tab(page,"Practice")).toHaveAttribute("aria-selected","true");
  await expect(page.getByRole("tabpanel")).toHaveCount(1);
  expect(await page.evaluate(()=>{
    const n=document.activeElement;
    return [document.body,document.documentElement,document.querySelector(".foot a"),document.getElementById("practice")].includes(n);
  })).toBe(true);
  expect(await page.evaluate(()=>window.r3bHistoryCalls)).toEqual([]);
  await expect.poll(()=>page.evaluate(()=>scrollY)).toBeCloseTo(second,0);
  expect(await page.evaluate(()=>history.scrollRestoration)).toBe("auto");
  expect(await page.evaluate(()=>history.length)).toBe(length);
});

test.describe("Native launcher fallback",()=>{
  test.use({javaScriptEnabled:false});
  test("UX-R3B leaves native fragment links and all lesson cards available",async ({page})=>{
    await page.setViewportSize({width:844,height:390});
    await page.goto(home);
    await expect(nav(page)).not.toHaveAttribute("role","tablist");
    await expect(nav(page)).toHaveCSS("position","static");
    await page.locator("#mode-workbooks").press("Enter");
    await expect(page).toHaveURL(/#workbooks$/);
    await expect(page.locator("#workbooks .task")).toHaveCount(8);
    await expect(page.locator("#learn .lesson")).toHaveCount(7);
    await expect(page.locator('#learn a[href="Section_7_Study.html"]')).toBeVisible();
    await expect(page.locator('#practice a[href="Section_7_Study.html#f6a-practice-view"]')).toBeVisible();
    await expect(page.locator('#practice a[href="Section_7_Study.html#f6a-files"]')).toBeVisible();
    await expect(page.locator('#workbooks a[href="Section_7_Study.html#f6a-files"]')).toBeVisible();
    await expect(page.locator('#practice a[href="Section_7_Transform.html#f6b-practice-view"]')).toBeVisible();
    await expect(page.locator('#practice a[href="Section_7_Transform.html#f6b-files"]')).toBeVisible();
    await expect(page.locator('#workbooks a[href="Section_7_Transform.html#f6b-files"]')).toBeVisible();
    await expect(page.locator('#practice a[href="Section_7_Combine.html#f6c-practice-view"]')).toBeVisible();
    await expect(page.locator('#practice a[href="Section_7_Combine.html#f6c-files"]')).toBeVisible();
    await expect(page.locator('#workbooks a[href="Section_7_Combine.html#f6c-files"]')).toBeVisible();
    await expect(page.locator('#practice a[href="Section_7_Refresh.html#f6d-practice-view"]')).toBeVisible();
    await expect(page.locator('#practice a[href="Section_7_Refresh.html#f6d-files"]')).toBeVisible();
    await expect(page.locator('#workbooks a[href="Section_7_Refresh.html#f6d-files"]')).toBeVisible();
    await expect(page.locator('#practice a[href="Section_7_Refresh.html#f6e-export"]')).toBeVisible();
    await expect(page.locator('#workbooks a[href="Section_7_Refresh.html#f6e-export"]')).toBeVisible();
    for(const name of names)await expect(page.locator("#"+name.toLowerCase())).toBeVisible();
  });
});
