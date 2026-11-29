# UX-6A — Desktop and iPad layout

UX-5B PR #186 merged. Baseline: `abaa85788ea130f29ff9b8a06a7c4e62cab04e51`.

Scope: CSS-only layout changes in the Section 2 opt-in pilot. At 1200px
and wider with at least 680px height, normal Practice uses a wider canvas
with the existing session progress panel beside the practice panel. At
721–1199px the progress panel stays below the worksheet but pairs attempt
counts and concept status. Study retains its constrained reading measure.
At 900px and wider with at least 600px height, focus mode uses compact
spacing and places the independent task brief to the left of the same
form. Guided mode keeps its established coach/worksheet arrangement.
Short/narrow windows and portrait use the existing stacked practice flow.

Keep the same DOM order, focus control, keyboard interaction, touch target
minimum, document scrolling (no nested vertical scroller), formula engine,
input validation, rubric, submission acknowledgement, progress, workbook
selection and all session semantics. No new JavaScript or state. Resize
must not recreate the form or change a record.

Regression cases check actual side-by-side geometry at 1280x900 and
1440x900; landscape focus at 1024x768 and 1180x820 including the whole
worksheet within the viewport at the top; portrait layout; preserved
assessment, DOM identity, offline workspace continuity and no page
overflow. Existing regression suites remain required. These are browser
viewport checks, not physical iPad/Safari acceptance.

Rollout assessment: Sections 1, 3, 4, 5 and the three Section 6 pages
have different worksheet and assessment adapters, selectors and panel
structures; only Section 2 has the four-view workspace and focus toggle.
Do not apply the pilot class globally. Broader adaptation needs separate
bounded section-specific phases and review after this pilot is accepted.
No changes to other section pages, workbook releases, persistence, database,
permissions, offline packs or production configuration. UX-6B follows
verified merge, then Review 3.
