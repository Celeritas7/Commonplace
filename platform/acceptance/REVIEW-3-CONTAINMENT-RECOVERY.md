# Review 3 — recovery-safe incident containment

**1 December 2026 JST. Prepared correction only. No hosted execution, recovery,
restoration, enrollment, production cutover or activation.**

## Baseline and finding

Commonplace #222 is merged at `9093285ece16c47a3afc78e48cc481e5057b6c65`; its final CI passed 794 native
tests and 199 real disposable Supabase groups including cleanup. Roadmap #44
passed its exact-head tests but was still open when checked; that paired
caller merge remains a separate prerequisite. This correction is independent
of that merge. Candidate 34 is unchanged.

Candidate 90's historical recovery approval stop catches an UPDATE exception
and commits its result. The next transaction nevertheless sets the shared
maintenance pause. Candidate 34's exact owner/path recovery requires both
an enabled approval and the maintenance pause. Thus a failed approval stop,
silently suppressed update, or reapproval between transactions can make
previously blocked recovery eligible. The prior procedure is retained as
a source-derived disposable witness, not an operator procedure.

## Correction

- Keep recovery approval shutdown independently committed, even if the
  pause control is absent. Lock the optional registry against concurrent
  edits, disable enabled rows only, and confirm none remain enabled.
  A wholly absent candidate 34 is optional; a missing approval registry
  with retained recovery functions/receipt table is incomplete.
- Before pausing, lock the control row, then the approval table in the
  same order used by candidate 34. Require successful prior approval
  closure and recheck current enabled rows. Hold the pause on failure,
  drift or inter-transaction reapproval. Check the saved pause and
  approval state again within the transaction, rolling back a pause that
  does not meet its postconditions. Use bounded lock waits.
- Continue independent signup, Edge and explicit RPC stops and report
  incomplete containment after their commits. Never automatically
  unpause a preexisting incident or claim that failed containment
  stopped a previously active recovery path. Do not delete approvals,
  restore rows, regrant legacy writes, alter the recovery functions,
  change historical receipts or reset sequences.

The operator remains responsible for exclusive custody and preventing
concurrent privileged administration after a committed stop. No SQL can
protect against arbitrary postgres changes. This procedure does not freeze
all legacy hub writes, privileged jobs or external consumers. A failed
approval or pause component is an explicit HOLD requiring separately
authorized operator reconciliation, not permission to run recovery.

## Acceptance and limits

Native tests retain the historical failure witness and exercise exception,
suppressed UPDATE, inter-commit reapproval, unexpected pause-trigger
side effects, partial optional-candidate state, independent RPC revocation
and successful retry with original rows, approvals (apart from enabled),
backups, clocks and receipts preserved. Existing no-candidate and missing
pause regressions remain. The full disposable stack extends the existing
final incident group: suppress the approval UPDATE, require an incomplete
result with the prior pause unchanged and other stops committed, remove only
the synthetic fault, rerun the same procedure without regranting access,
and retain the original containment/replay assertions.

All exact-head CI, including stack cleanup, is required before manual
merge. These are source, synthetic SQL and real disposable results, not
hosted restoration or physical-device qualification. G0 stays NO-GO.
Broader owner/account isolation, legacy hub/writer/privileged-job
dependencies, pending/rejected work, caller integration and authentication,
offline and capacity review remain within Review 3; N10 follows its closure.
No changes to the protected reference PRs or separate Calendar/Sukkiri
feature proposals.

## Fixture correction

The initial CI run at `ba5a6b94047b0fc75dabcaf384c891fc54cdc8b4` passed isolated security and the
preceding disposable groups, but failed before the new incident assertions:
the synthetic suppressed-update trigger had malformed dollar delimiters.
Disposable stack cleanup passed. Both native and real-stack tests now read
the same exact fixture SQL and cleanup file. This changes no containment
procedure, expected denial, historical witness or security assertion.
Require the full exact-head CI rerun and successful cleanup before merge.
