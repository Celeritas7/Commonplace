# Review 1R-R — corrected caller/backend qualification

**Preparation only. No hosted installation, enrollment, activation or PC restore.**

## Verified inputs

| Input | Exact source |
| --- | --- |
| Calendar | `268e0d8ea3eecb8425d32c82ff6b19af81f775d6` (F1 #8) |
| Sukkiri | `133b1fc9a2cd1bf11e40520663f1dc378b956e00` (A2 #13, B2 #14) |
| Commonplace | `50ee381a39f8d2eeb2be8e5764fe3ec2c9ef69b1` (candidate 30 #193, candidate 31 #194) |
| Roadmap | `4295359a846f8244e0b0a9d6ef5865b1a0aa778e` |

Use the guarded real local Supabase runner, locked SDK and actual Chromium
controllers/adapters. Preserve the original candidate-29 browser review
and both defect witnesses, then the candidate-30 and candidate-31 SQL
regressions. Run the complete common combined suite a second time against
candidate 31, with two fresh real signed fixture owners created before
the signup guard tests. No resetting another group's records/ledgers.
The current manifest records all six exact source blobs; only the Sukkiri
writer changed, so reuse the five byte-identical historical files.
A separate same-origin historical-writer route constructs old prepared
intents through actual old caller APIs, then reloads the current writer;
no invented journal, receipt or rejection. Transport can lose real
replies, delay actual requests, or simulate network loss only.

## Correction evidence and remaining gates

* R1R-A/A2: the actual guarded held deletion reaches the server after a
  competing signed guarded deletion of the replacement. Reject without
  changing original row/clock/success receipts; preserve attempted marker
  and exact rejection across lost reply/reload. Explicit reopen and
  replacement publication + confirmation, then a fresh UUID with exact
  replacement revision, succeeds. Ordinary deletion and old bare intent
  recovery are included.
* R1R-B1/B2: invalid fresh 36501-day local draft cannot prepare; no wire
  mutation or UUID, even after reload. A real direct invalid RPC gets
  exact invalid_value evidence, valid 36500-day correction renders via
  the actual Calendar cache. Old prepared invalid anchor is generated
  by the old caller and resolved exactly by the new one. Unsafe legacy
  data stays held; explicit repair retains opaque fields.
* The original real cross-app, Auth, migration/replay, conflict,
  account isolation, offline journal/IndexedDB/cache and tombstone
  acceptance groups run on the corrected stack as well. Candidate 90
  containment denies the signed replay/read and retains both ledgers,
  rows and shared sequence. All regular regression suites remain.

## R1R-CAP — existing aggregate collection limit (release gate)

The prior read contract refuses more than 1024 retained rows or more
than 2 MiB of row JSON per collection; it never silently truncates.
The current writer does not reserve collection capacity. A real test
with 1023 retained historic tombstones and one live cycle confirms
the 1024-row collection, then saves a valid 1025th item through the
current Sukkiri caller. The consumer refuses the new collection,
keeps the last confirmed cache and reports a hold across cold reload;
the new saved receipt and all rows remain. This is a reproducible
capacity/visibility gap, **not** a pass of end-to-end synchronization.
The byte bound and local cache size are separate existing limits.
Do not silently delete tombstones, increase all limits blindly, or
claim an unlimited collection contract.

Before hosted Calendar/Sukkiri cutover, explicitly review
R1R-CAP: choose bounded atomic admission/collection pagination and
retained deletion-evidence semantics; qualify count/byte limits,
legacy over-limit handling, recovery/compaction authorization and
actual-device cache capacity. Keep it a separate bounded correction
in the N8/N9 pre-cutover work, before final security/acceptance.
It is not a prerequisite to preparing unrelated N6 purchase plans
or N7 place coordinates/visits: their candidate contracts are
independent, all hosted activation remains NO-GO, and the current
review exposes a safe non-destructive hold rather than silent loss.

## Decision

When the exact PR head passes all CI, accept the four R1R correction
implementations within the tested per-item and bounded-collection
scope; advance **development only** to N6. R1R-CAP stays open and
must close before activation. This does not qualify full rendered
two-app UI against real backend (the real controller browser tests
and separate actual runtime synthetic tests are distinct), physical
iPad/Android installed offline authentication, hosted enrollment,
legacy direct DML/old writers, G2 production photo style integration,
or C4-R acknowledgement/reference PR work. No production database,
deployed app, candidate SQL, existing reference PR or Excel behavior
changed. Record exact-head CI in the review PR before manual merge.
