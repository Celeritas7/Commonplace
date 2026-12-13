// Private, repository-independent scoped asset runtime. No compiler, filesystem or network.
import {createHash} from 'node:crypto';
export const SECTION_NAMES=Object.freeze([
 'Excel basics and practice','Formulas','Cell references','Business tables',
 'Decisions, conditional formatting and lookups','Summaries, PivotTables and charts','Data import and Power Query'
]);
export const pages=[
 ['Section_1_Study.html'],['Section_2_Study.html'],['Section_3_Study.html'],['Section_4_Study.html'],
 ['Section_5_Study.html','Section_5_Conditional_Formatting.html','Section_5_Lookups.html'],
 ['Section_6_Study.html','Section_6_PivotTables.html','Section_6_Charts.html'],
 ['Section_7_Study.html','Section_7_Transform.html','Section_7_Combine.html','Section_7_Refresh.html']
];
export const sectionAssets=[
 ['excel-practice-ribbon.css','excel-operations.js','excel-practice-ribbon.js','excel-guided-lessons.js','excel-guided.js','excel-assessment-lessons.js','excel-assessment.js'],
 ['excel-curriculum.css','excel-formula-foundations.js','excel-formula-page.js'],
 ['excel-curriculum.css','excel-reference-page.css','excel-reference-foundations.js','excel-reference-page.js'],
 ['excel-curriculum.css','excel-table-page.css','excel-table-foundations.js','excel-table-page.js'],
 ['excel-curriculum.css','excel-decision-foundations.js','excel-decision-page.js','excel-conditional-foundations.js','excel-conditional-page.js','excel-lookup-foundations.js','excel-lookup-page.js','excel-f4-workbook-page.js'],
 ['excel-curriculum.css','excel-summary-foundations.js','excel-summary-page.js','excel-summary-workbook-page.js','excel-pivot-foundations.js','excel-pivot-page.js','excel-pivot-workbook-page.js','excel-chart-foundations.js','excel-chart-page.js','excel-chart-workbooks.js','excel-chart-workbook-page.js'],
 ['excel-curriculum.css','excel-import.css','excel-transform.css','excel-combine.css','excel-query.css','excel-import-foundations.js','excel-import-page.js','excel-transform-foundations.js','excel-transform-page.js','excel-combine-foundations.js','excel-combine-page.js','excel-query-foundations.js','excel-query-page.js','excel-query-export.js']
];
export const common=['formula-syntax.js','excel-curriculum.js','excel-scenarios.js','excel-tutorial-workbooks.js','_access.js','_access.css'];
export const digest=b=>createHash('sha256').update(b).digest('hex');
const bit=n=>1<<(n-1);
const validMask=m=>Number.isInteger(m)&&m>=1&&m<=127;
export const scopePath=(n,file)=>'/excel/section-'+n+'/'+file;
const pageOwner=new Map(pages.flatMap((group,i)=>group.map(p=>[p,i+1])));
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

for(const group of [...pages,...sectionAssets])Object.freeze(group);
Object.freeze(pages);Object.freeze(sectionAssets);Object.freeze(common);
const mime={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8'};
const expected=new Map();
for(let n=1;n<=7;n++)for(const file of new Set([...common,...sectionAssets[n-1],...pages[n-1]]))expected.set(scopePath(n,file),{n,file});
for(const file of ['_access.js','_access.css'])expected.set('/excel/'+file,{n:0,file});
const scoped=new WeakMap();
const hash=s=>"'sha256-"+createHash('sha256').update(s,'utf8').digest('base64')+"'";
const hex=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const commit=x=>typeof x==='string'&&/^[0-9a-f]{40}$/.test(x);
const keys=(x,k)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const bad=()=>{throw Error('PRIVATE_SECTION_PACKAGE_INVALID');};
export const isFixtureSectionCurriculum=x=>scoped.has(x);
export function createSectionRuntime(input,{sourceCommit,manifestRevision}={}){
 if(!(input instanceof Map)||input.size!==expected.size||!commit(sourceCommit)||!hex(manifestRevision))bad();
 const assets=new Map();let total=0;
 for(const [path,a] of input){
  const e=expected.get(path);
  if(!e||a.n!==e.n||a.file!==e.file||!Buffer.isBuffer(a.bytes)||!a.bytes.length||a.bytes.length>1500000||
    a.type!==mime[e.file.split('.').at(-1)]||!Array.isArray(a.hashes))bad();
  const bytes=Buffer.from(a.bytes),hashes=[...a.hashes];
  total+=bytes.length;if(total>12*1024*1024)bad();
  if(e.file.endsWith('.html')){
   const html=bytes.toString('utf8');
   const actual=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter(x=>!/\bsrc\s*=/.test(x[1])).map(x=>hash(x[2]));
   if(html.split('__EA_CONTEXT__').length!==2||JSON.stringify(actual)!==JSON.stringify(hashes))bad();
  }else if(hashes.length)bad();
  assets.set(path,{...e,bytes,type:a.type,hashes});
 }
 const result=Object.freeze({
  has:path=>path==='/excel/index.html'||assets.has(path),
  inventory:()=>[...assets].map(([path,a])=>({path,section:a.n,sha256:digest(a.bytes)})),
  get:(path,mask,context)=>{
   if(!validMask(mask)||!hex(context))return null;
   if(path==='/excel/index.html')return {body:indexHtml(mask,context),type:mime.html,hashes:[]};
   const a=assets.get(path);if(!a||a.n&&!(mask&bit(a.n)))return null;
   return {body:a.file.endsWith('.html')?lessonHtml(a.bytes.toString('utf8'),a.n,mask,context):Buffer.from(a.bytes),type:a.type,hashes:[...a.hashes]};
  }
 });
 scoped.set(result,{sourceCommit,manifestRevision,assets});return result;
}
// The bytes are function-private data, not a browser response or public manifest.
// The expected package digest must come from separately reviewed build evidence.
export function sealSectionRuntime(runtime){
 const record=scoped.get(runtime);if(!record)bad();
 const {sourceCommit,manifestRevision,assets}=record;
 return Buffer.from(JSON.stringify({version:1,sourceCommit,manifestRevision,
  entries:[...assets].sort(([a],[b])=>a.localeCompare(b)).map(([path,a])=>({
   path,section:a.n,type:a.type,bytes:a.bytes.toString('base64'),sha256:digest(a.bytes),hashes:a.hashes
  }))}));
}
export function restoreSectionRuntime(bytes,{expectedSha256,sourceCommit,manifestRevision}={}){
 if(!Buffer.isBuffer(bytes)||bytes.length>16*1024*1024||!hex(expectedSha256)||digest(bytes)!==expectedSha256||
   !commit(sourceCommit)||!hex(manifestRevision))bad();
 let pack;try{pack=JSON.parse(bytes.toString('utf8'));}catch{bad();}
 if(!keys(pack,['version','sourceCommit','manifestRevision','entries'])||pack.version!==1||pack.sourceCommit!==sourceCommit||
   pack.manifestRevision!==manifestRevision||!Array.isArray(pack.entries)||pack.entries.length!==expected.size)bad();
 const assets=new Map();
 for(const row of pack.entries){
  if(!keys(row,['path','section','type','bytes','sha256','hashes'])||assets.has(row.path)||
    typeof row.bytes!=='string'||row.bytes.length>2000000||!hex(row.sha256))bad();
  const e=expected.get(row.path),b=Buffer.from(row.bytes,'base64');
  if(!e||e.n!==row.section||b.toString('base64')!==row.bytes||digest(b)!==row.sha256)bad();
  assets.set(row.path,{...e,bytes:b,type:row.type,hashes:row.hashes});
 }
 return createSectionRuntime(assets,{sourceCommit,manifestRevision});
}
