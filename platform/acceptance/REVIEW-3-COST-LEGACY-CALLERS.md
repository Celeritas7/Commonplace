# Review 3 — Cost legacy caller reconciliation (bounded preparation)

**1 December 2026 JST. No hosted execution, production caller cutover,
enrollment, restoration or activation. G0 remains NO-GO.**

Commonplace #230 is merged at `4a8b7e958d24103ce7d47465f9db129579650bf9`; all eight exact-head checks
passed. Roadmap #45 is merged at `9c5b57b4354f4094b60a996b79e6fdb5905b3a99`;
its exact-head fixture-contract check passed. Preserve candidates 36 and 41,
all previous witnesses, and protected reference PRs.

## Current owning-source evidence

Cost Management main [`85954cfcbe479ba3d7cc1019f1482aaed2466ce6`](https://github.com/Celeritas7/Cost_management/tree/85954cfcbe479ba3d7cc1019f1482aaed2466ce6).
Akatsuki main `fc1e57bbf6d29b8f09909710b27ecbe15ddf677b`.

| Cost source | Git blob | Reviewed evidence |
|---|---|---|
| `index.html` | `cfdd52105e8a405469faaf39f304c319b8205aaa` | Loads the local SDK and adapter; app-loader loads app.jsx |
| `js/app-loader.js` | reviewed at above commit | Fetches/compiles app.jsx; cached compiled copies exist |
| `js/app.jsx` | `8ca915ac977e12f9796b2ad5b94c14d131da25a6` | 40–41 CostHub construction; 805–829 inbox/listen; 1911–2051 independent request HUB and outbox; 8281 purchase resolution; 8620 order resolution |
| `js/akatsuki-client.js` | `a77cc9474b0c641371f0e0e1959f9699428080a4` | Exact original fixture; generic document methods 91–99, legacy hub methods 33–89 |
| `js/cost-adapter.js` | `12b7b73ed81d8dc93f8d2f80d4ea97dd488d5fef` | Exact original fixture; purchase and order mutations 102–193 |
| `sw.js` | `147532d6ed1fb7f463c36794f46ee2adb633153c` | Caches SDK, adapter, JSX and loader; source main does not prove installed-device adoption |

Source search of the tracked entry, JSX, SDK and adapter distinguishes the
two live hub instances from copied capabilities. The app actually invokes
`CostHub.purchaseInbox/orderInbox/listen/purchaseResolved/orderResolved`;
the independent `HUB` publishes request.created/request.changed, flushes
and reads replies. The adapter contains other methods and comments but these
are not evidence of active UI wiring. No active call to generic SDK put/remove
was found in the reviewed entry/JSX/adapter. Both public hub handles nonetheless
expose them. This is a bounded source review, not a complete dynamic call
graph or an inspection of live installations, remote scripts or old caches.

## Narrow correction prepared

[prepare-client.mjs](review3-cost/prepare-client.mjs) verifies exact Git blob
bytes for the two original files and replaces only the generic SDK
`put/remove` methods with explicit refusal, as required by candidate 36's
retirement of blind shared-document writers. It does not create a new Cost
document scope, retry legacy DML, delete stored records, or change the document
read method. The original bytes and historical successful call shape are kept.
Both Cost hub instances use the same prepared SDK in the isolated regression.
The preparation is a pure source transform used by tests only; it is **not**
a runtime loader, deployable Cost staging build, production SDK change or
server authorization boundary.

## Concrete active caller holds

- Purchase approve/reject/log: the actual Cost adapter passes the original
  opaque address and payload ID but discards the selected request sequence.
  R017 [`akatsuki_reply` lines 205–221](https://github.com/Celeritas7/Akatsuki/blob/fc1e57bbf6d29b8f09909710b27ecbe15ddf677b/sql/akatsuki_hub_hardening_R017.sql#L205-L221)
  (blob `f4d5ea846b64b7fbd097cd4e1eeda0e29c0cff7b`) updates the newest
  matching request, returning its seq. App.jsx logs the return value but treats
  any successful RPC as success. A stale callback may change a newer request
  of the same owner/address. Checking the returned seq after mutation or
  pre-reading the latest address is not an atomic fix.
- Existing exact Roadmap mirror/consumer/done contracts are scoped to their
  own event kinds and effects; candidate 32 is a WF plan contract, not Cost
  purchase closure. Do not substitute generic ack for a late purchase reply:
  it changes delivery/cursor/link semantics. A separately reviewed exact
  purchase status-transition contract and owning UI acceptance are required.
  Preserve approved→logged transitions, actual expense IDs/shop/category,
  partial logging and lost-response recovery without duplicating expenses.
- Order detected/cancelled: orderResolved sends seq to legacy ack; cancellation
  still chooses latest detected row by address, and legacy ack may change
  already terminal replies. Preserve expense records and distinguish
  flagged/dismissed/logged states. A seq argument alone is not a checked
  immutable receipt. Existing read and ack/publication behavior is not
  certified by the narrow document preparation.
- Active Cost listener and request publisher still depend on row-level legacy
  operations and the shared sequence, including the unscoped legacy outbox.
  Candidate 41 intentionally preserves these. Queue/rejection, original-owner
  binding and retry review remain explicit holds; do not replay or erase old
  pending data to make the prepared client work.
- Historical/deployed and installed offline copies, current hosted catalog,
  Cost shop ownership and privileged/external callers still require separate
  authorized verification. No broad permission revocation follows this PR.

## Acceptance boundary

The new native test uses the exact Cost SDK/adapter sources. A synthetic
transport tests historical generic mutation, prepared zero-transport denial
for both hub instances, unchanged storage, read compatibility and retained
publication/order-ack argument shapes. A separate native PGlite regression
uses the existing source-derived R017 synthetic catalog and actual original
Cost purchase adapter to show that a reviewed old sequence can reply to a
newer same-address event. Same address in another owner or destination remains
unchanged. This is a deliberately retained historical defect witness, not
a security acceptance pass for that active caller. Existing full native,
browser and disposable-stack CI remain mandatory; no new hosted SQL or
production dependency is introduced.

Next bounded caller reconciliation: review active exact purchase/reply and
other unresolved shared stream callers against the already reviewed contracts,
then the separately defined pending/rejected work and integrated reviews.
The Cost generic document preparation closes only that source-copy gap,
not the active stream dependencies or Review 3 itself. N10 remains held.

### Subsequent bounded preparation

[Candidate 42](REVIEW-3-COST-PURCHASE-REPLY.md) prepares the exact reply server contract only. Actual Cost UI, expense creation/recovery, order, publication, and hosted/deployed caller acceptance remain held. Preserve the original defect witness above.
