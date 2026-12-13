import {test,expect} from "@playwright/test";
import {readFile} from "node:fs/promises";
import {unzipSync,strFromU8} from "fflate";
const root="/Office_work/Excel_study/";
async function download(page,id){
  const pending=page.waitForEvent("download");await page.locator("#"+id).click();
  const f=await pending,parts=unzipSync(new Uint8Array(await readFile(await f.path())));
  return {name:f.suggestedFilename(),xml:Object.fromEntries(Object.entries(parts).map(([p,v])=>[p,strFromU8(v)]))};
}
test("F5D-3 native chart files download from launcher without changing the current report",async({page})=>{
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.setViewportSize({width:390,height:850});
  await page.route("**/*",r=>r.request().url().startsWith("http://127.0.0.1:4173/")?r.continue():r.abort());
  await page.goto(root+"index.html#workbooks");
  await page.getByRole("link",{name:"Open Section 6 chart files"}).click();
  await expect(page).toHaveURL(/Section_6_Charts\.html#f5d3-workbook-title$/);
  await expect(page.locator("#f5d3-workbook-context")).toHaveText("Japan–Philippines second-hand trading");
  await page.getByRole("link",{name:"Change example",exact:true}).click();
  await page.locator("#f5c-scenario").selectOption("ph-customer-quote");
  await expect(page.locator("#f5d3-workbook-units")).toHaveText("Group chart: PHP · Status chart: records · Ready report: PHP");
  await page.getByRole("tab",{name:"Practice",exact:true}).click();
  await page.locator("#f5c-independent").click();
  await page.locator("#f5c-D2").fill("999999");
  for(const [k,v] of Object.entries({type:"column",category:"group",measure:"sum-amount",filter:"all"}))
    await page.locator("#f5c-"+k).selectOption(v);
  await page.locator("#f5c-build").click();
  const before=await page.locator("#f5c-total").textContent();
  await page.getByRole("tab",{name:"Workbooks",exact:true}).click();
  await expect(page.locator("#f5d3-version")).toHaveValue("2");
  await page.locator("#f5d3-version").selectOption("1");
  const p=await download(page,"f5d3-download");
  expect(p.name).toBe("Commonplace-Excel-ph-customer-quote-v1-F5D3-practice.xlsx");
  expect(Object.keys(p.xml).some(k=>k.startsWith("xl/charts/")||k.startsWith("xl/drawings/"))).toBe(false);
  expect(Object.values(p.xml).join("")).not.toContain("<f>");
  expect(p.xml["xl/worksheets/sheet2.xml"]).not.toContain("999999");
  await page.getByText("After practice: review the solutions",{exact:true}).click();
  const s=await download(page,"f5d3-solution");
  expect(s.name).toBe("Commonplace-Excel-ph-customer-quote-v1-F5D3-solution.xlsx");
  expect(s.xml["xl/charts/chart1.xml"]).toContain('<c:barDir val="col"/>');
  expect(s.xml["xl/charts/chart2.xml"]).toContain('<c:barDir val="bar"/>');
  expect(s.xml["xl/charts/chart3.xml"]).toContain("Ready only");
  expect(s.xml["xl/worksheets/sheet2.xml"]).toContain("<f>SUM(G4:G5)</f><v>11600</v>");
  expect(s.xml["xl/worksheets/sheet3.xml"]).toContain("<f>SUM(G4:G6)</f><v>6</v>");
  expect(s.xml["xl/worksheets/sheet4.xml"]).toContain("<f>SUM(G4:G5)</f><v>7000</v>");
  await page.getByRole("tab",{name:"Practice",exact:true}).click();
  await expect(page.locator("#f5c-D2")).toHaveValue("999999");
  await expect(page.locator("#f5c-total")).toHaveText(before);
  await expect(page.locator("#f5c-independent")).toHaveAttribute("aria-pressed","true");
  await expect(page.locator("#f5c-history > li")).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.getByRole("tab",{name:"Workbooks",exact:true}).click();
  await page.getByRole("link",{name:"Back to Excel workbooks"}).click();
  await expect(page).toHaveURL(/index\.html#workbooks$/);
  expect(errors).toEqual([]);
});

test("F5D-R1 default corrected files download offline in all five contexts without changing drafts",async({page})=>{
  test.setTimeout(60000);
  const {createHash}=await import("node:crypto");
  const {files:pins}=JSON.parse(await readFile(new URL("../fixtures/excel-chart-workbook-release-v2.json",import.meta.url),"utf8"));
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.setViewportSize({width:390,height:850});
  await page.route("**/*",r=>r.request().url().startsWith("http://127.0.0.1:4173/")?r.continue():r.abort());
  await page.goto(root+"Section_6_Charts.html");
  await page.getByRole("tab",{name:"Workbooks",exact:true}).click();
  await expect(page.locator("#f5d3-version")).toHaveValue("2");
  await page.getByText("After practice: review the solutions",{exact:true}).click();
  await page.context().setOffline(true);
  try{
    for(const id of [...new Set(pins.map(p=>p.scenario))]){
      await page.locator("#f5c-scenario").selectOption(id);
      await page.getByRole("tab",{name:"Practice",exact:true}).click();
      await page.locator("#f5c-independent").click();
      await page.locator("#f5c-D2").fill("999999");
      await page.getByRole("tab",{name:"Workbooks",exact:true}).click();
      for(const p of pins.filter(p=>p.scenario===id)){
        const pending=page.waitForEvent("download");
        await page.locator(p.kind==="practice"?"#f5d3-download":"#f5d3-solution").click();
        const file=await pending,bytes=await readFile(await file.path());
        expect(file.suggestedFilename()).toBe(p.filename);expect(bytes.length).toBe(p.bytes);
        expect(createHash("sha256").update(bytes).digest("hex")).toBe(p.sha256);
        const parts=unzipSync(bytes);
        expect(strFromU8(parts["xl/worksheets/sheet2.xml"])).not.toContain("999999");
      }
      await expect(page.locator("#f5c-D2")).toHaveValue("999999");
      await expect(page.locator("#f5c-history > li")).toHaveCount(0);
      await expect(page.locator("#f5c-independent")).toHaveAttribute("aria-pressed","true");
    }
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    expect(errors).toEqual([]);
  }finally{await page.context().setOffline(false);}
});
