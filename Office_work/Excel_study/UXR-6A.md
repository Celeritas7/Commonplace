# UXR-6A — Section 6 conditional-summary workspace

Baseline `60638c89b0bde821fa20e32b40172f603ef5bbe8` includes merged UXR-5C PR #209 and concurrent G0 PR #208.
PR #209's exact final head passed 761 Node and 307 browser tests, including all
nine UXR-5C cases, isolated Supabase and all seven applicable GitHub checks.
Vercel reported the daily deployment quota. [Foundation evidence](https://github.com/Celeritas7/Commonplace/actions/runs/46433075036/job/141897688535).
The concurrent five G0 paths are unrelated to this phase and are preserved.
Post-merge main checks were running at initial inspection.

## Bounded changes

- Study (default), Practice, Quiz and Workbooks, preserving the mounted
  six-row register, F2/F3 criteria, G2 formula, selectors, quiz and history.
  Existing practice, workbook and field fragments remain, with keyboard
  and browser-history navigation and native anchor fallback.
- Explain SUMIF, SUMIFS (sum range first) and COUNTIF (including zero-amount
  matches) separately. Retain the guided-only task hint and criterion note.
  Provide scrollable register, formula bar and Preview/Submit/Reset actions.
- Reveal the existing result or assessment status after explicit commands.
  Preserve actual matched positions, including shifted ranges, zero with
  matches vs zero with no matches, COUNTIF ignoring amounts, clear-on-edit
  behavior, independent grading and immutable session history.
  Explicit reset feedback is the only summary controller change.
- The F5D1 workbook controller and release pins are unchanged. Preserve all
  original tests; only adapt direct navigation to the new views.
- Nine new browser cases cover five viewport sizes, legacy and keyboard
  navigation, all three independent datasets, exact matched cells and
  results, errors and reset, loaded offline continuity and both pinned
  F5D1 downloads, and native fallback. The existing all-ten F5D1 offline
  byte-pin regression remains unchanged.

JP–PH guided results by selected lesson: SUMIF 4200 JPY, SUMIFS 1801 JPY,
COUNTIF 3 records. Independent results: 4204 JPY, 1803 JPY, 3 records.
The independent SUMIF matched cells are B3/D3, B6/D6, B7/D7;
SUMIFS uses B2/C2/D2 and B5/C5/D5; COUNTIF uses B4, B5, B7.

Exact-head CI and manual merge required. No PivotTable, chart, shared style,
curriculum engine, workbook release, G0, hosted data, permission, PC or
infrastructure changes. Physical-device, actual screen-reader, native
Excel, hosted visual and cold-start offline acceptance remain separate.
Next UXR-6B (PivotTables) only after verified manual merge.
