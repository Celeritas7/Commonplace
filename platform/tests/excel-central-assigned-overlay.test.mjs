import {test} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {centralAssignedCandidate,ASSIGNED_SOURCE_SHA,CENTRAL_ASSIGNED_FIXTURE} from "./fixtures/excel-central-assigned-candidate.mjs";

test("R4-3 central candidate is an exact-source generated overlay and leaves the public controller pinned",async()=>{
  const path=new URL("../../Office_work/Excel_study/assigned-lesson.mjs",import.meta.url),original=await readFile(path,"utf8");
  assert.equal(createHash("sha256").update(original).digest("hex"),ASSIGNED_SOURCE_SHA);
  const a=await centralAssignedCandidate(),b=await centralAssignedCandidate();
  assert.equal(a,b);
  assert.ok(a.includes(CENTRAL_ASSIGNED_FIXTURE));
  assert.ok(a.includes("appendCalculation([],inputs.map"));
  assert.ok(a.includes("attempts: structuredClone(legacyHistory)"));
  assert.ok(!a.includes("const full = history.length >= CALCULATION_HISTORY_LIMIT"));
  assert.ok(a.includes("await submission.save(frozen)"));
  assert.ok(a.includes("const frozen=await current.preparation"));
  assert.equal(await readFile(path,"utf8"),original);
  await assert.rejects(centralAssignedCandidate(original+"\n"),/source changed/);
  new Function(a.replaceAll(/^import .*$/mg,"").replaceAll(/^export \{.*$/mg,"").replace("export function","function"));
});
