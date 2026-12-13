import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { canonicalRecordJSON, recordDigest, validateScope, scopeKey,
  adaptLegacyAssignedAttempt, verifyLegacyAssignedAttempt, compareLegacyAttempts,
  EVENT_BYTES } from "../learning-records/record-contracts.mjs";
import { mapRecordedCriteria } from "../learning-records/criterion-map.mjs";
import { exampleBundle } from "../content/examples.mjs";
import { progressIdentity } from "../content/contracts.mjs";
import { appendCalculation, practiceCriteria, reviewCalculation } from "../../Office_work/Excel_study/calculation-history.mjs";

const scope = { kind: "central", namespace: "fixture", owner_id: "10000000-0000-4000-8000-000000000002" };
const material = { id: "20000000-0000-4000-8000-000000000001", version: 1 };
const id = n => "30000000-0000-4000-8000-" + String(n).padStart(12, "0");
const time = "2026-11-26T12:00:00.000Z";
async function source(attempt, changes = {}) {
  const bundle = exampleBundle(changes.context ?? "trade");
  const m = changes.material ?? material;
  const assignment = { schema_version: 1, kind: "assignment", id: "material." + m.id,
    version: 1, section_id: "office.excel", lesson_ref: { id: bundle.lesson.id, version: bundle.lesson.version },
    status: "assigned" };
  const activityId = bundle.lesson.activities.find(x => x.type === "sum-column").id;
  return { scope, material: m, assignment, bundle, activityId,
    originalProgressIdentity: await progressIdentity(assignment, bundle, activityId), attempt };
}
function current(n = 1, values = ["12", "8", "5"], formula = " =sum( B2:B4 ) ") {
  return appendCalculation([], values, formula, { id: id(n), submittedAt: time })[0];
}

test("R4-1A canonicalization pins exact strings, array order, blank, zero and object order", async () => {
  const a = { z: ["", 0, "0", " =SUM(B2:B4) ", "日本語", "halagang piso: é"], a: true };
  const b = { a: true, z: a.z };
  const canonical = canonicalRecordJSON(a);
  assert.equal(canonical, JSON.stringify(b));
  assert.equal(await recordDigest(a), await recordDigest(b));
  assert.equal(await recordDigest(a), "lr1:sha256:" + createHash("sha256").update(canonical).digest("hex"));
  assert.notEqual(await recordDigest(a), await recordDigest({ ...a, z: a.z.slice().reverse() }));
  assert.notEqual(await recordDigest({ a: " " }), await recordDigest({ a: "" }));
  assert.notEqual(await recordDigest({ a: 0 }), await recordDigest({ a: "0" }));
});

test("R4-1A UTF-8 bounds reject oversize evidence rather than clipping it", () => {
  const ascii = "x".repeat(EVENT_BYTES - 2);
  assert.equal(Buffer.byteLength(canonicalRecordJSON(ascii)), EVENT_BYTES);
  for (const text of ["日本語".repeat(4000), "é".repeat(17000), ascii + "x"])
    assert.throws(() => canonicalRecordJSON(text), /bound/);
  assert.equal(JSON.parse(canonicalRecordJSON("日本語・halaga ₱")), "日本語・halaga ₱");
});

test("R4-1A non-JSON, accessors, hidden/symbol keys and sparse arrays fail closed", () => {
  const cycle = {}; cycle.self = cycle;
  const extended = [1]; extended.extra = 2;
  const hidden = Object.defineProperty({}, "hidden", { value: 1 });
  const accessor = Object.defineProperty({}, "get", { enumerable: true, get() { throw Error("getter invoked"); } });
  for (const value of [undefined, NaN, Infinity, -0, 1n, () => 0, new Date(),
    Object.create(null), cycle, [,1], extended, hidden, { [Symbol("x")]: 1 }, JSON.parse('{"__proto__":{}}')])
    assert.throws(() => canonicalRecordJSON(value));
  assert.throws(() => canonicalRecordJSON(accessor), /data fields/);
});

test("R4-1A personal, sample, central namespaces and owners remain distinct", () => {
  const personal = { kind: "personal", installation_id: scope.owner_id };
  const sample = { kind: "sample", namespace: scope.namespace, workspace_id: scope.owner_id };
  assert.equal(new Set([scope, personal, sample, { ...scope, namespace: "other" },
    { ...scope, owner_id: id(7) }].map(scopeKey)).size, 5);
  assert.throws(() => validateScope({ ...personal, owner_id: scope.owner_id }));
  assert.throws(() => validateScope({ ...scope, namespace: "Bad Namespace" }));
  assert.ok(Object.isFrozen(validateScope(scope)));
});

test("R4-1A legacy acceptance and raw evidence are retained, without inventing a practice grade", async () => {
  const legacy = { id: id(1), submitted_at: time, values: ["12", "8", "5"],
    formula: "=S UM(B2:B4)", accepted: true, result: 25 };
  assert.equal(reviewCalculation(legacy).accepted, false);
  const input = await source(legacy);
  const sealed = await adaptLegacyAssignedAttempt(input);
  assert.deepEqual(sealed.record.original, legacy);
  assert.equal(Object.hasOwn(sealed.record.original, "evaluation_version"), false);
  assert.deepEqual(sealed.record.recorded_outcome,
    { calculation_accepted: true, calculation_result: 25, practice_grade: "not_recorded" });
  assert.equal(sealed.record.target.progress_identity, input.originalProgressIdentity);
  assert.equal(sealed.record.target.material_version, material.version);
  assert.deepEqual(await verifyLegacyAssignedAttempt(sealed, scope), sealed);
  assert.ok(Object.isFrozen(sealed.record.original.values));
  legacy.values[0] = "999";
  assert.equal(sealed.record.original.values[0], "12");
});

test("R4-1A v2 accepted/rejected outcomes, tool evidence and original identities round trip", async () => {
  const tool = appendCalculation([], ["12", "12", "5"], "=SUM(B2:B4)", {
    id: id(3), submittedAt: time, activity: "independent-copy-v1",
    toolState: { bold: false, fill: false, border: false, copy_used: true }
  })[0];
  for (const attempt of [current(), current(2, ["", "8", "5"], "=SUM(B2:B4)"), tool]) {
    const sealed = await adaptLegacyAssignedAttempt(await source(attempt));
    assert.deepEqual(sealed.record.original, attempt);
    assert.equal(sealed.record.original.evaluation_version, 2);
    assert.equal(sealed.record.event_id, attempt.id);
    assert.deepEqual(await verifyLegacyAssignedAttempt(JSON.parse(JSON.stringify(sealed)), scope), sealed);
  }
});

test("R4-1A corrupt or unsupported originals and wrong progress identity are refused", async () => {
  for (const patch of [{ evaluation_version: 99 }, { result: 999 }, { owner_id: scope.owner_id }]) {
    const input = await source({ ...current(), ...patch });
    await assert.rejects(() => adaptLegacyAssignedAttempt(input));
  }
  const input = await source(current());
  await assert.rejects(() => adaptLegacyAssignedAttempt({ ...input, originalProgressIdentity: "sum@1" }));
  await assert.rejects(() => adaptLegacyAssignedAttempt({ ...input,
    scope: { kind: "personal", installation_id: scope.owner_id } }));
});

test("R4-1A tampering and cross-owner verification fail; no source authority inferred from a digest", async () => {
  const sealed = await adaptLegacyAssignedAttempt(await source(current()));
  await assert.rejects(() => verifyLegacyAssignedAttempt(sealed, { ...scope, owner_id: id(8) }), /scope/);
  const altered = structuredClone(sealed);
  altered.record.original.formula = "=SUM(B2:B4)";
  await assert.rejects(() => verifyLegacyAssignedAttempt(altered, scope), /digest/);
  const wrongKey = structuredClone(sealed);
  wrongKey.record.target.progress_identity = "wrong";
  wrongKey.digest = await recordDigest(wrongKey.record);
  await assert.rejects(() => verifyLegacyAssignedAttempt(wrongKey, scope), /progress identity/);
  const grade = structuredClone(sealed);
  grade.record.recorded_outcome.practice_grade = 4;
  grade.digest = await recordDigest(grade.record);
  await assert.rejects(() => verifyLegacyAssignedAttempt(grade, scope), /outcome/);
});

test("R4-1A duplicate, resubmission and same-ID changed target/evidence stay distinguishable", async () => {
  const first = await adaptLegacyAssignedAttempt(await source(current()));
  const repeated = await adaptLegacyAssignedAttempt(await source(current()));
  const changed = await adaptLegacyAssignedAttempt(await source(current(1, ["13", "8", "5"])));
  const resubmit = await adaptLegacyAssignedAttempt(await source(current(2)));
  const otherTarget = await adaptLegacyAssignedAttempt(await source(current(), { context: "mechanical" }));
  const newVersion = await adaptLegacyAssignedAttempt(await source(current(), {
    material: { ...material, version: 2 }
  }));
  assert.equal(await compareLegacyAttempts(first, repeated, scope), "duplicate");
  assert.equal(await compareLegacyAttempts(first, resubmit, scope), "distinct");
  for (const variant of [changed, otherTarget, newVersion])
    assert.equal(await compareLegacyAttempts(first, variant, scope), "collision");
});

test("R4-1A exact F1 map matches every released lesson/context/mode with real rubric results", () => {
  const win = {};
  for (const name of ["formula-syntax.js", "excel-curriculum.js", "excel-scenarios.js", "excel-formula-foundations.js"]) {
    const code = readFileSync(new URL("../../Office_work/Excel_study/" + name, import.meta.url), "utf8");
    new Function("window", "TextEncoder", code)(win, TextEncoder);
  }
  const f = win.CommonplaceExcelFormulaFoundations, s = win.CommonplaceExcelScenarios;
  assert.equal(f.list().length, 5);
  assert.equal(s.list().length, 5);
  for (const scenario of s.list()) for (const lesson of f.list()) for (const mode of ["guided", "independent"]) {
    const ex = f.exercise(lesson.id, scenario.id, scenario.version, mode);
    for (const formula of [ex.formula, "=WRONG(B2:B4)"]) {
      const grade = f.grade(ex, formula, ex.values);
      const mapped = mapRecordedCriteria({ id: "formula-foundations", version: 1 }, mode, grade);
      assert.deepEqual(mapped.criteria.map(x => x.criterion_id),
        ["requested-formula", "valid-calculation", ...(mode === "independent" ? ["original-inputs"] : [])]);
      assert.deepEqual(mapped.criteria.map(x => x.passed), grade.criteria.map(x => x.passed));
      assert.equal(mapped.score, grade.score);
    }
  }
});

test("R4-1A assigned maps match actual released rubric for all four activities", () => {
  const rows = [["a", 12], ["b", 8], ["c", 5]], rubric = { id: "assigned-practice", version: 1 };
  const modes = ["guided-sum-v1", "independent-match-v1", "independent-format-v1", "independent-copy-v1"];
  const ids = [
    ["original-b2", "original-b3", "original-b4", "sum-range"],
    ["original-b2", "matched-original-b2", "original-b4", "sum-range"],
    ["heading-bold", "heading-fill", "heading-border", "original-inputs"],
    ["original-b2", "matched-original-b2", "original-b4", "sum-range", "observed-copy-paste"],
  ];
  modes.forEach((mode, i) => {
    const tools = { bold: true, fill: true, border: true, copy_used: true };
    for (const values of [["12", i === 1 || i === 3 ? "12" : "8", "5"], ["9", "9", "9"]]) {
      const grade = practiceCriteria(mode, rows, values, "=SUM(B2:B4)", tools);
      const mapped = mapRecordedCriteria(rubric, mode, grade);
      assert.deepEqual(mapped.criteria.map(x => x.criterion_id), ids[i]);
      assert.deepEqual(mapped.criteria.map(x => x.passed), grade.criteria.map(x => x.passed));
      assert.equal(mapped.score, grade.score);
    }
  });
});

test("R4-1A criterion drift, unsupported versions and inconsistent score fail closed", () => {
  const ref = { id: "assigned-practice", version: 1 };
  const grade = practiceCriteria("guided-sum-v1", [["a",12],["b",8],["c",5]], ["12","8","5"], "=SUM(B2:B4)");
  assert.throws(() => mapRecordedCriteria({ ...ref, version: 2 }, "guided-sum-v1", grade));
  assert.throws(() => mapRecordedCriteria(ref, "free", grade));
  assert.throws(() => mapRecordedCriteria(ref, "guided-sum-v1", { ...grade, score: 0 }));
  const changed = structuredClone(grade); changed.criteria[0].label = "Different criterion";
  assert.throws(() => mapRecordedCriteria(ref, "guided-sum-v1", changed));
  const reordered = { ...grade, criteria: grade.criteria.slice().reverse() };
  assert.throws(() => mapRecordedCriteria(ref, "guided-sum-v1", reordered));
});
