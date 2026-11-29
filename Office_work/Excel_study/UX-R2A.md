# UX-R2A — Numeric-input validation before assessment

Bounded Section 2 personal simulator correction following Review 2 and merged
PR #179. Baseline main: `03e4f91711f663833c08657f4722e824471bf292`.

An incomplete native number edit (e.g. typed 1e) can have an empty DOM value
with validity.badInput true. Both Apply and Submit now reject that editing
state before calculation or grading. Native invalid events supply feedback
when the browser suppresses form submission. The guard preserves the visible
edit and previous records, clears the current calculation/assessment display,
and identifies the cell to complete or clear.

Only badInput is handled specially; genuine blanks, zeros, parseable out-of-
range inputs, malformed formula partial credit and the existing session cap
retain their existing rules. No grading engine, release, database, offline
pack or account changes. No submission placement changes (UX-R2B is separate).

Regression cases use actual key events for COUNT and AVERAGE, prior history,
Apply/Enter/Submit, correction to a valid blank, guided reset, zero and
parseable out-of-range values. Exact candidate CI results belong in the PR.
Next: UX-R2B after merge, then the focused Review 2 recheck before UX-5A.
