import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {mkdtemp,readFile,writeFile,rm,mkdir,copyFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {resolve,dirname,posix} from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
import {APP,PERSONAL_PAGE,buildPersonalStudyRelease,writePersonalStudyRelease,personalStudyReleaseReport} from "../excel-release/build.mjs";
import {V6_REVISION,V6_WORKER_SHA256} from "../excel-release/worker.mjs";
import {PERSONAL_STUDY_PAGES} from "../excel-release/experience.mjs";
const ROOT=fileURLToPath(new URL("../../",import.meta.url));
const hash=value=>createHash("sha256").update(value).digest("hex");
const controllers=["formula","reference","table","decision","conditional","lookup","summary","pivot","chart","import","transform","combine","query"];

test("standalone study release is deterministic, complete and independent of test fixtures",async()=>{
  const a=await buildPersonalStudyRelease(),b=await buildPersonalStudyRelease();
  assert.deepEqual(a.candidate.manifest,b.candidate.manifest);assert.deepEqual(a.worker,b.worker);
  assert.equal(a.legacy.manifest.revision,V6_REVISION);assert.equal(hash(a.legacy.worker),V6_WORKER_SHA256);
  assert.equal(a.candidate.manifest.version,7);assert.equal(a.legacy.manifest.files.length,75);
  assert.equal(hash(JSON.stringify(a.candidate.manifest.files)),a.candidate.manifest.revision);
  assert.ok(a.extra.includes(PERSONAL_PAGE));
  assert.ok(a.extra.includes("/platform/learning-records/personal-device-runtime.mjs"));
  // The shared journal/recovery reader needs these two data-only validators.
  // The personal package still has no assigned host, U8 draft adapter or view.
  for(const name of ["central-bridge-contract","central-comparison-token"])
    assert.ok(a.extra.includes("/platform/learning-records/"+name+".mjs"));
  for(const name of ["central-assigned-host","central-assigned-view","central-draft-store","central-reconciliation","central-comparison"])
    assert.ok(!a.candidate.assets.has("/platform/learning-records/"+name+".mjs"));
  assert.ok(a.extra.every(path=>!/^\/platform\/(?:tests|admin|auth|supabase)\//.test(path)));
  for(const path of [PERSONAL_PAGE,...PERSONAL_STUDY_PAGES.map(page=>APP+page)]){
    const html=a.candidate.assets.get(path).toString();
    assert.match(html,/<head>\s*<script src="\.\.\/\.\.\/_lib\/gate\.js"><\/script>/,
      "Study page must retain the existing Commonplace sign-in gate: "+path);
  }
  for(const [path,bytes] of a.legacy.assets){
    assert.deepEqual(bytes,await readFile(resolve(ROOT,"."+path)),"Original source changed: "+path);
    assert.ok(a.candidate.assets.has(path),"Missing original resource: "+path);
  }
  for(const name of controllers){
    const text=a.candidate.assets.get(APP+"excel-"+name+"-page.js").toString();
    assert.match(text,/const reviewRequested=true;/);
    assert.match(text,/personal-study-entry\.mjs/);assert.doesNotMatch(text,/r4-review|Local review|Local study review/);
    new Function(text);
  }
  for(const name of ["excel-guided.js","excel-assessment.js","excel-operations.js","excel-practice-ribbon.js"])
    new Function(a.candidate.assets.get(APP+name).toString());
  const section=a.candidate.assets.get(APP+"Section_1_Study.html").toString();
  assert.match(section,/const reviewRequested=true;/);assert.match(section,/personal-study-entry\.mjs/);
  for(const match of section.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(match[1]);
  for(const [path,bytes] of a.candidate.assets){
    if(!/\.(?:m?js|html)$/.test(path))continue;
    const text=bytes.toString();
    assert.doesNotMatch(text,/\/tests\/fixtures\/|r4-review=1/,path);
    // Every relative browser-module import resolves inside the produced pack.
    if(!path.endsWith(".mjs"))continue;
    for(const match of text.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s*)['"](\.[^'"]+)['"]/g))
      assert.ok(a.candidate.assets.has(posix.resolve(posix.dirname(path),match[1])),path+" imports "+match[1]);
  }
  new Function(a.worker.toString());
  assert.deepEqual(personalStudyReleaseReport(a),personalStudyReleaseReport(b));
});

test("release export writes complete candidate and retained-v6 trees without overwriting source or existing output",async()=>{
  const temp=await mkdtemp(resolve(tmpdir(),"excel-personal-release-"));
  try{
    const output=resolve(temp,"package"),build=await buildPersonalStudyRelease();
    const result=await writePersonalStudyRelease({output});
    assert.equal(result.directory,output);assert.deepEqual(result.report,personalStudyReleaseReport(build));
    for(const [tree,pack] of [["public",build.candidate],["rollback-v6",build.legacy]]){
      const root=resolve(output,tree);
      const manifest=JSON.parse(await readFile(resolve(root,"."+APP+"offline-assets.json"),"utf8"));
      assert.deepEqual(manifest,pack.manifest);
      for(const file of manifest.files){
        const bytes=await readFile(resolve(root,"."+posix.resolve(APP,file.url)));
        assert.equal(bytes.length,file.bytes);assert.equal(hash(bytes),file.sha256);
      }
      assert.deepEqual(await readFile(resolve(root,"."+APP+"sw.js")),build.worker);
    }
    const report=await readFile(resolve(output,"release-report.json"));
    await assert.rejects(writePersonalStudyRelease({output}),/EEXIST/);
    assert.deepEqual(await readFile(resolve(output,"release-report.json")),report);
    await assert.rejects(writePersonalStudyRelease({output:resolve(ROOT,"Office_work/Excel_study/release-output")}),/outside the source repository/);
    const wrong=spawnSync(process.execPath,[resolve(ROOT,"platform/tools/build-excel-personal-release.mjs"),"--publish"],{encoding:"utf8"});
    assert.equal(wrong.status,1);assert.match(wrong.stderr,/Usage:/);
  }finally{await rm(temp,{recursive:true,force:true});}
});

test("build refuses altered approved source before producing a package",async()=>{
  const temp=await mkdtemp(resolve(tmpdir(),"excel-release-source-"));
  try{
    const build=await buildPersonalStudyRelease();
    for(const [path,bytes] of build.legacy.assets){
      const file=resolve(temp,"."+path);await mkdir(dirname(file),{recursive:true});await writeFile(file,bytes);
    }
    const manifest=resolve(temp,"."+APP+"offline-assets.json");
    await copyFile(resolve(ROOT,"."+APP+"offline-assets.json"),manifest);
    const changed=resolve(temp,"."+APP+"excel-formula-page.js");
    await writeFile(changed,"// changed approved controller\n");
    await assert.rejects(buildPersonalStudyRelease({repoRoot:temp}),/Approved v6 file changed/);
    await writeFile(changed,build.legacy.assets.get(APP+"excel-formula-page.js"));
    const value=JSON.parse(await readFile(manifest,"utf8"));value.files.pop();
    await writeFile(manifest,JSON.stringify(value));
    await assert.rejects(buildPersonalStudyRelease({repoRoot:temp}),/Approved v6 release changed/);
  }finally{await rm(temp,{recursive:true,force:true});}
});
