# UXR-5A — Section 5 IF decisions workspace

Baseline `38a188be0e5426889c071ca2a6c4bb8d25139401` after UXR-4 PR #204 merged.
Its identical tested tree passed all 751 Node and 280 browser cases, including
all nine UXR-4 tests, isolated Supabase, seven applicable GitHub Actions checks
and Vercel/preview comments. [Foundation evidence](https://github.com/Celeritas7/Commonplace/actions/runs/46418267339/job/141846461440).
Post-merge main checks were still running at initial inspection.

## Bounded changes

- Study is the default; four presentation views reveal the original content
  and preserve the mounted three-row IF worksheet, original controls, quiz
  and session history. Shared example selector remains available.
- Keep original controller behavior for guided/independent mode, resets,
  previews, assessment and scenario selection. Retain legacy
  #f4a-practice and #f4-workbook-title destinations; the workbook Change
  example anchor remains within the workbook workflow.
- Present the existing three-part IF explanation as a structured reading
  card, retain guided-only hint, allow local worksheet scrolling, group the
  real Preview/Submit/Reset actions, and distinguish last-calculated results
  from recorded assessments. Reveal only the original status after explicit
  preview/submit when needed; no duplicate live region or extra computation.
- Keep native anchors, adjacent lessons and the shared F4 workbook controller.
  No change to decision engine, grading, workbook generator, release bytes,
  original curriculum, persistence, other pages or shared styles.

## Verification

Nine new browser cases cover five viewport layouts, legacy/keyboard/history,
invalid and successful previews, explicit submission and reset, loaded offline
state and pinned F4 practice/solution downloads, and native anchor fallback.
Existing IF and F4 workbook browser tests gain explicit view navigation;
original calculation, workbook contents, draft preservation, history and
link assertions remain. All exact-head CI and release tests are required.
Browser results are not physical iPad, native Excel, actual screen-reader or
cold-start offline acceptance.

No production database, access-control, G0, offline-pack or infrastructure
work. No auto-merge. Section 5 conditional formatting follows only after
verified manual merge.

## Initial CI and independent fixture correction

Initial head `5f18d67b5f549a4a8c6e7ba17ad51895f9305dc3` passed 751/751 Node tests, 288/289
browser tests, all existing browser cases and eight of nine new UXR-5A
cases. Isolated Supabase, both staging jobs, BAT/SQL checks and Vercel
passed. The sole browser failure was a new test's D2 expectation after
switching to independent practice: expected Ready, received Review.
The unchanged F4A adapter pins JP–PH independent values (3,4), (8,5),
(6,6); correct IF results are Review, Ready, Ready. The guided fixture
instead yields Ready, Review, Ready. The unchanged engine regression
`F4A all five contexts have separate guided and independent datasets,
including equality` passed and explicitly verifies both sequences.
Correct only the new test's two mistaken expected values and add exact
independent mode, hidden hint and all six starting-value assertions.
Retain the invalid-input, feedback geometry, focus, full 7/7 score,
no-preview-record and reset/history assertions. The latter checks after
the original failure still require fresh full-browser execution. No
application, grading, curriculum or workbook changes in this correction.
[Initial foundation job](https://github.com/Celeritas7/Commonplace/actions/runs/46419916546/job/141852114845).
