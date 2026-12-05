// Build-time integration only. The published v6 worker and inventory stay intact.
// A generated v7 package keeps their cache/pin protocol and admits only the two
// exact reviewed manifests; upgrading the worker never publishes a study pack.
import {createHash} from "node:crypto";
import {posix} from "node:path";

export const RELEASE_APP_PATH="/Office_work/Excel_study/";
export const V6_REVISION="25d30f50b34ead6d64dd5d5bf762cc9eb34d804bd6537375b8bebb3754698ef9";
export const V6_WORKER_SHA256="2dc45553aee016ced652c895fcdcc8c11ee0f2b151cc146386a56d668df548c3";
const hash=value=>createHash("sha256").update(value).digest("hex");
const fail=message=>{throw Error(message);};
function exact(text,before,after){
  if(text.split(before).length!==2)fail("Released worker context changed: "+before.slice(0,100));
  return text.replace(before,()=>after);
}
function pathsFor(manifest,version,appPath){
  if(!manifest||manifest.version!==version||!Array.isArray(manifest.files)||!manifest.files.length||
      manifest.files.length>500||!/^[a-f0-9]{64}$/.test(manifest.revision))fail("Invalid release worker inventory");
  const paths=new Set();let size=0;
  for(const file of manifest.files){
    if(!file||typeof file.url!=="string"||/[?#\\%:]|^\//.test(file.url)||
        !Number.isSafeInteger(file.bytes)||file.bytes<0||file.bytes>16*1024*1024||
        !/^[a-f0-9]{64}$/.test(file.sha256))fail("Invalid release worker file");
    const pathname=posix.resolve(appPath,file.url);
    if(paths.has(pathname))fail("Duplicate release worker file");
    paths.add(pathname);size+=file.bytes;
  }
  if(size!==manifest.bytes||size>64*1024*1024||hash(JSON.stringify(manifest.files))!==manifest.revision)
    fail("Release worker inventory failed verification");
  return paths;
}

export function buildReleaseWorker({source,legacyManifest,manifest,extraPaths,appPath=RELEASE_APP_PATH}){
  if(appPath!==RELEASE_APP_PATH)fail("Unsupported standalone Excel application path");
  const bytes=Buffer.isBuffer(source)?source:Buffer.from(source??"");
  if(hash(bytes)!==V6_WORKER_SHA256)fail("Approved v6 worker changed; review the release base");
  const legacy=pathsFor(legacyManifest,6,appPath),current=pathsFor(manifest,7,appPath);
  if(legacyManifest.revision!==V6_REVISION||legacy.size!==75)fail("Approved v6 inventory changed; review the release base");
  const added=[...current].filter(path=>!legacy.has(path)).sort();
  if(!added.length)fail("Persistent study package is missing its runtime");
  if(extraPaths!==undefined&&(!Array.isArray(extraPaths)||JSON.stringify([...extraPaths].sort())!==JSON.stringify(added)))
    fail("Persistent study extra paths do not match the inventory");
  let text=bytes.toString("utf8");
  text=exact(text,"const REPO = new URL('../../', BASE);",
    "const REPO = new URL('../../', BASE);\n"+
    "if (BASE.pathname !== "+JSON.stringify(appPath)+" || BASE.username || BASE.password ||\n"+
    "    (BASE.protocol !== 'https:' && !(BASE.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(BASE.hostname))))\n"+
    "  throw Error('Excel Study requires its application path on HTTPS or a local preview origin');\n"+
    "const STUDY_EXTRA = new Set("+JSON.stringify(added.map(path=>posix.relative(appPath,path)))+".map(path => new URL(path, BASE).href));\n"+
    "const STUDY_REVISION = "+JSON.stringify(manifest.revision)+";\n"+
    "const STUDY_V6_REVISION = "+JSON.stringify(legacyManifest.revision)+";");
  text=exact(text,"  const local = url.pathname.startsWith(BASE.pathname) ? url.pathname.slice(BASE.pathname.length) : null;",
    "  if (STUDY_EXTRA.has(new URL(url.pathname, BASE).href)) return true;\n"+
    "  const local = url.pathname.startsWith(BASE.pathname) ? url.pathname.slice(BASE.pathname.length) : null;");
  text=exact(text,String.raw`if (/\.js$/.test(pathname))`,String.raw`if (/\.m?js$/.test(pathname))`);
  text=exact(text,"![1, 2, 3, 4, 5, 6].includes(value.version)","![6, 7].includes(value.version)");
  text=exact(text,"    seen.add(url.href); bytes += file.bytes;",
    "    if (value.version === 6 && STUDY_EXTRA.has(url.href)) throw new Error('Persistent study resource outside its app version');\n"+
    "    seen.add(url.href); bytes += file.bytes;");
  text=exact(text,"  if (await digest(new TextEncoder().encode(JSON.stringify(files))) !== value.revision)",
    "  if (value.version === 6 && value.revision !== STUDY_V6_REVISION) throw new Error('The previous study pack is not the reviewed v6 release');\n"+
    "  if (value.version === 7 && (value.revision !== STUDY_REVISION || [...STUDY_EXTRA].some(url => !seen.has(url)))) throw new Error('Incomplete or unreviewed persistent study release');\n"+
    "  if (await digest(new TextEncoder().encode(JSON.stringify(files))) !== value.revision)");
  return Buffer.from(text);
}
