# C4-R-B — paired exact consumer and study sender acceptance

**Subsequent reference review:** [C4-R-C](C4-R-REFERENCE-RECONCILIATION.md)
classifies the protected Calendar/Sukkiri feature branches, corrects two current
regressions in their owning repositories and preserves this phase's exact pins
and backend evidence. Its separate notification/theme/PWA proposals remain open.

**1 December 2026 (Japan). Prepared callers and disposable acceptance only.**
Commonplace #217 is merged at `067f6cb1681b1b7665e79e1650b5b2144c126f8c`.
Its final server change passed 781 native tests, 344 browser tests and 187 real
Supabase groups, including successful disposable stack cleanup. Candidate 37
remains unchanged in this phase.

## Paired source identity

[Roadmap #43](https://github.com/Celeritas7/Roadmap_advanced/pull/43) prepares
the caller changes at `571a8b6ef910a538caeb6cd43ac54d048ffd8eb1`, tree
`c8dbaa59d85e38b94964a46022ff7e8006d35f5f`. The caller manifest records the exact
Git blob for each source; the loader verifies original bytes before erasing
TypeScript types. Only the bounded runtime dependency graph is served.

| Pinned Roadmap source | Responsibility |
| --- | --- |
| `access/staging/consumer-ack.ts` | Exact five-field no-reply proof and expected immutable outcome |
| `access/staging/account-rpc.ts` | Original owner, account epoch and captured session token |
| `access/staging/suggestion-contract.ts` | Original intent, complete normalized answer, first committed day and exact skip effect |
| `access/staging/study-report-contract.ts` | Separate current study view and immutable receipt outcome |
| `access/staging/study-caller.mjs` | Durable sender journal, complete original event verification and private delivery status |

The original Japanese-study source remains pinned in Roadmap to
`Celeritas7/Japanese_study_app_advanced` commit
`9dc3ecf44371d26891ee4e883eada84140fbf3e4`, `js/rmSession.js`, SHA-256
`200465e82cc44cd527d41f5519151a0184639a736e6c323a6eae9c69805c7aa4`.
Its existing fixture preparation is loopback-only. No production source or
caller deployment is changed.

## Reconciled caller behavior

The prepared consumer requires exactly
`{seq,kind,status:"delivered",outcome,replayed}` for its original event and
immutable outcome. Legacy reply-shaped proof, extra fields, another event and
a different valid outcome retain the journal. The study sender accepts only
that exact delivered shape or `{seq,kind,status:"pending"}`; its original public
row must have explicit null `reply` and `reply_seq`, unchanged owner, source
clock and complete effect. Public delivery status alone cannot confirm work.

Suggestion replay validates every normalized field. Another device's first
committed valid logical day may differ from the retrying device's proposed day;
that evidence is returned without rewriting the original saved intent. Study
replay may display newer or removed state while acknowledgement still binds
the original `receipt_outcome`. Only `reported`, `preserved` and `superseded`
are study receipt outcomes. The existing account/epoch/byte checks, skip
publication, recovery journals and render-before-confirm order remain.

## Real publisher dependency

Earlier disposable groups inserted synthetic original and follow-up events
directly. This paired fixture needs the actual publisher because both the
prepared skip consumer and the Japanese-study sender call `akatsuki_publish`.

The fixture pins unmodified excerpts from `Celeritas7/Akatsuki` commit
`11e03b3b7a77f72fab3dbdc11c6b351657e6115b`:

| Source | Exact Git blob | Use |
| --- | --- | --- |
| `sql/akatsuki_schema_R001.sql` | `00410540d886190ab73540184e6beae329a6badc` | App and route table definitions |
| `sql/akatsuki_hub_hardening_R017.sql` | `f4d5ea846b64b7fbd097cd4e1eeda0e29c0cff7b` | Actual `akatsuki_publish(jsonb)` definition |

These source files match the previously reviewed R001/R017 bytes. Each stored
excerpt also has an independent SHA-256 guard. The publisher remains
`SECURITY INVOKER`: it checks owner-scoped vocabulary, emitter, acceptor and
route, then writes a real request. App strings remain registry claims; they do
not authenticate separate apps.

Only fresh disposable actors receive synthetic app/route/vocabulary rows.
New registry tables permit owner-readable `SELECT`, and the new fixture function
permits authenticated execution. Installation refuses missing existing hub
permissions; it never restores an existing table/sequence grant. Authority
snapshots verify that N9 targets, existing policies/column ACLs, reviewed
Roadmap functions, role memberships and default privileges stay unchanged.
Install and cleanup do not consume the hub sequence. Cleanup removes fixture
objects, restores its vocabulary and retains all published request evidence.
This verifies the pinned publisher on the disposable stack, not the current
hosted publisher or the retirement of all legacy hub mutation authority.

## Layered acceptance

Roadmap's actual prepared adapter, sync, recovery and rendered view paths are
covered by its own browser suite. On the submitted source tree, 184 native and
65 browser tests passed locally; staged TypeScript/build and the production
build with isolated synthetic configuration also passed. Final-head CI remains
the recorded merge gate.

Commonplace appends nine C4-R-B groups to the existing 187, using two fresh
signed synthetic accounts and three isolated Chromium contexts. Its browser
entry supplies local sessions and transport failures after genuine responses;
the pinned modules perform persistence, validation, publication and confirmation.
The fixture does not claim to render the whole Roadmap UI.

| Paired group | Evidence |
| --- | --- |
| Fresh accounts and pins | Empty consumer gates deny writes and retain saved work |
| Two caller devices | First committed logical day survives another device; both publish the same skip effect and concurrent acknowledgements create one receipt |
| Lost acknowledgement | Committed response loss survives cold reload and exact retry without changing journal identity or consuming an acknowledgement sequence |
| Legacy proof | Reply-shaped transport evidence is refused; historical candidate-22 evidence remains held |
| Study publication and consumption | Real sender publication survives lost response; consumer displays newer study work while confirming the original receipt outcome |
| Sender recovery | Old public/private reply evidence, lost status and A–B–A delayed responses retain original bytes |
| Consumer account changes | Delayed receive and acknowledgement cannot cross account epochs |
| Database lock waits | After a real signed caller receipt, authenticated-role SQL probes recheck committed original-owner, source-clock and task-deletion changes; no acknowledgement is written |
| Revocation and isolation | Source revocation and foreign/private reads fail; journals and acknowledgement sequence stay intact |

All earlier acceptance groups and candidate-22 historical tests remain. The
existing full-stack guard restricts execution to its fresh loopback Supabase
project. Existing shutdown ordering waits for Edge serving to close before
the project-scoped stop. The full CI log must report both all groups passed and
successful stack cleanup.

## Protected references and remaining phase boundaries

| Reference | Preserved head | Reconciliation |
| --- | --- | --- |
| Commonplace #150 | `38ec44a76d9b4824d0b0532e8be09742a27a60cd` | Candidate 37 retains no-reply/first-day evidence; C4-R-B adds event owner, source clock and task deletion after real database lock waits |
| Roadmap #32 | `cee46bbd4d365d35d49413b4d258c1898eaad1d7` | Retain source-clock and delayed sender status regressions, while keeping main's stricter normalized answer and immutable outcome checks |
| Calendar #4 | `66223df4e7931225de8513a2f2931bc5d64ae692` | Reference-specific regression review remains outstanding |
| Sukkiri #4 | `2da38f3cf75c4e73c986f409729797df44b9e8c8` | Reference-specific regression review remains outstanding |

These PRs are neither merged nor modified by this phase. The first three remain
draft references; Sukkiri #4 retains its observed open, non-draft state.
Reference #150's consumer-source, study-source, pause and identity rejection
coverage remains in the historical tests; candidate 37 retains the same guard
path and adds committed consumer-source revocation coverage. New event/clock/task
lock-wait probes run after candidate 37 with actual prepared caller receipts.

Review the paired PRs together and preserve the exact source pin if either
caller changes. Merging preparation does not authorize an independent server
or caller cutover. Calendar/Sukkiri reference review, Review 3 and N10 follow;
hosted catalog, deployed/offline callers, privileged jobs and physical-device
qualification remain separate activation gates. No hosted SQL, installation,
enrollment, restoration, automatic merge or activation is included.
