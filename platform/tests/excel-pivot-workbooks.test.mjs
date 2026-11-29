import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {posix} from "node:path";
import {unzipSync,strFromU8} from "fflate";
import {XMLParser,XMLValidator} from "fast-xml-parser";
const w={};
const read=name=>readFileSync(new URL("../../Office_work/Excel_study/"+name,import.meta.url),"utf8");
for(const name of ["formula-syntax.js","excel-curriculum.js","excel-scenarios.js","excel-summary-foundations.js","excel-pivot-foundations.js","excel-tutorial-workbooks.js"])new Function("window","TextEncoder",read(name))(w,TextEncoder);
const W=w.CommonplaceExcelTutorials,S=w.CommonplaceExcelScenarios,A=w.CommonplaceExcelPivotFoundations;
const parser=new XMLParser({ignoreAttributes:false,attributeNamePrefix:"@",parseTagValue:false});
const list=v=>v==null?[]:Array.isArray(v)?v:[v];
const parse=s=>parser.parse(s);
const archive=f=>Object.fromEntries(Object.entries(unzipSync(f.bytes)).map(([k,v])=>[k,strFromU8(v)]));
const cells=sheet=>Object.fromEntries(list(sheet.sheetData.row).flatMap(row=>list(row.c)).map(c=>[c["@r"],c]));
const txt=c=>typeof c.is.t==="object"?c.is.t["#text"]:c.is.t;
const num=c=>{assert.equal(c["@t"],undefined);assert.notEqual(c.v,undefined);return Number(c.v);};
const blank=c=>assert.ok(c===undefined||c.v===undefined&&c.is===undefined&&c.f===undefined);
const hash=v=>createHash("sha256").update(v).digest("hex");
const ids=["pivot-group-total","pivot-status-count","pivot-filtered-total"];
const sheetNames=["Read me","01 Group totals","02 Status counts","03 Ready totals"];
// Independent baseline pins, obtained from merged F5D-1 main 33ed2d8b20dfde5ad8be97496375fa73df0c3479.
// The earlier 50 files are pinned by excel-summary-workbooks.test.mjs.
const releasedSummaries={
  "Commonplace-Excel-general-office-v1-F5D1-practice.xlsx": "817a9a1bb11388647310b78a57e7d705a16e9600d9ed4255e8a58e27cd3f5f4f",
  "Commonplace-Excel-general-office-v1-F5D1-solution.xlsx": "a1ad972e3e16a1b16907ccf66006d565e66816a300965c2954f19f2fa7a8e7e4",
  "Commonplace-Excel-jp-ph-trade-v1-F5D1-practice.xlsx": "7d3b098cbfe3e33dc130ecb2291933a4931e5d647d25cc5c26b8262d1405b8b3",
  "Commonplace-Excel-jp-ph-trade-v1-F5D1-solution.xlsx": "2056db1c6e420a18adb509a71bdaa4e73f368b2866de46beefb57ba29be513bc",
  "Commonplace-Excel-ph-customer-quote-v1-F5D1-practice.xlsx": "cdbc967bde151278b1fdda3effbabbf14395cbe833dd59f81ad2ca36517e3149",
  "Commonplace-Excel-ph-customer-quote-v1-F5D1-solution.xlsx": "9e5a2621b5512edd91e3a6105810c653e321ff14e2fa407c65aecb70e12f6988",
  "Commonplace-Excel-mechanical-engineering-v1-F5D1-practice.xlsx": "b2139fc2509bf6cf10630b742d10c3e8b7849c5de3d593e49f6b00e3ae595a53",
  "Commonplace-Excel-mechanical-engineering-v1-F5D1-solution.xlsx": "24bb5f2e609b20ae99f0e39f0ca4c9fbad6586ce2adc807dc2fd8d06c6c32b49",
  "Commonplace-Excel-monthly-expenses-v1-F5D1-practice.xlsx": "4c7e95fab55d126a2076fa0893d245d1a1ce913d540f7df8716ca1455ef160bd",
  "Commonplace-Excel-monthly-expenses-v1-F5D1-solution.xlsx": "b33592fe7dc4a9891567d76cc0bbd5096ca1929af68a75c2933b943f898890bb"
};
const guided={
  "f5b-pivot-group-total-general-office-guided": "7840c57b794476db3b56d6789e68cb1e9b6742b9dedc8d256abc9c9ab00be1db",
  "f5b-pivot-status-count-general-office-guided": "7840c57b794476db3b56d6789e68cb1e9b6742b9dedc8d256abc9c9ab00be1db",
  "f5b-pivot-filtered-total-general-office-guided": "7840c57b794476db3b56d6789e68cb1e9b6742b9dedc8d256abc9c9ab00be1db",
  "f5b-pivot-group-total-jp-ph-trade-guided": "f061890442be0af724115a4630d2591a1875e40766d337662e8831112f2c2c34",
  "f5b-pivot-status-count-jp-ph-trade-guided": "f061890442be0af724115a4630d2591a1875e40766d337662e8831112f2c2c34",
  "f5b-pivot-filtered-total-jp-ph-trade-guided": "f061890442be0af724115a4630d2591a1875e40766d337662e8831112f2c2c34",
  "f5b-pivot-group-total-ph-customer-quote-guided": "e0df723bddae76f711050ef512e8f2341659f172dde655d5a484a1e6d5e243e3",
  "f5b-pivot-status-count-ph-customer-quote-guided": "e0df723bddae76f711050ef512e8f2341659f172dde655d5a484a1e6d5e243e3",
  "f5b-pivot-filtered-total-ph-customer-quote-guided": "e0df723bddae76f711050ef512e8f2341659f172dde655d5a484a1e6d5e243e3",
  "f5b-pivot-group-total-mechanical-engineering-guided": "fa95f3d0e351e2840810d21d69bc8f0e216d48706131c20aa2537bbb74da6629",
  "f5b-pivot-status-count-mechanical-engineering-guided": "fa95f3d0e351e2840810d21d69bc8f0e216d48706131c20aa2537bbb74da6629",
  "f5b-pivot-filtered-total-mechanical-engineering-guided": "fa95f3d0e351e2840810d21d69bc8f0e216d48706131c20aa2537bbb74da6629",
  "f5b-pivot-group-total-monthly-expenses-guided": "886dd16343763072ca475e49344b3f3f7158c8005ded8ff3667f8dd91a1dab59",
  "f5b-pivot-status-count-monthly-expenses-guided": "886dd16343763072ca475e49344b3f3f7158c8005ded8ff3667f8dd91a1dab59",
  "f5b-pivot-filtered-total-monthly-expenses-guided": "886dd16343763072ca475e49344b3f3f7158c8005ded8ff3667f8dd91a1dab59"
};
function verifyRelationships(parts){
  for(const [path,xml] of Object.entries(parts)){
    assert.equal(XMLValidator.validate(xml),true,path);
    assert.doesNotMatch(xml,/TargetMode="External"|vbaProject|externalLink|sheetProtection/);
    if(!path.endsWith(".rels"))continue;
    const parent=path==="_rels/.rels"?"":path.replace(/_rels\/[^/]+\.rels$/,"");
    const rels=list(parse(xml).Relationships.Relationship),ids=rels.map(x=>x["@Id"]);
    assert.equal(new Set(ids).size,ids.length);
    for(const rel of rels)assert.ok(Object.hasOwn(parts,posix.normalize(posix.join(parent,rel["@Target"]))),path+" -> "+rel["@Target"]);
  }
}
test("F5D-2 retains all ten F5D-1 workbook bytes",()=>{
  for(const s of S.list())for(const kind of ["practice","solution"]){
    const f=W.createSummaryWorkbook(s.id,1,kind);
    assert.equal(f.mime,"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    assert.equal(hash(f.bytes),releasedSummaries[f.filename],f.filename);
  }
});
test("F5D-2 exact guided sources and native OOXML package relationships; no practice answer leakage",()=>{
  const filenames=new Set();
  for(const s of S.list())for(const kind of ["practice","solution"]){
    const done=kind==="solution",f=W.createPivotWorkbook(s.id,1,kind),parts=archive(f);
    filenames.add(f.filename);
    assert.equal(f.filename,"Commonplace-Excel-"+s.id+"-v1-F5D2-"+kind+".xlsx");
    assert.equal(f.mime,"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    assert.deepEqual(f.bytes,W.createPivotWorkbook(s.id,1,kind).bytes);
    assert.equal(Object.keys(parts).length,done?27:9);
    verifyRelationships(parts);
    const book=parse(parts["xl/workbook.xml"]).workbook;
    assert.deepEqual(list(book.sheets.sheet).map(x=>x["@name"]),sheetNames);
    const overrides=list(parse(parts["[Content_Types].xml"]).Types.Override);
    for(const override of overrides)assert.ok(Object.hasOwn(parts,override["@PartName"].slice(1)));
    const caches=list(book.pivotCaches?.pivotCache);
    assert.equal(caches.length,done?3:0);
    const bookRels=list(parse(parts["xl/_rels/workbook.xml.rels"]).Relationships.Relationship);
    assert.equal(Object.keys(parts).filter(x=>/\/pivotTable\d+\.xml$/.test(x)).length,done?3:0);
    assert.equal(Object.keys(parts).filter(x=>/\/pivotCacheDefinition\d+\.xml$/.test(x)).length,done?3:0);
    assert.equal(Object.keys(parts).filter(x=>/\/pivotCacheRecords\d+\.xml$/.test(x)).length,done?3:0);
    for(let i=0;i<3;i++){
      const n=i+1,ex=A.exercise(ids[i],s.id,1,"guided"),v=ex.values;
      assert.equal(hash(JSON.stringify(v)),guided[ex.dataset.id]);
      const sh=parse(parts["xl/worksheets/sheet"+(n+1)+".xml"]).worksheet,c=cells(sh);
      const headers=["Record","Status",ex.groupHeading,"Amount"];
      assert.deepEqual(["A","B","C","D"].map(k=>txt(c[k+"1"])),headers);
      const source=[];
      for(let row=2;row<=7;row++){
        const record=["A","B","C"].map(k=>txt(c[k+row]));
        record.push(num(c["D"+row]));source.push(record);
        assert.deepEqual(record,[v["A"+row],v["B"+row],v["C"+row],Number(v["D"+row])]);
        assert.equal(c["D"+row]["@s"],ex.unit==="PHP"?"10":"2");
      }
      if(!done){
        for(let row=1;row<=8;row++)for(const col of "FGHIJ")blank(c[col+row]);
        assert.equal(parts["xl/worksheets/_rels/sheet"+(n+1)+".xml.rels"],undefined);
        continue;
      }
      const cachePath="xl/pivotCache/pivotCacheDefinition"+n+".xml",tablePath="xl/pivotTables/pivotTable"+n+".xml",
        recordsPath="xl/pivotCache/pivotCacheRecords"+n+".xml";
      const cache=parse(parts[cachePath]).pivotCacheDefinition,
        pivot=parse(parts[tablePath]).pivotTableDefinition,records=parse(parts[recordsPath]).pivotCacheRecords;
      const ref=caches.find(x=>x["@cacheId"]===String(n));
      assert.equal(bookRels.find(x=>x["@Id"]===ref["@r:id"])["@Target"],"pivotCache/pivotCacheDefinition"+n+".xml");
      assert.equal(pivot["@cacheId"],String(n));assert.equal(pivot["@name"],"CommonplacePivot"+n);
      for(const [path,suffix] of [[cachePath,"pivotCacheDefinition"],[tablePath,"pivotTable"],[recordsPath,"pivotCacheRecords"]])
        assert.ok(overrides.some(x=>x["@PartName"]==="/"+path&&x["@ContentType"]==="application/vnd.openxmlformats-officedocument.spreadsheetml."+suffix+"+xml"));
      const sheetRel=list(parse(parts["xl/worksheets/_rels/sheet"+(n+1)+".xml.rels"]).Relationships.Relationship);
      assert.equal(sheetRel.length,1);assert.equal(sheetRel[0]["@Target"],"../pivotTables/pivotTable"+n+".xml");
      assert.match(sheetRel[0]["@Type"],/\/pivotTable$/);
      const pivotRel=list(parse(parts["xl/pivotTables/_rels/pivotTable"+n+".xml.rels"]).Relationships.Relationship);
      assert.equal(pivotRel.length,1);assert.equal(pivotRel[0]["@Id"],pivot["@r:id"]);
      assert.equal(pivotRel[0]["@Target"],"../pivotCache/pivotCacheDefinition"+n+".xml");
      const cacheRel=list(parse(parts["xl/pivotCache/_rels/pivotCacheDefinition"+n+".xml.rels"]).Relationships.Relationship);
      assert.equal(cacheRel.length,1);assert.equal(cacheRel[0]["@Id"],cache["@r:id"]);
      assert.equal(cacheRel[0]["@Target"],"pivotCacheRecords"+n+".xml");
      assert.equal(cache["@recordCount"],"6");assert.equal(cache["@saveData"],"1");assert.equal(cache["@enableRefresh"],"1");
      assert.equal(cache.cacheSource["@type"],"worksheet");
      assert.equal(cache.cacheSource.worksheetSource["@ref"],"A1:D7");
      assert.equal(cache.cacheSource.worksheetSource["@sheet"],sheetNames[n]);
      const fields=list(cache.cacheFields.cacheField);
      assert.deepEqual(fields.map(f=>f["@name"]),headers);
      assert.equal(fields[3]["@numFmtId"],ex.unit==="PHP"?"4":"3");
      const shared=fields.slice(0,3).map(f=>list(f.sharedItems.s).map(x=>x["@v"]));
      assert.equal(records["@count"],"6");
      const decoded=list(records.r).map(row=>{
        const indexes=list(row.x);assert.equal(indexes.length,3);
        return [...indexes.map((x,j)=>shared[j][Number(x["@v"])]),Number(row.n["@v"])];
      });
      assert.deepEqual(decoded,source);
      const cross=i===1,filtered=i===2,
        pf=list(pivot.pivotFields.pivotField),rowField=list(pivot.rowFields.field),
        data=list(pivot.dataFields.dataField);
      assert.equal(pf.length,4);assert.deepEqual(rowField.map(x=>x["@x"]),["2"]);
      assert.equal(pf[2]["@axis"],"axisRow");
      assert.equal(data.length,1);assert.equal(data[0]["@fld"],cross?"0":"3");
      assert.equal(data[0]["@subtotal"],cross?"count":"sum");assert.equal(pf[cross?0:3]["@dataField"],"1");
      const itemLabels=(field,j)=>list(field.items.item).filter(x=>x["@x"]!==undefined).map(x=>shared[j][Number(x["@x"])]);
      const groups=[...new Set(source.map(row=>row[2]))].sort(),statuses=[...new Set(source.map(row=>row[1]))].sort();
      assert.deepEqual(itemLabels(pf[2],2),groups);
      const rowItems=list(pivot.rowItems.i);
      assert.equal(rowItems.length,groups.length+1);assert.equal(rowItems.at(-1)["@t"],"grand");
      for(let j=0;j<groups.length;j++)assert.equal(Number(rowItems[j].x["@v"]),j);
      assert.equal(pivot.location["@ref"],cross?"F4:J8":"F4:G7");
      assert.equal(pivot.location["@firstDataRow"],cross?"2":"1");
      const included=filtered?source.filter(row=>row[1]==="Ready"):source;
      if(filtered){
        const page=list(pivot.pageFields.pageField);
        assert.equal(page.length,1);assert.equal(page[0]["@fld"],"1");assert.equal(pf[1]["@axis"],"axisPage");
        assert.equal(itemLabels(pf[1],1)[Number(page[0]["@item"])],"Ready");
        assert.equal(txt(c.F2),"Status");assert.equal(txt(c.G2),"Ready");
      }else assert.equal(pivot.pageFields,undefined);
      if(cross){
        assert.deepEqual(list(pivot.colFields.field).map(x=>x["@x"]),["1"]);assert.equal(pf[1]["@axis"],"axisCol");
        assert.deepEqual(itemLabels(pf[1],1),statuses);
        assert.equal(list(pivot.colItems.i).length,4);assert.equal(list(pivot.colItems.i).at(-1)["@t"],"grand");
        for(let j=0;j<groups.length;j++){
          const row=6+j;assert.equal(txt(c["F"+row]),groups[j]);
          for(let k=0;k<statuses.length;k++){
            const x=c["GHI"[k]+row],count=included.filter(record=>record[2]===groups[j]&&record[1]===statuses[k]).length;
            if(count)assert.equal(num(x),count);else blank(x);
          }
          assert.equal(num(c["J"+row]),included.filter(record=>record[2]===groups[j]).length);
        }
        for(let k=0;k<statuses.length;k++)assert.equal(num(c["GHI"[k]+"8"]),included.filter(record=>record[1]===statuses[k]).length);
        assert.equal(num(c.J8),6);
      }else{
        assert.equal(pivot.colFields,undefined);
        for(let j=0;j<groups.length;j++){
          const row=5+j;assert.equal(txt(c["F"+row]),groups[j]);
          assert.equal(num(c["G"+row]),included.filter(record=>record[2]===groups[j]).reduce((n,record)=>n+record[3],0));
        }
        assert.equal(num(c.G7),included.reduce((n,record)=>n+record[3],0));
      }
    }
  }
  assert.equal(filenames.size,10);
});
test("F5D-2 guards exact dataset and goal versions",()=>{
  assert.deepEqual(W.pivotWorkbookContext("ph-customer-quote",1).units,["PHP","records","PHP"]);
  for(const args of [["missing",1,"practice"],["jp-ph-trade",2,"practice"],["jp-ph-trade",1,"other"]])
    assert.throws(()=>W.createPivotWorkbook(...args));
  const before=w.CommonplaceExcelPivotFoundations;
  try{
    w.CommonplaceExcelPivotFoundations={...before,exercise:(...args)=>{const ex=before.exercise(...args);return {...ex,dataset:{...ex.dataset,version:2}};}};
    assert.throws(()=>W.createPivotWorkbook("jp-ph-trade",1,"solution"),/material version/);
    w.CommonplaceExcelPivotFoundations={...before,exercise:(...args)=>{const ex=before.exercise(...args);return {...ex,lesson:{...ex.lesson,goal:{...ex.lesson.goal,filter:"Pending"}}};}};
    assert.throws(()=>W.createPivotWorkbook("jp-ph-trade",1,"solution"),/material version/);
  }finally{w.CommonplaceExcelPivotFoundations=before;}
});
