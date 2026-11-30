# UXR-1A — Section 1 navigation, reading and workspace layout

The Section 2 UI pilot is closed within automated acceptance scope.
Review 3 recheck PR #196 merged with 736 Node and 243 browser tests,
including all 26 Review 3 corrections. The latest main
`082151d96d587a65fe2a891a96cf8a1f9953d4ed` also includes the disjoint G0 PR #198.
This phase begins only the first approved section-specific UI adaptation.

## Scope and design decisions

Section 1 is not the Section 2 fixed B5 simulator. It has its own
functional Excel ribbon, cell selection, editing, guided lessons and
assessment adapters. Its two reading cards and four checklist items use
the existing device-local reading key. Preserve that behavior and every
original initializer and external script exactly.

The Section 1-only presentation aligns the green/neutral palette,
reading cards, headings, 44px workspace targets and four-mode navigation
with the accepted pilot. Study is the default: the original two concept
cards lead to Practice; the original simulator, guide, assessment and
checklist remain together in Practice; Quiz and Workbooks use their
original forms and controls. Renumber the two visible A/B headings to
match the study-first flow. The shared professional example selector
remains visible and retains explicit apply/reset and active-exercise
refusal rules. Its legacy workbook Change example fragment remains in
Workbooks. Keep the sticky reading-progress bar and the existing measured
scroll offset.

Enhance ordinary fragment links only after the existing app initializes.
Use distinct s1-* pane IDs; all old IDs and links remain, including
#excel-preview, #excel-guided, #excel-assessment, #practice, #quiz,
#excel-tutorials and #scenario-picker. One live DOM, no clones or new
storage. Roving tab focus, keyboard activation, native Back/Forward,
unknown fragment fallback and visible focus recovery follow the accepted
navigation behavior. Reveal a newly visible legacy anchor only if
necessary; do not replace browser history or reload the app on a view
change. No script means all four pane areas remain available through
ordinary links; interactive exercises retain their existing JS
requirements.

## Verification

Add ten focused browser cases: five viewport layouts, reading/checklist
storage preservation, legacy links and shared example selection, keyboard
and history recovery, one combined already-loaded offline learner journey
with guide, assessment, quiz and pinned D2 workbook bytes, and native
fragment navigation without scripts. Two existing browser journeys
gain explicit Practice selection for the new Study default; no previous
calculation, storage, scoring, workbook or denial assertion is removed.
The original sticky-bar deep-link tests remain required and unchanged.

No change to formula parsing, evaluator, grading, simulator command
catalog, workbook generator, release pins, account state, offline packs,
other sections, database or production configuration. Scope is one
existing Section 1 HTML page, targeted tests and this note. Full CI is
required on the exact final head; browser/DOM results do not establish
physical-device, native Excel, actual screen-reader or cold-start
offline acceptance.

UXR-1B is deferred until this phase is verified and manually merged;
it will review the Section 1 ribbon/worksheet and guided/assessment
interaction presentation separately.
