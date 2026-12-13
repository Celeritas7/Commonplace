import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {unzipSync,strFromU8} from "fflate";
import {XMLParser,XMLValidator} from "fast-xml-parser";
const w={};
for(const name of ["formula-syntax.js","excel-curriculum.js","excel-scenarios.js","excel-transform-foundations.js","excel-query-foundations.js","excel-tutorial-workbooks.js","excel-query-export.js"])
  new Function("window","TextEncoder",readFileSync(new URL("../../Office_work/Excel_study/"+name,import.meta.url),"utf8"))(w,TextEncoder);
const A=w.CommonplaceExcelQueryFoundations,E=w.CommonplaceExcelQueryOutput;
const parser=new XMLParser({ignoreAttributes:false,attributeNamePrefix:"@",parseTagValue:false,trimValues:false});
const archive=file=>Object.fromEntries(Object.entries(unzipSync(file.bytes)).map(([k,v])=>[k,strFromU8(v)]));
const list=v=>v==null?[]:Array.isArray(v)?v:[v];
const cells=sheet=>Object.fromEntries(list(parser.parse(sheet).worksheet.sheetData.row).flatMap(r=>list(r.c)).map(c=>[c["@r"],c]));
const txt=c=>typeof c.is.t==="object"?c.is.t["#text"]??"":c.is.t;
function prepared(mode="guided",id="general-office"){
  const s=A.createSession(id,1,mode),e=s.exercise,q=e.expected;
  assert.equal(s.save(q,e.original).ok,true);assert.equal(s.refresh(e.updated).ok,true);
  return {s,e,q,text:e.updated,state:s.state(e.updated,q)};
}
function workbook(f){return E.createWorkbook(f.state,f.text,f.q,f.e.scenario.id,1,f.e.mode);}
test("F6E exports all ten revised canonical query results as deterministic typed workbooks",()=>{
  for(const context of w.CommonplaceExcelScenarios.list())for(const mode of ["guided","independent"]){
    const f=prepared(mode,context.id),out=workbook(f),zip=archive(out);
    assert.equal(out.filename,"Commonplace-Excel-"+context.id+"-v1-F6E-"+mode+"-query-output.xlsx");
    assert.equal(out.mime,"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    assert.deepEqual(out.bytes,workbook(f).bytes);
    assert.equal(out.rowCount,4);assert.equal(out.columnCount,3);
    assert.equal(Object.keys(zip).length,7);
    for(const xml of Object.values(zip))assert.equal(XMLValidator.validate(xml),true);
    assert.match(zip["xl/workbook.xml"],/name="Query result"/);
    assert.match(zip["xl/workbook.xml"],/name="Read me"/);
    assert.match(zip["xl/_rels/workbook.xml.rels"],/Target="worksheets\/sheet1.xml"/);
    assert.ok(!Object.keys(zip).some(k=>/connections|externalLinks|vbaProject|queryTable/i.test(k)));
    assert.ok(!Object.values(zip).some(xml=>/<f(?:\s|>)/.test(xml)));
    const c=cells(zip["xl/worksheets/sheet1.xml"]);
    assert.deepEqual(["A1","B1","C1"].map(k=>txt(c[k])),["Code","Description","Amount"]);
    for(const [i,row] of f.state.last.rows.entries()){
      assert.equal(c["A"+(i+2)]["@t"],"inlineStr");assert.equal(txt(c["A"+(i+2)]),row[0]);
      assert.equal(txt(c["B"+(i+2)]),row[1]);
      const amount=c["C"+(i+2)];assert.equal(amount["@t"],undefined);
      if(row[2]===null)assert.equal(amount.v,undefined);else assert.equal(Number(amount.v),row[2]);
    }
    assert.ok(!zip["xl/worksheets/sheet1.xml"].includes("Source row"));
    assert.ok(!zip["xl/worksheets/sheet2.xml"].includes("not a number"));
    assert.ok(E.grade(f.state,f.text,f.q,context.id,1,mode,f.state.last,"new-export").passed);
  }
});
test("F6E blocks no result, stale source, failed refresh, unsaved draft and forged rows",()=>{
  const f=prepared(),{s,e,q}=f;
  const empty=A.createSession(e.scenario.id,1,e.mode);
  assert.throws(()=>workbook({...f,state:empty.state(e.original,q),text:e.original}),/Create a query/);
  assert.throws(()=>workbook({...f,state:s.state(e.original,q),text:e.original}),/out of date/);
  s.refresh(e.missing);assert.throws(()=>workbook({...f,state:s.state(e.missing,q),text:e.missing}),/out of date/);
  s.refresh(e.updated);
  const changed=A.recipe(q.delimiter,{...q.options,projection:"all"});
  assert.throws(()=>workbook({...f,q:changed,state:s.state(e.updated,changed)}),/Draft instructions differ/);
  const forged=JSON.parse(JSON.stringify(s.state(e.updated,q)));forged.last.rows[0][0]="FORGED";
  assert.throws(()=>workbook({...f,state:forged}),/no longer matches/);
  assert.throws(()=>E.createWorkbook(s.state(e.updated,q),e.original,q,e.scenario.id,1,e.mode),/no longer matches/);
  assert.equal(E.grade(s.state(e.updated,q),e.updated,q,e.scenario.id,1,e.mode,f.state.last,"new-export").score,2);
});
test("F6E exports literal formula-like text, leading zeros, XML punctuation, null and zero safely",()=>{
  const f=prepared(),q=A.recipe(",",{trim:false,removeBlank:false,units:"whole",amount:"decimal",group:null,projection:"all"});
  const text='Code,Description,Group,Units,Amount\n00001,"=HYPERLINK(""https://example.invalid"")",A,0,\n00002,"+<tag>& _x0041_\rline",A,,0\n00003,"@literal",,2,-3.5';
  assert.equal(f.s.save(q,text).ok,true);
  const file=workbook({...f,q,text,state:f.s.state(text,q)}),zip=archive(file),xml=zip["xl/worksheets/sheet1.xml"],c=cells(xml);
  assert.equal(XMLValidator.validate(xml),true);
  assert.equal(txt(c.A2),"00001");assert.equal(txt(c.B2),'=HYPERLINK("https://example.invalid")');
  assert.equal(c.B2["@t"],"inlineStr");assert.equal(c.D2.v,"0");assert.equal(c.E2.v,undefined);
  assert.equal(c.D3.v,undefined);assert.equal(c.E3.v,"0");
  assert.match(xml,/\+&lt;tag&gt;&amp; _x005F_x0041__x000D_line/);
  assert.equal(c.C4["@t"],"inlineStr");assert.equal(txt(c.C4),"");
  assert.equal(c.E4.v,"-3.5");assert.ok(!/<f(?:\s|>)/.test(xml));
  assert.ok(!zip["xl/worksheets/sheet2.xml"].includes("HYPERLINK"));
});
test("F6E zero-row results remain valid and unrepresentable text is rejected explicitly",()=>{
  const f=prepared(),q=A.recipe(",",{...f.q.options,group:"not present"});
  assert.equal(f.s.save(q,f.e.original).ok,true);
  let file=workbook({...f,q,text:f.e.original,state:f.s.state(f.e.original,q)});
  assert.equal(file.rowCount,0);assert.equal(Object.keys(cells(archive(file)["xl/worksheets/sheet1.xml"])).length,3);
  const all=A.recipe(",",{...f.q.options,group:null});
  const text="Code,Description,Group,Units,Amount\n001,invalid\ufffe,A,1,2";
  assert.equal(f.s.save(all,text).ok,true);
  assert.throws(()=>workbook({...f,q:all,text,state:f.s.state(text,all)}),/cannot be represented safely/);
});
test("F6E grading keeps export evidence separate from F6D and requires a current actual request",()=>{
  const f=prepared(),grade=(state,receipt,answer)=>E.grade(state,f.text,f.q,f.e.scenario.id,1,f.e.mode,receipt,answer);
  assert.equal(grade(f.state,null,"new-export").score,2);
  assert.equal(grade(f.state,f.state.last,"live").score,2);
  assert.equal(grade(f.state,f.state.last,"new-export").score,3);
  f.s.refresh(f.text);assert.equal(grade(f.s.state(f.text,f.q),f.state.last,"new-export").score,2);
  assert.equal(f.s.grade(f.text,f.q,"1").maxScore,6);
});
