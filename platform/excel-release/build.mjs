// Build a separate, complete personal-study package from the approved v6 bytes.
// This module never writes to the published app or changes a hosting service.
import {readFile,realpath,mkdir,writeFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {resolve,dirname,sep,posix} from "node:path";
import {fileURLToPath} from "node:url";
import {releasedControllerCandidate} from "./released-controller-overlays.mjs";
import {applyCurriculumReview,CURRICULUM_FAMILIES} from "./curriculum-overlays.mjs";
import {applyPersonalStudyExperience} from "./experience.mjs";
import {buildReleaseWorker,RELEASE_APP_PATH,V6_REVISION,V6_WORKER_SHA256} from "./worker.mjs";

export const APP=RELEASE_APP_PATH;
export const PERSONAL_PAGE=APP+"personal-study.html";
const DEFAULT_ROOT=fileURLToPath(new URL("../../",import.meta.url));
const ENTRY="/platform/learning-records/personal-study-entry.mjs";
const HOME="/platform/learning-records/personal-study-home.mjs";
const REVIEW_FLAG="const reviewRequested=location.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(location.hostname)&&new URLSearchParams(location.search).get('r4-review')==='1';";
const BRIDGES=["released-personal-study","curriculum-personal-review"];
const CONTROLLERS=["excel-formula-page.js","excel-reference-page.js",
  ...CURRICULUM_FAMILIES.map(family=>"excel-"+family+"-page.js"),"excel-query-page.js","Section_1_Study.html"];
// Dependency discovery cannot widen the package to arbitrary repository code.
const MODULES=new Set([
  ...["advanced-curriculum-pins","advanced-evidence","backup-format","companion-store",
    "central-bridge-contract","central-comparison-token","central-transport-contract",
    "criterion-map","legacy-source","personal-checkpoints","personal-export-plan","personal-f1",
    "personal-progress-facts","personal-progress","personal-recovered","personal-review-files",
    "personal-source","personal-study-adapters","record-contracts","recovery-capture",
    "recovery-staging","recovery-validation","reference-evidence","released-personal-study",
    "typed-events","curriculum-personal-review","personal-advanced","table-draft","query-drafts","section1-drafts",
    "personal-backup-files","personal-device-runtime","personal-study-entry","personal-study-home"
  ].map(name=>"/platform/learning-records/"+name+".mjs"),
  "/platform/content/contracts.mjs","/platform/learn/progress.mjs","/platform/offline/database.mjs",
  APP+"calculation-history.mjs",APP+"curriculum.mjs"
]);
const sha=value=>createHash("sha256").update(value).digest("hex");
const fail=message=>{throw Error(message);};
const inside=(root,path)=>path===root||path.startsWith(root+sep);
function exact(text,before,after){
  if(text.split(before).length!==2)fail("Personal release source context changed: "+before.slice(0,100));
  return text.replace(before,()=>after);
}
function assetPath(relative){
  if(typeof relative!=="string"||relative.startsWith("/")||/[\\%?#:]/.test(relative))fail("Unsafe release asset path");
  return posix.resolve(APP,relative);
}
function inventory(assets,version){
  const files=[...assets].map(([path,bytes])=>({url:posix.relative(APP,path),bytes:bytes.length,sha256:sha(bytes)}))
    .sort((a,b)=>a.url<b.url?-1:a.url>b.url?1:0);
  return {version,revision:sha(JSON.stringify(files)),bytes:files.reduce((sum,file)=>sum+file.bytes,0),files};
}
function selectDeviceRuntime(text){
  text=exact(text,REVIEW_FLAG,"const reviewRequested=true;");
  const bridge=BRIDGES.find(name=>text.includes("../../platform/learning-records/"+name+".mjs"));
  if(!bridge)fail("Missing personal controller entry point");
  text=exact(text,"../../platform/learning-records/"+bridge+".mjs","../../platform/learning-records/personal-study-entry.mjs");
  // These are the messages and development comments in our verified overlays;
  // curriculum wording, grade algorithms and native worksheet behavior stay as-is.
  text=text.replace("  // Explicit, loopback-only integration review. Normal released sessions keep\n  // their existing behavior, and a hosted origin can never enable this writer.",
    "  // This generated package uses the durable personal-device runtime.");
  return text.replaceAll("Local study review","Personal study").replaceAll("Local review","Personal study")
    .replaceAll("Query review","Query study").replaceAll("by this review","in a saved worksheet")
    .replaceAll("Earlier submitted attempts remain in the session history.","Confirmed submissions stay in your study record.")
    .replaceAll("Submitted results are retained for this session.","Confirmed submissions stay in your study record.");
}

export async function buildPersonalStudyRelease({repoRoot=DEFAULT_ROOT}={}){
  const root=await realpath(repoRoot);
  async function source(path){
    if(typeof path!=="string"||!path.startsWith("/")||posix.normalize(path)!==path||/[\\%?#]/.test(path))fail("Unsafe release source path");
    const filename=resolve(root,"."+path);
    if(!inside(root,filename)||await realpath(filename)!==filename)fail("Release source escaped its repository");
    return readFile(filename);
  }
  const legacyManifest=JSON.parse(await source(APP+"offline-assets.json"));
  if(legacyManifest.version!==6||legacyManifest.revision!==V6_REVISION||legacyManifest.files.length!==75||
      sha(JSON.stringify(legacyManifest.files))!==V6_REVISION)fail("Approved v6 release changed; review the release base");
  const legacyAssets=new Map();
  for(const file of legacyManifest.files){
    const path=assetPath(file.url),bytes=await source(path);
    if(legacyAssets.has(path)||bytes.length!==file.bytes||sha(bytes)!==file.sha256)fail("Approved v6 file changed: "+file.url);
    legacyAssets.set(path,bytes);
  }
  if(JSON.stringify(inventory(legacyAssets,6))!==JSON.stringify(legacyManifest))fail("Approved v6 inventory cannot be reproduced");
  const legacyWorker=await source(APP+"sw.js");
  if(sha(legacyWorker)!==V6_WORKER_SHA256)fail("Approved v6 worker changed; review the release base");
  const assets=new Map(legacyAssets);
  for(const name of ["excel-formula-page.js","excel-reference-page.js"])
    assets.set(APP+name,Buffer.from(await releasedControllerCandidate(name,assets.get(APP+name))));
  applyCurriculumReview(assets,APP);
  for(const name of CONTROLLERS)assets.set(APP+name,Buffer.from(selectDeviceRuntime(assets.get(APP+name).toString("utf8"))));
  applyPersonalStudyExperience(assets,APP);
  for(const name of ["excel-assessment.js","excel-guided.js"])
    assets.set(APP+name,Buffer.from(assets.get(APP+name).toString("utf8").replaceAll("Local review","Personal study")));
  const launcher='<section class="excel-offline" id="personal-study" aria-labelledby="personal-study-title">'+
    '<h2 id="personal-study-title">Your learning progress</h2>'+
    '<p>Save a worksheet to continue later. Submitted practice and quiz results are kept on this device.</p>'+
    '<p><a href="personal-study.html">Open progress, resume and backups</a></p></section>\n\n  ';
  const index=assets.get(APP+"index.html").toString("utf8");
  assets.set(APP+"index.html",Buffer.from(exact(index,'<section class="excel-offline" id="excel-offline"',launcher+'<section class="excel-offline" id="excel-offline"')));
  assets.set(PERSONAL_PAGE,await source("/platform/learning-records/personal-study-home.html"));
  const visited=new Set();
  async function includeModule(path){
    if(visited.has(path)||legacyAssets.has(path))return;
    if(!MODULES.has(path))fail("Unreviewed personal-study dependency: "+path);
    visited.add(path);
    let text=(await source(path)).toString("utf8");
    if(path==="/platform/learning-records/released-personal-study.mjs")
      text=exact(text,'"../../platform/tests/fixtures/excel-personal-f1-review.html"','"personal-study.html"');
    if(/(?:\/tests\/fixtures\/|r4-review=1)/.test(text))fail("Development entry point in personal-study package: "+path);
    assets.set(path,Buffer.from(text));
    for(const match of text.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s*)['"](\.[^'"]+)['"]/g))
      await includeModule(posix.resolve(posix.dirname(path),match[1]));
  }
  await includeModule(ENTRY);await includeModule(HOME);
  const manifest=inventory(assets,7),extra=[...assets.keys()].filter(path=>!legacyAssets.has(path)).sort();
  if(manifest.files.length>500||manifest.bytes>64*1024*1024||manifest.files.some(file=>file.bytes>16*1024*1024))
    fail("Personal-study package exceeds the existing offline bounds");
  const worker=buildReleaseWorker({source:legacyWorker,legacyManifest,manifest,extraPaths:extra});
  return {legacy:{manifest:legacyManifest,assets:legacyAssets,worker:legacyWorker},candidate:{manifest,assets,worker},worker,extra};
}

export function personalStudyReleaseReport(build){
  return {
    format:"commonplace-excel-personal-release",version:1,appPath:APP,
    candidate:{version:7,revision:build.candidate.manifest.revision,files:build.candidate.manifest.files.length,
      bytes:build.candidate.manifest.bytes,workerSha256:sha(build.worker)},
    previous:{version:6,revision:build.legacy.manifest.revision,files:build.legacy.manifest.files.length,
      bytes:build.legacy.manifest.bytes,workerSha256:sha(build.legacy.worker)},
    trees:{candidate:"public",rollback:"rollback-v6"},
    scope:"personal device installation; no account or cloud writer",
    rollback:"Reviewed v6 assets and manifest under the same compatible v7 worker; not a worker downgrade",
    qualification:"Build inventory only. Run the unit and browser release suites before publication review.",
    extraPaths:build.extra
  };
}

export async function writePersonalStudyRelease({output,repoRoot=DEFAULT_ROOT}={}){
  if(typeof output!=="string"||!output.trim())fail("Choose a new output directory outside the source repository");
  const root=await realpath(repoRoot),parent=await realpath(dirname(resolve(output))),directory=resolve(parent,resolve(output).split(sep).at(-1));
  if(inside(root,directory)||inside(directory,root))fail("Output must be a new directory outside the source repository");
  const build=await buildPersonalStudyRelease({repoRoot:root});
  // Exclusive creation refuses an existing directory or symlink. Nothing is
  // overwritten; a failed export has no completed release report.
  await mkdir(directory);
  async function emit(tree,path,bytes){
    const filename=resolve(directory,tree,"."+path);
    if(!inside(resolve(directory,tree),filename))fail("Release output escaped its tree");
    await mkdir(dirname(filename),{recursive:true});await writeFile(filename,bytes,{flag:"wx"});
  }
  for(const [name,pack] of [["public",build.candidate],["rollback-v6",build.legacy]]){
    for(const [path,bytes] of pack.assets)await emit(name,path,bytes);
    await emit(name,APP+"offline-assets.json",JSON.stringify(pack.manifest,null,2)+"\n");
    await emit(name,APP+"sw.js",build.worker);
  }
  const report=personalStudyReleaseReport(build);
  await writeFile(resolve(directory,"release-report.json"),JSON.stringify(report,null,2)+"\n",{flag:"wx"});
  return {directory,report};
}
