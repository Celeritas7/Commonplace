// R4-1A: detached, data-only contracts. No storage, network, host ticket or
// live application entry point. A valid digest is not proof of authorization.
import { validateRecord, validateBundle, progressIdentity } from "../content/contracts.mjs";
import { validateCalculationHistory } from "../../Office_work/Excel_study/calculation-history.mjs";

export const EVENT_BYTES = 32 * 1024;
const encoder = new TextEncoder();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const CONTENT_ID = /^[a-z][a-z0-9.-]{0,99}$/;
const NAMESPACE = /^[a-z0-9-]{1,80}$/;
const DIGEST = /^lr1:sha256:[0-9a-f]{64}$/;
const fail = message => { throw Error(message); };

function keys(value, expected) {
  if (!value || Object.getPrototypeOf(value) !== Object.prototype ||
      Object.keys(value).length !== expected.length ||
      !expected.every(key => Object.hasOwn(value, key)))
    fail("Unexpected record fields.");
}
function matches(value, pattern, message) {
  if (typeof value !== "string" || !pattern.test(value)) fail(message);
}
function positiveVersion(value) {
  if (!Number.isSafeInteger(value) || value < 1) fail("Invalid content version.");
}
function reference(value) {
  keys(value, ["id", "version"]);
  matches(value.id, CONTENT_ID, "Invalid content identity.");
  positiveVersion(value.version);
}
function versionRef(value) { return { id: value.id, version: value.version }; }

// Canonicalization v1: JSON primitives, exact strings, sorted UTF-16 object
// keys, ordered dense arrays, finite JSON numbers (no negative zero). Reject
// rather than normalize unsupported objects. This is not RFC 8785/JCS.
export function canonicalRecordJSON(value) {
  const stack = new Set();
  let nodes = 0, stringUnits = 0;
  function string(s) {
    stringUnits += s.length;
    if (stringUnits > EVENT_BYTES) fail("Record exceeds UTF-8 bound.");
    return JSON.stringify(s);
  }
  function visit(v, depth) {
    if (++nodes > 5000 || depth > 20) fail("Record is too complex.");
    if (v === null || typeof v === "boolean") return JSON.stringify(v);
    if (typeof v === "string") return string(v);
    if (typeof v === "number") {
      if (!Number.isFinite(v) || Object.is(v, -0)) fail("Unsupported JSON number.");
      return JSON.stringify(v);
    }
    if (typeof v !== "object" || stack.has(v)) fail("Unsupported or cyclic JSON value.");
    stack.add(v);
    const own = Reflect.ownKeys(v);
    function data(k) {
      const descriptor = Object.getOwnPropertyDescriptor(v, k);
      if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, "value"))
        fail("Only enumerable data fields are supported.");
      return descriptor.value;
    }
    let encoded;
    if (Array.isArray(v)) {
      if (Object.getPrototypeOf(v) !== Array.prototype || v.length > 5000 ||
          own.length !== v.length + 1) fail("Unsupported array.");
      const items = [];
      for (let i = 0; i < v.length; i++) items.push(visit(data(String(i)), depth + 1));
      encoded = "[" + items.join(",") + "]";
    } else {
      if (Object.getPrototypeOf(v) !== Object.prototype || own.length > 5000 ||
          own.some(k => typeof k !== "string" || ["__proto__", "constructor", "prototype"].includes(k)))
        fail("Unsupported object.");
      encoded = "{" + own.sort().map(k => string(k) + ":" + visit(data(k), depth + 1)).join(",") + "}";
    }
    stack.delete(v);
    return encoded;
  }
  const encoded = visit(value, 0);
  if (encoder.encode(encoded).byteLength > EVENT_BYTES) fail("Record exceeds UTF-8 bound.");
  return encoded;
}

async function sha256(text) {
  const bytes = await globalThis.crypto.subtle.digest("SHA-256", encoder.encode(text));
  return Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, "0")).join("");
}
export async function recordDigest(value) {
  return "lr1:sha256:" + await sha256(canonicalRecordJSON(value));
}
const copy = value => JSON.parse(canonicalRecordJSON(value));
function freeze(value) {
  if (value && typeof value === "object") {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

// Scope is a local grouping/identity claim only. The future host must
// derive central scope from its verified ticket before and after async work.
export function validateScope(input) {
  const scope = copy(input);
  switch (scope?.kind) {
    case "central":
      keys(scope, ["kind", "namespace", "owner_id"]);
      matches(scope.namespace, NAMESPACE, "Invalid namespace.");
      matches(scope.owner_id, UUID, "Invalid owner identity.");
      break;
    case "personal":
      keys(scope, ["kind", "installation_id"]);
      matches(scope.installation_id, UUID, "Invalid installation identity.");
      break;
    case "sample":
      keys(scope, ["kind", "namespace", "workspace_id"]);
      matches(scope.namespace, NAMESPACE, "Invalid namespace.");
      matches(scope.workspace_id, UUID, "Invalid sample identity.");
      break;
    default: fail("Unsupported learning-record scope.");
  }
  return freeze(scope);
}
export function scopeKey(scope) { return canonicalRecordJSON(validateScope(scope)); }
function requireScope(scope, expected) {
  if (scopeKey(scope) !== scopeKey(expected)) fail("Learning-record scope mismatch.");
}

function validateTarget(target) {
  keys(target, ["material_id", "material_version", "assignment_ref", "lesson_ref",
    "concept_ref", "scenario_ref", "dataset_ref", "activity_id", "progress_identity"]);
  matches(target.material_id, UUID, "Invalid material version identity.");
  positiveVersion(target.material_version);
  for (const name of ["assignment_ref", "lesson_ref", "concept_ref", "scenario_ref", "dataset_ref"])
    reference(target[name]);
  matches(target.activity_id, CONTENT_ID, "Invalid activity identity.");
  if (typeof target.progress_identity !== "string" || target.progress_identity.length > 160)
    fail("Invalid original progress identity.");
}
// Reconstruct the exact existing identity tuple from the retained references;
// never replace a long identity with a title or the current assignment.
async function targetIdentity(t) {
  const parts = ["cp-content-v1", "office.excel"];
  for (const name of ["assignment_ref", "lesson_ref", "concept_ref", "scenario_ref", "dataset_ref"])
    parts.push(t[name].id, t[name].version);
  parts.push(t.activity_id);
  const tuple = JSON.stringify(parts);
  return tuple.length <= 160 ? tuple : "cp-content-v1:sha256:" + await sha256(tuple);
}

function validateLegacy(input, expectedScope) {
  const record = copy(input);
  keys(record, ["schema_version", "canonicalization_version", "adapter_version", "kind",
    "section_id", "scope", "event_id", "target", "source_type", "original", "recorded_outcome"]);
  if (record.schema_version !== 1 || record.canonicalization_version !== 1 ||
      record.adapter_version !== 1 || record.kind !== "attempt" ||
      record.section_id !== "office.excel" || record.source_type !== "legacy-assigned-calculation")
    fail("Unsupported learning-record version or kind.");
  if (validateScope(record.scope).kind !== "central") fail("Central legacy scope required.");
  requireScope(record.scope, expectedScope);
  validateTarget(record.target);
  // Use the existing frozen legacy/versioned evaluator; retain the original
  // record, including absent evaluation_version and raw formula whitespace.
  const [original] = validateCalculationHistory([record.original]);
  if (record.event_id !== original.id) fail("Original attempt identity mismatch.");
  keys(record.recorded_outcome, ["calculation_accepted", "calculation_result", "practice_grade"]);
  if (record.recorded_outcome.calculation_accepted !== original.accepted ||
      record.recorded_outcome.calculation_result !== original.result ||
      record.recorded_outcome.practice_grade !== "not_recorded")
    fail("Recorded outcome mismatch.");
  return freeze(record);
}
async function sealLegacy(input, expectedScope) {
  const record = validateLegacy(input, expectedScope);
  if (record.target.progress_identity !== await targetIdentity(record.target))
    fail("Original progress identity mismatch.");
  return freeze({ record, digest: await recordDigest(record) });
}

// Accept only exact source evidence supplied by a future reviewed host.
// Material ownership/access is not established by this function. An importer
// must preserve/quarantine the complete original source on any rejection.
export async function adaptLegacyAssignedAttempt({ scope, material, assignment, bundle,
    activityId, originalProgressIdentity, attempt }) {
  const boundScope = validateScope(scope);
  if (boundScope.kind !== "central") fail("Central legacy scope required.");
  const materialRef = copy(material);
  keys(materialRef, ["id", "version"]);
  matches(materialRef.id, UUID, "Invalid material version identity.");
  positiveVersion(materialRef.version);
  const a = validateRecord(assignment), b = validateBundle(bundle);
  const [original] = validateCalculationHistory([copy(attempt)]);
  if (a.kind !== "assignment" || a.section_id !== "office.excel" ||
      b.lesson.section_id !== "office.excel" ||
      !b.lesson.activities.some(x => x.id === activityId && x.type === "sum-column"))
    fail("Exact Excel SUM source required.");
  const target = { material_id: materialRef.id, material_version: materialRef.version,
    assignment_ref: versionRef(a), lesson_ref: versionRef(b.lesson), concept_ref: versionRef(b.concept),
    scenario_ref: versionRef(b.scenario), dataset_ref: versionRef(b.dataset),
    activity_id: activityId, progress_identity: originalProgressIdentity };
  validateTarget(target);
  const actual = await progressIdentity(a, b, activityId);
  if (actual !== originalProgressIdentity) fail("Original progress identity mismatch.");
  return sealLegacy({ schema_version: 1, canonicalization_version: 1, adapter_version: 1,
    kind: "attempt", section_id: "office.excel", scope: boundScope, event_id: original.id,
    target, source_type: "legacy-assigned-calculation", original,
    recorded_outcome: { calculation_accepted: original.accepted,
      calculation_result: original.result, practice_grade: "not_recorded" } }, boundScope);
}

export async function verifyLegacyAssignedAttempt(input, expectedScope) {
  const snapshot = copy(input);
  keys(snapshot, ["record", "digest"]);
  matches(snapshot.digest, DIGEST, "Invalid record digest.");
  const sealed = await sealLegacy(snapshot.record, validateScope(expectedScope));
  if (sealed.digest !== snapshot.digest) fail("Learning-record digest mismatch.");
  return sealed;
}

// The eventual store must enforce this same owner-wide identity in its
// transaction. This comparison alone is not a durable deduplication store.
export async function compareLegacyAttempts(left, right, expectedScope) {
  const scope = validateScope(expectedScope);
  const [a, b] = await Promise.all([
    verifyLegacyAssignedAttempt(left, scope), verifyLegacyAssignedAttempt(right, scope)
  ]);
  if (a.record.event_id.toLowerCase() !== b.record.event_id.toLowerCase()) return "distinct";
  return a.digest === b.digest ? "duplicate" : "collision";
}

// R4-1B2 reuses the original exact central target contract without widening
// legacy evidence validation. This checks shape/identity, not material access.
export async function verifyCentralTarget(input) {
  const target = copy(input);
  validateTarget(target);
  if (target.progress_identity !== await targetIdentity(target))
    fail("Original progress identity mismatch.");
  return freeze(target);
}
