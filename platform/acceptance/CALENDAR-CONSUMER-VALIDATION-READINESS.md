# R1R-B1 — Shared value renderability (candidate 31)

**Preparation only; hosted activation and N6 remain NO-GO.**

Review 1R reproduced a successful Sukkiri home-cycle put with interval 36501
days while Calendar's consumer held the entire path as unrenderable. Inspect
the actual pinned Calendar N5R-C collection reader, not an invented model:
`Celeritas7/Calender_app` main `268e0d8ea3eecb8425d32c82ff6b19af81f775d6`,
`access/staging/calendar-collection-cache.js`, copied with Git blob pin in
`review-1r/sources.json`. Its home-cycle and garbage per-item predicates
also bound IDs, colors and optional garbage presentation fields.

## Exact correction

Extend only `ga_private.calendar_shared_value_checked` after candidate 30.
Keep candidate 29's existing validation and identity/legacy-alias rules.
For fresh Sukkiri shared home-cycle and garbage values, also require:

| Field | Existing Calendar reader rule |
| --- | --- |
| Item value ID | 1–200 ASCII letters, digits, underscore or hyphen |
| Home cycle interval | Integer 1–36500 days |
| Home anchor | Existing empty or real ISO date rule; no invalid date |
| Optional color | Absent, null or 3/4/6/8 hexadecimal digits prefixed by # |
| Optional garbage short | String if present |
| Optional garbage icon | Absent, null, empty string or one of flame/recycle/bottle/can/paper/trash/leaf/box/battery/glass |

The existing type and weekday/week checks remain. A legitimate legacy
unprefixed home ID in its existing prefixed key still works if the value
ID is renderable; the key is not silently renamed. Unicode labels/names,
extra opaque fields, absent/null permitted presentation values and
unscheduled categories are preserved exactly. No normalization, pruning,
truncation, new cap on a local/private record, or reader weakening.

These limits concern the **Sukkiri-to-Calendar shared item contract**.
Calendar-owned practical maps/flags and digital cycle behavior remain
unchanged. Candidate 28 collection aggregate count/byte bounds, cache
capacity and malformed legacy collection reconciliation are separate
existing fail-closed limitations, not silently relaxed or solved here.
The candidate does not certify arbitrary application UI inputs or all
possible future collection sizes.

Fresh puts and explicit scalar conversions validate in candidate 30's
pre-DML block. An invalid new value uses the existing exact
`invalid_value` rejection envelope and ledger; a conversion containing
one bad item is wholly refused, with no partial insertion or tombstone.
Stale target conflict, authorization, wire/depth bounds, replacement guard
and nonterminal errors remain unchanged. A prior saved or rejected UUID
still replays its exact original outcome before fresh validation, even
when the previous value is now outside the safe rendering contract.
Invalid historical rows and their receipts remain untouched and can be
explicitly corrected with the current revision and a fresh UUID.
The consumer must continue to hold any unsafe legacy collection.

## Installation and evidence

Candidate 31 is an operations candidate, not an automatic migration.
It pins candidate 30's writer body, all prior scope/read/list/collection
routines, private validator, exact rejection registry shape and ACLs,
and existing state trigger/catalog. Only the private validator is replaced;
the public RPC, ACLs, table shape, ledgers and containment signature remain
unchanged. Run only in the disposable local fixture. No hosted credentials,
live install, enrollment, backup/recovery or production database changes.

Native and real signed disposable tests compare successful values with the
actual pinned Calendar collection reader, preserve all rows, clocks, gates
and ledgers on installation, preserve historical outcomes, reject invalid
fresh values, explicitly repair historical unrenderable records and verify
guard compatibility. The old candidate-29 defect witness remains a
historical baseline, followed by candidate-30 and candidate-31 tests.

## Remaining bounded work

R1R-B2 — Sukkiri caller validation at new review/prepare boundaries, not
private capture or historical journal decoding/replay. Show invalid
local drafts as retained and not publishable, preserve old intent UUIDs,
existing exact rejection handling, guarded deletion and explicit
legacy migration recovery. Match the final full projected wire value
(including preserved opaque legacy fields) to candidate 31, and test actual
runtime/local storage. Calendar's existing consumer already implements the
reviewed limits; no reader change is required for this correction.

Review 1R-R — refresh the pinned actual caller snapshots and rerun combined
candidate-31 real-backend acceptance with corrected server/caller invariants.
Assess remaining collection-capacity and other findings before N6; full
rendered two-app real-backend/physical-device/hosted acceptance remain
separately gated. N8/N9 legacy write privilege closure and C4-R remain
pending. No direct legacy DML changes in this phase.
