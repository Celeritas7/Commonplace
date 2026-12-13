# UXR-5B — Section 5 conditional-formatting workspace

Baseline `7e0dbdaa75fd0f8b58a9f3afe1f8be6775b6611f` after UXR-5A PR #205 and concurrent G0 PR #206.
Main foundation, isolated Supabase, BAT, SQL and final Pages deployment
passed at revalidation. One superseded Pages run was cancelled.

## Scope

- Study (default), Practice, Quiz and Workbooks views retain the original
  mounted worksheet, scenario selector, rule settings, quiz and history.
  Native anchors, keyboard navigation and existing legacy fragments remain.
- Present strict Less Than with an explicit equality example, and adapt
  the Excel-style Home / Conditional Formatting rule editor to this lesson.
  Distinguish active rule and draft settings. Keep the original status
  region visible after Apply, Clear, Submit and Reset; explicit Reset
  acknowledges restored starting values and preserved submissions.
- Existing controller remains sole owner of active rule, values and grades.
  Only explicit reset feedback changes in the controller. No grading,
  dataset, workbook generation, release pin, shared style or G0 changes.
- Existing F4B and shared F4 workbook tests retain all assertions with
  necessary view navigation. Nine new browser cases cover five layouts,
  legacy links and keyboard/history, rule/validation/score feedback,
  already-loaded offline state and byte-pinned downloads, and native fallback.
  Guided JP–PH is 6/3/5 at threshold 5. Independent is 7/9/4 at threshold 7;
  strict Less Than highlights only B4 and the correct applied rule scores 6/6.
- Physical devices, native Excel, screen readers, hosted visual and cold-start
  offline acceptance remain separate. Require exact-head CI before manual merge.
  No production database or permission changes, infrastructure or auto-merge.

Next UXR-5C (lookups) only after manual merge. Section 6 rollout identifiers
remain provisional pending roadmap confirmation.
