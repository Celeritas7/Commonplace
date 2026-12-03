# RM-A4D3 — authoritative legacy link reconciliation preparation

**Review-only. Production remains NO-GO.** Commonplace #259 merged at
`5ec5e894614b1676b7943f4b1436e96a4c4b15ad`; Roadmap #53 at `99f2464347106028f64924a24d7c18aa07f7eea3`.
No real hold, release, hosted inspection, SQL installation, pair admission,
receipt generation, grant change, cleanup, folder change or activation is
authorized. This PR is the repository preparation portion of A4D3, not
a claim that the 241 live records have been reconciled.

## Exact scope and collection gate

The earlier A4D1 evidence counted 241 authoritative legacy links, 69
unlinked mirror-tagged candidates and four reviewed roots. The per-ID
ledger is not supplied here. Do not manufacture a list, infer identities
from title/folder/timestamps, or silently widen the owner scope. The real
A1 preservation manifest and device-work retention are still separate gates.

The renderer accepts only a private JSON object:
- `owner_id`: independently verified confirmed nonanonymous Auth UUID.
- `link_ids`: exactly 241 distinct canonical UUIDs of the prior reviewed
  owned WF→RM route links.
- `candidate_ids`: exactly 69 distinct canonical UUIDs of the prior
  unlinked tagged rows.
- `folder_ids`: the four distinct original reviewed root UUIDs.
- `mode`: `legacy` (all eight reviewed private ledger relations absent)
  or `checked` (all present). A partial installation is not legacy.

Use existing private evidence, or prepare a separately authorized private
read to obtain these lists. A count is not an identity ledger. The report
compares the exact sets, not merely the totals. It also verifies that the
four specified roots still exist, belong to that owner and remain root
groups; it does not claim these are all ordinary roots in the owner tree.

The offline renderer only emits SQL; it has no DB client or credential
reader. **Do not execute the generated SQL against General_apps without
separate approval of the exact script, owner, mode and output destination.**
Run the generator in a controlled private location, with restrictive
permissions, never in CI with real inputs:
```sh
umask 077
node platform/acceptance/render-rm-a4d3-reconciliation.mjs < private-scope.json > private-review.sql
```
Use a verified operator connection and ON_ERROR_STOP if later approved.
The generated transaction is repeatable-read read-only, UTC, 30s statement
timeout, 2s lock timeout, rollback. Requires PostgreSQL 17 and postgres.
Bounds: 242 link sentinel; 20,001 owned task/event and each private-ledger
sentinel. Oversize, wrong owner, changed membership of any selected set,
mixed/missing catalog, query error or truncated output is a stop, not an
instruction to change limits. No owner data in a scope-refusal result.
Output is a private single marked JSON line, capped by the parser at 8 MiB;
it includes link and owned task IDs, sequence strings, row/source hashes,
counts and review labels, not raw titles, source JSON, payloads or foreign
row images. Keep the original independently supplied exact addresses and
complete before-images privately for later review. Hashes do not authenticate
the snapshot and cannot replace that evidence.

## Report distinctions

Compare exact PostgreSQL JSONB source and target identity, owned task shape,
route, link sequence, delivered no-reply event, clock and payload grammar
using the reviewed candidate 18/19 and 21B contracts. Alternate UUID spellings
and reverse/foreign target references flag ambiguity; foreign identities are
not returned. Source tuple variants, later upserts and pending events stop
straightforward review. No title equality, slash-joined address, or timestamp
matching assigns identity. Link/task/event hashes record current evidence,
not independent validation that it matches the earlier full row.

`LEGACY_LINK_ONLY_REVIEW` means coherent current legacy link/event evidence
with no private ledger installed. It is not a checked pair or receipt.
`MISSING_CHECKED_PAIR_REVIEW` means an installed ledger lacks an exact
candidate binding. `EXACT_CHECKED_HISTORY_REVIEW` requires the exact current
pair, latest mirror receipt, hub receive and acknowledgement evidence,
matching latest sequence/payload and effect evidence. It is still a review
label, not authorization. Other states include identity conflict, source
history, completion history and checked evidence conflict. All labels
end in REVIEW. Independent fields are retained even if a higher-priority
label masks them; the extra unmatched private-pair count must be reviewed.

Completion is a separate event stream. The largest observed reply sequence
is not an applied effect sequence. Legacy completion replies are review-only;
never convert them into a checked receipt. In checked mode, an effect beyond
the latest mirror sequence requires an existing matching closed private
request, exact source and payload, actual hub reply and matching receipt,
with a matching canonical alias. Missing or contradictory evidence is not
repaired. Any completion history still has a separate manual review label.
The report is deliberately conservative for removed, suppressed, orphaned,
superseded or ambiguous cases. It does not infer current Weekly Focus state,
prove all historical receipts, validate full dependency/writer catalogs,
capture device queues, or provide a restore operation. Further private review
must check those, the E manifest, and the independent admission controls.
The eight ledger relations are presence checks, not a substitute for C3C's
exact catalog/privilege tests. All three authority flags are always false.

## Qualification

`node --test tests/rm-a4d3-reconciliation.test.mjs` (from platform) runs
the 241/69/four-root synthetic capacity fixture using existing task/hub
fixture sources. The checked-table test uses the reviewed table definitions
only; it does not install checked writers or exercise signed RPCs. Tests
exercise exact scope refusal, partial catalog refusal, history drift,
separate completion ordering and evidence gaps, and read-only retained
state. Existing E/C3C signed tests remain independent, unchanged gates.
The new tests run in the existing foundation suite as well as the dedicated
read-only reconciliation workflow. Actual exact-head CI outcomes belong
in the PR; no claim of hosted or device acceptance.

After merge, prepare the separately scoped real read-only evidence review
only with explicit authorization. A4D3 live coverage and individual
dispositions remain pending. A5 installation/corrected client deployment,
A6 cross-device acceptance and A7 completion/reminder/account isolation
remain blocked until their prerequisite reviews and explicit approvals.
