# UX-3B — Section 2 worksheet and focus mode

## Implementation
The personal Section 2 pilot retains the existing native worksheet table,
numeric inputs and fixed B5 formula field. Row and column headings, grid
spacing, right-aligned numeric editors and a static sheet label make its
worksheet easier to read. Focus cues identify the currently focused input
and the B5 result target when the formula field is focused. This does not
implement arbitrary cell selection, workbook tabs, or new Excel operations.

Focus mode is an optional, in-place presentation state. It hides the
introductory header, lesson setup, task-start controls, reference-only
ribbon disclosure and session progress panel. The existing workspace tabs,
current context, active task, formula bar, worksheet, calculation/reset/
submission commands and result feedback remain available. The toggle is
keyboard accessible and keeps focus on entry/exit. Leaving Practice exits
focus mode; restoring normal layout restores the previous guide disclosure
state. The mode is not persisted and is unavailable without JavaScript.

## Preservation and acceptance
No worksheet cloning, task restart, evaluator changes, new session records,
storage, workbook changes, permission or database operations. Other lesson
sections and the assigned learning shell remain unchanged. Tests cover
keyboard/pointer toggle, existing score and history, same form identity,
unsubmitted edits, offline view navigation, focus styling, five independent
viewport cases and native fallback. Browser emulation is not physical-device
or hosted visual acceptance.

Next after merge: UX-4A guided practice. UX-4B and Review 2 follow separately.
