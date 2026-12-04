# R4-2A — personal F1 learning progress and recovery review

R4-1 development foundation is merged through Commonplace #266. Inspected
main de29a99f7c02ff89e0f1de5d6a750099e15dc110 and the #266 final head
3d0d59c76a8c66302c6f9d052bb06b52c2f6ed0a: every returned check run passed,
including the retried disposable Roadmap fixture and the 10,001-variant
IndexedDB recovery stress test. GitHub's PR UI showed 23 successes; the
commit check-runs endpoint listed 22 (combined statuses are separate).
This closes the detached R4-1 development checkpoint, not the entire
LR acceptance matrix or hosted/live activation.

## First application-facing increment of R4-2

Follow [the R4 plan](LEARNING-RECORDS-PLAN.md#10-delivery-order-and-implementation-gates).
Use the existing released five F1 formula lessons and five professional
contexts, with their original evaluator, rubric, starting values, concepts
and exact question/key definitions. Do not replace Excel's evaluator or
retest native workbook compatibility.

The local review route is a separate synthetic fixture:
    /platform/tests/fixtures/excel-personal-f1-review.html

It refuses non-loopback origins before opening personal records. It is
not linked from the released app and is not an authorization boundary.
It creates a stable random installation identity transactionally in a
review-specific IndexedDB store, not an authenticated account, and does
not adopt unowned legacy localStorage or central learner data. All journal
work is explicit local-device review activity. Real study pages and their
existing shell/offline manifests remain untouched.

## Learning behavior

* Select a professional context, formula skill and guided/independent
  mode. The reviewed F1 adapter captures raw submitted evidence before
  asynchronous storage, runs the released rubric once, and records exact
  lesson/scenario/dataset/runtime/rubric versions and original outcome.
  Calculation preview, edits, reset, context change and question selection
  do not create attempts.
* A concept quiz is a distinct explicit submission. The five original
  question texts, choice orders and answer keys are pinned by version-1
  question-set IDs, and an unexpected definition fails closed. Quiz
  submissions retain question and response identity and original
  client-self-assessment score.
* Derive separate guided, independent and quiz counts, context-specific
  independent skill pass status (five exact F1 targets, plan v1), latest
  recorded independent/quiz outcome and recent supported submissions.
  A later failed attempt does not erase an earlier independent pass.
  Unknown or unrelated records remain retained but do not confer credit.
  Collided identities do not confer an unqualified pass. No title-based
  summary is treated as a historical attempt.
* Explicit reading mark/unmark facts retain causal parent identities.
  The projection keeps contradictory concurrent heads unresolved and
  blocks over-bound or unsupported head sets rather than truncating
  them. Explicit resolution references all displayed heads. Add an
  optional journal-upper CAS guard for reading writes; if history
  changed after the displayed comparison, reject the new decision.
  An exact retry of an already committed event remains idempotent.
  The projection checks for append races across paged reads before
  returning a checkpoint. It retains only bounded per-target summaries,
  reading heads and ten recent rows, not an unbounded history array.
* A failed or ambiguous save retains the exact sealed submission and
  stable UUID in memory, freezes editing, and offers retry and an
  explicitly unconfirmed recovery copy. Saved-on-device is announced
  only after a matching durable receipt. A failed subsequent refresh is
  separate. An unconfirmed copy is not a complete backup; unsaved
  in-memory work cannot be guaranteed to survive closure. Releasing it
  requires the learner's explicit acknowledgement; no saved record is
  deleted.

## Backup and recovery UI

The review can capture a local journal snapshot, prepare downloadable
manifest/part files, select one original personal backup manifest and
parts, durably stage/verify, and resume isolated recovery. Original
source installation and attempt identities are preserved. Recovery
never overwrites the active journal or draft; show recovered inventory
separately. Missing files keep the recovery incomplete. Re-select the
original manifest with any missing parts after an interruption.

This first review handles one complete captured set and keeps prepared
download links within 64 MiB of encoded part bytes; if exceeded, fail
closed and keep the original records. The underlying foundation supports
split ranges, but multi-set file-picker UX is not included here. File
preparation does not prove successful download. A raw unconfirmed
submission copy is not accepted as a complete backup. Actual personal
restore/adoption and complete recovery UX remain review gates.

## Automated gate

    node --test platform/tests/excel-personal-f1.test.mjs
    cd platform
    npx playwright test tests/browser/excel-personal-f1-review.spec.mjs

Tests cover all five contexts and five formula/quiz lessons, exact
question version drift refusal, durable reload history, earlier pass
preservation after failure, separate reading/quiz actions, local
save with the loaded review offline, lost acknowledgements, real
IndexedDB quota injection and frozen retry, stale reading decisions
across tabs, and backup preparation/missing-part/isolated recovery.
The existing large-history recovery workflow remains applicable to
learning-record changes. Record actual final-head CI results separately.

## Remaining R4-2 work

Before connecting a live writer, extend exact adapters to Section 1 and
later F2–F6 exercises/quiz definitions; implement durable resume/draft
checkpoints and reviewed legacy-state migration (including original
checklist/weak summaries); make a full compatible recovery and explicit
restore/review workflow; review multi-set and oversized backup UX and
storage failure paths; connect the existing released lesson controllers
and offline shell only in a separately reviewed candidate. Physical
iPad cold offline acceptance remains distinct. Existing live U8/offline
installation, workbook files, authentication and account data remain
unchanged. No hosted changes, enrollment, production sync, activation or
exhaustive native workbook testing.
