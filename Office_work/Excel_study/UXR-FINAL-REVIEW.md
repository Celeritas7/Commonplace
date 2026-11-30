# Final integrated Excel UI review — 30 November 2026

## Reviewed baseline

Main `9ed633a755d143929c05d10e7d6186b1c704674b` after UXR-6C PR #213. Git tree
`4c411a7a14c58984b077a253f371e54174d25785` is identical to its final candidate
`e9eba873ecc44c847eac2151593a32231d19835e`.
[Foundation evidence](https://github.com/Celeritas7/Commonplace/actions/runs/46441707018/job/141928204612):
767 Node tests and 335 browser tests passed, including ten UXR-6C cases.
[Isolated Supabase](https://github.com/Celeritas7/Commonplace/actions/runs/46441706834/job/141928204383)
and all seven applicable GitHub checks passed. Vercel reports its daily
deployment quota, not a test failure. Main post-merge checks were running
at inspection; latest completed Pages deploy passed.

All original twelve UX phases, reviews 1–3, associated corrections and
rechecks remain complete. Section 2 pilot remains closed within its
automated scope. All ten subsequent implementation phases are merged:

| Phase | PR | Final tested head |
| --- | --- | --- |
| UXR-1A | #199 | 4101d20f1f82d821bc5bcaf7d9136a48d3c3f3f9 |
| UXR-1B | #201 | b397a5ac3f55ba691c071a3ddbdbd41ebfe1f7da |
| UXR-3 | #202 | 216ee787e5d741da00a0bb0ef87990c4d41e89f4 |
| UXR-4 | #204 | 790efb5ce3301986118d5738beeb90dce7e4a5c5 |
| UXR-5A | #205 | 3e319cf64426da3949bd0a9108ddafe2e99d7aae |
| UXR-5B | #207 | f41bdd69af8ab118136bc20ed879d18328148206 |
| UXR-5C | #209 | c48b767bfb78a9a7d7170ac0e699b6ce4166ef98 |
| UXR-6A | #210 | 2ebeb2c78cca44fddc26816a2414df6dbe248baa |
| UXR-6B | #212 | bb4d15c02978e545a8fae70350a79e62db60a59f |
| UXR-6C | #213 | e9eba873ecc44c847eac2151593a32231d19835e |

## Integrated review coverage

| Area | Evidence / boundary |
| --- | --- |
| Launcher | Six Learn cards, twelve Practice shortcuts, eight workbook links; verify real navigation and exact fragments in the new review. |
| Ten lesson pages | Four views on each; existing focused suites verify the appropriate worksheet, commands, quizzes, keyboard/history and native fallback. |
| Section 1 | Reading and checklist storage, simulator and practice controls, original guided/independent tasks and downloads. |
| Sections 2–4 | Approved formula/ribbon, references and table workflows; existing review regressions and original task grading. |
| Section 5 | IF, conditional formatting and lookups retain separate datasets, explicit calculation/rule semantics, validation and session attempts. |
| Section 6 | Summary position evidence, PivotTable cached snapshot/draft isolation, charts' actual SVG/exact table and report conclusions. |
| Offline | Existing per-page tests preserve already-loaded worksheet state and pinned files; new late-section draft traversal. Not offline cold launch or arbitrary offline navigation. |
| Responsive/keyboard | New integrated five-viewport review across all ten lesson pages, roving tabs, panel relationships and 44px tab targets; retain all focused geometry and keyboard cases. |
| Native workbooks | Original 80-file integrated release check, original Section 6 all-ten per-family offline download checks and corrected chart all-ten offline suite passed at baseline. |

The new review adds nine browser cases: actual launcher journeys (26 links),
the sequential learning path through ten pages, five viewport matrix cases,
six late-section already-loaded offline draft checks in one case, and a
PivotTable disclosure keyboard diagnostic. Require exact-head CI for all
new cases and the full original suite; no browser execution of the new cases
is claimed before CI finishes. This is a review-only PR, not an application
implementation.

## Preservation audit

Recursive, nontruncated Git-tree comparison against pre-UX baseline
`098c8fb3d54beaa9e3fbee148ae9d904c05e14fb` establishes that the
Excel application changes are restricted to the homepage, ten lesson
pages, three CSS files (shared curriculum, reference and table styles),
the practice ribbon controller, formula controller and five later
presentation controllers. More precisely the complete changed runtime set:
`index.html`, the ten `Section_*.html` lesson pages,
`excel-curriculum.css`, `excel-reference-page.css`,
`excel-table-page.css`, `excel-practice-ribbon.js`,
`excel-formula-page.js`, `excel-conditional-page.js`,
`excel-lookup-page.js`, `excel-summary-page.js`,
`excel-pivot-page.js`, and `excel-chart-page.js`.
Other Excel changes are phase and review notes. No original curriculum
engine, assessment engine, fixture adapter, workbook generator or native
workbook controller blob changed relative to the pre-UX baseline.
Separate platform/G0 paths are not attributed to this rollout.

Release pin blobs are unchanged:
- 80 original workbook versions: `32f1f2b1704a01ad0176a22d949b48f16c4aa5bb`.
- 10 corrected chart versions: `49dbcc0425daa2f314c96af7ee45304503228109`.

## Source review finding — bounded correction candidate

The scoped PivotTable focus selector in Section_6_PivotTables.html
contains the element selector `pivot` rather than `summary` in its
`:is(a,button,select,input,pivot,[tabindex]):focus-visible` rule.
The neighboring conditional-summary and chart pages explicitly include
`summary`. Thus the PivotTable workbook disclosure misses the intended
authored green outline styling; browser-native focus may still be
visible. This is a confirmed source inconsistency, not evidence that
keyboard activation fails or that the application is inaccessible.
The added diagnostic records computed outline and exercises actual
keyboard opening. If the review passes, one bounded follow-up correction
(UXR-R1, proposed label) can align this selector and assert the actual
visible focus style, without a broader redesign. No runtime change is
included here. Also note the misleading copied navigation comment in
Section_5_Lookups.html calls its existing controller conditional-formatting;
it has no runtime effect and does not justify a separate phase.

## Closure boundary

Final review is pending fresh exact-head CI and manual merge.
After review, resolve any demonstrated defects in bounded corrections;
do not expand the original rollout or begin deferred tracks.
Physical iPad/Safari and Home Screen, physical phone, native Microsoft Excel,
actual screen reader, hosted visual inspection and cold-start standalone
offline acceptance remain separate. No complete WCAG conformance claim.
A1–A4, F6A–F6E, R4-1–R4-6, G/H and G0 hosted activation remain deferred.
No production database, permission, PC, recovery or infrastructure work.
