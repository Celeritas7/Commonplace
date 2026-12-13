# R4-1B2 — typed learning events and personal source preservation

Continuation of [the R4 plan](LEARNING-RECORDS-PLAN.md#10-delivery-order-and-implementation-gates),
reviewed at merged main fee011b272c4d4fa9f307651ed30ef7bae52bced.
PR #262 final head 3b5af387ed59440b7370861a09b154fa891c9fcf had
21 successful checks at inspection. Those checks do not qualify this increment.

## Implemented, detached only

- Immutable version-1 typed event envelopes with a separate evidence union
  for attempt, reading-change, guided-completion and progress-resolution.
  Stable UUID and digest identity is shared with the earlier legacy assigned
  codec. Native submissions include explicit original times and outcome
  provenance. Local receipt time is separately retained in the journal row;
  retries retain the original receipt and do not change the digest.
- Supported formula evidence covers the pinned F1 personal five lessons and
  five professional contexts, plus existing assigned-SUM free/guided/
  independent activities. F1's dataset is embedded in its scenario version,
  so the two exact references are equal rather than a fabricated new dataset
  version. Record the exact submitted strings, blank values and tool flags,
  versioned criteria and original self-assessment result. Validate the stored
  map against exact IDs and its recorded score, without substituting a later
  grade. The explicit capture builder uses the reviewed rubric map.
- Explicit quiz submission records include a required question-set ID/version,
  question IDs, recorded choice counts, nullable selected indices and original
  score/results (or not_recorded). This is a structural format for a later
  reviewed quiz adapter, not a publication of a new quiz catalog or a claim
  that an arbitrary question-set reference is authorized. Current ungraded
  central document responses remain drafts; no quiz is inferred from them.
- Section 1 legacy assessment v1 preserves the original UUID, times, score,
  labels, criterion and skill IDs, grouped/addressed responses and scenario
  reference when present. Historical rubric remains legacy-unknown and full
  worksheet evidence not_recorded. New Section 1 assessment records can
  retain the original response object, exact current worksheet-criteria@1
  rubric and captured cell/style/formula snapshot, checking that the snapshot
  agrees with recorded response locations. No historical score is invented.
- Reading changes can mark or unmark. The typed format holds explicit prior
  event/digest references and a resolution references at least two heads.
  The detached store requires existing earlier parent variants in the same
  scope and exact target; it does not apply a resolution or declare the
  reading state resolved. Current-head comparison, conflict projections and
  stale-choice protection must precede any live reading writer. Guided
  completion is its own fact and never an attempt or an independent pass.
- Personal source capture preserves whole exact source text and immutable
  provenance. Section 1 records are imported in restartable 12-item chunks,
  deduplicated by the original identity/body, with unsupported records
  quarantined intact in the source archive. F1's old title/score summaries
  and the unowned preview checklist are inert archived evidence only:
  no UUID, submission timestamp, historical grade, mastery or account
  ownership is invented. Personal sources cannot be adopted into central
  scope. Reformatting retains separate source evidence, not extra attempts.
- Existing companion database version and stores are unchanged. New
  retainTypedEvent and readVerifiedPage methods use the same atomic
  insertion sequence, immutable variants, identity collision counts and
  existing page bounds. A reader labels unknown/damaged variants
  unsupported-or-invalid without deleting them. Raw pages remain available
  for recovery; verification flags are separate page metadata, not a
  mastery projection. An unverified event, or an identity collision, must
  not be used as an unqualified eligible pass.

The implementation supports local/sample synthetic operations only. No
application entry point or service worker imports these new modules; no real
source discovery, user record import, hosted service, schema migration,
permission change, enrollment, cloud receipt, or delivery intent. Existing
U8 database, packs, workbooks, lesson URLs and legacy state untouched.
The guard requires an explicitly supplied scope and active signal; it
is not the future host's verified ticket/material access contract.

## Field bounds and coverage

The typed codec uses the earlier strict canonical JSON bounds; both record
and sealed wrapper must fit 32 KiB UTF-8 (5,000 nodes, depth 20). It refuses
oversized data rather than clipping. F1 formula and each of three input
strings: 512 code units; assigned formula 80, each input 40, exact four
boolean tool flags when applicable. Calculation error text: 256. IDs are
versioned (100-character content ID; UUID v4 event identity). Times are
exact ISO UTC milliseconds; descriptive only, never conflict ordering.
Section 1 legacy labels/strings: 512; exact four historical criteria and
their known grouped response shapes; new worksheet snapshot up to 128
unique addressed cells, 512 code units per value/formula and three style
flags. Quiz up to 64 distinct questions, 2–20 choices per question; index
0-based or null. Reading parent count 0–32 (resolution 2–32), no repeated
parent identity or self-parent. Bounds are per payload, not lifetime
retention limits. No claim that all later F2–F6 task evidence fits a single
generic snapshot; their exact runtime, dataset, evidence and criterion
adapters require review before they emit durable submissions.

Personal raw-source bound is 32 MiB, with up to 10,000 Section 1 records
per scanned source and up to 12 items per committed step; over-bound
sources are refused or archived with explicit unsupported coverage, never
truncated. Existing F1 source max 100 summaries. Larger sources remain
in their original location pending the R4-1C fragment/recovery contract.
Only caller-supplied source slices are supported, not automatic inspection
of arbitrary personal browser state. Closed sessions, cap-refused attempts
and actions never recorded by the old client cannot be reconstructed.

## Automated gate

Run from root:
    node --test platform/tests/excel-learning-record-contracts.test.mjs platform/tests/excel-learning-source.test.mjs platform/tests/excel-learning-typed.test.mjs

Run actual Chromium IndexedDB fixtures:
    cd platform
    npx playwright test tests/browser/excel-learning-companion.spec.mjs tests/browser/excel-learning-typed.spec.mjs

The new Node groups use actual released F1 and Section 1 evaluators, exact
assigned rubric evidence, Unicode raw sources, malformed versions and
scope refusal. New Chromium groups cover typed retries, same-ID cross-kind
collisions, causal-parent refusal, personal archive resume, retained raw
unknown records, cross-scope refusal, old/new cursor coexistence and
transaction abort under synthetic quota injection. The old companion tests
remain required. Exact-head CI results are separate from this description.
No physical Windows/iPad acceptance or hosted test is claimed.

## Remaining

R4-1C: versioned complete recovery format with bounded parts, consistent
captured coverage, staged restore verification, interruption/resume, raw
source fragments and combined synthetic recovery acceptance. Include typed
events, legacy originals, provenance, weak archives, collisions, retained
receipt metadata and existing owned v1 study alternatives. Check larger
history bounds, replacement-device recovery semantics and compatible
reader coverage before connecting any writer.

R4-2: actual personal-device persistence, exact released adapters including
later lessons and versioned quiz definitions, separate progress dimensions,
reading-head/stale-choice checks, and storage-failure/recovery UX. R4-3
and R4-4 still own central ticket/material admission, legacy discovery,
draft bridge, live reconciliation and meaningful conflict choices.
Exhaustive A1 compatibility testing remains deferred. No hosted
changes or activation are permitted by this increment.
