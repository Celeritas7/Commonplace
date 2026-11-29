# UX-4B — Section 2 independent practice

The independent task displays the released scenario's business context and original
task requirements, including the function and unchanged input requirement. The
worksheet remains editable, and learners enter their own formula. The task brief
never renders the solution formula or computed answer. Guided hints are still
cleared when entering independent practice. Study and workbook views remain
available intentionally; this is personal self-assessment, not a secure exam.

Calculation preview is explicitly labelled separately from the assessment.
Applying a formula (including Enter) or editing/resetting clears the current score
as before, while previously submitted history stays intact. Only explicit Submit
task invokes the existing rubric and records the result. Assessment feedback
uses the existing pass flag and criteria, without showing the solution or adding
a grading operation. The existing 100-record cap is retained and clearly
identified when a new submission is refused.

The task brief, preview and assessment remain visible in focus mode. Switching
workspace views or focus layout does not create a record or reset edits.
No curriculum, grading engine, workbook, persistent records, offline pack,
platform, account or database changes.

Browser regression coverage: all 25 skill/context pairs; preview versus
submission; valid wrong function, invalid formula and altered input partial
credit; explicit reset, passing submission, session cap, guided transition,
offline loaded navigation, focus and five viewport sizes. Automated emulation
does not establish native Excel, hosted visual or physical-device acceptance.

Next after merge: Review 2, before UX-5A.

## UI roadmap checkpoint — 29 November 2026 (Japan)

Verified baseline main: `2acd900b0ad32363b2d9f27dba8f37e3407f2d5e`.
Seven of twelve implementation phases are merged. UX-4B is the only active
implementation phase, in PR #178; it remains unmerged pending final-head CI
and user review. Check that PR for the exact verified head and current checks.

| Phase | Status |
| --- | --- |
| UX-1A — Visual foundation | Merged, #169 |
| UX-1B — Homepage and curriculum navigation | Merged, #170 |
| UX-2A — Lesson workspace navigation | Merged, #171 |
| UX-2B — Lesson readability and worked examples | Merged, #172 |
| Review 1 — Technical layout and navigation | Completed before UX-3A |
| UX-3A — Excel-style ribbon and formula bar | Merged, #174 |
| UX-3B — Worksheet and focus mode | Merged, #176 |
| UX-4A — Guided practice and contextual feedback | Merged, #177 |
| UX-4B — Independent practice | PR #178; not merged |
| Review 2 — Complete learning experience | Required after UX-4B merges, before UX-5A |
| UX-5A — Workbook library | Pending Review 2 |
| UX-5B — Progress visualization | Pending; existing session-only records |
| UX-6A — Desktop and iPad | Pending; substantial rollout requires separate phases |
| UX-6B — Mobile and accessibility | Pending |
| Review 3 — Integrated UI acceptance | Required after UI implementation phases |

Review 2 covers the ribbon/formula bar, worksheet, focus mode, guided and
independent practice, state preservation, answer isolation, calculation and
assessment continuity, responsive layout, and already-loaded offline navigation.
Demonstrated defects must be corrected in bounded phases before proceeding.

Keep A1–A4 native Excel/physical-device acceptance, F6A–F6E Power Query,
R4-1–R4-6 persistent learning records, G/H assignments/reporting and G0 hosted
activation deferred. No database, permission or production configuration
changes are authorized by this UI roadmap.
