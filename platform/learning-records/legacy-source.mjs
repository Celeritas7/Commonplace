// R4-1B1: exact, bounded source capture and a resumable legacy scanner.
// Callers supply reviewed scope/material bindings. No live host is wired here.
import { validateRecord, validateBundle, progressIdentity } from "../content/contracts.mjs";
import { validateAttempt } from "../learn/progress.mjs";
import { ownedKey } from "../offline/database.mjs";
import { adaptLegacyAssignedAttempt, canonicalRecordJSON, recordDigest, validateScope } from "./record-contracts.mjs";

export const SOURCE_BYTES = 32 * 1024 * 1024;
export const SOURCE_STATES = 10000;
export const IMPORT_ITEMS = 12;
const encoder = new TextEncoder();
const plain = v => v !== null && typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const fail = message => { throw Error(message); };
const exact = (a,b) => canonicalRecordJSON(a) === canonicalRecordJSON(b);

async function hash(text) {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", encoder.encode(text));
  return Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2,"0")).join("");
}
// The bundle has already passed the existing exact content validator. Sort
// keys for a stable association fingerprint without storing protected content.
function ordered(v) {
  if (Array.isArray(v)) return v.map(ordered);
  if (plain(v)) return Object.fromEntries(Object.keys(v).sort().map(k => [k,ordered(v[k])]));
  return v;
}
export async function bindLegacySource(scopeInput, input) {
  const scope = validateScope(scopeInput);
  if (scope.kind !== "central") fail("Central source binding required.");
  const m = structuredClone(input.material);
  if (!plain(m) || Object.keys(m).length !== 2 || typeof m.id !== "string" ||
      !uuid.test(m.id) || !Number.isSafeInteger(m.version) || m.version < 1)
    fail("Exact material version required.");
  const assignment = validateRecord(input.assignment), bundle = validateBundle(input.bundle);
  const activityId = input.activityId, sourceKey = input.sourceKey;
  if (assignment.kind !== "assignment" || assignment.section_id !== "office.excel" ||
      bundle.lesson.section_id !== "office.excel" ||
      !bundle.lesson.required_capabilities.includes("excel.sum.b2-b4.v1") ||
      !bundle.lesson.activities.some(a => a.id === activityId && a.type === "sum-column"))
    fail("Exact assigned Excel SUM source required.");
  const originalProgressIdentity = await progressIdentity(assignment,bundle,activityId);
  if (sourceKey !== ownedKey(scope.owner_id,"office.excel","progress",originalProgressIdentity))
    fail("Original U8 source key mismatch.");
  const contentHash = await hash(JSON.stringify(ordered({assignment,bundle})));
  const association = { material:m, activityId, sourceKey, originalProgressIdentity,
    content_hash:"source-content-v1:sha256:"+contentHash };
  return { scope, material:m, assignment, bundle, activityId, originalProgressIdentity,
    sourceKey, association, bindingDigest:await recordDigest(association) };
}

function envelope(raw, origin, bound) {
  let value;
  try { value = JSON.parse(raw); }
  catch {
    if (origin === "v1-backup-record") fail("Unverified backup source; retain the original file.");
    return { problem:"invalid-source-json" };
  }
  if (origin === "u8-study-row" && plain(value) && Object.hasOwn(value,"key") &&
      value.key !== bound.sourceKey) fail("Source row key mismatch.");
  const entry = origin === "u8-study-row" ? value?.data : value;
  if (!plain(entry)) {
    if (origin === "v1-backup-record") fail("Unverified backup source; retain the original file.");
    return {problem:"unsupported-source-envelope"};
  }
  if (Object.hasOwn(entry,"owner") && entry.owner !== bound.scope.owner_id)
    fail("Source owner mismatch.");
  if (Object.hasOwn(entry,"material") && entry.material !== bound.material.id)
    fail("Source material mismatch.");
  const expected = {section:"office.excel",kind:"progress",id:bound.originalProgressIdentity};
  if (Object.hasOwn(entry,"identity") && !exact(entry.identity,expected))
    fail("Source progress identity mismatch.");
  if (entry.owner !== bound.scope.owner_id || entry.material !== bound.material.id ||
      !entry.identity || (origin === "u8-study-row" && value.key !== bound.sourceKey)) {
    if (origin === "v1-backup-record") fail("Unverified backup source; retain the original file.");
    return {problem:"incomplete-source-envelope"};
  }
  return {entry};
}

// Fingerprint exact UTF-8 text, not a normalized or truncated attempt list.
// A backup record is a slice of a separately prevalidated backup; this does
// not verify a whole backup or authorize its promotion. Raw sources stay inert.
export async function prepareLegacyCapture(scope, input) {
  const raw = input.raw, origin = input.origin, locator = input.locator;
  if (!["u8-study-row","v1-backup-record"].includes(origin) ||
      typeof locator !== "string" || !locator.trim() || locator.length > 1024)
    fail("Bounded source origin and locator required.");
  if (typeof raw !== "string" || raw.length > SOURCE_BYTES)
    fail("Source exceeds capture bound; keep the original source.");
  const bytes = encoder.encode(raw);
  if (bytes.byteLength > SOURCE_BYTES || new TextDecoder("utf-8",{ignoreBOM:true}).decode(bytes) !== raw)
    fail("Source exceeds UTF-8 capture bound or is not losslessly encodable; keep the original source.");
  const bound = await bindLegacySource(scope,input);
  envelope(raw,origin,bound); // refuse a contradictory identity before any write
  const rawDigest = "source-utf8-v1:sha256:" + await hash(raw);
  const id = await recordDigest({origin,locator,sourceKey:bound.sourceKey,rawDigest});
  return {raw,id,origin,locator,sourceKey:bound.sourceKey,rawDigest,rawBytes:bytes.byteLength,
    bindingDigest:bound.bindingDigest,association:bound.association};
}

// Verify the archived bytes before interpreting or exporting a captured source.
export async function verifyCapturedRaw(raw, meta) {
  if (typeof raw !== "string" || raw.length > SOURCE_BYTES)
    fail("Retained source exceeds capture bound.");
  const bytes = encoder.encode(raw);
  if (bytes.byteLength !== meta.rawBytes || bytes.byteLength > SOURCE_BYTES ||
      new TextDecoder("utf-8",{ignoreBOM:true}).decode(bytes) !== raw ||
      "source-utf8-v1:sha256:" + await hash(raw) !== meta.rawDigest ||
      await recordDigest(meta.association) !== meta.bindingDigest ||
      await recordDigest({origin:meta.origin,locator:meta.locator,sourceKey:meta.sourceKey,rawDigest:meta.rawDigest}) !== meta.id)
    fail("Retained source integrity mismatch; no import performed.");
}
// Index alternative locations, not an unbounded list of their attempts.
// A malformed branch gets a quarantine item; other branches remain reviewable.
function alternatives(raw, origin, bound) {
  const parsed = envelope(raw,origin,bound);
  if (parsed.problem) return [{path:"$",problem:parsed.problem}];
  const {entry} = parsed, slots=[];
  const add = (path,value,problem) => {
    if (slots.length >= SOURCE_STATES) fail("alternative-bound");
    slots.push({path,value,problem});
  };
  const copies = (list,path,visit) => {
    if (list == null) return;
    if (!Array.isArray(list)) { add(path,null,"invalid-alternative-list"); return; }
    for (let i=0;i<list.length;i++) {
      const x=list[i], p=path+"/"+i;
      if (!plain(x) || !Object.hasOwn(x,"value")) add(p,null,"invalid-alternative");
      else visit(x,p);
    }
  };
  try {
    add("/value",entry.value);
    if (entry.pending != null) {
      if (!plain(entry.pending) || !Object.hasOwn(entry.pending,"value"))
        add("/pending",null,"invalid-pending");
      else add("/pending/value",entry.pending.value);
    }
    if (entry.base_value != null) add("/base_value",entry.base_value);
    copies(entry.conflicts,"/conflicts",(x,p)=>add(p+"/value",x.value));
    copies(entry.history,"/history",(x,p)=>{
      add(p+"/value",x.value);
      copies(x.conflicts,p+"/conflicts",(c,q)=>add(q+"/value",c.value));
    });
  } catch(e) {
    if (e.message !== "alternative-bound") throw e;
    // Archive the whole source. Never pretend the first 10,000 cover it.
    return [{path:"$",problem:"source-alternative-bound"}];
  }
  return slots;
}

function attemptsFor(slot,bound) {
  if (slot.problem) return {problem:slot.problem};
  if (slot.value === null) return {attempts:[]};
  const v = slot.value;
  if (!plain(v) || v.version !== 1 || !plain(v.worksheet))
    return {problem:"unsupported-progress-value"};
  const attempts = Object.hasOwn(v.worksheet,"attempts") ? v.worksheet.attempts : [];
  if (!Array.isArray(attempts) || attempts.length > 40)
    return {problem:"unsupported-legacy-attempt-list"};
  try {
    // Validate the rest of the exact v1 envelope. Each original attempt gets
    // validated independently, so an unsupported sibling or identity variant
    // cannot erase an otherwise supported original.
    validateAttempt({...v,worksheet:{...v.worksheet,attempts:[]}},
      {payload:{content:{format:"bundle",bundle:bound.bundle}}});
  } catch { return {problem:"invalid-progress-envelope"}; }
  return {attempts};
}
export const firstCursor = () => ({state:0,attempt:0,ordinal:0});
export async function planLegacyChunk(raw, meta, bound, {limit=IMPORT_ITEMS}={}) {
  if (!Number.isSafeInteger(limit) || limit<1 || limit>IMPORT_ITEMS)
    fail("Invalid import chunk limit.");
  if (meta.bindingDigest !== bound.bindingDigest || meta.sourceKey !== bound.sourceKey)
    fail("Source association changed; preserve and review the original.");
  const slots = alternatives(raw,meta.origin,bound);
  const cursor = {...meta.cursor};
  if (![cursor.state,cursor.attempt,cursor.ordinal].every(n=>Number.isSafeInteger(n)&&n>=0) ||
      cursor.state>slots.length) fail("Invalid source continuation.");
  const items=[];
  while (cursor.state<slots.length && items.length<limit) {
    const slot=slots[cursor.state], info=attemptsFor(slot,bound);
    let item;
    if (info.problem || !info.attempts.length) {
      if (cursor.attempt!==0) fail("Invalid source continuation.");
      item={path:slot.path,outcome:info.problem?"quarantined":"empty",reason:info.problem??null};
      cursor.state++; cursor.attempt=0;
    } else {
      const i=cursor.attempt;
      if (i>=info.attempts.length) fail("Invalid source continuation.");
      const path=slot.path+"/worksheet/attempts/"+i;
      try {
        const sealed=await adaptLegacyAssignedAttempt({...bound,attempt:info.attempts[i]});
        item={path,outcome:"attempt",sealed};
      } catch {
        item={path,outcome:"quarantined",reason:"unsupported-or-invalid-attempt"};
      }
      cursor.attempt++;
      if (cursor.attempt===info.attempts.length) {cursor.state++;cursor.attempt=0;}
    }
    items.push({...item,ordinal:cursor.ordinal++});
  }
  return {cursor,items,done:cursor.state===slots.length};
}
