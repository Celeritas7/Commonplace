# F5D-4 — integrated workbook release and acceptance

## Status and baseline

**Automated integration candidate; native/device acceptance NOT TESTED.**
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
trading, and download practice and solution separately (six files). Keep the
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

Native chart axes should cross zero and include the displayed values. Use a
negative-amount experiment only on a copy; if automatic bounds do not cover
zero or distort comparisons, record the observed behavior. New source
categories/rows require rebuilding the summary in Excel, as the guide states.
For full native coverage, repeat open/edit/recalculate or refresh/save/reopen
for the other four contexts and all three sets (30 Section 6 files total);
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
   controls fit, and download the six Japan–Philippines files; confirm filenames
   and files in Files/Downloads. Try another context (PHP or engineering) to
   verify the active context is reflected. Record each result.
3. With a lesson already open, turn off network and try both downloads again.
   Record this as **loaded-page** offline only. Do not infer cold-open support.
4. Open the downloaded files in the available iPad Excel app if installed.
   Record open, editing and available feature support separately from desktop
   Excel. If the app cannot edit native PivotTables/charts, record that limit,
   not PASS for the missing operation.
5. The central E3/R1 installed-pack cold reopen, recovery, marks, notes and
   pending-work checks remain separate in [OFFLINE-SYNC.md](OFFLINE-SYNC.md).
   Physical F5C touch/readability remains separate as well.

## Acceptance record — initially untested

| Checkpoint | Status |
| --- | --- |
| Integrated exporter release inventory (reviewed main) | PASS — direct generation and prior hashes |
| F5D-4 candidate normal and integrated browser CI | PENDING — record exact final head/run |
| N01–N09 desktop Microsoft Excel smoke | NOT TESTED |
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
