# F5D-4 — integrated workbook release and acceptance

## Current release reconciliation — 2026-11-29 (Japan)

**F5D-4 and F5D-R1 merged; native/device acceptance NOT TESTED.**

| Evidence checkpoint | Final source revision | Result |
| --- | --- | --- |
| [F5D-4 PR #161](https://github.com/Celeritas7/Commonplace/pull/161) | `f3eaf8e1d2b44c47c679daa07a04ecc87fec9883` | [Foundation](https://github.com/Celeritas7/Commonplace/actions/runs/46221322962) and [isolated Supabase](https://github.com/Celeritas7/Commonplace/actions/runs/46221322954) PASS: 676 Node/PGlite, 130 browser, 9 Deno tests, 98 local integration groups |
| F5D-4 merged main | `d72ec7381a48bb485420b7d8cb3a6f91c2b037d2` | [Foundation](https://github.com/Celeritas7/Commonplace/actions/runs/46221691687) and [isolated Supabase](https://github.com/Celeritas7/Commonplace/actions/runs/46221691707) PASS: same counts; [Pages](https://github.com/Celeritas7/Commonplace/actions/runs/46221737319) PASS |
| [F5D-R1 PR #163](https://github.com/Celeritas7/Commonplace/pull/163), after merging G0 T1/C3 into its branch | `365df08420e0feadead853f02debc6a9c4e81447` | [Foundation](https://github.com/Celeritas7/Commonplace/actions/runs/46227787280) and [isolated Supabase](https://github.com/Celeritas7/Commonplace/actions/runs/46227787237) PASS: 683 Node/PGlite, 131 browser, 9 Deno tests, 101 local integration groups |
| F5D-R1 merged main, inspected for R2 | `40655f071987bbb8d9aaabf7bcb892c51438623c` | [Foundation](https://github.com/Celeritas7/Commonplace/actions/runs/46228520549) and [isolated Supabase](https://github.com/Celeritas7/Commonplace/actions/runs/46228520541) were running at inspection; do not substitute PR results. [Pages](https://github.com/Celeritas7/Commonplace/actions/runs/46228571802), [SQL](https://github.com/Celeritas7/Commonplace/actions/runs/46228520547) and [BAT](https://github.com/Celeritas7/Commonplace/actions/runs/46228520553) PASS. |

Both final PR foundation runs and F5D-4 merged-main foundation passed Ubuntu
and Windows staging, type checks and standalone guided 15, assessment 27,
scenario 90 and workbook 121 checks. F5D-4 final PR and merged-main SQL/BAT
checks and Vercel statuses passed; R1 final PR SQL/BAT and Vercel also passed.
The earlier [R1 Supabase failure](https://github.com/Celeritas7/Commonplace/actions/runs/46222930233)
was a shared test comparing volatile PostgreSQL estimates. [G0 T1 #164](https://github.com/Celeritas7/Commonplace/pull/164)
corrected that comparison with positive controls; the final R1 candidate
passed after incorporating current main. This is not evidence of hosted approval.

The original [80-file inventory](../../platform/tests/fixtures/excel-workbook-release-v1.json)
remains unchanged. R1 added a separate [10-file release-2 inventory](../../platform/tests/fixtures/excel-chart-workbook-release-v2.json).
The chart page defaults to corrected version 2 and retains selectable archive
version 1. The original 30 Section 6 downloads and ten corrected chart
downloads passed from already-loaded browser pages with networking disabled.
No native Excel or physical iPad check was performed. There are 90 pinned
files overall, not 90 newly native-tested files. G0 remains uncleared.

## Historical F5D-4 starting status and baseline — 2026-11-29 (Japan)

**Original automated integration candidate checkpoint (superseded by the merged evidence above).**
Reviewed main: `a6350cd299cb07c79e04dd6ca21078b0db08ac4c` after F5D-3 (#159) merged.
F5D-1 [#156](https://github.com/Celeritas7/Commonplace/pull/156),
F5D-2 [#158](https://github.com/Celeritas7/Commonplace/pull/158), and
F5D-3 [#159](https://github.com/Celeritas7/Commonplace/pull/159) are integrated.
G0 remains uncleared. This checkpoint does not authorize hosted activation,
learner enrollment, production synchronization, or removal of existing data.

The final #159 [foundation CI](https://github.com/Celeritas7/Commonplace/actions/runs/46219184987)
passed 647 Node/PGlite tests, 127 browser tests, nine Deno tests and type
checks, Ubuntu/Windows staging and all four standalone Excel suites
(15 guided, 27 assessment, 90 scenario, 121 workbook checks).
[Isolated Supabase](https://github.com/Celeritas7/Commonplace/actions/runs/46219184978),
[SQL offline](https://github.com/Celeritas7/Commonplace/actions/runs/46219184988)
and [BAT offline](https://github.com/Celeritas7/Commonplace/actions/runs/46219184973)
also passed. This is evidence for the final feature PR, not the new F5D-4
candidate or a real device.

The [release inventory](../../platform/tests/fixtures/excel-workbook-release-v1.json)
pins exact filename, MIME (shared), context/version, workbook family, kind,
byte length and SHA-256 of all 80 files at the reviewed main. Direct generation
produced each file twice, with deterministic bytes; all 70 pre-existing
historical SHA-256 pins matched. F5D-3's ten files are now pinned too.
Do not rewrite release hashes to hide a regression. If a real correction is
required after acceptance, preserve the released baseline and document the
changed file/version in a separate correction.

| Family | Files | Bytes |
| --- | ---: | ---: |
| D2 worksheet tools | 10 | 174425 |
| F1 formulas | 10 | 187816 |
| F2 references | 10 | 249679 |
| F3 tables | 10 | 462030 |
| F4 decisions/formatting/lookups | 10 | 232938 |
| F5D-1 conditional summaries | 10 | 251221 |
| F5D-2 native PivotTables | 10 | 341865 |
| F5D-3 native charts/reports | 10 | 370356 |
| Total | 80 | 2270330 |

## Automated integration gate

Run from the repository root using the existing locked platform dependencies:

```sh
cd platform
npm ci --ignore-scripts
node --test tests/excel-workbook-release.test.mjs tests/excel-summary-workbooks.test.mjs tests/excel-pivot-workbooks.test.mjs tests/excel-chart-workbooks.test.mjs
npx playwright test tests/browser/excel-workbook-release.spec.mjs
```

The existing foundation workflow runs both new tests and all earlier tests.
The release test verifies 8 families × 5 contexts × 2 kinds, exact MIME,
filenames, byte lengths, hashes and deterministic generation. The browser
test visits the three real Section 6 workbook links at phone width, disables
network after the page has loaded, switches through all five contexts, and
checks the bytes of both actual downloads against the pinned inventory.
It checks all 30 new downloads, separate practice/solution controls, context,
navigation, no task-history submission and horizontal fit. Existing family
tests retain detailed OOXML, formulas, caches, relationship and draft-retention
assertions. No hosted services or credentials are needed for these tests.

Neither this gate nor ZIP/XML validation proves Microsoft Excel can open a
file without repair, edit/refresh its objects, recalculate, save and reopen.
An already-loaded offline browser test is not a cold launch of a personal
lesson or a central offline pack. Do not claim either acceptance from CI.

## Start here — desktop Microsoft Excel smoke session

Use the actual deployed/preview build or a locally served reviewed checkout;
record its exact origin and revision. In Excel Study → Workbooks choose each
Section 6 set, leave the selected example as Japan–Philippines second-hand
trading, and download practice and solution separately (six files, using the recommended chart workbook version 2). Also select chart archive version 1 and retain its two separate originals if checking the original release. Keep the
original downloaded bytes and work on copies. The SHA-256 inventory can be
checked against an untouched file with PowerShell:
`Get-FileHash -Algorithm SHA256 -LiteralPath <downloaded-file-path>`.
Replace the placeholder with the real quoted path.

Record the exact Excel edition/version/build, OS, file name, file hash,
application revision and PASS/FAIL/NOT TESTED for each check. Protected View
from downloaded files is distinct from file corruption; only enable editing
for a verified file from the intended origin. Any repair warning, missing
feature, changed source data or formula error is a failed check. Do not save
over originals or bypass a repair warning to mark a pass. Keep the repair
log/screenshot and exact failing file for a focused correction.

| ID | Native check | Expected result on original guided files |
| --- | --- | --- |
| N01 | Open both F5D1 files; inspect G2 on each exercise tab | Practice cells blank; solution values 4200 JPY, 1801 JPY, 3 records; real formulas visible in formula bar |
| N02 | In a solution copy change D2 from 1800 to 1900 on SUMIF, F3 to Cebu on SUMIFS, F2 to Pending on COUNTIF | Respective G2 results 4300, 2401, 2. Enter Absent into SUMIF F2 and confirm 0 |
| N03 | Open F5D2 practice; select A1:D7 and Insert → PivotTable at F4 | Original six records retained; practice has no completed PivotTable; Excel can create the requested native report |
| N04 | Open F5D2 solution and select each report | Native PivotTable fields available. Group totals Cebu 5800 / Manila 3400 / grand total 9200; status counts grand total 6 (zero-amount record counted, Manila/Completed blank); Ready-only report Cebu 2400 / Manila 1800 / grand total 4200 |
| N05 | On Group totals change D2 to 1900 and Refresh. On Ready totals change D2 to 1900 and Refresh; select All statuses | Group total 9300; Ready total 4300 then all-status total 9300. All six source records still present. Verify actual field controls, not just precomputed values |
| N06 | Open F5D3 practice and solution | Practice has blank G4:G5 (or G4:G6), G9:G11 and no chart. Solutions show selectable native column/bar charts with values 5800/3400, 1/2/3, and 2400/1800; G9 totals 9200, 6, 4200; G10 counts 6, 6, 3. The grand total is not a plotted category |
| N07 | In chart solution copies: Group chart D2 to 1900; Status chart B2 to Pending; Ready report B2 to Pending | Group total 9300 and chart updates; status counts Completed/Pending/Ready = 1/3/2; Ready report total 2400, included count 2, highest Cebu |
| N08 | In Ready report change all remaining Ready statuses to Pending | G9/G10 = 0, G11 = No matching records; fixed guided categories remain with zero values. Chart does not plot a grand total. This is the bounded fixed-category workbook, not a dynamically expanding report |
| N09 | Save edited copies, close Excel and reopen | Formula results, PivotTable field controls/caches and chart objects remain available; no repair dialog or dropped source rows |

For R1, keep N01–N09 and run these additional native checks on fresh copies of
the corrected JP–PH chart workbook (version 2), not archive version 1:

| ID | Corrected native amount-report check | Expected result |
| --- | --- | --- |
| N10a | Ready report: make only B5 Ready (zero-amount Manila record); all other statuses Pending | G9=0, G10=1, H4=0, H5=1, G11=Manila |
| N10b | Ready report: make only B2 Ready, D2=-100; all other statuses Pending | G9=-100, G10=1, G11=Manila; absent Cebu zero does not win |
| N10c | Group chart: assign all six rows to Manila; set amounts to -100,0,0,0,0,0 | G9=-100, G10=6, G11=Manila |
| N10d | Ready report: leave one Ready record in each existing category, amounts both 0 (then both -100); make others Pending | G10=2; G11=Tie for highest for each true tie |
| N10e | Ready report: all statuses Pending; save edited version-2 copies, close and reopen | G9/G10=0, G11=No matching records; H4:H5=0; fixed zero placeholders are labeled; chart still excludes totals and column H; no repair |

The corrected amount practice sheets have blank H4:H5 as well as the G cells.
All of N10a–N10e remain NOT TESTED in native Excel. For the other contexts,
repeat the R1 checks using their existing category labels and relevant units.

Native chart axes should cross zero and include the displayed values. Use a
negative-amount experiment only on a copy; if automatic bounds do not cover
zero or distort comparisons, record the observed behavior. New source
categories/rows require rebuilding the summary in Excel, as the guide states.
For full native coverage, repeat open/edit/recalculate or refresh/save/reopen
for the other four contexts and all three original sets (30 version-1 Section 6 files total), plus the ten corrected version-2 chart files;
record each file separately. Include PHP decimal display, pieces/items and
records units, and compare against the corresponding guided values. Previously
released 50 files retain their earlier acceptance boundary; structural hash
matching is not a new native pass for those files. F4 XLOOKUP needs a supported
newer Excel version; record unsupported editions accurately.

## Physical iPad session (separate)

1. In the existing Safari or Home Screen installation, record device model,
   iPadOS version, browser/installed context, origin and revision. Do not
   clear website data, remove icons, reset records, or delete packs.
2. While connected, open Workbooks, use all three Section 6 links, confirm
   controls fit, and download the six Japan–Philippines files using chart version 2; confirm filenames
   and files in Files/Downloads. Try another context (PHP or engineering) to
   verify the active context is reflected. Select chart archive version 1 and verify both original filenames and downloads separately. Record each result.
3. With a lesson already open, turn off network and try both downloads again.
   Record this as **loaded-page** offline only. Do not infer cold-open support.
4. Open the downloaded files in the available iPad Excel app if installed.
   Record open, editing and available feature support separately from desktop
   Excel. If the app cannot edit native PivotTables/charts, record that limit,
   not PASS for the missing operation.
5. The central E3/R1 installed-pack cold reopen, recovery, marks, notes and
   pending-work checks remain separate in [OFFLINE-SYNC.md](OFFLINE-SYNC.md).
   Physical F5C touch/readability remains separate as well.

## Acceptance record — reconciled 2026-11-29 (Japan)

| Checkpoint | Status |
| --- | --- |
| Integrated exporter release inventory (reviewed main) | PASS — direct generation and prior hashes |
| F5D-4 final PR and merged-main normal/integrated browser CI | PASS — exact revisions and runs in current release reconciliation |
| F5D-R1 final PR CI and release-2 inventory | PASS — 10 corrected files plus all 80 original pins; 110 formula-level probes, loaded-page offline downloads; not native Excel |
| Post-R1 merged-main full foundation and Supabase CI | RUNNING at R2 baseline inspection — use exact main run links above |
| N01–N09 desktop Microsoft Excel smoke; N10a–N10e R1 native checks | NOT TESTED |
| Remaining contexts and older native workbook acceptance | NOT TESTED |
| Physical iPad downloads / Excel feature support | NOT TESTED |
| Physical F5C chart touch/readability and E3/R1 cold reopen | NOT TESTED |
| G0 / hosted activation | NOT CLEARED |

Copy this record for each physical session (leave unobserved results NOT TESTED):

| Date / device / OS / Excel build / origin / revision | File / SHA-256 | Check ID | PASS / FAIL / NOT TESTED | Actual result or evidence |
| --- | --- | --- | --- | --- |
| | | | NOT TESTED | |

F5D-4 can complete the automated integration work separately. Do not close native
or physical acceptance until the relevant evidence is recorded; reproduce any
failure in its own bounded correction. F6 Power Query remains a separate
curriculum phase. R4 remains six planned implementation units, with no storage
or permission changes in this phase.
