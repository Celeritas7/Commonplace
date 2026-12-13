# R1R-CAP-A — bounded atomic collection admission

**Review candidate only. No hosted SQL, enrollment, activation, restoration, or PC work.**

## Existing mismatch

Candidate 28 caps a read at 1,024 retained rows (including all tombstones)
and 2,097,152 UTF-8 bytes of raw row JSONB. Candidate 31 validates per-item
values, not aggregate capacity. Both exact pinned collection callers cap
records at 1,024 and each canonical localStorage slot at 2,400,000 UTF-8
bytes. Raw rows exclude duplicated target/key, owner and revision metadata.
Review 1R-R's historical witness is retained unchanged: a valid 1,025th
row saved on candidate 31 and the consumer held its prior cache.

## Candidate 35

Keep the row and raw byte bounds. Bound the complete JSONB snapshot array
at 2,398,976 bytes, reserving 1,024 bytes for the fixed outer collection
and cache-slot envelopes. This is a conservative server representation
budget, not a device quota or a promise that arbitrary historical values
are renderable. Both the reader and projected writer use the same private
predicate. Read checks count/raw bytes before aggregating and checks the
snapshot envelope before returning. It never returns partial evidence.

Under the established owner advisory and relation locks, fresh writes
project the entire retained owner/source/path collection. The projection
includes unchanged retained rows, the exact changed value, tombstones
including original values, and all items plus the retained scalar in
an explicit garbage conversion. The pinned state trigger uses now();
project changed timestamps from the same transaction and reserve the
largest safe sequence length. Count and measure incrementally, stopping
on excess; no trial writes, nextval(), cleanup or truncation. The unchanged
CAS, request bounds, per-item validation and guarded replacement run first.
Calendar digital cycles have no cross-app collection reader and are not
given an unrelated new capacity policy.

A fresh over-capacity operation gets immutable exact owner/request-bound
`collection_capacity` evidence before DML. No row, sequence or successful
receipt changes. Existing receipt/rejection replay and changed-UUID
denial run before capacity checks, including on over-limit historical
collections. A 1,024th row can be admitted if it fits both byte budgets;
the 1,025th cannot. Removing a row retains a tombstone and does not create
a new slot. Same-key updates and explicit repairs may proceed when the
projected collection fits. Existing oversized histories are held, never
pruned, reinterpreted as absence or silently migrated. The new reason
does not grant any authority or authorize compaction. The two public RPC
signatures, owner gates, private ledger and containment signatures remain.

## Acceptance and follow-up

Native tests exercise exact inclusive count and byte predicates, real
projected row and snapshot bytes, historical oversize, immutable replay,
changed-request denial, isolation and atomic scalar migration. The real
disposable suite first repeats every prior Review 1R-R assertion under
candidate 31, then installs 35 without resetting evidence. Actual pinned
callers exercise at-limit confirmation, a real lost rejection reply,
offline reload, retention of the complete previous cache and local
draft, and the original exact signed replay. They intentionally do not
recognize the new rejection reason yet and must hold rather than discard.

R1R-CAP remains open. R1R-CAP-B (Sukkiri) and R1R-CAP-C (Calendar)
must recognize only exact capacity evidence, disclose the bounded hold,
and preserve pending local work. Independently qualify storage capacity:
a per-slot UTF-8 cap is not an origin quota (multiple paths/accounts,
UTF-16 storage accounting, legacy bytes, journals, and private storage
coexist). Use actual caller quota-failure and offline tests; do not
claim physical iPad/Android acceptance from Chromium. A safe bounded
admission contract means a finite retained-row lifetime; pagination or
authorized history compaction is a distinct future decision, not silently
implemented here. Keep hosted activation NO-GO pending caller corrections,
device acceptance and legacy direct-DML closure (N9). Do not start N9
during this PR.

## R1R-CAP — combined caller qualification

Predecessors: candidate 35 (Commonplace #208), Sukkiri #15
(`91d9e75ecfdc294f6b6b22bc6fc2c50948139c8f`), Calendar #9
(`543d6b89808647e48bff718e8ffde2e4e90f072a`).
The separately retained manifest pins all six merged caller blobs;
unchanged adapters are loaded from the original historical fixtures.
The original candidate-29/31 and candidate-35 old-caller witness runs
remain intact, including Review 2 and containment.

The new combined real-backend fixture uses two fresh real signed
synthetic accounts under existing loopback, auth and access gates.
Exercise actual browser controller/adapters with real RPC responses:
1024th row admission and exact 1025th rejection; lost replies, reload,
archive and changed-UUID refusal; real practical scalar synchronization;
same-key growth at row limit; actual Chromium origin quota exhaustion
with both app caches and independent pending/private work; exact full
cache recovery after removal of only the fixture filler; historical
over-limit rows and exact Calendar scalar refusal; independent raw
row bytes and snapshot-array bytes with retained tombstones; owner
isolation and private ledger denial. The historical scalar-path fixture
is deliberately malformed legacy structure, not a normal Calendar
publication. No fake RPC results, deletion, quota monkeypatch, or
reset of earlier acceptance evidence. Add the new owner rows/receipts
to the existing containment preservation assertion.

The combined fixture is a real-backend controller qualification,
not a production-renderer cutover or installed physical-device test.
The separately merged Calendar/Sukkiri CI tests qualify their rendered
recovery panels and real Chromium storage quota. Finite retention,
physical iPad/Android auth and storage qualification, historical
reconciliation/authorized compaction decisions and N9 legacy direct
DML closure remain activation gates. No hosted queries or writes,
production deployment changes, reference PR changes, or N9 work.
