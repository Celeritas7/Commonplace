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
