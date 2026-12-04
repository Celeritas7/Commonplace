# R4-2B — exact Section 1/F2 evidence and multi-set recovery selection

Base: merged PR #268, main a6aa11a487bda27e28845322410975cc34e2cddb. PR #268 final-head check-runs: 22 successful; combined Vercel status success. PR #93 is an older Section 1 feature-branch candidate; do not merge or rewrite it.

This bounded increment combines two live-integration prerequisites without adding another demonstration page. The released app/controller files, workbook bytes, U8 storage, existing standalone offline manifest and authentication are unchanged.

* New exact F2 v1 native reference events retain input/formula maps, scenario/lesson/dataset/runtime/rubric refs, original per-cell results/errors and ordered stable criterion IDs. Both modes and all five contexts are supported; no title-based credit or regrading old records. The same immutable local save/retry contract can retain these events. F2 quiz attempts use the original displayed exercise dataset reference and pinned question version, separate from formula attempts.
* Section 1 native assessment adapter uses the released evaluator and exact scenario-specific criterion definitions. It accepts the original attempt UUID/times and contemporaneous worksheet snapshot, preserving original criteria and worksheet evidence. Section 1 quiz captures both submitted choices against a pinned question set and requires the actual displayed prompts and choices to match. A newly named section1-basics@1 quiz target identifies the combined Section 1 quiz, not a mastery claim or a legacy attempt.
* The existing loopback F1 review accepts multiple original manifest files from one capture, stages each set, reports incomplete coverage and promotes only a semantically complete isolated inventory. Durable staging is reusable when the original manifests are reselected with missing parts. No cross-capture merge, account adoption or active-journal overwrite. Bounds: 128 manifests, 16 MiB total manifest bytes, 8192 selected files, existing part/capture limits. The current download UI still prepares one set at a time and retains its existing 64 MiB link-memory limit; complete multi-set export/resume UI remains open.

## Automated gate

    node --test platform/tests/excel-personal-study-adapters.test.mjs
    cd platform
    npx playwright test tests/browser/excel-personal-f1-review.spec.mjs

Coverage includes exact released F2 lessons across all contexts/modes, failed attempts, question drift, altered evidence/target/rubric, frozen retry, Section 1 contemporaneous assessments/quiz and incomplete then complete split-set isolated recovery. Existing recovery, offline and platform regression checks remain applicable. Actual final-head results must be inspected; this document does not claim they have passed.

## Remaining R4-2 work

Actual controller integration and persistent projections beyond F1 remain pending. Extend F3–F6 native adapters and question sets; review exact Section 1 guide completion/reading and legacy state; implement separate resume/draft checkpoint CAS with recovery coverage; complete multi-set export, replacement-installation adoption/explicit comparison and failure UX; then connect existing lesson controllers and offline shell together with compatible readers and rollback. Do not enable live writers before that gate. No real learner data, hosted changes, activation, new permissions, enrollment, or native Excel/iPad manual acceptance in this candidate.
