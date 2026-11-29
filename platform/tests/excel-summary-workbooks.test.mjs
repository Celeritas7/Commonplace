import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {unzipSync,strFromU8} from "fflate";
import {XMLParser,XMLValidator} from "fast-xml-parser";
const w={};
const read=name=>readFileSync(new URL("../../Office_work/Excel_study/"+name,import.meta.url),"utf8");
for(const name of ["formula-syntax.js","excel-curriculum.js","excel-scenarios.js","excel-formula-foundations.js","excel-reference-foundations.js","excel-table-foundations.js","excel-decision-foundations.js","excel-conditional-foundations.js","excel-lookup-foundations.js","excel-summary-foundations.js","excel-tutorial-workbooks.js"])
  new Function("window","TextEncoder",read(name))(w,TextEncoder);
const W=w.CommonplaceExcelTutorials,S=w.CommonplaceExcelScenarios,A=w.CommonplaceExcelSummaryFoundations;
const parser=new XMLParser({ignoreAttributes:false,attributeNamePrefix:"@",parseTagValue:false});
const list=v=>v==null?[]:Array.isArray(v)?v:[v];
const parse=s=>parser.parse(s);
const archive=f=>Object.fromEntries(Object.entries(unzipSync(f.bytes)).map(([k,v])=>[k,strFromU8(v)]));
const cells=sheet=>Object.fromEntries(list(sheet.sheetData.row).flatMap(row=>list(row.c)).map(c=>[c["@r"],c]));
const txt=c=>typeof c.is.t==="object"?c.is.t["#text"]:c.is.t;
const num=c=>{assert.equal(c["@t"],undefined);assert.notEqual(c.v,undefined);return Number(c.v);};
const hash=v=>createHash("sha256").update(v).digest("hex");
const formulas=["SUMIF(B2:B7,F2,D2:D7)","SUMIFS(D2:D7,B2:B7,F2,C2:C7,F3)","COUNTIF(B2:B7,F2)"];
const ids=["sumif-status","sumifs-status-group","countif-status"];
// Hashes from main 76b9ee401b55f1c06411a435020c502dc752e036, before any F5D-1 changes.
const previous={
  "Commonplace-Excel-general-office-v1-practice.xlsx": "97898f2a786460dade99798b68e82a9b61053032eaedd9e6343a7c15e9256748",
  "Commonplace-Excel-general-office-v1-F1-practice.xlsx": "f6c695a0e4b02ce2d1c833bbf72f6d99d0ba2b93253a9094ea16031aed8e58c1",
  "Commonplace-Excel-general-office-v1-F2-practice.xlsx": "050c340f63a7e75d254587eee9cd0241a03cb5e2ba839ab393d782f1cc767d4c",
  "Commonplace-Excel-general-office-v1-F3-practice.xlsx": "6320c62f25d7ab26efbfe749aa9ea06edd2ec44a5b23e70dd877ddb33d0ab861",
  "Commonplace-Excel-general-office-v1-F4-practice.xlsx": "f02d7fd28c813e374121f58605225d37abbc3ba1ff96c5564015ea2ee5ac6b44",
  "Commonplace-Excel-general-office-v1-solution.xlsx": "1de2054cd6ee07833c12c442a9e5ca1405c7327e3edd3c7db85154565a971692",
  "Commonplace-Excel-general-office-v1-F1-solution.xlsx": "07ad219e45e476c657b8b1c08c2016fdc3f8bd88bff36d9921ec4d208a80da78",
  "Commonplace-Excel-general-office-v1-F2-solution.xlsx": "438be965e1ed3484efe351111dbaf8114caeed89be179abc3529e6de3883af57",
  "Commonplace-Excel-general-office-v1-F3-solution.xlsx": "f1c27516751a2204d9ef4a843ff9da61f32d66f1f9ebc75c44e9976380925318",
  "Commonplace-Excel-general-office-v1-F4-solution.xlsx": "78e9148ca6b31c93ebf8b1a940e5d2f7b77d3546722c09badaa2fce3dfba8a16",
  "Commonplace-Excel-jp-ph-trade-v1-practice.xlsx": "7cc1e3cedbb8e1b9789ff1c31bec56289a925aa86fafaf365aad3530bfa6c9b8",
  "Commonplace-Excel-jp-ph-trade-v1-F1-practice.xlsx": "a0e92d0646723bcb0a8f485d5ea6d544de0360a68a396bc58d45819abec058db",
  "Commonplace-Excel-jp-ph-trade-v1-F2-practice.xlsx": "ddbc3fb445405574bb3854b3e4e651093e42577bd7e7cfec1939c0873afa9a31",
  "Commonplace-Excel-jp-ph-trade-v1-F3-practice.xlsx": "357033dcc5a627e19d72dd66c057d2b303f8e41e50a6136b80a0ea772f18b99e",
  "Commonplace-Excel-jp-ph-trade-v1-F4-practice.xlsx": "d41633982c0c53c345bd083a57a97c1ed3f3426bf0478193461bd7c4b9973350",
  "Commonplace-Excel-jp-ph-trade-v1-solution.xlsx": "61a227af450f6c250be90369c5756164355ea0cb68f6c8b16cb957ef4e02afbc",
  "Commonplace-Excel-jp-ph-trade-v1-F1-solution.xlsx": "be885c8579b9ec95537dc473b0cb44e77ea131dfde91a7af1c8d1c1311ee9716",
  "Commonplace-Excel-jp-ph-trade-v1-F2-solution.xlsx": "ce7bf828c0729475444ea06cf5ebce13b4ee0d5e03c0ae9f10ad728f896ca3b3",
  "Commonplace-Excel-jp-ph-trade-v1-F3-solution.xlsx": "b1b34e174e6b8d60668869f33d3991b739de9819c59efb73090cac5fd2d0a266",
  "Commonplace-Excel-jp-ph-trade-v1-F4-solution.xlsx": "9ebb7b7535cfd5471d4392dde9db50d6d767aa474282cdb81e1207b375f5518e",
  "Commonplace-Excel-ph-customer-quote-v1-practice.xlsx": "8928b745c643f6fe61e4447066ee917e2d73808772aae4115f67bd9976c38490",
  "Commonplace-Excel-ph-customer-quote-v1-F1-practice.xlsx": "ffe5b0abf89f169cbe00cdc97aed3670f64fb26fc051be4ad4b312363bdd9df4",
  "Commonplace-Excel-ph-customer-quote-v1-F2-practice.xlsx": "29146fa27786b857d2c5741f3fd91ac0afd7b6e972349fc55021bb74c4a1e292",
  "Commonplace-Excel-ph-customer-quote-v1-F3-practice.xlsx": "2f08f7850bee3923482f932f3ce869d80827eb1d30888543039a840630c808f0",
  "Commonplace-Excel-ph-customer-quote-v1-F4-practice.xlsx": "56152463aa7214a4ec38f704eced3b8f6b58c17307bc2c1fd572d5e4db654de1",
  "Commonplace-Excel-ph-customer-quote-v1-solution.xlsx": "35ddac4f689c441a440d214c365a3d03990deca39996b0a404625399fd2d00ca",
  "Commonplace-Excel-ph-customer-quote-v1-F1-solution.xlsx": "194e8179925725429e61f6d2326a85c31e4db190e77d19071c501cec263bea43",
  "Commonplace-Excel-ph-customer-quote-v1-F2-solution.xlsx": "cb03295e23cf8a25612342d0b99f0471f2e4298e2cc5da28108b6d2a5cb31083",
  "Commonplace-Excel-ph-customer-quote-v1-F3-solution.xlsx": "533698157dede239cdaa4d2f9f7d9d316d3afe6d7d7c0d44db911ee4871e4b8f",
  "Commonplace-Excel-ph-customer-quote-v1-F4-solution.xlsx": "15e4335cc563bb30c608508f57fb4727474febce4f4439be049c3b2d006dcebb",
  "Commonplace-Excel-mechanical-engineering-v1-practice.xlsx": "4026df4c1ce77d9dcc9a4bad2f4dcc09dba8cb2f56d609e2f219eec69f43081a",
  "Commonplace-Excel-mechanical-engineering-v1-F1-practice.xlsx": "c3f3eefe667d2b06f29e6d03af7ac74ea4e4eb9fb60374c3b8a8c02b2a3a83e4",
  "Commonplace-Excel-mechanical-engineering-v1-F2-practice.xlsx": "ced66d24e095fe8b959fa7b1c2d446d7944d503aaeaf1f4a3bcd514c6f4cc966",
  "Commonplace-Excel-mechanical-engineering-v1-F3-practice.xlsx": "74e84b2850da4d464a1671d3bd9190c664d22a8870373bbca048bcc54fa9679f",
  "Commonplace-Excel-mechanical-engineering-v1-F4-practice.xlsx": "f797175d20595a8245bd2e6b1b67aeea935d3049b31251f8170bf6e76cad521a",
  "Commonplace-Excel-mechanical-engineering-v1-solution.xlsx": "3d2dd93d056ab0d505783042f9587c1f4e01439fd8016564a4aeccb75c7170fc",
  "Commonplace-Excel-mechanical-engineering-v1-F1-solution.xlsx": "dcaf8398430a624c6374b3413a1f53d7588b3a8e1a5d0e774e89f73835d0747c",
  "Commonplace-Excel-mechanical-engineering-v1-F2-solution.xlsx": "672f85bfb23d1140190899a5f42e1a9676fc4a595e184b3ae239aab459299fc7",
  "Commonplace-Excel-mechanical-engineering-v1-F3-solution.xlsx": "123cf2915a66fa08a91047781e03c7375e91f29e26b4ea9db1a39c35c8bc3537",
  "Commonplace-Excel-mechanical-engineering-v1-F4-solution.xlsx": "ea6a673ebbbd923284717feebddefa3b15eadf0adcf05f5aee3980a588379057",
  "Commonplace-Excel-monthly-expenses-v1-practice.xlsx": "1e09d35299cdd19d0171d5962adeabeda8539504f0fa94511cb47ec264b2e9c5",
  "Commonplace-Excel-monthly-expenses-v1-F1-practice.xlsx": "7763df7d28a4c08c341dfe5862eea262b695c398df5edae798695a5a32c8eca0",
  "Commonplace-Excel-monthly-expenses-v1-F2-practice.xlsx": "dec5092439e5eecb71bc1d9ba3c5818660c6b200c319932f207516a1734cd805",
  "Commonplace-Excel-monthly-expenses-v1-F3-practice.xlsx": "4e3dc42407d137873d506af5341e4d9dc6817d721f8bd06c52414808e4db74a3",
  "Commonplace-Excel-monthly-expenses-v1-F4-practice.xlsx": "6ae2babac315bf4634338fb4313219612db7b0fd4bcad2fd1b6e315c9e8fb4b3",
  "Commonplace-Excel-monthly-expenses-v1-solution.xlsx": "e996215c87bbacde17d411c3eaefe9783b4d8678a1d8edb9d3605d86887601ba",
  "Commonplace-Excel-monthly-expenses-v1-F1-solution.xlsx": "f0eda8669614e950f12a705dbaddaab4ff472fa3c22a43d84fdf63176f54818b",
  "Commonplace-Excel-monthly-expenses-v1-F2-solution.xlsx": "bfd18f17ce73002c52fc2ed906fcaa8ee132740b201d9e420a3e64bc336a885b",
  "Commonplace-Excel-monthly-expenses-v1-F3-solution.xlsx": "05d1e50815f5ae8f7e029c74cf571304c7510cb1113ffdb9070d2d06c52e8558",
  "Commonplace-Excel-monthly-expenses-v1-F4-solution.xlsx": "a57dc05c234d3a4a4363d654ff9a077ce5df78105b58a50c00b8cebfba3fbcd6"
};
const guided={
  "f5a-sumif-status-general-office-guided": "50531fd5ba5dc155105c022d90dc8c12bc52f035818ee6f2e1e454534e511458",
  "f5a-sumifs-status-group-general-office-guided": "0c92babd3867b18758f882430531ab24fc562ecf0aa2a79e3088f96c1798600d",
  "f5a-countif-status-general-office-guided": "51463e548048cec4843b1c1b5dd22a7c15703ec7e57d21703ee97819a1cfce07",
  "f5a-sumif-status-jp-ph-trade-guided": "3c779aaaee6ba7328c396e8f022bb6558898cb8431fdf24ab6ef634986429969",
  "f5a-sumifs-status-group-jp-ph-trade-guided": "139f96b5c4734ff54a0858e68442a886b64cb507a384e4a8a141321b6b8c6354",
  "f5a-countif-status-jp-ph-trade-guided": "9e50c9b03aa88665a27b899ba40140d1977a6911e0bd10917b4cd877eb49fb7b",
  "f5a-sumif-status-ph-customer-quote-guided": "ec0dd03a46edbe88e2722233068468d119ba9f0db8ec210ab52d370d44c52424",
  "f5a-sumifs-status-group-ph-customer-quote-guided": "9387dadb4dc3f646e1dc90ede702ece7be6bd3aad19ca55664dfe074f66ea970",
  "f5a-countif-status-ph-customer-quote-guided": "994e97bcd910b80e4a37aa13b3e46d1a1818a092b626c0f7ce2945c117f3cf2b",
  "f5a-sumif-status-mechanical-engineering-guided": "1b9201acf1b82f80fdcf4943b213ce02883eabecd0f46adb93aa7e219ab95f2b",
  "f5a-sumifs-status-group-mechanical-engineering-guided": "92c88eef3b7021d99e82e05886b56a58d70b36ff6bfc6c9aac765fa72f1b15d2",
  "f5a-countif-status-mechanical-engineering-guided": "54a1372274ae06bc2b763aa0b2da6dda51e3e3d76afc4b43130e9b66f0a6fcca",
  "f5a-sumif-status-monthly-expenses-guided": "4cbbc07836f6c50f4f67046b08fe0ea0743b0e6776d68a7a42be933b4ed82108",
  "f5a-sumifs-status-group-monthly-expenses-guided": "92de377f42f7fa05c5a21fa274e93518c7fd93e69245fcbeac82e65f21110114",
  "f5a-countif-status-monthly-expenses-guided": "79313e28e73deae246975ef91c8d08d90c1df759c5be747385efb26b1d0d58cd"
};
test("F5D-1 preserves all 50 released workbook names, MIME and bytes",()=>{
  let count=0,total=0;
  for(const s of S.list())for(const kind of ["practice","solution"])for(const method of
    ["createWorkbook","createFormulaWorkbook","createReferenceWorkbook","createTableWorkbook","createF4Workbook"]){
    const f=W[method](s.id,1,kind);
    assert.equal(f.mime,"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    assert.equal(hash(f.bytes),previous[f.filename],f.filename);
    total+=f.bytes.length;count++;
  }
  assert.equal(count,50);assert.equal(total,1306888);
});
test("F5D-1 ten XLSX packages retain exact guided data and use real formulas only in solutions",()=>{
  const names=new Set();
  for(const s of S.list())for(const kind of ["practice","solution"]){
    const file=W.createSummaryWorkbook(s.id,1,kind),parts=archive(file),done=kind==="solution";
    names.add(file.filename);
    assert.equal(file.filename,"Commonplace-Excel-"+s.id+"-v1-F5D1-"+kind+".xlsx");
    assert.equal(file.mime,"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    assert.deepEqual(file.bytes,W.createSummaryWorkbook(s.id,1,kind).bytes);
    assert.equal(Object.keys(parts).length,9);
    for(const [name,xml] of Object.entries(parts)){
      assert.equal(XMLValidator.validate(xml),true,name);
      assert.doesNotMatch(xml,/TargetMode="External"|vbaProject|externalLink|sheetProtection/);
    }
    const book=parse(parts["xl/workbook.xml"]).workbook;
    assert.deepEqual(list(book.sheets.sheet).map(x=>x["@name"]),["Read me","01 SUMIF","02 SUMIFS","03 COUNTIF"]);
    assert.equal(book.calcPr["@calcMode"],"auto");assert.equal(book.calcPr["@fullCalcOnLoad"],"1");
    const rel=list(parse(parts["xl/_rels/workbook.xml.rels"]).Relationships.Relationship);
    assert.equal(rel.length,5);for(const item of rel)assert.ok(Object.hasOwn(parts,"xl/"+item["@Target"]));
    assert.equal((Object.values(parts).join("").match(/<f>/g)??[]).length,done?3:0);
    for(let i=0;i<3;i++){
      const ex=A.exercise(ids[i],s.id,1,"guided"),v=ex.values;
      assert.equal(hash(JSON.stringify(v)),guided[ex.dataset.id]);
      const c=cells(parse(parts["xl/worksheets/sheet"+(i+2)+".xml"]).worksheet);
      for(let row=2;row<=7;row++){
        for(const col of ["A","B","C"])assert.equal(txt(c[col+row]),v[col+row]);
        assert.equal(num(c["D"+row]),Number(v["D"+row]));
        assert.equal(c["D"+row]["@s"],ex.unit==="PHP"?"10":"2");
      }
      assert.equal(txt(c.F2),v.F2);assert.equal(txt(c.F3),v.F3);
      assert.equal(txt(c.G1),"Result ("+(i===2?"records":ex.unit)+")");
      const matched=[2,3,4,5,6,7].filter(row=>v["B"+row]===v.F2&&(i!==1||v["C"+row]===v.F3));
      assert.ok(matched.some(row=>Number(v["D"+row])===0));
      if(done){
        assert.equal(c.G2.f,formulas[i]);
        assert.equal(num(c.G2),i===2?matched.length:matched.reduce((n,row)=>n+Number(v["D"+row]),0));
      }else{
        assert.equal(c.G2.f,undefined);assert.equal(c.G2.v,undefined);assert.equal(c.G2.is,undefined);
      }
    }
  }
  assert.equal(names.size,10);
});
test("F5D-1 exact material guards reject unknown kinds, versions and wrong dataset identities",()=>{
  assert.deepEqual(W.summaryWorkbookContext("ph-customer-quote",1).units,["PHP","PHP","records"]);
  for(const args of [["missing",1,"practice"],["jp-ph-trade",2,"practice"],["jp-ph-trade",1,"other"]])
    assert.throws(()=>W.createSummaryWorkbook(...args));
  const before=w.CommonplaceExcelSummaryFoundations;
  try{
    w.CommonplaceExcelSummaryFoundations={...before,exercise:(...args)=>{
      const ex=before.exercise(...args);return {...ex,dataset:{...ex.dataset,version:2}};
    }};
    assert.throws(()=>W.createSummaryWorkbook("jp-ph-trade",1,"solution"),/material version/);
  }finally{w.CommonplaceExcelSummaryFoundations=before;}
});
