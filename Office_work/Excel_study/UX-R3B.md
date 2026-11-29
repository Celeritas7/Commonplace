# UX-R3B — Homepage keyboard-focus recovery

Baseline `17b8af1a282d360e9f25721fe65e074f4457316b`: Review 3 and UX-R3A PR #191 are
merged. The prior UX-R3A head passed 720 Node and 228 browser tests,
and all seven Actions checks. Concurrent G0 PR #190 has separate
completed foundation and isolated Supabase checks. Combined main checks
were running at initial inspection.

The Review 3 diagnostic showed an offscreen focused Practice tab after
ArrowLeft from Workbooks at 844x390 (viewport y=-524.7 to -472.7).
The sticky 390x700 positive control remained visible. No lost history
or incorrect selected pane was demonstrated.

Scope: launcher index.html only. The existing roving focus and tab
activation now reveal an offscreen tab including its outline. Skip
scrolling when the tab is already inside the viewport, preserving the
existing pinned-tab pane reveal. Native unmodified Enter still uses
the link click path; Space/Arrow/Home/End keep the same mode and
history behavior. Recover focus from a hidden pane or stale selected
tab after history traversal; check again on the next frame only if
that recovered tab is still the selected active element, because
native scroll restoration can follow popstate. Do not alter history
scrollRestoration, URL fragments, pane structure, the no-script fallback,
pointer navigation, or scroll when focus recovery is not needed.
No layout redesign and no changes to other lesson pages or state.

Seven new browser tests cover 844x390 and 667x375 static nav and 390x700
sticky nav, actual focus/outline viewport geometry after real keyboard
actions, roving selection and wrapping, repeated Space/Enter without
extra history entries, Back/Forward from hidden content, history scroll
restoration with focus outside the panes, reload, unknown fragments and
native no-JavaScript navigation. Existing tests remain unchanged,
including the original Review 3 diagnostics and UX-R3A regressions.
Chromium checks are not physical-device, actual screen-reader, or
hosted visual acceptance.

No changes to calculations, grading, workbook bytes or generators,
storage, accounts, database, permissions, deployments or offline packs.
UX-R3C is next only after the verified manual merge; then Review 3 recheck.
