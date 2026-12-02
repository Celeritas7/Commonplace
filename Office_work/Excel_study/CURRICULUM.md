# Excel curriculum — Phase F

## Current F6 integrated review candidate — after F6E #245

F6A–F6E are merged. See [Integrated Power Query review](F6-INTEGRATED-REVIEW.md) for the final F6E CI evidence, review corrections, cross-phase contract and export pins, exact v6 content-update regression and actual-device checklist. Seven sections, fourteen lesson pages, manifest format v6 and all 90 previously released XLSX bytes remain unchanged. New review CI is pending. A1–A4 and physical O4 remain NOT TESTED. R4 durable learning records and G/H remain separate; EA enrollment/hosted activation is not implied. The older checkpoints below are historical.

## F6E development candidate — after F6D #242

F6E completes the bounded standalone Power Query learning path with explicit typed XLSX output in the existing Section 7 query workspace. Learners use the successful current result, inspect exported rows and types, distinguish a static snapshot from a live query, and integrate the data into a native Excel table or report. Export uses the pinned F6D recipe and complete current source; stale/error states or unapplied settings block it. Formula-like strings are inline text, codes retain leading zeros, numeric values and missing values retain their respective cell types, and source rows outside the result are not included. A separate version-1 three-criterion export exercise tracks all five professional contexts in both guided and independent modes without changing F6D grades or earlier workbook releases. Manifest v6 includes the exporter and workbook packaging dependency while retaining historical v1–v5 compatibility. No native Power Query/M, account changes, persistent learning history, hosted access activation or cross-app write. See [F6E readiness](F6E-OUTPUT-READINESS.md). Native Excel and physical iPad acceptance remain NOT TESTED; CI results require verification of the exact candidate.

## F6D development candidate — after F6C #237

F6D adds the Section 7 Repeatable queries and refresh companion with a fixed ordered transformation pipeline, separate source/draft/saved recipe and original/last successful output, recovery after schema and numeric errors, ten guided/independent context exercises, six practical grading criteria, and a separate concept quiz. The candidate includes seven sections and fourteen lesson pages; standalone manifest v5 adds the complete query dependency closure while preserving historical v1–v4 packs. No previous lesson definitions or XLSX releases change. F6E remains pending. See [F6D readiness](F6D-QUERY-READINESS.md). Native Excel and physical iPad: NOT TESTED. CI verification is separate from development.

## F6C development checkpoint — after F6B #234

F6B merged at `79ac41d0466b0d6713a334b54ca1b73387ddbd9a`. F6C adds
**Section 7 — Merge and append**, following the released import and transformation
lessons. Native Excel and physical iPad acceptance remain **NOT TESTED**.

Three versioned lessons teach appending by column name, a left outer merge and
an inner merge. Each has guided and independent examples in all five professional
contexts. Learners explicitly import both sources, choose the operation and its
settings, then combine them. Both source previews and the last successful result
remain available; invalid input and rejected combinations preserve them.

Append aligns exact header names, retains all records including duplicates and
fills absent fields with null. Merge uses one exact text-key pair and expands all
matching right-hand records. Source-row trace and match counts show unmatched
records and duplicate-key expansion. Empty source text stays distinct from null;
codes retain leading zeros. Four feedback criteria check original sources,
operation, settings and a fresh recomputed result. Quiz answers, drafts and bounded
practice history remain session-only. Files supplies both canonical fictional CSV
sources for each exercise.

The standalone download includes seven sections and thirteen lesson pages. Its
version-4 manifest requires the complete F6A/F6B dependency closure plus the new
Combine page and assets. Complete version-1 O4, version-2 F6A and version-3 F6B
packs remain readable. Historical upgrade tests retain complete prior packs,
open-document pins and drafts through interrupted/corrupt updates. All 90 released
XLSX versions preserve their exact bytes.
See [F6C scope, tests and acceptance](F6C-COMBINE-READINESS.md),
[F6B release evidence](F6B-TRANSFORM-READINESS.md) and
[F6A release evidence](F6A-IMPORT-READINESS.md).

Pending work remains explicit:

- **A1–A4 / O4 device checks:** native Excel open/edit/recalculate/save/reopen,
  broader context workbooks and physical iPad Safari/Home Screen acceptance.
- **F6D:** repeatable queries and refresh; **F6E:** query export/integration and
  its native acceptance.
- **R4:** the six planned durable-learning-record units; **G/H:** assignments
  and reporting. Central publication remains limited to its reviewed contract.

This checkpoint supersedes earlier current-status wording below. Historical
release evidence and acceptance records retain their original scope.

## Current F5D release reconciliation — 2026-11-29 (Japan)

Reviewed main `40655f071987bbb8d9aaabf7bcb892c51438623c` after
[F5D-R1 #163](https://github.com/Celeritas7/Commonplace/pull/163) merged.
[F5D-4 #161](https://github.com/Celeritas7/Commonplace/pull/161) merged at
`d72ec7381a48bb485420b7d8cb3a6f91c2b037d2`; its final PR and merged-main CI
passed (676 Node/PGlite, 130 browser, 9 Deno, 98 local Supabase groups).
R1's final candidate `365df08420e0feadead853f02debc6a9c4e81447` passed
[foundation](https://github.com/Celeritas7/Commonplace/actions/runs/46227787280)
(683 Node/PGlite, 131 browser, 9 Deno and standalone Excel checks) and
[isolated Supabase](https://github.com/Celeritas7/Commonplace/actions/runs/46227787237)
(101 groups); staging, SQL/BAT and Vercel passed. The R1 post-merge main
foundation/stack runs were still running at this reconciliation inspection.
See [the dated acceptance record](F5D-ACCEPTANCE.md) for exact runs and limits.

All 80 release-1 workbooks remain pinned; ten separately pinned chart
release-2 files correct the amount-category conclusion. The chart page
recommends version 2 and retains the original release through its selector.
The browser regression checks 40 Section 6 downloads (30 original plus 10
corrected) after page load with network disabled; this is not evidence of
native Excel open/edit/recalculate/save or physical iPad cold reopen.
F5D-R2 is the bounded status/wording reconciliation, not an engine or
workbook change. Separate A1–A4 practical acceptance remains NOT TESTED.
F6 Power Query is the next separate curriculum feature after this correction
checkpoint; confirm scope before implementing. R4 remains six planned units,
G/H separate, G0 not cleared. Preserve all prior versions, histories, packs
and account/hosted activation boundaries.

## Historical F5D integrated release checkpoint — 2026-11-29 (Japan)

Main reviewed at `a6350cd299cb07c79e04dd6ca21078b0db08ac4c`. F5D-1 #156,
F5D-2 #158 and F5D-3 #159 are merged. All three Section 6 workbook sets are
available alongside the original five sets (80 files across five contexts).
The final feature [foundation run](https://github.com/Celeritas7/Commonplace/actions/runs/46219184987)
passed. The [F5D-4 integration and acceptance record](F5D-ACCEPTANCE.md)
pins the complete release inventory and separates candidate CI, native Excel
and physical iPad acceptance. Native/device checks remain NOT TESTED; the
earlier historical checkpoints below retain their original scope.
F6 Power Query remains separate; R4 is still planning only and G0 is uncleared.

## Current development checkpoint — 2026-11-28 (Japan)

Reviewed integrated main: `cb451135ecaea1d78cde20fb735040ccc418332a` ([Correction 1 merge](https://github.com/Celeritas7/Commonplace/pull/153)).
This dated checkpoint supersedes status and pending-work wording in the historical
phase notes below; their original context is retained.

- Integrated: F2/F3 #128 (including #132), R5 #136, UI-3 #133, illustrated
  launcher #146 and PivotTable feedback #149, F4A–D #137/#139/#140/#141,
  F5A #143, F5B #144 and [F5C #152](https://github.com/Celeritas7/Commonplace/pull/152).
  F5C is merged, not a candidate. Superseded #93 and intermediate branches are
  not part of the release path.
- F5C final head `f53217198abe0f4eb8ad6f40dbaff43cdc2dfee2` passed
  [foundation CI](https://github.com/Celeritas7/Commonplace/actions/runs/46111216047)
  and [isolated Supabase CI](https://github.com/Celeritas7/Commonplace/actions/runs/46111216144);
  its Vercel status succeeded. The subsequent reviewed main
  `a5763c717a1992253d263d42dbe2a6c144903234` passed
  [foundation](https://github.com/Celeritas7/Commonplace/actions/runs/46111616798),
  [isolated Supabase](https://github.com/Celeritas7/Commonplace/actions/runs/46111616814)
  and [Pages](https://github.com/Celeritas7/Commonplace/actions/runs/46111723913).
  The review recorded 610 Node/PGlite tests, 124 browser tests, 9 Deno tests,
  87 isolated integration groups, Windows/Ubuntu staging, SQL/BAT and Vercel success.
- Correction 1 restored the standalone test gate without runtime changes.
  Its final [PR foundation run](https://github.com/Celeritas7/Commonplace/actions/runs/46112996078)
  passed 610 Node/PGlite tests, 124 browser tests, 9 Deno tests/type checks,
  Windows/Ubuntu staging and all four standalone suites: guided 15, assessment
  27, scenarios 90 and workbooks 121 checks. SQL/BAT PR checks also passed.
  The new post-merge [main foundation run](https://github.com/Celeritas7/Commonplace/actions/runs/46113349075)
  was still in progress at checkpoint inspection; do not substitute PR results
  for this run's final status.
- The user reported the illustrated launcher and PivotTable Apply-layout retest
  passed on 28 November; see [UI acceptance record](UI-NAVIGATION.md).
  Device, OS/browser, installed context, origin and revision were not supplied.
  F5C physical chart usability, E3/R1 physical iPad offline checks and native
  Microsoft Excel open/edit/recalculate/save/reopen remain unverified.
- The review verified all 50 released D2/F1/F2/F3/F4 workbook files against
  the F4D baseline, byte-identical (1,306,888 bytes total). F5D native Section 6
  workbooks remain future work; plan conditional-summary exports, native
  PivotTables, native charts/reports and integration/native Excel acceptance
  as separate units. F6 Power Query and G/H remain separate.
- R4 is planning only: [six implementation units](LEARNING-RECORDS-PLAN.md#10-delivery-order-and-implementation-gates).
  Central 40-submission cap and session-only personal assessment history remain.
  G0 is not cleared. No hosted activation, enrollment, permission changes or
  production synchronization are authorized by these corrections.

The standalone personal-study path is expanded in small reviewable modules. F1 introduces the curriculum index and essential formula lessons. The existing Section 1 URL, gate, workbook API and local reading key remain available. R3 shares versioned lesson metadata, evaluation and grading with central assigned learning. The central publication contract still supports reviewed SUM assignments; publishing the other personal formula lessons and extending persistent progress require separate integration. F1 adds no account-wide storage, auth or database changes.

| Module | Coverage | Status |
| --- | --- | --- |
| F1 | Section 2 SUM / AVERAGE / COUNT / MIN / MAX; blanks versus zero; five professional contexts; guided/independent tasks, quiz and separate XLSX starter/solution | Merged in PR #116 |
| F2 | Relative, absolute and mixed references; line totals, quotations, unit cost and fictional JPY/PHP conversion | Merged in combined PR #128; see F2 below |
| F3 | Number formats, tables, sorting, filtering, validation | #132 merged into F2, then combined #128 merged to main; R5 below corrects table naming |
| F4 | IF, conditional formatting, lookup functions | F4A #137, F4B #139, F4C #140 and F4D #141 merged |
| F5 | SUMIF/SUMIFS, COUNTIF, PivotTables, charts and business reports | F5A merged in #143; F5B merged in #144; F5C merged in #152; F5D-1/2/3/4 merged in #156/#158/#159/#161; F5D-R1 merged in #163; native/device acceptance separate |
| F6 | Data import, cleaning, explicit types, transformations, merge and append; repeatable queries and export follow | F6A/B merged; F6C implemented for review; F6D/E separate |
| G/H | Review and extend central published capability contracts, personalized assignment and performance reporting | Separate |

## Correction sequence before F2

Continue from consolidated main, including PRs #108–#111 and #113–#116.
PR #93 and the old intermediate Excel branches are superseded; do not merge them
separately. Each correction below has its own reviewable PR. F2 follows R1–R4.

| Phase | Scope and acceptance | Status |
| --- | --- | --- |
| R1 | An automatically activated, incomplete public shell uses one complete saved revision without a network-first launch. Preserve legacy caches, open-page revision consistency, study records and private packs; exercise real automatic activation and cold reopen. | Merged in PR #118. Physical iPad acceptance remains pending. |
| R2 | Reject whitespace inside function names and cell references while preserving legitimate Excel syntax. Grade each criterion independently, with correct/incorrect formula and input cases. | Merged in PR #120, including compatibility for earlier saved evaluations. |
| R3 | Establish extensible, versioned lesson capabilities shared by personal study and central assigned learning, including common assessment logic and compatibility with existing records. | Merged in PR #122; see the architecture and extension contract below. |
| R4 | Plan durable attempt history beyond the current 40-submission central cap, persistent curriculum progress and meaningful comparison of assessment conflicts. Define ownership, migration, offline/retry and backup compatibility before implementing storage changes. Preserve every existing record. | Plan merged in PR #125; see [Learning records](LEARNING-RECORDS-PLAN.md). Persistence implementation remains separate. |

The primary learner is a beginner in Japan–Philippines second-hand product
trading. Prioritize inventory, quotations, customer follow-ups, fictional currency
conversion, shipping, costs and profitability while retaining mechanical
engineering and the other professional contexts. Permissions, profiles,
personalized assignments and reporting belong in central Commonplace Admin
Studio. No separate Excel administration system is planned.

These code corrections do not authorize production synchronization, hosted
database changes, authentication/permission changes or learner enrollment.
The central [G0 readiness gate](../../platform/acceptance/G0-READINESS.md) and
the [Excel physical-device checks](OFFLINE-SYNC.md) remain separate.

F1 simulator is intentionally bounded to the five functions on B2:B4, numbers and blanks. Independent AVERAGE/COUNT deliberately use an empty B3; other tasks use the scenario's revised B3. Grading checks function/range, valid calculation and unchanged independent inputs separately. A blank is not zero. All-empty AVERAGE reports #DIV/0!, COUNT/SUM/MIN/MAX return zero. A different supported function can earn calculation and unchanged-input credit, but only the requested function earns the function criterion and permits a full pass. A task submission and quiz are separate. Session progress records passed independent skills per scenario; history is capped at 100, with the latest 10 displayed. No new persistent storage.

The F1 workbooks reuse the bounded D2 ZIP/OOXML writer with a reviewed formula allowlist. Each has Read me and five exercise sheets, with blank B5 in starters and correct formula/cache in solutions; AVERAGE/COUNT preserve the blank input. Existing D2 files retain their names, cells and original styles. F1 files are independent public samples, not imported private attachments. Physical Excel/iPad opening and central assigned/offline integration remain pending.

## R2 formula and grading correction

The existing standalone Section 1, independent assessments, F1 lessons and central
assigned SUM worksheet share a bounded syntax helper. It accepts case differences,
spaces or CRLF at expression/argument boundaries, absolute/mixed references and
either endpoint order for the same B2:B4 rectangle. Function names and cell tokens
stay contiguous, including each `$` marker; the function name immediately precedes
`(`. Tabs, nonbreaking spaces, split tokens, other ranges and extra expressions are
not accepted by this helper. The simulator still supports only its reviewed
single-range functions; this is not a complete Excel formula interpreter.

| Example | Current check |
| --- | --- |
| `=sum( $B2 : B$4 )` | Accepted for SUM on the fixed range |
| `=SUM(B4:$B$2)` | Accepted; the same rectangle is referenced |
| `=S U M(B2:B4)` or `=SUM(B 2:B4)` | Rejected; a token has been split |
| `=SUM (B2:B4)` | Rejected; the built-in function call is not contiguous |
| `=SUM(B2:B4 C2:C4)` | Unsupported intersection expression; its space is not erased |

The supported whitespace and reference forms follow Microsoft's
[MS-XLSX formula grammar](https://learn.microsoft.com/en-us/openspecs/office_standards/ms-xlsx/3d025add-118d-4413-9856-ab65712ec1b0).
The helper preserves reference markers for later consumers; its canonical
comparison applies only to evaluation in this fixed worksheet, not to copying
relative formulas in the separate F2 reference engine.

F1 awards requested-function, valid-entered-calculation and original-input credit
independently. A wrong formula no longer removes correctly preserved input credit.
The central guided/revision/clipboard rubric checks each required input separately
and checks the SUM expression independently of input validity. Applying a formula
still requires all three central numeric inputs to be valid. Formatting and
clipboard evidence keep their separate criteria. Numeric assessment evidence uses
bounded decimal/scientific notation rather than arbitrary JavaScript coercion.

Earlier central attempt records are preserved with their original evaluation.
Current scores are recomputed from the recorded evidence and clearly identified
as current checks; a changed outcome is shown alongside the earlier outcome.
See [R2 saved-history compatibility](OFFLINE-SYNC.md#r2--formula-rules-and-saved-history-compatibility).
The shared syntax helper and per-attempt evaluation marker are the bounded R2
correction. R3 builds on those semantics without changing saved outcomes; durable
history/progress planning remains R4.

## R3 shared versioned curriculum

[The curriculum architecture and extension contract](CURRICULUM-ARCHITECTURE.md)
defines the shared core, exact lesson/runtime/rubric versions and the compatibility
rules for future modules. The existing five F1 lessons now live in that core.
Personal formula tasks, standalone criterion assessments, central assigned
calculation/practice and the content review preview consume its evaluation or
grading functions through thin adapters.

`personal-formulas@1` pins all five existing lesson versions and permits numbers
and blanks. `assigned-sum@1` pins the existing SUM lesson and requires three numeric
inputs. These are explicit reviewed policies; adding a future catalog entry does
not expand either released runtime. Unknown versions and unsupported capabilities
fail instead of falling back to a newer or different lesson.

The published SUM bundle remains the only source of assigned scenario data.
Central capabilities, authorized material bytes, progress identities, saved
record shapes and the 40-submission cap remain compatible. Admin Studio keeps
permissions, profiles, assignments and reporting; its prompt guidance now reflects
the current bounded controls. R3 adds no new learner enrollment, production
activation, storage migration or F2 lesson. The other F1 functions still need the
later G/H publication and assigned-UI integration.

## R4 learning-records plan

[The durable learning-records plan](LEARNING-RECORDS-PLAN.md) selects an immutable
attempt journal in a companion database, preserving the existing U8 database and
old cached shells. It defines additive migration from current work, pending
snapshots and conflict history; separate recorded/current assessment outcomes;
persistent progress dimensions; meaningful conflict comparison; and versioned
append, backup and reporting contracts for later implementation.

This correction is planning only. Central history still refuses new records at
40; it does not prune earlier attempts. Personal F1/Section 1 assessment history
remains session-only. Admin Studio reporting and the proposed storage changes
are not delivered by this plan. Continue F2–F6, then G/H, after R4 review/merge;
later persistence packages must meet the plan's compatibility/recovery gates
before claiming durable or synchronized learning records. R4 is merged in
PR #125; F2 follows below.

## F2 references and business calculations

[Section 3](Section_3_Study.html) adds four lessons using the shared exact
`personal-references@1` runtime and `reference-foundations@1` rubric. The default
context is Japan–Philippines second-hand trading. All five existing professional
contexts remain available with separate fictional F2 datasets; earlier scenario
data and F1/Section 1 behavior are unchanged.

| Lesson | First formula | Copy operation | Business meaning |
| --- | --- | --- | --- |
| Relative line totals | `=B3*C3` in D3 | Down to D4/D5 | Quantity × unit price in JPY |
| Absolute conversion rate | `=B3*$F$2` in C3 | Down to C4/C5 | JPY amount × fictional PHP per 1 JPY; one fixed rate cell |
| Mixed quotation grid | `=$B3*C$2` in C3 | Across/down to D3/C4/D4 | Keep unit prices in column B and quotation quantities in row 2 |
| Relative unit cost | `=B3/C3` in D3 | Down to D4/D5 | Landed cost including shipping ÷ usable units |

The copy control transforms the entered formula, including a mistaken lock; it
does not insert an answer from the lesson. Every destination is prepared before
any is changed, so invalid syntax or an out-of-bounds copy leaves existing
destination drafts intact. Applying formulas previews calculations. Submitting
grades each source/destination reference pattern and valid calculation
independently; independent work also checks the starting inputs. Criterion IDs
are stable. Reversed multiplication operands are accepted; division order and
each dollar-sign lock remain significant.

This engine supports two contiguous A1 references joined by `*` or `/` inside
A1:F12, with bounded numeric strings. Case and supported boundary spaces/CRLF
are accepted. Internal token spaces, other expressions and formula-cell chains
are outside this exercise. Blank cells evaluate as zero; text, zero denominators
and nonfinite calculations give explicit errors. This is a bounded practice
engine, not a full Excel workbook evaluator. The reference/copy rules follow
[Microsoft's reference guide](https://support.microsoft.com/en-us/excel/switch-between-relative-absolute-and-mixed-references)
and [multiplication/division guide](https://support.microsoft.com/en-us/excel/multiply-and-divide-numbers-in-excel).

Guided and independent modes use distinct dataset identities and starting values.
The concept quiz is separate from the worksheet score. In-memory task records
retain UUID, time, exact lesson/runtime/rubric/scenario/dataset references,
submitted formulas/inputs and criterion results. The latest ten of up to 100
session submissions are displayed; reaching the limit retains earlier results
and leaves calculation available. Reload/close clears this session. Existing
local reading state, central records and offline packs are not adopted or changed.
R4 durable persistence remains planned.

Each context has a separate F2 starter and solution XLSX workbook with Read me
and four exercise sheets. They use the guided dataset and the same cell
addresses, units, reference locks and calculated caches as the simulator.
Starters leave answer cells empty; solutions are behind a separate download.
Existing D2/F1 workbook APIs and outputs remain compatible. Files are not uploaded
or automatically assessed. See [workbook verification](WORKBOOKS.md#f2-reference-workbooks).

The central publication schema and released SUM runtime are unchanged. The public
central shell is refreshed because its shared curriculum dependency changed;
standalone Section 3 gains no service worker or private assigned capability.
Downloaded XLSX files can be used separately; real Excel open/save and physical
iPad acceptance remain to be observed. No hosted activation, permission change
or learner enrollment is included. F3 continues below.

## F3 business tables and entry checks

[Section 4](Section_4_Study.html) adds five version-1 lessons through
`personal-tables@1` and `table-foundations@1`. Japan–Philippines second-hand
trading is the default; all five professional contexts remain available. Each
lesson uses six fictional records with a stable item ID, description, status,
quantity, unit price, discount and planned shipping date. Guided and independent
tasks have distinct dataset identities and starting values.

| Lesson | Required task | What is assessed |
| --- | --- | --- |
| Number formats | Show whole quantities, JPY/PHP prices, one-decimal percentages and yyyy-mm-dd dates | Each column format independently; stored values remain unchanged |
| Create a table | Create `PracticeItems` over A1:G7 with headers and banded rows | Full table, requested name and banding independently |
| Sort complete records | Sort Quantity from smallest to largest and show every record | Selected sort, actual numeric order and complete visibility independently |
| Filter records | Show Ready items with Quantity at least 5 | Each condition and the actual visible set independently |
| Validate entries | Require whole quantities from 0 to 10000 and Ready/Reserved/Shipped status | Each enabled rule and existing values independently |

Every task also checks retention of the original six item identities. Independent
tasks separately check that every raw value remains attached to its original ID.
A display, sorting or filtering mistake does not remove unrelated criterion
credit. Resetting restores the task's original draft without adding or deleting
submitted session attempts. Quiz checks remain separate from independent passes.

The bounded table engine keeps typed records, row order, display formats and
filtered visibility separate. Formatting never converts currencies or replaces
numeric values with display strings. Percentages retain their fractional values;
dates retain numeric serials in the Excel 1900 system. Sorting moves all seven
fields together, compares numeric values numerically, keeps equal values stable
and leaves blanks last in either direction. It does not automatically sort again
after an edit.

Filters retain all records and use a snapshot of the last applied criteria.
Editing a record does not silently reapply its filter; use **Reapply current
filter**. **Clear filters** restores visibility in the current row order. Editing
uses the stable item ID, including after sorting or while a record is hidden.
The practice compares its preset status labels exactly.

Rules apply to direct quantity/status entry. An invalid new entry leaves both
the worksheet and the typed draft intact. Enabling a rule retains earlier invalid
values; **Check existing values** lists them for correction. The native workbook
uses whole-number and inline-list Stop validation. Native Excel alerts apply to
direct entry; copied or deleted values can bypass those alerts, and existing
values need a separate check. The page and workbook explain this behavior.

These behaviors follow the reviewed Microsoft guides for
[number formats](https://support.microsoft.com/en-us/excel/get-started/available-number-formats-in-excel),
[tables](https://support.microsoft.com/en-us/excel/get-started/create-and-format-tables),
[sorting](https://support.microsoft.com/en-us/excel/sort-data-in-a-range-or-table-in-excel),
[filters](https://support.microsoft.com/en-us/excel/get-started/filter-data-in-a-range-or-table-in-excel)
and [validation](https://support.microsoft.com/en-us/excel/more-on-data-validation).
The preview has fixed columns, six records, bounded numeric inputs, selected
formats and entry rules. It does not implement arbitrary Excel formulas, row
insertion/deletion, locale-specific text sorting or every table option.

Session evidence includes the exact lesson/runtime/rubric/scenario/dataset
references, the full typed worksheet state, criterion results, UUID and time.
The latest ten of at most 100 submissions are displayed, without pruning the
earlier in-memory submissions. Reloading or closing ends this session. R4's
durable-history implementation, the central 40-submission cap and existing saved
records remain unchanged.

The ten new F3 downloads contain Read me and five exercise sheets, with native
Excel table definitions, number formats, sort/filter metadata, hidden rows and
entry validation. Practice files leave each task to complete; solutions apply
the goal to the guided data. All six records remain in a filtered solution.
The 30 earlier D2/F1/F2 outputs retain their bytes. See
[F3 workbook verification](WORKBOOKS.md#f3-business-table-workbooks).

The existing homepage now links Section 4 from Learn, Practice and Workbooks,
with four available and three planned sections. The central shell is refreshed
for its changed shared core, while the assigned publication contract remains
SUM-only. F3 adds no personal service worker, storage migration, hosted change,
production activation or enrollment. Physical iPad and native Excel acceptance
remain pending. F4 — decisions, conditional formatting and lookups — follows.

## R5 — F3 table-name grading and boundary guidance

R5 is the bounded correction from the development review dated 27 November
2026 (Japan). PR #128 was still open when R5 started, with #132 already merged
into its F2 branch. A later check found combined #128 merged to main at
`f0f861887de26c4040ec8b4a451e08056bfbfa13`. R5 is based on that main, preserving
the existing UI integration and its browser-test syntax correction. R5 does
not perform a PR merge or start another curriculum module.

On an otherwise correct independent create-table task, `PracticeItems`,
`practiceitems`, `PRACTICEITEMS` and mixed-case equivalents earn 5/5.
`OtherItems` earns 4/5, losing only the name criterion. Incorrect banding and
changed original records retain their separate criteria. The submitted name's
spelling and all earlier session snapshots remain unchanged.

The practice accepts 1–32 ASCII characters: an English letter or underscore
first, then English letters, digits or underscores. Cell-reference-like names,
the single letters R/C, spaces and unsupported punctuation remain rejected.
The input, accessible guidance and rejection message now agree. Rejection keeps
the current worksheet, typed drafts and submitted results intact. This bounded
subset is narrower than native Excel's naming rules; it does not expand the
exercise into a complete Excel name parser.

The [version decision](CURRICULUM-ARCHITECTURE.md#r5--released-v1-compatibility-and-corrected-v2-practice)
preserves released F3 v1 and selects explicit lesson/runtime/rubric v2 references
for new personal practice. All five lessons expose the common table controls,
so each pins the corrected runtime/rubric pair. Earlier outcomes retain their
original references and grades. Workbooks explicitly use the v1 adapter and
retain their original bytes. There is no record migration, history rewrite,
persistence implementation or new central publication capability.
The shared-core dependency requires a regenerated public shell manifest; existing
private packs, saved records and installations are preserved.

Update #128's description to accurately record the combined F2/F3 merge, then
check CI on this R5 candidate against current main before any R5 integration.
Do not merge superseded #93 or old intermediate Excel branches. F4 remains a
separate phase.
Workbook context/units, Change example, return navigation, breadcrumbs and
mobile readability belong to the separate [UI work](UI-NAVIGATION.md); R5
does not repeat or extend it.

R4 remains planning only. Its implementation stays in six separate units:
contracts and recovery; personal persistence; central journal and reconciliation;
conflict comparison and stale-choice protection; append transport; and central
Admin Studio reporting. The central 40-submission cap and personal session-only
history remain. Physical iPad, native Excel and G0 acceptance remain pending;
no production sync, hosted database, authentication/permission or enrollment
change is included.

## F4A — IF and business decisions

After R5 #136 merged at `6676c73`, F4 is split into bounded review units: F4A
IF, F4B conditional formatting, F4C lookups, F4D native practice/solution
workbooks and final F4 integration. Section 5 begins with IF only. Guided and
independent tasks use separate fictional data in all five contexts, including
ready stock versus minimum shipment quantity, PHP quotations, mechanical
components, office supplies and reserved JPY funds versus estimated expenses.

The fixed B2:C4 practice uses required numeric inputs, two cell references,
a comparison and two quoted English text literals. Equality counts for >=.
The learner writes three IF formulas and checks each result; condition and
result criteria remain independent and independent work checks original inputs.
Blank or nonnumeric inputs and unsupported expressions are explicit errors;
no arbitrary formulas, nesting, chaining, or external references are supported.
Session-only evidence retains exact references; quiz and task checks are separate.
No XLSX export is added in F4A; existing 40 files stay on their current paths.

## F4B — conditional formatting

F4A #137 is merged at `bc2fb18`. The second Section 5 lesson teaches Home →
Conditional Formatting → Highlight Cells Rules → Less Than. Apply one numeric
rule to B2:B4, compare with the displayed target and select light red fill with
dark red text. All five contexts have distinct guided/independent data containing
below, above and equal values. Formatting is derived from current input values;
it never changes the stored numbers. A smaller range or different rule can earn
partial credit without a full pass. Invalid rule drafts leave the previous applied
rule intact; clear removes styling only. Invalid numeric inputs are explicitly
marked and prevent full credit. Submit grades the applied rule, not the unapplied
draft. The bounded simulator permits a single rule, selected contiguous ranges,
five comparisons, and three styles; it is not a general Excel rule manager.
F4A remains unchanged and session histories are separate per page. Native F4
workbooks are reserved for F4D; F4C lookups follows separately.

## F4C — exact lookup functions

Section 5 adds XLOOKUP and VLOOKUP exercises with distinct guided/independent
catalogs for all five contexts. Look up a code in E2 against the unsorted A2:A4
code list and return the associated numeric amount from C2:C4. XLOOKUP uses
exact matching by default (or explicit omitted fallback and match mode 0).
VLOOKUP requires FALSE/0 and counts columns from the first table column. A
missing code gives #N/A, a genuine zero amount stays zero, and duplicate codes
return the first matching row. The practice is intentionally limited to fixed
catalog ranges, case-insensitive ASCII codes and exact matching. Wildcards,
approximate matching, custom fallback values, arbitrary formulas and copying
are outside this practice. Original catalog values and query are separately
assessed in independent mode. Quiz checks, attempts and progress remain
session-only. IF and conditional formatting remain intact. Native F4 practice
and solution workbooks are reserved for F4D.

## F4D — native practice and solution workbooks

F4B #139 and F4C #140 are merged into main; F4D builds on main `89ac478`.
Section 5 now offers ten separate practice/solution files for the five contexts,
covering all four exercises in five sheets including Read me. Existing browser
practice, exact curriculum references and saved session evidence are unchanged.
The native formulas, cached results and conditional rule use the guided datasets.
See [workbook details](WORKBOOKS.md#f4-decision-conditional-formatting-and-lookup-workbooks).
F4D does not start F5, persistent history, central publication or hosted activation.
Native Excel and physical iPad acceptance remain separate.

## F5A — conditional summaries

After F4D #141 merged at `5a1b5bf`, Section 6 begins with SUMIF, SUMIFS and COUNTIF. A six-record fictional register keeps item labels, statuses, destination/group and numeric amounts in A2:D7; F2/F3 are the criteria and G2 the result. All five contexts retain distinct guided/independent data for all three lessons. SUMIF adds matching amounts; SUMIFS requires both conditions; COUNTIF counts records, including a matching zero-amount record. The default context is Japan–Philippines trading. The bounded parser supports equal-length contiguous ranges, exact case-insensitive text criteria, F2/F3 references or supported quoted literals, and optional reference locks. No wildcards, comparison criteria, arbitrary expressions or multiple-condition variants beyond the two SUMIFS pairs. Required numeric amounts are checked for sums; COUNTIF does not read amounts. No matches return zero. The rubric checks function, required ranges, criterion-cell pairing, applicable sum range, calculated result and independent original values separately. Session-only history and quizzes remain separate. F5B PivotTables, F5C charts/business reports and F5D native workbooks follow in separate PRs. Existing 50 workbook exports and central SUM publication are unchanged.

## F5B — PivotTable foundations

F5A #143 merged at `20f0e77`. The second Section 6 page introduces three bounded PivotTable tasks: sum amounts by group, count records by group and status, and filter grouped amounts to Ready. It deliberately reuses the exact F5A SUMIF guided/independent version-1 source registers across the three tasks, with new F5B dataset identities. All five contexts remain available. Source records, editable field layout, and the last captured source snapshot are separate. Apply Layout reads the source only on first creation; later layout changes use the existing cache. Refresh captures valid current source for the already-applied layout; pending selector changes still require Apply Layout. A failed refresh retains the previous layout and snapshot. Invalid layouts or sources retain the last valid view; stale data is clearly marked. Empty intersections are blank, totals include zero amounts and Count of Record counts nonblank record labels. The bounded simulation offers Group/Status axes, sum Amount/count Record, and a Status filter when Status is not on an axis. It does not create native PivotTables or offer arbitrary ranges, multiple value fields, subtotals or other Excel options. Independent grading separately checks fields, filter, complete output, fresh source and unchanged original records. Session-only history and quizzes remain separate. F5C charts/reports and F5D workbook exports follow independently.

## F5C — charts and business reporting

F5B #144 and its mobile feedback follow-up #149 are merged. Three exact version-1 personal tasks use the same pinned six-row register: column chart of group amounts, horizontal bar chart of record counts by status, and a Ready-only grouped amount report. Five contexts and separate guided/independent modes retain 30 distinct dataset identities. Build / refresh reads current source and applies settings atomically; invalid input retains the last valid chart. A dirty source or changed settings is visible. The chart uses a zero baseline with signed values and a separate category-number-keyed table of exact labels and values. The report states the measure, units, scope, number of included records and total. Learners choose the highest category, a tie or no matching records. Independent grading checks applied settings, full chart data, current source, report conclusion and unchanged starting records. Session-only history and concept checks are separate. This is not the native Excel chart editor; F5D native workbooks remain separate.


### F5D-1 — conditional-summary native practice files

After Correction 2 (#154), add the separate versioned SUMIF, SUMIFS and COUNTIF
practice/solution exports for all five guided contexts. See
[workbook details](WORKBOOKS.md#f5d-1-conditional-summary-workbooks).
Preserve prior downloads, lesson/runtime/rubric versions, independent history,
assigned publication and offline packs. Native PivotTables (F5D-2), native
charts/reports (F5D-3) and integration/native Excel acceptance (F5D-4) remain
separate. No hosted changes or enrollment; G0 remains pending.

### F5D-2 — native PivotTable practice files

After F5D-1 (#156), add separate practice and solution workbooks using exact
F5B guided v1 material. The starters contain source records and a blank report
area. Solutions have real PivotTable parts, caches, group sums, status counts
and a Ready-only report filter. See [workbook details](WORKBOOKS.md#f5d-2-native-pivottable-workbooks).
Preserve the 60 earlier downloads, simulator behavior and lesson/version contracts.
F5D-3 native chart/report files and F5D-4 integration/native acceptance remain
separate. No production sync, hosted database, auth or enrollment changes.

### F5D-3 — native charts and business-report practice files

After F5D-2 (#158), add the versioned chart/report practice and solution files
using the exact guided F5C v1 sources. Solutions link native column/horizontal
bar charts to bounded summary formulas, with explicit scope, units, total,
included count and conclusion. Starters omit formulas and charts. See
[workbook details](WORKBOOKS.md#f5d-3-native-charts-and-business-report-workbooks).
Preserve all 70 earlier workbook outputs, existing lessons, learner records,
assigned publication and offline packs. F5D-4 integration/native acceptance
remains separate; G0 remains pending.
