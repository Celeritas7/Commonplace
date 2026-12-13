# RM-A4D2C3B1 — Stream candidate compatibility rehearsal

**Disposable only / production NO-GO.** PR #246 merged with all applicable checks passing. The real PostgreSQL concurrency groups passed. This phase starts C3B with a bounded, source-pinned compatibility experiment; it is not the production installation package.

## Concrete blocker
21B replaces 21, installs seven mirror fences on task/request/link/cursor tables, and requires the exact R019 audio enqueue trigger. Original 22, 37, 38 and 41 reject any non-internal trigger on their stream tables. 20 also requires the original task trigger baseline; install 20 before 21B. Do not delete, disable or temporarily reopen the fence to install a later candidate.

## Rehearsal
- Run full original 01/03/09/15/17/18/19/20 then alternative 21B against a fresh generated runner-local PostgreSQL 17 stack. No 21.
- Original 22/37/38/41 must fail closed against 21B. The test-only source-pinned transformation changes only their first public stream trigger predicate and inserts a strict inline check in the same transaction after original locks. All other catalog checks, receipt checks, SQL bodies and grants remain intact. Exact expected trigger names, complete set, relation, binding, enabled state, operation type, arguments, predicate, transition/constraint flags, exact pinned R019 and fence routine bodies/config/authority are required. An additional task-table lock is permitted only in this disposable DDL rehearsal; it is not production lock-order qualification.
- Reject missing/disabled/extra trigger, altered R019 configuration and expanded fence EXECUTE grant; preserve original data, clock and trigger/function evidence. Prove original candidate 41 closes whole-table and sequence-reset privileges without changing retained authority.
- Real checked 22/37/38 study receive, exact no-reply ACK, immutable status replay, changed evidence refusal, source and owner gates. Install C1/C2 only after full consumer receipt chain. Test historical unresolved study rejection, held target denial, ordinary receipt replay and R019 audio. No external provider call.
- Dedicated CI job uses existing guarded full-stack runner and cleanup. The transformed SQL is never emitted to the production operations directory, and its marker is not proof of isolation. No hosted inspection or production approval.

## Remaining work
**C3B2:** extend exact compatibility to remaining 08/10/11/12/13/14/16/23/26/36 shared-writer chain, actual Akatsuki reminder RPCs, source-address and alternate JSON references, complete privilege/FK/catalog closure. Resolve candidate 36 dependency chain and containment/recovery interactions without assuming installation order. Cover legacy/checked replay paths without DML, publication receipts and unresolved dependencies. The publication receipt relation is deliberately absent in C3B1, so the projection remains unqualified. **C3C:** final integrated qualification, concurrency/role and recovery review before D staging. Never use this rehearsal to authorize hosted writes, admission or activation.

The actual CI result, not the presence of the test, establishes PASS. No production IDs, private records, folder changes, source identity fabrication or cleanup.
