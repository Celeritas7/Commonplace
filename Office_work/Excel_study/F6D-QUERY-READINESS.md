# F6D — Repeatable queries and refresh (development candidate)

Base: `c0860c4fe075e37c9645ebde84d9efdfb338ed16`, after F6C #237. This is a standalone curriculum candidate for manual review, not a production activation.

## Scope

The new Section 7 companion offers Study, Practice, Quiz and Files. All five established professional contexts have distinct guided and independent version-1 exercise identities. The version-1 query adapter composes the F6A importer and F6B transformation engine without modifying their released contracts. The fixed ordered applied steps are import, trim, remove wholly blank rows, assign types, filter and choose columns. Optional steps explicitly show skipped. The saved query, editable source/draft and successful output snapshots are separate. Refresh replays the saved recipe, not unsaved draft changes. Exact expected column names are required (reordered columns allowed); invalid schema or conversion preserves the last successful output and shows stale/error status. Learners compare original and revised samples, demonstrate both failed refreshes and recovery, and submit against six independent practical criteria. A separate three-question concept quiz does not change the practice grade. The four Files controls download only canonical fictional source samples. History is bounded to 100 page-session submissions, with no earlier attempt discarded.

## Contracts and boundaries

- Lesson: `repeatable-query-refresh@1`; runtime: `personal-repeatable-queries@1`; rubric: `query-refresh-foundations@1`.
- Reuses exact `personal-data-import@1`, `personal-data-transforms@1` and `shape-imported-table@1`. The original shared registry and assigned-learning shell are unchanged; no central query capability is published. EA-3 protected delivery must account for the new standalone assets.
- Browser simulation only. No native Power Query/M, remote connectors, query-result export, durable learner records, cloud transport, permissions, database changes or activation. F6E, R4 and EA remain separate.

## Offline and verification

Manifest v5: **74 files / 1,328,930 bytes**, revision `2971a72d0d35c2f05bd148f87d45a1856d4e37340a15d0f1452d1dae2b9ae340`. The previous v1–v4 closures remain accepted only under their original version boundaries. New query assets are required for v5; earlier versions cannot claim the new lesson. All prior cache names, promotion behavior and document pins remain. The exact historical F6C manifest and its eight-file delta are verified against every original file hash. No existing workbook generator, release fixture, shared curriculum core, notes, bookmarks or progress storage is changed.

Added engine tests, browser interactions, responsive launcher matrix, real offline practice, offline fictional source download and v1–v4 interrupted/corrupt update scenarios. Ten canonical engine smoke cases passed using released F6A/F6B code in an isolated JS runtime before UI integration; this is not full CI or a physical-device result. CI status for the exact candidate must be confirmed separately. A1–A4 native Excel and O4 physical iPad: **NOT TESTED**.
