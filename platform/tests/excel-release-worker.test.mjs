import {test} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createHash,webcrypto} from "node:crypto";
import vm from "node:vm";
import {buildReleaseWorker,RELEASE_APP_PATH,V6_WORKER_SHA256} from "../excel-release/worker.mjs";

const source=await readFile(new URL("../../Office_work/Excel_study/sw.js",import.meta.url));
const legacyManifest=JSON.parse(await readFile(new URL("../../Office_work/Excel_study/offline-assets.json",import.meta.url)));
const digest=bytes=>createHash("sha256").update(bytes).digest("hex");
const makeManifest=files=>({version:7,revision:digest(JSON.stringify(files)),bytes:files.reduce((n,f)=>n+f.bytes,0),files});
const extra={url:"../../platform/learning-records/release-study.mjs",bytes:6,sha256:digest("export")};
const manifest=makeManifest([...legacyManifest.files,extra].sort((a,b)=>a.url.localeCompare(b.url,"en")));
const extraPaths=["/platform/learning-records/release-study.mjs"];
const build=()=>buildReleaseWorker({source,legacyManifest,manifest,extraPaths});
function runtime(url="https://study.example"+RELEASE_APP_PATH+"sw.js",bytes=build(),globals={}){
  const listeners=[],handlers=new Map();let claims=0;
  const context=vm.createContext({URL,Request,Response,Headers,AbortController,TextEncoder,
    setTimeout,clearTimeout,setInterval,clearInterval,crypto:webcrypto,...globals,
    self:{location:{href:url},clients:{claim:async()=>{claims++;}},addEventListener:(type,handler)=>{listeners.push(type);handlers.set(type,handler);}}});
  vm.runInContext(bytes.toString("utf8"),context);
  return {listeners,handlers,claims:()=>claims,download:vm.runInContext("download",context),validate:vm.runInContext("validateManifest",context),
    allowed:vm.runInContext("allowed",context),goodResponse:vm.runInContext("goodResponse",context)};
}

test("standalone release worker admits only the reviewed v6 and complete v7 inventories",async()=>{
  const worker=runtime();
  assert.equal((await worker.validate(legacyManifest)).revision,legacyManifest.revision);
  assert.equal((await worker.validate(manifest)).revision,manifest.revision);
  const omitted=makeManifest(manifest.files.filter(file=>file.url!==extra.url));
  await assert.rejects(worker.validate(omitted),/Incomplete or unreviewed persistent study release/);
  const altered=structuredClone(manifest);
  altered.files.find(file=>file.url==="index.html").sha256="0".repeat(64);
  altered.revision=digest(JSON.stringify(altered.files));
  await assert.rejects(worker.validate(altered),/Incomplete or unreviewed persistent study release/);
  const legacyAltered={...altered,version:6};
  await assert.rejects(worker.validate(legacyAltered),/Persistent study resource outside its app version/);
  const legacyOnly=structuredClone(legacyManifest);
  legacyOnly.files.find(file=>file.url==="index.html").sha256="0".repeat(64);
  legacyOnly.revision=digest(JSON.stringify(legacyOnly.files));
  await assert.rejects(worker.validate(legacyOnly),/not the reviewed v6 release/);
  await assert.rejects(worker.validate({...legacyManifest,version:5}),/download list is invalid/);
});

test("worker activation and an incomplete v7 transfer retain v6, unrelated caches and study stores",async()=>{
  const origin="https://study.example",base=origin+RELEASE_APP_PATH,stores=new Map();
  let cacheDeletes=0,studyStoreAccesses=0;
  const caches={open:async name=>{
    if(!stores.has(name))stores.set(name,new Map());
    const entries=stores.get(name),key=input=>typeof input==="string"?input:input.url;
    return {match:async input=>entries.get(key(input))?.clone(),put:async(input,response)=>{entries.set(key(input),response.clone());},
      delete:async()=>{cacheDeletes++;throw Error("Unexpected cache deletion");}};
  },delete:async()=>{cacheDeletes++;throw Error("Unexpected cache deletion");}};
  const packs=await caches.open("cp-excel-study-downloads-v1"),meta=await caches.open("cp-excel-study-offline-v1");
  for(const file of legacyManifest.files){
    const url=new URL(file.url,base),bytes=await readFile(new URL("../../Office_work/Excel_study/"+file.url,import.meta.url));
    url.searchParams.set("__cp_sha256",file.sha256);
    const type=/\.js$/.test(file.url)?"application/javascript":/\.html$/.test(file.url)?"text/html":/\.css$/.test(file.url)?"text/css":/\.json$/.test(file.url)?"application/json":"application/octet-stream";
    await packs.put(url.href,new Response(bytes,{headers:{"Content-Type":type}}));
  }
  const completeURL=new URL("__offline/complete.json",base).href;
  await meta.put(completeURL,new Response(JSON.stringify(legacyManifest),{headers:{"Content-Type":"application/json"}}));
  const unrelated=await caches.open("another-app-data");
  await unrelated.put(origin+"/sentinel",new Response("keep"));
  const worker=runtime(base+"sw.js",build(),{caches,indexedDB:new Proxy({},{get(){studyStoreAccesses++;throw Error("Unexpected study database access");}}),
    fetch:async request=>request.url===base+"offline-assets.json"?
      new Response(JSON.stringify(manifest),{headers:{"Content-Type":"application/json"}}):
      new Response("broken",{headers:{"Content-Type":"application/javascript"}})});
  let activation;
  worker.handlers.get("activate")({waitUntil:promise=>{activation=promise;}});await activation;
  assert.equal(worker.claims(),1);
  let failure;
  try{await worker.download({postMessage(){}},"");}catch(error){failure=error;}
  assert.match(failure?.message??"",/file is incomplete/);
  assert.equal(failure.status.previousReady,true);
  assert.equal(failure.status.completeRevision,legacyManifest.revision);
  assert.equal((await (await meta.match(completeURL)).json()).revision,legacyManifest.revision);
  assert.equal(await (await unrelated.match(origin+"/sentinel")).text(),"keep");
  assert.equal(cacheDeletes,0);assert.equal(studyStoreAccesses,0);
});

test("standalone release worker accepts secure deployment and loopback without broadening its resource boundary",()=>{
  for(const origin of ["https://study.example","http://127.0.0.1:4173","http://localhost:4173","http://[::1]:4173"])
    assert.equal(runtime(origin+RELEASE_APP_PATH+"sw.js").listeners.length,3);
  assert.throws(()=>runtime("http://study.example"+RELEASE_APP_PATH+"sw.js"),/HTTPS or a local preview origin/);
  assert.throws(()=>runtime("https://study.example/another-app/sw.js"),/application path/);
  const worker=runtime();
  assert.equal(worker.allowed(new URL("https://study.example"+extraPaths[0])),true);
  assert.equal(worker.allowed(new URL("https://study.example/platform/admin/entry.mjs")),false);
  assert.equal(worker.allowed(new URL("https://another.example"+extraPaths[0])),false);
  assert.equal(worker.goodResponse(new Response("export",{headers:{"Content-Type":"application/javascript"}}),"https://study.example"+extraPaths[0]),true);
  assert.equal(worker.goodResponse(new Response("export",{headers:{"Content-Type":"text/plain"}}),"https://study.example"+extraPaths[0]),false);
  // The existing replacement lifecycle is retained: it waits for old clients;
  // only a verified complete download may change the selected pack.
  assert.deepEqual(worker.listeners,["activate","message","fetch"]);
  assert.doesNotMatch(build().toString(),/skipWaiting/);
});

test("release worker generation verifies its original source and derived inventory deterministically",()=>{
  assert.equal(digest(source),V6_WORKER_SHA256);
  assert.deepEqual(build(),build());
  assert.throws(()=>buildReleaseWorker({source:Buffer.concat([source,Buffer.from("\n")]),legacyManifest,manifest,extraPaths}),/Approved v6 worker changed/);
  assert.throws(()=>buildReleaseWorker({source,legacyManifest,manifest,extraPaths:[]}),/extra paths do not match/);
  assert.throws(()=>buildReleaseWorker({source,legacyManifest,manifest:{...manifest,bytes:0},extraPaths}),/inventory failed verification/);
});
