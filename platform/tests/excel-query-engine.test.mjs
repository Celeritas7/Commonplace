import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const w={};
for(const name of ["formula-syntax.js","excel-curriculum.js","excel-scenarios.js","excel-transform-foundations.js","excel-query-foundations.js"])
  new Function("window",readFileSync(new URL("../../Office_work/Excel_study/"+name,import.meta.url),"utf8"))(w);
const A=w.CommonplaceExcelQueryFoundations,clone=x=>JSON.parse(JSON.stringify(x));
const fixture=(mode="guided",id="general-office")=>A.createSession(id,1,mode);
test("F6D: all ten canonical exercises use the same saved instructions across refresh and recovery",()=>{
  const ids=new Set();
  for(const scenario of w.CommonplaceExcelScenarios.list())for(const mode of ["guided","independent"]){
    const s=fixture(mode,scenario.id),e=s.exercise,q=e.expected;
    ids.add(e.dataset.id);
    assert.equal(s.save(q,e.original).ok,true);
    const initial=s.state(e.original,q);
    assert.equal(initial.last.rowCount,3);
    assert.deepEqual(initial.last.columns,["Code","Description","Amount"]);
    assert.match(initial.last.rows[0][0],/^0\d{4}$/);
    assert.equal(s.state(e.updated,q).fresh,false);
    assert.equal(s.refresh(e.updated).ok,true);
    const updated=s.state(e.updated,q);
    assert.equal(updated.last.rowCount,4);assert.equal(updated.rowDelta,1);
    assert.equal(updated.original,initial.original);assert.deepEqual(updated.saved,initial.saved);
    for(const text of [e.missing,e.invalid]){
      const before=s.state(e.updated,q).last;
      assert.equal(s.refresh(text).ok,false);
      const failed=s.state(text,q);
      assert.equal(failed.last,before);assert.equal(failed.original,initial.original);assert.equal(failed.fresh,false);
      assert.equal(s.refresh(e.updated).ok,true);
    }
    assert.equal(s.grade(e.updated,q,"1").passed,true);
    assert.equal(s.grade(e.updated,q,"0").score,5);
  }
  assert.equal(ids.size,10);
});
test("F6D: stale draft cannot silently change saved recipe or earn full marks",()=>{
  const s=fixture(),e=s.exercise,q=e.expected;
  const draft=A.recipe(e.delimiter,{...q.options,projection:"all"});
  s.save(q,e.original);s.refresh(e.updated);
  assert.equal(s.state(e.updated,draft).unsaved,true);
  assert.equal(s.state(e.updated,draft).last.columnCount,3);
  assert.equal(s.grade(e.updated,draft,"1").criteria[0].passed,false);
  assert.equal(s.refresh(e.updated).ok,true);assert.equal(s.state(e.updated,draft).last.columnCount,3);
  assert.equal(s.save(draft,e.missing).ok,false);
  assert.deepEqual(s.state(e.missing,draft).saved,q);
  assert.equal(s.state(e.missing,draft).last.columnCount,3);
});
test("F6D: ordered recipe is validated and detached, no silent reorder or version fallback",()=>{
  const e=fixture().exercise,q=clone(e.expected);
  q.steps.reverse();assert.throws(()=>A.run(q,e.original),/order/);
  const unknown=clone(e.expected);unknown.runtime.version=2;
  assert.throws(()=>A.run(unknown,e.original),/version-1/);
  const editable=clone(e.expected),s=fixture();s.save(editable,e.original);
  editable.options.amount="text";editable.steps[2].types[4].type="text";
  assert.equal(s.state(e.original,e.expected).saved.options.amount,"decimal");
  assert.throws(()=>{s.state(e.original,e.expected).last.rows[0][0]="changed";},TypeError);
});
test("F6D: schema changes and incompatible numbers fail, including filtered-out records",()=>{
  const e=fixture().exercise;
  assert.throws(()=>A.run(e.expected,e.missing),/Missing columns: Amount/);
  assert.throws(()=>A.run(e.expected,e.invalid),/column Amount/);
  assert.throws(()=>A.run(e.expected,"Code,Description,Group,Units,Amount,Extra\n001,x,a,1,2,x"),/Unexpected columns: Extra/);
  const reordered="Amount,Units,Group,Description,Code\n2.50,1,"+e.group+",item,001";
  assert.deepEqual(A.run(e.expected,reordered).rows,[["001","item",2.5]]);
});
test("F6D: refresh before creation, fabricated comparison, or skipping failure checks do not pass",()=>{
  const s=fixture(),e=s.exercise;
  assert.equal(s.refresh(e.updated).ok,false);
  s.save(e.expected,e.original);s.refresh(e.updated);
  assert.equal(s.grade(e.updated,e.expected,"1").score,4);
  s.refresh(e.missing);
  assert.equal(s.grade(e.updated,e.expected,"1").criteria[2].passed,false);
  s.refresh(e.updated);
  assert.equal(s.grade(e.updated,e.expected,"1").score,5);
  s.save(e.expected,e.updated);
  assert.equal(s.grade(e.updated,e.expected,"1").passed,false);
});
