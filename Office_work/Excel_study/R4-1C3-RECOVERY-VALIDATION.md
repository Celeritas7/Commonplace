# R4-1C3 — semantic recovery validation and isolated restoration

Continuation of [R4](LEARNING-RECORDS-PLAN.md#9-backup-restore-and-retention)
after PR #265. Reviewed main 61fd9d0b3aff64ea250487d738dca2333d0f14e6.
The exact #265 head fb8ae6f6ea42ecbcc5c0c0b7f6651325b7266bcf had 21
successful checks at inspection. That is not qualification of C3.

## Recovery boundary

The detached recovery stage now validates a selected complete captured
inventory and promotes exact, immutable record receipts into an isolated
readable recovery workspace. It never writes the current companion journal,
U8 study rows, personal progress, packs, accounts, hosted data or sync
operations. It does not apply a recovered draft or claim that a complete
lifetime history is available. A later host adapter must establish actual
ownership, verify current exact material eligibility and explicitly review
recovered alternatives. No user-facing writer/reader has been connected.

## Implemented contracts

- Require integrity-verified staged manifests from one exact source scope,
  capture ID and capture time. Rehash and replay all selected saved parts
  and receipts before semantic validation. Require disjoint, contiguous
  ranges through the declared upper checkpoint for all six implemented
  journal streams and, for a central capture, the owned Excel U8 study
  stream. Null is not empty. Reject gaps, overlaps, duplicate sets/keys,
  mismatched upper checkpoints and unsupported additional streams.
- Validate journal sequence, exact owner/scope keys, sealed record UUID
  and digest, supported schema, earlier same-target reading parents,
  collision indexes and the saved sequence counter. Retain a supported
  record's original bytes/outcome, including a failed assessment.
  Identity collisions are separately classified, not selected or counted
  as unqualified passes. Unknown/damaged personal variants with known
  outer identity/scope may remain unsupported archives; unsupported
  central variants fail closed because their eligibility is unverified.
- Validate exact source association, source/text hash and byte count,
  source continuation/counters, unique linked original locations and
  identity/digest references. A historical imported variant must retain
  provenance and exactly one creation link. Compare each linked original
  record to the actual original source at that path. Weak F1 summaries,
  unowned checklists and quarantined/unknown sources remain archives,
  not invented attempts. Original raw source text remains byte exact.
- Keep each captured legacy U8 row, including its pending/base values,
  conflicts/history and revision fields, as an inert isolated study
  alternative. Never replace a newer current draft or activate imported
  operation IDs, revisions or cloud delivery authority.
- Require an explicit central material eligibility callback (and the
  original source scope/active signal guard). Pass the exact recorded
  target/identity and material version when available, source association
  fingerprint for legacy sources, and legacy row identity for older U8
  rows. The callback must establish the actual material/version from
  trusted host context, not trust imported claims. Recheck all distinct
  material requests before promotion, status or recovered-page reads, as
  well as relevant item checks. This is a local defense-in-depth seam,
  not an authenticated account or revocation implementation.
- Add three stores to the isolated recovery-stage IndexedDB v2 only:
  recoveryMeta, recoveryPlan, recovered. Preserve all existing v1 manifest,
  part and record receipts. Persist a validated receipt plan only after
  every selected semantic/dependency check succeeds. Promotion advances
  a bounded checkpoint and pointer receipts atomically; if a transaction
  aborts, previous committed progress remains. Concurrent or repeated
  requests cannot inflate the selected workspace. The reader stays
  closed until every receipt has been promoted and rechecks hashes
  against the validated plan as pages are read. No third full text copy.
- A replacement device can recover the explicitly selected personal
  source scope into its distinct isolated staging installation. Source
  attempt IDs and installation provenance are unchanged. Replaying the
  same selection returns the same workspace. Selecting different sets
  for an already selected capture ID is refused; different capture IDs
  remain separate historical inventories, not an automatically merged
  lifetime history or new device/central ownership claim.

## Bounds and limits

Maximum 128 selected sets and 16 MiB total manifest text, 100,000 records
and 512 MiB logical capture bytes (existing capture bounds). Validate
one record at a time, retaining bounded compact identity/source indexes,
access requests and receipt locators; no full-history text array. The
plan receipt transaction and metadata consume local storage/memory.
Promotion uses at most 100 records per transaction; reader pages use
at most 100 records and 1 MiB raw text, or one existing bounded 32 MiB
source. Source text may be parsed twice to check provenance. Over-bound
or unavailable data remains in original files, not truncated.

Only currently implemented streams are eligible. Future progress
checkpoint/delivery/collision-annotation stores are not implemented,
and original sources larger than the existing 32 MiB capture limit need
a later explicit path. Capture recheck is not a cross-database atomic
snapshot. The isolated reader is not a live merge or a user-facing
restore UI. Actual host identity/material verification, real personal
scope and restore mapping, storage failure UX, active-draft comparison,
central journal admission/transport and physical iPad acceptance remain
later work. The semantic gate does not authenticate an untrusted file
or defend against arbitrary same-origin code replacing every local
database receipt; it checks bounded records and exact receipt integrity.

## Automated evidence

From repository root:
    node --test platform/tests/excel-learning-recovery-validation.test.mjs

From platform:
    npx playwright test tests/browser/excel-learning-recovery-promotion.spec.mjs

The Node suite checks split-set coverage, semantic corruption despite
valid outer file hashes, unsupported personal archive handling and
exact legacy source provenance. The Chromium suite checks real
IndexedDB capture/replay/promotion, failure injection, v1 staging
upgrade, denied/revoked material access, newer current-draft
preservation, and replacement-installation isolation.

Normal browser regression exercises 1,001 actual sealed fixture
variants in the real journal and capture, staging, promotion and
reopen reader. The focused recovery stress workflow runs the same
scenario at 10,001 (via CP_LR_LARGE_RECOVERY=1), separately from the
existing 15-minute full regression job. Both seed synthetic sealed
records in bounded fixture transactions; neither claims thousands of
real learner submissions. Existing live save/duplicate/quota tests
remain required. The extra CI job is limited to learning-record
changes, with read-only repository permission and no hosted keys.
Record actual exact-head check results before accepting this phase.

## R4-1 closure boundary

If applicable exact-head tests pass, the detached record, storage,
recovery-format, consistent capture, durable staging and isolated
recovery reader foundation can be reviewed as the R4-1 development
checkpoint. Do not treat this as the complete LR-01–LR-17 matrix or
a live restore/sync release. R4-2 must integrate the personal learner
workflow, exact released adapters, persistent progress, explicit
review and complete export/recovery UX before any new writer is
enabled. R4-3–R4-6 retain their existing central, conflict, transport
and reporting boundaries. Existing A1 native/device limitations remain
documented, with exhaustive workbook testing deferred.

No actual learner-data processing, live activation, hosted changes,
U8 migration, workbook or offline pack replacement is performed.
