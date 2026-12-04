# R4-1C2 — consistent capture and durable restore staging

Continuation of [R4](LEARNING-RECORDS-PLAN.md#9-backup-restore-and-retention)
after PR #264. Reviewed main 214de9c0db0468d818be7eb4e0940c596fd5603d.
PR #264 final head 932c2e5293f8d7b28b48bef7f6e723d24879a11a had 21 successful
checks. Those results are not qualification of C2.

## Implemented

* Additive detached companion IndexedDB v2: captureMeta and captureRows.
  Existing six stores and sequence index are retained on upgrade. No live
  application imports the companion. The older detached v1 test client
  cannot open an upgraded companion with its explicit lower version;
  U8 remains version 1, with its existing opener, keys and stores unchanged.
* Capture the six companion streams in one IndexedDB transaction, including
  immutable variants, collision index, source metadata, exact raw sources,
  source links and journal counter. Copy using cursors to detached snapshot
  stores, verify contiguous sequence/index coverage, and retain captured
  metadata. No whole-journal array or source deletion.
* For central Excel study, require an explicit owned study reader and
  paused-new-draft guard. Read only the owner's office.excel study rows
  (progress, notes, bookmarks) in a bounded U8 readonly cursor transaction.
  Compare a second full ordered key/value inventory after companion capture,
  including all current, pending, base, conflict and history fields. Any
  observed mismatch, missing database, scope loss, or unsupported row fails
  closed. Existing old-client writes after the final read are outside this
  capture. This is a pair of explicit database cutoffs, not a cross-DB
  atomic snapshot. The host must implement the real draft pause/authorization.
* Complete the detached capture only when the owned legacy recheck passes.
  Interrupted captures are retained as journal-captured and cannot export.
  Capture IDs cannot be reused to silently replace earlier evidence.
  Personal/sample captures cannot adopt central rows. Unavailable stores
  and noncaptured personal legacy sources remain null in coverage, not zero.
* Export the frozen snapshot via C1 multipart framing, with bounded pages and
  optional disjoint ranges referencing the same capture and upper checkpoints.
  No mutation of captured data by later attempts or legacy edits.
* Separate recovery-staging database keyed by local installation workspace
  and exact original source scope. Durable manifest, verified part and
  reconstructed record receipts preserve exact original text. A retry
  re-verifies existing part bytes, requests only missing parts, and matches
  the original receipt by manifest hash/stream/ordinal. A reused export-set
  ID with different manifest is refused. Record-store failure leaves earlier
  committed receipts and original files intact. Only verified part/record
  counts qualify for integrity-verified; this never marks promoted or
  completeHistory. A replacement personal installation can stage its
  explicitly selected source scope separately without rewriting the old
  scope or implying central ownership.
* No staged record is rendered or applied to a live journal/draft. The
  status API exposes receipts only. Imported metadata is inert, including
  revision/operation IDs. No active data is replaced.

## Bounds and limitations

One detached capture is bounded to 100,000 rows and 512 MiB raw record
text (each record still limited to C1's 32 MiB). These are capture work
limits, not lifetime attempt caps. Over-bound capture fails with originals
untouched; range-splitting of a successfully captured snapshot is supported,
larger snapshot acquisition remains a limitation. The two U8 snapshots
are each bounded by the existing 10,000-row/32 MiB envelope limits and
can coexist in memory during recheck. Ordinary export pages use up to 100
rows / approximately 1 MiB of raw text, or one bounded large source.
No promise of quota sufficiency; detached storage consumes local space.
Unsupported JSON shapes are refused rather than silently lost during
serialization. Raw unknown source text is preserved exactly; no arbitrary
browser-storage export, credentials or private attachment enumeration.
Caller must review source eligibility before live export. Real host scope,
material access, semantic record validation and cryptographic authenticity
are not established by a hash or callback. U8 legacy reader reads only the
Excel section; it does not claim a whole-platform backup.

## Automated evidence

    node --test platform/tests/excel-learning-recovery-capture.test.mjs
    cd platform
    npx playwright test tests/browser/excel-learning-recovery.spec.mjs

Four new Node groups and four real Chromium IndexedDB groups exercise
capture identity, lossless serialization, range/legacy comparison,
version-1 companion coexistence, stable captured source metadata and
later edits, owned Excel notes/bookmarks/alternatives, cross-owner refusal,
old-client mutation, multipart raw-source recovery, replacement
installation isolation, persistent part replay and synthetic quota-related
record-stage failure. The previous companion damage-injection fixture now
opens the declared companion version. Exact-head CI results must be
reported separately; no physical device or hosted testing is claimed.

## Remaining final R4-1 gate

C2 is capture and durable staging, not complete live restoration.
The remaining recovery promotion/acceptance increment must validate
exact scope/material eligibility and every staged semantic dependency,
reconcile collision/identity and source-link relationships, verify
coverage across sets, promote in bounded idempotent chunks with durable
checkpoints and retain differing existing drafts. It must preserve unknown
sources without granting access or inventing grades, keep restored
transport metadata inert, implement the compatible isolated recovery
reader, and exercise actual large-history journal capture/reopen/restore
including interruption. Only then review R4-1 closure and proceed to
R4-2 personal persistence and real save-failure/recovery UX.

No live writer, actual learner-data processing, U8 migration, service
worker/pack change, account/permission change, hosted installation or
production activation is permitted. Exhaustive A1 testing remains deferred.
