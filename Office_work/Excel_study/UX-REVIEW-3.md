# Review 3 — Integrated UI acceptance

## Reviewed checkpoint

Main `3f71acb19418520c57d942fb8a3e2525195055c5`, after UX-6B #188. Its
final tested head `ef1f484dafcc261a17c4674bf8fa25996d2ec105` has the identical
Git tree `72d6dde0130399a5bfb362f5b87b5342f44fe712`. All twelve original UI
implementation phases are merged. Review 3 is the integration gate; this
branch contains review evidence and tests only, not UI corrections or rollout.

The identical-tree [foundation run](https://github.com/Celeritas7/Commonplace/actions/runs/46275863304/job/141386882882)
passed 720 Node tests and all 213 browser tests, including all eight UX-6B
cases. [Local Supabase acceptance](https://github.com/Celeritas7/Commonplace/actions/runs/46275863139/job/141386882248)
and all seven applicable GitHub Actions checks passed. Vercel and preview
comments passed on the PR head. The reviewed main's own [foundation run](https://github.com/Celeritas7/Commonplace/actions/runs/46276430181/job/141388599579)
also passed 720/720 Node and 213/213 browser tests, both staging packages
and isolated Supabase acceptance. The [latest Pages deployment](https://github.com/Celeritas7/Commonplace/actions/runs/46276495509)
passed, superseding the earlier cancelled deploy. Vercel reported its deployment
rate limit. Hosted deployment status is not hosted visual acceptance.

## Integrated coverage

| Area | Evidence on identical tested tree |
| --- | --- |
| Homepage and curriculum | UX-1A/1B, shared responsive and navigation tests: six released lesson cards, eight workbook categories, sticky mode behavior, native fallback and history. |
| Workspace and Study | UX-2A/2B: four views, 25 worked examples across five skills and contexts, deep links, native fallback and separate example data. |
| Ribbon, worksheet, focus | UX-3A/3B and UX-6A/6B: one original form, real commands distinct from Excel-only references, native input focus and responsive geometry. |
| Guided / independent | UX-4A/4B: 25 skill/context combinations, cleared guided hint on independent entry, preview versus assessment, existing partial-credit rules. Personal self-assessment, not a secure exam. |
| Input and assessment | UX-R2A/2B: native badInput rejection, valid blanks and zero, retained prior history, visible submission confirmation, history-full refusal. |
| Workbook library | UX-5A: all ten F1 released downloads match pins offline, explicit download-only selector, solutions disclosure, eight categories. |
| Progress | UX-5B: distinct unique skills, guided and independent counts, current quiz feedback, ten most recent of up to 100 submissions. |
| Responsive and keyboard | UX-6A/6B: desktop/tablet and phone/short viewport geometry, 44px targets, names, numeric unit descriptions, focus and pending live-text mutation checks. |
| State / offline | Same-document workspace changes, rotations, focus mode, browser history and loaded-page offline operation; session-only data resets on reload. |

The Review 3 browser test adds a continuous launcher-to-lesson learning
journey across all four views with a guided submission, independent
submission, quiz, offline workbook byte verification, resize, focus, history
and reload. It also records targeted geometry for launcher focus, repeating
decimal text, and preview feedback placement. Diagnostic observations
do not assert that a known defect is correct; the review decision is
updated from actual logs. Existing regression tests remain intact.

## Preservation

Recursive tree comparison against pre-UX-1A main
`098c8fb3d54beaa9e3fbee148ae9d904c05e14fb`: Excel changes consist only
of Section 2 HTML, its presentation adapter, opt-in shared CSS, the launcher
and phase documents. Other lesson pages, curriculum/evaluator/rubric,
workbook generators and all release pins are unchanged. The 36 changed
non-Excel paths include separate platform work and are not attributed
to this UI roadmap. The individual file lists for PRs #169, #170, #171,
#172, #174, #176, #177, #178, #179, #181, #182, #183, #184, #186, #187
and #188 were checked. Comparing to the pre-UI baseline, three original
Excel browser files gained five navigation setup lines in total; none
lost an original line. New focused browser files were additive.

The 80-original and 10-corrected release pin JSON blobs are byte identical
(`32f1f2b1704a01ad0176a22d949b48f16c4aa5bb` and
`49dbcc0425daa2f314c96af7ee45304503228109`). Existing release tests
remain required. No database, permissions, deployment configuration,
record storage, or offline pack change in this review.

## Acceptance decision

**Review identifies bounded UI corrections before wider rollout.** No
assessment, workbook, storage, or engine regression has been demonstrated.
The [initial review CI log](https://github.com/Celeritas7/Commonplace/actions/runs/46276971466/job/141390290075)
passed 720/720 Node and 215/217 browser cases, including all 213 existing
browser cases. Two new cases incorrectly expected the unrestricted JS
division string (1983.3333333333333) instead of the released engine's
`Number(aggregates[fn](numbers).toPrecision(15))` contract
(1983.33333333333). Correct only these new review expectations; retain
the exact 15-significant-digit expected string. This is a test-authoring
error, not a new calculation defect or permission to round the engine.
Fresh CI on the corrected review candidate is required. Diagnostic
outputs and final verification are recorded in PR #189.

### UX-R3A — Visible calculation preview

Priority first: learner receives no immediate visual response after
calculation in the tested independent task. General office/SUM, Start
independent task, enter `=SUM(B2:B4)`, click Apply or press Enter in the
formula bar. B5 becomes 27, feedback becomes "SUM returned 27 items.",
zero assessments are recorded, and the current assessment stays empty.
Both B5 and the feedback are entirely outside the viewport after the
action in all eight measured method/viewport combinations.

| Viewport | Method | B5 top (px) | Feedback top (px) |
| --- | --- | ---: | ---: |
| 320x568 | Apply | 825.4 | 1003.4 |
| 320x568 | Enter | 812.4 | 990.4 |
| 390x844 | Apply | 1101.1 | 1258.2 |
| 390x844 | Enter | 1089.1 | 1246.2 |
| 667x375 | Apply | 621.4 | 733.4 |
| 667x375 | Enter | 608.4 | 720.4 |
| 1024x768 | Apply | 1006.8 | 1115.6 |
| 1024x768 | Enter | 1001.8 | 1110.6 |

Coordinates measured after actual input actions. Existing Submit
acknowledgement is a different control and remains correct. Add a
concise visible calculation-only outcome near the active command/editor,
or another deliberate reveal that preserves visible keyboard focus and
does not scroll away from the user's typing unexpectedly. Use existing
calculation feedback, not a second evaluator. Cover successful preview,
invalid formula, native badInput refusal, valid zero/blank, stale
confirmation removal, and no submission/record/progress change. Preserve
current grading, explicit Submit acknowledgement and guided coach;
avoid duplicated live announcements. Require actual viewport geometry
after pointer and Enter at phone/short landscape and tablet widths.

### UX-R3B — Launcher keyboard-focus recovery

Priority second: homepage uses `focus({preventScroll:true})` after mode
switching and history recovery. At 844x390 the nav is static. Open
`index.html#workbooks`, focus Workbooks, scroll to the document bottom
without changing focus, then press ArrowLeft. Practice becomes selected
and focused, but its viewport top/bottom are -524.7/-472.7 px; the
previous tab was also above the viewport. A 390x700 sticky positive
control keeps the tab visible (9–61 px) after switching. This is the
homepage analogue of the Section 2 focus defect corrected in UX-6B.

Reveal the active tab on keyboard navigation and when restoring focus
from a hidden pane, without changing URL/history semantics, native
fallback, sticky pane reveal, scroll restoration when focus is not
recovered, or other lesson paths. Add positive geometry regressions
for nonsticky short and sticky tall viewports and history recovery.

### UX-R3C — Long-number presentation (conditional on final diagnostic)

Review 2 previously noted repeating-decimal wrapping. The diagnostic
uses quotation AVERAGE across five viewport sizes and checks the
released exact 15-significant-digit display before recording text line
counts in the Study result card and B5. The initial diagnostic stopped
at the incorrect test expectation; classify the final measured line
breaks in PR #189. If wrapping splits a numeric token, treat it as
a separate narrow presentation correction rather than modifying
calculation precision, rubric, workbook bytes or input bounds. Prefer
coherent full-value presentation, without hidden digits, page overflow
or ambiguous rounding. Preserve exact accessible/copyable value and
readable units. Add positive tests for released repeating decimals,
large and negative valid numbers, and narrow/mobile/tablet views.
Do not implement this conditional phase if final evidence does not
show the readability gap.

### Recheck gate

After each demonstrated correction has its own verified manual-merge
PR, repeat the affected diagnostics as positive regressions, the
complete learner journey and all existing acceptance suites. Review 3
does not implement these corrections. Broader section rollout is
still a separate discussion, not authorized implementation.

Physical iPad/phone, native Excel, actual screen-reader, hosted visual
and cold-start standalone offline acceptance remain separately unverified.
No broader section rollout, new curriculum, persistence, assignments,
administrative reporting or G0 activation authorized. Discuss the other
section adapters only after Review 3 and any required correction gate.

## Subsequent correction closure

All three Review 3 corrections have merged (#191, #192, #195). See
[Review 3 recheck](UX-REVIEW-3-RECHECK.md) for the current checkpoint,
positive regression gate, verified evidence and remaining boundaries.
This document retains the original findings and reproduction history.
