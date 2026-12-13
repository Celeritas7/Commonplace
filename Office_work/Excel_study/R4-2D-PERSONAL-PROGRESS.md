# R4-2D — unified personal progress and resumable study checkpoints

Base d44e1008f44b8254fd7428169c3822f564425368; PR #270 merged with 22 successful exact-head checks and Vercel success.

## Progress

The bounded reader reconstructs the local journal for all 39 independent practice/assessment targets per professional context, separately from quizzes, reading decisions, guided task passes and Section 1 guided completions. It uses exact lesson/context/dataset versions, quiz answer pins, stable original outcomes, journal sequence and collision identity. Latest failed attempts do not erase earlier passes/best outcomes. Imported historical assessments with unknown rubric provenance and unowned checklist archives do not manufacture current mastery. Unknown or collided evidence is not credited. Paged scans retry on an intervening append, keep only bounded summaries and 30 recent attempts, and fail closed on sequence gaps.

Explicit reading and Section 1 guide adapters preserve separate facts; only completed semantic guide sequences can create the latter. They are local client evidence, not certification.

## Draft and resume checkpoints

The detached companion DB is additively upgraded to v3 with one scoped checkpoint store; U8, installed packs, authentication and released pages remain unchanged. Use exact released selection/target/view, a bounded controller-state envelope, expected revision/digest and fresh write UUID. The draft and resume pair commits atomically; quota/transaction failures keep the previous rows. Exact latest retry is idempotent; a stale/partial duplicate decision requires review instead of overwriting newer work. A retry after a subsequent edit returns stale, not a lifetime mutation receipt. Drafts are not attempts or quiz submissions.

F1/F2 worksheet field shapes are checked. Section 1 and advanced envelopes are bounded inert data with named controller fields; application-specific reconstruction/validation is still required before restoring those controllers. No automatic collection of local files, legacy unowned state, or real learner data. Explicit legacy checklist capture retains raw bytes as an unowned archive. The old localStorage checklist remains unchanged. The current event/checkpoint envelope has a 32 KiB ceiling; over-limit drafts fail rather than truncate.

The existing loopback F1 review, not a new page, uses the unified reader and explicit save/load of the current worksheet and resume selection. It resumes a previously saved F1 place, preserves unsubmitted quiz selection, refuses stale writes, offers a draft copy and exact retry on failure. Current unsaved inputs remain visible on a stale save. Saved local checkpoints and assessment receipts remain distinct.

## Recovery compatibility

New local captures include the progress-checkpoints stream in the same transaction as journal and source metadata. A required-stream count marker binds nonempty checkpoint coverage, including draft-only captures; missing whole split sets cannot masquerade as a complete draft recovery. Existing v2 backups with null draft coverage remain readable and are explicitly labeled not captured. New recovered checkpoints retain original scope, revision, digest, exact state and provenance as isolated alternatives, never overwriting active drafts. Central checkpoint storage is not enabled.

Previous detached v1/v2 journal DBs upgrade additively; an old detached review opener that explicitly requests v2 cannot open a v3 DB, so retain the v3 compatible reader and do not delete/downgrade the database. This does not affect existing released Excel/offline U8 v1 readers, which have never used this detached journal. No live writer is enabled by this PR.

## Gates and next work

    node --test platform/tests/excel-personal-progress.test.mjs
    cd platform
    npx playwright test tests/browser/excel-personal-checkpoints.spec.mjs tests/browser/excel-personal-f1-review.spec.mjs

Tests cover mixed-curriculum progress and exact pins, historical/collision exclusions, reading conflict and scan races, real IndexedDB atomic draft/resume commits, stale tabs, quota injection, replacement-installation recovery and legacy archive preservation. Actual final-head CI must be checked.

Remaining R4-2 gates: complete multi-set export UX and explicit restoration/adoption/active draft comparison; real personal scope/legacy-state adoption policy; controller-specific restore adapters and integration with the actual released lesson pages and compatible offline package, including rollback reader. Physical-device acceptance and central R4-3 onward are separate. No hosted changes, enrollment, production activation or native workbook testing.
