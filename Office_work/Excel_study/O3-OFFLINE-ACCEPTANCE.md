# O3 — Cold offline lesson and workbook acceptance

O3 follows merged O2 PR #220, from main commit
`5120242c3608bc747625554fd0f0b654adb50a68`. It verifies the current standalone
Excel Study application in `Office_work/Excel_study/` after a complete pack
download. The central assigned-materials application is a separate scope.

## What the acceptance run proves

`tests/offline-learning.cjs` uses the actual homepage's **Download for offline**
button and waits for verified **Ready offline**. It then:

1. Clears the ordinary HTTP cache, closes the preparation page and disables the
   browser context's network.
2. Stops its local source server, so even an unexpected live request cannot
   supply a lesson or dependency.
3. Opens a fresh page and cold-navigates through the saved application. Each
   declared JavaScript and stylesheet dependency must come from the service
   worker, along with the document itself. An uncached probe must fail.
4. Exercises actual inputs, buttons, worksheet views, feedback and quizzes on
   all ten lesson pages. Expected answers are fixed independently of the lesson
   controller; the tests do not call the grading or workbook engines directly.
5. Downloads the released workbooks through real browser download events and
   compares their filenames, lengths and SHA-256 hashes with both published
   release fixtures and a separate online reference run.

The online reference uses its own browser context. It cannot warm the offline
learner's page, HTTP cache or application state. A cold navigation first unloads
the current document so changing only a URL fragment cannot count as a successful
offline page load. The run also checks retained existing records and unrelated
cache data, and fails on uncaught script errors or unavailable pack assets.

## Interactive coverage

| Lesson | Offline operations exercised |
| --- | --- |
| Section 1 — Cells and everyday tools | Cell edits, copy/paste, ribbon formatting, AutoSum, reset, both guided lessons, all three independent assessments, quiz, workspace navigation and existing reading/checklist persistence. |
| Section 2 — Essential formulas | All five formula skills, guided hints, independent grading, blank versus zero, all-blank AVERAGE, invalid formulas, reset, scenario-specific progress and quiz. |
| Section 3 — References | All four reference tasks, exact relative/absolute/mixed copy results, preserved source inputs, division by zero, invalid/out-of-bounds copy rejection, scenario progress and quiz. |
| Section 4 — Business tables | All five tasks, number formats, table creation, numeric sorting with record identity, filtering, source edits and filter reapplication, validation rejection/correction and quiz. |
| Section 5 — IF | Edited values, equality boundaries, malformed formulas, invalid inputs, independent grading, context changes and quiz. |
| Section 5 — Conditional formatting | Strict matching, live source edits, draft versus applied rules, invalid-rule retention, grading, history and quiz. |
| Section 5 — Lookups | XLOOKUP/VLOOKUP, exact matches, zero versus `#N/A`, approximate-mode rejection, source evidence, grading and quiz. |
| Section 6 — Conditional summaries | SUMIF/SUMIFS/COUNTIF, aligned and positional ranges, matched cells, empty matches, malformed references, all three assessment types and quiz. |
| Section 6 — PivotTables | Grouped amounts, counts, filtered totals, Apply versus Refresh, retained source snapshots/drafts, failed-refresh recovery, grading and quiz. |
| Section 6 — Charts | Actual SVG bars and data tables, source rebuilding, invalid-build retention, count units, filtered/empty reports, independent conclusions and quiz. |

## Workbook release matrix

Every family is downloaded in all five existing professional contexts, in both
practice and solution form. The matrix includes the archived chart release and
the corrected default chart release.

| Workbook family | Released files |
| --- | ---: |
| Cells and worksheet tools | 10 |
| Essential formulas | 10 |
| References | 10 |
| Business tables | 10 |
| IF, conditional formatting and lookups | 10 |
| Conditional summaries | 10 |
| Native PivotTables | 10 |
| Charts/reporting — original and corrected releases | 20 |
| **Unique released files** | **90** |

The shared Section 5 workbook is also downloaded through the conditional
formatting and lookup pages. Those four additional entry-point checks produce
**94 download events per run**, or **188 across the online and offline runs**.

Each download must match its published filename, byte length and SHA-256. ZIP/XML
checks also verify the workbook package, internal relationships, sheet identities,
blank practice answers and relevant formulas, table/validation parts, native
pivot caches or chart parts. Downloading must retain the current browser draft
and must not submit a study attempt. The Section 2 workbook-example selector
must remain independent of the current formula lesson.

The release fixtures are:

- `platform/tests/fixtures/excel-workbook-release-v1.json` — 80 original files.
- `platform/tests/fixtures/excel-chart-workbook-release-v2.json` — 10 corrected chart files.

The matrix spaces download clicks by at least 500 ms. An unpaced local Chromium
run emitted 30 downloads in roughly three seconds and then suppressed a download
event despite an active click. The paced matrix requires every real event and
every content assertion; it does not retry failed downloads or change browser
permissions. This controls a synthetic batch condition without changing the
application's download behavior.

New approved releases must extend the matrix and its reviewed fixtures. Existing
release pins must not be replaced merely to make a changed generator pass.

## Running and maintaining the checks

The existing Excel offline workflow runs O1, O2 and O3 acceptance automatically,
using the repository's pinned Playwright dependency and Chromium. Changes to the
release fixtures or platform dependency manifests also trigger this workflow.
After installing the existing `platform` dependencies and its Playwright Chromium,
run from the repository root:

```sh
python3 Office_work/Excel_study/tools/build-offline.py --check
node Office_work/Excel_study/tests/offline-learning.cjs
```

For diagnosis only, use `--suite core`, `--suite advanced` or `--suite workbooks`.
CI always runs the complete matrix. A local installed Chromium can be selected
with `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`; CI uses Playwright's default binary.

The supporting modules are `offline-core.cjs`, `offline-advanced.cjs` and
`offline-workbooks.cjs`. They use the shared runner's page and cold-navigation
helper. Tests and developer documentation are excluded from the downloadable
study pack.

## Acceptance limits and remaining work

This is automated acceptance of the current standalone learning functionality
and workbook downloads. It does not establish physical Safari/iPad acceptance,
Home Screen sign-in behavior, account changes or safe release updates; those
remain O4. Validating native workbook structures and published bytes does not
replace opening and editing the workbooks in native Excel; that application
acceptance remains separate.

Existing Section 1 reading/checklist storage is tested across offline reloads.
Session-only practice grades/history retain their current lifetime. O3 does not
introduce durable attempt history, record synchronization or backups; the R4
learning-record work remains separate. No hosted database or authentication
changes are part of this phase.
