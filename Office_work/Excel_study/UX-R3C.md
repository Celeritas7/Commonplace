# UX-R3C — Exact long-number readability

UX-R3B PR #192 is merged. Final tested head
`25af6d33912ac10f0f0e60f40fefa78c6513c0f7` passed 729 Node and 235
browser tests, including all seven UX-R3B cases. Merged tree was identical.
The concurrent, disjoint G0 PR #194 subsequently advanced main to
`59ba8975c5d3c504cf1e95c1f3b3dcbc613906e4`; use that source as the baseline, without changing its files.

Review 3 PR #189 established a presentation defect, not a calculation
defect: the released exact AVERAGE text 1983.33333333333 wraps in Study
at 320, 820, 1024 and 1440 CSS px and in B5 at 320 and 390 CSS px.
The engine deliberately retains its 15-significant-digit contract.

Keep the existing Study result and B5 output nodes and their exact
text, including sign, decimal point and exponent. Long Study values
get a wider result column where the table and result are side by side.
Use readable tabular/monospaced text with no arbitrary mid-number breaks.
In Practice a result string longer than seven characters expands the
display row across A:B (labelled "B5 · Expanded result"), not a
change to Excel cell coordinates or an actual merge command. Short
results and pending/error values retain the original A5 label and B5
cell. The original B5 accessible name, live output, feedback string
and exact selectable text are retained. Expansion derives only from
the displayed text, not viewport events, and never replaces a control
or recalculates. On exceptionally narrow effective viewports outside
the supported 320px baseline, local scrolling remains available rather
than hiding digits or overflowing the document.

Eight new browser cases check one-line glyph geometry and exact
selection/copy text for repeating decimals in Study and B5 at six
viewports; large, negative, tiny fractional and exponent results;
ordinary values, native invalid input and reset; focus-mode and
loaded-offline navigation, resize, assessment and original output-node
identity. Tests assert the full glyph range fits, not merely element
visibility. Existing Review 3, UX-R3A/R3B and workbook release tests
remain unchanged. No engine precision, numeric bounds, grader,
workbook files, storage, account, database, production or other section
changes. This is browser/DOM verification, not physical iPad/phone,
screen-reader, native Excel or cold-start offline acceptance.

Next after verified manual merge: Review 3 recheck. Broader curriculum
rollout remains a separate discussion.
