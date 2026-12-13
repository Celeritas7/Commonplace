# UXR-3 — Section 3 reference workspace

Baseline `ee42c36ccf2dc721deeb42532240d2f1559b2f1a`; UXR-1B PR #201 merged, seven applicable PR
GitHub Actions checks and Vercel/preview comments passed. Main application
checks and successful deployment runs observed. Three superseded deployment
checks were cancelled; no application failure was reported.

## Bounded presentation scope

- Study is the default. Practice, Quiz and Workbooks reveal existing
  content without remounting any controller. The shared professional example
  and reference skill selectors retain their immediate reset semantics.
- Preserve legacy fragment destinations, particularly launcher
  #f2-choose-title and #f2-workbook-title and workbook #f2-scenario.
  Native anchors remain available without script.
- Keep the original multi-cell worksheet, separate source/destination editors,
  working Copy/Apply/Submit/Reset controls and original results/history.
  Style real controls as a grouped practice ribbon, keep calculation feedback
  adjacent and separate from assessment, and provide shortcuts between worksheet
  and formula editors. Wide layouts pair worksheet and editors; narrow
  worksheets scroll locally. No fake Excel commands, cloned controls or new
  persistence.
- Existing reference-page controller, engine, evaluator, workbook generator,
  release pins, shared styles, other sections and platform/G0 files unchanged.
  Existing concept disclosure and guided/independent behavior remain as before.
- Existing workbook example link still resets on selection; no new download-only
  override introduced. Exact multi-cell output text remains selectable.

## Verification

Add eight browser cases (five responsive layouts, keyboard/legacy/history,
one integrated loaded-offline learner journey including exact pinned F2 bytes,
and native fallback). Existing F2 browser tests gain explicit mode transitions;
  original computation, copy atomicity, grading, storage and download assertions
  are unchanged. All other regression suites remain required. Fresh full CI
  must pass on the exact final candidate; no physical device, native Excel,
  screen-reader or cold-start offline acceptance claimed.

Do not merge automatically. Section 4 rollout follows only after verified
manual merge. No production database, permission, infrastructure, offline-pack
or new curriculum work.

## Initial CI and launcher-test correction

The initial candidate `33de5f09eece7f48cc20b194d2bf91846d762072` passed all 751 Node tests, 270/271
browser tests, all eight new UXR-3 cases and the isolated Supabase suite.
The only failure was the original homepage F2/F3 entry-point regression:
its F2 Learn entry still expected the Practice buttons to be visible while
Study was active. Workbook entry likewise now opens its own pane. The
reference controller and correct destination behavior passed the new tests.
The correction adds exact active-tab checks for all three F2 launcher
entries, checks that practice buttons are hidden in non-Practice views,
then explicitly opens Practice before the original visibility assertions.
All original no-record, progress, selector, destination and result assertions
remain, and the no-record and zero-progress checks are repeated after the
view transition. The F3 branch remains unchanged. No application source
changed in this correction. Full CI must pass again on the corrected head.
[Initial foundation job](https://github.com/Celeritas7/Commonplace/actions/runs/46414795798/job/141834622171).
