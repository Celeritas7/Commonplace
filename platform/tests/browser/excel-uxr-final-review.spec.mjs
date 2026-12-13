import {test,expect} from "@playwright/test";
const root="/Office_work/Excel_study/",home=root+"index.html";
const names=["Study","Practice","Quiz","Workbooks"];
const pages=[
  "Section_1_Study.html","Section_2_Study.html","Section_3_Study.html","Section_4_Study.html",
  "Section_5_Study.html","Section_5_Conditional_Formatting.html","Section_5_Lookups.html",
  "Section_6_Study.html","Section_6_PivotTables.html","Section_6_Charts.html","Section_7_Study.html","Section_7_Transform.html","Section_7_Combine.html","Section_7_Refresh.html"
];
const workspaceNames=path=>[pages[10],pages[11],pages[12],pages[13]].includes(path)?["Study","Practice","Quiz","Files"]:names;
const launcher={
  Learn:[pages[0],pages[1],pages[2],pages[3],pages[4],pages[7],pages[10]],
  Practice:[
    pages[0]+"#excel-preview",pages[0]+"#excel-guided",pages[0]+"#excel-assessment",
    pages[1]+"#f1-guided",pages[2]+"#f2-choose-title",pages[3]+"#f3-choose-title",
    pages[4]+"#f4a-practice",pages[5]+"#f4b-practice",pages[6]+"#f4c-practice",
    pages[7]+"#f5a-practice",pages[8]+"#f5b-practice",pages[9]+"#f5c-practice",
    pages[10]+"#f6a-practice-view",pages[10]+"#f6a-files",pages[11]+"#f6b-practice-view",pages[11]+"#f6b-files",
    pages[12]+"#f6c-practice-view",pages[12]+"#f6c-files",pages[13]+"#f6d-practice-view",pages[13]+"#f6d-files",pages[13]+"#f6e-export"
  ],
  Workbooks:[
    pages[0]+"#excel-tutorials",pages[1]+"#f1-tutorial",pages[2]+"#f2-workbook-title",pages[3]+"#f3-workbook-title",
    pages[4]+"#f4-workbook-title",pages[7]+"#f5d1-workbook-title",pages[8]+"#f5d2-workbook-title",pages[9]+"#f5d3-workbook-title",
    pages[10]+"#f6a-files",pages[11]+"#f6b-files",pages[12]+"#f6c-files",pages[13]+"#f6d-files",pages[13]+"#f6e-export"
  ]
};
const nav=page=>page.locator('nav[id$="-workspace-modes"]');
const tab=(page,name)=>nav(page).getByRole("tab",{name,exact:true});
test.beforeEach(async({page})=>{
  await page.route("**/*",r=>r.request().url().startsWith("http://127.0.0.1:4173/")?r.continue():r.abort());
});
async function selected(page,name){
  const expectedNames=workspaceNames(new URL(page.url()).pathname.split("/").at(-1));
  await expect(nav(page)).toHaveAttribute("role","tablist");
  await expect(nav(page).getByRole("tab")).toHaveCount(4);
  expect(await nav(page).getByRole("tab").allTextContents()).toEqual(expectedNames);
  for(const other of expectedNames){
    const control=tab(page,other),active=other===name;
    await expect(control).toHaveAttribute("aria-selected",String(active));
    await expect(control).toHaveAttribute("tabindex",active?"0":"-1");
    const paneId=await control.getAttribute("aria-controls");
    expect(paneId).toBeTruthy();
    const pane=page.locator("#"+paneId);
    await expect(pane).toHaveAttribute("role","tabpanel");
    await expect(pane).toHaveAttribute("aria-labelledby",await control.getAttribute("id"));
    if(active)await expect(pane).toBeVisible();else await expect(pane).toBeHidden();
  }
}
async function noOverflow(page){
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
}
test("Final UI review — every released launcher entry opens the intended workspace and legacy fragment",async({page})=>{
  test.setTimeout(120000);
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.setViewportSize({width:390,height:844});
  for(const [mode,links] of Object.entries(launcher)){
    const hash=mode.toLowerCase();
    await page.goto(home+"#"+hash);
    const pane=page.locator("#"+hash);
    await expect(pane).toBeVisible();
    expect(await pane.locator('a[href^="Section_"]').evaluateAll(nodes=>nodes.map(n=>n.getAttribute("href")))).toEqual(links);
    for(const href of links)await test.step(mode+" → "+href,async()=>{
      await page.goto(home+"#"+hash);
      await page.locator("#"+hash).locator('a[href="'+href+'"]').click();
      await expect(page).toHaveURL("http://127.0.0.1:4173"+root+href);
      const workspace=[pages[10]+"#f6a-files",pages[11]+"#f6b-files",pages[12]+"#f6c-files",pages[13]+"#f6d-files",pages[13]+"#f6e-export"].includes(href)?"Files":mode==="Learn"?"Study":mode;
      await selected(page,workspace);
      const fragment=href.split("#")[1];
      if(fragment)await expect(page.locator("#"+fragment)).toBeVisible();
      await noOverflow(page);
    });
  }
  expect(errors).toEqual([]);
});
test("Final UI review — contiguous learning path from Section 1 through Section 7 repeatable queries",async({page})=>{
  test.setTimeout(60000);
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.setViewportSize({width:820,height:1180});
  await page.goto(home+"#learn");await page.locator('#learn a[href="'+pages[0]+'"]').click();
  for(const [i,path] of pages.entries())await test.step(path,async()=>{
    await expect(page).toHaveURL("http://127.0.0.1:4173"+root+path);
    await selected(page,"Study");await noOverflow(page);
    if(i+1<pages.length){
      const next=i===0?page.locator('a[href="'+pages[i+1]+'"]'):page.locator('nav.lesson-neighbors a[href="'+pages[i+1]+'"]');
      await expect(next).toBeVisible();await next.click();
    }
  });
  await page.locator('nav.crumb a[href="index.html#learn"]').click();
  await expect(page).toHaveURL("http://127.0.0.1:4173"+home+"#learn");
  await expect(page.locator("#learn .lesson")).toHaveCount(7);expect(errors).toEqual([]);
});
for(const [width,height] of [[320,568],[390,844],[667,375],[820,1180],[1280,900]]){
  test("Final UI review — all fourteen lesson workspaces at "+width+"x"+height,async({page})=>{
    test.setTimeout(120000);
    const errors=[];page.on("pageerror",e=>errors.push(e.message));
    await page.setViewportSize({width,height});
    for(const path of pages)await test.step(path,async()=>{
      const lessonNames=workspaceNames(path);
      await page.goto(root+path);await selected(page,"Study");
      for(const name of lessonNames){
        await tab(page,name).click();await selected(page,name);await noOverflow(page);
        for(const other of lessonNames){
          const box=await tab(page,other).boundingBox();
          expect(box.height,path+" "+other+" height").toBeGreaterThanOrEqual(44);
          expect(box.width,path+" "+other+" width").toBeGreaterThanOrEqual(44);
        }
      }
      await tab(page,lessonNames[3]).focus();await page.keyboard.press("Home");
      await selected(page,"Study");await expect(tab(page,"Study")).toBeFocused();await noOverflow(page);
    });
    expect(errors).toEqual([]);
  });
}
test("Final UI review — already-loaded late-section drafts survive offline view switching",async({page,context})=>{
  test.setTimeout(90000);
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.setViewportSize({width:390,height:844});
  // Exact controls on the nine later lesson pages; full per-lesson suites
  // separately check results, grades, history and byte-pinned downloads.
  const cases=[
    [pages[4],"#f4a-D2",'=IF(B2>=C2,"Ready","Review")'],
    [pages[5],"#f4b-threshold","7"],
    [pages[6],"#f4c-F2","=XLOOKUP(E2,A2:A4,C2:C4)"],
    [pages[7],"#f5a-G2","=SUMIF(B2:B7,F2,D2:D7)"],
    [pages[8],"#f5b-D2","1702"],
    [pages[9],"#f5c-D2","1702"],
    [pages[10],"#f6a-source","Code,Description,Group,Amount\n00123,Edited import draft,Manila,1702.00"],
    [pages[11],"#f6b-source","Code,Description,Group,Units,Amount\n00123,  Edited transform draft  ,Manila,2,1702.00"],
    [pages[12],"#f6c-left-source","Code,Description,Units,Amount\n00123,Edited combination draft,2,1702.00"]
  ];
  for(const [path,selector,value] of cases)await test.step(path,async()=>{
    await page.goto(root+path);await tab(page,"Practice").click();await selected(page,"Practice");
    const editor=page.locator(selector),original=await editor.elementHandle();await editor.fill(value);
    await context.setOffline(true);
    try{
      expect(await page.evaluate(()=>navigator.onLine)).toBe(false);
      for(const name of ["Quiz",workspaceNames(path)[3],"Study","Practice"]){await tab(page,name).click();await selected(page,name);await noOverflow(page);}
      expect(await original.evaluate((n,s)=>n===document.querySelector(s),selector)).toBe(true);
      await expect(editor).toHaveValue(value);
    }finally{await context.setOffline(false);}
  });
  expect(errors).toEqual([]);
});
test("Final UI review — PivotTable workbook disclosure remains keyboard operable",async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto(root+pages[8]+"#f5d2-workbook-title");await selected(page,"Workbooks");
  const disclosure=page.locator("#f5b-workbooks summary");
  const download=page.locator("#f5d2-download");
  await expect(download).toBeEnabled();await download.focus();await expect(download).toBeFocused();
  // Traverse the actual tab order from the preceding workbook command.
  await page.keyboard.press("Tab");await expect(disclosure).toBeFocused();
  const style=await disclosure.evaluate(n=>{
    const s=getComputedStyle(n);
    return {focusVisible:n.matches(":focus-visible"),outlineStyle:s.outlineStyle,outlineWidth:s.outlineWidth,outlineColor:s.outlineColor,outlineOffset:s.outlineOffset};
  });
  console.log("PivotTable workbook disclosure focus",JSON.stringify(style));
  expect(style).toEqual({focusVisible:true,outlineStyle:"solid",outlineWidth:"3px",outlineColor:"rgb(33, 115, 70)",outlineOffset:"2px"});
  await page.keyboard.press("Enter");await expect(page.locator("#f5d2-solution")).toBeVisible();
  await expect(disclosure).toBeFocused();await noOverflow(page);
  await page.keyboard.press("Space");await expect(page.locator("#f5d2-solution")).toBeHidden();
  await expect(disclosure).toBeFocused();await noOverflow(page);
});

test("Integrated Power Query guidance reflects the complete Section 7 path and links to the real export",async({page})=>{
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.setViewportSize({width:320,height:568});
  await page.goto(home+"#roadmap");
  await expect(page.locator("#roadmap")).toContainText("repeatable queries, refresh and typed XLSX output");
  await expect(page.locator("#roadmap")).not.toContainText("query export follow in later phases");
  for(const [path,study] of [[pages[10],"f6a-study"],[pages[11],"f6b-study"]]){
    await page.goto(root+path);
    await selected(page,"Study");
    const reading=page.locator("#"+study);
    await expect(reading).not.toContainText(/refresh (?:follow in later phases|are later topics)/);
    const link=reading.locator('a[href="Section_7_Refresh.html#f6e-export"]');
    await expect(link).toBeVisible();await link.click();
    await expect(page).toHaveURL("http://127.0.0.1:4173"+root+pages[13]+"#f6e-export");
    await selected(page,"Files");
    await expect(page.locator("#f6e-export")).toBeVisible();
    await expect(page.locator("#f6e-download")).toBeDisabled();
    await noOverflow(page);
  }
  expect(errors).toEqual([]);
});
