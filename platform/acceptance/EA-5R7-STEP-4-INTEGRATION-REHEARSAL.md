# EA-5R7 Step 4 — consolidated offline integration and rollback rehearsal (review only)

Branches from verified main `118527a` (PR #317 merged). No hosted
installation, provider change, deployment or activation.

## Release packet

`ea-5r7-step4-offline-release.mjs` assembles the four reviewed Step 4
successors in their only valid order, with the inverse in exact reverse order:

1. `offline-inventory` — `http_learner_offline_inventory`
2. `original-sync` — `http_learner_offline_original_sync`
3. `supplemental-sync` — `http_learner_offline_supplemental_sync`
4. `original-recovery` — `http_learner_offline_original_recover`

Predecessor: the original-learning upgrade. Each step stays its own guarded
transaction, so install and verify one step at a time, and roll back from the
newest installed step. The assembler refuses any packet that is not sealed
(hash mismatch, or an install, deploy or activation flag set) and any
successor that does not replace exactly its predecessor's dispatcher. It
makes no connection and authorizes nothing.

## Rehearsal (disposable PGlite, `tests/ea-5r7-step4-offline-rehearsal.test.mjs`)

- An online original worksheet saved before Step 4 exists is preserved.
- Out-of-order forward of steps 2–4 is refused by the dispatcher guard;
  nothing changes. A repeated forward of an installed step is also refused.
- Steps install one at a time, each verified before the next.
- On the combined dispatcher, every operation runs end to end: signed lesson
  download, graded original quiz, conflict against the preexisting online
  revision, read-only recovery, replacement at the recovered revision, and
  an authored reading event.
- Rolling back an older step first is refused; nothing changes.
- The full inverse restores the predecessor dispatcher byte for byte and
  removes all four wrappers. Every original and performance record is kept,
  and the online original learning path still returns the replacement.
- Reinstall: retained device operations retry as exact duplicates, a stale
  device save is still a conflict, and no record is added or lost.
- Hosted stores expose none of the four operations.

## Still required

Physical-device acceptance on Windows, Android and iPad
([checklist](EA-5R7-STEP-4-DEVICE-ACCEPTANCE.md)). That needs a reachable
HTTPS review host, which is an owner decision and is not provided here.
Exact-head CI is required; no automatic merge.
