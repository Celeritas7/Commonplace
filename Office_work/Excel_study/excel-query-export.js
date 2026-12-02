/* F6E: explicit local typed XLSX snapshots, not native Power Query connections. */
(function(global){
  'use strict';
  const A=global.CommonplaceExcelQueryFoundations,P=global.CommonplaceExcelWorkbookPackaging;
  if(!A||!P)throw Error('Load query foundations and workbook packaging first.');
  const runtime=Object.freeze({id:'personal-query-output',version:1});
  const lesson=Object.freeze({id:'export-query-output',version:1,runtime,rubric:Object.freeze({id:'query-output-foundations',version:1})});
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  function readiness(state){
    if(!state?.last||!state.saved)return {ready:false,reason:'Create a query before exporting its output.'};
    if(state.error||!state.fresh)return {ready:false,reason:'Source or refresh is out of date. Restore a valid source and refresh before exporting.'};
    if(state.unsaved)return {ready:false,reason:'Draft instructions differ. Restore the saved choices or create a new successful query before exporting.'};
    return {ready:true,reason:'Current result and saved instructions match. The workbook will contain this successful snapshot.'};
  }
  // SpreadsheetML uses _xHHHH_ escape sequences. Protect literal occurrences
  // and encode CR before XML normalization. Reject rather than strip invalid XML.
  function textCell(value){
    if(typeof value!=='string'||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/u.test(value)||
       Array.from(value).some(c=>{const n=c.codePointAt(0);return n>=0xd800&&n<=0xdfff;}))
      throw Error('Output contains text that cannot be represented safely in an Excel worksheet. Correct the source and refresh.');
    return value.replace(/_x[0-9a-f]{4}_/gi,token=>'_x005F_'+token.slice(1)).replace(/\r/g,'_x000D_');
  }
  function valueCell(value,kind){
    if(kind==='text'&&typeof value==='string')return P.cell(textCell(value));
    if(['whole','decimal'].includes(kind)&&(value===null||typeof value==='number'&&Number.isFinite(value)))return P.cell(value);
    throw Error('The output value does not match its declared type.');
  }
  function validated(state,text,draft){
    const ready=readiness(state);
    if(!ready.ready)throw Error(ready.reason);
    // Recompute with the pinned F6D recipe, not caller-supplied rows or counts.
    const result=A.run(state.saved,text);
    const draftResult=A.run(draft,text);
    if(!same(result.recipe,draftResult.recipe)||!same(result,state.last)||!same(result.recipe,state.saved))
      throw Error('Output no longer matches the current source and saved instructions. Refresh before exporting.');
    return result;
  }
  function createWorkbook(state,text,draft,scenarioId,version,mode){
    const ex=A.exercise(scenarioId,version,mode),result=validated(state,text,draft),q=result.recipe.options;
    const rows=[result.columns.map(h=>P.cell(textCell(h),1)),...result.rows.map(row=>row.map((value,i)=>valueCell(value,result.columnTypes[i].type)))];
    const info=[
      ['Query output snapshot','Static values only — not a live Power Query connection.'],
      ['Context',ex.scenario.title+' · '+mode],
      ['Export contract',runtime.id+'@'+runtime.version],
      ['Rows',result.rowCount],['Columns',result.columnCount],
      ['Source delimiter',result.recipe.delimiter===','?'Comma':result.recipe.delimiter===';'?'Semicolon':'Tab'],
      ['Applied steps','Trim: '+(q.trim?'Description, Group':'skipped')+'; remove blank rows: '+(q.removeBlank?'yes':'no')+
        '; types: '+result.columnTypes.map(c=>c.column+' = '+c.type).join(', ')+'; filter: '+(q.group===null?'all groups':q.group)+'; keep: '+result.columns.join(', ')],
      ['Text and numbers','Codes and text remain literal text. Numeric values use General format; missing numeric values are blank cells.'],
      ['Empty text','Stored as an empty inline string; native Excel may normalize it after saving.'],
      ['Use in Excel','Open the result sheet, inspect the row count and types, then select the header and result range to insert a table or create a report.'],
      ['Refresh','To update this file, return to the browser query, refresh a valid source, and export a new snapshot.'],
      ['Privacy','Only the selected result rows and query metadata are included. No original source register, account or learning history.']
    ];
    const sheets=[
      {name:'Query result',rows,widths:result.columns.map(h=>h==='Description'?44:h==='Code'?18:22),heights:[]},
      {name:'Read me',rows:info.map((row,i)=>row.map((v,j)=>P.cell(typeof v==='string'?textCell(v):v,i===0?1:j===0?7:typeof v==='number'?0:6))),
        widths:[24,80],heights:[28,30,22,22,22,22,75,48,38,48,48,48]}
    ];
    return {filename:'Commonplace-Excel-'+ex.scenario.id+'-v1-F6E-'+mode+'-query-output.xlsx',mime:P.MIME,
      bytes:P.zip(P.parts({scenario:ex.scenario,sheets})),rowCount:result.rowCount,columnCount:result.columnCount};
  }
  function grade(state,text,draft,scenarioId,version,mode,exportedSnapshot,answer){
    const ex=A.exercise(scenarioId,version,mode);
    let result=null;
    try{result=validated(state,text,draft);}catch{}
    const expected=A.run(ex.expected,ex.updated);
    const criteria=[
      {id:'current-revised-output',label:'Current saved query matches the canonical revised example',passed:!!result&&same(result,expected)},
      {id:'snapshot-export',label:'Requested a typed workbook export of the current successful result',passed:!!result&&exportedSnapshot===state.last},
      {id:'static-output',label:'Recognized that a new snapshot must be exported after refreshing the browser query',passed:answer==='new-export'}
    ];
    const score=criteria.filter(c=>c.passed).length;
    return {score,maxScore:criteria.length,passed:score===criteria.length,criteria};
  }
  global.CommonplaceExcelQueryOutput=Object.freeze({runtime,lesson,readiness,createWorkbook,grade});
})(window);
