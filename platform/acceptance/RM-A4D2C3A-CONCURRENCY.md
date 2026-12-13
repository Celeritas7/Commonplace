# RM-A4D2C3A — Real PostgreSQL concurrency rehearsal

**Disposable-only. Production NO-GO.** Commonplace #244 merged after all four applicable workflows passed on the corrected head. This is the first bounded portion of RM-A4D2C3. It adds a real PostgreSQL 17 runner-local Supabase job; it does not change the merged hold prototypes or production SQL.

## What is exercised
- Fresh generated local-stack ID, real signed synthetic Auth users, no remote database URL, project ref, or secrets. Existing full-stack cleanup runs even when a test fails.
- Exact blob pins: 01/03/09/15/18/19 and alternative 21B, both hold prototypes and reviewed R019/reminder fixture excerpts. Later receipt tables use pinned DDL excerpts, **not** full RPC implementations.
- Commit visibility, same-owner contention, separate-owner signed mutation, duplicate preservation refusal, rollback and retry, separate release audit, ordinary writer rollback, and real row-first/owner-first inversion.
- Independent observer sessions use committed gate flags, pg_stat_activity and pg_blocking_pids; an observed blocked operator must hold an advisory lock. Writer refusal must be SQLSTATE 40001 with the recovery guard reason, not deadlock/timeout. Finite gate and SQL timeouts; no reliance on sleep duration to establish ordering.
- Repeatable-read refusal, direct/indirect protected target denial, folder preservation, cross-owner reminder denial, owner-only signed projection, private operator function privileges.
- Synthetic admission only: the held owner is still blocked by candidate 19/21B; a clean owner exercises concurrent exact receive/ACK; R019 audio enqueue and original trigger/function evidence retained. Fixture gates are revoked at the end. No production approvals are inferred.

## Remaining limitations / next steps
C3A is a focused real concurrency rehearsal, not proof of every lock order or every writer. C1/C2 remain prototype-only. The 19-relation fixture uses minimum reviewed reminder DDL and pinned receipt-table excerpts. It does not install all 08–41 candidates together, qualify all Akatsuki RPCs, arbitrary JSON or source-address-only receipts, replay-without-DML, role/catalog drift, composite FK variants or stale client queue semantics.

**C3B**: resolve the full prerequisite candidate ordering/compatibility (21B replaces 21), qualify actual RPCs and all shared writers/36/41, cover remaining source-address and JSON identities, exact FK and privilege closure. **C3C**: final integrated lock/rollback and owner/revision qualification, negative cases, R019, unaffected routes, and readiness review. Only after server-side qualification is complete move to RM-A4D2D staging UI. Any new hosted inspection or recovery pilot requires separate approval. No production identifiers, cleanup, source fabrication, pair admission, installation or activation.

Run only through the existing disposable runner: `node acceptance/full-stack.mjs --rm-a4d2c3a-fixture` from platform. Do not copy the synthetic gate or tests to General_apps.
