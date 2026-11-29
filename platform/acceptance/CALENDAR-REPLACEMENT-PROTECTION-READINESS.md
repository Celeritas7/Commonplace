# R1R-A — Atomic garbage replacement protection (candidate 30)

**Preparation only. No hosted install, enrollment, activation or restoration.**

Review 1R reproduced two real signed connections removing both the original
garbage rule and its replacement: candidate 29 CAS bound only each deletion's
target. R1R-A changes the existing writer RPC's validation, not the caller,
read contract, ordinary application storage, or production permissions.

## Wire and compatibility

Use the unchanged `ga_calendar_shared_write(p_target,p_expected_revision,p_change,p_request_id)`
signature. The fresh removal change for any Sukkiri garbage **item** is:

```json
{"op":"remove","replacement":{"key":"g_paper","revision":"0123456789abcdef0123456789abcdef"}}
```

`p_target` and its expected revision still identify the original live item.
The guard is an exact, distinct, nonempty safe item key and the 32-character
lowercase revision from a reviewed owned Sukkiri garbage snapshot. The
server constructs the replacement target itself; the guard cannot nominate
another owner, document, writer or path. The replacement must be live,
configured with at least one weekday, have matching identity and revision,
and pass the existing value checks and Calendar garbage renderability
(shape, safe key, optional short/icon/color). No implicit replacement,
scalar removal, guessing, selection or substitution is performed.

All fresh garbage item removals require the guard, including ordinary
removals: the old bare payload cannot distinguish a held deletion and
would otherwise bypass the invariant. A local-only fallback or inability to
review a configured replacement must not publish a removal. Cycle removal,
puts, explicit legacy scalar conversion, the other reviewed operations,
and the 32,768-byte/depth-20 input bounds remain unchanged. A live legacy
scalar still requires reconciliation. R1R-A2 must adapt **all** new garbage
removals, retaining D2's stronger local held-deletion provenance; this is
a deliberate safety requirement, not a new hosted rollout.

## Exact outcomes

| Code | Meaning |
| --- | --- |
| replacement_required | Missing, malformed, extra, self-referential or otherwise invalid replacement guard |
| replacement_changed | Reviewed replacement is absent, stale, tombstoned, unconfigured or fails the reviewed renderability check |

Only the explicit pre-DML validation block writes a terminal rejection.
A stale target revision still returns conflict first. Unauthorized,
unsafe-snapshot, out-of-envelope, lock/transport and unexpected DML
errors remain nonterminal. The two new reasons extend the private existing
ledger CHECK; all original reasons, records, UUIDs, bounds and ACLs are
preserved. No new RPC/helper or public grant. Candidate 29 successful and
rejected receipts (including old bare removals) are consulted before fresh
validation; replay preserves exact original change/UUID and current target
snapshot. Fresh old bare requests receive replacement_required; old
unmodified Sukkiri rejects the new status/code and retains its pending
intent until separately reviewed R1R-A2 compatibility is available.
Never rewrite an old attempted UUID to add a guard. A corrected removal
requires a fresh review of target and replacement and a new UUID.

The existing owner advisory transaction lock and state table SHARE ROW
EXCLUSIVE lock serialize validation, target DML and receipt with competing
RPCs and legacy state DML. Recheck the exact replacement again after target
mutation and receipt recording, outside the rejection block; unexpected
in-transaction changes roll back rows and receipt, not a false terminal
rejection. As before, failed attempted DML can consume sequence values.
Two guarded opposite removals cannot both save: the loser sees its reviewed
replacement tombstoned. A rejected UUID never later becomes saved.

## Installation and scope

Candidate 30 is outside automatic migrations. It pins candidate 29 writer,
validator and previous scope/read/list/collection routines, owners,
settings, ACLs and state trigger/catalog; compares the exact existing
rejection table columns/defaults/constraints with a temporary empty
reference, then extends its reason constraint atomically. No rows, gates,
Auth state, legacy privileges, application code or reference PRs modified.
Candidate 90 already revokes the unchanged write signature and preserves
both ledgers. Apply only to disposable local fixtures in this phase.

This invariant guarantees the exact replacement at the removal's commit,
not a permanent remote nonempty schedule: later authorized puts may
unconfigure it, and legacy direct DML can still change rows after commit.
N8/N9 privilege closure and R1R-B producer/consumer validation alignment
remain required. It does not repair arbitrary legacy malformed collections,
or claim full runtime/physical-device/hosted qualification.

## Evidence

Preserve the historical candidate-29 combined review and its reproducible
defect witness; install candidate 30 **after** that review in the same guarded
disposable stack. New tests invert the server invariant with real signed
opposing guarded removals, a legacy UPDATE holding the relation lock,
stale/foreign/unguarded guard refusal, exact old/new outcome replay, owner
revocation and whole-state/clock/receipt/ledger preservation. Native tests
also cover invalid shapes, renderability, drift-safe installation and
unexpected same-transaction replacement/receipt failures. Do not count the
old candidate-29 witness as a candidate-30 failure or as a safety pass.
R1R-A2 will exercise the actual upgraded Sukkiri caller; Review 1R-R
will replace/re-run the combined current-candidate acceptance with its
appropriate invariant assertions before N6. Hosted activation stays NO-GO.
