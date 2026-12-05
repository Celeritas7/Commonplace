// R4-2G. Disposable, exact-source standalone release rehearsal.
// Never imported by a live page or the restricted EA delivery builder.
// Only this bounded loopback server serves the candidate worker or assets.
import {readFile,realpath} from "node:fs/promises";
import {createHash} from "node:crypto";
import {createServer} from "node:http";
import {resolve,sep,posix} from "node:path";
import {fileURLToPath} from "node:url";
import {releasedControllerCandidate} from "./excel-released-controller-candidate.mjs";
import {applyCurriculumReview} from "./excel-curriculum-controller-candidate.mjs";

const ROOT=await realpath(fileURLToPath(new URL("../../../",import.meta.url)));
export const APP="/Office_work/Excel_study/";
const LEGACY_REVISION="25d30f50b34ead6d64dd5d5bf762cc9eb34d804bd6537375b8bebb3754698ef9";
const REVIEW="/platform/learning-records/released-personal-study.mjs";
const CURRICULUM_REVIEW="/platform/learning-records/curriculum-personal-review.mjs";
const RECOVERY_SCRIPT="/platform/tests/fixtures/excel-personal-f1-review.mjs";
const RECOVERY_SOURCE="/platform/tests/fixtures/excel-personal-f1-review.html";
export const RECOVERY_PAGE=APP+"excel-personal-recovery-review.html";
const CONTROLLERS=["excel-formula-page.js","excel-reference-page.js"];
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
const fail=message=>{throw Error(message);};
const MIME={".html":"text/html; charset=utf-8",".js":"application/javascript; charset=utf-8",
  ".mjs":"application/javascript; charset=utf-8",".css":"text/css; charset=utf-8",
  ".json":"application/json; charset=utf-8",".png":"image/png"};
// The graph is discovered from imports, but only within these exact reviewed
// data/evidence modules. Do not admit admin, auth, transport or arbitrary
// repository files. Existing v6 public static dependencies are already pinned.
const MODULES=new Set([
  ...["advanced-curriculum-pins","advanced-evidence","backup-format","companion-store",
    "central-bridge-contract","central-comparison-token","central-transport-contract",
    "criterion-map","legacy-source","personal-checkpoints","personal-export-plan","personal-f1",
    "personal-progress-facts","personal-progress","personal-recovered","personal-review-files","personal-backup-files",
    "personal-source","personal-study-adapters","record-contracts","recovery-capture",
    "recovery-staging","recovery-validation","reference-evidence","released-personal-study",
    "typed-events","curriculum-personal-review","personal-advanced","table-draft","query-drafts","section1-drafts"].map(name=>"/platform/learning-records/"+name+".mjs"),
  "/platform/content/contracts.mjs","/platform/learn/progress.mjs","/platform/offline/database.mjs",
  APP+"calculation-history.mjs",APP+"curriculum.mjs",RECOVERY_SCRIPT
]);
const originalWorker=APP+"sw.js";
const manifestPath=APP+"offline-assets.json";
function exact(text,oldText,newText){
  if(text.split(oldText).length!==2)fail("Candidate source context changed: "+oldText.slice(0,100));
  return text.replace(oldText,()=>newText);
}
async function source(pathname){
  if(!pathname.startsWith("/")||posix.normalize(pathname)!==pathname||/[\\%?#]/.test(pathname))
    fail("Unsafe candidate source path");
  const filename=resolve(ROOT,"."+pathname);
  if(!filename.startsWith(ROOT+sep)||await realpath(filename)!==filename)fail("Candidate source escaped repository");
  return readFile(filename);
}
function assetPath(relative){
  if(typeof relative!=="string"||relative.startsWith("/")||/[\\%?#:]/.test(relative))
    fail("Unsafe pack asset path");
  return posix.resolve(APP,relative);
}
function inventory(assets,version){
  const files=[...assets].map(([pathname,bytes])=>({url:posix.relative(APP,pathname),bytes:bytes.length,sha256:sha(bytes)}))
    .sort((a,b)=>a.url<b.url?-1:a.url>b.url?1:0);
  return {version,revision:sha(JSON.stringify(files)),bytes:files.reduce((n,f)=>n+f.bytes,0),files};
}
export function incompleteCandidateManifest(manifest,omitPath){
  const files=manifest.files.filter(file=>assetPath(file.url)!==omitPath);
  if(files.length!==manifest.files.length-1)fail("Missing test omission target");
  return {version:manifest.version,revision:sha(JSON.stringify(files)),bytes:files.reduce((n,f)=>n+f.bytes,0),files};
}
function candidateWorker(text,legacy,candidate,extra){
  // Both old and new packs use the existing content-addressed cache and page
  // revision pinning. A v7 manifest is admitted only for this exact build;
  // even a self-consistent partial/altered inventory must fail closed.
  text=exact(text,"const REPO = new URL('../../', BASE);",
    "const REPO = new URL('../../', BASE);\n"+
    "if (BASE.protocol !== 'http:' || BASE.hostname !== '127.0.0.1') throw Error('Local candidate only');\n"+
    "const R4_EXTRA = new Set("+JSON.stringify(extra.map(path=>posix.relative(APP,path)))+
    ".map(path => new URL(path, BASE).href));\n"+
    "const R4_REVISION = "+JSON.stringify(candidate.revision)+";\n"+
    "const R4_BASE_REVISION = "+JSON.stringify(legacy.revision)+";");
  text=exact(text,"  const local = url.pathname.startsWith(BASE.pathname) ? url.pathname.slice(BASE.pathname.length) : null;",
    "  if (R4_EXTRA.has(url.href)) return true;\n"+
    "  const local = url.pathname.startsWith(BASE.pathname) ? url.pathname.slice(BASE.pathname.length) : null;");
  // Runtime GETs can contain an explicit review query; the allowlist is
  // pathname-based but manifest entries themselves cannot have query/hash.
  text=exact(text,"  if (R4_EXTRA.has(url.href)) return true;",
    "  if (R4_EXTRA.has(new URL(url.pathname, BASE).href)) return true;");
  text=exact(text,String.raw`if (/\.js$/.test(pathname))`,String.raw`if (/\.m?js$/.test(pathname))`);
  text=exact(text,"![1, 2, 3, 4, 5, 6].includes(value.version)","![1, 2, 3, 4, 5, 6, 7].includes(value.version)");
  text=exact(text,"    seen.add(url.href); bytes += file.bytes;",
    "    if (value.version < 7 && R4_EXTRA.has(url.href)) throw new Error('Learning record resource outside its app version');\n"+
    "    seen.add(url.href); bytes += file.bytes;");
  text=exact(text,"  if (await digest(new TextEncoder().encode(JSON.stringify(files))) !== value.revision)",
    "  if (value.version === 7 && (value.revision !== R4_REVISION || [...R4_EXTRA].some(url => !seen.has(url)))) throw new Error('Incomplete or unreviewed persistent study candidate');\n"+
    "  if (await digest(new TextEncoder().encode(JSON.stringify(files))) !== value.revision)");
  return Buffer.from(text);
}
export async function buildPersonalOfflineCandidate({curriculumWide=false}={}){
  const oldManifest=JSON.parse(await source(manifestPath));
  if(oldManifest.version!==6||oldManifest.revision!==LEGACY_REVISION||oldManifest.files.length!==75||
      sha(JSON.stringify(oldManifest.files))!==LEGACY_REVISION)fail("Approved v6 release changed; review the candidate base");
  const legacyAssets=new Map();
  for(const entry of oldManifest.files){
    const path=assetPath(entry.url),bytes=await source(path);
    if(legacyAssets.has(path)||bytes.length!==entry.bytes||sha(bytes)!==entry.sha256)
      fail("Approved release file changed: "+entry.url);
    legacyAssets.set(path,bytes);
  }
  if(JSON.stringify(inventory(legacyAssets,6))!==JSON.stringify(oldManifest))
    fail("Approved release inventory cannot be reproduced");
  const assets=new Map(legacyAssets);
  for(const file of CONTROLLERS)assets.set(APP+file,Buffer.from(await releasedControllerCandidate(file)));
  if(curriculumWide)applyCurriculumReview(assets,APP);
  let launcher='<section class="panel" id="r4-offline-candidate"><h2>Local persistent study candidate</h2>'+
    '<p>Development review with fictional records only. No account or cloud history. Download this candidate before going offline.</p>'+
    '<p><a href="Section_2_Study.html?r4-review=1">Persistent formula practice</a> · '+
    '<a href="Section_3_Study.html?r4-review=1">Persistent reference practice</a> · '+
    '<a href="excel-personal-recovery-review.html">Local backup and recovery</a></p></section>';
  if(curriculumWide){
    const pages=["Section_1_Study.html","Section_4_Study.html","Section_5_Study.html","Section_5_Conditional_Formatting.html","Section_5_Lookups.html","Section_6_Study.html","Section_6_PivotTables.html","Section_6_Charts.html","Section_7_Study.html","Section_7_Transform.html","Section_7_Combine.html","Section_7_Refresh.html"];
    const labels=["Worksheet basics","Tables","IF decisions","Conditional formatting","Lookups","Conditional summaries","PivotTables","Charts","Data import","Transform data","Combine sources","Refresh and export queries"];
    launcher=launcher.replace("</section>","<p>Additional local persistent practice:</p><ul>"+pages.map((page,i)=>'<li><a href="'+page+'?r4-review=1">'+labels[i]+'</a></li>').join("")+"</ul></section>");
  }
  assets.set(APP+"index.html",Buffer.from(exact(assets.get(APP+"index.html").toString("utf8"),"</main>",launcher+"\n</main>")));
  let recovery=(await source(RECOVERY_SOURCE)).toString("utf8");
  const oldScripts=["formula-syntax.js","excel-curriculum.js","excel-scenarios.js","excel-formula-foundations.js"];
  for(const script of oldScripts){
    if(!assets.has(APP+script))fail("Recovery script missing from approved pack");
    recovery=exact(recovery,'src="../../../Office_work/Excel_study/'+script+'"','src="'+script+'"');
  }
  recovery=exact(recovery,'src="./excel-personal-f1-review.mjs"','src="../../platform/tests/fixtures/excel-personal-f1-review.mjs"');
  assets.set(RECOVERY_PAGE,Buffer.from(recovery));
  const visited=new Set();
  async function includeModule(path){
    if(visited.has(path)||legacyAssets.has(path))return;
    if(!MODULES.has(path))fail("Unreviewed persistent study dependency: "+path);
    visited.add(path);
    let text=(await source(path)).toString("utf8");
    if(path===REVIEW)text=exact(text,'"../../platform/tests/fixtures/excel-personal-f1-review.html"','"excel-personal-recovery-review.html"');
    assets.set(path,Buffer.from(text));
    // Same relative-import grammar used by the platform shell builder. The
    // exact allowlist and a real network-disabled module load provide the
    // second check; unrelated files are not served by the candidate server.
    for(const match of text.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s*)['"](\.[^'"]+)['"]/g))
      await includeModule(posix.resolve(posix.dirname(path),match[1]));
  }
  await includeModule(REVIEW);
  await includeModule(RECOVERY_SCRIPT);
  if(curriculumWide)await includeModule(CURRICULUM_REVIEW);
  const extra=[...assets.keys()].filter(path=>!legacyAssets.has(path)).sort();
  const manifest=inventory(assets,7);
  if(manifest.files.length>500||manifest.bytes>64*1024*1024||manifest.files.some(file=>file.bytes>16*1024*1024))
    fail("Candidate exceeds existing offline bounds");
  const worker=candidateWorker((await source(originalWorker)).toString("utf8"),oldManifest,manifest,extra);
  return {legacy:{manifest:oldManifest,assets:legacyAssets},candidate:{manifest,assets},worker,extra};
}

// The same local origin can serve the old or new manifest for a real upgrade
// and rollback/reopen rehearsal. No route falls back to the repository.
export async function servePersonalOfflineCandidate(build){
  let release="legacy",override=null,port;
  const server=createServer((req,res)=>{
    if(req.method!=="GET"){res.writeHead(405).end();return;}
    if(req.headers.host!=="127.0.0.1:"+port){res.writeHead(403).end();return;}
    let path;
    try{path=new URL(req.url,"http://127.0.0.1:"+port).pathname;}catch{res.writeHead(400).end();return;}
    if(path===APP)path=APP+"index.html";
    const current=build[release];
    const bytes=path===originalWorker?build.worker:path===manifestPath?
      Buffer.from(JSON.stringify(override??current.manifest)):current.assets.get(path);
    if(!bytes){res.writeHead(404,{"Cache-Control":"no-store"}).end();return;}
    res.writeHead(200,{"Content-Type":MIME[posix.extname(path)]??"application/octet-stream","Cache-Control":"no-store"});
    res.end(bytes);
  });
  async function start(){
    if(server.listening)return;
    await new Promise((resolve,reject)=>{
      const onError=error=>{server.off("listening",onListening);reject(error);};
      const onListening=()=>{server.off("error",onError);resolve();};
      server.once("error",onError);server.once("listening",onListening);
      server.listen(port??0,"127.0.0.1");
    });
    port=server.address().port;
  }
  async function stop(){
    if(!server.listening)return;
    await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});
  }
  await start();
  return {root:"http://127.0.0.1:"+port+APP,start,stop,
    select(name){if(!["legacy","candidate"].includes(name))fail("Unknown local release");release=name;override=null;},
    overrideManifest(value){override=value;}};
}
