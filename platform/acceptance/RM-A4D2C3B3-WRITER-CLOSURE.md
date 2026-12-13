# RM-A4D2C3B3 — shared writers, reminders, replay and identity closure

This is a **disposable PostgreSQL 17 rehearsal** following merged PR #252
(`757e2661fe327441f92c3c96783d633cd28365b6`). It does not authorize a hosted
installation, pair admission, cleanup, folder changes or activation.

Production remains **NO-GO**. The owner projection must return
`qualified=false`. The unresolved production records, 241 authoritative links
and four production folders remain outside the write scope. Nothing in this
rehearsal reads or changes those production records.

C3B3 supplies the remaining compatibility and guard evidence for C3B. **C3C
remains the separate final integrated qualification phase.** Passing this
rehearsal alone does not qualify production.

## Reviewed installation order

`rm-a4d2c3b3-foundation.mjs` checks the Git blob SHA of every candidate and
synthetic source fixture before installation. Its complete chain is:

1. Native candidates 01/03/08/09/10/11/12/13/14/15/16/17/18/19/20/23.
2. The exact shared privilege fixture and candidates 25/26/27/28/29/30/31.
3. Exact purchase, visit and recovery prerequisites, then 32/33/34/35.
4. Exact retired-place and scheduled-sweep prerequisites, then **the original,
   unchanged candidate 36**.
5. Candidate 21B, followed by the existing C3B1 source-checked compatibility
   adaptations for 22/37/38/41.
6. Source-pinned real reminder DDL, functions, policies and triggers.
7. C1, C2 and the repaired C3B2 retained-history extension.
8. The new disposable reminder compatibility and replay/identity prototypes.

Candidate 36 requires the exact original shared trigger baseline. Installing it
after the hold triggers would fail that check. This order preserves its original
strict validation rather than removing triggers or relaxing its allowlist.
Candidate 36's installation is bracketed by retained-row, receipt and shared
sequence fingerprints. Its legacy place RPC revocations, direct browser DML
restrictions and reviewed visit-sweep body are asserted. R019 audio and the 21B
legacy fences remain present.

No file under `operations/general-apps` changes in this phase.

## Real reminder source and bounded adaptations

The reminder fixture is derived from **Celeritas7/Akatsuki** at commit
`fc1e57bbf6d29b8f09909710b27ecbe15ddf677b`. Complete, byte-pinned SQL snapshots
and a source manifest are retained in `rm-a4d2c3b3-reminders/`. The chain covers
R054, R058, R062–R072 and R074, plus exact R018_A place/area prerequisites.

The source renderer keeps reminder tables, constraints, RLS, stable identities,
action history, conditions, recurrence and RPC validation. It omits the explicitly
identified Vault credential routines and automatic cron/network scheduling.
No provider credential, external delivery job or hosted resource is installed.
External push delivery itself is outside this rehearsal.

The real source exposed two compatibility problems that the earlier minimal
reminder fixture could not reveal:

- **Trigger order.** C2's `aa_rm_hold_c2_row` runs before R068's
  `assign_shared_task`, so a new reminder has no assigned root when C2 checks it.
  The new bridge validates exact function bodies, ACLs, trigger bindings and
  trigger counts, then atomically moves only the broadcast/rule row guards to
  `zz_rm_hold_c3b3_row`. They still run before the row is written and before all
  AFTER action-history, cleanup and recurrence triggers. The C2 catalog is
  updated to require the exact new bindings.
- **Temporary native identity.** Original R074 first registers the final source
  root, but its nested create call temporarily registers `legacy-broadcast:*`.
  C2 correctly refuses that as an unreviewed native Roadmap identity. The
  disposable bridge passes R074's already registered, authenticated-owner root
  through private, exact-source R070/R064/R058 copies. The insert names the final
  root immediately. It does not admit `legacy-*` as native identity or rely on a
  caller-controlled session setting. The original public R074 routine keeps its
  OID, signature, defaults and ACLs; its existing update path remains checked.
  The same explicit-root creator fixes R067's native arrival-rule-to-time
  conversion after that routine has selected the exact owned rule. Its public
  routine identity and privileges are likewise preserved.

All new private entry points are revoked from public, anon, authenticated and
service roles. The four reminder FKs into `akatsuki_tasks` match the original
reviewed definitions exactly. C3B2's full 16-entry incoming FK multiset remains
unchanged; no allowlist is broadened to make the real fixture pass.

## Retained replay and identity guards

Row triggers cannot intercept a successful retry that returns retained history
without doing any DML. The replay installer adds checked outer PL/pgSQL blocks
to the reviewed native, shared, publication, consumer, recovery and reminder
entry points. It first checks the installed source hash, then proves all
`pg_proc` metadata other than the body is unchanged. An evidence catalog records
the original and installed body hashes. No callable renamed baseline is left
behind as a bypass.

The 24-entry installer is tested against a changed body at every entry point;
each failed installation rolls back without leaving gates or catalog artifacts.
The evidence catalog also detects a missing or subsequently changed routine.
Traversal checks preserve the original RPC input byte limits and bound nested
history inspection before walking UUID values and keys.

The guards inspect only the request's relevant input, original receipt and
current authoritative records. They do not reject an ordinary operation merely
because another unresolved receipt exists elsewhere in the same account.
Ordinary exact retries and permitted deleted-task history continue through the
original validation. This does not turn an original denial into a success:
candidate 13, for example, still refuses an edit retry after the current task row
has been deleted, even though its private receipt remains intact.

Identity rules are deliberately explicit:

- Native task UUIDs must respect owner and active-hold boundaries; unresolved
  tagged tasks cannot use retained receipts to bypass protection.
- UUIDs found in receipt values or keys are possible dependencies, never pairing
  evidence.
- Source-only addresses resolve through complete JSON equality with an owned
  authoritative mirror pair. Changed opaque address fields are significant.
- Non-native tag keys are compared against exact serialized authoritative
  addresses. Components containing `/` are not split or guessed. A missing or
  ambiguous match refuses the operation.
- Titles, similar labels, substrings and arbitrary retained payload text never
  establish an identity.

New identity triggers check both old and new native/shared history and shared
state/suggestion images. The existing C1/C2 guards, private history guards,
candidate 36 restrictions and source RPC predicates continue to apply.

## Acceptance coverage

`rm-a4d2c3b3-closure-local.mjs` is used by both the local PostgreSQL test and the
real disposable Supabase acceptance job. It creates all source data and users
synthetically. The checks cover:

- The full pinned chain, four retained synthetic folder rows, source/receipt
  fingerprints, unchanged R019 audio and the original candidate 36 restrictions.
- Actual native edits, native and source tags, coupled publication, mirror
  receive/ACK and study receive/ACK/status receipts created before guard
  installation.
- Denial of historical no-DML retries after a task becomes unresolved; held,
  foreign, mixed-batch and unmapped source identities; no data or clock changes
  on those denials.
- Successful ordinary writes, exact retained retries, permitted deleted-task
  retries, owner-scoped source pairs and changed-request rejection.
- Roadmap places, Calendar, Sukkiri collections, purchase planning, place/visit
  writers and private recovery, alongside direct DML and retired RPC denials.
- Real reminder creation, update, action/condition history, retry and ownership
  behavior under the combined guards.
- Completion prepare/retry, aliasing, recovery discovery, exact server-reply
  reconciliation, retained completion after deletion and suppression without
  task resurrection.
- Anonymous denial, capability revocation, private helper ACLs and owner-only
  projection output with `qualified=false`.

## Running the checks

From `platform`:

```sh
node --test tests/rm-a4d2c3b3-closure.test.mjs
node --test tests/rm-a4d2c3b3-replay.test.mjs
node acceptance/full-stack.mjs --rm-a4d2c3b3-fixture
```

The first command executes actual PostgreSQL 17 SQL through the repository's
PGlite fixture. Its RPC adapter sets database roles and synthetic claims; it is
not a substitute for signature verification, Auth or PostgREST.

The second command uses the existing local-only stack runner with Node 22,
Supabase CLI 3.3.0 and a new disposable PostgreSQL 17 stack. It creates real
local Auth accounts and calls the RPCs through signed PostgREST requests. It
rejects hosted Supabase environment variables, uses only the generated local
container ID and HTTP origin, refreshes the schema cache explicitly, and removes
the disposable stack afterward. The new CI job is
`rm-a4d2c3b3-disposable-writer-closure`.

Both existing platform test workflows also accept pushes to the exact branch
`rm-a4d2c3b3-shared-writer-closure`. This supplies final-commit CI when GitHub
does not create the PR-triggered runs; the same jobs and checks execute. It
does not expand workflow permissions or add a production deployment path.

## Recorded local verification

The implementation in commit `0910ee07d04da06fd350c8d55b08a324620938d4` passed
the combined C1/C2/C3B1/C3B3 PostgreSQL test command: **6 tests, 0 failures**.
The shared C3B3 behavior harness completed **20 groups, 411 SQL calls and 176
SQL-level RPC calls**. The source-drift suite exercised all 24 guarded entry
points, including atomic rollback and installed-routine catalog checks.
This run used local Node 24.22.3 and PostgreSQL 17 through PGlite. Signed
Auth/PostgREST results must be read separately from the final-commit CI job;
the local result does not substitute for them.

## Preserved conservative boundaries

R074's original exact retry still performs its source metadata upsert before
returning the existing occurrence. The acceptance requires stable occurrence and
root identities and no duplicates. Unchanged-row proofs apply to actual no-DML
retry paths and denial groups, not to that source-defined metadata update.

An already recorded completion can replay and retain its removed-task history.
If a task is deleted **before its first completion reply is reconciled**, C2
still refuses the first `roadmap_done_receipts` write with
`42501 / RM_HOLD_INDIRECT_TARGET_UNAVAILABLE`. Prepare/discovery can describe the
retained state, but this prototype does not relax C2's requirement for a live
target when recording that first receipt. The denial and unchanged evidence are
covered explicitly. This boundary remains for C3C's integrated review; it is not
silently treated as a successful reconciliation.

Actual run results belong to the PR's final-commit checks and review evidence.
A Vercel deployment rate limit is a separate deployment status and is not an
acceptance result. The PR must remain unmerged for the owner's review.
