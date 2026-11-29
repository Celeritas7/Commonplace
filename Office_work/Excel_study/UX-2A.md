# UX-2A — Section 2 lesson workspace

## Scope and learner flow

Build on UX-1A and UX-1B. Section 2 alone opts into four workspace views:
Study (default), Practice (existing mode selection, worksheet and session
results), Quiz and Workbooks. The professional example and formula skill
selectors are shared. Existing explicit reset behavior on example/skill/task
changes is retained and described. Selecting a workspace tab does not reset
a worksheet, resubmit an exercise, change a quiz answer or start a task.

Keep the original formula concept disclosure; independent mode continues to
close it on task start. It remains intentionally available in Study. Preserve
existing IDs, names, links, form elements, lesson content and engine scripts.
The Study view is a navigation-only pilot, not the UX-2B reading redesign.
No new storage, external assets, offline pack changes or account paths.

## History and accessibility

Use native fragment links, enhanced to tabs with roving tab focus, Arrow keys,
Home/End, Enter/Space, tabpanel labels and hidden inactive views. Direct
fragments select the containing panel; the legacy shared #f1-scenario target
keeps Workbooks visible for its Change example link. Unknown fragments are not
rewritten. Browser Back/Forward and reload select the requested view; reload
still clears session-only data as before. No-script fallback shows all
sections and keeps native links.

## Verification

New browser regressions check in-session editing and results, retained quiz
feedback, already-loaded offline downloads, explicit resets, history,
legacy anchors, responsive tab targets and native fallback. Existing F1
tests take the new navigation steps while preserving grading, release,
storage and workbook assertions. Assigned-learning and other lesson tests
are not altered. Physical device and native Excel acceptance remain separate.

Next: UX-2B — lesson readability and concept presentation. No G0 activation,
database, permission, or deferred curriculum changes.
