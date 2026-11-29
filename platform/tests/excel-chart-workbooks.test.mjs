import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {posix} from "node:path";
import {unzipSync,strFromU8} from "fflate";
import {XMLParser,XMLValidator} from "fast-xml-parser";
const w={};
const read=name=>readFileSync(new URL("../../Office_work/Excel_study/"+name,import.meta.url),"utf8");
for(const name of ["formula-syntax.js","excel-curriculum.js","excel-scenarios.js","excel-summary-foundations.js","excel-pivot-foundations.js","excel-chart-foundations.js","excel-tutorial-workbooks.js","excel-chart-workbooks.js"])new Function("window","TextEncoder",read(name))(w,TextEncoder);
const W=w.CommonplaceExcelChartWorkbooks,S=w.CommonplaceExcelScenarios,A=w.CommonplaceExcelChartFoundations;
const parser=new XMLParser({ignoreAttributes:false,attributeNamePrefix:"@",parseTagValue:false});
const list=v=>v==null?[]:Array.isArray(v)?v:[v];
const parse=s=>parser.parse(s);
const archive=f=>Object.fromEntries(Object.entries(unzipSync(f.bytes)).map(([k,v])=>[k,strFromU8(v)]));
const cells=sheet=>Object.fromEntries(list(sheet.sheetData.row).flatMap(row=>list(row.c)).map(c=>[c["@r"],c]));
const txt=c=>typeof c.is.t==="object"?c.is.t["#text"]:c.is.t;
const num=c=>{assert.equal(c["@t"],undefined);assert.notEqual(c.v,undefined);return Number(c.v);};
const blank=c=>assert.ok(c===undefined||c.v===undefined&&c.is===undefined&&c.f===undefined);
const hash=v=>createHash("sha256").update(v).digest("hex");
const ids=["chart-group-amounts","chart-status-counts","chart-ready-report"];
const sheetNames=["Read me","01 Group chart","02 Status chart","03 Ready report"];
// Baseline from merged F5D-2 main a8bf0c4b2127dce00fd99a76a5f09ab7f9631cc3.
// Previous 60 outputs are pinned by the existing F5D-1/F5D-2 tests.
const releasedPivots={
  "Commonplace-Excel-general-office-v1-F5D2-practice.xlsx": "3e0e624ec9ff417846200d726be3d18eae25dc77eb95cac21bd6297a465d2ec5",
  "Commonplace-Excel-general-office-v1-F5D2-solution.xlsx": "bd022f15219daccf1bb2c431eaef14310563b5eaf356943912e90db178c97979",
  "Commonplace-Excel-jp-ph-trade-v1-F5D2-practice.xlsx": "7d6b8dbe7e24a97f149d4aea20a8a96195544dadc7197462595fbfb5204c9c67",
  "Commonplace-Excel-jp-ph-trade-v1-F5D2-solution.xlsx": "5df5d1e14b765858cb54bb931a265e681191229fbc8e00e61138fdd80839cf11",
  "Commonplace-Excel-ph-customer-quote-v1-F5D2-practice.xlsx": "02d7c1fb6fe0e8b797679b603aa2138e256a990611a1421456c97430c16f8ff9",
  "Commonplace-Excel-ph-customer-quote-v1-F5D2-solution.xlsx": "28d5822564c156d4039342fa9ac991b4b09180a8b5b8eeab94e237f7fd8d0d9d",
  "Commonplace-Excel-mechanical-engineering-v1-F5D2-practice.xlsx": "025a813fe411bbd6064fc411029602d0f4bdbaf8e65133e3da30d3a5561db09b",
  "Commonplace-Excel-mechanical-engineering-v1-F5D2-solution.xlsx": "3b6b9c569e964d6e9817c06acd2e884d6bded2eb03d0a4189c1d57e893fe8926",
  "Commonplace-Excel-monthly-expenses-v1-F5D2-practice.xlsx": "2241f73aa406e37012690b413034b6b05926e7a7732f26aec0d00a45d6c08c73",
  "Commonplace-Excel-monthly-expenses-v1-F5D2-solution.xlsx": "b0bcc988640bb939bad25743fd17f3c296cd693e6ecde748badcaa41a7d80ceb"
};
const guided={
  "f5c-chart-group-amounts-general-office-guided": "7840c57b794476db3b56d6789e68cb1e9b6742b9dedc8d256abc9c9ab00be1db",
  "f5c-chart-status-counts-general-office-guided": "7840c57b794476db3b56d6789e68cb1e9b6742b9dedc8d256abc9c9ab00be1db",
  "f5c-chart-ready-report-general-office-guided": "7840c57b794476db3b56d6789e68cb1e9b6742b9dedc8d256abc9c9ab00be1db",
  "f5c-chart-group-amounts-jp-ph-trade-guided": "f061890442be0af724115a4630d2591a1875e40766d337662e8831112f2c2c34",
  "f5c-chart-status-counts-jp-ph-trade-guided": "f061890442be0af724115a4630d2591a1875e40766d337662e8831112f2c2c34",
  "f5c-chart-ready-report-jp-ph-trade-guided": "f061890442be0af724115a4630d2591a1875e40766d337662e8831112f2c2c34",
  "f5c-chart-group-amounts-ph-customer-quote-guided": "e0df723bddae76f711050ef512e8f2341659f172dde655d5a484a1e6d5e243e3",
  "f5c-chart-status-counts-ph-customer-quote-guided": "e0df723bddae76f711050ef512e8f2341659f172dde655d5a484a1e6d5e243e3",
  "f5c-chart-ready-report-ph-customer-quote-guided": "e0df723bddae76f711050ef512e8f2341659f172dde655d5a484a1e6d5e243e3",
  "f5c-chart-group-amounts-mechanical-engineering-guided": "fa95f3d0e351e2840810d21d69bc8f0e216d48706131c20aa2537bbb74da6629",
  "f5c-chart-status-counts-mechanical-engineering-guided": "fa95f3d0e351e2840810d21d69bc8f0e216d48706131c20aa2537bbb74da6629",
  "f5c-chart-ready-report-mechanical-engineering-guided": "fa95f3d0e351e2840810d21d69bc8f0e216d48706131c20aa2537bbb74da6629",
  "f5c-chart-group-amounts-monthly-expenses-guided": "886dd16343763072ca475e49344b3f3f7158c8005ded8ff3667f8dd91a1dab59",
  "f5c-chart-status-counts-monthly-expenses-guided": "886dd16343763072ca475e49344b3f3f7158c8005ded8ff3667f8dd91a1dab59",
  "f5c-chart-ready-report-monthly-expenses-guided": "886dd16343763072ca475e49344b3f3f7158c8005ded8ff3667f8dd91a1dab59"
};
function verifyRelationships(parts){
  for(const [path,xml] of Object.entries(parts)){
    assert.equal(XMLValidator.validate(xml),true,path);
    assert.doesNotMatch(xml,/TargetMode="External"|vbaProject|externalLink|sheetProtection/);
    if(!path.endsWith(".rels"))continue;
    const parent=path==="_rels/.rels"?"":path.replace(/_rels\/[^/]+\.rels$/,"");
    const rels=list(parse(xml).Relationships.Relationship);
    assert.equal(new Set(rels.map(x=>x["@Id"])).size,rels.length);
    for(const rel of rels)assert.ok(Object.hasOwn(parts,posix.normalize(posix.join(parent,rel["@Target"]))),path+" -> "+rel["@Target"]);
  }
}
test("F5D-3 preserves the ten released F5D-2 workbooks",()=>{
  for(const s of S.list())for(const kind of ["practice","solution"]){
    const f=w.CommonplaceExcelTutorials.createPivotWorkbook(s.id,1,kind);
    assert.equal(f.mime,"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    assert.equal(hash(f.bytes),releasedPivots[f.filename],f.filename);
  }
});
test("F5D-3 native charts use live formulas, guided sources, matching caches and no starter answers",()=>{
  const filenames=new Set();
  for(const s of S.list())for(const kind of ["practice","solution"]){
    const done=kind==="solution",f=W.createWorkbook(s.id,1,kind),parts=archive(f);
    filenames.add(f.filename);
    assert.equal(f.filename,"Commonplace-Excel-"+s.id+"-v1-F5D3-"+kind+".xlsx");
    assert.equal(f.mime,"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    assert.deepEqual(f.bytes,W.createWorkbook(s.id,1,kind).bytes);
    assert.equal(Object.keys(parts).length,done?21:9);
    verifyRelationships(parts);
    const book=parse(parts["xl/workbook.xml"]).workbook;
    assert.deepEqual(list(book.sheets.sheet).map(x=>x["@name"]),sheetNames);
    assert.equal(book.calcPr["@calcMode"],"auto");assert.equal(book.calcPr["@fullCalcOnLoad"],"1");
    const overrides=list(parse(parts["[Content_Types].xml"]).Types.Override);
    for(const override of overrides)assert.ok(Object.hasOwn(parts,override["@PartName"].slice(1)));
    assert.equal(Object.keys(parts).filter(x=>/^xl\/charts\/chart\d+\.xml$/.test(x)).length,done?3:0);
    assert.equal(Object.keys(parts).filter(x=>/^xl\/drawings\/drawing\d+\.xml$/.test(x)).length,done?3:0);
    assert.equal(Object.keys(parts).some(x=>x.startsWith("xl/media/")),false);
    for(let i=0;i<3;i++){
      const n=i+1,ex=A.exercise(ids[i],s.id,1,"guided"),v=ex.values,count=i===1,filtered=i===2,last=count?6:5;
      assert.equal(hash(JSON.stringify(v)),guided[ex.dataset.id]);
      const sh=parse(parts["xl/worksheets/sheet"+(n+1)+".xml"]).worksheet,c=cells(sh),source=[];
      for(let row=2;row<=7;row++){
        const record=["A","B","C"].map(k=>txt(c[k+row]));record.push(num(c["D"+row]));source.push(record);
        assert.deepEqual(record,[v["A"+row],v["B"+row],v["C"+row],Number(v["D"+row])]);
        assert.equal(c["D"+row]["@s"],ex.unit==="PHP"?"10":"2");
      }
      const included=filtered?source.filter(r=>r[1]==="Ready"):source,labels=[...new Set(source.map(r=>r[count?1:2]))].sort();
      const values=labels.map(label=>{const rows=included.filter(r=>r[count?1:2]===label);return count?rows.length:rows.reduce((n,r)=>n+r[3],0);});
      const unit=count?"records":ex.unit,addresses=[...labels.map((_,j)=>"G"+(j+4)),"G9","G10","G11"];
      assert.equal(txt(c.F2),"Scope: "+(filtered?"Ready only":"All statuses"));
      assert.equal(txt(c.G3),(count?"Count":"Total")+" ("+unit+")");
      assert.deepEqual(labels.map((_,j)=>txt(c["F"+(j+4)])),labels);
      if(!done){
        for(const address of addresses)blank(c[address]);
        assert.equal(sh.drawing,undefined);
        assert.equal(parts["xl/worksheets/_rels/sheet"+(n+1)+".xml.rels"],undefined);
        continue;
      }
      assert.equal(Object.values(c).filter(x=>x.f!==undefined).length,addresses.length);
      for(let j=0;j<labels.length;j++){
        const row=j+4,f=count?'COUNTIFS(B2:B7,F'+row+',A2:A7,"<>")':filtered?
          'SUMIFS(D2:D7,C2:C7,F'+row+',B2:B7,"Ready")':'SUMIF(C2:C7,F'+row+',D2:D7)';
        assert.equal(c["G"+row].f,f);assert.equal(num(c["G"+row]),values[j]);
      }
      assert.equal(c.G9.f,"SUM(G4:G"+last+")");assert.equal(num(c.G9),values.reduce((a,b)=>a+b,0));
      assert.equal(c.G10.f,filtered?'COUNTIF(B2:B7,"Ready")':'COUNTA(A2:A7)');assert.equal(num(c.G10),included.length);
      const range="G4:G"+last,labelsRange="F4:F"+last;
      assert.equal(c.G11.f,'IF(G10=0,"No matching records",IF(COUNTIF('+range+',MAX('+range+'))>1,"Tie for highest",INDEX('+labelsRange+',MATCH(MAX('+range+'),'+range+',0))))');
      const max=Math.max(...values),highest=values.filter(v=>v===max).length>1?"Tie for highest":labels[values.indexOf(max)];
      assert.equal(c.G11["@t"],"str");assert.equal(c.G11.v,included.length?highest:"No matching records");
      const chartPath="xl/charts/chart"+n+".xml",drawingPath="xl/drawings/drawing"+n+".xml";
      for(const [path,type] of [[chartPath,"application/vnd.openxmlformats-officedocument.drawingml.chart+xml"],[drawingPath,"application/vnd.openxmlformats-officedocument.drawing+xml"]])
        assert.ok(overrides.some(x=>x["@PartName"]==="/"+path&&x["@ContentType"]===type));
      const sheetRel=list(parse(parts["xl/worksheets/_rels/sheet"+(n+1)+".xml.rels"]).Relationships.Relationship);
      assert.equal(sheetRel[0]["@Id"],sh.drawing["@r:id"]);assert.equal(sheetRel[0]["@Target"],"../drawings/drawing"+n+".xml");
      const drawing=parse(parts[drawingPath])["xdr:wsDr"]["xdr:twoCellAnchor"];
      const chartRef=drawing["xdr:graphicFrame"]["a:graphic"]["a:graphicData"]["c:chart"];
      const drawingRel=list(parse(parts["xl/drawings/_rels/drawing"+n+".xml.rels"]).Relationships.Relationship);
      assert.equal(drawingRel[0]["@Id"],chartRef["@r:id"]);assert.equal(drawingRel[0]["@Target"],"../charts/chart"+n+".xml");
      const chart=parse(parts[chartPath])["c:chartSpace"]["c:chart"],plot=chart["c:plotArea"],bar=plot["c:barChart"],ser=bar["c:ser"];
      assert.equal(bar["c:barDir"]["@val"],i===0?"col":"bar");assert.equal(bar["c:grouping"]["@val"],"clustered");
      const cats=ser["c:cat"]["c:strRef"],nums=ser["c:val"]["c:numRef"];
      assert.equal(cats["c:f"],"'"+sheetNames[n]+"'!$F$4:$F$"+last);
      assert.equal(nums["c:f"],"'"+sheetNames[n]+"'!$G$4:$G$"+last);
      assert.equal(Number(cats["c:strCache"]["c:ptCount"]["@val"]),labels.length);
      assert.equal(Number(nums["c:numCache"]["c:ptCount"]["@val"]),values.length);
      assert.deepEqual(list(cats["c:strCache"]["c:pt"]).map(x=>x["c:v"]),labels);
      assert.deepEqual(list(nums["c:numCache"]["c:pt"]).map(x=>Number(x["c:v"])),values);
      assert.equal(plot["c:catAx"]["c:crosses"]["@val"],"autoZero");
      assert.equal(plot["c:valAx"]["c:crosses"]["@val"],"autoZero");
      assert.ok(parts[chartPath].includes("("+unit+")"));
      if(filtered)assert.ok(parts[chartPath].includes("Ready only"));
    }
  }
  assert.equal(filenames.size,10);
});
test("F5D-3 rejects unknown scenarios, versions, kinds and changed lesson/dataset goals",()=>{
  assert.deepEqual(W.context("ph-customer-quote",1).units,["PHP","records","PHP"]);
  for(const args of [["missing",1,"practice"],["jp-ph-trade",2,"practice"],["jp-ph-trade",1,"other"]])assert.throws(()=>W.createWorkbook(...args));
  // The exporter captures its reviewed engine at load, so re-load it against a
  // deliberately incompatible adapter, then restore the original exports.
  const before=w.CommonplaceExcelChartFoundations,exporter=W;
  try{
    w.CommonplaceExcelChartFoundations={...before,exercise:(...args)=>{const ex=before.exercise(...args);return {...ex,dataset:{...ex.dataset,version:2}};}};
    new Function("window",read("excel-chart-workbooks.js"))(w);
    assert.throws(()=>w.CommonplaceExcelChartWorkbooks.createWorkbook("jp-ph-trade",1,"solution"),/material version/);
    w.CommonplaceExcelChartFoundations={...before,exercise:(...args)=>{const ex=before.exercise(...args);return {...ex,lesson:{...ex.lesson,goal:{...ex.lesson.goal,filter:"Pending"}}};}};
    new Function("window",read("excel-chart-workbooks.js"))(w);
    assert.throws(()=>w.CommonplaceExcelChartWorkbooks.createWorkbook("jp-ph-trade",1,"solution"),/material version/);
  }finally{w.CommonplaceExcelChartFoundations=before;w.CommonplaceExcelChartWorkbooks=exporter;}
});
