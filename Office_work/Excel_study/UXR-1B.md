# UXR-1B — Section 1 practice workspace presentation

Baseline `dd3083d6f2427ea3662f245f26a679c0101b960e` after UXR-1A PR #199 merged.
The exact prior tested tree passed 745 Node and 253 browser cases, all
seven applicable GitHub Actions checks, Vercel and preview comments.
The new phase preserves the approved four-mode navigation, reading
progress and all existing exercise state.

Section 1 has its own working single-cell ribbon and controllers.
Do not substitute the Section 2 fixed-B5 adapter. Keep original cells,
form, command catalog, guide events, assessment record renderer,
evaluator, workbook files, reading storage and other pages.

## Presentation changes

- Stack the two original task panels and worksheet at phone/tablet
  widths; at 980 CSS px and wider, place task panels beside the original
  simulator. A single DOM form and original mounted controllers remain.
- Provide plain fragment shortcuts between task panels and worksheet.
  Derive a concise mode label from existing guided/assessment root
  classes; no new session state, copied hints or duplicated scores.
- Keep native horizontally scrolling ribbon and worksheet regions.
  Groups retain their natural tool widths instead of compressing/clipping
  a group on narrow screens; identify Practice vs Location only tools
  visually and with accessible descriptions. New Ribbon tab starts at
  its first command; the existing guide may then reveal its target.
- Larger formula/value editors and working commands, in-strip visible
  focus styling, readable result/feedback layout and a clear distinction
  between worksheet feedback and scored assessment.
- After an explicitly activated assessment Start/Submit/Cancel hides
  its original control, recover focus to the existing task brief,
  recorded score heading or visible Start control. Only when the
  controller completed the relevant transition, and only when focus
  was on that control or fell back to the document. Do not move focus
  from another active control. Reveal using the existing reading-bar
  scroll offset. No additional live regions, grading or submissions.

## Acceptance

Ten browser cases: six viewport/layout and ribbon tests, real cell
edit/format/copy/paste/AutoSum and loaded-offline state continuity,
guided target progression and no independent guidance, plus two
keyboard assessment-focus journeys. Existing tests remain unchanged.
All original workbook release pins and engine files remain required.

This is scoped presentation and keyboard-focus work, not a claim
of complete physical iPad/phone, screen-reader, native Excel or
cold-start offline acceptance. No database, permission, deployment
configuration, offline-pack, new curriculum or persistent record changes.
UXR-3 follows only after verified manual merge.
