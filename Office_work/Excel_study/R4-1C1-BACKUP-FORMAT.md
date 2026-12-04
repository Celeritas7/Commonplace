# R4-1C1 — versioned recovery backup framing

Continuation of [the R4 plan](LEARNING-RECORDS-PLAN.md#9-backup-restore-and-retention)
after PR #263 at merged main e2076ee859a2458a115fb0be2ed8e06f17bc62d4.
PR #263 final head 2f360f7ac0b0ccb8eabc76c2ab3aed9f59fb5ae1 had
21 successful check runs at inspection. Those checks do not qualify C1.

## Boundary

This increment implements a detached multipart codec and exact-byte
integrity verifier, not a complete recovery product. No existing
application entry point, journal store, U8 database, service worker,
offline pack, workbook, account, permission, hosted configuration or
production setting is changed. No real records are captured or restored.
A1 exhaustive compatibility testing remains deferred.

A caller must establish the capture snapshot, actual ownership, target
access, record semantics, and exclusion of credentials, signed leases and
private material/attachment bytes. The codec accepts only caller-provided
recovery record streams. It does not discover browser data or export
arbitrary stores. Never feed session storage, tokens, keys, or complete
pack/material files into it. Hashes establish integrity relative to the
supplied manifest, not authenticity or authorization. Untrusted files
remain inert until the later reviewed recovery gate.

## Version-2 format

The manifest uses format commonplace-learning-records, version 2, not
commonplace-u8-study v1. Existing v1 code remains unchanged.

- Source scope (central project namespace and owner, personal installation,
  or separate sample workspace), export-set UUID, stable capture UUID and
  descriptive UTC creation time.
- Fixed stream inventory: journal variants, identity index, source metadata,
  source text, source provenance links, journal checkpoints, legacy study
  values (including note/bookmark records and complete alternatives),
  progress checkpoints, delivery metadata and collision annotations.
  These are framing stream types, not an implementation of absent stores.
- Every stream declares either null (not captured) or explicit after,
  through, upper and count values. Ordinals start at 1, after is exclusive,
  and count equals through minus after. A captured empty interval is
  distinct from an uncaptured stream. Journal ordinals use actual insertion
  sequences; other streams need a stable captured ordering from C2.
  A declared upper checkpoint may exceed this set's through value.
  Additional sets retain the same capture UUID and their own disjoint
  explicit ranges. No assumption of global completeness.
- Ordered contiguous part descriptors declare index, exact UTF-8 byte size,
  SHA-256 and fragment-frame count. Each part repeats format, version,
  export-set UUID and index. The builder streams ordered records to a
  caller-supplied staged part sink and returns a manifest only after every
  part was accepted by that sink. Replay of identical captured input and
  set identity produces identical bytes. A sink failure returns no
  manifest/completion declaration.
- Each record has a stream, ordinal, bounded key and exact UTF-8 text.
  The text may preserve an unsupported or quarantined source; the codec
  does not interpret that text as an eligible attempt or a valid restore
  payload. Fragment headers carry original logical byte length and SHA-256,
  fragment count/index, individual byte length and SHA-256. Canonical
  base64 preserves bytes even across a split multibyte character.
  The verifier checks fragments in sequence and reconstructs/verifies
  the entire logical record before delivering it to an inert stage sink.

## Work and size bounds

Maximum part: 8 MiB encoded UTF-8 and 2,000 frames. Each raw fragment is
4 MiB (the final fragment may be shorter); one logical record can be up to
32 MiB, matching the existing bounded source-capture size. Text beyond
that bound or not losslessly encodable is refused, not clipped; the
original source remains external for an explicit future recovery path.
Manifest: 1 MiB and at most 1,024 parts per set. Larger captured inventories
can use more bounded sets; none of these is a lifetime attempt limit.
The key is bounded to 2,048 code units. The builder processes one logical
record and one part at a time, retaining only the bounded descriptor
inventory. The verifier reads one part and reconstructs at most one
logical record at a time. This does not claim constant memory equal
to a single raw record: temporary base64, UTF-8 and JSON copies exist.

## Verification and failure semantics

Version 2 uses compact JSON framing as emitted by the builder. Reformatting
manifest/part JSON or introducing duplicate object fields is refused rather
than interpreting ambiguous metadata; keep the original file bytes.

The verifier requires the exact expected source scope and active-scope
guard. It refuses wrong scope before part reads. Scope loss before/after
async work blocks further reads/staging and returns incomplete; a stage
sink must check scope within its own storage transaction.
It verifies the manifest shape, contiguous part inventory, exact part
bytes and digest, frame shape, fragment order and digests, reconstructed
record digest, UTF-8, and every declared record ordinal. Missing, malformed,
corrupt, reordered, duplicate ordinal, oversized or interrupted input
cannot produce integrity-verified. It never labels a set completeHistory.
A valid empty set only verifies the declared empty intervals.

Optional stageRecord callbacks are for inert staging outside active
projections. Earlier verified records can remain staged after a later
failure. C1 does not implement durable stage receipts or transactions;
a retry replays verification, and the caller must deduplicate staged
records by manifest hash/stream/ordinal (not count them as new attempts).
No promotion occurs here. In C2, all parts, semantic validation, coverage,
scope and current access must pass before eligibility for promotion.
Exact source keys and semantic uniqueness, valid original record shapes,
collision relations and dependency/parent integrity need C2 checks;
a stream ordinal and hash alone do not validate them.

## Automated tests

From repository root:
    node --test platform/tests/excel-learning-backup-format.test.mjs

From platform:
    npx playwright test tests/browser/excel-learning-backup-format.spec.mjs

Tests cover real supported typed/legacy fixture bytes, explicit captured
versus uncaptured intervals, wrong scope, multipart Unicode sources larger
than 8 MiB, missing/corrupt/reordered fragments, inner and outer digests,
false coverage, invalid manifests, deterministic replay, injected sink
failure, interrupted inert staging, scope cancellation, and 10,001
synthetic framing records across disjoint sets. The larger framing test
is not a 10,001-attempt IndexedDB capture/restore pass. Chromium tests
exercise actual browser UTF-8, WebCrypto and base64 framing. Exact-head
CI is the test gate; physical device, hosted or production acceptance
is not asserted.

## Remaining foundation gate

R4-1C2 must establish consistent companion capture (including mutable
metadata), bounded staged snapshots and old-client U8 re-enumeration/
revision checks without claiming cross-database atomicity. Include all
owned legacy study alternatives, notes and bookmarks. Add persistent
manifest/part and per-record receipts, exact schema and scope/target
authorization validation, interrupted promotion and idempotent recovery,
inert imported transport metadata, conflict preservation, and an explicit
isolated recovery workspace for a replacement installation without
rewriting source identities. Exercise actual journal capture/reopen/
restore and larger history boundaries. If those changes require a
separate reviewed capture and promotion increment, document that
boundary rather than claiming R4-1 completion.

No live writer, R4-2 activation, hosted changes or production drain
until compatible complete recovery and its combined synthetic gate pass.
