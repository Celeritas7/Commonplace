# Excel R3 — shared curriculum and version contract

R3 follows merged R2 (PR #120). Its purpose is to make the existing personal and
assigned learning paths consume the same reviewed lesson definitions, evaluator
and assessment logic before F2 expands the curriculum. It preserves their
different UI and record formats. The [R4 learning-records plan](LEARNING-RECORDS-PLAN.md)
defines durable history, progress and conflict comparison without implementing
storage changes. G/H owns broader central publication and reporting integration.

## Shared core and adapters

`excel-curriculum.js` is a pure classic-script core for the existing personal
pages. `curriculum.mjs` imports that same implementation for module-based central
consumers. The core has no DOM, account, network, storage or scenario lookup. Its
lesson definitions are plain data; imported content cannot install callbacks,
formula interpreters or other executable implementations.

| Consumer | Shared behavior | Adapter responsibility |
| --- | --- | --- |
| `excel-formula-foundations.js` | Five F1 lesson definitions, formula evaluation, requested-function/calculation/input grading | Resolve the selected fictional scenario, prepare existing guided/independent values, retain the F1 public API |
| `excel-reference-foundations.js` | Four F2 lesson definitions, reference translation, arithmetic evaluation and stable per-cell grading | Resolve separate fictional F2 datasets and units, preserve all five context identities and supply worksheet layout |
| `excel-table-foundations.js` | Five F3 lessons, typed table operations, display formats and outcome-based grading | Resolve six-record fictional datasets, currency and guided/independent starting state across the same five contexts |
| `excel-assessment.js` | Declarative formula, numeric, style and grouped criterion checks | Read worksheet evidence, retain criterion/skill IDs, bounded response snapshots, session records and UI |
| `calculation-history.mjs` | Current central SUM calculation and guided/revision/formatting/clipboard rubrics | Preserve legacy evaluation, validate stored history, append bounded attempts and distinguish recorded/current outcomes |
| `platform/content/excel-contract.mjs` | Exact lesson/capability/runtime metadata and worksheet cells/formula | Validate the authorized wire bundle and consume only its supplied dataset |
| `platform/content/render.mjs` | Central review-preview calculation | Render imported text safely and keep the preview ephemeral |
| `platform/prompts/generator.mjs` | Reviewed central capability/formula metadata | Generate draft-only material guidance in central Admin Studio |

Guided Ribbon event sequencing and simulator editing controls retain their current
responsibilities. The D2/F1 workbook writer continues to use its existing adapter
API, filenames and answer separation. The shared core contains bounded engines
for reviewed B2:B4 aggregate functions, F2 reference exercises and F3 typed tables;
it is not an arbitrary spreadsheet evaluator.

Central material validation also imports this core in the isolated server
package. The package builder admits exactly `curriculum.mjs`,
`excel-curriculum.js` and `formula-syntax.js` outside `platform/`. It preserves
their source bytes and repository-relative layout under
`supabase/functions/_shared/platform/` and `_shared/Office_work/`, keeping all
local imports inside the functions mount. Other Office pages/controllers are not
included. This is packaging preparation, with no hosted function deployment.

## Exact references and release status

F1, F2, F3 v1 and assigned SUM are released on main. F3 PR #132 first merged
into the F2 branch; the combined PR #128 then merged into main during R5 work.
R5 therefore adds explicit v2 table references while preserving released v1.
See the R5 decision below for the checked heads and compatibility boundary.

Lesson, runtime and rubric references have exactly `{ id, version }`. Resolution
requires an explicit supported version; missing, unknown, future and mismatched
references fail. Capability IDs include their wire version and resolve exactly.
There is no implicit latest-version or default-SUM fallback.

| Reference kind | Available exact entries | Meaning |
| --- | --- | --- |
| Lesson | `sum@1`, `average@1`, `count@1`, `min@1`, `max@1`; four F2 lessons; five F3 lessons at both `@1` and `@2` | Content/quiz plus worksheet, capability, runtime and rubric references |
| Capability | `explanation.text.v1`; five `excel.<function>.b2-b4.v1` entries; four `excel.references.<lesson-id>.v1` and five `excel.tables.<lesson-id>.v1` entries below; `excel.tables.create-table.v2` | Reviewed operation and fixed worksheet shape; catalog presence is not publication permission |
| Runtime | `personal-formulas@1`, `assigned-sum@1`, `personal-references@1`, `personal-tables@1` and `@2` | Pinned capability set, ordered lesson references, evaluator and input policy |
| Rubric | `formula-foundations@1`, `worksheet-criteria@1`, `assigned-practice@1`, `reference-foundations@1`, `table-foundations@1` and `@2` | Versioned assessment implementation and applicable evidence/template |

Resolved metadata is deeply frozen. Catalog lists are detached copies. A
runtime-specific lesson list follows that runtime's exact references; F1 uses
this list, so registering a future catalog entry cannot silently expand F1.
Every runtime capability list is explicit and pinned for the same reason.

The published central material already has its own lesson/concept/scenario/
dataset versions. An internal `sum@1` reference does not replace any of those
published identities. Likewise, R2's attempt `evaluation_version: 2` is a saved
outcome-validation version, not a new lesson or material version.

## Evaluation and grading policies

| Runtime | Supported evaluation / operations | Numeric policy |
| --- | --- | --- |
| `personal-formulas@1` | SUM, AVERAGE, COUNT, MIN, MAX on the reviewed B2:B4 rectangle | Three numeric-or-blank input strings. Blanks are ignored; all-blank AVERAGE reports `#DIV/0!` |
| `assigned-sum@1` | SUM on the same rectangle | All three input strings must be valid numbers |
| `personal-references@1` | Two A1 references within A1:F12 joined by `*` or `/` | Bounded numeric strings; referenced blanks are zero; text and zero denominators produce errors |
| `personal-tables@1` / `@2` | Selected formats, table creation, whole-row sorting, status/quantity filtering and entry rules on six records; v1 retains 31-character table names, v2 permits 32 | Typed numbers or null; raw input uses the existing numeric parser; quantities can be negative/decimal before the explicit whole-number rule is enabled |

The two aggregate runtimes use R2's strict token parser, decimal/scientific numeric rules and existing
15-significant-digit result conversion. The shared evaluator preserves the
intentional blank-policy difference. It does not substitute a personal scenario
when assigned data is missing or invalid.

Rubrics share formula-equivalence and numeric-evidence checks while preserving
each task's criteria. F1 checks the function required by the pinned lesson,
whether the entered formula calculates, and unchanged independent inputs. A
caller-modified derived formula cannot change the requested lesson's function.
Central modes retain their original four/five criteria, including separate style
and clipboard evidence. Section 1 retains its exact `results`/response shape;
F1 and central retain `criteria`/`maxScore`. Scores remain client self-assessment.

## Central publication and administration

The central material schema and server validator still accept the reviewed
`explanation.text.v1` / `excel.sum.b2-b4.v1` publication contract. The adapter binds
that capability to `sum@1` and `assigned-sum@1`, with one `sum-column` activity and
three text/number rows. `EXCEL_ASSIGNED_CAPABILITIES` names that supported set;
`EXCEL_PHASE_A_CAPABILITIES` remains a compatibility alias to the same array.

The new prepared-model `curriculumRef` and `runtimeRef` fields are internal. They
are never added to an authorized bundle, material bytes or stored learner state.
Personal AVERAGE/COUNT/MIN/MAX support therefore does not permit central assignment
of those worksheet activities. The same restriction applies to F2's reference
lessons and F3's table lessons. G/H must review the corresponding publication
schema, server validation, UI, authorization and offline contracts together.

Permissions, profiles, personalized assignments and reporting remain in Commonplace
Admin Studio. Its prompt describes current bounded SUM, formatting and clipboard
controls accurately while still producing inert material drafts for review.

## Extending the curriculum

1. Add a stable lesson/capability ID or a new version for changed semantics. Keep
   released definitions and engine behavior available to their existing references.
2. Implement and test the reviewed evaluator/rubric behavior. Reject unsupported
   references and expressions; do not accept executable functions from lesson data.
3. Create a new runtime version when changing its lesson/capability set or input
   policy. Pin exact lesson versions and update the intended adapter explicitly.
   A catalog addition alone must not change an existing learning path.
4. For central publication, review every contract layer in G/H. Registering a
   personal capability does not authorize a schema change, migration or deployment.
5. Verify outcomes across professional contexts, old/new records, canonical
   material bytes, progress identity, offline reopen, retry and backup. Regenerate
   the public shell for dependency changes; preserve existing private packs.

Future examples prioritize Japan–Philippines second-hand trading: inventory,
quotations, customer follow-ups, fictional JPY/PHP conversion, shipping, costs and
profitability. The existing mechanical-engineering and other contexts remain
available. F2 adds reference/copy behavior only through its own reviewed module;
R2's fixed-cell formula canonicalization must not be used as copy semantics.

## Preservation and verification

There is no storage migration, new account system, history pruning or changed
40-submission limit in R3. Unversioned attempts keep the frozen legacy evaluator;
version-2 attempts keep their existing outcomes. Assignment, material, lesson,
scenario, dataset and activity identity remain unchanged. Existing notes,
bookmarks, pending operations, conflict alternatives, signed private packs and
backups stay on the existing owned path.

`platform/tests/excel-curriculum.test.mjs` checks exact references, runtime scope,
immutability, shared adapter outcomes, explicit blank policies and literal saved
history compatibility. It pins canonical material bytes and a legacy progress
key. `platform/tests/browser/excel-curriculum-shared.spec.mjs` checks actual
personal/central consumers and cold offline retention of work and pack bytes.
Existing R1/R2, workbook, content-contract and account/sync regressions remain.

Physical iPad acceptance, hosted recovery and central G0 remain pending. R3 does
not activate production synchronization, modify hosted databases/authentication/
permissions or enroll a learner.

The R4 plan keeps these released references distinct from journal schemas,
legacy evaluation markers and curriculum-plan versions. Future record adapters
must preserve unknown historical rubric provenance and establish stable criterion
IDs before emitting durable grades. New curriculum definitions alone cannot
authorize storage migration, central publication or reporting access.

## F2 — exact reference lessons and copy behavior

F2 adds four version-1 lessons under the new `personal-references@1` runtime and
`reference-foundations@1` rubric. It does not add lessons to either released
aggregate runtime or change an existing lesson/rubric definition.

| Lesson | Capability | Source and destinations |
| --- | --- | --- |
| `relative-line-totals@1` | `excel.references.relative-line-totals.v1` | D3 to D4/D5, using `=B3*C3` |
| `absolute-rate@1` | `excel.references.absolute-rate.v1` | C3 to C4/C5, using `=B3*$F$2` |
| `mixed-quotation@1` | `excel.references.mixed-quotation.v1` | C3 to D3/C4/D4, using `=$B3*C$2` |
| `relative-unit-cost@1` | `excel.references.relative-unit-cost.v1` | D3 to D4/D5, using `=B3/C3` |

The core exposes pure parse, copy, evaluate and grade operations with explicit
runtime/rubric references. Copying translates the learner's actual expression,
preserving each row/column lock independently. The page computes every destination
before changing any destination input, so one out-of-range reference cannot cause
a partial copy. The bounded grammar accepts two contiguous A1 references joined
by multiplication or division, with ordinary spaces or line endings at expression
boundaries. Split tokens, unsupported operators and references outside A1:F12 are
rejected. References to formula cells are outside this practice. Supported numeric
inputs and the 15-significant-digit result conversion follow the existing numeric
rules; missing/blank referenced cells are zero and a zero denominator is an error.

Each answer cell has separate stable `reference-pattern:<address>` and
`valid-calculation:<address>` criteria. Independent tasks also have
`original-inputs`. Pattern grading uses the registered lesson, destination and
exact locks, while calculation grading uses the entered expression and current
inputs. Equivalent multiplication operand order is accepted; reversed division
is a different operation. An invalid source does not erase credit for a correct
destination. Correct arithmetic alone does not satisfy a requested lock pattern.

The F2 adapter supplies separate guided/independent dataset IDs and version 1
for each of the five existing professional contexts. Section 3 keeps exact
lesson, runtime, rubric, scenario and dataset references with its session-only
attempt snapshots. Independent progress uses the complete independent dataset
identity; quiz feedback is a separate learning signal. These are not durable
journal entries, centrally assigned materials or an R4 storage migration.

Regression coverage lives in `excel-references-engine.test.mjs`,
`excel-reference-workbooks.test.mjs` and `browser/excel-references.spec.mjs` under
`platform/tests/`. Existing curriculum tests continue to pin F1 scope, central
material bytes, progress identity and legacy outcomes. The central public shell
is regenerated for the updated shared core; private packs and personal storage
behavior remain unchanged.

## F3 — typed records and table operations

The five version-1 lessons `number-formats`, `create-table`, `sort-records`,
`filter-records` and `validate-entry` each have the exact capability
`excel.tables.<lesson-id>.v1`. They belong to `personal-tables@1` and
`table-foundations@1`. The released aggregate and reference runtimes retain
their earlier lists and behavior.

The core exposes `createTableState`, `applyTableAction`, `tableView`,
`inspectTableValidation`, `formatTableValue` and `gradeTables`, with explicit
runtime/rubric references. It accepts exactly six complete typed records with
unique stable item IDs. Numeric columns contain numbers or null; planned dates
contain whole Excel 1900 serials from 61 through 2958465. There is no executable
content, formula evaluation or callback in a table lesson definition.

The schema-version-1 worksheet state contains separate records, a complete
permutation of row IDs, display formats, table metadata, the last sort,
filter criteria, the last applied visible IDs and enabled entry rules. Every
action returns detached state. Unsupported actions, versions, columns, malformed
or sparse arrays, incomplete row order and invalid new entries fail without
mutating the input. Names and item IDs require a complete token match.

Formatting changes metadata only. Sorting changes order only and keeps equal
values stable, with blanks last. Filtering updates a visible-ID snapshot and
never removes a record or changes its order. Editing by item ID retains the
last filter snapshot until explicit reapplication. Clearing filters restores
all rows in their current order. Enabling validation does not rewrite or
silently repair existing invalid values; inspection and direct-entry checks are
separate operations.

Stable criterion IDs distinguish requested settings, actual sorted/visible
outcomes, existing-value validity, retained `record-identities` and independent
`original-records`. The registered lesson's goals remain authoritative when
caller-derived metadata is altered. Raw values are compared by item ID, not by
screen position. F3 uses exact preset status labels; general locale-specific
text collation and arbitrary validation expressions are outside this runtime.

The adapter supplies separate `f3-<scenario>-<lesson>-<mode>@1` dataset identities
and current currency. Section 4 records the complete submitted worksheet and
exact curriculum references in memory. This worksheet schema is not a new
central progress, backup or journal schema. It cannot establish central
publication permission or durable account history.

`excel-tables-engine.test.mjs`, `excel-table-workbooks.test.mjs` and
`browser/excel-tables.spec.mjs` exercise transformations, grading, native export
and actual controls. Existing F1/F2, R1/R2/R3 and central contract tests remain.
The generated public shell changes only for its shared core bytes. Server
packaging retains the same three-file curriculum allowlist and no deployment.

### R5 — released v1 compatibility and corrected v2 practice

The development review is dated 27 November 2026 (Japan). At R5's first check,
main was `b115ccf9b7e580f35f84d8a0cfd0113cee5851bb` and combined F2/F3 PR #128
was open at `a88ab60ffe13f5274007836c496c1f9bd7ff92ae`. During this work, #128
merged into main at `f0f861887de26c4040ec8b4a451e08056bfbfa13`, with head
`640398d8a5a2c0884f1aa343007a63b48592ed94`. R5 is based on that merged main.
The pre-release-v1 option in the review no longer applies. **Released F3 v1 is
preserved, and new personal practice explicitly selects v2.**

`personal-tables@2` pins all five table lessons at version 2 and the new
`excel.tables.create-table.v2` capability. The other four capability definitions
remain v1. Both runtimes use the same bounded table implementation family;
the v2 runtime and create-table capability explicitly declare the 32-character
name policy. `table-foundations@2` supplies the corrected name comparison.
All five lessons need v2 references because each exposes the same table controls
and uses that exact runtime/rubric pair. Lesson content, stable criterion IDs,
dataset identities/version 1 and worksheet schema version 1 remain unchanged.

`personal-tables@1`, `table-foundations@1`, all five v1 lessons and their
capabilities retain their metadata and behavior, including the original
31-character limit, rejection message and case-sensitive score. Mixed
lesson/rubric versions and unknown versions fail explicitly. Calling the newer
rubric never rewrites a result previously recorded under v1.

Only the v2 `table-name` criterion compares names without letter case. The learner's
original spelling remains in worksheet state and submitted snapshots. Names
use a bounded ASCII subset: 1–32 characters, an English letter or underscore
first, then English letters, digits or underscores. Full-token matching and
rejection of cell-reference-like names and the single letters R/C remain.
Periods, backslashes and non-ASCII letters are outside this practice subset.
The HTML limit, accessible guidance and rejection message use the same 32-character
maximum. This is an exercise limit; native Excel supports broader forms and
up to 255 characters, with case-insensitive names, as described in Microsoft's
[table-naming rules](https://support.microsoft.com/en-us/excel/rename-an-excel-table).

The personal adapter selects v2 for new sessions. Its explicit `forVersion(1)`
adapter keeps workbook generation pinned to released lessons and their original
data-version labels, so all 40 D2/F1/F2/F3 files retain their bytes. Submitted
records keep the exact lesson/runtime/rubric references used at submission.
No existing snapshot is regraded or migrated, and no missing history is invented.
Independent criteria, original rows, F1/F2/assigned behavior, private packs and
backup contracts retain their existing semantics. Regenerate the public shell
manifest for the changed shared core. Core/browser regressions cover both
versions, equivalent spellings, partial credit, length boundaries, atomic
rejection and retained evidence; workbook hashes pin the published files.

## F4A — IF decision practice

The new `if-minimum-target@1` lesson, `excel.decisions.if-minimum-target.v1`
capability, `personal-decisions@1` runtime and `decision-foundations@1` rubric
are exact personal-only entries. The pure shared evaluator checks a bounded
IF grammar: B2:C4 cell references (optional locks, no copying), six comparison
operators, and two quoted ASCII text literals up to 24 characters. Input cells
must be numeric under the existing bounded numeric policy. No eval, arbitrary
formula parsing or executable content. The rubric checks the registered goal
per output: required minimum condition including equality, correct text branches
and actual result, plus independent original inputs. It does not trust a caller's
derived formula or change any released reference. The central SUM publication
contract and staged package allowlist remain unchanged. F4B/F4C/F4D follow in
separate PRs; no new record storage, production sync or permission changes.

## F4B — numeric conditional formatting

`highlight-below-target@1`, `excel.conditional.highlight-below-target.v1`,
`personal-conditional-formatting@1` and `conditional-foundations@1` are new exact
personal references. The existing IF runtime and every earlier reference remain
pinned. A pure validator returns detached rule data (range, operator, normalized
numeric threshold, style), or rejects without modifying the existing rule. The
view derives highlighted and invalid cell addresses from numeric inputs, never
from user-supplied style evidence. The rubric checks range, strict comparison,
threshold, style, matching addresses and independent original inputs separately.
The lesson goal is registered; the numeric target and baseline come from the
selected fictional dataset. No central publication change, new storage, schema,
workbook exporter or production activation. Refresh only the existing public
shell shared-core dependency. F4C/F4D follow separately.

## F4C — exact catalog lookup

`xlookup-exact@1` and `vlookup-exact@1` use explicit `personal-lookups@1`,
`lookup-foundations@1` and separate `excel.lookup.<lesson-id>.v1` capabilities.
The pure parser supports fixed contiguous catalog ranges, exact matching and
optional cell-reference locks (no copying), with XLOOKUP default exact/explicit
`,,0` and VLOOKUP FALSE/0. Evaluation uses full-token text-code matching without
case sensitivity, first matching row, numeric amount or supported text return,
and explicit #N/A for a missing code. Numeric zero is not an error. Separate
criteria check the function, key cell, search range, return range, actual
numeric result and independent original data. The registered lesson goal is
not taken from caller-derived metadata. Earlier exact references and shared
central SUM publication are unchanged. Refresh the existing public shell for
its shared-core dependency; no storage, permissions or native export changes.

## F4D — version-pinned workbook export

The public workbook writer explicitly checks the exact F4A/F4B/F4C lesson,
runtime, rubric, scenario and guided dataset version-1 references before generating
a file. It does not implicitly adopt a later personal runtime. F4 uses a separate
formula/address allowlist and native worksheet serialization (string formula
caches for IF, numeric caches for lookups, native conditional formatting).
Earlier workbook writer paths and hash tests are retained. The shared curriculum
core, central SUM publication, record contracts, public shell dependency manifest
and private packs are unchanged by this export-only extension. No record migration.

## F5A — conditional summary foundations

`sumif-status@1`, `sumifs-status-group@1` and `countif-status@1` pin `personal-conditional-summaries@1`, `conditional-summary-foundations@1` and exact `excel.summary.<lesson-id>.v1` capabilities. The pure parser/evaluator supports fixed B/C text ranges, D numeric sum ranges, aligned lengths, exact text comparison without case sensitivity and F2/F3 criteria. Literal criteria calculate but do not satisfy the requested cell-reference criterion. SUMIFS permits either pair order; no matches return zero; COUNTIF does not require numeric amount values. Results and matching cell addresses are derived, not supplied by content. Grading uses registered goals and checks independent original inputs. F5A changes no earlier exact definitions, persistence, workbook exporter or central publication. Refresh only the public-shell shared core. F5B/C/D follow separately.

## F5B — bounded PivotTable practice

The three pivot lesson references pin `personal-pivots@1`, `pivot-foundations@1` and exact `excel.pivot.<lesson-id>.v1` capabilities. The pure shared core validates an exact six-row A2:D7 source, captures detached canonical numeric values, validates the field layout, and derives pivot cells/totals from the captured source. The adapter explicitly pins the reviewed F5A source reference and versions, without changing its public contract. Grouping is case-insensitive and preserves first spelling; deterministic categories are sorted by normalized text. Status uses preset exact labels. Report filters exclude records from the result, not the source. Empty intersections are null, zero counts/amounts remain numeric when applicable. The rubric distinguishes layout settings, full displayed output and current-source freshness; invalid current input cannot be graded as fresh. No native PivotTable export, central publication, storage, permission or hosted changes. Refresh only the existing public-shell core dependency.

## F5C — charts and reporting

The three chart lessons pin `personal-charts@1`, `chart-foundations@1` and `excel.chart.<lesson-id>.v1`. Source capture and row-only aggregation explicitly reuse `personal-pivots@1`; prior lesson and workbook contracts stay unchanged. Config validates chart type, category, measure and filter. Derived chart data includes exact category values, total, included record indices, zero-baseline axis positions and highest-category/tie/no-data conclusion. The rubric uses the registered goal and current validated source, not caller-supplied goal or output. Invalid build retains the prior snapshot; source and unapplied settings are distinguished. Session-only attempts record exact references, source snapshot/current cells, chart config and conclusion. No changes to central publication, permissions, persistence or hosted configuration. F5D native workbook export follows separately.


## F6A — data import and preview

The exact lesson `preview-delimited-data@1` uses
`excel.import.preview-delimited-data.v1`, `personal-data-import@1` and
`data-import-foundations@1`. Previous runtime and capability sets stay pinned;
central SUM publication does not inherit this personal lesson.

`previewDelimitedData` in the pure curriculum core parses comma-, semicolon- or
tab-delimited text with explicit boolean first-row headers. It returns a detached
snapshot containing the exact source, settings, columns, rows, counts and UTF-8
byte length. It supports quoted separators, quoted line breaks and doubled quotes,
removes a leading BOM for parsing, and preserves every cell as text. It does not
trim values, infer types, evaluate expressions, mutate source text or use storage.
Bounds are 65,536 UTF-8 bytes, 100 data rows, 20 columns and 1,000 Unicode code
points per cell. Invalid quoting, nonrectangular rows, unsupported control
characters, invalid Unicode and blank/duplicate exact header names fail explicitly.
A final line ending does not create a phantom record. Headerless data uses generated
column labels and keeps the first row as data.

`excel-import-foundations.js` resolves the existing five scenario identities and
generates separate guided comma and independent semicolon samples. Each sample has
six records in four columns, leading-zero codes and quoted descriptions. Grading
and CSV sample downloads reconstruct the canonical exercise from its exact lesson,
scenario, mode and dataset identity. Caller-supplied source or goal edits cannot
change the reference sample. The rubric derives a current preview afresh and
checks the submitted snapshot rather than trusting its counts or values. Its four
criteria are `delimiter`, `headers`, `fresh-preview` and `source-records`.

`excel-import-page.js` owns Study/Practice/Quiz/Files navigation and session-only
state. Editing source or settings marks a previous preview stale; errors preserve
the prior preview. File reads are bounded UTF-8 with asynchronous cancellation
by revision, so an earlier read cannot overwrite a newer edit, file, reset, mode
or loaded context. Imported values use text nodes. The Files view downloads only
canonical fictional samples. User files are never uploaded or persisted by this
module. Native Power Query/M, transformation steps, query refresh, query workbook
export and durable progress are outside F6A.

The standalone offline inventory is version 2 for the seven-section pack. Its
worker still validates version 1 using the prior six-section requirements. New
version-2 packs must include Section 7 and all three new companion assets; merely
changing a manifest version cannot bypass that dependency check. Existing cache
names, complete-pack promotion and document revision pins remain compatible.
[F6A readiness](F6A-IMPORT-READINESS.md) records the prior-release upgrade proof and
its limits. The public assigned-learning shell manifest is regenerated because it
also pins the shared curriculum core; its publication scope is unchanged.

## F6B — cleaning, types and transformations

Three new exact lessons, `clean-imported-text@1`, `convert-imported-types@1` and
`shape-imported-table@1`, pin `personal-data-transforms@1` and
`data-transform-foundations@1`. Their capability IDs are
`excel.transform.clean-text.v1`, `excel.transform.convert-types.v1` and
`excel.transform.shape-table.v1`. Earlier lesson, runtime and capability sets
remain unchanged; central publication does not inherit the new personal lessons.

The pure `transformImportedData` operation reparses the complete source snapshot
with `personal-data-import@1`, requiring first-row headers, and checks every
derived field against that import. It validates an exact configuration containing
selected trim columns, a blank-row flag, one explicit type for every column, an
optional exact text filter and an ordered list of kept columns. It rejects unknown
columns, duplicate choices, unsupported types and malformed configurations.

Operations always run in this order: trim selected cells; remove wholly blank
rows; convert all retained source columns; filter exact text values; keep/reorder
columns. Conversion precedes filtering and projection so a rejected value cannot
be silently hidden. Text remains text. Whole and decimal numbers use explicit
signed-digit/decimal-point syntax with no grouping separators, exponent notation,
locale inference, truncation or rounding. Empty numeric strings become null;
whitespace must first be trimmed. Finite values must stay within the safe numeric
range and 15 significant digits, with a decimal-identity check for underflow or
precision loss. Errors name the original logical table row and column.

The detached result contains the validated input and canonical configuration,
output columns/types, typed rows, counts and original source-row numbers. Source
row 1 denotes the header; a quoted line break is part of its field. Neither source
nor previous result is mutated. `gradeTransform` reconstructs a current result
and checks exact freshness alongside the registered cleaning/type/shape goals and
original sample records. Its stable criterion IDs are `source-records`, `cleaning`,
`types`, `shape` and `fresh-result`.

The adapter reconstructs each of 30 exercise identities from the exact lesson,
version-1 scenario, mode and dataset reference. The five contexts each have a
guided comma sample and a distinct independent semicolon sample. Each contains
six real records and one whitespace-only row, padded text, leading-zero codes,
missing numeric values and a separate zero record. Grading and CSV downloads use
that canonical reconstruction rather than caller-modified source or goal fields.

`Section_7_Transform.html` and its controller provide Study, Practice, Quiz and
Files views. Import and Apply are explicit actions. Editing source or delimiter
requires a fresh import before applying a recipe; editing a recipe makes the
result stale. Valid reimports preserve choices for columns with matching names;
new columns start as untrimmed Text and are kept. Load/reset restores the selected
sample and clears current previews. All imported content uses text nodes. Session
history is bounded to 100 submissions, the latest ten are shown, and independent
progress is scoped to the exact lesson/context. Files downloads only canonical
fictional CSV sources. Source text, results and history are not persisted.

The standalone pack now uses manifest version 3, requiring the F6A dependency
closure plus the Transform page, adapter, controller and stylesheet. Versions 1
and 2 retain their historical requirements and cannot claim the Transform page.
Exact O4 and F6A worker/pack fixtures prove both upgrade paths, while the existing
synthetic update cases retain corruption, interruption and document-pin coverage.
See [F6B readiness](F6B-TRANSFORM-READINESS.md) for verification and pending native
acceptance. Merge/append, saved query refresh and output export remain F6C–F6E.

## F6C — merge and append

`append-imported-tables@1`, `merge-left-outer@1` and `merge-inner-matches@1` pin
`personal-data-combine@1` and `data-combine-foundations@1`. Their capabilities are
`excel.combine.append.v1`, `excel.combine.left-outer.v1` and
`excel.combine.inner.v1`. Every earlier runtime, rubric and capability set remains
unchanged; the central publication contract does not inherit these personal lessons.

`combineImportedData` takes two exact F6A import snapshots and a tagged configuration.
It reparses both original sources and compares every derived field before using
them. First-row headers are required and values remain text. Append accepts only
an explicit source-row order. Merge accepts only a left/inner join kind, one left
key, one right key and at least one selected right-hand column. Unknown fields,
duplicate expansion choices and invalid references fail before a result is returned.

Append uses exact header names to align values. Output columns follow the left
source order, then previously absent right-source headers. Row order follows the
chosen left-first/right-first setting. Absent fields become null; present empty
strings and duplicate rows are retained. The runtime does not infer types or
deduplicate records.

Merge uses exact, case-sensitive text equality, including whitespace and empty
text. Identifying codes keep their leading zeros. A map of right-side keys retains
every matching source-row index, and each left record expands all those matches
in right-source order. Left outer merges also retain unmatched left records with
null expansion values; inner merges omit those left records. Right columns use a
`Right.` prefix. A collision with an existing left column is rejected explicitly.
Composite keys, fuzzy matching, other join kinds and aggregation are outside this
bounded runtime.

Both operations return detached inputs, canonical settings, output columns/rows,
counts and original row provenance. Merge diagnostics distinguish matched left
records from matching pairs and identify unmatched sources and left records with
multiple matches. Output is limited to 200 rows, 40 columns and 262,144 UTF-8 bytes
of headers plus non-null cell text. Source limits remain the unchanged F6A limits.
Limits and collision errors preserve input snapshots and the caller's previous
result; no partial result or silent truncation is returned.

`gradeCombine` uses registered goals and recomputes the complete current result,
including provenance and diagnostics. Its four criterion IDs are `source-records`,
`operation`, `settings` and `fresh-result`. The adapter reconstructs each canonical
exercise from exact lesson/scenario/dataset/mode identities. Caller-supplied sources,
goals or result counts cannot change the reference task. The adapter supplies 30
exercise identities across the existing five contexts and both practice modes;
its two CSV downloads always reconstruct the selected fictional source.

The page provides separate left/right Import actions and an explicit Combine
action. Source/delimiter edits invalidate that capture; configuration edits invalidate
the result. Errors keep previous previews visible. Reimports preserve applicable
column choices and clear choices whose columns disappear. Load/reset clears current
previews, configuration and quiz answers while retaining bounded session history.
Values and headers use text nodes, with empty text distinguished from generated
null. Independent progress remains scoped to each exact lesson and context.

Manifest version 4 requires the F6A/F6B closures plus `Section_7_Combine.html`,
`excel-combine-foundations.js`, `excel-combine-page.js` and `excel-combine.css`.
Versions 1–3 retain their original requirements and cannot advertise the Combine
page. Exact O4, F6A and F6B worker/pack fixtures exercise all three upgrade paths,
in addition to the existing synthetic interruption/corruption and revision-pin
cases. See [F6C readiness](F6C-COMBINE-READINESS.md). Repeatable queries/refresh and
output export remain F6D/F6E; native Excel and physical iPad acceptance are separate.


## F6D — repeatable queries and refresh

The standalone version-1 query adapter pins the F6A import and F6B transform runtime references and uses the exact existing F6B shape sample to build ten distinct version-1 F6D examples. It does not change the central shared curriculum registry or published capabilities; query definitions are deliberately session-only and separate from assignments. The bounded recipe contains import delimiter/header settings and fixed ordered trim, blank-row, type, filter and kept-column steps. The expected five exact field names may be reordered; missing/extra headers fail. Original and last successful snapshots are immutable. Save/replace or refresh calculates fully before committing success; failed runs preserve the last successful result and expose stale/error state. Grading reconstructs the canonical original and revised results and checks actual failed refresh evidence. No arbitrary M, persistent learning records or output export. Manifest v5 requires the import, transform, combine and new query asset closures, with exact historical v1–v4 update tests. Central EA-3 protected delivery must include the new dependency closure before a learner release.


## F6E — typed query output and integration

The standalone `personal-query-output@1` adapter validates the current F6D state, recomputes the saved recipe and matching draft using the complete current source, and verifies the exact successful result before packaging. The output contract is a static XLSX snapshot: a Query result worksheet with precisely the selected headers and rows, and a Read me worksheet with bounded recipe metadata, counts and integration instructions. Text is inline-string XML, with SpreadsheetML escapes and carriage returns protected; numeric cells use numeric values and nulls become blank cells. Formula-like text does not become a formula. Invalid XML text is rejected explicitly. Existing workbook packaging is reused without altering any previous generators. No source trace column, original input register, learner/account metadata, external links, native query connections, or automatic export. Separate F6E practice evidence matches the currently successful snapshot object and is invalidated by subsequent refresh or edits. Earlier grading remains unchanged. Offline manifest v6 requires the export and existing workbook-packaging scripts, accepts complete historical versions 1–5, and rejects the new dependency in an earlier manifest. Protected EA delivery must review the new manifest and bytes independently; no access changes are made here. Native Excel and iPad acceptance remain separate.


## Integrated F6 review

[Integrated review](F6-INTEGRATED-REVIEW.md) retains the F6A–F6E runtime/rubric identities, exact source samples, all earlier workbook releases and manifest v6 closure. The cross-stage matrix verifies shared import behavior, the F6B-shaped/F6D-original relationship and F6E export of the exact revised current snapshot. The ten canonical sample-output byte pins are separate from arbitrary edited exports and the earlier ninety workbook releases. Guidance-only HTML fixes produce a same-format content revision; exact prior F6E fixture and upgrade test preserve old complete data and pinned open documents. The protected source inventory is repinned to the reviewed bytes with unchanged gateway and authorization rules. Native/device acceptance is still separate.
