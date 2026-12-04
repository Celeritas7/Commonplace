# R4-2H: curriculum-wide persistent learning evidence

## Scope

Continue merged R4-2G (#276). This is the isolated, exact-source offline release candidate; it is not a production deployment. No change to the existing released lesson bytes, EA-3/EA-4 approved curriculum pin, offline v6 inventory, account/access policy, database or existing storage keys.

## Implementation

- Extend the optional v7 candidate to all 14 lesson pages: retain the R4-2G F1/F2 overlays and generate bounded candidate-only overlays for Section 1, F3–F6 and the F6D/F6E query page. The builder checks all 75 approved v6 asset digests before generating them. Normal narrow candidate behavior stays available.
- Connect each actual advanced submission to the exact versioned evidence adapter; the journal accepts it only if its recomputed grade exactly matches the displayed grade. Preview, reset, input edits and radio selection do not create attempts. Explicit quiz submission captures the displayed question and choices, including partial query quizzes. The local-file import preview remains excluded from graded records; edited fictional sample input retains its exact text.
- Use actual Section 1 native assessment UUID, time, snapshot, and original grade, and observe accepted guided actions through the guide adapter. Reading decisions are explicit; existing legacy checklist data is not adopted or changed by review mode.
- Run the query worksheet and durable adapter against one real stateful query session. Observe actual failed refreshes and export offers; the latter is a request, not proof of successful native Excel opening. Do not fabricate failure or export evidence.
- Preserve device-local scope, versioned receipts, frozen retry, unconfirmed-event export, collision handling and existing isolated backup/recovery. Review requires loopback HTTP and explicit r4-review=1. No central learner identity or cloud transport.

## Qualification

New Node tests check exact base preservation, deterministic expanded inventory, bounded routes and candidate syntax. Two real service-worker browser tests exercise the actual lesson controls offline, with the server stopped, verify records across reopen and the isolated backup/recovery view, and exercise native Section 1 guide, assessment, query failure/refresh and export. Final-head CI is required before merge.

## Remaining limitations

F1/F2 draft save/resume is retained from R4-2G. Complex advanced controller worksheet/query drafts remain session-only until their state can be validated and reconstructed through the exact native engines. These are evidence and progress integrations, not full advanced worksheet-state restoration or a live personal release. Production release review, account-based journal reconciliation/transport, learner reporting and physical-device acceptance remain separate.
