import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {unzipSync,strFromU8} from "fflate";
import {XMLParser,XMLValidator} from "fast-xml-parser";
const w={};
const read=name=>readFileSync(new URL("../../Office_work/Excel_study/"+name,import.meta.url),"utf8");
for(const name of ["formula-syntax.js","excel-curriculum.js","excel-scenarios.js","excel-summary-foundations.js","excel-pivot-foundations.js","excel-chart-foundations.js","excel-tutorial-workbooks.js","excel-chart-workbooks.js"])new Function("window","TextEncoder",read(name))(w,TextEncoder);
const W=w.CommonplaceExcelChartWorkbooks,A=w.CommonplaceExcelChartFoundations,S=w.CommonplaceExcelScenarios;
const pins=JSON.parse(readFileSync(new URL("./fixtures/excel-chart-workbook-release-v2.json",import.meta.url),"utf8"));
const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
const parser=new XMLParser({ignoreAttributes:false,attributeNamePrefix:"@",parseTagValue:false});
const list=v=>Array.isArray(v)?v:v==null?[]:[v];

// Narrow independent worksheet-formula interpreter: only the emitted subset,
// not a claim of native Excel calculation or conformance.
function recalc(sheet,source){
  const cell=addr=>{
    if(Object.hasOwn(source,addr))return /^D[2-7]$/.test(addr)?Number(source[addr]):source[addr];
    if(sheet.formulas[addr])return evaluate(sheet.formulas[addr].formula);
    return sheet.rows[Number(addr.slice(1))-1]?.[addr.charCodeAt(0)-65]?.value;
  };
  const range=(a,b)=>Array.from({length:Number(b.slice(1))-Number(a.slice(1))+1},(_,i)=>cell(a[0]+(Number(a.slice(1))+i)));
  const matches=(value,criterion)=>criterion==="<>"?value!==""&&value!=null:value===criterion;
  const sum=a=>a.reduce((x,y)=>x+Number(y),0);
  function evaluate(formula){
    const tokens=formula.match(/"[^"]*"|[A-Z]+\d+|[A-Z]+|\d+|[(),:=>]/g);
    assert.equal(tokens.join(""),formula);
    let at=0;
    const take=t=>assert.equal(tokens[at++],t);
    function atom(){
      const t=tokens[at++];
      if(t.startsWith('"'))return t.slice(1,-1);
      if(/^\d+$/.test(t))return Number(t);
      if(/^[A-Z]+\d+$/.test(t)){
        if(tokens[at]===":"){at++;return range(t,tokens[at++]);}
        return cell(t);
      }
      take("(");const a=[expr()];while(tokens[at]===","){at++;a.push(expr());}take(")");
      if(t==="IF")return a[0]?a[1]:a[2];
      if(t==="SUM")return sum(a[0]);
      if(t==="SUMIF")return sum(a[2].filter((_,i)=>matches(a[0][i],a[1])));
      if(t==="SUMIFS")return sum(a[0].filter((_,i)=>a.slice(1).every((v,j)=>j%2||matches(v[i],a[j+2]))));
      if(t==="COUNTIFS")return a[0].filter((_,i)=>a.every((v,j)=>j%2||matches(v[i],a[j+1]))).length;
      throw Error("Unexpected formula function "+t);
    }
    function expr(){const x=atom();if(tokens[at]==="="){at++;return x===atom();}if(tokens[at]===">"){at++;return x>atom();}return x;}
    const result=expr();assert.equal(at,tokens.length);return result;
  }
  return cell;
}
function semanticCases(W,A,S){
  let count=0;
  for(const s of S.list()){
    const m=W.buildModel(s.id,1,"solution",2),old=W.buildModel(s.id,1,"solution");
    assert.deepEqual(m.sheets[2],old.sheets[2]);
    for(const [i,id] of [[1,"chart-group-amounts"],[3,"chart-ready-report"]]){
      const sheet=m.sheets[i],ex=A.exercise(id,s.id,1,"guided"),labels=[sheet.rows[3][5].value,sheet.rows[4][5].value];
      const cases=[
        ["guided",ex.values],
        ...[
          ["positive", [0,1,1,1,1,1],[11,1,1,1,1,1], [1,1,1,1,1,1]],
          ["zero only second",[1,1,1,1,1,1],[0,0,0,0,0,0],[1,0,0,0,0,0]],
          ["negative only second",[1,1,1,1,1,1],[-100,0,0,0,0,0],[1,0,0,0,0,0]],
          ["negative only first",[0,0,0,0,0,0],[-100,0,0,0,0,0],[1,0,0,0,0,0]],
          ["true positive tie",[0,1,1,1,1,1],[10,10,0,0,0,0],[1,1,0,0,0,0]],
          ["true zero tie",[0,1,1,1,1,1],[0,0,0,0,0,0],[1,1,0,0,0,0]],
          ["true negative tie",[0,1,1,1,1,1],[-10,-10,0,0,0,0],[1,1,0,0,0,0]],
          ["no Ready matches",[0,1,1,1,1,1],[11,1,1,1,1,1],[0,0,0,0,0,0]]
        ].map(([name,groups,amounts,ready])=>{
          const v={...ex.values};for(let j=0;j<6;j++){v["C"+(j+2)]=labels[groups[j]];v["D"+(j+2)]=String(amounts[j]);v["B"+(j+2)]=ready[j]?"Ready":"Pending";}return [name,v];
        })
      ];
      if(i===3)for(const [name,amount] of [["one Ready zero",0],["one Ready negative",-100]]){
        const v={...ex.values};for(let r=2;r<=7;r++)v["B"+r]="Pending";
        const row=name==="one Ready zero"&&s.id==="jp-ph-trade"?5:2;
        v["B"+row]="Ready";v["D"+row]=String(amount);cases.push([name,v]);
      }
      for(const [name,source] of cases){
        const result=recalc(sheet,source),view=A.view(A.config(ex.lesson.goal),A.capture(source));
        const represented=labels.map(label=>view.rows.find(r=>r.label===label));
        const expected=view.insight==="none"?"No matching records":view.insight==="tie"?"Tie for highest":view.rows[Number(view.insight.split(":")[1])].label;
        assert.equal(result("G11"),expected,s.id+"/"+id+"/"+name);
        assert.equal(result("G9"),view.total);assert.equal(result("G10"),view.includedRows.length);
        for(let j=0;j<2;j++){
          assert.equal(result("G"+(4+j)),represented[j]?.value??0);
          assert.equal(result("H"+(4+j)),view.includedRows.filter(r=>source["C"+r]===labels[j]).length);
        }
        if(name==="guided")for(const addr of Object.keys(sheet.formulas))assert.equal(result(addr),sheet.formulas[addr].value);
        count++;
      }
      // Defensive no-record formula check for both sheets. The all-status
      // sheet cannot have zero records within its fixed six-record scope.
      const noRecords={...ex.values};for(let r=2;r<=7;r++){noRecords["C"+r]="";noRecords["B"+r]="Pending";}
      assert.equal(recalc(sheet,noRecords)("G10"),0);assert.equal(recalc(sheet,noRecords)("G11"),"No matching records");count++;
    }
  }
  return count;
}
test("F5D-R1 emitted amount formulas match the chart engine under edits in all five contexts",()=>{
  assert.equal(semanticCases(W,A,S),110);
  assert.throws(()=>W.createWorkbook("jp-ph-trade",1,"solution",3),/release/);
});
test("F5D-R1 ten separately pinned files retain source, blank practice, typed caches and exact chart range",()=>{
  assert.equal(pins.workbookVersion,2);assert.equal(pins.files.length,10);
  assert.equal(new Set(pins.files.map(p=>p.filename)).size,10);
  for(const s of S.list())for(const kind of ["practice","solution"]){
    const p=pins.files.find(p=>p.scenario===s.id&&p.kind===kind),f=W.createWorkbook(s.id,1,kind,2);
    assert.equal(f.filename,p.filename);assert.equal(f.filename,"Commonplace-Excel-"+s.id+"-v1-F5D3-workbook-v2-"+kind+".xlsx");
    assert.equal(f.mime,pins.mime);assert.equal(f.bytes.length,p.bytes);assert.equal(hash(f.bytes),p.sha256);
    assert.equal(hash(W.createWorkbook(s.id,1,kind,2).bytes),p.sha256);
    const model=W.buildModel(s.id,1,kind,2),parts=Object.fromEntries(Object.entries(unzipSync(f.bytes)).map(([k,v])=>[k,strFromU8(v)]));
    for(const [path,xml] of Object.entries(parts))assert.equal(XMLValidator.validate(xml),true,path);
    const done=kind==="solution";assert.equal(Object.keys(parts).filter(p=>p.startsWith("xl/charts/")).length,done?3:0);
    for(const [i,n] of [[1,2],[3,4]]){
      const sheet=model.sheets[i],xml=parts["xl/worksheets/sheet"+n+".xml"],sh=parser.parse(xml).worksheet;
      const cells=Object.fromEntries(list(sh.sheetData.row).flatMap(r=>list(r.c)).map(c=>[c["@r"],c]));
      assert.match(xml,/Zero with 0 included records = no data/);
      assert.match(xml,/Included records/);
      for(const addr of ["G4","G5","G9","G10","G11","H4","H5"]){
        if(!done){assert.equal(cells[addr].f,undefined);assert.equal(cells[addr].v,undefined);assert.equal(cells[addr].is,undefined);continue;}
        const expected=sheet.formulas[addr];assert.equal(cells[addr].f,expected.formula);
        if(addr==="G11"){assert.equal(cells[addr]["@t"],"str");assert.equal(cells[addr].v,expected.value);}
        else{assert.equal(cells[addr]["@t"],undefined);assert.equal(Number(cells[addr].v),expected.value);}
      }
      if(done){const chart=parser.parse(parts["xl/charts/chart"+i+".xml"])["c:chartSpace"]["c:chart"]["c:plotArea"]["c:barChart"]["c:ser"];
        assert.equal(chart["c:cat"]["c:strRef"]["c:f"],"'"+sheet.name+"'!$F$4:$F$5");
        assert.equal(chart["c:val"]["c:numRef"]["c:f"],"'"+sheet.name+"'!$G$4:$G$5");
        assert.deepEqual(list(chart["c:val"]["c:numRef"]["c:numCache"]["c:pt"]).map(p=>Number(p["c:v"])),[sheet.formulas.G4.value,sheet.formulas.G5.value]);}
    }
  }
});
