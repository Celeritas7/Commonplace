# UX-1B — compact illustrated curriculum launcher

Builds on merged UX-1A (#169). The approved workbook symbol, four study
modes, local illustrations, six lessons, six practice groups, eight workbook
groups, related VBA link, professional contexts and roadmap disclosures remain.
No hrefs, access gates, workbook versions, lesson content, assessment behavior,
storage, service workers or assigned-learning code are changed.

Reduce header, card and gap heights without shrinking touch targets below
44px. Enhanced mode tabs remain reachable while scrolling in ordinary-height
viewports; disable stickiness for short landscape/split-screen windows and
without JS. Explicitly switching modes while the tablist is pinned reveals
the new pane's start. Same-document fragments, history navigation, keyboard
tabs, and native links remain available; no new persistence is introduced.

Regression coverage checks mobile density, inventory and artwork preservation,
pinned switching, Back/Forward, keyboard navigation and script-free fallback.
Existing responsive, navigation and workbook suites remain the CI gate.
Automated viewport checks are not physical device or hosted acceptance.

Next: UX-2A — Section 2 lesson workspace navigation, a separate PR.
