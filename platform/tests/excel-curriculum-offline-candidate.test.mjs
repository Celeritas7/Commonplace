import {test} from "node:test";
import assert from "node:assert/strict";
import {APP,buildPersonalOfflineCandidate,servePersonalOfflineCandidate} from "./fixtures/excel-personal-offline-candidate.mjs";
import {CURRICULUM_FAMILIES} from "./fixtures/excel-curriculum-controller-candidate.mjs";
const bridge="/platform/learning-records/curriculum-personal-review.mjs";
test("R4-2H candidate adds all remaining released controller overlays and preserves the exact original release",async()=>{
  const narrow=await buildPersonalOfflineCandidate(),wide=await buildPersonalOfflineCandidate({curriculumWide:true}),again=await buildPersonalOfflineCandidate({curriculumWide:true});
  assert.deepEqual(wide.legacy.manifest,narrow.legacy.manifest);
  for(const [path,bytes] of narrow.legacy.assets)assert.deepEqual(wide.legacy.assets.get(path),bytes);
  assert.equal(wide.candidate.manifest.revision,again.candidate.manifest.revision);
  assert.notEqual(wide.candidate.manifest.revision,narrow.candidate.manifest.revision);
  assert.equal(wide.candidate.manifest.version,7);
  assert.equal(CURRICULUM_FAMILIES.length,10);
  for(const family of [...CURRICULUM_FAMILIES,"query"]){
    const path=APP+"excel-"+family+"-page.js",text=wide.candidate.assets.get(path).toString();
    assert.notDeepEqual(wide.legacy.assets.get(path),wide.candidate.assets.get(path));
    assert.match(text,/attachCurriculumPersonalReview/);
    new Function(text);
  }
  for(const file of ["excel-assessment.js","excel-guided.js"])new Function(wide.candidate.assets.get(APP+file).toString());
  const section=wide.candidate.assets.get(APP+"Section_1_Study.html").toString();
  assert.match(section,/attachCurriculumPersonalReview/);
  for(const m of section.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(m[1]);
  assert.ok(wide.extra.includes(bridge));
  assert.ok(wide.extra.includes("/platform/learning-records/personal-advanced.mjs"));
  assert.ok(!narrow.extra.includes(bridge));
  assert.ok(wide.extra.every(path=>!/^\/platform\/(?:admin|auth|supabase)\//.test(path)));
  new Function(wide.worker.toString());
  const host=await servePersonalOfflineCandidate(wide);
  try{
    assert.equal((await fetch(new URL(bridge,host.root))).status,404);
    host.select("candidate");
    assert.equal((await fetch(new URL(bridge,host.root))).status,200);
    assert.equal((await fetch(new URL("/platform/admin/entry.mjs",host.root))).status,404);
    assert.equal((await fetch(new URL("/platform/learning-records/nonexistent.mjs",host.root))).status,404);
  }finally{await host.stop();}
});
