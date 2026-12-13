# UX-2B — Section 2 concept readability

Builds on merged UX-2A. The Study view uses a constrained reading measure,
clear section headings, the existing released concept text, a code-styled
formula, a read-only business example and concise native Excel steps.
A Practice link opens the existing exercise without starting or resetting it.

Worked examples use the selected versioned scenario's original guided data
and the existing formula evaluator. They do not read active exercise inputs,
write to the worksheet, grade tasks or create session records. COUNT uses
numeric cells as its unit; other functions retain the scenario unit. The
original concept disclosure still closes when an independent task starts.
Opening Study and expanding the disclosure is a deliberate review action.

The existing four views, links, input IDs, quiz, independent grading,
workbook downloads and session-only history are retained. No changes to
released curriculum definitions, formula evaluation, workbook bytes, storage,
offline packs, permissions, account isolation or central learning.

Regression coverage: all 25 skill/context examples, unit labels, independent
worksheet and history preservation, already-loaded offline navigation,
responsive widths, and native-link fallback. Existing tests remain intact.
Hosted visual review and physical-device/native Excel acceptance remain
separate from automated browser tests.

Next checkpoint after merge: Review 1 — layout and navigation. Do not start
UX-3A until the review decision. G0 and deferred curriculum remain paused.
