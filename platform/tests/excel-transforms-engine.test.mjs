import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const w={};
for(const name of ["formula-syntax.js","excel-curriculum.js","excel-scenarios.js","excel-transform-foundations.js"])
  new Function("window",readFileSync(new URL("../../Office_work/Excel_study/"+name,import.meta.url),"utf8"))(w);
const A=w.CommonplaceExcelTransformFoundations,C=w.CommonplaceExcelCurriculum;
const runtime={id:"personal-data-transforms",version:1},rubric={id:"data-transform-foundations",version:1};
const settings={delimiter:",",headers:true};
const copy=value=>JSON.parse(JSON.stringify(value));
const fixture=(id="convert-imported-types",mode="guided",scenario="general-office")=>A.exercise(id,scenario,1,mode);
const criterion=(grade,id)=>grade.criteria.find(item=>item.id===id).passed;
function goal(ex){
  const registered=copy(ex.lesson.goal);
  return {trimColumns:registered.trimColumns,removeBlankRows:registered.removeBlankRows,types:registered.types,
    filter:registered.filter==="first-group"?{column:"Group",value:ex.targetGroup}:null,keepColumns:registered.keepColumns};
}
function identity(columns){
  return {trimColumns:[],removeBlankRows:false,types:columns.map(column=>({column,type:"text"})),filter:null,keepColumns:columns.slice()};
}
function numberResult(value,type="decimal",trim=false){
  const quote='"'+value.replace(/"/g,'""')+'"';
  const source=A.capture('ID,Value\n001,'+quote,settings),config=identity(source.columns);
  config.types[1].type=type;if(trim)config.trimColumns=["Value"];
  return A.transform(source,config);
}

test("F6B registers three exact lessons and thirty canonical exercise identities",()=>{
  assert.deepEqual(A.list().map(item=>[item.id,item.version]),[
    ["clean-imported-text",1],["convert-imported-types",1],["shape-imported-table",1]]);
  assert.deepEqual(C.resolveRubric(rubric).criteria,["source-records","cleaning","types","shape","fresh-result"]);
  assert.deepEqual(C.resolveRuntime(runtime).steps,["trim","remove-blank-rows","convert-types","filter","keep-columns"]);
  assert.deepEqual(C.resolveRuntime(runtime).import_runtime,{id:"personal-data-import",version:1});
  const ids=new Set(),sources=new Set();
  for(const lesson of A.list())for(const scenario of w.CommonplaceExcelScenarios.list())for(const mode of ["guided","independent"]){
    const ex=fixture(lesson.id,mode,scenario.id),options={delimiter:ex.delimiter,headers:true},before=JSON.stringify(ex);
    assert.deepEqual(ex.dataset,{id:`f6b-${lesson.id}-${scenario.id}-${mode}`,version:1});
    assert.deepEqual(ex.lesson.runtime,runtime);assert.deepEqual(ex.lesson.rubric,rubric);
    assert.equal(C.resolveCapability(ex.lesson.capability_id).engine,"bounded-data-transforms.v1");
    assert.equal(ex.delimiter,mode==="guided"?",":";");assert.equal(ex.headers,true);
    const source=A.capture(ex.source,options),config=goal(ex),output=A.transform(source,config);
    assert.equal(source.rowCount,7);assert.equal(source.columnCount,5);
    assert.equal(source.rows[2][0],"");assert.equal(source.rows[2][1],"  ");
    assert.equal(source.rows[3][3],"");assert.equal(source.rows[3][4],"");
    assert.equal(source.rows[4][3],"0");assert.equal(source.rows[4][4],"0.00");
    assert.equal(output.rowCount,ex.expectedRows);assert.equal(output.columnCount,ex.expectedColumns);
    assert.equal(output.rows[0][0],String((w.CommonplaceExcelScenarios.list().findIndex(s=>s.id===scenario.id)+1)*100+(mode==="independent"?1000:0)+1).padStart(5,"0"));
    assert.deepEqual(output.sourceRows,lesson.shaped?[2,5,7]:[2,3,5,6,7,8]);
    const grade=A.grade(ex,output,ex.source,options,config);
    assert.deepEqual([grade.score,grade.maxScore,grade.passed],[5,5,true]);
    assert.equal(JSON.stringify(ex),before);assert.deepEqual(fixture(lesson.id,mode,scenario.id),ex);
    ids.add(ex.dataset.id);sources.add(ex.source);
  }
  assert.equal(ids.size,30);assert.equal(sources.size,10);
});

test("F6B cleaning trims selected edges and removes only wholly blank rows after trimming",()=>{
  const source=A.capture('Code,Description,Group,Units,Amount\n001,"  café  東京  "," A ",,\n,"  ","  ",,\n002," x "," B ",0,0.00\n003,remaining," ",,',settings);
  const config=identity(source.columns);config.trimColumns=["Description","Group"];config.removeBlankRows=true;
  const output=A.transform(source,config);
  assert.deepEqual(output.rows,[["001","café  東京","A","",""],["002","x","B","0","0.00"],["003","remaining","","",""]]);
  assert.deepEqual(output.sourceRows,[2,4,5]);assert.equal(source.rowCount,4);
  const untrimmed=A.transform(source,{...config,trimColumns:[]});
  assert.equal(untrimmed.rowCount,4,"Whitespace in an untrimmed column is not silently treated as empty.");
  const retained=A.transform(source,{...config,removeBlankRows:false});
  assert.equal(retained.rowCount,4);assert.deepEqual(retained.rows[1],["","","","",""]);
});

test("F6B explicit numeric conversion distinguishes leading-zero codes, missing values and zero",()=>{
  const ex=fixture(),source=A.capture(ex.source,settings),output=A.transform(source,goal(ex));
  assert.deepEqual(output.columnTypes,[{column:"Code",type:"text"},{column:"Description",type:"text"},
    {column:"Group",type:"text"},{column:"Units",type:"whole"},{column:"Amount",type:"decimal"}]);
  assert.equal(output.rows[0][0],"00101");assert.equal(output.rows[0][3],4);assert.equal(output.rows[0][4],12.5);
  assert.deepEqual(output.rows[2].slice(3),[null,null]);assert.deepEqual(output.rows[3].slice(3),[0,0]);
  const convertedCode=goal(ex);convertedCode.types[0].type="whole";
  assert.equal(A.transform(source,convertedCode).rows[0][0],101,"Choosing a numeric code type is explicit and loses leading zeros.");
  assert.equal(criterion(A.grade(ex,A.transform(source,convertedCode),ex.source,settings,convertedCode),"types"),false);
  const clean=fixture("clean-imported-text"),cleaned=A.transform(source,goal(clean));
  assert.equal(cleaned.rows[0][4],"12.50");assert.equal(cleaned.rows[2][4],"");assert.equal(cleaned.rows[3][4],"0.00");
});

test("F6B accepts bounded explicit decimal-point numbers without implicit numeric coercion",()=>{
  for(const [text,expected] of [["0",0],["-0",0],["+001.20",1.2],["-12.5",-12.5],
    ["123456789012345",123456789012345],["0.123456789012345",0.123456789012345],["1.00000000000000000",1],
    ["0."+"0".repeat(322)+"1",1e-323]])
    assert.equal(numberResult(text).rows[0][1],expected,text);
  assert.equal(numberResult("+00012","whole").rows[0][1],12);
  assert.equal(numberResult("","whole").rows[0][1],null);
  assert.equal(numberResult("").rows[0][1],null);
  assert.equal(numberResult(" 12.5 ","decimal",true).rows[0][1],12.5);
  for(const type of ["whole","decimal"])assert.throws(()=>numberResult(" ",type),/Source row 2, column Value:/);
  assert.equal(numberResult(" ","whole",true).rows[0][1],null);
});

test("F6B rejects ambiguous, lossy and unsupported numeric text with source coordinates",()=>{
  for(const value of ["1,000","1 000","1_000","1e3","0x10","Infinity","NaN","$12","12%","12junk",
    "12,5",".5","1."," 12","12 ","+","--1","１２","\t12","1\n2"])
    assert.throws(()=>numberResult(value),/Source row 2, column Value: enter a decimal number/,value);
  for(const value of ["1.2","1.0","-1.5","2e2"])
    assert.throws(()=>numberResult(value,"whole"),/Source row 2, column Value: enter a whole number/,value);
  for(const value of ["1234567890123456","0.1234567890123456","9007199254740991","9007199254740992",
    "1"+"0".repeat(309),"0."+"0".repeat(323)+"1","0."+"0".repeat(323)+"3"])
    assert.throws(()=>numberResult(value),/Source row 2, column Value: the value exceeds/,value);
});

test("F6B converts before filtering or projection and leaves all inputs intact on errors",()=>{
  const source=A.capture('Code,Group,Amount\n001,A,1.5\n002,B,bad',settings),config=identity(source.columns);
  config.types[2].type="decimal";config.filter={column:"Group",value:"A"};config.keepColumns=["Code"];
  const before=JSON.stringify({source,config});
  assert.throws(()=>A.transform(source,config),/Source row 3, column Amount:/);
  assert.equal(JSON.stringify({source,config}),before);
  config.types[2].type="text";
  const previous=A.transform(source,config),saved=JSON.stringify(previous);
  config.types[2].type="decimal";assert.throws(()=>A.transform(source,config));
  assert.equal(JSON.stringify(previous),saved,"A failed operation cannot overwrite the last returned result.");
});

test("F6B filters exact text after trimming and selects columns in explicit order",()=>{
  const source=A.capture('Code,Group,Amount\n001," A ",1.5\n002,a,2.5\n003,A,0\n004,B,',settings);
  const config=identity(source.columns);config.trimColumns=["Group"];config.types[2].type="decimal";
  config.filter={column:"Group",value:"A"};config.keepColumns=["Amount","Code"];
  const output=A.transform(source,config);
  assert.deepEqual(output.columns,["Amount","Code"]);assert.deepEqual(output.rows,[[1.5,"001"],[0,"003"]]);
  assert.deepEqual(output.sourceRows,[2,4]);assert.equal(source.rowCount,4);
  assert.deepEqual(output.columnTypes,[{column:"Amount",type:"decimal"},{column:"Code",type:"text"}]);
  assert.equal(A.transform(source,{...config,filter:{column:"Group",value:" A "}}).rowCount,0);
  assert.equal(A.transform(source,{...config,filter:{column:"Group",value:"missing"}}).rowCount,0);
  assert.throws(()=>A.transform(source,{...config,filter:{column:"Amount",value:"1.5"}}),/valid, explicit/);
});

test("F6B snapshot validation reparses the bounded F6A source instead of trusting derived fields",()=>{
  const ex=fixture(),source=A.capture(ex.source,settings),config=goal(ex);
  for(const mutate of [value=>{value.rows[0][0]="99999";},value=>{value.columns[0]="Wrong";},
    value=>{value.rowCount=1;},value=>{value.columnCount=1;},value=>{value.byteLength=1;},
    value=>{value.settings.headers=false;},value=>{value.source+=" ";},value=>{value.extra=true;},
    value=>{delete value.rows[0][0];},value=>{value.rows.extra=true;},
    value=>{value[Symbol("hidden")]=true;},value=>Object.defineProperty(value,"hidden",{value:true}),
    value=>Object.defineProperty(value.rows[0],"0",{get(){throw Error("must not execute");},enumerable:true})]){
    const forged=copy(source);mutate(forged);assert.throws(()=>A.transform(forged,config));
  }
  for(const forged of [null,{},[],Object.assign(Object.create(null),source)])assert.throws(()=>A.transform(forged,config));
  assert.deepEqual(A.transform(copy(source),config),A.transform(source,config));
  assert.throws(()=>A.capture(ex.source,{...settings,headers:false}),/first row as headers/);
  assert.throws(()=>A.capture('A\n'+'x'.repeat(1001),settings),/1000-character/);
  assert.throws(()=>A.capture('A,B\nonly-one',settings),/expected 2/);
  assert.throws(()=>A.capture('A\n'+'x'.repeat(65537),settings),/65536-byte/);
});

test("F6B rejects malformed, duplicated, implicit and unknown transformation settings",()=>{
  const ex=fixture(),source=A.capture(ex.source,settings);
  const mutations=[value=>{delete value.filter;},value=>{value.extra=true;},value=>{value.removeBlankRows=1;},
    value=>{value.trimColumns=["Missing"];},value=>{value.trimColumns=["Group","Group"];},
    value=>{value.keepColumns=[];},value=>{value.keepColumns=["Code","Code"];},value=>{value.keepColumns=["missing"];},
    value=>{value.types.pop();},value=>{value.types[0].type="number";},value=>{value.types[0].column="Unknown";},
    value=>{value.types[0].column="Description";},value=>{value.types[0].extra=true;},
    value=>{value.filter={column:"Group",value:1};},value=>{value.filter={column:"Group",value:"x",extra:true};},
    value=>{value.filter={column:"Group",value:"x".repeat(1001)};},value=>{value.filter={column:"Group",value:"\u0000"};},
    value=>{delete value.keepColumns[0];},value=>{value.types.extra=true;},
    value=>{value[Symbol("hidden")]=true;},value=>Object.defineProperty(value,"hidden",{value:true})];
  for(const mutate of mutations){const config=goal(ex);mutate(config);assert.throws(()=>A.transform(source,config),/valid, explicit/);}
  for(const config of [undefined,null,[],{},Object.assign(Object.create(null),goal(ex))])
    assert.throws(()=>A.transform(source,config),/valid, explicit/);
  for(const ref of [{id:runtime.id,version:2},{id:runtime.id,version:"1"},{...runtime,latest:true},
    {id:"personal-data-import",version:1},{...runtime,[Symbol("hidden")]:true}])
    assert.throws(()=>C.transformImportedData(ref,source,goal(ex)));
});

test("F6B returns detached source, configuration and results without evaluating strings",()=>{
  const source=A.capture('__proto__,constructor,toString\n001," =SUM(A1:A2) ",A',settings),config=identity(source.columns);
  config.trimColumns=["constructor"];config.filter={column:"toString",value:"A"};
  const before=JSON.stringify({source,config}),output=A.transform(source,config);
  assert.deepEqual(output.rows,[["001","=SUM(A1:A2)","A"]]);
  assert.equal(JSON.stringify({source,config}),before);
  output.input.rows[0][0]="changed";output.config.types[0].type="whole";
  output.columnTypes[0].type="whole";output.columns[0]="changed";output.rows[0][1]="changed";
  assert.equal(JSON.stringify({source,config}),before);
  const next=A.transform(source,config);assert.equal(next.rows[0][0],"001");assert.equal(next.columnTypes[0].type,"text");
  const list=A.list();list[0].goal.types[0].type="whole";
  assert.equal(A.list()[0].goal.types[0].type,"text");
  const ex=fixture();ex.lesson.goal.types[0].type="whole";ex.scenario.title="Changed";
  assert.equal(fixture().lesson.goal.types[0].type,"text");assert.notEqual(fixture().scenario.title,"Changed");
  assert.ok(Object.isFrozen(C.resolveRuntime(runtime)));assert.ok(Object.isFrozen(C.resolveLesson({id:"clean-imported-text",version:1}).goal));
});

test("F6B assessment separates source preservation, recipe goals and result freshness",()=>{
  const ex=fixture(),source=A.capture(ex.source,settings),config=goal(ex),output=A.transform(source,config);
  const before=JSON.stringify({ex,source,config,output});
  const missing=A.grade(ex,null,ex.source,settings,config);
  assert.deepEqual([missing.score,missing.maxScore,missing.passed],[4,5,false]);assert.equal(criterion(missing,"fresh-result"),false);
  const wrongClean={...config,trimColumns:[]},unclean=A.transform(source,wrongClean);
  const grade=A.grade(ex,unclean,ex.source,settings,wrongClean);
  assert.equal(criterion(grade,"cleaning"),false);assert.equal(criterion(grade,"fresh-result"),true);
  assert.equal(criterion(A.grade(ex,output,ex.source,settings,wrongClean),"fresh-result"),false);
  const changed=ex.source.replace("12.50","99.50"),ownSource=A.capture(changed,settings),own=A.transform(ownSource,config);
  const explored=A.grade(ex,own,changed,settings,config);
  assert.deepEqual([explored.score,explored.passed],[4,false]);assert.equal(criterion(explored,"source-records"),false);
  assert.equal(criterion(explored,"fresh-result"),true);
  assert.equal(criterion(A.grade(ex,output,changed,settings,config),"fresh-result"),false);
  const newEnding=ex.source.replace(/\r\n/g,"\n");
  const stale=A.grade(ex,output,newEnding,settings,config);
  assert.equal(criterion(stale,"source-records"),true);assert.equal(criterion(stale,"fresh-result"),false);
  assert.equal(A.grade(ex,output,ex.source,{delimiter:";",headers:true},config).passed,false);
  assert.equal(A.grade(ex,output,ex.source,{delimiter:",",headers:false},config).score,0);
  assert.equal(A.grade(ex,output,ex.source,settings,null).score,1);
  assert.equal(JSON.stringify({ex,source,config,output}),before);
});

test("F6B forged or mutated result evidence cannot pass freshness",()=>{
  const ex=fixture("shape-imported-table","independent"),options={delimiter:ex.delimiter,headers:true};
  const source=A.capture(ex.source,options),config=goal(ex),output=A.transform(source,config);
  const mutations=[value=>{value.rows[0][0]="001";},value=>{value.rows[1][2]=0;},
    value=>{value.columnTypes[2].type="text";},value=>{value.rowCount=99;},value=>{value.columnCount=99;},
    value=>{value.sourceRows[0]=99;},value=>{value.input.rows[0][0]="changed";},
    value=>{value.input.settings.delimiter=",";},value=>{value.config.removeBlankRows=false;},
    value=>{value.columns.reverse();},value=>{value.config.filter.value="other";},value=>{value.extra=true;},
    value=>{delete value.rows[0][0];},value=>{value.rows[0].extra=true;},value=>{value.rows[0][2]=NaN;},
    value=>{value[Symbol("hidden")]=true;},value=>Object.defineProperty(value,"hidden",{value:true}),
    value=>Object.defineProperty(value.rows[0],"0",{get(){throw Error("must not execute");},enumerable:true})];
  for(const mutate of mutations){
    const forged=copy(output);mutate(forged);
    const grade=A.grade(ex,forged,ex.source,options,config);
    assert.equal(grade.passed,false);assert.equal(criterion(grade,"fresh-result"),false);
  }
  for(const forged of [null,{},[],Object.assign(Object.create(null),output)])
    assert.equal(criterion(A.grade(ex,forged,ex.source,options,config),"fresh-result"),false);
  assert.equal(A.grade(ex,copy(output),ex.source,options,config).passed,true);
});

test("F6B canonical identity and registered goals defeat caller-supplied source or goal overrides",()=>{
  const ex=fixture("shape-imported-table"),config=goal(ex),changed=ex.source.replace("12.50","99.50");
  const output=A.transform(A.capture(changed,settings),config),override=copy(ex);
  override.source=changed;override.delimiter=";";override.targetGroup="Wrong";
  override.lesson.goal={headers:false,trimColumns:[],removeBlankRows:false,types:[],filter:"none",keepColumns:["Code"]};
  override.lesson.runtime={id:"assigned-sum",version:1};override.expectedRows=99;
  assert.equal(criterion(A.grade(override,output,changed,settings,config),"source-records"),false);
  const valid=A.transform(A.capture(ex.source,settings),config);
  assert.equal(A.grade(override,valid,ex.source,settings,config).passed,true);
  assert.equal(C.gradeTransform(rubric,{...ex,lesson:{...ex.lesson,goal:{}}},valid,ex.source,settings,config).passed,true);
  for(const mutate of [value=>{value.lesson.version=2;},value=>{value.dataset.id="other";},
    value=>{value.dataset.version=2;},value=>{value.dataset.extra=true;},value=>{value.scenario.version=2;},
    value=>{value.dataset[Symbol("hidden")]=true;},value=>Object.defineProperty(value.dataset,"hidden",{value:true})]){
    const invalid=copy(ex);mutate(invalid);
    assert.throws(()=>A.grade(invalid,valid,ex.source,settings,config));assert.throws(()=>A.sourceFile(invalid));
  }
  for(const args of [["missing","general-office",1,"guided"],["clean-imported-text","missing",1,"guided"],
    ["clean-imported-text","general-office",2,"guided"],["clean-imported-text","general-office","1","guided"],
    ["clean-imported-text","general-office",1,"test"]])assert.throws(()=>A.exercise(...args),/exact transformation lesson/);
  assert.throws(()=>C.gradeTransform({...rubric,version:2},ex,valid,ex.source,settings,config));
  assert.throws(()=>C.gradeTransform({id:"data-import-foundations",version:1},ex,valid,ex.source,settings,config));
  assert.throws(()=>C.gradeTransform(rubric,{...ex,lesson:{id:"sum",version:1}},valid,ex.source,settings,config));
});

test("F6B source downloads are detached canonical fictional UTF-8, never personal text or transformed data",()=>{
  for(const lesson of A.list())for(const scenario of w.CommonplaceExcelScenarios.list())for(const mode of ["guided","independent"]){
    const ex=fixture(lesson.id,mode,scenario.id),file=A.sourceFile({...ex,source:"PRIVATE USER TEXT",targetGroup:"PRIVATE"});
    assert.equal(file.filename,`Commonplace-Excel-${scenario.id}-v1-F6B-${lesson.id}-${mode}.csv`);
    assert.equal(file.mime,"text/csv;charset=utf-8");assert.ok(file.bytes instanceof Uint8Array);
    assert.equal(new TextDecoder("utf-8",{fatal:true}).decode(file.bytes),ex.source);
    file.bytes[0]=0;assert.equal(new TextDecoder().decode(A.sourceFile(ex).bytes),ex.source);
  }
});

test("F6B preserves released runtimes, F6A text import and central SUM publication",()=>{
  for(const [id,version,count] of [["assigned-sum",1,1],["personal-formulas",1,5],["personal-references",1,4],
    ["personal-tables",1,5],["personal-tables",2,5],["personal-decisions",1,1],["personal-conditional-formatting",1,1],
    ["personal-lookups",1,2],["personal-conditional-summaries",1,3],["personal-pivots",1,3],["personal-charts",1,3],
    ["personal-data-import",1,1]]){
    const ref={id,version};assert.equal(C.listLessons(ref).length,count,id);
    assert.ok(!C.resolveRuntime(ref).capabilities.some(cap=>cap.startsWith("excel.transform.")),id);
  }
  for(const lesson of A.list())assert.equal(C.resolveCapability(lesson.capability_id).activity_type,undefined);
  assert.equal(C.resolveCapability("excel.sum.b2-b4.v1").activity_type,"sum-column");
  assert.equal(C.evaluateFormula({id:"assigned-sum",version:1},"=SUM(B2:B4)",["1","2","3"]).result,6);
  const imported=C.previewDelimitedData({id:"personal-data-import",version:1},'Code,Amount\n001,12.00',settings);
  assert.deepEqual(imported.rows,[["001","12.00"]]);
  assert.throws(()=>C.resolveLesson({id:"clean-imported-text",version:2}));
});
