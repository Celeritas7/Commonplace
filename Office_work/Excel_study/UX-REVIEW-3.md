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
comments passed on the PR head. The reviewed main's separate runs were
still completing during initial review; Vercel reported its deployment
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
to this UI roadmap.

The 80-original and 10-corrected release pin JSON blobs are byte identical
(`32f1f2b1704a01ad0176a22d949b48f16c4aa5bb` and
`49dbcc0425daa2f314c96af7ee45304503228109`). Existing release tests
remain required. No database, permissions, deployment configuration,
record storage, or offline pack change in this review.

## Acceptance decision

Awaiting targeted Review 3 browser evidence. Investigate the launcher
keyboard focus path (preventScroll in a non-sticky short window), long
repeating-decimal line breaks previously noted in Review 2, and preview
visibility following explicit Apply/Enter. Classify observed defects,
split corrections by concern, and keep the exact original engine outputs,
grading and records. Do not apply any correction in this review PR.

Physical iPad/phone, native Excel, actual screen-reader, hosted visual
and cold-start standalone offline acceptance remain separately unverified.
No broader section rollout, new curriculum, persistence, assignments,
administrative reporting or G0 activation authorized. Discuss the other
section adapters only after Review 3 and any required correction gate.
