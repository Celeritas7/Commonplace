import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const w={};
for(const name of ["formula-syntax.js","excel-curriculum.js","excel-scenarios.js","excel-combine-foundations.js"])
  new Function("window",readFileSync(new URL("../../Office_work/Excel_study/"+name,import.meta.url),"utf8"))(w);
const A=w.CommonplaceExcelCombineFoundations,C=w.CommonplaceExcelCurriculum;
const runtime={id:"personal-data-combine",version:1},rubric={id:"data-combine-foundations",version:1};
const settings={delimiter:",",headers:true},copy=value=>JSON.parse(JSON.stringify(value));
const append={operation:"append",order:"left-first"};
const merge={operation:"merge",join:"left",leftKey:"Code",rightKey:"ReferenceCode",expandColumns:["Category","Location"]};
const fixture=(id="merge-left-outer",mode="guided",scenario="general-office")=>A.exercise(id,scenario,1,mode);
const criterion=(grade,id)=>grade.criteria.find(item=>item.id===id).passed;
const capture=text=>A.capture(text,settings);
function current(ex){return Object.fromEntries(["left","right"].map(side=>[side,
  {text:ex.sources[side].source,settings:{delimiter:ex.sources[side].delimiter,headers:true}}]));}
function imported(ex){const sources=current(ex);return Object.fromEntries(["left","right"].map(side=>
  [side,A.capture(sources[side].text,sources[side].settings)]));}
function complete(ex){const sources=imported(ex),config=copy(ex.lesson.goal.config);
  return {sources,config,output:A.combine(sources.left,sources.right,config)};}

test("F6C registers three exact lessons and grades all thirty canonical exercises",()=>{
  assert.deepEqual(A.list().map(item=>[item.id,item.version]),[["append-imported-tables",1],["merge-left-outer",1],["merge-inner-matches",1]]);
  assert.deepEqual(C.resolveRubric(rubric).criteria,["source-records","operation","settings","fresh-result"]);
  assert.deepEqual(C.resolveRuntime(runtime).limits,{rows:200,columns:40,bytes:262144});
  assert.deepEqual(C.resolveRuntime(runtime).import_runtime,{id:"personal-data-import",version:1});
  const identities=new Set(),sourcePairs=new Set();
  for(const lesson of A.list())for(const scenario of w.CommonplaceExcelScenarios.list())for(const mode of ["guided","independent"]){
    const ex=fixture(lesson.id,mode,scenario.id),before=JSON.stringify(ex),{sources,config,output}=complete(ex);
    const appending=lesson.id==="append-imported-tables";
    assert.deepEqual(ex.dataset,{id:`f6c-${lesson.id}-${scenario.id}-${mode}`,version:1});
    assert.deepEqual(ex.lesson.runtime,runtime);assert.deepEqual(ex.lesson.rubric,rubric);
    assert.equal(C.resolveCapability(ex.lesson.capability_id).engine,"bounded-data-combine.v1");
    for(const side of ["left","right"]){assert.equal(ex.sources[side].delimiter,mode==="guided"?",":";");assert.equal(ex.sources[side].headers,true);}
    assert.equal(sources.left.rowCount,appending?3:6);assert.equal(sources.right.rowCount,appending?3:5);
    assert.equal(output.rowCount,ex.expectedRows);assert.equal(output.columnCount,ex.expectedColumns);
    assert.match(output.rows[0][0],/^0\d{4}$/);
    if(appending){
      assert.deepEqual(output.columns,["Code","Description","Units","Amount","Note"]);
      assert.deepEqual(sources.right.rows[0],sources.right.rows[1]);
      assert.deepEqual(output.diagnostics,{leftOnlyColumns:["Amount"],rightOnlyColumns:["Note"]});
    }else assert.deepEqual(output.diagnostics,{matchedLeftRows:4,unmatchedLeftRows:2,unmatchedRightRows:1,
      multipleMatchLeftRows:2,matchedPairs:6,leftMatchCounts:[2,1,1,0,2,0]});
    const grade=A.grade(ex,output,current(ex),config);
    assert.deepEqual([grade.score,grade.maxScore,grade.passed],[4,4,true]);
    assert.equal(JSON.stringify(ex),before);assert.deepEqual(fixture(lesson.id,mode,scenario.id),ex);
    identities.add(ex.dataset.id);sourcePairs.add(ex.sources.left.source+ex.sources.right.source);
  }
  assert.equal(identities.size,30);assert.equal(sourcePairs.size,20);
});

test("F6C append aligns names, retains duplicates and distinguishes missing fields from empty text",()=>{
  const left=capture('Code,Description,Amount\n001,"café, 東京",\n002,zero,0.00');
  const right=capture('Note,Code,Description\nadded,003,"<b>literal</b>"\nadded,003,"<b>literal</b>"\n,004,=1+1');
  const output=A.combine(left,right,append);
  assert.deepEqual(output.columns,["Code","Description","Amount","Note"]);
  assert.deepEqual(output.rows,[["001","café, 東京","",null],["002","zero","0.00",null],
    ["003","<b>literal</b>",null,"added"],["003","<b>literal</b>",null,"added"],["004","=1+1",null,""]]);
  assert.deepEqual(output.provenance,[{leftRow:2,rightRow:null},{leftRow:3,rightRow:null},
    {leftRow:null,rightRow:2},{leftRow:null,rightRow:3},{leftRow:null,rightRow:4}]);
  assert.deepEqual(output.diagnostics,{leftOnlyColumns:["Amount"],rightOnlyColumns:["Note"]});
  assert.equal(output.rowCount,5);assert.equal(output.columnCount,4);
});

test("F6C append order changes records while exact header union remains stable",()=>{
  const left=capture('Code,Value\n001,left'),right=capture('value,Code,Extra\nright,002,x');
  const output=A.combine(left,right,{...append,order:"right-first"});
  assert.deepEqual(output.columns,["Code","Value","value","Extra"]);
  assert.deepEqual(output.rows,[["002",null,"right","x"],["001","left",null,null]]);
  assert.deepEqual(output.provenance,[{leftRow:null,rightRow:2},{leftRow:2,rightRow:null}]);
  assert.deepEqual(output.diagnostics,{leftOnlyColumns:["Value"],rightOnlyColumns:["value","Extra"]});
  assert.equal(A.combine(capture('A'),capture('B'),append).rowCount,0);
  assert.deepEqual(A.combine(capture('A'),capture('B\nvalue'),append).rows,[[null,"value"]]);
  assert.deepEqual(A.combine(capture('A\nvalue'),capture('B'),append).rows,[["value",null]]);
});

test("F6C left outer and inner merge expand every pair with exact source-row trace",()=>{
  const ex=fixture(),{sources,output}=complete(ex);
  assert.deepEqual(output.columns,["Code","Description","Units","Amount","Right.Category","Right.Location"]);
  assert.deepEqual(output.provenance,[{leftRow:2,rightRow:2},{leftRow:2,rightRow:4},
    {leftRow:3,rightRow:3},{leftRow:4,rightRow:5},{leftRow:5,rightRow:null},
    {leftRow:6,rightRow:2},{leftRow:6,rightRow:4},{leftRow:7,rightRow:null}]);
  assert.deepEqual(output.rows[0].slice(0,4),sources.left.rows[0]);
  assert.deepEqual(output.rows[1].slice(0,4),sources.left.rows[0]);
  assert.deepEqual(output.rows[4].slice(4),[null,null]);
  assert.deepEqual(output.rows[7].slice(4),[null,null]);
  assert.equal(output.rows[0][0],"00101");assert.equal(output.rows[1][0],"00101");
  const inner=A.combine(sources.left,sources.right,{...merge,join:"inner"});
  assert.equal(inner.rowCount,6);
  assert.deepEqual(inner.provenance,output.provenance.filter(row=>row.rightRow!==null));
  assert.deepEqual(inner.rows,output.rows.filter((_,index)=>output.provenance[index].rightRow!==null));
  assert.deepEqual(inner.diagnostics,output.diagnostics);
});

test("F6C merge uses exact text keys, including leading zeros, spaces, case and empty text",()=>{
  const left=capture('Code,Value\n001,leading zeros\n1,numeric text\n A ,padding\nA,upper\na,lower\n,empty one\n,empty two');
  const right=capture('Ref,Name\n1,number-looking key\nA,uppercase key\n,blank one\n,blank two');
  const config={operation:"merge",join:"left",leftKey:"Code",rightKey:"Ref",expandColumns:["Name"]};
  const output=A.combine(left,right,config);
  assert.deepEqual(output.rows.map(row=>[row[0],row[2]]),[["001",null],["1","number-looking key"],[" A ",null],
    ["A","uppercase key"],["a",null],["","blank one"],["","blank two"],["","blank one"],["","blank two"]]);
  assert.deepEqual(output.diagnostics,{matchedLeftRows:4,unmatchedLeftRows:3,unmatchedRightRows:0,
    multipleMatchLeftRows:2,matchedPairs:6,leftMatchCounts:[0,1,0,1,0,2,2]});
  assert.equal(output.inputs.left.rows[2][0]," A ");
});

test("F6C merging header-only tables reports honest unmatched counts",()=>{
  const config={operation:"merge",join:"left",leftKey:"Code",rightKey:"Ref",expandColumns:["Name"]};
  const left=capture('Code\n001'),right=capture('Ref,Name');
  const output=A.combine(left,right,config);
  assert.deepEqual(output.rows,[["001",null]]);assert.deepEqual(output.provenance,[{leftRow:2,rightRow:null}]);
  assert.deepEqual(output.diagnostics,{matchedLeftRows:0,unmatchedLeftRows:1,unmatchedRightRows:0,
    multipleMatchLeftRows:0,matchedPairs:0,leftMatchCounts:[0]});
  assert.equal(A.combine(left,right,{...config,join:"inner"}).rowCount,0);
  const emptyLeft=A.combine(capture('Code'),capture('Ref,Name\n001,value'),config);
  assert.equal(emptyLeft.rowCount,0);assert.equal(emptyLeft.diagnostics.unmatchedRightRows,1);
});

test("F6C merge preserves selected expansion order and refuses column-name collisions",()=>{
  const {sources}=complete(fixture());
  const output=A.combine(sources.left,sources.right,{...merge,expandColumns:["Location","ReferenceCode"]});
  assert.deepEqual(output.columns.slice(4),["Right.Location","Right.ReferenceCode"]);
  assert.deepEqual(output.rows[0].slice(4),["Front Office","00101"]);
  const left=capture('Code,Right.Category\n001,left'),right=capture('ReferenceCode,Category,Location\n001,right,Office');
  assert.throws(()=>A.combine(left,right,merge),/expanded Right\. column name already exists/);
  assert.deepEqual(A.combine(left,right,{...merge,expandColumns:["Location"]}).rows,[["001","left","Office"]]);
});

test("F6C validates both full source snapshots by reparsing their bounded original text",()=>{
  const {sources,config}=complete(fixture());
  const mutations=[value=>{value.rows[0][0]="wrong";},value=>{value.columns[0]="wrong";},
    value=>{value.rowCount=0;},value=>{value.columnCount=1;},value=>{value.byteLength=1;},
    value=>{value.source+=" ";},value=>{value.settings.headers=false;},value=>{value.extra=true;},
    value=>{delete value.rows[0][0];},value=>{value.rows.extra=true;},
    value=>{value[Symbol("hidden")]=true;},value=>Object.defineProperty(value,"hidden",{value:true}),
    value=>Object.defineProperty(value.rows[0],"0",{get(){throw Error("must not execute");},enumerable:true})];
  for(const side of ["left","right"])for(const mutate of mutations){
    const inputs=copy(sources);mutate(inputs[side]);assert.throws(()=>A.combine(inputs.left,inputs.right,config));
  }
  for(const invalid of [null,{},[],Object.assign(Object.create(null),sources.left)])
    assert.throws(()=>A.combine(invalid,sources.right,config));
  assert.deepEqual(A.combine(copy(sources.left),copy(sources.right),config),A.combine(sources.left,sources.right,config));
  assert.throws(()=>A.capture('A\nx',{...settings,headers:false}),/first row as headers/);
  assert.throws(()=>A.capture('A\nx',{...settings,[Symbol("hidden")]:true}),/explicit delimiter/);
  assert.throws(()=>capture('A\n'+'x'.repeat(1001)),/1000-character/);
  assert.throws(()=>capture('A,B\nx'),/expected 2/);
  assert.throws(()=>capture('A\n'+'x'.repeat(65537)),/65536-byte/);
  assert.throws(()=>capture('A\n'+Array.from({length:101},()=>"x").join('\n')),/100-data-row limit/);
  assert.throws(()=>capture(Array.from({length:21},(_,index)=>'C'+index).join(',')),/20-column/);
});

test("F6C rejects malformed tagged recipes and unknown exact runtime references",()=>{
  const {sources}=complete(fixture());
  const invalid=[null,undefined,[],{},Object.assign(Object.create(null),append),{...append,extra:true},
    {...append,order:"first"},{operation:"append"},{...append,join:"left"},
    {...merge,join:"outer"},{...merge,leftKey:"Missing"},{...merge,rightKey:"Code"},
    {...merge,expandColumns:[]},{...merge,expandColumns:["Category","Category"]},
    {...merge,expandColumns:["Missing"]},{...merge,extra:true},{...merge,operation:"union"},
    {...merge,[Symbol("hidden")]:true}];
  const sparse=copy(merge);delete sparse.expandColumns[0];invalid.push(sparse);
  const hidden=copy(append);Object.defineProperty(hidden,"hidden",{value:true});invalid.push(hidden);
  const getter=copy(append);Object.defineProperty(getter,"operation",{get(){throw Error("must not execute");},enumerable:true});invalid.push(getter);
  for(const config of invalid)assert.throws(()=>A.combine(sources.left,sources.right,config),/Choose Append/);
  for(const ref of [{id:runtime.id,version:2},{id:runtime.id,version:"1"},{...runtime,latest:true},
    {id:"personal-data-import",version:1},{...runtime,[Symbol("hidden")]:true}])
    assert.throws(()=>C.combineImportedData(ref,sources.left,sources.right,merge));
});

test("F6C accepts the 200-row and 40-column boundaries and rejects amplified row counts atomically",()=>{
  const hundred=prefix=>capture('Code,Value\n'+Array.from({length:100},(_,index)=>prefix+index+',value').join('\n'));
  assert.equal(A.combine(hundred('L'),hundred('R'),append).rowCount,200);
  const left=capture('Key\n'+Array.from({length:20},()=>"k").join('\n'));
  const right=count=>capture('Key,Value\n'+Array.from({length:count},()=>"k,v").join('\n'));
  const config={operation:"merge",join:"inner",leftKey:"Key",rightKey:"Key",expandColumns:["Value"]};
  const good=A.combine(left,right(10),config),before=JSON.stringify({left,config,good});
  assert.equal(good.rowCount,200);assert.equal(good.diagnostics.matchedPairs,200);
  assert.throws(()=>A.combine(left,right(11),config),/200-row limit/);
  assert.equal(JSON.stringify({left,config,good}),before);
  const manyColumns=prefix=>capture(Array.from({length:20},(_,index)=>prefix+index).join(',')+'\n'+Array.from({length:20},()=>"k").join(','));
  const leftWide=manyColumns('L'),rightWide=manyColumns('R');
  assert.equal(A.combine(leftWide,rightWide,append).columnCount,40);
  assert.equal(A.combine(leftWide,rightWide,{operation:"merge",join:"left",leftKey:"L0",rightKey:"R0",expandColumns:rightWide.columns}).columnCount,40);
});

test("F6C enforces the exact UTF-8 result byte boundary without truncating or mutating prior output",()=>{
  const left=capture('Code,Payload\n'+Array.from({length:50},(_,index)=>'K,'+'a'.repeat(index<43?1000:999)).join('\n'));
  const right=capture('Ref,Value\n'+[312,309,309,309].map(length=>'K,'+'b'.repeat(length)).join('\n'));
  const config={operation:"merge",join:"inner",leftKey:"Code",rightKey:"Ref",expandColumns:["Value"]};
  const good=A.combine(left,right,config),encoder=new TextEncoder();
  const bytes=[...good.columns,...good.rows.flat()].reduce((total,value)=>total+(value===null?0:encoder.encode(value).length),0);
  assert.equal(bytes,262144);assert.equal(good.rowCount,200);
  const before=JSON.stringify({left,right,config,good});
  const changed=capture(left.source.replace('a','é'));
  assert.throws(()=>A.combine(changed,right,config),/262144-byte limit/);
  assert.equal(JSON.stringify({left,right,config,good}),before);
});

test("F6C returns detached literal data and frozen metadata, including prototype-looking column names",()=>{
  const left=capture('__proto__,constructor\n001,<script>literal</script>');
  const right=capture('toString,constructor\n001,=SUM(A1:A2)');
  const config={operation:"merge",join:"left",leftKey:"__proto__",rightKey:"toString",expandColumns:["constructor"]};
  const before=JSON.stringify({left,right,config}),output=A.combine(left,right,config);
  assert.deepEqual(output.rows,[["001","<script>literal</script>","=SUM(A1:A2)"]]);
  output.inputs.left.rows[0][0]="changed";output.inputs.right.columns[0]="changed";output.config.expandColumns[0]="changed";
  output.columns[0]="changed";output.rows[0][0]="changed";output.provenance[0].leftRow=99;output.diagnostics.leftMatchCounts[0]=99;
  assert.equal(JSON.stringify({left,right,config}),before);
  assert.equal(A.combine(left,right,config).rows[0][0],"001");
  const list=A.list();list[1].goal.config.expandColumns[0]="changed";
  assert.equal(A.list()[1].goal.config.expandColumns[0],"Category");
  const ex=fixture();ex.lesson.goal.config.leftKey="changed";ex.scenario.title="changed";
  assert.equal(fixture().lesson.goal.config.leftKey,"Code");assert.notEqual(fixture().scenario.title,"changed");
  assert.ok(Object.isFrozen(C.resolveRuntime(runtime)));assert.ok(Object.isFrozen(C.resolveLesson({id:"merge-left-outer",version:1}).goal.config));
});

test("F6C grading separates original sources, operation, settings and current-result freshness",()=>{
  const ex=fixture(),{sources,config,output}=complete(ex),inputs=current(ex);
  const missing=A.grade(ex,null,inputs,config);assert.deepEqual([missing.score,missing.maxScore,missing.passed],[3,4,false]);
  assert.deepEqual(A.grade(ex,output,inputs,null).criteria.map(item=>item.passed),[true,false,false,false]);
  const wrong={...config,join:"inner"},inner=A.combine(sources.left,sources.right,wrong);
  const wrongGrade=A.grade(ex,inner,inputs,wrong);
  assert.equal(wrongGrade.score,3);assert.equal(criterion(wrongGrade,"settings"),false);assert.equal(criterion(wrongGrade,"fresh-result"),true);
  assert.equal(criterion(A.grade(ex,output,inputs,wrong),"fresh-result"),false);
  const appended=A.combine(sources.left,sources.right,append),operationGrade=A.grade(ex,appended,inputs,append);
  assert.deepEqual(operationGrade.criteria.map(item=>item.passed),[true,false,false,true]);
  for(const side of ["left","right"]){
    const changed=copy(inputs);changed[side].text=changed[side].text.replace("00101","00999");
    const own=A.combine(A.capture(changed.left.text,changed.left.settings),A.capture(changed.right.text,changed.right.settings),config);
    const grade=A.grade(ex,own,changed,config);assert.deepEqual([grade.score,grade.passed],[3,false]);
    assert.equal(criterion(grade,"source-records"),false);assert.equal(criterion(grade,"fresh-result"),true);
    assert.equal(criterion(A.grade(ex,output,changed,config),"fresh-result"),false);
  }
  const endings=copy(inputs);endings.left.text=endings.left.text.replace(/\r\n/g,"\n");
  const stale=A.grade(ex,output,endings,config);assert.equal(criterion(stale,"source-records"),true);assert.equal(criterion(stale,"fresh-result"),false);
  const delimiter=copy(inputs);delimiter.right.settings.delimiter=";";assert.equal(A.grade(ex,output,delimiter,config).passed,false);
  const invalid=copy(inputs);invalid.left.settings.headers=false;assert.equal(A.grade(ex,output,invalid,config).score,0);
  assert.equal(A.grade(ex,output,null,config).score,0);
  const appEx=fixture("append-imported-tables"),app=complete(appEx),reverse={...append,order:"right-first"};
  assert.deepEqual(A.grade(appEx,A.combine(app.sources.left,app.sources.right,reverse),current(appEx),reverse).criteria.map(item=>item.passed),[true,true,false,true]);
});

test("F6C forged results, provenance and diagnostics cannot earn fresh-result credit",()=>{
  const ex=fixture("merge-inner-matches","independent"),{config,output}=complete(ex),inputs=current(ex);
  const mutations=[value=>{value.rows[0][0]="changed";},value=>{value.rows[0][4]=null;},
    value=>{value.rowCount=99;},value=>{value.columnCount=99;},value=>{value.columns.reverse();},
    value=>{value.inputs.left.rows[0][0]="changed";},value=>{value.inputs.right.settings.delimiter=",";},
    value=>{value.config.join="left";},value=>{value.provenance[0].rightRow=99;},
    value=>{value.diagnostics.matchedPairs=1;},value=>{value.diagnostics.leftMatchCounts[0]=1;},
    value=>{value.extra=true;},value=>{delete value.rows[0][0];},value=>{value.rows[0].extra=true;},
    value=>{value[Symbol("hidden")]=true;},value=>Object.defineProperty(value,"hidden",{value:true}),
    value=>Object.defineProperty(value.rows[0],"0",{get(){throw Error("must not execute");},enumerable:true})];
  for(const mutate of mutations){const forged=copy(output);mutate(forged);
    assert.equal(criterion(A.grade(ex,forged,inputs,config),"fresh-result"),false);}
  for(const forged of [null,{},[],Object.assign(Object.create(null),output)])
    assert.equal(criterion(A.grade(ex,forged,inputs,config),"fresh-result"),false);
  assert.equal(A.grade(ex,copy(output),inputs,config).passed,true);
});

test("F6C canonical identities and registered goals resist caller-supplied source and goal overrides",()=>{
  const ex=fixture(),{config,output}=complete(ex),inputs=current(ex),override=copy(ex);
  override.sources.left.source="PRIVATE";override.sources.right.source="PRIVATE";
  override.lesson.goal.config=append;override.lesson.runtime={id:"assigned-sum",version:1};override.expectedRows=99;
  assert.equal(A.grade(override,output,inputs,config).passed,true);
  assert.equal(C.gradeCombine(rubric,{...ex,lesson:{...ex.lesson,goal:{}}},output,inputs,config).passed,true);
  const changed=copy(inputs);changed.left.text=changed.left.text.replace("00101","00999");
  override.sources.left.source=changed.left.text;
  const own=A.combine(A.capture(changed.left.text,settings),A.capture(changed.right.text,settings),config);
  assert.equal(criterion(A.grade(override,own,changed,config),"source-records"),false);
  for(const mutate of [value=>{value.lesson.version=2;},value=>{value.dataset.id="other";},
    value=>{value.dataset.version=2;},value=>{value.dataset.extra=true;},value=>{value.scenario.version=2;},
    value=>{value.dataset[Symbol("hidden")]=true;},value=>Object.defineProperty(value.dataset,"hidden",{value:true})]){
    const invalid=copy(ex);mutate(invalid);
    assert.throws(()=>A.grade(invalid,output,inputs,config));assert.throws(()=>A.sourceFile(invalid,"left"));
  }
  for(const args of [["missing","general-office",1,"guided"],["merge-left-outer","missing",1,"guided"],
    ["merge-left-outer","general-office",2,"guided"],["merge-left-outer","general-office","1","guided"],
    ["merge-left-outer","general-office",1,"test"]])assert.throws(()=>A.exercise(...args),/exact combination lesson/);
  assert.throws(()=>C.gradeCombine({...rubric,version:2},ex,output,inputs,config));
  assert.throws(()=>C.gradeCombine({id:"data-transform-foundations",version:1},ex,output,inputs,config));
  assert.throws(()=>C.gradeCombine(rubric,{...ex,lesson:{id:"sum",version:1}},output,inputs,config));
});

test("F6C CSV downloads contain each canonical fictional source and retain separate identities",()=>{
  const names=new Set();
  for(const lesson of A.list())for(const scenario of w.CommonplaceExcelScenarios.list())for(const mode of ["guided","independent"])
    for(const side of ["left","right"]){
      const ex=fixture(lesson.id,mode,scenario.id),file=A.sourceFile({...ex,sources:{left:{source:"PRIVATE"},right:{source:"PRIVATE"}}},side);
      assert.equal(file.filename,`Commonplace-Excel-${scenario.id}-v1-F6C-${lesson.id}-${mode}-${side}.csv`);
      assert.equal(file.mime,"text/csv;charset=utf-8");assert.ok(file.bytes instanceof Uint8Array);
      assert.equal(new TextDecoder("utf-8",{fatal:true}).decode(file.bytes),ex.sources[side].source);
      file.bytes[0]=0;assert.equal(new TextDecoder().decode(A.sourceFile(ex,side).bytes),ex.sources[side].source);
      names.add(file.filename);
    }
  assert.equal(names.size,60);assert.throws(()=>A.sourceFile(fixture(),"output"),/left or right fictional source/);
});

test("F6C preserves released runtime capability sets, F6A/F6B behavior and central SUM publication",()=>{
  for(const [id,version,count] of [["assigned-sum",1,1],["personal-formulas",1,5],["personal-references",1,4],
    ["personal-tables",1,5],["personal-tables",2,5],["personal-decisions",1,1],["personal-conditional-formatting",1,1],
    ["personal-lookups",1,2],["personal-conditional-summaries",1,3],["personal-pivots",1,3],["personal-charts",1,3],
    ["personal-data-import",1,1],["personal-data-transforms",1,3]]){
    const ref={id,version};assert.equal(C.listLessons(ref).length,count,id);
    assert.ok(!C.resolveRuntime(ref).capabilities.some(cap=>cap.startsWith("excel.combine.")),id);
  }
  for(const lesson of A.list())assert.equal(C.resolveCapability(lesson.capability_id).activity_type,undefined);
  assert.equal(C.resolveCapability("excel.sum.b2-b4.v1").activity_type,"sum-column");
  assert.equal(C.evaluateFormula({id:"assigned-sum",version:1},"=SUM(B2:B4)",["1","2","3"]).result,6);
  const source=C.previewDelimitedData({id:"personal-data-import",version:1},'Code,Amount\n001,12.00',settings);
  assert.deepEqual(source.rows,[["001","12.00"]]);
  const transformed=C.transformImportedData({id:"personal-data-transforms",version:1},source,
    {trimColumns:[],removeBlankRows:false,types:[{column:"Code",type:"text"},{column:"Amount",type:"decimal"}],filter:null,keepColumns:["Code","Amount"]});
  assert.deepEqual(transformed.rows,[["001",12]]);
  assert.throws(()=>C.resolveLesson({id:"merge-left-outer",version:2}));
});
