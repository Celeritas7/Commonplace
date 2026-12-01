# F6B — Cleaning, data types and transformations

Development base: `afbe5db3b10a979dbb9dcde0a67d733f3f7e710d`, after
[F6A #231](https://github.com/Celeritas7/Commonplace/pull/231) merged.
Before publication, the change was rebased onto main
`865e32fa8cce42f4f7d9c56ea8d1229affd72a86`; the intervening G0 reconciliation
does not alter the Excel app or its shared dependencies.

## Delivered scope

`Section_7_Transform.html` extends Section 7 with three versioned lessons:
clean imported text, assign explicit types, and shape an imported table. The
standalone Excel Study app now has seven sections and twelve lesson pages.

| Area | Behavior |
| --- | --- |
| Examples | The five existing professional contexts, guided and independent for each lesson: 30 exact exercise identities |
| Source | Comma/semicolon/tab text with explicit first-row headers, using the unchanged F6A import parser |
| Cleaning | Trim selected fields; remove a row only when every field is empty after selected trimming |
| Types | Explicit Text, Whole number or Decimal number per source column; no type inference |
| Missing numbers | An empty numeric field becomes null; a zero remains zero |
| Shaping | Exact, case-sensitive text filter followed by selected columns in their original order in the UI |
| Trace | Original table alongside typed result, with original logical source row numbers |
| Feedback | Original source records, cleaning, explicit types, shape and a fresh recomputed result |
| Files | Canonical fictional input CSV; all 90 released XLSX files retain their exact bytes |
| State | Source, transformations, quiz answers and bounded practice history stay in the current page |

Each sample has five columns and seven imported data rows: six meaningful records
plus a whitespace-only row. Code values have leading zeroes; descriptions and
groups have padding; numeric samples include both missing values and a separate
zero record. The cleaning and type lessons produce six records in five columns.
The shaping lesson selects one group and three columns, producing three records.

Import source and Apply transformations are separate actions. Source/delimiter
edits require a new import before Apply. Recipe edits mark a previous result
stale. Errors preserve the last valid import and result. Reimporting keeps choices
for matching column names; loading/resetting an example clears current work.
Submissions compare the displayed snapshot with the current source, settings and
recipe. Editing one's own data cannot earn the original-sample criterion, and
downloads always contain the selected fictional source.

## Numeric and operation boundaries

The fixed order is **trim → remove wholly blank rows → convert types → filter →
keep columns**. All retained source values are converted before rows or columns
can be filtered out. An invalid amount therefore remains an error even if its row
would not match the filter or its column would be removed.

Numeric input uses signed digits and an optional decimal point for Decimal
number. Whole number rejects fractions rather than rounding them. Grouping
separators, currency symbols, exponent notation, partial numeric strings and
untrimmed whitespace are rejected. Accepted values must be finite, within the
safe numeric range and no more than 15 significant digits; a decimal-identity
comparison rejects precision loss and underflow. Blank numeric fields become
null. They are displayed as **blank (null)**, distinct from zero and empty text.
Codes remain Text in every assessed task.

This is bounded browser practice. It does not run native Power Query or M, save a
query, merge/append sources, refresh a query or export transformed output. Native
Power Query offers additional types and locale choices. F6C covers combining
sources, F6D repeatable queries/refresh, and F6E export/integration.

## Exact contracts and compatibility

| Contract | Version |
| --- | --- |
| `clean-imported-text` | 1 |
| `convert-imported-types` | 1 |
| `shape-imported-table` | 1 |
| `personal-data-transforms` runtime | 1 |
| `data-transform-foundations` rubric | 1 |
| Standalone complete-pack manifest | 3 |

The runtime validates the entire source snapshot by reparsing its original text
through `personal-data-import@1`. It returns detached data. The adapter reconstructs
reference exercises from exact lesson/scenario/dataset/mode identities, and the
rubric uses registered goals. Forged counts, records, results or caller-supplied
goal changes cannot make a submission fresh or change the reference task.

Version 3 requires the complete F6A dependency closure and the Transform HTML,
adapter, controller and stylesheet. Version-1 O4 and version-2 F6A packs remain
readable under their original contracts. Older manifest versions cannot claim
the new Transform page. Cache names, complete-pack promotion, waiting-worker
activation and document revision pins retain their existing behavior.

Historical upgrade fixtures contain the actual O4 release and a compact F6A
delta against it. The F6A delta identifies main `afbe5db…` and manifest revision
`c650902527884960b5fdcfc0afedc149f0af7485d4f23be9039c308fedac3773`;
all reconstructed file bytes and worker hashes are verified. Browser upgrade
tests exercise both old releases, failed/corrupt updates, preserved old documents
and cold opening of the new lesson. Fixture provenance is documented in
[tests/fixtures/README.md](tests/fixtures/README.md).

## Verification

The following local checks passed on the implementation developed from the base
above. The pull request records CI for its exact final candidate separately.

| Check | Result |
| --- | --- |
| Full platform Node/PGlite suite | 840 passed, including 15 new F6B tests |
| All Excel engine/workbook Node tests | 144 passed, included in the full suite |
| New F6B browser cases | 6 passed, including all 15 independent lesson/context combinations |
| Expanded homepage, launcher, adjacent lesson path and 12-page workspace matrix | 22 passed; five viewport sizes |
| O1 offline foundations | 35 PASS groups, including all 12 lesson pages |
| O2 offline download controls | 14 PASS groups |
| O3 complete cold-offline learning/workbooks | 71 PASS groups; all 12 interactive pages; 188 online/offline downloads matching 90 unique XLSX release pins |
| O4 historical/synthetic updates | 19 PASS groups, including exact O4 and F6A upgrades |
| Sign-in regressions | 12 PASS groups |
| Generated offline inventories | Both freshness checks passed |
| Independent review | No blocking finding in the scoped engine, adapter, UI and compatibility review |

The five offline suites total **151 PASS groups**. They use actual controls,
stop the source server before cold reopen, and retain the existing request-failure
audit. The new source, recipe, conversion-error and canonical CSV cases run offline
alongside the released lessons and workbook generators.

The tested standalone pack contains **66 files / 1,215,105 bytes**, revision
`f88fbe5c1a8fee28564e5925062977ff36efe3dece14962aaf5ced386441d300`.
The shared assigned-learning shell is `d1e7cd914533437d`.

The independent review reran all 30 F6A/F6B engine tests and used Chromium to
check prototype-looking headers, markup-like values, rejecting removal of every
column, clearing a filter when its column becomes numeric, and a 1,000-character
header at a 320-pixel viewport. No uncaught page errors were observed. Primary
controls and workspace tabs meet the 44-pixel target checks; tables scroll within
their own regions and all twelve pages fit the responsive viewport matrix.

The initial new browser harness used the old F6A amount instead of F6B's fractional
sample amount, making two intended edits no-ops. Its CSV comparison also omitted
the textarea's standard line-ending normalization. Both test assumptions were
corrected, then all six cases passed. Historical upgrade assertions now use the
actual ready-message wording of each verified release. No production behavior was
changed to satisfy those test assumptions.

The first candidate's full CI passed 843 Node/PGlite tests and 357 of 358 browser
tests. The remaining homepage test still expected the former Section 7 launcher
title. It now checks the current title, both F6B destinations and the remaining
planned work, and both homepage tests pass locally. The final-head CI result is
recorded in the pull request. This correction changes test expectations and this
readiness note only; the tested runtime and offline pack bytes are unchanged.

## Acceptance still pending

A1–A4 native Excel and O4 physical iPad checks remain **NOT TESTED**. No native
Excel or physical iPad result has been supplied. Browser tests, file structure
checks and release hashes do not replace these checks. See
[F5D acceptance](F5D-ACCEPTANCE.md) and
[O4 device acceptance](O4-DEVICE-ACCEPTANCE.md).

For F6B device review, open the actual Excel Study app and continue from the
Section 7 import lesson to Clean and transform. Complete a clean/type/shape
example, confirm leading-zero codes and null-versus-zero behavior, and try an
invalid amount. Download the complete pack, disable network access, close/reopen
the same Safari or Home Screen context, and repeat. Record the app revision,
device, OS/browser and launch context. Record native Power Query observations
separately using a supported Excel version and the fictional CSV sample.

R4 durable records and G/H assignment/reporting remain separate. This phase does
not change hosted configuration, accounts, backend policies or the reviewed
central publication contract.

## Primary teaching references

- Microsoft: [Text.Trim](https://learn.microsoft.com/en-us/powerquery-m/text-trim)
  — removing leading and trailing characters from text.
- Microsoft: [Data types in Power Query](https://learn.microsoft.com/en-us/power-query/data-types)
  — explicit types and locale-dependent conversion.
- Microsoft: [Dealing with errors](https://learn.microsoft.com/en-us/power-query/dealing-with-errors)
  — inspect conversion errors and their underlying values.
- Microsoft: [Filter by values](https://learn.microsoft.com/en-us/power-query/filter-values)
  and [Choose or remove columns](https://learn.microsoft.com/en-us/power-query/choose-remove-columns)
  — shaping rows and columns deliberately.
