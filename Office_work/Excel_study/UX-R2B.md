# UX-R2B — Visible submission acknowledgement

Section 2 only. Review 2 PR #179 and numeric-input correction PR #181 are
merged. Baseline main: `3578fa10eea1ed4abdbd5e54810a3f49f825bceb`.

A compact acknowledgement follows the existing ribbon commands. It is
shown only after explicit Submit, with the recorded score and outcome, or
a refusal for incomplete numeric input or full history. If it falls
outside the viewport, it is revealed using nearest scrolling without
moving keyboard focus. The detailed result and calculation status are
still the accessible announcement sources; the visual duplicate is
aria-hidden and does not introduce another live region.

Applying, editing, resetting or changing tasks clears the acknowledgement.
Navigation and focus toggles preserve it with the current worksheet.
A full-history refusal clears the previous displayed assessment, not its
record, so no stale success conflicts with the refusal. The numeric-input
guard from UX-R2A remains intact.

Regression cases measure actual post-submission viewport geometry on
390x844 normal and 1024x768 focus, using pointer and keyboard, and check
one-record-per-submission, partial credit, stale feedback, history cap,
invalid numeric refusal, guided assessment and loaded offline navigation.
These are browser tests, not physical device or screen-reader acceptance.

No changes to calculation engines, grading criteria, curriculum, workbook
versions, persistent records, offline packs, permissions or production
configuration. Next: focused Review 2 recheck after merge, before UX-5A.
