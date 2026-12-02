# F6E — Query output export and integration

Base: merged F6D PR #242, `4f50d53827cd44031b857b6e92d0076f47dba8a3`. Standalone development candidate; not a production activation.

## Delivered scope

- Existing Section 7 Query workspace, Files tab: explicit current successful XLSX output and a separate export practice. No additional lesson URL. Existing four fictional source-download buttons remain unchanged.
- Ten versioned examples: five professional contexts in both modes, reusing F6D exact source and recipe identities.
- `export-query-output@1`, runtime `personal-query-output@1`, rubric `query-output-foundations@1`. Three criteria: revised canonical output, current export request, and static-versus-live concept. Export history and independent progress are separate from the F6D grade, session-only, bounded to 100 submissions with no deletion.
- A new download is possible only with a current successful result, matching saved/draft instructions and valid source; the engine recomputes the output rather than trusting supplied rows or counts. Failed refresh preserves the previous successful display but blocks export. A subsequent edit or refresh invalidates export evidence.
- XLSX contains two sheets, Query result and Read me. Header and selected rows only, no trace column or complete original register. Text (including leading zeros and formula-looking strings) remains inline text, numeric types remain numeric, missing numbers are blank cells, empty text is an inline empty string; native Excel may normalize empty text when saving. Formula-like input never generates spreadsheet formulas. Invalid XML text is rejected, not silently stripped. The package contains no macros, query connection, external links, or formula cells. Query settings in Read me explain how to open the data in Excel and create a table/report. The file is static; refresh in the browser and export again.
- The browser records a requested download, not evidence of native Excel opening or saving. Actual file bytes are tested via automated ZIP/XML checks.

## Offline compatibility

Manifest **v6**, **75 files**, **1,341,962 bytes**, revision `f7d205ba90c6026176e22ded905f1a293c3565b7465892f8be6caafaab7a4b34`. New exporter and existing workbook packaging are required for v6; historical v1–v5 manifests remain readable. The exact merged v5 fixture is verified against original manifest bytes and hashes; historical interrupted, corrupted and cold-reopen tests cover v1–v5. Existing cache names, commit pins and workbook release fixtures are preserved. All previous 90 XLSX releases and F6D source sample contracts are unchanged.

## Evidence and limits

Isolated JavaScript smoke validation covered ten canonical typed ZIP packages and stale state blocking. Added standalone Node/XML and browser tests, offline actual download checks and expanded historical update tests. Full GitHub CI must be verified on the exact PR head. Native Excel A1–A4 and physical iPad O4 remain **NOT TESTED** until actual device evidence. No persistent records, authentication/authorization, hosted data changes, native Power Query/M or activation. EA-3 remains a separate track; its protected asset review must include the merged F6D/F6E revisions before any corresponding protected release. Integrated Power Query review follows F6E.
