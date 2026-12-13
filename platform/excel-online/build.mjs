// EA-3 preparation: a private in-memory route bundle, never a public static root.
import {readFile,realpath} from 'node:fs/promises';
import {resolve,dirname,relative,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {validateOnlineConfiguration,projectNamespace} from '../auth/configuration.mjs';
import {buildOriginalLearningOverrides} from '../acceptance/ea-5r7-original-build.mjs';

export const repositoryRoot=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const sourceDir='Office_work/Excel_study/';
const pin=JSON.parse(await readFile(new URL('./curriculum-source.json',import.meta.url),'utf8'));
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const cspHash=text=>"'sha256-"+createHash('sha256').update(text,'utf8').digest('base64')+"'";
const mime={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',mjs:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8'};
const extension=p=>p.split('.').at(-1);
export const publicRoutes=new Set(['/platform/auth/index.html','/platform/auth/entry.mjs','/platform/auth/config.mjs',
 '/platform/auth/configuration.mjs','/platform/auth/client.mjs','/platform/auth/login.mjs',
 '/platform/vendor/supabase.mjs','/platform/admin/studio.css','/platform/offline/saved-owner.mjs',
 '/platform/excel-online/session-bridge.mjs']);
const allowedAdminSource=p=>/^platform\/(?:admin|materials|content|prompts|lib)\/[A-Za-z0-9_-]+\.mjs$/.test(p)||
 /^Office_work\/Excel_study\/(?:curriculum\.mjs|excel-curriculum\.js|formula-syntax\.js)$/.test(p);
const exact=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Unreviewed curriculum structure: '+a.slice(0,100));return s.replace(a,()=>b)};
async function source(path){
 const full=resolve(repositoryRoot,path),actual=await realpath(full);
 if(!actual.startsWith(await realpath(repositoryRoot)+sep)||actual!==full)throw Error('Source escaped reviewed tree');
 return readFile(full);
}
function compileLesson(original,path,known){
 let html=original.replace(/\r\n?/g,'\n');
 html=exact(html,'<script src="../../_lib/gate.js"></script>','');
 html=html.replaceAll('href="../../index.html"','href="/excel/index.html"')
   .replaceAll('href="../index.html"','href="/excel/index.html"')
   .replaceAll('>Office Work</a>','>Excel Study</a>')
   .replaceAll('>Back to Office Work</a>','>Back to Excel Study</a>');
 if(path==='index.html'){
  for(const tag of ['<link rel="manifest" href="pwa/manifest.json">','<link rel="apple-touch-icon" href="pwa/icon-192.png">','<meta name="apple-mobile-web-app-capable" content="yes">','<link rel="stylesheet" href="excel-offline.css">','<script src="offline-entry.js"></script>','<script src="excel-offline.js"></script>'])
   html=exact(html,tag,'');
  const block=html.match(/<section class="excel-offline" id="excel-offline"[\s\S]*?<\/section>/g);
  if(block?.length!==1)throw Error('Offline block drift');
  html=exact(html,block[0],'<section class="panel"><h2>Online study</h2><p>Use your approved Google account while connected. Practice stays in this page; workbook and CSV downloads remain available.</p></section>');
  const vba=html.match(/<a class="related" href="\.\.\/VBA_macros\/Section_1_Study\.html">[\s\S]*?<\/a>/g);
  if(vba?.length!==1)throw Error('Unreviewed VBA link');
  html=exact(html,vba[0],'');
 }
 if(path==='Section_1_Study.html'){
  // Do not read or write the old personal preview key on the learner origin.
  html=exact(html,"  const key='commonplace_excel_preview_v1';\n",'');
  const persistence="  try {\n    const saved=JSON.parse(localStorage.getItem(key)||'{}');\n    for(const k of Object.keys(state)) if(Array.isArray(saved[k])) state[k]=saved[k];\n  } catch(e) {}\n  function save(){try{localStorage.setItem(key,JSON.stringify(state));}catch(e){}}";
  html=exact(html,persistence,'  function save(){} // Online-only: current page memory.');
 }
 // Every page starts locked even if a later protected CSS request is denied.
 // The HTTP gateway remains the actual security boundary.
 const initialLock='<style>html[data-ea-locked] body > :not(#ea-gate-status){visibility:hidden!important;pointer-events:none!important}</style>';
 html=html.replace(/<html\b/, '<html data-ea-locked');
 html=exact(html,'</head>','<meta name="cp-ea-context" content="__EA_CONTEXT__">'+initialLock+'<link rel="stylesheet" href="/excel/_access.css"><script src="/excel/_access.js" defer></script></head>');
 const bodyTag=html.match(/<body\b[^>]*>/i)?.[0];
 if(!bodyTag)throw Error('Missing body');
 html=exact(html,bodyTag,bodyTag+'<aside id="ea-gate-status" role="status">Checking your online access… <a href="/platform/auth/index.html?account">Account / reconnect</a></aside><nav id="ea-account"><a href="/platform/auth/index.html?account">Account</a><span> · Online study</span></nav>');
 if(/\b(?:localStorage|sessionStorage|indexedDB|serviceWorker)\s*[.\[]/.test(html))throw Error('Unexpected saved-state API in '+path);
 if(/\s(?:on[a-z]+)\s*=/i.test(html)||/<base\b|<iframe\b|<object\b|<embed\b/i.test(html))throw Error('Unexpected active HTML: '+path);
 // Check all literal resource and navigation URLs, including every local script.
 for(const [,kind,value] of html.matchAll(/\b(href|src)\s*=\s*["']([^"']+)["']/gi)){
  if(value.startsWith('#'))continue;
  if(kind.toLowerCase()==='href'&&/^https:\/\/(?:support|learn)\.microsoft\.com\//.test(value))continue;
  const base=value.split(/[?#]/)[0];
  if(value==='/platform/auth/index.html?account'||base==='/excel/index.html'||base==='/excel/_access.js'||base==='/excel/_access.css')continue;
  if(!known.has(base)||!/^[A-Za-z0-9_.-]+$/.test(base))throw Error('Unreviewed URL '+value+' in '+path);
 }
 // The only executable inline blocks are the pinned original lesson controllers.
 const hashes=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
  .filter(m=>!/\bsrc\s*=/.test(m[1])).map(m=>cspHash(m[2]));
 return {bytes:Buffer.from(html),hashes};
}
function checkLessonCode(text,path,known){
 if(/\b(?:localStorage|sessionStorage|indexedDB|serviceWorker)\s*[.\[]/.test(text)||
 /\b(?:fetch|XMLHttpRequest|WebSocket|sendBeacon)\s*\(/.test(text))throw Error('Unexpected network or persistence API: '+path);
 if(path.endsWith('.css')){
  for(const m of text.matchAll(/url\(\s*['"]?([^)'"]+)['"]?\s*\)/gi)){
   if(!m[1].startsWith('data:')&&!known.has(m[1]))throw Error('Unexpected CSS resource: '+path);
  }
  if(/@import\b/i.test(text))throw Error('Unexpected CSS import');
 }
}
export async function buildOnlineBundle({configuration,sourceCommit,originalLearning=false}){
 const config=validateOnlineConfiguration(configuration);
 if(typeof originalLearning!=='boolean')throw Error('Explicit original learning build selection required');
 if(!/^[a-f0-9]{40}$/.test(sourceCommit))throw Error('Reviewed source commit required');
 const entries=new Map();
 function add(route,bytes,scope,hashes=[]){
  if(!/^\/[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)*$/.test(route)||route.split('/').some(s=>s==='.'||s==='..')||!mime[extension(route)]||entries.has(route))throw Error('Duplicate or unsafe route');
  const b=Buffer.from(bytes);
  entries.set(route,{route,scope,type:mime[extension(route)],sha256:digest(b),bytes:b.toString('base64'),scriptHashes:hashes});
 }
 const manifest=JSON.parse(await source(sourceDir+'offline-assets.json'));
 if(manifest.revision!==pin.manifest_revision||manifest.files.length!==pin.assets.length+pin.excluded.length)throw Error('Curriculum release changed; review a new pin');
 const expected=new Map(manifest.files.map(x=>[x.url,x]));
 const known=new Set(pin.assets.map(x=>x.path));
 if(known.size!==pin.assets.length||pin.assets.filter(x=>x.path.endsWith('.html')).length!==15)throw Error('Incomplete seven-section source inventory');
 for(const p of pin.excluded)if(!expected.has(p))throw Error('Excluded source changed');
 const originals=new Map();
 for(const f of pin.assets){
  if(!/^[A-Za-z0-9_.-]+\.(?:html|js|css)$/.test(f.path)||f.path.startsWith('.')||!expected.has(f.path))throw Error('Unsafe curriculum path');
  const b=await source(sourceDir+f.path),m=expected.get(f.path);
  if(b.length!==f.bytes||digest(b)!==f.sha256||m.sha256!==f.sha256||m.bytes!==f.bytes)throw Error('Curriculum hash drift: '+f.path);
  originals.set('/'+sourceDir+f.path,b);
 }
 const selected=originalLearning?await buildOriginalLearningOverrides({assets:originals,app:'/'+sourceDir}):originals;
 for(const f of pin.assets){
  const b=selected.get('/'+sourceDir+f.path);
  if(!Buffer.isBuffer(b))throw Error('Missing original learning source: '+f.path);
  if(f.path.endsWith('.html')){
   const compiled=compileLesson(b.toString('utf8'),f.path,known);
   add('/excel/'+f.path,compiled.bytes,'excel',compiled.hashes);
  }else{
   checkLessonCode(b.toString('utf8'),f.path,known);
   add('/excel/'+f.path,b,'excel');
  }
 }
 add('/excel/_access.js',await source('platform/excel-online/access.js'),'excel');
 add('/excel/_access.css',await source('platform/excel-online/access.css'),'excel');
 // Public authentication graph is explicitly enumerated. No curriculum, admin
 // JavaScript, offline worker, private files, server bundle or repository fallback.
 const sdkPackage=JSON.parse(await source('platform/node_modules/@supabase/supabase-js/package.json'));
 const deps=JSON.parse(await source('platform/package.json')).dependencies;
 if(sdkPackage.version!==deps['@supabase/supabase-js'])throw Error('Run npm ci with the pinned SDK');
 const sdk=(await source('platform/node_modules/@supabase/supabase-js/dist/umd/supabase.js')).toString('utf8');
 if(!sdk.startsWith('var supabase='))throw Error('Review SDK bundle');
 const loginHtml=await source('platform/auth/index.html');
 const authHtml=exact(loginHtml.toString('utf8'),'</head>','<meta name="cp-ea-challenge" content="__EA_CHALLENGE__"></head>');
 add('/platform/auth/index.html',authHtml,'public');
 add('/platform/auth/config.mjs','export const authConfiguration = '+JSON.stringify(config)+';\n','public');
 add('/platform/auth/entry.mjs',await source('platform/excel-online/auth-entry.mjs'),'public');
 add('/platform/vendor/supabase.mjs',sdk.replace(/\/\/# sourceMappingURL=.*$/m,'')+'\nexport const createClient = supabase.createClient;\n','public');
 for(const route of publicRoutes)if(!entries.has(route))add(route,await source(route.slice(1)),'public');
 const adminPage='<!doctype html><html lang="en" data-ea-locked><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="cp-ea-context" content="__EA_CONTEXT__"><style>html[data-ea-locked] body > :not(#ea-gate-status){visibility:hidden!important;pointer-events:none!important}</style><title>Admin Studio · Excel Study</title><link rel="stylesheet" href="/platform/admin/studio.css"><link rel="stylesheet" href="/excel/_access.css"><script src="/excel/_access.js" defer></script></head><body><aside id="ea-gate-status" role="status">Checking your online access… <a href="/platform/auth/index.html?account">Account / reconnect</a></aside><nav id="ea-account"><a href="/platform/auth/index.html?account">Account</a> · <a href="/excel/index.html">Excel Study</a></nav><div id="app"></div><script type="module" src="/platform/admin/entry.mjs"></script></body></html>';
 add('/platform/admin/index.html',adminPage,'admin');
 const deploy=(await source('platform/admin/deployment.mjs')).toString('utf8');
 add('/platform/admin/deployment.mjs',exact(deploy,'export const deployment = null;','export const deployment = '+JSON.stringify({projectNamespace:projectNamespace(config),clientModule:'../auth/client.mjs',offline:{enabled:false}})+';'),'admin');
 async function adminModule(path){
  const route='/'+path;
  if(entries.has(route))return;
  if(!allowedAdminSource(path)||/preview|sample|fixture|test/i.test(path))throw Error('Unreviewed admin dependency '+path);
  let b=await source(path);
  if(path==='platform/admin/studio.mjs')b=Buffer.from(b.toString('utf8').replaceAll('href="../index.html"','href="/excel/index.html"'));
  add(route,b,'admin');
  for(const m of b.toString('utf8').matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s*)['"](\.[^'"]+)['"]/g)){
   const child=relative(repositoryRoot,resolve(repositoryRoot,dirname(path),m[1])).split(sep).join('/');
   await adminModule(child);
  }
 }
 await adminModule('platform/admin/entry.mjs');
 // Recheck every static relative import of public modules, rejecting an
 // accidental admin/content/worker dependency instead of widening access.
 for(const e of entries.values())if(e.scope==='public'&&e.route.endsWith('.mjs')&&!e.route.includes('/vendor/')){
  for(const m of Buffer.from(e.bytes,'base64').toString('utf8').matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s*)['"](\.[^'"]+)['"]/g)){
   const target=new URL(m[1],'https://fixture.invalid'+e.route).pathname;
   if(!publicRoutes.has(target))throw Error('Public dependency escaped authentication graph '+target);
  }
 }
 return {version:1,mode:'excel-online-v1',sourceCommit,manifestRevision:pin.manifest_revision,configuration:config,entries:[...entries.values()].sort((a,b)=>a.route.localeCompare(b.route))};
}
