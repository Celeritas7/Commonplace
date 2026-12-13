# EA-5R7 Step 4 — original worksheet recovery and conflict resolution (review only)

Branches from verified main `a080081` after PR #316 landed Step 4 PRs
#311–#315. No hosted installation, provider change, deployment or activation.
Disabled by default behind an explicit `originalRecovery` review flag that
requires `originalSync`.

## Server revision recovery (read only)

- New review route `/learner/offline/v2/original-recover` accepts only
  `{op:'load',scope,target}` with the retained row's signed lease and item
  proof. The gateway reuses the exact original-sync checks, now shared in one
  helper: same owner, package and section; current approved access and expiry;
  assigned scenario; and rebuilt lesson bytes equal to the signed proof. A
  changed lesson is still a conflict (HTTP 409); there is no target migration.
- The SQL wrapper `http_learner_offline_original_recover` repeats current
  policy mask and expiry, then delegates to the reviewed exact-target `load` of
  `http_learner_original_learning` under the incumbent member lock. It returns
  the latest server revision and checkpoint, or revision 0 with no record.
- Nothing is written, rebased or resolved on the server. No new table, role or
  grant; the wrapper has no direct execute grants.
- Forward and rollback extend and restore the exact supplemental dispatcher,
  guarded by its source and authority. Rollback removes only the recovery
  wrapper and keeps every committed record. Hosted stores and transports do not
  expose the operation; the transport refuses any operation other than `load`.

## Device conflict resolution

- A retained save conflict that reports a server revision shows in a
  "Worksheet conflicts" list. **Get server copy** reads the server copy,
  validates it against the verified lesson catalog and the 32 KiB checkpoint
  bound, and stores it on the conflict row. It replaces nothing.
- **Keep device copy** queues one new save of the newest device checkpoint at
  the recovered revision. The existing CAS writer still refuses it if the
  server moved again, which produces a fresh conflict.
- **Keep server copy** makes the recovered checkpoint the one this device
  restores, and later saves chain from the recovered revision.
- Either way, the conflicting row and all of its held dependent saves are
  marked `resolved` and kept with their commands and the recovery copy. They
  stay in the export (without tickets or proofs). Nothing is pruned.
- Conflicts from a changed lesson (no server revision) are not resolvable here;
  the device copy is kept for export.
- Generation-fenced transactions, owner isolation and the 2,000-row / 16 MiB
  retention bounds are unchanged. Another account cannot see or resolve the
  journal.

## Acceptance in this candidate

- Disposable PGlite: predecessor absence, forward, route refusals (foreign
  origin, stale context, other owner, other scope, write commands, cross-lease
  proof), recovered revision 2 for a preexisting worksheet, expired-lease
  provenance, revision 0, scenario change denial, changed-packet conflict,
  read-only ledger witness, replacement through the existing CAS (revision 3)
  and stale replacement conflict, SQL mask and expiry denial, direct execute
  denial for all client roles, and exact rollback with records preserved.
- Browser: preexisting online revisions conflict with a fresh device chain;
  explicit server-copy retrieval leaves server and device unchanged; keep
  device copy synchronizes the newest checkpoint as revision 3; a later
  online save from another device conflicts again; keep server copy restores
  that copy offline and the next save becomes revision 5; the export retains all
  three resolved saves and the recovery copy; another account sees nothing.

Remaining Step 4 work: consolidated offline integration and rollback
rehearsal across all Step 4 operations, then physical-device acceptance on
Windows, Android and iPad. Exact-head CI is required.
