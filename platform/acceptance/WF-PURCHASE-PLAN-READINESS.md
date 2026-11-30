# N6A — Weekly Focus purchase-plan server preparation (candidate 32)

**Preparation only. No hosted install, enrollment, activation or restore.**

Source checkpoint: Weekly Focus `846fab656475415c9de4755e893620c6ea1d8ecb`,
`js/wf-purchase-adapter.js`; Akatsuki `974c0616517ec736474231705b5469ea4e9a2646`, R016
`sql/akatsuki_link_purchase_plan_R016.sql` (blob `258ec1082ef4a9151cefbdd3da0393576a48fc8a`);
Cost Management `f0c03e7e1095b06fd2910ac8145f069214c91172`,
`migrations/008_auth_ownership.sql`. Preserve R016's existing purchase
board, source payload, planned-shop document and Cost's final reply/shop.
The current WF adapter blindly writes/removes the key derived from the
cached board row; it does not bind the source request or plan revision.

## New reviewed contract

`ga_wf_purchase_plan_read(p_target)` and
`ga_wf_purchase_plan_write(p_target,p_expected_revision,p_change,p_request_id)`.
Target is exactly `{"seq":9001,"key":"sukkiri:purchase-a"}` where seq is
the safe positive source request sequence, key is the original R016
sender:payload.id join key. Server derives the owner from confirmed
nonanonymous auth.uid(), not a header or caller-supplied UUID. Empty
private per-owner gate starts disabled. It authorizes this resource
scope, not proof of the calling website. Shared pause and revocation
apply before all fresh requests and receipt retries.

The exact snapshot has protocol `wf.purchase.plan.v1`, owner, target,
availability (open/closed/missing/ambiguous), purchase (exact source
row or null), plan (exact WF state row including tombstone or null),
and revision (MD5 of the snapshot without revision). Source is a
purchase_request addressed to cost, with exact sequence and string ID.
Missing/wrong-owner/mismatched target shows no purchase or orphan plan.
Duplicate R016 join keys, including closed historical rows, are
ambiguous, not silently merged. Foreign plan owner is denied. The
revision covers purchase and plan together, including Cost reply, and
explicit absence. Snapshot size is bounded; unreviewable oversized
legacy data is a nonterminal hold. No full board replacement or shop
list write is introduced.

Fresh plan change: `{"op":"put","value":{"shop":"Exact Cost shop name","at":"2026-11-29T12:34:56.789Z"}}`.
Only the two existing R016 fields may change; preserve other historical
object fields, refuse non-object values for reconciliation. Name must
match exactly one current shop of this owner; no free-text insertion,
cross-owner choice, trimming or automatic shop substitution. The
client ISO UTC timestamp is provenance, not authority. Clear is exactly
`{"op":"remove"}`: tombstone an existing live reviewed plan, retaining
its value. A missing plan is not silently created by clear. Both
operations require open source at commit (WF currently treats any
non-null Cost reply status as closed/history; malformed reply and
rejected/skipped delivery also hold). Cost alone closes purchases.
Do not touch item/qty/price, source rows, reply, cursors, expenses or shops.

Same owner advisory lock as candidate 23, relation locks on source
requests and Cost shops, plus state relation lock serialize with legacy
writers, including absence/duplicate and closure races. Recheck
dependencies after mutation and outcome insert. No DML/trigger error
is converted into a definitive validation result. Failed attempted
DML may consume the nontransactional sequence, as before.

Exact outcome ledger retains target, expected revision, change, UUID,
saved applied revision or rejection reason, creation time. Replay
original outcome with current snapshot before fresh validation.
Target/expected/change mismatch for used UUID is an error. Target
revision mismatch is conflict (nonterminal, no mutation or outcome).
Fresh bounded exact rejection reasons: purchase_missing,
purchase_ambiguous, purchase_closed, legacy_reconciliation,
invalid_change, shop_unavailable, not_live_plan. Rejected UUID never
later saves; fresh review and new UUID needed. Out-of-envelope,
authorization, transport, unsafe snapshot and unexpected mutation
errors remain uncertain. No client-side outcome is inferred from a
generic SQLSTATE. Candidate 90 revokes both new RPC signatures and
retains ledger/history.

## Catalog, qualification and next phase

Candidate 32 pins the previously reviewed state table and trigger,
pause control, required owner-only RLS on actual request/shop base
tables, request keys and required field types. Cost shop fixture is
minimal synthetic (not a live catalog dump); actual hosted shop
catalog/policy and active consumer/grant inventory require later
explicit read-only verification. No changes to legacy views, tables,
policies or producer/Cost paths. Fixture copies the exact R016 purchase
board view and uses a minimal invoker shop view. Native and real signed
disposable tests cover source/plan CAS, immutable saved/rejected
outcomes, Cost closure, shop ownership, competing requests, duplicates,
legacy plan preservation, rollback/authorization/containment.
Prior combined Calendar/Sukkiri review and all earlier regressions run
first. R1R-CAP remains a mandatory independent pre-cutover gate.

N6B: adapt actual current Weekly Focus shop drop/clear controls, scoped
board/account generation and pending journal to exact target/snapshot/
UUID, durable retry, conflict/rejection review, and local-only behavior.
Preserve v182+ current ordinary-task, synchronization, focus group,
outbound and account isolation corrections. Do not silently use new
revision to bless cached drag, do not send on refresh/render, do not
modify Cost/Sukkiri sender or closure workflow. Verify real integration
before later shared activation. N7 and subsequent reviews remain
separate. No active client or production database changes in N6A.
