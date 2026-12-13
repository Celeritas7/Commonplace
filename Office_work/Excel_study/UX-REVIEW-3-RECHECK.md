# Review 3 recheck — Section 2 UI pilot closure

## Reviewed checkpoint and scope

Main `50ee381a39f8d2eeb2be8e5764fe3ec2c9ef69b1` after UX-R3C PR #195 is
merged. Its Git tree `434650d79e91fc7ad78b888056266d05de4624ad`
is identical to the fully tested PR #195 head
`a8255394a37f755b2fdb1fe28b35b76f1164a849`.
All twelve original UI implementation phases and both sets of bounded
review corrections are merged. This is an acceptance-record/test-only PR,
not an application implementation or a wider curriculum rollout.

The identical-tree [foundation log](https://github.com/Celeritas7/Commonplace/actions/runs/46283278249/job/141410071779)
records 735/735 Node tests and 243/243 browser tests, including the
complete original Review 3 learner journey and every correction regression.
[Isolated Supabase acceptance](https://github.com/Celeritas7/Commonplace/actions/runs/46283278268/job/141410071941)
and all seven applicable GitHub Actions checks passed on that head.
Main Vercel status is successful at initial inspection; the previous
PR preview rate limit is separate. Main's post-merge CI was still running
when the recheck began. A deployment pass is not hosted visual acceptance.

## Final correction evidence

| Correction | Merged PR | Final tested head | Result |
| --- | --- | --- | --- |
| UX-R3A — Visible calculation preview | [#191](https://github.com/Celeritas7/Commonplace/pull/191) | `2abe90e1e26fdab47ac8cabc6d9b85b67005f0ee` | 11/11 new cases passed; all 228 browser tests passed on that head. |
| UX-R3B — Launcher keyboard focus | [#192](https://github.com/Celeritas7/Commonplace/pull/192) | `25af6d33912ac10f0f0e60f40fefa78c6513c0f7` | 7/7 new cases passed, including both history recoveries and independent no-recovery checks; 235 total. |
| UX-R3C — Exact numeric readability | [#195](https://github.com/Celeritas7/Commonplace/pull/195) | `a8255394a37f755b2fdb1fe28b35b76f1164a849` | 8/8 new cases passed; 243 total. |

All 26 correction cases pass together on the reviewed tree. The earlier
history-focus failure iterations remain documented in UX-R3B.md; they
are not unresolved defects in the verified head. The original Review 3
diagnostics rerun on the same tree establish these measured changes:

- 844x390 static launcher: Practice focus previously y=-524.7 to -472.7;
  corrected y=6.3 to 58.3, fully in viewport. Sticky 390x700 remains
  y=9 to 61. Positive focus tests also cover 667x375, native Enter/Space,
  actual Back/Forward, no-recovery restoration and no-script fallback.
- The exact value `1983.33333333333` occupies one line in both Study and
  B5 at each of the original five diagnostic widths. The dedicated R3C
  suite also covers 667x375, full glyph containment, exact selection,
  signed values, exponents, reset and offline continuity.
- The original B5 output and detailed feedback can remain below the
  fold after Apply. R3A deliberately provides one visible calculation
  acknowledgement next to the initiating action/editor. All eight
  method/viewport combinations pass the focused geometry assertions.
  The visual mirror is aria-hidden, with the existing live feedback and
  submission result retained. No preview creates an assessment.

This recheck strengthens the existing original diagnostic file with
positive assertions for the visible action and acknowledgement, focus
outline bounds, exact one-line text and selection. The same learner
journey now checks R3A and R3C during the guided/independent, quiz and
offline-workbook sequence. The original calculations, history, file
hash, input preservation, navigation and reload assertions remain.
The dedicated correction suites are unchanged. No new runtime code.

## Integrated acceptance matrix

| Area | Reviewed evidence and boundary |
| --- | --- |
| Homepage/curriculum | Six released lesson cards and eight workbook categories; launcher links, fragments, history, focus recovery and native fallback pass. |
| Study/Practice/Quiz/Workbooks | Four-view navigation, 25 released skill/context worked examples, same worksheet form, quiz feedback and download selection pass. |
| Ribbon/formula/worksheet | Functional commands distinguished from reference-only commands; B5 output identity, focus mode and exact numeric text retained. |
| Guided/independent | Original instructions, coach transitions, personal answer isolation and partial-credit criteria pass. Not secure examination isolation. |
| Preview/submission | Apply and Enter show calculation-only feedback; Submit records exactly once; malformed formula, incomplete numeric edit, blank/zero, stale acknowledgement and history-full refusal pass. |
| Progress/history | Context-specific unique independent skills, separate submission counts, 100-record cap and latest-ten presentation; session only. |
| Workbooks | All ten F1 downloads verified against exact byte pins from a loaded offline page; download-only selection leaves assessment unchanged. Full release inventory preserved. |
| Responsive and keyboard | Tested Chromium phone, short landscape, split-window, tablet and desktop layouts; 44px targets, visual focus and accessible DOM names/status attributes. |
| Offline/state | Already-loaded workspace navigation, resize, focus, history and offline file generation pass; reload clears personal session state as designed. Existing platform offline tests also pass within their own scopes. |

These are automated browser and source-review results. No physical iPad
Safari/Home Screen, physical phone, native Excel, actual screen-reader,
cold-start standalone pilot or hosted visual acceptance is claimed.
Do not infer complete WCAG conformance or arbitrary offline navigation
from the checked DOM/viewport cases.

## Preservation audit

Recursive Git tree comparison against pre-UX-1A
`098c8fb3d54beaa9e3fbee148ae9d904c05e14fb` and original Review 3 baseline
`3f71acb19418520c57d942fb8a3e2525195055c5` confirms that only four
Excel application files changed during this UI roadmap:
`index.html`, `Section_2_Study.html`, `excel-curriculum.css` and
`excel-formula-page.js`. Other Excel changes are phase notes. Existing
curriculum, all other released lesson pages, formula engine, rubric,
workbook generators and release pin blobs are unchanged. Separate
platform/G0 changes are not attributed to the UI work.

Release inventories remain the exact original blobs:
- 80 original workbooks: `32f1f2b1704a01ad0176a22d949b48f16c4aa5bb`.
- 10 corrected chart workbooks: `49dbcc0425daa2f314c96af7ee45304503228109`.

The reviewed foundation log independently passed the 80-file release
inventory test and the ten separately pinned corrected chart files.
No persistent learning records, database, permission, production
configuration or offline-pack changes are made by this recheck.

## Roadmap disposition

| Track | Status |
| --- | --- |
| UX-1A/1B, UX-2A/2B, UX-3A/3B, UX-4A/4B, UX-5A/5B, UX-6A/6B | All 12 merged |
| Review 1 | Completed |
| Review 2, UX-R2A/R2B and recheck | Completed and merged |
| Review 3, UX-R3A/R3B/R3C | Reviewed and all corrections merged |
| Review 3 recheck | Acceptance record and strengthened tests; require final-head CI and manual merge |
| Section 2 pilot | Eligible for scoped automated closure after recheck passes |

No new UI defect requiring another phase is demonstrated by the reviewed
baseline. Closure is conditional on all final-head recheck tests passing.
Record exact final evidence in the PR description before recommending
manual merge. If a new genuine defect is demonstrated, stop and split it
into a bounded correction instead of silently marking acceptance.

## Next discussion, not authorized implementation

After the recheck is merged, discuss section-specific adaptations of
the approved design. The other released sections use different engines,
controls and assessment adapters. Inspect and agree bounded phases for
Section 1 (cells and tools), Section 3 (references), Section 4 (business
tables), Section 5 (decisions and lookups), Section 6 (conditional
summaries), Section 6 PivotTables and Section 6 charts/reporting.
Do not copy the Section 2 worksheet globally. A1–A4 native Excel and
physical acceptance, F6A–F6E new Power Query curriculum, R4-1–R4-6
persistent records, G/H assignments/reporting and G0 hosted activation
remain deferred unless separately approved. No PC recovery or
infrastructure expansion is required for this scoped UI closure.

## Initial recheck CI and precise submission visibility assertion

The first candidate `065976e147c0c85d04fd5985d4563133863356d7` passed 735/735 Node tests and
242/243 browser tests, including all 26 R3 correction cases and all three
strengthened original diagnostic reproductions. The new guided-submission
card geometry assertion in the integrated journey failed: the card
intersected the viewport but its raw rectangle was not entirely inside it.
The failure reported only the boolean, not raw coordinates. Do not assume
that its cause has already been established in the full application.
[Initial foundation log](https://github.com/Celeritas7/Commonplace/actions/runs/46284516437/job/141413978533).

A local Chromium 144.0.7559.96 synthetic fixture using the current
submissionAck reveal algorithm, acknowledgement style and 390x844 viewport
reproduced native nearest-scroll rounding across 16 fractional starting
positions. Eight positions exceeded the bottom edge by 0.046875 to
0.484375 CSS px; all acknowledgement text fragments and the Submit button
were fully inside the viewport. No application source was changed.

The revised recheck measures the raw card, all text fragments and the
focused Submit control together, with polling for settled geometry and no
test-driven scrolling or focusing. The noninteractive card edge alone may
extend up to 0.5 CSS px beyond a viewport edge. All text and the control
must remain wholly visible with no tolerance. Require exact acknowledgement
text, passed state, original aria-hidden treatment and retained focus.
Log actual measurements on success; failed assertions include actual bounds.
Any substantive clipping still fails the acceptance gate and requires a
separate bounded correction. All three original diagnostic cases and the
26 focused correction regressions retain their strict geometry assertions;
no engine, grading or application changes. Actual full-application evidence
on the revised head is still required before closure.

Concurrent G0 PR #197 advanced main to `2afaa7dea13150ad4bcb493f3d05b35e89900ee9` during review.
The nine changed paths are disjoint from this three-file recheck. Include
that main as a branch parent without altering its files or merging this PR.
