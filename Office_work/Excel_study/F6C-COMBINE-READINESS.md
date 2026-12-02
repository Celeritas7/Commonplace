# F6C — Merge and append

Development base: `79ac41d0466b0d6713a334b54ca1b73387ddbd9a`, after
[F6B #234](https://github.com/Celeritas7/Commonplace/pull/234) merged.

## Delivered scope

Section 7 now has a **Merge and append** companion following the import and
transformation lessons. The standalone Excel Study app has seven sections and
thirteen lesson pages.

| Lesson | Source and result behavior |
| --- | --- |
| Append imported tables | Three left records and three right records become six rows aligned by exact column names. Reordered headings, absent fields, empty text and repeated records remain visible. |
| Left outer merge | Six left records and five reference records produce eight rows. All left records remain; duplicate key matches expand, and unmatched left records receive null right-hand values. |
| Inner merge | The same merge decision keeps six matching pairs. Two unmatched left records are omitted; duplicate matches remain expanded. |

All three lessons include guided and independent examples in the five established
professional contexts: 30 exact exercise identities. The four workspace views are
Study, Practice, Quiz and Files. Each source has its own text editor, delimiter
choice, Import action, preview and freshness status. Combine is a separate action
after both current sources have been imported.

The result includes a readable source-row trace. Merge diagnostics distinguish
four matched left records from six matching pairs, show two unmatched left records
and one unmatched reference record, and identify two left records with multiple
matches. This makes row multiplication visible before a learner trusts a result.

## Combination rules

Append aligns exact header names rather than column positions. The output schema
uses the left headers followed by previously absent right headers; the source-order
control changes row order. Missing columns generate null, while a present empty
field remains empty text. All source records, including duplicate records, remain.

Merge uses one exact text-key pair. Header names may differ: the canonical task
pairs `Code` with `ReferenceCode`. Matching is case-sensitive and whitespace is
significant; empty text matches empty text. All source values are Text in this
practice, including identifying codes. Native Power Query requires compatible
key types, so its type choices must also be checked when reproducing the exercise.

All matching right-hand records are expanded in their source order. Left outer
and inner are the two supported join kinds. Selected right columns use the
`Right.` prefix; a conflicting left header produces an error. There is no implicit
first-match choice, deduplication, trimming, type conversion or fuzzy matching.

Each input retains the F6A limits: 64 KiB UTF-8, 100 data rows, 20 columns and
1,000 Unicode code points per cell. The output is limited to 200 rows, 40 columns
and 256 KiB of header and non-null cell text. A rejected result never replaces the
last valid result. Nothing is silently truncated.

This bounded browser practice does not run native Power Query or M. Composite
keys, other join kinds and aggregation are outside this lesson. Saved queries and
refresh belong to F6D; output export/integration belongs to F6E.

## State, assessment and files

Source, delimiter or configuration edits mark earlier results stale. Combining a
stale source requires a new import. Import and combination errors preserve both
successful source previews and the last result. Reimporting retains applicable
column selections and clears choices whose columns no longer exist. Loading or
resetting an example restores its sources and clears current work.

The four assessment criteria are `source-records`, `operation`, `settings` and
`fresh-result`. Grading reparses both current sources, validates the current
configuration and recomputes the full result, including trace and diagnostics.
Reference tasks and downloads are reconstructed from exact canonical identities.
Caller-modified goals, forged result counts or edited source records cannot earn
a complete original-sample grade.

The concept quiz stays separate from practice submissions. History is bounded
to 100 session submissions, with the latest ten displayed; independent progress
is tracked per lesson across its five examples. Source, previews and history stay
in the current page and are not uploaded or persisted by the new modules.

Files provides separate left/right CSV downloads for the active fictional sample.
User edits never replace those downloaded sources. No transformed output or new
XLSX release is exported in this phase. All 90 existing XLSX releases retain their
identities and exact bytes.

## Exact contracts and offline compatibility

| Contract | Version |
| --- | --- |
| `append-imported-tables` | 1 |
| `merge-left-outer` | 1 |
| `merge-inner-matches` | 1 |
| `personal-data-combine` runtime | 1 |
| `data-combine-foundations` rubric | 1 |
| Standalone complete-pack manifest | 4 |

Previous lesson/runtime/capability references remain unchanged. Central
publication retains its reviewed scope. The shared assigned-learning shell is
regenerated solely because it pins the shared curriculum core.

Manifest v4 requires the existing F6A/F6B dependency closures and the four new
Combine assets. Complete v1 O4, v2 F6A and v3 F6B packs remain readable under their
original requirements; earlier versions cannot claim the new page. Cache names,
complete-pack promotion, waiting-worker activation and open-document revision
pins retain their established behavior.

The upgrade suite uses exact historical O4, F6A and F6B worker/pack fixtures. The
new F6B delta is based on verified earlier fixtures and pins the actual v3 pack
`f88fbe5c1a8fee28564e5925062977ff36efe3dece14962aaf5ced386441d300`.
Every reconstructed historical asset is size/hash checked before serving. All
historical interruptions pause before new Combine assets can be reused, so the
corruption test must fetch and reject the deliberately invalid controller bytes.
Fixture details are in [tests/fixtures/README.md](tests/fixtures/README.md).

## Verification

The following local checks passed on the implementation developed from the base
above. The pull request records CI for its exact final candidate separately.

| Check | Result |
| --- | --- |
| Full platform Node/PGlite suite | 863 passed, including 17 new F6C tests |
| All Excel engine/workbook Node tests | 161 passed, included in the full suite |
| New F6C browser cases | 8 passed, including all 15 independent lesson/context combinations |
| Homepage, launcher, adjacent lesson path and 13-page workspace matrix | 22 passed; five viewport sizes |
| O1 offline foundations | 37 PASS groups, including all 13 lesson pages |
| O2 offline download controls | 14 PASS groups |
| O3 complete cold-offline learning/workbooks | 77 PASS groups; all 13 interactive pages; 188 online/offline downloads matching 90 unique XLSX release pins |
| O4 historical/synthetic updates | 24 PASS groups, including exact O4, F6A and F6B upgrades |
| Sign-in regressions | 12 PASS groups |
| Generated offline inventories | Both freshness checks passed |
| Independent review | No actionable finding in the scoped engine, adapter, UI and compatibility review |

The five offline suites total **164 PASS groups**. The new six-group combination
suite runs after a cold offline reopen, alongside all released lessons and
workbook generators. It exercises alignment, null versus empty text, repeated
records, both join kinds, all-match expansion, trace and diagnostics, stale/error
preservation, bounded joins, separate quiz/progress, both canonical CSV downloads
after source edits, and a real launcher return followed by a new session.

The tested standalone pack contains **70 files / 1,296,920 bytes**, revision
`69e4a3622fc42a2b15d33d513a3bc4a15997f7c718c99c3219207b61acbd9c49`.
The shared assigned-learning shell is `46adaf0779efac87` (45 files / 378,134 bytes).

The independent review reran all 17 F6C engine tests and used an isolated Chromium
session to verify clearing a renamed key or removed expansion, retaining valid
choices, preserving the last result through an invalid recipe, restoring a full
grade, and producing a current zero-row inner result from a header-only reference
source. No uncaught page errors were observed. Primary controls meet 44-pixel
target checks; all thirteen pages fit the responsive viewport matrix, including
320 pixels, with wide tables scrolling inside their own regions.

These checks do not replace native Excel or physical-device acceptance.

## Acceptance still pending

A1–A4 native Excel and O4 physical iPad acceptance remain **NOT TESTED**. No new
device result has been supplied. See [F5D acceptance](F5D-ACCEPTANCE.md) and
[O4 device acceptance](O4-DEVICE-ACCEPTANCE.md).

For F6C device review, use the actual Excel Study app and continue from Clean and
transform to Merge and append. Import both fictional sources, check append's
missing cells and duplicate rows, then compare left outer and inner merges.
Inspect repeated matches and source-row trace, try a stale source, and download
both CSV samples. Save the complete offline pack, disable the network, close and
reopen the same Safari or Home Screen context, and repeat. Record app revision,
device, OS/browser and launch context. Native Power Query reproduction is a
separate observation using a supported Excel version.

R4 durable records, G/H assignments/reporting, hosted activation, accounts and
backend permissions remain separate work.

## Primary teaching references

- Microsoft: [Append queries](https://learn.microsoft.com/en-us/power-query/append-queries)
  — alignment by column names, missing fields and source order.
- Microsoft: [Merge queries overview](https://learn.microsoft.com/en-us/power-query/merge-queries-overview)
  — selecting left/right sources, matching keys and expanding related rows.
- Microsoft: [Left outer join](https://learn.microsoft.com/en-us/power-query/merge-queries-left-outer)
  — retaining left records and showing null when no reference matches.
- Microsoft: [Inner join](https://learn.microsoft.com/en-us/power-query/merge-queries-inner)
  — retaining matching rows from both tables.
