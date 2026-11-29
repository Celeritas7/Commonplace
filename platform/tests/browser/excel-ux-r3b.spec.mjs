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
    // Forward now hides the previously selected tab's panel. Focus should
    // return to the new active tab even after native scroll restoration.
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

test("UX-R3B history without focus recovery retains ordinary scroll restoration",async ({page})=>{
  await page.setViewportSize({width:844,height:390});
  await page.goto(home+"#workbooks");
  const footer=page.locator(".foot a");
  await footer.focus();
  await page.evaluate(()=>window.scrollTo(0,600));
  const first=await page.evaluate(()=>scrollY);
  expect(first).toBeGreaterThan(500);
  await expect(footer).toBeFocused();
  // Invoke the ordinary enhanced link handler without changing focus,
  // so the saved scroll positions represent an outside-pane user.
  await page.locator("#mode-practice").evaluate(n=>n.click());
  await expect(tab(page,"Practice")).toHaveAttribute("aria-selected","true");
  await page.evaluate(()=>window.scrollTo(0,450));
  const second=await page.evaluate(()=>scrollY);
  expect(second).toBeGreaterThan(400);
  await expect(footer).toBeFocused();
  await page.goBack();
  await frames(page);
  await expect(tab(page,"Workbooks")).toHaveAttribute("aria-selected","true");
  await expect(footer).toBeFocused();
  await expect.poll(()=>page.evaluate(()=>scrollY)).toBeCloseTo(first,0);
  await page.goForward();
  await frames(page);
  await expect(tab(page,"Practice")).toHaveAttribute("aria-selected","true");
  await expect(footer).toBeFocused();
  await expect.poll(()=>page.evaluate(()=>scrollY)).toBeCloseTo(second,0);
  expect(await page.evaluate(()=>history.scrollRestoration)).toBe("auto");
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
    await expect(page.locator("#learn .lesson")).toHaveCount(6);
    for(const name of names)await expect(page.locator("#"+name.toLowerCase())).toBeVisible();
  });
});
