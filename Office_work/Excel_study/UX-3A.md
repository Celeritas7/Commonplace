# UX-3A — Section 2 Excel practice ribbon

The Section 2 pilot now groups the three existing working actions in an
Excel-inspired Home / Formulas / Review command strip. The native disclosure
expands or collapses a clearly labelled, non-interactive reference to real
Excel command locations. The compact working strip remains visible even
when the guide is closed. Labels describe the simulator's actions rather
than implying unsupported Excel capabilities.

The fixed B5 name box and formula entry now appear immediately above the
original worksheet. This is not a selectable-cell name box. Existing
controls, form submission and validation, input IDs, calculation and
grading handlers, session history, task reset semantics and worksheet
markup remain intact. The disclosure does not start/reset/submit a task or
write storage; its state lasts for the current page. The change is scoped
to Section 2 and introduces no scripts, assets, services or offline pack
changes. Other sections and the assigned-learning shell remain unchanged.

Browser regression coverage checks working versus reference-only commands,
keyboard and pointer disclosure, unchanged formula submission, score and
reset behavior, edited values and session history across already-loaded
offline view navigation, and control sizes/overflow at five viewport
widths. No physical-device, native Excel or hosted visual acceptance is
claimed.

Next after merge: UX-3B — worksheet and focus mode. UX-4A/B, Review 2,
UX-5A/B, UX-6A/B and Review 3 remain separate. No deferred curriculum,
persistent records, database, permission or G0 activation work.
