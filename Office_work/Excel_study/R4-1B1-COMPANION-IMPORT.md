# R4-1B1 — companion journal and resumable legacy source import

Implementation increment of [R4-1](LEARNING-RECORDS-PLAN.md#10-delivery-order-and-implementation-gates).
Reviewed main bf0ebfc3ed8f65b4552df8c62376ad5b3d8d9d85 after PR #261.
R4-1A's exact final head a86a1e4d7784edd4342494e0b88e05b212d2e6a3
had 21 successful GitHub check runs at inspection. This is not R4-1B1 evidence.

## Implementation boundary

New detached modules only; no live entry point, writer, host authorization,
drain, U8 change, migration, workbook, shell/pack or deployment configuration
change. No actual learner source has been imported. Scope checks here are
defense-in-depth for a caller that must establish current verified scope and
material access in a later reviewed host adapter; the synthetic callback is
not authorization. The old U8 database name, version 1, stores and keys stay
unchanged. The new companion is version 1 under commonplace-lr:central:
(project namespace, owner-separated keys); personal and synthetic sample
database names are distinct. Only central assigned legacy calculations have
an importer in this increment.

The stores retain immutable attempt variants, owner-wide identity counts,
source metadata, raw source bytes, per-location provenance and a per-scope
sequence. The source archive is inert; legacy operation IDs, revisions and
pending data do not confer delivery or restore authority.

## Source capture and copy

- Bind a captured owned U8 progress row (or an individual record slice from
  a separately prevalidated v1 backup) to the exact material version,
  assignment/bundle, activity and original U8 key. Contradictory owner,
  material or identity is refused. An unverifiable backup must be retained
  externally. Known bound malformed live sources are captured as quarantine.
- Fingerprint exact losslessly encoded UTF-8 source text and source origin/
  locator; verify archive bytes and association fingerprint before reading
  for import. Source provenance is independent from attempt identity. A
  reformatted source retains a separate archive but does not inflate the
  attempt count. The association hashes reviewed content without storing the
  private bundle bytes. The caller must resupply the exact bundle on resume.
- Archive a source and pending checkpoint together. Inspect current, pending,
  base, unresolved conflicts, archived values and their nested conflicts
  separately, even when their values are identical. No pruning, no source
  writes, no grade reconstruction. A malformed/unknown attempt becomes a
  quarantine link while valid sibling records remain available. Unsupported
  source envelopes are archived as such, not treated as zero attempts.
- One raw source is bounded to 32 MiB UTF-8 and 10,000 alternative locations
  for scanning; the latter overflow archives the entire source with a
  quarantine marker rather than promoting a partial prefix. Larger/unencodable
  sources are explicitly refused and must remain in their original location
  for the later fragment/recovery contract. These are per-source work bounds,
  not retention caps. A raw source is parsed on each resume; large-input
  streaming/fragmentation remains a future recovery optimization.
- Each import call plans at most 12 location/attempt items before starting
  an IndexedDB write transaction. Source cursor, variant/identity updates,
  source links and sequence advance atomically. Stale concurrent continuation
  returns a retryable status; committed source progress is never rewound.
  A same-scope same-ID changed digest retains a distinct variant and marks the
  identity as collided. Exact retries link to one retained variant; distinct
  UUIDs remain distinct. No pass projection or collision resolution here.
- Scope guard and abort signal are checked before and after asynchronous work,
  on request callbacks and at transaction completion. If scope is lost after
  commit, retained work belongs to the original scope and the stale caller
  gets no success/read result. Retry only within that scope.

## Paged read API

Immutable variant pages use a transactionally allocated per-scope insertion
sequence and explicit captured upper checkpoint. Row limit 100, approximate
response byte accounting (UTF-8 rows plus 128-byte envelope) maximum 1 MiB,
minimum 64 KiB; never skip a row that does not fit. Source inventory and
provenance links are also paged. Raw-source reads verify the archived hash.
Collision counts and source statuses are mutable and separately read; these
pages alone are not a consistent multi-store complete backup. R4-1C must
implement that capture/restore contract.

## Automated evidence

Run the detached source tests:
    node --test platform/tests/excel-learning-source.test.mjs

Run the actual Chromium IndexedDB fixture tests:
    cd platform
    npx playwright test tests/browser/excel-learning-companion.spec.mjs

These tests cover source binding, malformed/unknown evidence, exact raw bytes,
current/pending/base/conflict/history lineage, duplicate/reformatted source
retries, changed-evidence collisions, multiple connections, source checkpoint
rollback under injected quota failure, reopen, old U8 coexistence, and
125 distinct events with a captured page cutoff. The failure injection is a
synthetic transaction abort, not a physical low-storage device result. Browser
tests are on a disposable localhost origin; no physical iPad or native Excel
acceptance is asserted. Report CI only after actual exact-head results.

## Remaining foundation work

R4-1B2: typed native submissions, personal Section 1 legacy attempts, weak
session summaries and reading/guided/resolution facts, compatible typed
reader/store integration and fixtures. R4-1C: versioned backup manifest/parts,
incomplete/interrupt/retry handling, consistent multi-store capture and
restore promotion, oversized raw source fragmentation, combined recovery
acceptance including the larger history bounds. Central live-source discovery,
verified ticket/material admission, old-client reconciliation, bridge and
transport are later R4 packages. No new live writer may be connected before
compatible complete recovery and save-failure handling are ready.
