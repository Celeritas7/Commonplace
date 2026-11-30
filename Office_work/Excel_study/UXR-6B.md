# UXR-6B — Section 6 PivotTable workspace

Baseline `b7251b0723651521659e91d1003544f53bcc2d9e` after verified manual merge of UXR-6A PR #210.
Its identical tree passed 766 Node and 316 browser tests, including all
nine UXR-6A cases, isolated Supabase and seven applicable GitHub checks.
Vercel reported its deployment quota. [Foundation evidence](https://github.com/Celeritas7/Commonplace/actions/runs/46435389278/job/141905885980).
Post-merge main checks were running at initial inspection.

## Scope

- Study (default), Practice, Quiz and Workbooks preserve one mounted
  six-row register, field selectors, applied layout, snapshot, quiz and
  session history. Preserve old practice/field/workbook anchors and native
  fallback, keyboard and browser-history navigation.
- Teach source → field layout → summary; distinguish Sum and Count,
  blank intersections and zero, Apply versus Refresh. Responsive source
  and result sheets, field editor, explicit draft/applied/source state,
  and Excel-style commands. Preserve the existing original phone Apply
  feedback, field validation and invalid-layout retention.
- Reveal original command status regions after explicit actions without
  creating duplicate announcements or recomputing. Explicit reset
  acknowledgement and the bounded Clear focus recovery below are the only
  controller changes.
- Retain the engine, source/fixture identity, calculation, stale snapshot
  and pending field semantics, grade rules and session history. Existing
  F5B and F5D2 browser tests retain assertions with view navigation added.
  Original ten-file F5D2 offline workbook regression unchanged.
- Nine new browser cases cover five viewport sizes, legacy anchors and
  keyboard/history, missing/invalid layouts, cached source retention,
  valid refresh, grading, clear/reset, loaded offline state and both
  pinned F5D2 downloads, and native anchor fallback.

JP–PH guided group total 9200 JPY, cross-tab count 6, Ready total 4200 JPY.
Independent source reuses the original F5A SUMIF independent register for
all three pivot lessons: group total 9210 JPY, cross-tab count 6, Ready
total 2504 JPY (1602 Manila + 902 Cebu). Separate mode fixtures are pinned
in new browser tests. The selected lesson is independent of the applied
field layout; do not grade the draft.

Exact-head CI and manual merge required. No chart changes, shared style,
curriculum engine, workbook generation, release pins, G0, production data,
permission, PC or infrastructure work. Physical device, native Excel,
actual screen reader, hosted visual and cold-start offline remain separate.
Next UXR-6C charts/reporting only after verified manual merge.

## Initial CI and Clear focus correction

Initial head `4a9145ce763278b08dda1d57b33841da20f67c36` passed 766/766 Node tests and 324/325 browser
tests, including eight of nine UXR-6B cases, all existing tests, isolated
Supabase and the other six GitHub checks. Vercel daily deployment quota
remains separate. [Initial failure evidence](https://github.com/Celeritas7/Commonplace/actions/runs/46437621483/job/141913746039).
The sole failing new assertion expected #f5b-clear to remain focused after
Clear; the log proves that the existing controller disables Clear at that
point. A disabled button cannot serve as a keyboard focus destination.
Recover focus onto Apply layout only when Clear owned focus immediately
before clearing, preserving pointer/touch behavior when it did not.
Do not enable Clear/Refresh after a clear, steal unrelated focus, alter
layout/snapshot rules, or duplicate command feedback. Revise the new test
to require Apply focus, both disabled controls, visible original feedback,
source and history preservation. Add a keyboard Enter clear sequence to
the same case after the remaining independent grade assertions. All prior
calculations and state assertions remain. No engine, workbook or database
changes. Require a complete fresh candidate CI run, including assertions
after the original failure, before merge.
