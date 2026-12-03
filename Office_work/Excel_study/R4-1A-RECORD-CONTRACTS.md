# R4-1A — record contracts and legacy evidence foundation

Status: implementation increment of [R4-1](LEARNING-RECORDS-PLAN.md#10-delivery-order-and-implementation-gates).
No application entry point imports these modules. No storage, authentication,
database migration, sync, release manifest, offline pack, workbook or hosted
configuration change. This is not completion of R4-1 or the LR matrix.

## Reviewed source baseline

Main 335f347f43e8e9760ef5bd9bd6528b612a9bbb14.
The existing calculation history validator and exact curriculum versions
are reused, not replaced. The current U8 database remains at version 1.
A1 exhaustive compatibility testing is deferred; its recorded observations
remain valid and unperformed native/device checks remain untested.

## Implemented contracts

- Canonicalization v1 uses JSON primitives, exact strings, dense ordered
  arrays, sorted UTF-16 object keys and finite numbers. It rejects non-JSON,
  accessor/hidden fields, negative zero, unsafe keys, cycles and over-bound
  payloads. No trimming or Unicode normalization. Maximum 32 KiB encoded
  UTF-8, 5,000 nodes, 20 nesting levels; bounds are not history retention caps.
  This is a local versioned format, not an RFC 8785 claim. SHA-256 digests use
  the lr1:sha256: prefix. Hashing is asynchronous before any future write
  transaction.
- Scope shapes distinguish central namespace/owner, personal installation and
  synthetic sample workspace. None proves authorization or allows adoption.
- The initial attempt codec supports the central assigned calculation legacy
  source only. It retains the exact original object, original event UUID,
  material-version ID/version, logical assignment, lesson/concept/scenario/
  dataset/activity references and original progress identity. It verifies the
  original key using the existing progressIdentity implementation. The
  original calculation outcome is explicit; the original full practice grade
  is not_recorded. No current grade is substituted.
- Verification requires an expected scope and verifies content digest and
  identity. Comparison distinguishes identical retry, distinct submission and
  owner-wide same-ID collision (including a changed target). It never chooses
  a winner. Provenance links and delivery metadata are not part of the sealed
  attempt. No storage or import authority is established here.
- Exact version-1 F1 and assigned-practice criterion maps are checked against
  actual released evaluator output. Stable IDs are declared explicitly; label
  and order drift rejects the mapping. The maps are for contemporaneous
  grading, not for fabricating historical criterion outcomes.

The legacy central codec inherits the source validator's existing three
strings (40 code units each), formula (80), UUID, timestamp and tool-state
bounds. An unsupported or corrupt record must be archived intact by the
future source importer rather than truncated, converted to a failed attempt,
or discarded. The codec does not implement that importer. The source caller
must obtain the exact authorized source material and scope; it must not treat
these helpers as an access-control boundary.

## Test and review

Run from the repository root:
    node --test platform/tests/excel-learning-record-contracts.test.mjs

The test file exercises Unicode bounds, malformed/non-JSON data, scope
isolation, original evaluation and grade provenance, exact content keys,
tampering, collision classification, and the real five-context F1 and
assigned-practice rubrics. The existing platform node test glob includes it.
Full CI, compatibility and physical device evidence must be reported
separately, on the exact revision tested.

## Pending within R4-1

R4-1B: remaining typed event/evidence schemas (native submissions, Section 1
legacy record, legacy weak summaries, reading/guided/resolution facts),
compatibility fixtures, paged companion database/store API and resumable source
importer with atomic source/checkpoint promotion and quarantined raw sources.

R4-1C: bounded versioned recovery/backup manifests and part verification,
incomplete/interrupt/retry handling, consistent captured coverage, collision
and unsupported-source preservation, and the combined synthetic recovery
acceptance. Review final R4-1 completeness against plan section 10 before
R4-2. No new writer may be connected until compatible recovery is ready.
