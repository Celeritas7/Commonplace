# Review 2 — Complete learning experience

## Decision — 29 November 2026 (Japan)

**Review completed; two bounded corrections are required before UX-5A.**
Complete UX-R2A, then UX-R2B, then repeat the affected Review 2 checks. This
review records findings and the development sequence; it does not implement
either correction or start the workbook-library phase.

Reviewed main: `a3b4c726b26423ee03217e252cc89590b5864611`.
[UX-4B PR #178](https://github.com/Celeritas7/Commonplace/pull/178) is merged.
Its verified final head was `0b21e273e3e9dfd865ab215c0895c0fe0c73aa44`.
Eight of the twelve UI implementation phases are now merged. See the
[current roadmap](UX-4B.md#ui-roadmap-checkpoint--29-november-2026-japan).

The reviewed pilot remains Section 2, Essential formulas. Preserve the
illustrated homepage and the learning-first Study / Excel-first Practice
direction. Other released sections and the separate Commonplace platform
are outside these correction scopes.

## Verification and limits

Post-merge CI on the reviewed main completed successfully:

| Verification | Evidence |
| --- | --- |
| Foundation, including Ubuntu and Windows staging | [Run 46262662452](https://github.com/Celeritas7/Commonplace/actions/runs/46262662452); 704 tests and 176 browser tests passed |
| Disposable local Supabase acceptance | [Run 46262662401](https://github.com/Celeritas7/Commonplace/actions/runs/46262662401) passed |
| BAT offline download refresh | [Run 46262662457](https://github.com/Celeritas7/Commonplace/actions/runs/46262662457) passed |
| SQL offline pack integrity | [Run 46262662411](https://github.com/Celeritas7/Commonplace/actions/runs/46262662411) passed |
| Latest Pages build/deployment | [Run 46262725485](https://github.com/Celeritas7/Commonplace/actions/runs/46262725485) passed |
| Main Vercel deployment | [Deployment HYTP5nUKym9yEsJaR2VnLdHnjZ6s](https://vercel.com/anikets-projects-94d56f8b/commonplace/HYTP5nUKym9yEsJaR2VnLdHnjZ6s) succeeded |

The earlier UX-4B preview quota failure does not describe this main
deployment. Deployment success does not establish hosted visual acceptance.

Additional local review used Chromium 141.0.7390.37 against the pinned source:

- All 45 existing focused browser cases passed: formula accuracy, visual
  pilot, workspace, concepts, ribbon, focus, guided and independent practice.
- The two existing release-test files passed all three tests, verifying all
  90 released workbook byte sequences and the bounded chart comparisons.
- Additional keyboard, history, resize, invalid-input and viewport checks
  found the two issues below. Green regression CI does not cover these
  demonstrated gaps.

The review used 320x568, 390x844, 820x1180, 1024x768 and 1440x900 local
browser layouts, plus the existing regression sizes. Screenshots and
post-interaction geometry were inspected. This is automated/browser-emulated
evidence, not physical iPad/phone, native Excel, hosted visual or actual
screen-reader acceptance. Those acceptance boundaries remain separate.

## Integrated review results

| Area | Result |
| --- | --- |
| Ribbon and formula bar | Functional versus reference-only commands remain explicit; the B5 entry still uses the existing evaluator. Submission acknowledgement requires UX-R2B. |
| Worksheet presentation | No new overlapping or clipped panel text was found. Existing cell-focus cues remain visible. Native invalid numeric input requires UX-R2A. |
| Focus mode | Entry/exit, keyboard focus, original form identity and state preservation passed. Leaving Practice restores normal layout as designed. |
| Guided practice | All 25 skill/context combinations, evaluator-driven guidance, optional hints and explicit submission separation passed. |
| Independent practice | Business objective, original requirements and score/preview separation are clear. Invalid numeric entry and offscreen acknowledgement require correction. |
| State preservation | Drafts, values, results, quiz selection/feedback, history and progress survived the checked tabs, Back/Forward, legacy fragment, focus and resize paths. |
| Answer isolation | Independent entry clears the dynamic guided hint/function/status and closes the hint and Study example. No solution formula or computed answer is added to the independent brief. |
| Calculation and assessment continuity | Existing valid, wrong-function, malformed-formula and altered-input cases passed. Browser badInput is an uncovered input-boundary defect. |
| Responsive and keyboard interaction | Tab arrows/Home/End, focus-toggle Space and document width checks passed. A visible submission acknowledgement is missing in the demonstrated layouts. |
| Already-loaded offline navigation | Checked views, hints, quiz, worksheet and history remain usable without a new network load. This does not establish cold offline startup. |

Study and workbook solutions remain intentionally accessible for personal
self-assessment. This pilot is not a secure examination environment.

## UX-R2A — Numeric-input validation before assessment

**Priority: first. Assessment correctness defect in the personal simulator.**

### Reproduction

1. Open Section 2, Practice, using General office.
2. Select COUNT and start an independent task. B3 starts blank.
3. Enter `=COUNT(B2:B4)` in Formula for B5.
4. Type `1e` into B3 with actual keystrokes, leaving the exponent incomplete.
5. Press Apply formula, then Submit task.

Repeat with AVERAGE and `=AVERAGE(B2:B4)`.

| Observation | COUNT | AVERAGE |
| --- | --- | --- |
| Displayed B3 edit | `1e` | `1e` |
| B3 DOM value | Empty string | Empty string |
| Native `validity.badInput` | `true` | `true` |
| Apply formula | Native validation refuses; B5 stays `—`; no new record | Same |
| Submit task | Calculates `2`; records 3/3; marks the skill passed | Calculates `8.5`; records 3/3; marks the skill passed |
| Assessment status | Submitted — all requirements met | Submitted — all requirements met |

The invalid displayed edit must not be treated as a valid blank or awarded
a passing assessment. The current result is confined to the page session;
this review does not demonstrate a database or central-record mutation.

### Cause and attribution

In the [reviewed formula-page source](https://github.com/Celeritas7/Commonplace/blob/a3b4c726b26423ee03217e252cc89590b5864611/Office_work/Excel_study/excel-formula-page.js),
`values()` reads only each numeric control's `.value`. The Apply form
submission receives native input validation. Submit task is a separate
`type="button"` whose handler calls `apply()` and `E.grade()` directly.
In the observed invalid editing state, the browser exposes an empty value,
so the unchanged evaluator/rubric receives a legitimate blank.

The same false pass was reproduced with the HTML, page JS and CSS from
pre-UX-4B main `2acd900b0ad32363b2d9f27dba8f37e3407f2d5e`, using the unchanged
engine sources. This is an existing input-adapter defect, not an engine
change introduced by UX-4B. Directly assigning `.value = "1e"` is not an
adequate reproduction; use real typing to create the invalid edit buffer.

### Bounded correction and acceptance

Detect `validity.badInput`, the browser's unparseable numeric editing buffer,
before passing normalized values to calculation/assessment or recording a
submission. Give actionable feedback without granting a score from a
fabricated blank. Avoid a blanket validity guard that would replace the
existing rubric handling of other invalid values or alter partial credit.

Preserve the existing evaluator, rubric criteria, valid blank and zero
handling, partial-credit rules, prior records, session cap, explicit reset,
focus mode and navigation. Do not add persistent learning records.

Regression acceptance must cover actual incomplete-number typing for COUNT
and AVERAGE, rejection without a false pass, preservation of prior history
and edits, and recovery after correcting the input. Valid blank inputs must
still work. Existing calculation and assessment regression suites must pass
on the exact final correction head.

## UX-R2B — Visible submission acknowledgement

**Priority: second. Feedback-placement defect in the integrated practice flow.**

### Minimal reproduction

1. Open a fresh Section 2 Practice view at 1024x768.
2. Start an independent task with default General office / SUM.
3. Enable Focus mode and enter `=SUM(B2:B4)`.
4. Click Submit task. Alternatively, from the formula field use Shift+Tab
   to reach Submit and press Enter.

Both input methods record one correct 3/3 result, but leave its visual
acknowledgement entirely below the viewport. The learner sees the same
button and worksheet after submitting.

| Element after submission | 1024x768 focus, default SUM | 390x844 normal, quotation AVERAGE |
| --- | --- | --- |
| Submit button, viewport top-bottom | 380-424 px | 411-460 px |
| Calculation feedback, viewport top | 876 px | 1187 px |
| Assessment panel, viewport top | 930 px | 1241 px |
| Result and records | 3/3; one record | 3/3; one record |

These are rounded `getBoundingClientRect()` viewport coordinates measured
after the actual click/keypress, not document coordinates. In the minimal
1024 case `scrollY` was 79 and focus remained on `#f1-submit`.

The [reviewed markup](https://github.com/Celeritas7/Commonplace/blob/a3b4c726b26423ee03217e252cc89590b5864611/Office_work/Excel_study/Section_2_Study.html)
places Submit in the ribbon above the worksheet and the result below it.
The submission handler updates those lower regions without bringing an
acknowledgement into view. This finding concerns visual confirmation, not
lost records or incorrect calculation.

The detailed result retains `aria-live="polite"` and calculation feedback
retains `role="status"`. Actual screen-reader output was not tested; do not
claim that assistive technologies receive no acknowledgement.

### Bounded correction and acceptance

Provide a concise submission acknowledgement near the action, or
deliberately reveal the assessment after explicit submission. Preserve
grading, criteria, history, worksheet values and current focus-mode state.
Keep Apply/Enter as calculation previews. Retain accessible announcements
without duplicated or conflicting status, including refused submissions
when the history limit is reached.

Regression acceptance must establish that acknowledgement is within the
visible viewport after pointer and keyboard submission at the demonstrated
phone and landscape sizes. `toBeVisible()` alone would miss this defect.
Confirm that one submission still creates exactly one record and that
subsequent edits/reset cannot leave stale success feedback.

## Preservation evidence

The existing release tests were run without modification:

```sh
cd platform
node --test tests/excel-workbook-release.test.mjs tests/excel-chart-workbooks-r1.test.mjs
```

| Release inventory | Verified files | Total bytes |
| --- | ---: | ---: |
| Original release 1 | 80 | 2,270,330 |
| Corrected chart release 2 | 10 | 378,284 |

The original inventory is eight workbook families x five professional
contexts x practice/solution. Filename, size and SHA-256 pins remain in
`platform/tests/fixtures/excel-workbook-release-v1.json` and
`platform/tests/fixtures/excel-chart-workbook-release-v2.json`. The chart
test also passed 110 bounded engine/formula comparisons. This is generated
file preservation evidence, not native Excel acceptance.

The illustrated homepage still has six released section links and eight
workbook category links; all fourteen target files/fragments resolve.
Each UX-3A through UX-4B merge was inspected separately: changes remain
within Section 2 presentation, pilot CSS, phase documentation and browser
tests. Workbook generators, manifests, calculation/grading cores, other
released section HTML, `_lib`, central learner/offline and account paths
were not changed by those UI phases. The broader historical range also
contains separate G0 PRs #173/#175; do not attribute those to the UI work.

Source and continuity checks retain the same session-only records array,
passed-skill set, record shape, cap and explicit reset behavior. Reload
clears this session's work/history while leaving an unrelated localStorage
sentinel intact. No persistence or synchronization implementation was added.

Offline evidence has distinct bounds: the Node tests verify all 90 file
byte sequences; integrated browser release tests exercise 30 original
Section 6 downloads plus 10 corrected chart downloads offline; the Section
2 workspace test also downloads one F1 practice ZIP from a loaded page.
This does not establish arbitrary cross-page offline navigation or cold
startup of the standalone pilot. Preserve installed packs and website data.

## Remaining roadmap and acceptance boundary

Complete **UX-R2A**, then **UX-R2B**, then the **focused Review 2 recheck**.
After that gate passes, continue with UX-5A, UX-5B, UX-6A, UX-6B and Review 3
in the approved order. Each correction gets its own bounded PR and
verification on its exact final head. Do not merge automatically.

Observed 320 px label wrapping, the intentional local worksheet scroller,
and long repeating-decimal wrapping in the portrait worked example belong
to the planned UX-6 device work. They are not added to UX-R2B. Substantial
rollout beyond Section 2 still requires separately reviewed phases.

Keep A1-A4 native Excel/physical-device acceptance, F6A-F6E Power Query,
R4-1-R4-6 persistent learning records, G/H central assignments/reporting
and G0 hosted activation deferred. No database, permission or production
configuration changes are authorized by this review.
