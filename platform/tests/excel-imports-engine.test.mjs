import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const w={};
for(const name of ["formula-syntax.js","excel-curriculum.js","excel-scenarios.js","excel-import-foundations.js"])
  new Function("window",readFileSync(new URL("../../Office_work/Excel_study/"+name,import.meta.url),"utf8"))(w);
const A=w.CommonplaceExcelImportFoundations,C=w.CommonplaceExcelCurriculum;
const runtime={id:"personal-data-import",version:1},rubric={id:"data-import-foundations",version:1};
const settings={delimiter:",",headers:true};
const fixture=(mode="guided",scenario="general-office")=>A.exercise("preview-delimited-data",scenario,1,mode);
const criterion=(grade,id)=>grade.criteria.find(item=>item.id===id).passed;
const copy=value=>JSON.parse(JSON.stringify(value));

test("F6A exact lesson contract and ten stable fictional context/mode datasets",()=>{
  assert.deepEqual(A.list().map(item=>[item.id,item.version]),[["preview-delimited-data",1]]);
  const lesson=A.list()[0];
  assert.equal(lesson.capability_id,"excel.import.preview-delimited-data.v1");
  assert.deepEqual(lesson.runtime,runtime);assert.deepEqual(lesson.rubric,rubric);
  assert.equal(C.resolveCapability(lesson.capability_id).engine,"bounded-delimited-import.v1");
  assert.deepEqual(C.resolveRubric(rubric).criteria,["delimiter","headers","fresh-preview","source-records"]);
  assert.deepEqual(C.resolveRuntime(runtime).limits,{bytes:65536,rows:100,columns:20,cell_characters:1000});
  const identities=new Set(),sources=new Set();
  for(const scenario of w.CommonplaceExcelScenarios.list())for(const mode of ["guided","independent"]){
    const ex=fixture(mode,scenario.id),before=JSON.stringify(ex),options={delimiter:ex.delimiter,headers:ex.headers};
    assert.deepEqual(ex.dataset,{id:`f6a-preview-delimited-data-${scenario.id}-${mode}`,version:1});
    assert.equal(ex.delimiter,mode==="guided"?",":";");assert.equal(ex.headers,true);
    assert.equal(ex.expectedRows,6);assert.equal(ex.expectedColumns,4);
    assert.match(ex.context,/Fictional/);
    const preview=A.preview(ex.source,options);
    assert.deepEqual(preview.columns,["Code","Description","Group","Amount"]);
    assert.equal(preview.rowCount,6);assert.equal(preview.columnCount,4);
    assert.ok(preview.rows.every(row=>row.every(value=>typeof value==="string")));
    assert.ok(preview.rows.every(row=>/^0\d{4}$/.test(row[0])));
    assert.ok(preview.rows[0][1].includes(ex.delimiter));assert.match(preview.rows[1][1],/"sample"/);
    assert.ok(preview.rows.some(row=>row[3]==="0.00"));
    const grade=A.grade(ex,preview,ex.source,options);
    assert.deepEqual([grade.score,grade.maxScore,grade.passed],[4,4,true]);
    assert.equal(JSON.stringify(ex),before);
    assert.deepEqual(fixture(mode,scenario.id),ex);
    identities.add(ex.dataset.id);sources.add(ex.source);
  }
  assert.equal(identities.size,10);assert.equal(sources.size,10);
});

test("F6A parses comma, semicolon and tab with quotes, multiline fields and doubled quotes",()=>{
  for(const delimiter of [",",";","\t"]){
    const source=['Code'+delimiter+'Description',
      '00123'+delimiter+'"left'+delimiter+'right"',
      '00456'+delimiter+'"said ""yes""\r\nnext\nlast\rend"'].join('\r\n')+'\r\n';
    const preview=A.preview(source,{delimiter,headers:true});
    assert.deepEqual(preview.rows,[["00123","left"+delimiter+"right"],["00456",'said "yes"\r\nnext\nlast\rend']]);
    assert.equal(preview.source,source);assert.equal(preview.rowCount,2);
  }
  assert.deepEqual(A.preview('A,B\rx,y\rz,w\r',settings).rows,[["x","y"],["z","w"]]);
  assert.deepEqual(A.preview('A,B\nx,y\nz,w\n',settings).rows,[["x","y"],["z","w"]]);
  assert.deepEqual(A.preview('"A","B"\n"",""',settings).rows,[["",""]]);
  assert.deepEqual(A.preview('A,B,C\nx,,',settings).rows,[["x","",""]]);
});

test("F6A preserves literal strings, spaces, Unicode, formula-looking text and the original BOM",()=>{
  const source='\uFEFF Code ,Description,Value,Expression\n00123," café 東京 😀 ",1.2300,"=SUM(A1:A2)"\n00000,1e10,2026-12-01,"+1+2"';
  const preview=A.preview(source,settings);
  assert.equal(preview.source,source);
  assert.equal(preview.byteLength,new TextEncoder().encode(source).length);
  assert.deepEqual(preview.columns,[" Code ","Description","Value","Expression"]);
  assert.deepEqual(preview.rows,[["00123"," café 東京 😀 ","1.2300","=SUM(A1:A2)"],["00000","1e10","2026-12-01","+1+2"]]);
  assert.deepEqual(A.preview('A\n \t value \t ',settings).rows,[[" \t value \t "]]);
  assert.deepEqual(A.preview('A\n\uFEFFvalue',settings).rows,[["\uFEFFvalue"]]);
});

test("F6A explicit header mode preserves data and validates headers without renaming",()=>{
  const noHeaders=A.preview('001,A\n002,B',{delimiter:",",headers:false});
  assert.deepEqual(noHeaders.columns,["Column1","Column2"]);
  assert.deepEqual(noHeaders.rows,[["001","A"],["002","B"]]);
  assert.equal(A.preview('A,B',settings).rowCount,0);
  assert.deepEqual(A.preview('Name,name, Name \nx,y,z',settings).columns,["Name","name"," Name "]);
  assert.throws(()=>A.preview('A,A\nx,y',settings),/Header column 2 duplicates/);
  assert.throws(()=>A.preview('  ,B\nx,y',settings),/Header column 1 is empty/);
  assert.throws(()=>A.preview('A,\nx,y',settings),/Header column 2 is empty/);
  assert.deepEqual(A.preview('""',{delimiter:",",headers:false}).rows,[[""]]);
  for(const source of ["","\uFEFF"])assert.throws(()=>A.preview(source,settings),/Enter delimited text/);
});

test("F6A line endings add no phantom record and interior blank records are not cleaned",()=>{
  for(const ending of ["","\n","\r","\r\n"])
    assert.deepEqual(A.preview('A,B\nx,y'+ending,settings).rows,[["x","y"]]);
  assert.deepEqual(A.preview('A\nx\n\ny\n',settings).rows,[["x"],[""],["y"]]);
  assert.throws(()=>A.preview('A,B\nx,y\n\nz,w',settings),/Row 3 has 1 columns; expected 2/);
  assert.deepEqual(A.preview('A,B\nx,y\n,\n',settings).rows,[["x","y"],["",""]]);
});

test("F6A rejects malformed quotes, ragged records, controls and invalid Unicode with useful errors",()=>{
  for(const [source,pattern] of [
    ['A,B\nx,"unterminated',/Row 2, column 2 has an unclosed/],
    ['A,B\nx,"closed"tail',/Row 2, column 2: a closing quote/],
    ['A,B\nx,"closed" ',/Row 2, column 2: a closing quote/],
    ['A,B\nx,un"quoted',/Row 2, column 2: a quote must begin/],
    ['A,B\nx',/Row 2 has 1 columns; expected 2/],
    ['A,B\nx,y,z',/Row 2 has 3 columns; expected 2/],
  ])assert.throws(()=>A.preview(source,settings),pattern);
  for(const code of [...Array.from({length:32},(_,i)=>i).filter(i=>![9,10,13].includes(i)),127,128,159])
    assert.throws(()=>A.preview('A\nvalue'+String.fromCharCode(code),settings),/Row 2 contains an unsupported control character/);
  for(const bad of ['\uD800','\uDC00'])assert.throws(()=>A.preview('A\n'+bad,settings),/Row 2 contains invalid Unicode/);
});

test("F6A enforces the exact 64 KiB UTF-8 boundary without truncation",()=>{
  const rows=Array.from({length:4},()=>Array(20).fill('x'.repeat(818)));
  rows[0][0]+='x'.repeat(17);
  const source=rows.map(row=>row.join(',')).join('\n');
  assert.equal(new TextEncoder().encode(source).length,65536);
  const preview=A.preview(source,{delimiter:",",headers:false});
  assert.equal(preview.byteLength,65536);assert.deepEqual(preview.rows,rows);
  for(const oversized of [source+'x','語'+source.slice(1)])
    assert.throws(()=>A.preview(oversized,{delimiter:",",headers:false}),/65536-byte/);
  assert.throws(()=>A.preview('\uFEFF'+source,{delimiter:",",headers:false}),/65536-byte/);
});

test("F6A bounds data rows independently of headers, columns and Unicode cell characters",()=>{
  const hundred=Array.from({length:100},(_,index)=>String(index)).join('\n');
  assert.equal(A.preview('Header\n'+hundred+'\n',settings).rowCount,100);
  assert.equal(A.preview(hundred+'\n',{delimiter:",",headers:false}).rowCount,100);
  assert.throws(()=>A.preview('Header\n'+hundred+'\n100',settings),/Row 102 exceeds the 100-data-row/);
  assert.throws(()=>A.preview(hundred+'\n100',{delimiter:",",headers:false}),/Row 101 exceeds the 100-data-row/);
  const twenty=Array.from({length:20},(_,index)=>'H'+index).join(',');
  assert.equal(A.preview(twenty+'\n'+twenty,settings).columnCount,20);
  assert.throws(()=>A.preview(twenty+',extra',settings),/Row 1 exceeds the 20-column/);
  assert.throws(()=>A.preview(twenty+'\n'+twenty+',extra',settings),/Row 2 exceeds the 20-column/);
  for(const char of ['x','語','😀']){
    assert.equal(Array.from(A.preview('Header\n'+char.repeat(1000),settings).rows[0][0]).length,1000);
    assert.throws(()=>A.preview('Header\n'+char.repeat(1001),settings),/Row 2, column 1 exceeds the 1000-character/);
  }
  assert.equal(A.preview('Header\n"'+'""'.repeat(1000)+'"',settings).rows[0][0],'"'.repeat(1000));
});

test("F6A rejects implicit or unsupported settings, source types and runtime versions",()=>{
  for(const invalid of [undefined,null,[],{}, {delimiter:",",headers:1},{delimiter:",",headers:"true"},
    {delimiter:"comma",headers:true},{delimiter:"|",headers:true},{delimiter:"",headers:true},
    {delimiter:",",headers:true,trim:true},Object.create({delimiter:",",headers:true})])
    assert.throws(()=>A.preview('A\nx',invalid),/Choose comma, semicolon or tab/);
  for(const source of [null,[],{},42,new String('A\nx')])assert.throws(()=>A.preview(source,settings),/must be text/);
  for(const ref of [{id:runtime.id,version:2},{id:runtime.id,version:"1"},{...runtime,latest:true},{id:"assigned-sum",version:1}])
    assert.throws(()=>C.previewDelimitedData(ref,'A\nx',settings));
  for(const args of [["missing","general-office",1,"guided"],["preview-delimited-data","missing",1,"guided"],
    ["preview-delimited-data","general-office",2,"guided"],["preview-delimited-data","general-office","1","guided"],
    ["preview-delimited-data","general-office",1,"test"]])assert.throws(()=>A.exercise(...args),/exact import lesson/);
});

test("F6A detached previews and assessment leave their inputs unchanged",()=>{
  const ex=fixture(),options=Object.freeze({...settings}),preview=A.preview(ex.source,options);
  assert.notEqual(preview.settings,options);
  const before=JSON.stringify({ex,preview,options});
  A.grade(ex,preview,ex.source,options);
  assert.equal(JSON.stringify({ex,preview,options}),before);
  const again=A.preview(ex.source,options);
  again.rows[0][0]='changed';again.columns[0]='changed';again.settings.headers=false;
  assert.equal(preview.rows[0][0],'00101');assert.equal(preview.columns[0],'Code');assert.equal(preview.settings.headers,true);
  assert.throws(()=>A.preview('A,B\nbad',options));
  assert.equal(JSON.stringify({ex,preview,options}),before);
});

test("F6A partial credit distinguishes settings, fresh previews and original records",()=>{
  const ex=fixture(),preview=A.preview(ex.source,settings);
  const missing=A.grade(ex,null,ex.source,settings);
  assert.deepEqual([missing.score,missing.maxScore,missing.passed],[2,4,false]);
  assert.equal(criterion(missing,'fresh-preview'),false);assert.equal(criterion(missing,'source-records'),false);
  const noHeaders={...settings,headers:false},unheaded=A.preview(ex.source,noHeaders);
  const wrongHeaders=A.grade(ex,unheaded,ex.source,noHeaders);
  assert.equal(wrongHeaders.score,2);assert.equal(criterion(wrongHeaders,'headers'),false);
  assert.equal(criterion(wrongHeaders,'fresh-preview'),true);assert.equal(criterion(wrongHeaders,'source-records'),false);
  const wrongDelimiter=A.grade(ex,preview,ex.source,{delimiter:';',headers:true});
  assert.equal(wrongDelimiter.score,1);assert.equal(criterion(wrongDelimiter,'delimiter'),false);
  const changed=ex.source.replace('12.00','99.00'),fresh=A.preview(changed,settings);
  const altered=A.grade(ex,fresh,changed,settings);
  assert.equal(altered.score,3);assert.equal(criterion(altered,'fresh-preview'),true);
  assert.equal(criterion(altered,'source-records'),false);
  const stale=A.grade(ex,preview,changed,settings);
  assert.equal(stale.score,2);assert.equal(criterion(stale,'fresh-preview'),false);
  assert.equal(criterion(A.grade(ex,preview,ex.source+'\r\n',settings),'fresh-preview'),false);
  assert.equal(A.grade(ex,preview,'A,B\nwrong',settings).passed,false);
  assert.equal(A.grade(ex,preview,ex.source,{delimiter:',',headers:'yes'}).score,0);
});

test("F6A forged or mutated derived preview fields cannot pass assessment",()=>{
  const ex=fixture('independent'),options={delimiter:ex.delimiter,headers:true},valid=A.preview(ex.source,options);
  const mutations=[
    value=>{value.rows[0][0]='123';},value=>{value.columns[0]='Wrong';},
    value=>{value.rowCount=99;},value=>{value.columnCount=99;},value=>{value.byteLength+=1;},
    value=>{value.source+=' ';},value=>{value.settings.headers=false;},value=>{value.settings.delimiter=',';},
    value=>{value.extra=true;},value=>{delete value.rows[0][0];},value=>{value.rows[0].extra='ignored';},
    value=>{value.rows[0][0]=123;},value=>{value.settings.extra=true;},value=>{value.rows=[];},
  ];
  for(const mutate of mutations){
    const forged=copy(valid);mutate(forged);
    const grade=A.grade(ex,forged,ex.source,options);
    assert.equal(grade.passed,false);assert.equal(criterion(grade,'fresh-preview'),false);
    assert.equal(criterion(grade,'source-records'),false);
  }
  for(const fake of [null,{},[],{...valid,rows:[["invented"]]},Object.assign(Object.create(null),valid)])
    assert.equal(A.grade(ex,fake,ex.source,options).passed,false);
  assert.equal(A.grade(ex,copy(valid),ex.source,options).passed,true);
});

test("F6A grade resolves registered goals and canonical sample identity instead of caller overrides",()=>{
  const ex=fixture(),changed=ex.source.replace('12.00','99.00'),override=copy(ex);
  override.source=changed;override.delimiter=';';override.headers=false;
  override.lesson.goal={headers:false,rows:1,columns:1,preserve_records:false};
  override.lesson.runtime={id:'assigned-sum',version:1};
  const preview=A.preview(changed,settings);
  const grade=A.grade(override,preview,changed,settings);
  assert.equal(grade.score,3);assert.equal(criterion(grade,'source-records'),false);
  assert.equal(A.grade(override,A.preview(ex.source,settings),ex.source,settings).passed,true);
  const coreOverride={...ex,lesson:{...ex.lesson,goal:{headers:false,rows:1,columns:1}}};
  assert.equal(C.gradeImport(rubric,coreOverride,A.preview(ex.source,settings),ex.source,settings).passed,true);
  for(const mutate of [value=>{value.lesson.version=2;},value=>{value.dataset.version=2;},
    value=>{value.dataset.id='other';},value=>{value.dataset.extra=true;},value=>{value.scenario.version=2;}]){
    const invalid=copy(ex);mutate(invalid);
    assert.throws(()=>A.grade(invalid,preview,changed,settings));assert.throws(()=>A.sourceFile(invalid));
  }
  assert.throws(()=>C.gradeImport({...rubric,version:2},ex,null,ex.source,settings));
  assert.throws(()=>C.gradeImport({id:'assigned-practice',version:1},ex,null,ex.source,settings));
  assert.throws(()=>C.gradeImport(rubric,{...ex,lesson:{id:'sum',version:1}},null,ex.source,settings));
});

test("F6A sample exports contain only canonical fictional UTF-8 source and detached bytes",()=>{
  for(const scenario of w.CommonplaceExcelScenarios.list())for(const mode of ['guided','independent']){
    const ex=fixture(mode,scenario.id),file=A.sourceFile({...ex,source:'PRIVATE USER TEXT'});
    assert.equal(file.filename,`Commonplace-Excel-${scenario.id}-v1-F6A-${mode}.csv`);
    assert.equal(file.mime,'text/csv;charset=utf-8');assert.ok(file.bytes instanceof Uint8Array);
    assert.equal(new TextDecoder('utf-8',{fatal:true}).decode(file.bytes),ex.source);
    assert.equal(new TextDecoder().decode(file.bytes).includes('PRIVATE'),false);
    file.bytes[0]=0;
    assert.equal(new TextDecoder().decode(A.sourceFile(ex).bytes),ex.source);
  }
});

test("F6A registration leaves existing runtime capabilities and central SUM behavior unchanged",()=>{
  const old=[['assigned-sum',1,1],['personal-formulas',1,5],['personal-references',1,4],
    ['personal-tables',1,5],['personal-tables',2,5],['personal-decisions',1,1],
    ['personal-conditional-formatting',1,1],['personal-lookups',1,2],
    ['personal-conditional-summaries',1,3],['personal-pivots',1,3],['personal-charts',1,3]];
  for(const [id,version,count] of old){
    const ref={id,version};
    assert.equal(C.listLessons(ref).length,count,id);
    assert.ok(!C.resolveRuntime(ref).capabilities.includes('excel.import.preview-delimited-data.v1'),id);
    assert.ok(!C.listLessons(ref).some(lesson=>lesson.id==='preview-delimited-data'),id);
  }
  assert.equal(C.resolveCapability('excel.sum.b2-b4.v1').activity_type,'sum-column');
  assert.equal(C.resolveCapability('excel.import.preview-delimited-data.v1').activity_type,undefined);
  assert.equal(C.evaluateFormula({id:'assigned-sum',version:1},'=SUM(B2:B4)',['1','2','3']).result,6);
  assert.throws(()=>C.resolveLesson({id:'preview-delimited-data',version:2}));
});
