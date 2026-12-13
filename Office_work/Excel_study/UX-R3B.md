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
tab after history traversal; check again on the next frame only for
that same selected destination. If native fragment restoration has
cleared a recovered tab to body/documentElement, restore that tab;
never steal a new focus from another control. Do not alter history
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

## First CI failure and bounded correction

Initial head `65aafcf565477bdf20af31f6c39b6991923a53af` passed 721 Node tests and 232/235
browser cases, including all 228 existing cases and the three new
keyboard geometry cases. Two new history recovery cases found a real
focus issue: native fragment restoration after popstate can clear
focus that the handler just recovered. The outside-pane test also
incorrectly assumed native traversal must retain the footer's focus.
A local Chromium synthetic history fixture reproduced the event order:
popstate recovery, native blur to body, hashchange, animation frame.
It also reproduced native footer blur and fragment alignment without
application recovery. Refocus only a previously recovered tab for the
same still-selected hash if native restoration left focus on body;
if another control acquired focus, do not touch it. The two hidden-pane
focus/geometry assertions remain intact. For ordinary history, instrument
focus and scroll methods to require zero app-driven calls; retain pane,
history, forward saved-scroll and native fragment/saved-position checks.
This fixes a browser-specific test assumption, not a relaxed recovery
gate. Fresh full CI is required. Concurrent #193 merged on main
`9d6ab081ae4de01eaefba787f4fbda196d94afcb` with disjoint files; the correction branch includes
that main as a parent without modifying its content or merging this PR.

## Second CI failure and destination-panel correction

Head `72961e5d76a8ecbfdee34137cb26d092240762c9` passed 729 Node tests and 232/235 browser tests.
The same three new history cases failed; all original 228 browser cases
passed. The preceding body-only recovery did not handle the focusable
fragment destination itself. A local Chromium 144.0.7559.96 synthetic
fixture with the launcher history/focus script and native tabpanel
structure reproduced the precise sequence: popstate sees the old focused
child, app recovers the new tab, native fragment handling focuses the
new destination panel, then the scheduled recovery sees that panel.
The outside-pane fixture likewise showed native focus on the destination
panel without any app recovery. On the following Forward action that
panel would legitimately be hidden, requiring recovery, unless the test
re-establishes its outside-pane precondition.

The guarded callback now also recognizes the exact hash destination
panel itself after explicit recovery. It does not override a different
control or a focused child. Keep the positive focused-tab and geometry
assertions unchanged. Allow the native destination panel in the ordinary
history test; independently establish footer focus before Forward and
reset the method-call spy after that test setup. Still require zero app
focus/scroll calls in both no-recovery traversals, native position
checks, selected pane and unchanged history length/scrollRestoration.
Local synthetic browser fixture: five repeats at each of 844x390 and
390x700 for Back/Forward recovery, and five repeats of both independent
no-recovery traversals passed. This is not full application browser CI;
require the complete new run on the exact final head.
