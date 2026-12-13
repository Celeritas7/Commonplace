# G0 N5A — Calendar and Sukkiri shared server contracts (29 November 2026 JST)

**Preparation only.** Candidate 27 follows reviewed 01/03/23, including the
qualified state guard, and is compatible with the N4A candidate 26. No
production migration or caller is changed. Shared activation, hosted
installation and enrollment remain on hold; restoration remains deferred.

## Original contract evidence

The [writer inventory](shared-writers/AUTHORITY-AND-CUTOVER.md) identifies
W-CAL, W-SK and W-SHRED. Revalidated source commits:
- Calendar `bdfd80e296adc45e995422ebabedb22317b32012`: `js/cal-adapter.js`,
  `js/sukkiri.js` and `js/akatsuki-client.js`.
- Sukkiri `1f4ec8c8cf215dbc3210ed0374eb31d319a2de85`:
  `js/adapters/sukkiri-adapter.js`, `Sukkiri.dc.html` and the copied SDK.
- Akatsuki inventory commit `902a6670676db8ae1cad282cb81f1ad83373038c`:
  R009/R026 shred and owner mapping. The captured trigger remains installed in
  the historical catalog; this is not a live-row inspection or a deployed-caller audit.

The original scalar paths are away (array), done/block (boolean maps),
overrides (due/before/after/skip map), show/wm (booleans), all owned by cal.
Calendar digital cycles use key sk_ + value.id, whereas Sukkiri home cycles
use key = value.id (already sk_-prefixed). R009/R026 can have produced
sk_ + value.id for home cycles too. A historical key is not renamed, copied,
or normalized. A duplicate live identity, or a new key aliasing an existing
tombstone identity, needs review. Only Sukkiri owns shared garbage; Calendar
local fallback stays local. The Sukkiri adapter publishes rules only when at
least one has scheduled weekdays; its forced push is not authority to bypass
reviewed versions.

## RPC contract

The complete target is {doc:"calapp_sukkiri",app:"cal"|"sukkiri",path,key}.
Per-owner/per-app/per-path capabilities start empty; app is a resource label
not proof of sender identity. The verified nonanonymous Auth UUID owns the
row. Locks on the shared pause, verified Auth user and capability cover the
transaction; the shared candidate-23 advisory lock and state relation locks
also serialize legacy DML. Read/list/write and exact retries recheck all
authorization. No client table privileges are granted to access or receipts.

| RPC | Result |
| --- | --- |
| ga_calendar_shared_read(target) | Exact owned record, complete target and opaque full-row revision; absent = null record/revision. |
| ga_calendar_shared_list(app,path) | Ordered owned row snapshots including tombstones, for reviewed key discovery, not a deletion instruction. |
| ga_calendar_shared_write(target,expected_revision,change,request_id) | Explicit put, reviewed existing item remove, or explicit migrate_garbage on the legacy scalar. Conflict returns current owned snapshot, makes no mutation or receipt. |

All use protocol calendar.shared.v1. A successful write returns saved,
replayed, applied_revision, applied_items (empty except scalar migration), and
current snapshot. A saved UUID is bound to the owner, full target, original
revision and exact JSONB change; changed replay is refused. Exact retries
return original proof and current row without replaying mutations. Caller
must durably retain original intent and UUID, show the current record before
closing, and explicitly review a new revision before preparing a new UUID.
JSONB change limits: 32,768 UTF-8 bytes and depth 20, after original receipt
lookup. The candidate 27 bounds refusal happens before row or sequence mutation;
a bare 22023 is not durable proof of the complete request history. See
[candidate 29 rejection evidence](CALENDAR-REJECTION-EVIDENCE-READINESS.md)
for the later exact terminal contract. Other
errors, including timeout/lost response, need reconciliation. Invalid target,
shape or stale version also allocate no sequence. Record/receipt mutations
roll back together if a write or receipt fails; PostgreSQL sequence gaps
after attempted writes are expected and are not record loss.

Whole-value scalar deletion is not part of the reviewed Calendar writer
contract. Removing an absent item is refused rather than reserving the shared
cycle namespace. Tombstones of actual items keep their original values and
versions, and recreating an item requires its reviewed tombstone version.
The scalar and each item retain exact optional fields; no implicit data merge
or bulk collection overwrite.

## Historical garbage reconciliation

Legacy scalar (key "") is readable, not blindly writable. An active scalar
blocks all item mutations (original committed receipts still replay). The
explicit migrate_garbage operation accepts its exact current version, requires
no existing item rows (including tombstones), validates the original array
and every stable ID before writing, and atomically inserts exact item rows,
tombstones the scalar retaining its original value, and saves one immutable
receipt with the complete applied item snapshots. Null/empty legacy scalar
can be explicitly retired without publishing rules. Mixed representations,
duplicate/malformed identities, unscheduled-only nonempty arrays, oversized
or deep values refuse conversion with no mutation; no guessed deduplication,
replacement, or cleanup. Mixed cases remain a separate operator/owner review
before N5C activation. Historical scalar resurrection by a legacy client
reinstates the hold. The scalar receipt is not an automatic restore facility.

N5B/N5C must implement owner-bound durable pending intent, reviewed list/row
versions, account epochs, explicit conflict and legacy review, and appropriate
local fallback. These server APIs do not migrate any app caches or queues.
Legacy direct DML, old whole-payload shred triggers, deployment and old offline
clients still exist. They can change rows after a save; full safety requires
N8/N9 and final cutover. No independent app attestation is claimed.

## Acceptance

PGlite cases and real disposable Auth/Postgres acceptance exercise empty
gates, exact source shape, both app scopes and owners, explicit keys, conflicts
and concurrent replay, stale legacy writes, version/tombstone behavior,
historical keys, scalar reconciliation, bounds, private access, revocation,
installation drift and failed receipts. Complete isolated and normal CI on the
exact PR head are required. Candidate 90 includes the new optional RPCs in
containment without removing receipts or records. No acknowledgement stream
is used here; C4-R remains required before final G0 acceptance, not a SQL
dependency of these document contracts.

### N5A-R1 — Real Auth test snapshot correction

PR #173's corrected head and merged main both passed the default-gate,
concurrent exact-retry and account-isolation group, but the next N5A group
stopped with a JavaScript TypeError (reading revision of undefined). The
winning value was assigned from ga_calendar_shared_read, whose result is a
snapshot with revision at the top level; only the write RPC has a current
snapshot envelope. Use newer.revision for the stale removal test. Assert the
read protocol/owner/target/revision, equality of both competing responses with
the winning read, changed legacy value/revision, the exact stale conflict
response and unchanged complete rows, legacy data, receipts and sequence.
The existing tombstone, replay, authorization and later acceptance groups
remain required. No candidate SQL, migration, caller or hosted state changes.
N5B stays blocked until complete exact-head CI passes.

Failure evidence: [PR #173 isolated acceptance](https://github.com/Celeritas7/Commonplace/actions/runs/46241485633/job/141279054158)
and [merged-main acceptance](https://github.com/Celeritas7/Commonplace/actions/runs/46241924907/job/141280428038).
