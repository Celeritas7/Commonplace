# UX-6B — Mobile and accessibility optimization

Baseline `2ec7ca0bd7d51f8600634ad6bcc5fad2e3eb7264`: UX-6A PR #187 merged; all 12
current-main GitHub Actions checks and Vercel status passed before work.

Only Section 2, the existing opt-in UI pilot, is changed. Source review:
the fixed 290px minimum worksheet needs horizontal panning at 320px;
four equal tab columns squeeze the longest label; footer link lacks a
44px target; keyboard tab movement uses preventScroll even when the
focused tab is offscreen; native radio focus is confined to the small
radio; quantity context is not in each numeric editor's accessible
description; repeated edits rewrite unchanged pending live-region text.
Use a wider Workbooks tab while keeping one horizontal tablist; narrow
the worksheet row header and expand the value column; allow local table
scroll only when needed below the supported width. Enlarge phone text
and form controls, use the full radio label as its target, and trim
short-window whitespace without hiding additional content.

The tab focus recovery scrolls the active tab into view. Numeric editors
keep their existing accessible names and receive the dynamic column
description; formula typing disables mobile autocapitalization/autocorrect
without altering its syntax. Avoid identical pending live-text writes
during editing; explicit Apply and Submit retain their existing
announcements. The visual acknowledgement remains aria-hidden as before
to avoid another live region. No new calculation, validation, grading,
assessment, persistence, network, or permission logic is introduced.

Eight added Playwright cases cover five viewport sizes, all four views,
visible 44px targets including the quiz label and footer, sheet fit,
keyboard and focus geometry, accessible names and dynamic units,
pending status mutations, and offline rotation/split-screen continuity.
Existing tests remain required, including UX-6A desktop/iPad geometry,
numeric validation, submission acknowledgement and workbook release pins.
Chromium viewport/DOM checks are not physical iPad/phone, native Excel,
actual screen-reader or cold-start offline acceptance.

No other section rollout, workbook bytes, generated models, offline
packs, production database, permission, or deployment configuration
changes. Review 3 follows verified merge of UX-6B; broader adaptation
requires approval and bounded section-specific phases.

Initial PR head `6796d2cebb4321511c97358516bb0e116bf0ba7a`: 720/720 Node tests and 212/213 browser
tests passed. The one failure was the new 320px one-line Workbooks label
assertion on the CI font metrics; no previous browser case failed. Replace
the fixed column ratio with intrinsic label sizing, retaining a 44px
minimum per tab and the unchanged regression. Full CI must pass again.
