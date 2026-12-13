# C4-R-A — exact no-reply acknowledgement server contract

**Review candidate only. No hosted SQL, enrollment, deployment, restoration or activation.**

N9 #214 final head passed 769 native tests, 335 browser tests and 183 real
disposable Supabase integration groups. The protected reference PRs stay
unchanged: Commonplace #150 at `38ec44a76d9b4824d0b0532e8be09742a27a60cd`;
Roadmap #32 at `cee46bbd4d365d35d49413b4d258c1898eaad1d7`;
Calendar #4 at `66223df4e7931225de8513a2f2931bc5d64ae692`;
Sukkiri #4 at `2da38f3cf75c4e73c986f409729797df44b9e8c8`.

## Source reconciliation

Akatsuki main `11e03b3b7a77f72fab3dbdc11c6b351657e6115b`:
R022 `sql/akatsuki_card_roadmap_R022.sql` blob
`3898383f74a4abccf288ced8c0b2e6545333dd7c` declares
`suggestion.answered` metadata `no_reply:true`, seven source names,
and one answer per app/suggestion. R020 `sql/akatsuki_card_jlpt_R020.sql`
blob `6bbbce6669a1f19afe816b60aefc05e5f6f5d86d` and R020 C1
`07254a5657adba5b9fa9ff3b1fb2a7b2c9778f9a` declare study reports,
not a reply schema. The unrelated task.done/task.skipped request/reply
contract remains unchanged.

The retained main candidate 22 writes an invented public reply and
reply sequence and returns the retrying device's proposed day as answer
evidence, even when the first receipt fixed another day. #150 instead
retains no-reply private acknowledgement and normalized first receipt.
#32 uses that shape. Its study status check and current main's separate
receipt_outcome/current outcome must be reconciled, not replaced with
an unchecked delivered flag or current-view outcome.

## Candidate 37

Guard the exact current candidate-22 signatures/bodies/settings, dependent
catalog, private ledgers, owner/role/grant boundaries and existing private
implementations. Add a nullable normalized column without backfill.
Fresh suggestion receives retain the exact candidate-17 receipt including
its first logical day and raw source/address/key evidence. Validate the
seven reviewed sources and the raw reason byte bound (4096 before trim).
Return normalized, not a later echoed answer. Preserve candidate-20's
separate original receipt outcome and current view outcome for studies;
validate complete stored study evidence.

Keep the five public signatures, private gates, native local-answer
wrapper, and old candidate-17/20 grants unchanged. Fresh ack changes
only original event status, delivery time and retry schedule; no public
reply, no reply_seq, no nextval. Store exact private result
`{seq,kind,status:"delivered",outcome,replayed:false}`; replay returns
that same evidence with replayed=true. Status checks the exact receipt
and revalidates application evidence through the already-received replay
branch. Keep the old owner's target/effect checks, strict initial follow-up
confirmation and monotonic cursor. Later changes to follow-up delivery
status do not rewrite a committed original acknowledgement; changed
follow-up evidence still holds replay. No app string authenticates a
separate sender.

Existing reply-bearing candidate-22 acknowledgements and old suggestion
receive receipts without normalized proof are held for explicit
reconciliation, not converted, deleted or re-acknowledged. A pending
old study receive may finish only when its existing exact study evidence
and original outcome match. Old unchecked delivered rows remain refused.
No automatic data changes or approval of historical ambiguity.

## Acceptance and next bounded work

Keep every original candidate-22 historical test and N9 intact.
New native cases verify upgrade preservation, first-day replay, strict
source/raw-byte bounds, exact no-reply and status receipts, distinct
study outcomes, tampered evidence, rollback without sequence
consumption, drift and revocation. The real disposable stack runs the
old candidate-22 witness first, then 37 after N9; fresh consumer scopes
use existing signed synthetic accounts with no previous consumer data.
Test concurrent ack, later same-address event, exact skip effect,
logical-day replay, study/cursor behavior, receipt rollback, committed
revocation, tampering and containment. No real hosted data or device
qualification is implied.

[C4-R-B](C4-R-PAIRED-CALLERS-READINESS.md) updates the actual prepared Roadmap consumer and JLPT caller
against this exact result, preserving main's stronger outcome checks,
all pending journals and original event/owner verification. Old clients
must fail closed; do not cut over server and caller independently in
production. Compare reference #32 regressions and qualify the upgraded
pair together. Calendar #4 / Sukkiri #4 reference-specific regression
review remains outstanding (do not merge or alter those drafts).
Review 3 and N10 follow C4-R. Existing legacy hub request/link/cursor
mutation authority is not eliminated by this receipt check; full
privileged/deployed caller and hosted reconciliation, and physical
devices remain separate NO-GO activation gates.

### Initial real-backend acceptance correction

At the original PR head, all 775 native tests and 344 browser tests passed. The disposable PostgreSQL suite completed all earlier groups through N9 and the candidate-37 installation/preservation check. It then failed while inserting synthetic vocabulary rows: the generated VALUES list contained one extra opening parenthesis before the individually parenthesized tuples. Correct only the fixture SQL assembly. Candidate 37, its security checks, and all acceptance assertions remain unchanged. The corrected head requires a complete real-backend rerun before merge.

### Disposable stack shutdown correction

At `219ad3a859376f964e05708742c3ac538d00a1fb`, all 187 real Supabase
integration groups passed, including all four C4-R-A groups. The job then
failed during teardown with `failed to stop container: exit 1`.
The runner signaled `functions serve` and immediately stopped the stack;
CLI 3.3.0 removes the Edge container during the serve process's shutdown,
which can race the stack stop's container listing and stop operations.
Track the child close event from spawn and await bounded shutdown before
the existing project-scoped stop. Genuine cleanup failures remain fatal.
Process lifecycle regression tests cover the shutdown ordering; the corrected
commit still requires the complete disposable stack run, including cleanup.
