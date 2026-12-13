import {test,expect} from "@playwright/test";
import {readFile} from "node:fs/promises";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";

const release=JSON.parse(readFileSync(new URL("../fixtures/excel-workbook-release-v1.json",import.meta.url),"utf8"));
const root="/Office_work/Excel_study/";
const routes=[
  {family:"F5D1",link:"Open Section 6 summary files",path:"Section_6_Study.html",prefix:"f5d1",lesson:"f5a"},
  {family:"F5D2",link:"Open Section 6 PivotTable files",path:"Section_6_PivotTables.html",prefix:"f5d2",lesson:"f5b"},
  {family:"F5D3",link:"Open Section 6 chart files",path:"Section_6_Charts.html",prefix:"f5d3",lesson:"f5c"}
];
const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
for(const route of routes)test("F5D-4 "+route.family+" downloads all ten released files after the page is loaded and network is disabled",async({page})=>{
  test.setTimeout(60000);
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.setViewportSize({width:390,height:850});
  await page.route("**/*",r=>r.request().url().startsWith("http://127.0.0.1:4173/")?r.continue():r.abort());
  await page.goto(root+"index.html#workbooks");
  await expect(page.locator("#workbooks .task")).toHaveCount(8);
  await page.getByRole("link",{name:route.link,exact:true}).click();
  await expect(page).toHaveURL("http://127.0.0.1:4173"+root+route.path+"#"+route.prefix+"-workbook-title");
  const context=page.locator("#"+route.prefix+"-workbook-context");
  const select=page.locator("#"+route.lesson+"-scenario");
  await expect(context).toHaveText("Japan–Philippines second-hand trading");
  await expect(select.locator("option")).toHaveCount(5);
  if(route.family==="F5D3")await page.locator("#f5d3-version").selectOption("1");
  // This is an already-loaded-page offline check, not an offline cold launch.
  // Keep the real browser context; do not clear storage or fake a download.
  await page.context().setOffline(true);
  try{
    expect(await page.evaluate(()=>navigator.onLine)).toBe(false);
    await page.getByText("After practice: review the solutions",{exact:true}).click();
    for(const scenario of release.scenarios){
      await select.selectOption(scenario.id);
      await expect(context).toHaveText(scenario.title);
      for(const kind of ["practice","solution"]){
        const pin=release.files.find(f=>f.family===route.family&&f.scenario===scenario.id&&f.kind===kind);
        expect(pin).toBeDefined();
        const id=route.prefix+(kind==="practice"?"-download":"-solution");
        const pending=page.waitForEvent("download");
        await page.locator("#"+id).click();
        const file=await pending;
        expect(file.suggestedFilename()).toBe(pin.filename);
        const bytes=await readFile(await file.path());
        expect(bytes.length).toBe(pin.bytes);
        expect(hash(bytes),pin.filename).toBe(pin.sha256);
      }
    }
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await expect(page.locator("#"+route.lesson+"-history > li")).toHaveCount(0);
    expect(errors).toEqual([]);
  }finally{
    await page.context().setOffline(false);
  }
  await page.getByRole("link",{name:"Back to Excel workbooks",exact:true}).click();
  await expect(page).toHaveURL(/index\.html#workbooks$/);
});
