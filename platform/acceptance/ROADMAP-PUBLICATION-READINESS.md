# G0 N4A — Coupled suggestion publication

Preparation only. Candidate 26 follows merged Roadmap N3 (#40). No hosted
installation, activation, enrollment or restoration is authorized. N4 is split
into N4A (server contract) and N4B (copied caller and durable UI recovery).

## Contract
The earlier source loop inserts a private suggestion, then separately puts or
removes the shared banner. A crash or concurrent writer can split those effects.
The candidate uses a combined version of the exact latest owned private
suggestion (ordered by server made_at and id) and full shared banner snapshot.
The new owner publication gate and the existing shared-path gate both start
empty until an explicitly authorized operator enables them. Reads and writes
recheck verified nonanonymous identity and pause. Table locks serialize legacy
row insert/update/delete during the transaction; they are intentionally
conservative and bounded. No app string attests independent sender authority.

- ga_roadmap_publication_read(): exact current state, combined revision, owner.
- ga_roadmap_publication_write(expected_revision,change,request_id): one
  operation and stable UUID. Old version returns conflict/current with no
  mutation. Exact committed retries return original applied revision and current
  state; changed request bytes or old shared-only receipt need review.
- publish: {op:"publish",replace_reason:null|string,suggestion:{id,task,
  rm_task_id,task_updated_at,title,level,ctx,tone_step,say,until}}. Validate the
  current owned task, exact checked mirror pair or native ID, task timestamp,
  active flags and bounded inputs. Use server time for made_at and accept an
  expiry up to 90 minutes ahead. Derive public banner only from the saved row.
- sync: {op:"sync"} republishes a currently live exact private suggestion, or
  clears its external banner if native. No new suggestion record is invented.
- clear: {op:"clear",replace_reason:null|string} leaves a tombstone, preserving
  history. A live external suggestion cannot be silently cleared. Explicit
  replacement of a live unanswered suggestion permits only the two existing
  context reasons. Started suggestions cannot be replaced while live.
  Expired unanswered records are marked missed in the same transaction.
- A new native suggestion clears the external banner. Unknown legacy live
  banners are refused for explicit reconciliation, not adopted or erased.
  An exact previously coupled receipt also identifies its banner if a later
  suggestion deletion removed the private row; clearing does not recreate it.

The reviewed candidate 23 generic writer implementation and receipts are
retained in ga_private. Its public wrapper denies generic writes to
roadmap_now/suggestion; other reviewed targets still use the identical
implementation. No broad legacy table-grant closure is attempted here.
A private publication receipt, optional previous-row transition, new private
row and banner mutation commit or roll back together. PostgreSQL sequence gaps
from rolled-back writes are normal; rows and receipts must be unchanged.
Containment independently revokes the two new public APIs.

## Verification and boundaries
Synthetic tests cover default-deny, native/external scope, exact task/address,
stale private/banner versions, replay, unknown legacy rows, receipt failure
rollback, installation drift, the answer-compatible UTF-8 ID bound, first native
publication, and task-tag/place writes with receipt replay after relocation.
Disposable real-Auth acceptance exercises
concurrent exact retries, competing requests, rollback, native replacement and
revoked replay.
Normal and isolated acceptance CI on the final PR head are required.

The next N4B must use the combined read/prepare/write/render/confirm flow and
preserve old pending publication bytes; do not enable the old two-write tick.
N4A does not change existing answer/completion consumers or attest ranking
accuracy. The C4 no-reply contract difference remains a separate release
blocker; resolve it before coordinated suggestion activation. N5 and legacy
permission closure stay separate. Hosted/device acceptance remains outstanding.
