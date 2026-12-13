# UXR-5C — Section 5 exact lookup workspace

Baseline `469a3bb0a516f5b52a2acf80ca07b5cd083528a9` after verified merge of UXR-5B PR #207.
The identical tested tree passed 761 Node and 298 browser tests, including
all nine UXR-5B cases, isolated Supabase, all eight GitHub check runs and
Vercel. [Foundation evidence](https://github.com/Celeritas7/Commonplace/actions/runs/46430969208/job/141890324010).
Post-merge main checks were running at initial inspection.

## Bounded changes

- Study (default), Practice, Quiz and Workbooks retain the mounted source
  catalog, E2 key, F2 formula, lesson/example selectors and history.
  Legacy practice, lesson and workbook anchors remain usable, including
  keyboard/history navigation and no-script native anchors.
- Explain XLOOKUP and VLOOKUP argument structures separately in the Study
  view. Preserve guided-only task hint. Responsive source catalog, formula
  editor, matched-cell highlight and Excel-style Preview/Submit/Reset actions.
- Reveal the original returned value or assessment status after explicit
  commands. Preserve preview versus submission, clear-on-edit behavior,
  missing-code versus zero distinction and immutable session submissions.
  Explicit reset confirmation is the only controller behavior change.
- Existing lookup engine, fixtures, grading, workbook release pins and
  shared styles unchanged. Old F4C and F4 workbook tests retain all prior
  assertions; only view navigation changes.
- Nine new browser cases cover five viewport sizes, legacy keyboard/history,
  exact lookup results/errors and independent grading, loaded offline state
  and pinned F4 practice/solution files, and native fallback. Independent
  JP–PH XLOOKUP returns 2650 JPY from C3, VLOOKUP 1970 JPY from C4.
  Verify separate guided and independent starting codes/amounts for both.

Exact-head CI and manual merge required. Physical device, actual
screen-reader, native Excel, hosted visual and cold-start offline
acceptance are separate. No G0, production, permission, PC or recovery work.
Next conditional summaries only after verified manual merge; Section 6
rollout labels remain provisional (no conflicting approved label found).
