import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
const w={};
for(const name of ["formula-syntax.js","excel-curriculum.js","excel-scenarios.js","excel-import-foundations.js","excel-transform-foundations.js","excel-combine-foundations.js","excel-query-foundations.js","excel-tutorial-workbooks.js","excel-query-export.js"]) new Function("window",readFileSync(new URL("../../Office_work/Excel_study/"+name,import.meta.url),"utf8"))(w);
const decode=bytes=>new TextDecoder().decode(bytes);
const pins=JSON.parse(readFileSync(new URL("./fixtures/excel-query-output-release-v1.json",import.meta.url),"utf8"));

const A=w.CommonplaceExcelImportFoundations,B=w.CommonplaceExcelTransformFoundations,
  C=w.CommonplaceExcelCombineFoundations,Q=w.CommonplaceExcelQueryFoundations,E=w.CommonplaceExcelQueryOutput;
const codes={"general-office":100,"jp-ph-trade":200,"ph-customer-quote":300,"mechanical-engineering":400,"monthly-expenses":500};
const amounts={
  "general-office":[12.5,8,16.75],"jp-ph-trade":[1800.5,1600,2500.75],
  "ph-customer-quote":[1800.5,950,2200.75],"mechanical-engineering":[24.5,14,12.75],
  "monthly-expenses":[50000.5,12000,6500.75]
};
const settings=ex=>({delimiter:ex.delimiter,headers:true});
const clone=x=>JSON.parse(JSON.stringify(x));
const goal=ex=>{
  const g=clone(ex.lesson.goal);
  return {trimColumns:g.trimColumns,removeBlankRows:g.removeBlankRows,types:g.types,
    filter:g.filter==="first-group"?{column:"Group",value:ex.targetGroup}:null,keepColumns:g.keepColumns};
};
const pass=(grade,score)=>assert.deepEqual([grade.score,grade.maxScore,grade.passed],[score,score,true]);
function verifyCase(id,mode){
  const independent=mode==="independent",base=codes[id]+(independent?1000:0),code=n=>String(base+n).padStart(5,"0");
  const ex=A.exercise("preview-delimited-data",id,1,mode),opt=settings(ex),preview=A.preview(ex.source,opt);
  assert.equal(preview.rowCount,6);assert.equal(preview.columnCount,4);
  assert.deepEqual(preview.rows.map(r=>r[0]),[1,2,3,4,5,6].map(code));
  assert.deepEqual(preview,B.capture(ex.source,opt));assert.deepEqual(preview,C.capture(ex.source,opt));
  assert.equal(decode(A.sourceFile(ex).bytes),ex.source);
  pass(A.grade(ex,preview,ex.source,opt),4);
  const wrong=ex.source.replace(code(1),code(9));
  assert.equal(A.grade(ex,preview,wrong,opt).passed,false);
  let shape;
  for(const lesson of B.list()){
    const b=B.exercise(lesson.id,id,1,mode),o=settings(b),input=A.preview(b.source,o),cfg=goal(b);
    assert.deepEqual(input,B.capture(b.source,o));assert.deepEqual(input,C.capture(b.source,o));
    assert.equal(decode(B.sourceFile(b).bytes),b.source);
    const result=B.transform(input,cfg);
    pass(B.grade(b,result,b.source,o,cfg),5);
    assert.equal(B.grade(b,result,b.source.replace(code(1),code(9)),o,cfg).passed,false);
    if(lesson.id==="convert-imported-types"){
      assert.deepEqual(result.sourceRows,[2,3,5,6,7,8]);
      assert.equal(result.rows[2][3],null);assert.equal(result.rows[2][4],null);
      assert.equal(result.rows[3][3],0);assert.equal(result.rows[3][4],0);
    }
    if(lesson.id==="shape-imported-table")shape={b,result,input};
  }
  assert.ok(shape);
  let leftMerge;
  for(const lesson of C.list()){
    const c=C.exercise(lesson.id,id,1,mode),cfg=clone(c.lesson.goal.config);
    const current=Object.fromEntries(["left","right"].map(side=>[side,{text:c.sources[side].source,settings:settings(c.sources[side])}]));
    const [left,right]=["left","right"].map(side=>{
      const source=current[side],parsed=A.preview(source.text,source.settings);
      assert.deepEqual(parsed,C.capture(source.text,source.settings));
      assert.equal(decode(C.sourceFile(c,side).bytes),source.text);
      return parsed;
    });
    const result=C.combine(left,right,cfg);pass(C.grade(c,result,current,cfg),4);
    if(lesson.id==="append-imported-tables"){
      assert.deepEqual(result.columns,["Code","Description","Units","Amount","Note"]);
      const rows=[...left.rows.map(r=>[...r,null]),...right.rows.map(r=>[r[1],r[0],r[3],null,r[2]])];
      assert.deepEqual(result.rows,rows);assert.deepEqual(result.rows[3],result.rows[4]);
      assert.equal(result.rows[1][3],"");assert.equal(result.rows[2][3],"0.00");assert.equal(result.rows[3][3],null);
    }else if(lesson.id==="merge-left-outer"){
      assert.equal(result.rowCount,8);assert.deepEqual(result.diagnostics.leftMatchCounts,[2,1,1,0,2,0]);
      assert.deepEqual(result.provenance,[{leftRow:2,rightRow:2},{leftRow:2,rightRow:4},{leftRow:3,rightRow:3},{leftRow:4,rightRow:5},
        {leftRow:5,rightRow:null},{leftRow:6,rightRow:2},{leftRow:6,rightRow:4},{leftRow:7,rightRow:null}]);
      assert.deepEqual(result.rows[4].slice(4),[null,null]);assert.deepEqual(result.rows[7].slice(4),[null,null]);leftMerge=result;
    }else{
      assert.equal(result.rowCount,6);
      assert.deepEqual(result.rows,leftMerge.rows.filter((_,i)=>leftMerge.provenance[i].rightRow!==null));
    }
    const altered=clone(current);altered.left.text=altered.left.text.replace(code(1),code(9));
    assert.equal(C.grade(c,result,altered,cfg).passed,false);
  }
  const s=Q.createSession(id,1,mode),q=s.exercise,recipe=q.expected;
  assert.equal(q.original,shape.b.source.replace(/\r\n/g,"\n"));
  assert.deepEqual(A.preview(q.original,settings(q)).rows,shape.input.rows);
  assert.equal(s.save(recipe,q.original).ok,true);
  const original=s.state(q.original,recipe);
  assert.deepEqual(original.last.rows,shape.result.rows);
  assert.deepEqual(original.last.sourceRows,[2,5,7]);
  const [first,third,fifth]=amounts[id];
  assert.deepEqual(original.last.rows.map(r=>[r[0],r[2]]),[[code(1),independent?third:first],[code(3),null],[code(5),independent?first:fifth]]);
  assert.equal(E.readiness(s.state(q.updated,recipe)).ready,false);
  assert.equal(s.refresh(q.updated).ok,true);
  const current=s.state(q.updated,recipe);
  assert.equal(current.last.rowCount,4);assert.deepEqual(current.last.sourceRows,[2,5,7,9]);
  assert.deepEqual(current.last.rows.slice(0,3),original.last.rows);
  assert.deepEqual([current.last.rows[3][0],current.last.rows[3][2]],[code(91),independent?275.25:125.5]);
  for(const bad of [q.missing,q.invalid]){
    const last=s.state(q.updated,recipe).last;
    assert.equal(s.refresh(bad).ok,false);
    const failed=s.state(bad,recipe);assert.equal(failed.last,last);assert.equal(E.readiness(failed).ready,false);
    assert.equal(s.refresh(q.updated).ok,true);
  }
  const ready=s.state(q.updated,recipe);
  pass(s.grade(q.updated,recipe,"1"),6);
  const workbook=E.createWorkbook(ready,q.updated,recipe,id,1,mode);
  assert.equal(workbook.rowCount,4);assert.equal(workbook.columnCount,3);
  pass(E.grade(ready,q.updated,recipe,id,1,mode,ready.last,"new-export"),3);
  assert.equal(E.grade(ready,q.updated,recipe,id,1,mode,null,"new-export").passed,false);
  assert.equal(s.refresh(q.updated).ok,true);
  assert.equal(E.grade(s.state(q.updated,recipe),q.updated,recipe,id,1,mode,ready.last,"new-export").passed,false);
  pass(s.grade(q.updated,recipe,"1"),6);
  return workbook;
}

const expectedNames=w.CommonplaceExcelScenarios.list().flatMap(s=>["guided","independent"].map(mode=>"Commonplace-Excel-"+s.id+"-v1-F6E-"+mode+"-query-output.xlsx")).sort();
for(const scenario of w.CommonplaceExcelScenarios.list())for(const mode of ["guided","independent"]){
  test("Integrated Power Query release contracts — "+scenario.id+" / "+mode,()=>{
    const file=verifyCase(scenario.id,mode),pin=pins.files[file.filename];
    assert.ok(pin,"exact pinned output");
    assert.equal(file.bytes.length,pin.bytes);assert.equal(createHash("sha256").update(file.bytes).digest("hex"),pin.sha256);
  });
}
test("All ten canonical query output snapshots covered",()=>assert.deepEqual(Object.keys(pins.files).sort(),expectedNames));
