// Disposable-only private section compiler. The old isolated/full bundle is
// unchanged. Build from the repository's existing exact source pin, never from
// caller-supplied HTML, executable records or URL-derived filesystem paths.
import {createHash} from 'node:crypto';
import {createContext,runInContext} from 'node:vm';
import {buildOnlineBundle} from '../excel-online/build.mjs';
import {validateBundle} from '../excel-online/gateway.mjs';
import {CURRICULUM_FIXTURE} from './ea-5r2-curriculum.mjs';

export const SECTION_NAMES=Object.freeze([
 'Excel basics and practice','Formulas','Cell references','Business tables',
 'Decisions, conditional formatting and lookups','Summaries, PivotTables and charts','Data import and Power Query'
]);
const runtimeGroups=[
 [],[['personal-formulas',1]],[['personal-references',1]],[['personal-tables',1],['personal-tables',2]],
 [['personal-decisions',1],['personal-conditional-formatting',1],['personal-lookups',1]],
 [['personal-conditional-summaries',1],['personal-pivots',1],['personal-charts',1]],
 [['personal-data-import',1],['personal-data-transforms',1],['personal-data-combine',1]]
];
const pages=[
 ['Section_1_Study.html'],['Section_2_Study.html'],['Section_3_Study.html'],['Section_4_Study.html'],
 ['Section_5_Study.html','Section_5_Conditional_Formatting.html','Section_5_Lookups.html'],
 ['Section_6_Study.html','Section_6_PivotTables.html','Section_6_Charts.html'],
 ['Section_7_Study.html','Section_7_Transform.html','Section_7_Combine.html','Section_7_Refresh.html']
];
const sectionAssets=[
 ['excel-practice-ribbon.css','excel-operations.js','excel-practice-ribbon.js','excel-guided-lessons.js','excel-guided.js','excel-assessment-lessons.js','excel-assessment.js'],
 ['excel-curriculum.css','excel-formula-foundations.js','excel-formula-page.js'],
 ['excel-curriculum.css','excel-reference-page.css','excel-reference-foundations.js','excel-reference-page.js'],
 ['excel-curriculum.css','excel-table-page.css','excel-table-foundations.js','excel-table-page.js'],
 ['excel-curriculum.css','excel-decision-foundations.js','excel-decision-page.js','excel-conditional-foundations.js','excel-conditional-page.js','excel-lookup-foundations.js','excel-lookup-page.js','excel-f4-workbook-page.js'],
 ['excel-curriculum.css','excel-summary-foundations.js','excel-summary-page.js','excel-summary-workbook-page.js','excel-pivot-foundations.js','excel-pivot-page.js','excel-pivot-workbook-page.js','excel-chart-foundations.js','excel-chart-page.js','excel-chart-workbooks.js','excel-chart-workbook-page.js'],
 ['excel-curriculum.css','excel-import.css','excel-transform.css','excel-combine.css','excel-query.css','excel-import-foundations.js','excel-import-page.js','excel-transform-foundations.js','excel-transform-page.js','excel-combine-foundations.js','excel-combine-page.js','excel-query-foundations.js','excel-query-page.js','excel-query-export.js']
];
const pinned={
 'excel-curriculum.js':'29a8bd46896637f8f2c55fe9318a82a2a07f8958975c21399f28c8779ff85738',
 'excel-tutorial-workbooks.js':'5eb35bee3fb07abb7e02aab018734fe50a3e45b6fd7618d0c52c4e2956ecb493',
 'excel-scenarios.js':'0b1870f3c129786d1af64784ff899399dbc575dc8fff2dcca94eb0f825c30f38'
};
const common=['formula-syntax.js','excel-curriculum.js','excel-scenarios.js','excel-tutorial-workbooks.js','_access.js','_access.css'];
const digest=b=>createHash('sha256').update(b).digest('hex');
const bit=n=>1<<(n-1);
const validMask=m=>Number.isInteger(m)&&m>=1&&m<=127;
const scopePath=(n,file)=>'/excel/section-'+n+'/'+file;
const pageOwner=new Map(pages.flatMap((group,i)=>group.map(p=>[p,i+1])));
const compiled=new WeakSet();
export const isFixtureSectionCurriculum=x=>compiled.has(x);
const sourceLines=(routes,file)=>{
 const b=routes.get('/excel/'+file)?.buffer;
 if(!b||digest(b)!==pinned[file])throw Error('Section source pin drift: '+file);
 return b.toString('utf8').replace(/\r\n?/g,'\n').split('\n');
};
const span=(lines,start,end)=>lines.slice(start-1,end).join('\n')+'\n';
const commonExports='listLessons:ref=>clone(ref===undefined?lessons:resolveRuntime(ref).lessons.map(resolveLesson)),resolveLesson,resolveCapability,resolveRuntime,resolveRubric';
const engineExports=[
 'checkCriterion','evaluateFormula,gradeFormula','parseReferenceFormula,copyReferenceFormula,evaluateReferenceFormula,gradeReferences',
 'createTableState,applyTableAction,tableView,inspectTableValidation,formatTableValue,gradeTables',
 'parseDecisionFormula,evaluateDecisionFormula,gradeDecision,validateConditionalRule,conditionalView,gradeConditional,parseLookupFormula,evaluateLookupFormula,gradeLookup',
 'parseSummaryFormula,evaluateSummaryFormula,gradeSummary,validatePivotLayout,capturePivotSource,pivotView,gradePivot,validateChartConfig,captureChartSource,chartView,gradeChart',
 'previewDelimitedData,gradeImport,transformImportedData,gradeTransform,combineImportedData,gradeCombine'
];
const engineSpans=[[],[[506,526],[1902,1922]],[[527,531],[533,635]],[[64,68],[1598,1854]],[[636,907]],[[908,1188]],[[1189,1597]]];
const run=(code,ctx)=>runInContext(code,ctx,{timeout:2000});
function curriculumProjection(routes,lines,n){
 // Execute only the exact integrity-pinned released source, in a build-only
 // context with no browser, credentials, network or filesystem. Materialize
 // the chosen runtime/lesson/capability/rubric data into the delivered bytes.
 const ctx=createContext(Object.create(null),{codeGeneration:{strings:false,wasm:false}});
 run(routes.get('/excel/formula-syntax.js').buffer.toString('utf8'),ctx);
 run(lines.join('\n'),ctx);
 const refs=JSON.stringify(runtimeGroups[n-1].map(([id,version])=>({id,version})));
 const catalog=JSON.parse(run(
  'JSON.stringify((()=>{const C=CommonplaceExcelCurriculum;const refs='+refs+
  ';const runtimes=refs.map(C.resolveRuntime);const lessons=runtimes.flatMap(r=>C.listLessons({id:r.id,version:r.version}));'+
  'const capabilities=[...new Set(runtimes.flatMap(r=>r.capabilities))].map(C.resolveCapability);'+
  'const rubricRefs=lessons.map(l=>JSON.stringify(l.rubric));'+
  (n===1?'rubricRefs.push(JSON.stringify({id:"worksheet-criteria",version:1}));':'')+
  'const rubrics=[...new Set(rubricRefs)].map(s=>C.resolveRubric(JSON.parse(s)));return {runtimes,lessons,capabilities,rubrics};})())',ctx));
 const declarations=['capabilities','runtimes','rubrics','lessons'].map(k=>'  const '+k+'=freeze('+JSON.stringify(catalog[k])+');\n').join('');
 const code=span(lines,1,24)+declarations+span(lines,485,505)+span(lines,532,532)+
  span(lines,1855,1901)+engineSpans[n-1].map(([a,b])=>span(lines,a,b)).join('')+
  '  global.CommonplaceExcelCurriculum=Object.freeze({'+commonExports+','+engineExports[n-1]+'});\n})(typeof window==="undefined"?globalThis:window);\n';
 // Parse and evaluate the projected definitions before accepting a route.
 const probe=createContext(Object.create(null),{codeGeneration:{strings:false,wasm:false}});
 run(routes.get('/excel/formula-syntax.js').buffer.toString('utf8'),probe);run(code,probe);
 return Buffer.from(code);
}
const workbookSpans=[
 [[32,63],[316,319],[744,765]],[[64,89],[320,323]],[[90,142],[324,327]],
 [[143,262],[328,331]],[[334,507]],[[508,743]],[]
];
const workbookExports=[
 'buildModel,createWorkbook,mount','buildFormulaModel,createFormulaWorkbook','buildReferenceModel,createReferenceWorkbook',
 'buildTableModel,createTableWorkbook','buildF4Model,createF4Workbook,f4WorkbookContext',
 'buildSummaryModel,createSummaryWorkbook,summaryWorkbookContext,buildPivotModel,createPivotWorkbook,pivotWorkbookContext',''
];
function workbookProjection(lines,n){
 const source=span(lines,1,10)+(n===1?span(lines,11,11):'')+
  (n===2?span(lines,12,12):'  const FORMULAS=new Set('+JSON.stringify(n===1?['SUM(B2:B4)']:[])+');\n')+
  (n===3?span(lines,15,20):'  const REFERENCE_FORMULAS=Object.freeze({});\n')+
  (n===6?'':'  const SUMMARY_FORMULAS=Object.freeze({});\n')+
  span(lines,21,31)+span(lines,263,315)+workbookSpans[n-1].map(([a,b])=>span(lines,a,b)).join('')+
  '  global.CommonplaceExcelWorkbookPackaging=Object.freeze({zip,parts,esc,cell,scenarioFor,XML,REL,PKG,MIME});\n'+
  '  global.CommonplaceExcelTutorials=Object.freeze({'+workbookExports[n-1]+'});\n})(window);\n';
 const ctx=createContext(Object.create(null),{codeGeneration:{strings:false,wasm:false}});
 run('globalThis.window=globalThis;',ctx);run(source,ctx);
 return Buffer.from(source);
}
function scenarioProjection(lines,n){
 return Buffer.from(n===1?lines.join('\n'):span(lines,1,15)+
  '  global.CommonplaceExcelScenarios=Object.freeze({list:()=>copy(scenarios),select,total,revisedTotal,matchingTotal});\n})(window);\n');
}
function lessonHtml(original,n,mask,context){
 let html=original.replaceAll('href="/platform/auth/index.html?account"','href="/account"');
 html=html.replaceAll('href="/excel/_access.css"','href="'+scopePath(n,'_access.css')+'"')
  .replaceAll('src="/excel/_access.js"','src="'+scopePath(n,'_access.js')+'"');
 html=html.replace(/href="index\.html(#[A-Za-z0-9_-]+)?"/g,(_,anchor='')=>'href="/excel/index.html'+anchor+'"');
 // Only rewrite exact reviewed navigation anchors, never inline scripts.
 html=html.replace(/<a\b[^>]*\bhref="(Section_[A-Za-z0-9_]+\.html)(#[A-Za-z0-9_-]+)?"[^>]*>[\s\S]*?<\/a>/g,(tag,file,fragment='')=>{
  const target=pageOwner.get(file);if(!target)throw Error('Unreviewed section link');
  return mask&bit(target)?tag.replace('href="'+file+fragment+'"','href="'+scopePath(target,file)+fragment+'"'):'';
 });
 return html.replace('__EA_CONTEXT__',context);
}
function indexHtml(mask,context){
 const links=pages.map((group,i)=>mask&bit(i+1)?'<li><h2>'+SECTION_NAMES[i]+'</h2><ul>'+
  group.map(file=>'<li><a href="'+scopePath(i+1,file)+'">'+file.replace(/^Section_\d+_/,'').replace(/\.html$/,'').replaceAll('_',' ')+'</a></li>').join('')+'</ul></li>':'').join('');
 return '<!doctype html><html lang="en" data-ea-locked><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="cp-ea-context" content="'+context+'"><title>Excel Study</title><style>html[data-ea-locked] body > :not(#ea-gate-status){visibility:hidden!important;pointer-events:none!important}body{font:16px system-ui;max-width:850px;margin:auto;padding:24px}li{margin:12px 0}</style><link rel="stylesheet" href="/excel/_access.css"><script src="/excel/_access.js" defer></script></head><body><aside id="ea-gate-status" role="status">Checking your online access… <a href="/account">Account / reconnect</a></aside><nav id="ea-account"><a href="/account">Account</a> · Online study</nav><main><h1>Excel Study</h1><p>Your approved sections</p><ul>'+links+'</ul></main></body></html>';
}
export async function buildFixtureSectionCurriculum({mode,sourceCommit}={}){
 if(mode!=='disposable-only')throw Error('Disposable section compiler required');
 const bundle=await buildOnlineBundle({configuration:CURRICULUM_FIXTURE,sourceCommit});
 const {routes}=validateBundle(bundle);
 const lines=sourceLines(routes,'excel-curriculum.js'),workbooks=sourceLines(routes,'excel-tutorial-workbooks.js'),scenarios=sourceLines(routes,'excel-scenarios.js');
 if(lines.length!==1982||workbooks.length!==771||scenarios.length!==68)throw Error('Section source line pin drift');
 const assets=new Map();
 for(let n=1;n<=7;n++){
  const allowed=new Set([...common,...sectionAssets[n-1],...pages[n-1]]);
  for(const file of allowed){
   const a=routes.get('/excel/'+file);
   if(!a||a.scope!=='excel')throw Error('Missing reviewed section dependency: '+file);
   let bytes=Buffer.from(a.buffer);
   if(file==='excel-curriculum.js')bytes=curriculumProjection(routes,lines,n);
   if(file==='excel-tutorial-workbooks.js')bytes=workbookProjection(workbooks,n);
   if(file==='excel-scenarios.js')bytes=scenarioProjection(scenarios,n);
   if(file.endsWith('.html')){
    for(const m of bytes.toString('utf8').matchAll(/<(?:script|link)\b[^>]*\b(?:src|href)="([^"]+)"/g)){
     const ref=m[1].replace(/^\/excel\//,'');
     if(!allowed.has(ref)||ref.endsWith('.html'))throw Error('Unreviewed section dependency: '+file+' '+ref);
    }
   }
   assets.set(scopePath(n,file),{n,file,bytes,type:a.type,hashes:a.scriptHashes});
  }
 }
 for(const file of ['_access.js','_access.css']){
  const a=routes.get('/excel/'+file);assets.set('/excel/'+file,{n:0,file,bytes:Buffer.from(a.buffer),type:a.type,hashes:[]});
 }
 const result=Object.freeze({
  has:path=>path==='/excel/index.html'||assets.has(path),
  inventory:()=>[...assets].map(([path,a])=>({path,section:a.n,sha256:digest(a.bytes)})),
  get:(path,mask,context)=>{
   if(!validMask(mask)||!/^[0-9a-f]{64}$/.test(context??''))return null;
   if(path==='/excel/index.html')return {body:indexHtml(mask,context),type:'text/html; charset=utf-8',hashes:[]};
   const a=assets.get(path);
   if(!a||a.n&&!(mask&bit(a.n)))return null;
   return {body:a.file.endsWith('.html')?lessonHtml(a.bytes.toString('utf8'),a.n,mask,context):Buffer.from(a.bytes),type:a.type,hashes:[...a.hashes]};
  }
 });
 compiled.add(result);return result;
}
