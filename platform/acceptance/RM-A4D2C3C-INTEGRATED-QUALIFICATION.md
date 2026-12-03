# RM-A4D2C3C — integrated server qualification

This phase continues merged PR #255 at
`14acc0758b081584780da9752ef49d03f2a393f9`. It qualifies the combined implementation
in a fresh disposable PostgreSQL 17 stack for the next staging UI phase.

**Production remains NO-GO.** Both the owner projection and the acceptance result
retain `qualified=false` / `productionQualified=false`. No hosted inspection,
installation, role change, recovery, pair admission, cleanup, folder change,
scheduler change or activation is part of this phase. Production candidates under
`platform/operations/general-apps` remain unchanged.

## One complete installation

The C3C runner invokes the entire C3B3 acceptance harness once and continues on
that same database through a narrow `afterClosure` hook. It does not recreate a
smaller fixture for its concurrency checks. Existing C3B3 callers still run all
their original checks and return the same result.

The installation includes the pinned 33-candidate chain, original candidate 36
before additional hold triggers, 21B replacing 21, the reviewed compatibility
adaptations for 22/37/38/41, real source-pinned Akatsuki reminders, C1/C2/B2 hold
guards, and all 24 B3 replay guards. Four original synthetic folders, retained
requests and receipts, and R019 audio evidence are carried through the run.

All users, task identifiers, events, review references and data are synthetic.
The existing stack runner requires its pinned CLI, rejects hosted environment
variables, targets only its generated local container and HTTP origin, and
cleans up the stack on success or failure.

## Confirmed reminder identity follow-up

The original C3C implementation was merged in PR #256 at
`4774108378a70a2ba5c742b05e8767a647619d3e`. A subsequent regression reproduced a
specific omission in its inherited reminder chain: adapted R074 called private
creation helpers and returned exact requests before reaching the B3 identity
preflight. An unconfirmed current user could therefore update retained root
metadata on retry or create a reminder on another owned native task. An edit
through existing R070 and direct R064 requests already refused that identity.

The additional disposable installer pins the exact original preflight and
adapted R074 bodies, replaces only those two bodies, and checks that their OIDs,
signatures, defaults, owners, execution configuration and ACLs remain identical.
It introduces no database routine, alias, table or grant. Original candidate SQL,
reminder sources and B3 prototypes remain unchanged.

R074 now calls the existing reminder preflight before its first metadata write
or early return. The preflight locks the current confirmed, non-anonymous Auth
row with `FOR SHARE`, so an admitted transaction and a concurrent confirmation
revocation have an observed order. The original ownership, source identity,
hold and retained-history checks still apply. The final catalog independently
requires the exact corrected body hashes in addition to its full comparison.

A separate synthetic actor proves positive creation/edit/retry controls, then
checks all three R074 paths and R064 retry/new-request controls after confirmation
revocation and with an anonymous Auth record. Each refusal requires
`42501 / RM_HOLD_REPLAY_READ_DENIED`, null data and unchanged application rows,
history and clocks. SQL-level anonymous-claim probes and an unauthenticated
request also refuse. Sequential probes restore the exact original synthetic
Auth fields. The real concurrent probes use this separate actor and finish with
it unconfirmed; the two existing closure owners are unaffected.

## Independent admission evidence

C3B3 deliberately ends with several synthetic capabilities revoked. C3C retains
their exact original rows, enables the two disposable actors long enough to
establish successful controls, and tests each prerequisite separately. It
restores every original capability row afterward.

| Disabled prerequisite | Previously successful request tested |
|---|---|
| Global Roadmap pause | Native edit, shared write, mirror receive, hub ACK, completion prepare, coupled publication and study status |
| Mirror access | Exact mirror receive and completion prepare; independently, the other owner's exact source-tag write |
| Hub access | Exact mirror ACK |
| Completion access | Exact completion prepare |
| Exact shared scope | Exact native/source tag write |
| Publication access | Exact coupled publication |
| Exact consumer scope | Exact study status |
| Exact study source | Exact study status |

Each denial requires `42501` with null API data and unchanged rows, receipts,
hold decisions, capability records and shared sequence. Re-enabling that one
prerequisite must restore the original retained result without another write.
This establishes the effect of each gate; simultaneous revocation is not used
as evidence for independent admission.

## Owner projection and recovery review

The authenticated projection is restricted to `owner_id`, `qualified`,
`revision` and `records`. Each record contains only `task_id`, `state` and
`row_digest`. Private review references, decision IDs, before images, source
addresses and another owner's records stay out of the response.

The integrated checks verify deterministic repeated reads, exact owner
separation, unconfirmed/anonymous identity refusal, explicit conflict states,
stale owner/digest rejection, committed hold visibility, rollback
invisibility, current writer checks after a stale read, protected ancestor
cascades and exact separate release audit. A released unpaired tagged record
returns to `unresolved`; release does not confer write or mirror admission.
The retained task image and both review decisions remain intact.

The revision is a digest of the visible snapshot. Returning to the same state
can produce the same revision. It is neither a monotonic audit number nor an
authorization credential. The staging UI must continue to rely on current
server checks and must treat `qualified=false` as a closed activation gate.

## Catalog and role qualification

The catalog rehearsal validates the complete hold-trigger bindings and private
helper authority, incoming FK definitions, retained B3 routine evidence and
the original R019 evidence. It establishes a reference only after the trusted,
source-pinned combined installation has passed its explicit invariants.

Temporary negative cases change one catalog or privilege condition inside a
transaction, require the qualification assessment to refuse that state, then
roll back and prove restoration. This includes name-preserving wrong trigger
bindings, missing/disabled/extra guards, routine authority changes, hidden
column privileges and role drift. The comparison is a disposable evidence
checker. It is not a deployed runtime guard and does not claim to constrain a
privileged administrator who can alter the database.

## Real concurrent sessions

The signed local job uses independent PostgreSQL connections and signed
PostgREST calls on the fully installed graph. Private synthetic barriers are
bounded, and `pg_stat_activity`, `pg_blocking_pids` and advisory-lock observation
prove the required ordering before a barrier is released.

The cases cover new native/shared/reminder work and retained no-DML retries
while the same owner has an uncommitted hold, independent-owner progress,
hold/native rollback, row-first inversion, control/access-first inversion,
stale isolation refusal, and a committed revocation while a signed retry is
already waiting. A race passes only with its exact expected outcome, including
`40001 / RM_HOLD_RETRY_CURRENT_OWNER` where specified. Deadlock, timeout,
schema-cache and transport errors cannot count as permission or retry evidence.

The identity follow-up adds three observed Auth-row races after the original ten
concurrency groups. A replay waits behind an earlier revocation and succeeds
only if that revocation rolls back; an admitted replay retains the verified row
until its request finishes and a competing revocation can commit; a replay
waiting behind a committed revocation rechecks the current row and refuses.
These workers use authenticated SQL roles with explicit local JWT claims. Signed
PostgREST controls independently prove refusal of subsequent R064 and R074
requests with the still-valid synthetic session. All seven additional workers
must finish and both private observer objects must be removed before the final
catalog can pass. The other owners continue to make progress.

Sequence invariants are asserted only on the tested preflight and retained
paths. PostgreSQL sequences are not generally transactional; this phase does
not turn a blanket claim of sequence rollback into an acceptance condition.

## Explicit completion boundary

The complete B3 completion checks execute inside C3C and remain distinct:

- A completion already recorded before task deletion can replay retained
  history without recreating the task.
- If deletion precedes the first completion reconciliation, C2 still refuses
  the new receipt with `42501 / RM_HOLD_INDIRECT_TARGET_UNAVAILABLE`. The request
  stays open, the task stays absent, no receipt is inserted, and retained
  evidence is unchanged.

C3C also verifies that the latter open request survives all subsequent checks.
This is a deliberately refused recovery case, not a successful reconciliation.
The staging interface must display it as blocked/review-required and must not
silently clear the pending request or fabricate a completion.

## Running and interpreting evidence

From `platform`:

```sh
node --test tests/rm-a4d2c3c-identity.test.mjs tests/rm-a4d2c3c-integrated.test.mjs
node acceptance/full-stack.mjs --rm-a4d2c3c-fixture
```

The first command reproduces the original accepted retry and metadata write,
then verifies the correction. It runs actual PostgreSQL 17 SQL through PGlite and a
database-role RPC adapter. It covers the full B3 behavior plus C3C admission,
catalog and owner/revision cases. It explicitly reports
`disposableAccepted=false`: it cannot prove Auth signatures or independent
connection concurrency.

The second command is the dedicated
`rm-a4d2c3c-disposable-integrated-qualification` CI job. It adds real local Auth,
signed requests and independent concurrent sessions. A completed run emits a
`C3C RESULT` and a counted `PASS` summary; cleanup must succeed separately.
Even that accepted result retains `productionQualified=false` and
`projectionQualified=false`.

The existing foundation, packaging, broad local Supabase, previous phase,
Excel, browser and offline checks remain enabled. Exact implementation-commit
results and links belong in the PR review evidence. A Vercel preview or its
rate limit is separate from database qualification.

## Next boundary

After the final implementation commit passes and the owner merges the PR,
continue to **RM-A4D2D staging UI** using synthetic evidence. Implement the
current owner/state/revision contract and blocked recovery behavior without
opening production gates. Any hosted inspection, actual disposition/recovery,
installation, admission, folder change or activation still requires its own
previously established approval boundary. Do not merge this PR automatically.
