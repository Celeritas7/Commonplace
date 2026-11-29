# Phase D2 — downloadable practice workbooks

The standalone Excel Study preview now generates editable .xlsx files in the browser for each of the five versioned fictional scenarios. No external library, API, network request, or account data is needed. The selected *applied* scenario determines the original dataset; unsaved edits to the simulator are never included.

Each practice and solution file contains five worksheets: Read me, 01 Sum, 02 Revise, 03 Copy, 04 Format. Starter cells for the totals are blank, revision/copy values start at the original baseline, and A1 on the format exercise is plain. Solutions contain completed numeric values, working SUM(B2:B4) formulas with matching cached results, and bold/yellow/bordered A1. The header identifies units; PHP shows two decimal places. The guide provides desktop Excel tool locations and fictional context. File names pin scenario ID and version. No macros, external links, or arbitrary formula input are supported.

The separate solution download is a convenience for self-study, **not** server-controlled answer release. The public preview is distinct from central authorized assignments; no changes to shared authentication, private material delivery, learner profiles, cloud sync, central offline shell, or database. Files edited outside Commonplace are not collected or automatically scored. The earlier standalone Japan–Philippines business workbook is not imported; this phase creates new workbooks aligned to the current sample lessons. Richer workbooks and centrally assigned files can be added later using the central material workflow.

## Verification
Run `node Office_work/Excel_study/tests/workbooks.test.cjs` and the existing guided, assessment and scenario suites. The workbook suite checks ZIP CRC and directory structure, typed values, cell/formula separation, relationships, correct scenario totals, formatting targets, and mock browser download handlers across all ten combinations. Real Microsoft Excel open/save behavior and physical iPad download testing are still required.

## F2 reference workbooks

Section 3 adds separate practice and solution files for all five professional
contexts. The default Japan–Philippines context covers second-hand inventory line
totals, fictional JPY-to-PHP conversion, quantity quotations and landed cost per
usable unit. Mechanical engineering and the other existing contexts remain
available. Each selected context has a versioned F2 filename:
`Commonplace-Excel-<scenario>-v1-F2-practice.xlsx` or
`Commonplace-Excel-<scenario>-v1-F2-solution.xlsx`.

Each file contains **Read me**, **01 Line totals**, **02 Fixed rate**,
**03 Quote grid** and **04 Unit cost**. The four exercise sheets match the guided
Section 3 datasets and cell addresses. Practice answer cells are blank. Solutions
contain relative multiplication/division formulas, the fixed `$F$2` exchange-rate
reference, and mixed references copied across and down, together with matching
cached results. Rates are fictional practice inputs, visibly formatted as
`0.38` PHP per JPY. Landed cost includes shipping; usable units are the units
ready for use or sale.

Downloads always use the selected context's guided starting data. They do not
export a learner's edited draft, independent assessment values or study records.
The solution remains a self-study download; external workbook edits are not
collected or scored by Commonplace. The browser creates these files without an
account, API call, macros or external links. No new runtime dependency is added.

F2 uses a separate exact formula/address allowlist. The earlier D2 and F1 export
paths retain their filenames, styles, formulas and output bytes. The new
`platform/tests/excel-reference-workbooks.test.mjs` verifies all 40
lesson/context/mode datasets, all 10 F2 files, XML/ZIP structure, formulas,
cached results, blank starters and rejection of unsupported export formulas.
It also pins SHA-256 hashes for all 20 existing D2/F1 workbook outputs.

An independent Artifact Tool check imported the generated Japan–Philippines
practice and solution files, recalculated all 13 solution answers, confirmed all
13 practice blanks and checked changed-input dependencies and division by zero.
All 10 rendered sheets were visually reviewed. These checks supplement the
automated exporter tests; native Microsoft Excel open/save and physical iPad
download acceptance remain pending.

## F3 business table workbooks

Section 4 adds practice and solution downloads for all five contexts, using
`Commonplace-Excel-<scenario>-v1-F3-<practice|solution>.xlsx`. Each file contains
**Read me**, **01 Formats**, **02 Table**, **03 Sort**, **04 Filter** and
**05 Validation**, with six fictional records per exercise. Downloads use the
selected context's guided data; they do not contain edited browser drafts or
submitted records.

Quantity, price, discount and planned date are typed numeric values. Dates use
Excel's 1900 serial system. JPY uses whole-currency display, PHP two decimals,
percentages `0.0%`, and dates `yyyy-mm-dd`. Formatting does not change the stored
value or perform currency conversion. Item IDs and descriptive fields remain
text. All amounts, discounts and December 2026 dates are fictional.

The practice file leaves each lesson's goal undone. Formats begin as General,
the table-creation sheet begins as a plain range, and the later exercises begin
with a formatted table but no completed sort, filter or validation rules.
Solution files apply the reviewed goal using real Excel features:

- Native named tables and worksheet relationships, with unique workbook names
  `PracticeItems`, `SortItems`, `FilterItems` and `ValidationItems`.
- Complete records physically sorted by numeric quantity, with sort metadata.
- Combined Ready and Quantity ≥ 5 AutoFilter criteria. Nonmatching rows are
  hidden, not deleted; every source value remains available when filters clear.
- Stop validation for whole quantities 0–10000 in D2:D7 and an inline status list
  in C2:C7. Guide text explains direct-entry checks, existing-value inspection
  and native copy/delete limitations.

The F3 writer has its own reviewed model, styles and package parts, reusing only
the existing ZIP/XML helpers. D2/F1/F2 export paths and all 30 earlier outputs
remain byte-for-byte unchanged. There are no new dependencies, macros, external
links, account calls or uploads. External workbook edits are not collected or
automatically assessed.

`platform/tests/excel-table-workbooks.test.mjs` checks all 50
lesson/context/mode fixtures and all 10 F3 files, including typed cells,
table names/relationships, number formats, physical sort order, filter criteria,
retained hidden rows and validation ranges. It also pins SHA-256 values for all
30 earlier outputs. Browser tests inspect actual selected-context downloads.

Artifact Tool independently imported and recalculated all ten generated files,
verified the six-sheet data grids and native table names, and rendered both
complete Japan–Philippines files plus the PHP formats sheet. All 13 rendered
views were visually reviewed, including filtered visibility and status dropdowns.
Native Microsoft Excel open/save and physical iPad acceptance remain pending.

R5 selects corrected v2 references for personal table practice, while the
workbook writer explicitly uses `CommonplaceExcelTableFoundations.forVersion(1)`.
This preserves the published F3 data-version labels and all ten output files
byte-for-byte. Regression hashes pin those ten files as well as the 30 earlier
D2/F1/F2 exports. R5 changes no workbook task, native table or validation rule.

## F4 decision, conditional-formatting and lookup workbooks

F4D adds ten separate native XLSX files across all five professional contexts:
`Commonplace-Excel-<scenario>-v1-F4-<practice|solution>.xlsx`. Each contains
Read me, 01 IF, 02 Conditional format, 03 XLOOKUP and 04 VLOOKUP.
The four exercises use the exact version-1 guided F4A/F4B/F4C datasets.
Units are displayed per sheet (counts, PHP or JPY as appropriate). No learner
edits, independent assessment data, session records or external files are exported.

- IF: D2:D4 are blank in practice and contain real IF formulas with string
  caches in the solution. Equality returns Ready.
- Conditional format: B2:B4 contains numeric inputs; D2 shows the requested
  threshold. Practice has no active rule. The solution uses a native cellIs
  lessThan rule and a differential light-red-fill/dark-red-text style.
  The threshold is the numeric value shown in D2 at generation, not a cell link;
  use Manage Rules to change it. No manually painted answer cells.
- XLOOKUP and VLOOKUP: separate unsorted catalogs with text item codes and
  numeric amounts, E2 query, and blank F2 in practice. Solutions contain exact
  formulas and calculated numeric caches. OOXML uses the future-function prefix
  _xlfn.XLOOKUP; older Excel versions may not support XLOOKUP, so VLOOKUP is
  available separately. Auto/full calculation is requested on opening.

F4 has a separate formula allowlist and XML writer using the existing deterministic
ZIP helper. It does not change the D2/F1/F2/F3 paths or their published hashes.
The Section 5 pages expose the active context and all four sheet units and offer
separate practice and solution downloads. Native Microsoft Excel open/save and
physical iPad download acceptance remain pending. No external workbook edits are
collected or automatically assessed.

## F5D-1 conditional-summary workbooks

Ten new editable XLSX downloads use the exact version-1 guided F5A datasets
for all five contexts: `Commonplace-Excel-<scenario>-v1-F5D1-<practice|solution>.xlsx`.
Each contains Read me, 01 SUMIF, 02 SUMIFS and 03 COUNTIF. A2:D7 retains the
six original records (typed numeric amounts in D); F2/F3 retain the criteria.
Practice G2 is blank; solutions contain native SUMIF, SUMIFS or COUNTIF formulas
with numeric caches, and request automatic/full calculation on opening. The
COUNTIF result uses records rather than the amount unit; zero-amount matches
are counted. Each sheet shows its dataset identity and version. Native Excel
supports additional criteria; the tasks use exact text conditions as in F5A.

Downloads follow the selected professional example, never an edited draft,
independent task or learner record. Earlier 50 workbooks retain their published
bytes; the new writer has a separate exact formula/address allowlist and adds
no dependency, network, sync, uploads, macros or external links. F5D-2 native
PivotTables, F5D-3 native charts/reports, and F5D-4 integration/native Excel
acceptance remain separate. Native Microsoft Excel and physical iPad download
acceptance are pending.

## F5D-2 native PivotTable workbooks

Ten additional files use the exact F5B guided version-1 datasets across all five
contexts: `Commonplace-Excel-<scenario>-v1-F5D2-<practice|solution>.xlsx`.
Read me is followed by 01 Group totals, 02 Status counts and 03 Ready totals.
Each exercise keeps all six typed source records in A2:D7 with headers in row 1.
The practice file leaves the F4 report destination empty and asks the learner
to insert a PivotTable from A1:D7. The solution contains one actual native
PivotTable per task, with an independent worksheet source, cache definition,
cache records, pivot fields, field items, and the matching displayed report.

Group totals sum Amount; Status counts count nonblank Record labels with
Status in Columns, preserving blank intersections and grand totals. Ready
totals use Status as a single-item report filter (Ready), retaining all six
source and cache records. All reports are linked through workbook, worksheet,
PivotTable and cache relationships; no macros or external sources. Refresh
reads the original source range, not a static summary. The source amounts keep
the scenario unit; count results use records. Native Excel may display a
slightly different layout after field edits or refresh.

Downloads follow the selected example and never export the learner's current
draft or history. Preserve all 60 existing files including F5D-1. Native Excel
open, field change, refresh, save and reopen and physical iPad downloads require
separate acceptance; OOXML/package checks alone do not establish these results.
F5D-3 native charts/reports and F5D-4 integration/acceptance remain separate.

## F5D-3 native charts and business-report workbooks

Ten new files across all five contexts use the exact F5C version-1 guided source:
`Commonplace-Excel-<scenario>-v1-F5D3-<practice|solution>.xlsx`.
Read me, 01 Group chart, 02 Status chart and 03 Ready report retain the six
source records in A2:D7. Fixed guided labels are in F4:F5 or F4:F6. The practice
files have blank summary/report answers and no chart or drawing parts. The
solutions use SUMIF for group totals, COUNTIFS for nonblank record labels by
status, and SUMIFS for Ready-only group totals. G9 sums the category values,
G10 counts included records and G11 identifies the largest category, a tie or
no matching records. Solution formulas have matching typed caches. Native
calculation is requested on open; the category list is bounded to the original
guided choices, not a dynamically expanding register. Keep six nonblank source
labels and use existing categories when editing. New rows or categories need
a rebuilt summary.

Each solution contains three editable native chart parts, each associated with
a worksheet drawing and a real worksheet range (F4:F5 or F4:F6 for categories;
G4:G5 or G4:G6 for values), with matching category/numeric caches. Group totals
use a clustered column chart; status counts and Ready-only amounts use clustered
horizontal bars. Titles, amount/count units and scope are explicit. The separate
report total and conclusion are not plotted. Axes cross at zero with automatic
bounds; the guide requires a zero baseline and bounds covering negative values
if learners experiment. No image is substituted for a native chart.

The separate chart exporter shares only deterministic packaging primitives;
all 70 earlier files are preserved. No dependencies, macros, external links,
account access or upload are added. Native Microsoft Excel open, chart edit,
formula recalculation, save/reopen and physical iPad downloads remain pending.
F5D-4 is the separate integration and acceptance checkpoint.

## F5D-4 integration and acceptance

The three Section 6 sets are integrated. The complete version-1 release is
80 files (2,270,330 bytes) and is pinned by filename, size and SHA-256 in the
[release inventory](../../platform/tests/fixtures/excel-workbook-release-v1.json).
All 70 previous release hashes were checked against merged main before pinning
the ten F5D-3 files. New integrated Node and browser checks preserve all earlier
family regressions. See [the acceptance record](F5D-ACCEPTANCE.md) for CI evidence,
actual Microsoft Excel open/edit/recalculate/refresh/save/reopen checks and
physical iPad downloads. Native/device acceptance remains NOT TESTED; no
production synchronization or hosted changes are included.

## F5D-R1 — corrected native chart workbook release 2

The chart lesson defaults to release 2, and its explicit release selector
retains the original release 1 downloads. Release 2 filenames insert
`-workbook-v2-` after F5D3; the scenario and F5C lesson/dataset versions stay
at 1. The 80-file version-1 inventory is unchanged. The ten new files have a
[separate release-2 inventory](../../platform/tests/fixtures/excel-chart-workbook-release-v2.json).

For the two amount sheets, H4:H5 counts included records by fixed category
(with the Ready criterion on the Ready report). G10 sums these counts. G11
compares totals only for categories with included records: a genuine zero
can win, an absent category cannot win or tie, equal represented totals are
a real tie, and no included records gives “No matching records”. G9 still
sums G4:G5. The fixed F:G chart range still shows a zero placeholder for an
absent category; H and the scope label explain this distinction. Keep the six
nonblank source labels and existing categories. The status-count sheet and
browser simulator/grading are unchanged. Practice cells are blank and the
practice file has no chart. No learner records, database or offline storage
behavior changes. Native Excel/device verification remains separate.
