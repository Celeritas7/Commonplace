# UX-R3A — Visible calculation preview

Review 3 PR #189 is merged, baseline `bf0d3add4d283aa089a7b7d594d5fe8fb3a3d971`.
This is the first bounded Review 3 correction. The measured review found
that both B5 and calculation feedback were outside the viewport after
Apply/Enter at 320x568, 390x844, 667x375 and 1024x768. Calculation and
assessment isolation remained correct.

Keep the existing B5 output, live calculation feedback, guided coach,
rubric, native form validation and explicit submission acknowledgement.
Add one visual-only, noninteractive preview node, derived from the exact
existing feedback string. A deliberate Apply action places it just
below the ribbon commands; native Enter from the formula bar or numeric
editor places the same node beside that editor. Do not add a second
live region, score, evaluator, formula handler or persistence. A
calculated preview says "Calculation preview"; errors say "Calculation
not completed". Neither is a submission. Retain normal document
scrolling and focus; scroll minimally only if the action and outcome
do not both fit in the visible viewport. If the actual visual viewport
is exceptionally short, prioritize the active editor/action and permit
ordinary scrolling. Do not intercept native form submission or force a
focus change.

An incomplete native number edit still refuses calculation, preserving
the invalid editing buffer, other input values and prior history. The
same visual message is adjacent to the offending cell; after the native
validation focus, reveal it only while that cell still has focus.
Preserve native min/max checks and the distinct Submit rubric behavior.
Clear stale visual preview on editing, reset, task/context/skill changes
and Submit, including refusal. Retain it on loaded same-document
navigation, focus mode and resize without creating state or records.

Eleven added browser cases assert real viewport geometry for the eight
measured action/size combinations, repeated Apply/Enter on the same
node, invalid formula and incomplete-number refusal, zero/blank,
native range overflow, prior records and progress, submission separation,
guided coach, offline navigation and explicit invalidation. All original
tests and workbook pins remain required. Browser geometry and DOM
evidence do not establish physical device, actual screen-reader,
native Excel or cold-start offline acceptance.

Only Section 2 presentation/adapter, new browser tests and this note.
No other section, launcher focus correction (UX-R3B), numeric readability
(UX-R3C), engine, grader, workbook generator, records, permissions,
database, deployment or offline pack changes. Review 3 recheck remains
after the three individually verified manual merges.
