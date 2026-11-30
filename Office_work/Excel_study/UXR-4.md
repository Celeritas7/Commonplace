# UXR-4 — Section 4 business tables workspace

Baseline `cd8381e5eee39e97d8b504b91fde31e99509a228` after verified merge of UXR-3 PR #202.
The identical tree passed all 751 Node tests, all 271 browser tests,
all seven applicable GitHub Actions checks, isolated Supabase and
Vercel/preview comments on final PR head
`216ee787e5d741da00a0bb0ef87990c4d41e89f4`.
[Foundation evidence](https://github.com/Celeritas7/Commonplace/actions/runs/46416529172/job/141840528739).
The post-merge main workflows were still running at initial inspection.

## Bounded changes

- Study is the default; Practice, Quiz and Workbooks show the same original
  content without reinitializing the task. Keep the shared selectors, explicit
  task/reset semantics and all existing fragment destinations, including the
  legacy launcher and workbook example links. Native no-script anchors remain.
- Preserve the six original tool forms and disclosures, generated worksheet,
  exact raw values, row identities and table/sort/filter/validation behavior.
  Group working tools using Excel Home/Data labels, pair tool cards on wide
  screens and retain local seven-column worksheet scrolling on smaller screens.
- Add one visual-only acknowledgement adjacent to the initiating action using
  the existing controller's actual operation message. Preserve the original
  live status and assessment output; no new evaluation, grading, record or
  live region. Clear the visual mirror on edits or task changes. Validation
  inspection already has its own adjacent result region and is not duplicated.
- Keep the original controller, foundation, workbook generator, release pins,
  shared styles and other sections unchanged. No new storage or offline packs.

## Verification

Nine additive browser cases: five viewport layouts, legacy/keyboard/history,
tool acknowledgement and failure preservation, a loaded-offline filter/quiz/
pinned workbook journey including draft and record preservation, and native
anchor fallback. Existing F3 tests gain explicit mode selection; the existing
homepage entry test adds F3 active-view and hidden-control checks before the
original practice assertions. No existing test assertions removed; F2 unchanged.
All exact-head CI and full release tests are required. No physical device,
screen-reader, native Excel or cold-start offline acceptance claimed.

No production, permission, shared platform, database, infrastructure or new
curriculum changes. No auto-merge. Section 5 decisions follows verified
manual merge.
