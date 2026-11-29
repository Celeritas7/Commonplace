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

The task brief, preview and assessment remain available in focus mode. Switching
workspace views or focus layout does not create a record or reset edits.
No curriculum, grading engine, workbook, persistent records, offline pack,
platform, account or database changes.

Browser regression coverage: all 25 skill/context pairs; preview versus
submission; valid wrong function, invalid formula and altered input partial
credit; explicit reset, passing submission, session cap, guided transition,
offline loaded navigation, focus and five viewport sizes. Automated emulation
does not establish native Excel, hosted visual or physical-device acceptance.

Review 2 is now complete; see the [findings and correction plan](UX-REVIEW-2.md)
before starting UX-5A.

## UI roadmap checkpoint — 29 November 2026 (Japan)

Reviewed main after UX-4B: `a3b4c726b26423ee03217e252cc89590b5864611`.
Eight of twelve implementation phases are merged. PR #178 merged the verified
UX-4B final head `0b21e273e3e9dfd865ab215c0895c0fe0c73aa44`. Review 2 found
two demonstrated defects; complete the bounded corrections and focused
recheck below before starting UX-5A. Review documentation does not implement
these corrections. Exact reproduction, verification and acceptance limits
are recorded in [Review 2](UX-REVIEW-2.md).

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
| UX-4B — Independent practice | Merged, #178 |
| Review 2 — Complete learning experience | Review completed; two bounded corrections required |
| UX-R2A — Numeric-input validation before assessment | Next; reject native invalid numeric edits without treating them as valid blanks |
| UX-R2B — Visible submission acknowledgement | After UX-R2A; show confirmation within the learner's viewport |
| Review 2 recheck | Required after both corrections, before UX-5A |
| UX-5A — Workbook library | Pending corrections and Review 2 recheck |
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
