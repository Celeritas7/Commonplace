# N5R-B — explicit Calendar/Sukkiri collection reads

29 November 2026 JST. **Preparation only.** G0/hosted activation and
installation/enrollment remain on hold; restoration deferred. Review 1
identified grouped-view ambiguity and offline-cache discontinuity. Calendar
#6 (N5R-A) is merged at `38c22c0c1f7968d1f677ce7d55b9e76293d91fd4`.
Commonplace base `a3b4c726b26423ee03217e252cc89590b5864611` retains candidate
27, all previous G0 work and independent Excel UX changes. Sukkiri main is
`272f8ea416bb5b75f16a609e93132870f94c6088`.

## Why a new read contract

The reviewed Akatsuki R001 `akatsuki_docs` view groups by user/doc/path/
owner_app. Its filtered jsonb_agg returns SQL null when the final live item
is deleted; the group still exists because the tombstone remains. A live
null scalar and a tombstone can also both appear null in the grouped view.
A failed or denied fetch cannot mean deletion. Candidate 28 is additive and
does not change that view, candidate 27 writer behavior, legacy triggers,
existing permissions, application data, sequence or receipts.

## Exact API

`ga_calendar_collection_read(p_consumer text, p_path text)` is an owner-
scoped read-only RPC. It accepts only these pairs:

| Consumer | Source owner_app | Path |
| --- | --- | --- |
| cal | sukkiri | cycles, garbage |
| sukkiri | cal | away, done, overrides, block, show, wm, garbage |

The Calendar-owned garbage path preserves the original Sukkiri adapter's
read-only historical fallback. It confers no new garbage writer authority.
No owner ID is accepted as an input. The new private
`ga_private.calendar_collection_access` registry starts empty and requires
separate owner/consumer/path review; source-writer grants are neither needed
nor changed. App names select resource scopes, **not cryptographic app
identity**. Verified nonanonymous Auth identity, global pause and reviewed
read capability are locked/rechecked; the same owner advisory lock and
state relation share lock as candidate 27 serialize with legacy DML and
atomic scalar conversion. Private registry RLS/ACL and authenticated-only
RPC grants are checked. Candidate 90 contains the new optional RPC.

The exact response is:
```json
{
  "protocol": "calendar.shared.collection.v1",
  "owner": "<verified owner UUID>",
  "consumer": "cal",
  "source_app": "sukkiri",
  "doc": "calapp_sukkiri",
  "path": "cycles",
  "status": "absent",
  "revision": null,
  "max_seq": null,
  "records": []
}
```

Every non-absent result has all exact retained row snapshots (including
tombstones), in C-collation item-key order. Each snapshot uses the existing
`calendar.shared.v1` protocol, owner, exact target, full row and the same
UTC row MD5 revision as candidate 27. The collection revision is MD5 of
the ordered JSONB snapshot array; max_seq is the maximum retained safe
integer row sequence. Neither is a substitute for verifying the complete
owner/consumer/path response. A physical purge can lower max_seq or yield
absence; do not invent a deletion clock or clear a previously cached value
on that basis.

| status | Exact structural meaning | Later caller rule |
| --- | --- | --- |
| absent | No rows for this owner/source/path. Null revision/sequence, empty records. | Missing evidence, not affirmative deletion; preserve appropriate fallback/last-good until reconciled. |
| deleted | Reviewed structure; all retained rows tombstoned. | Explicit deletion evidence. For home cycles show no remote home cycles, not re-seeded stale copies. Garbage falls back according to original scheduled-weekday policy. For practical scalars remove only the explicit deleted remote overlay. |
| scalar | Live empty-key row and no item rows. | Inspect actual value: empty array, false, null, and nonempty values differ. Null is not absence. Validate shape and fallback separately. |
| items | Live nonempty-key item rows; retained scalar tombstone allowed. | Use only validated live records; keep exact tombstones for evidence. |
| mixed | Live scalar plus any retained item row, including item tombstones. | Hold, not guessed conversion or replacement. |
| unreviewed | Invalid structural key (e.g. scalar path with item key, or cycles with empty/non-sk_ key). | Hold exact evidence. |

Status classifies **storage structure**, not semantic value safety. Malformed
values, unsupported kinds, conflicting IDs, out-of-range dates, unsafe
display text etc. still require caller validation and reconciliation. Live
SQL null and JSON null both serialize as null, never as absent or deleted.
Legacy garbage with no configured weekdays is not automatically authoritative.
Independent per-path reads are not advertised as a multi-path atomic snapshot.
One bad path must not be interpreted as deletion of another. The later N5R-C
and N5R-D1 callers must use owner-bound cache ordering, preserve last-good
data on errors and check exact response evidence. Existing grouped reads
and writers remain unchanged until separate coordinated cutover.

Whole inventory bounds are 1,024 retained rows and 2 MiB of UTF-8 full row
JSONB text before the snapshot envelope, plus safe integer sequences. Excess
or unsafe data returns an explicit error, never a truncated or empty result.
These conservative review bounds are chosen for the copied browser clients;
larger legacy collections must be reconciled, not silently pruned. Candidate
27's independent input bounds and all prior contracts are unchanged.

## Acceptance

The same pinned state catalog/guard and pause-control checks as candidate 27
protect installation. PGlite tests verify absence vs null/false/empty values,
tombstones, historical keys, scalar conversion, mixed/unreviewed structures,
bounds, same row revisions, exact unchanged evidence, default deny, effective
grants, writer independence, revocation and drift refusal. Real disposable
Supabase tests use already verified synthetic N5A identities, observe a
committed atomic conversion under a genuine lock wait, enforce signed-owner
and path gates, and recheck review revocation, identity and pause. Candidate
90 explicitly removes RPC execution. Complete existing and new CI must pass
on the exact final head. No hosted queries or writes are part of this work.

Next N5R-C (Calendar), N5R-D1 (Sukkiri read cache), N5R-D2 (held garbage
deletion), N5R-E/F1/F2 (definitive rejection recovery and live-item removal),
N5R-G1/G2 (private capacity/runtime), Review 1R. Do not start N6 or enable
hosted admission before review closure.
