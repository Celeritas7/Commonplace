import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {APP,RECOVERY_PAGE,buildPersonalOfflineCandidate,incompleteCandidateManifest,servePersonalOfflineCandidate} from "./fixtures/excel-personal-offline-candidate.mjs";
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
test("R4-2G candidate builds deterministically without changing the approved v6 curriculum",async()=>{
  const a=await buildPersonalOfflineCandidate(),b=await buildPersonalOfflineCandidate();
  assert.equal(a.legacy.manifest.version,6);
  assert.equal(a.candidate.manifest.version,7);
  assert.equal(a.legacy.manifest.files.length,75);
  assert.equal(a.candidate.manifest.revision,b.candidate.manifest.revision);
  assert.deepEqual(a.worker,b.worker);
  assert.equal(sha(JSON.stringify(a.candidate.manifest.files)),a.candidate.manifest.revision);
  assert.deepEqual([...a.legacy.assets].filter(([path,bytes])=>!a.candidate.assets.get(path).equals(bytes)).map(([path])=>path).sort(),
    [APP+"excel-formula-page.js",APP+"excel-reference-page.js",APP+"index.html"].sort());
  assert.ok(a.extra.includes(RECOVERY_PAGE));
  assert.ok(a.extra.includes("/platform/learning-records/released-personal-study.mjs"));
  assert.ok(a.extra.includes("/platform/learning-records/recovery-staging.mjs"));
  assert.ok(a.extra.every(path=>!/^\/platform\/(?:admin|auth|supabase)\//.test(path)));
  assert.equal(incompleteCandidateManifest(a.candidate.manifest,RECOVERY_PAGE).files.length,a.candidate.manifest.files.length-1);
  assert.match(a.worker.toString(),/Local candidate only/);
  new Function(a.worker.toString());
});
test("R4-2G local server exposes only the selected explicit release inventory",async()=>{
  const build=await buildPersonalOfflineCandidate(),server=await servePersonalOfflineCandidate(build);
  try{
    const get=path=>fetch(new URL(path,server.root));
    const old=await (await get("offline-assets.json")).json();
    assert.equal(old.revision,build.legacy.manifest.revision);
    assert.equal((await get("excel-personal-recovery-review.html")).status,404);
    assert.equal((await get("/platform/admin/entry.mjs")).status,404);
    server.select("candidate");
    assert.equal((await (await get("offline-assets.json")).json()).revision,build.candidate.manifest.revision);
    assert.equal((await get("excel-personal-recovery-review.html")).status,200);
    const module=await get("/platform/learning-records/released-personal-study.mjs");
    assert.match(module.headers.get("content-type"),/javascript/);
    assert.equal(sha(Buffer.from(await module.arrayBuffer())),sha(build.candidate.assets.get("/platform/learning-records/released-personal-study.mjs")));
    assert.equal((await get("/platform/admin/entry.mjs")).status,404);
    assert.equal((await get("/platform/learning-records/personal-advanced.mjs")).status,404);
  }finally{await server.stop();}
});
