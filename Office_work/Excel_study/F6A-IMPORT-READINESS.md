# F6A — Data import and preview

Development checkpoint: **2026-12-01 (Japan)**. Base main:
`be5b4651341152bc7fdfd109825be7c31c1f0a91`, after O4 #226 merged. Before
publication, the change was rebased onto main
`4a8b7e958d24103ce7d47465f9db129579650bf9`; its intervening G0 changes
do not alter the Excel app or its shared dependencies.

## Delivered scope

Section 7 introduces one versioned lesson, `preview-delimited-data@1`, in the
standalone Excel Study app. Its four workspace views are Study, Practice, Quiz
and Files. The launcher now offers seven sections and eleven lesson pages.

| Area | Behavior |
| --- | --- |
| Professional contexts | Office supplies; Japan–Philippines trade; customer quotations in PHP; engineering assemblies; office expenses in JPY |
| Practice | Guided comma sample and independent semicolon sample per context; six records and four columns each |
| Source | Editable text or a locally selected UTF-8 CSV/TSV/TXT file; 64 KiB maximum |
| Settings | Comma, semicolon or tab; explicit first-row header selection |
| Preview | All values remain text; leading zeros, spaces, numeric-looking values and Unicode are preserved |
| CSV grammar | Quoted separators and line breaks, doubled quotes, CRLF/LF/CR record endings, leading BOM |
| Validation | Up to 100 data rows, 20 columns and 1,000 Unicode code points per cell; no silent truncation |
| Feedback | Four criteria: delimiter, headers, fresh preview, original source records |
| Files | Canonical fictional CSV samples; the existing 90 released XLSX files retain their release bytes |
| State | Source, previews and practice attempts stay in the current page; concept quiz remains separate |

Preview is an explicit action. Editing source or settings marks the last preview
stale. Invalid data retains the last valid preview and explains the error. A late
file read cannot overwrite an edit or a newer file, reset, mode or loaded example.
Previewed strings are rendered as text; formula-looking content is not evaluated.
Importing one's own file is exploration and cannot pass the original sample's
source-record criterion. The CSV download always contains the selected fictional
sample, even after a user loads or edits different source text.

This is bounded browser practice for import decisions. It does not run native
Power Query or M. Cleaning, type conversion and transformation steps belong to
F6B; merge/append to F6C; query refresh to F6D; query export/integration to F6E.
Native Excel and physical iPad acceptance remain separate.

## Offline compatibility

`offline-assets.json` now uses manifest version 2. The builder and worker require
`Section_7_Study.html`, `excel-import-foundations.js`, `excel-import-page.js` and
`excel-import.css`, plus the shared curriculum, scenarios, formula syntax and
curriculum stylesheet, including their hashes. A version-2 inventory missing
any of these eight lesson/runtime entries is rejected.

The worker still accepts complete version-1 six-section packs under the prior
requirements. Version 1 cannot advertise Section 7 without the new contract.
An incomplete or invalid update does not replace a complete pack. Existing cache
names, revision-pinned open documents, reading data and unrelated caches are
preserved. Waiting workers activate through the existing close/reopen flow.
The ready message describes the verified saved lessons without assuming that a
legacy pack contains seven sections.

The upgrade regression uses a hermetic snapshot of O4 main
`865da4b6a996395842ef9777468d7d36a576655a`: its actual service worker and 58-file
pack, revision
`938bfa0a51004952cd88c74828d1635930a2d907703793e2033b4acc8b6d304b`.
Fixture provenance and integrity are recorded beside the test fixture. This is
a browser upgrade regression; it does not substitute for a physical iPad test.

## Verification

The following local checks passed on the implementation developed from the base
above. The final candidate's CI is recorded separately in its pull request.

| Check | Result |
| --- | --- |
| Full platform Node/PGlite suite | 820 passed, including 15 new import-engine tests |
| New Section 7 browser tests | 6 passed |
| Existing homepage / responsive browser checks | 10 passed |
| Expanded launcher / complete lesson path / all 11 workspaces at five viewports | 20 passed |
| Existing standalone guided / assessment / scenarios / workbooks | 15 / 27 / 90 / 121 checks passed |
| O1 offline foundations | 33 checks passed, including all 11 lesson pages |
| O2 download controls | 14 groups passed |
| O3 complete cold-offline learning and workbook run | All 11 interactive pages; six F6A groups; 188 online/offline XLSX downloads matching 90 unique release pins |
| O4 updates | 12 groups passed: exact prior-release upgrade plus eight existing update groups |
| Sign-in regressions | 12 groups passed |
| Generated inventories | Both freshness checks passed |

The tested standalone version-2 pack contains **62 files / 1,139,084 bytes**,
revision `c650902527884960b5fdcfc0afedc149f0af7485d4f23be9039c308fedac3773`.
The shared assigned-learning shell is `ae900f8925ee7fa3`.

An independent review reproduced two issues before publication: missing standard
footer navigation and missing shared Section 7 dependencies in version-2 worker
validation. Both were corrected. The final omission checks cover every required
Section 7 entry, and the browser navigation test passes. Review identified no
remaining finding within its scoped parser, grading, privacy and compatibility
checks.

The first candidate CI run exposed a test-navigation race after the final F6A
return through the launcher. Empty history/progress text was already present in
the initial HTML, so the harness could navigate away before the new lesson's
scripts finished loading. All lesson interactions and workbook hashes passed,
but the final request audit correctly recorded the aborted script requests. The
harness now waits for document load and the initialized Practice tab before
continuing. The request-failure audit remains unchanged.

The broader browser gate also found four historical launcher assertions that
still expected six sections. Those exact inventories now include Section 7 and
its Practice/Files links. The complete cross-lesson workspace matrix covers all
eleven pages, including the Files tab and offline source-draft retention. A next
link from Section 6 charts completes the adjacent-lesson path into Section 7.

Coverage includes:

- Pure engine tests for grammar, bounds, text preservation, exact references,
  immutable metadata, all five contexts and stale/mutated grading snapshots.
- Browser checks using actual controls for navigation, preview, settings,
  independent grading, separate quiz, downloads, local-file errors and read races.
- Keyboard operation, at least 44-pixel primary targets and no page overflow at
  phone/tablet/desktop widths; table scrolling remains inside its own region.
- Cold offline reopen with the server stopped, including real Section 7 controls
  and CSV downloads, alongside the ten existing lesson pages.
- Previous-release upgrade, incomplete/corrupt update retention, open-document
  revision coherence and existing sign-in regressions.
- Existing workbook release hash pins, standalone suites, shared curriculum and
  central publication boundaries; both generated offline manifests checked.

## Acceptance still pending

No native Microsoft Excel or physical iPad result has been supplied for A1–A4
or the O4 device checklist. Those checks remain **NOT TESTED**. Automated browser
results and workbook structure/hash checks are not native Excel acceptance.
See [F5D acceptance](F5D-ACCEPTANCE.md) and
[O4 device acceptance](O4-DEVICE-ACCEPTANCE.md).

For F6A device review, open Section 7 in the actual Excel Study app, preview both
sample delimiters, select a local UTF-8 file, confirm leading-zero codes remain
visible, and download a fictional CSV sample. Then download the complete pack,
disable network access, close and reopen the same Safari or Home Screen context,
and repeat the practice. Record device, OS/browser, launch context and app revision.
Keep native Power Query import observations distinct from browser practice.

R4 durable learning records and G/H assignment/reporting remain separate work.
This change does not activate hosted services, alter accounts or expand central
publication beyond its reviewed SUM/explanation contract.

## Primary teaching references

- Microsoft: [Text/CSV connector](https://learn.microsoft.com/power-query/connectors/text-csv)
  — delimiter, encoding, quoted line breaks and data type detection choices.
- Microsoft: [Import or export text files](https://support.microsoft.com/en-us/excel/get-started/import-or-export-text-txt-or-csv-files)
  — Excel's From Text/CSV preview and Load/Transform Data entry points.
- Microsoft: [Add or change data types](https://support.microsoft.com/en-us/excel/add-or-change-data-types-power-query)
  — automatic header/type detection and its controls.

The browser lesson deliberately preserves all text. Actual Power Query can infer
types, so learners should review its settings and resulting values before loading.
