# N5R-E — Exact definitive Calendar/Sukkiri rejection evidence

**Preparation only — 29 November 2026 JST.** G0 hosted installation,
activation and enrollment remain on hold; restoration remains deferred.
N5R-D2 Sukkiri #9 merged at `30f9a2a951a3d7b6437bcc710e39585638ecd1fb`
after 27/27 controller tests and the full N5C/N5R-D1/D2 copied browser suite.
Candidate 29 follows the reviewed 23/27/28 candidates. Calendar #7 and the
separate Excel development remain unchanged.

## Why the original error is insufficient

Review 1 R1-03: a prepared request with invalid fields can become stuck.
A transport error, SQLSTATE or human-readable message does not prove the
entire history of an original request UUID. A previously rejected operation
could become valid after a legacy edit. Merely checking the current row or
absence of a successful receipt does not safely close an uncertain request.
R1-07: candidate 27 allowed a new remove against an already-retired row.

## Candidate 29

`29_calendar_rejection_evidence.sql` replaces only the reviewed write RPC's
implementation while keeping its exact signature, owner, security-definer
boundary, search path, authorization gates, owner/state locks, old successful
receipts, wire bounds and normal saved/conflict formats. It creates the
private `ga_private.calendar_shared_rejections` table (RLS, no browser or
service-role privileges) and a private validation-only helper derived from
candidate 27's value validator. Installation checks the exact prerequisite
routine bodies, settings, owners, grants and reviewed relation/trigger
catalogs. It neither enables a gate nor edits any application row.

An authorized caller submits its exact original target, expected revision,
bounded JSONB change and request UUID to the existing
`ga_calendar_shared_write(p_target,p_expected_revision,p_change,p_request_id)`.
The original successful receipt takes precedence. The original rejection
ledger is then checked. Both kinds of evidence bind owner, UUID, target,
expected revision and change; a changed replay is refused, and a conflicting
pair of outcome records is an error, not an inferred result.

The existing bounds (32,768 UTF-8 JSONB bytes, depth 20) and CAS check precede
value validation for new requests. Only explicitly designated validation
branches, **before any application DML**, can produce a terminal rejection.
The private ledger stores the exact original JSONB change, target and
revision, stable reason, owner and request UUID. It is separate from
successful write receipts. Rejection allocates no shared sequence, reserves
no application row and does not modify any existing receipt. If rejection
evidence cannot be inserted and verified exactly, the transaction errors.

### New response branch

```json
{
  "protocol": "calendar.shared.v1",
  "owner": "<verified owner UUID>",
  "target": {"doc":"calapp_sukkiri","app":"cal","path":"cycles","key":"sk_digital"},
  "request_id": "<original UUID>",
  "expected_revision": null,
  "change": {"op":"remove"},
  "status": "rejected",
  "replayed": false,
  "rejection_code": "not_live_item",
  "rejected_revision": null,
  "current": {
    "protocol":"calendar.shared.v1",
    "owner":"<verified owner UUID>",
    "target":{"doc":"calapp_sukkiri","app":"cal","path":"cycles","key":"sk_digital"},
    "revision":null,
    "record":null
  }
}
```

The first refusal's current revision equals the expected/rejected revision.
Exact retries return the stable rejection code and rejected_revision with
replayed=true and the **current** owned row, which may have changed since
rejection. The rejection receipt is not a saved receipt: there are no
applied_revision or applied_items fields. Never infer deletion or restore a
row from this proof. Rejected UUIDs can never become saved via this RPC;
corrected work requires a new explicitly reviewed UUID. The old successful
receipt format and its exact replay remain unchanged, including after
tombstone or restore. New stale revisions still produce conflict, with no
terminal record. A fresh remove needs a live item, not a tombstone or absent
row. A new explicit put against a reviewed tombstone can restore it.

| rejection_code | Meaning |
| --- | --- |
| invalid_value | Explicit value/type/identity/field validation refusal |
| invalid_put | Invalid put envelope or scalar garbage put |
| duplicate_cycle | Historical cycle identity collision |
| not_live_item | Remove not permitted for this target, absent row or tombstone |
| legacy_reconciliation | Live or mixed legacy representation, or migration constraints |
| invalid_operation | Unsupported operation |

Invalid target/UUID/revision/envelope or oversized/deep requests are still
errors outside the ledger contract. Those cannot be treated as terminal
proof by a browser; legitimate prepared requests already enforce wire
bounds. Authorization/ownership refusals, pauses, network/timeouts, unsafe
read sequences, unexpected SQL/trigger errors, failed writes and failed
receipt recording remain unconfirmed. Do not catch generic 22023 as terminal:
even a trigger can raise that SQLSTATE after an attempted write. The private
validation-only exception block ends before any application DML. Failed
mutation/receipt transactions roll back rows and receipts together, but
PostgreSQL sequence gaps after attempted DML remain possible. No record
pruning or receipt expiry is authorized.

### Caller contract for N5R-F1/F2

Verify exact protocol/owner/target/request_id/expected_revision/change,
status, stable rejection code, rejected_revision, boolean replayed and
current snapshot identity. First refusal must match the original revision;
replayed refusal may carry newer current data. Reject missing/unknown/
mismatched evidence or a rejection carrying applied fields. Retain the
original durable intent until the exact displayed proof is explicitly
resolved under its owner lock. Retain rejection and original intent in
history, then allow a corrected new draft or local-only resolution. Never
auto-retry a different payload/UUID. Uncertain errors keep the original
request; a later exact retry can return the terminal proof. Older prepared
clients fail closed on the new outcome until the separately reviewed F1/F2
cutovers. Rejection evidence requires authorized exact RPC replay, not direct
table access or a new broad read endpoint. Existing candidate 90 containment
still revokes the unchanged writer signature and preserves both ledgers.

N5R-D2's replacement is checked by its caller before dispatch, but candidate
27/29 CAS is target-only. A cross-device replacement invariant would need
a separately reviewed server change; retain that issue for Review 1R.
Legacy broad DML and privileges are not removed here (N8/N9). No hosted
installation or activation, production caller changes, or private recovery
capacity work are included.

## Acceptance

Eight isolated database tests exercise exact invalid-value outcomes,
permanent rejection after legacy reconciliation, live-only removal,
stale/unknown errors, account isolation and revocation, failed ledger and
DML recording, atomic migration rollback and drift-safe installation.
Four disposable real Auth/PostgreSQL groups check preserved prior receipts,
concurrent exact rejections and independent owners, real tombstones,
failure rollback, and authorization waits/replay. Compare entire application
state, legacy rows, successful receipts, shared clock and grants before and
after each definitive rejection; only the separate exact ledger grows.
Compare the ledger too on replay and failure; do not demand a transactional
sequence rollback after attempted DML. Full existing CI and containment
checks must pass on the exact final PR head. N5R-F1 and N5R-F2 follow
separately, then N5R-G1/G2, Review 1R.
