import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";

const manifest=JSON.parse(readFileSync(new URL("./fixtures/excel-workbook-release-v1.json",import.meta.url),"utf8"));
const read=name=>readFileSync(new URL("../../Office_work/Excel_study/"+name,import.meta.url),"utf8");
const w={};
for(const name of ["formula-syntax.js","excel-curriculum.js","excel-scenarios.js",
  "excel-formula-foundations.js","excel-reference-foundations.js","excel-table-foundations.js",
  "excel-decision-foundations.js","excel-conditional-foundations.js","excel-lookup-foundations.js",
  "excel-summary-foundations.js","excel-pivot-foundations.js","excel-chart-foundations.js",
  "excel-tutorial-workbooks.js","excel-chart-workbooks.js"])
  new Function("window","TextEncoder",read(name))(w,TextEncoder);
const families=[
  ["D2",w.CommonplaceExcelTutorials.createWorkbook],
  ["F1",w.CommonplaceExcelTutorials.createFormulaWorkbook],
  ["F2",w.CommonplaceExcelTutorials.createReferenceWorkbook],
  ["F3",w.CommonplaceExcelTutorials.createTableWorkbook],
  ["F4",w.CommonplaceExcelTutorials.createF4Workbook],
  ["F5D1",w.CommonplaceExcelTutorials.createSummaryWorkbook],
  ["F5D2",w.CommonplaceExcelTutorials.createPivotWorkbook],
  ["F5D3",w.CommonplaceExcelChartWorkbooks.createWorkbook]
];
const hash=bytes=>createHash("sha256").update(bytes).digest("hex");

test("F5D-4 integrated release has exactly 80 pinned practice and solution workbooks",()=>{
  assert.equal(manifest.schema,1);
  assert.equal(manifest.baselineCommit,"a6350cd299cb07c79e04dd6ca21078b0db08ac4c");
  assert.equal(manifest.mime,"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  assert.deepEqual(manifest.scenarios,w.CommonplaceExcelScenarios.list().map(({id,title,version})=>({id,title,version})));
  assert.equal(manifest.scenarios.length,5);
  assert.equal(manifest.files.length,80);
  assert.equal(new Set(manifest.files.map(f=>f.filename)).size,80);
  const seen=new Set();
  let total=0;
  for(const [family,create] of families)for(const scenario of manifest.scenarios)for(const kind of ["practice","solution"]){
    const matches=manifest.files.filter(x=>x.family===family&&x.scenario===scenario.id&&x.version===scenario.version&&x.kind===kind);
    assert.equal(matches.length,1,family+"/"+scenario.id+"/"+kind);
    const pin=matches[0],f=create(scenario.id,scenario.version,kind),again=create(scenario.id,scenario.version,kind);
    assert.equal(pin.filename,"Commonplace-Excel-"+scenario.id+"-v"+scenario.version+(family==="D2"?"":"-"+family)+"-"+kind+".xlsx");
    assert.equal(f.filename,pin.filename);
    assert.equal(f.mime,manifest.mime);
    assert.equal(f.bytes.length,pin.bytes,f.filename);
    assert.equal(hash(f.bytes),pin.sha256,f.filename);
    assert.equal(hash(again.bytes),pin.sha256,"non-deterministic: "+f.filename);
    seen.add(pin.filename);total+=f.bytes.length;
  }
  assert.equal(seen.size,80);
  assert.equal(total,2270330);
});
