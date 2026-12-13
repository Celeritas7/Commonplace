# UX-5A — Workbook library

Review 2 correction closure PR #183 is merged. Baseline: `09f684fd44513f9dd0eeb4ed954fc96ef3693da5`.

Scope: improve all eight existing homepage category descriptions and navigation
without changing their destinations; enhance only the Section 2 workbook pane
as the detailed pilot. The shared lesson scenario and skill selectors retain
their existing behavior. The library has its own download-only selector, default
Use current lesson example, with five explicit examples. A deliberate override
survives workspace tabs and lesson changes for the current page session; choosing
current follows the applied lesson example. Reload returns to the current-example
default. Choosing a workbook never calls start/reset or changes any learning
state. The legacy Change example link still targets the shared picker and warns
that changes there reset the worksheet.

Show selected scenario, unit, situation, scenario version, sheet count and
exact filenames from the existing model. Distinguish blank-answer practice
and completed solutions, with solutions collapsed by default and on selection
changes. Both downloads use the original createFormulaWorkbook generator.
Retain existing action names, IDs and deep links. The Return to practice link
uses the existing workspace navigation without restarting a task.

New tests compare all ten F1 practice/solution downloads with original
SHA-256/size pins, offline after loading the page, and cover selection,
state preservation, navigation, eight categories and five viewport sizes.
No new persistence or download/install infrastructure. No generators, release
pins, workbook versions, other lesson pages, grading or platform behavior
changed. Native Excel, hosted visual and physical-device acceptance remain
separate. UX-5B follows only after verified merge.
