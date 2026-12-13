# Review 1R — Combined Calendar and Sukkiri caller/backend acceptance

**Preparation only; NO-GO for hosted activation and N6 until correction review.**
Calendar main `268e0d8ea3eecb8425d32c82ff6b19af81f775d6` (F1 #8);
Sukkiri main `a6657a2cdf024b7754c730578d6de9683c8cb768` (G2 #12);
Commonplace baseline `3f71acb19418520c57d942fb8a3e2525195055c5` (candidate
27/28/29 present; Excel development independent).
Roadmap main `4295359a846f8244e0b0a9d6ef5865b1a0aa778e`.

## Method and scope

Run the combined acceptance within the existing guarded disposable Supabase
runner, immediately after the candidate 29 groups and before containment.
Use two additional real synthetic Auth identities created with the original
fixture accounts, separately enable their reviewed path gates, and disable
those gates afterward. Existing other fixture accounts, rows and receipts
are not cleared. The Chromium page loads byte-for-byte copies of the six
merged Calendar and Sukkiri controller/cache/adapter source files; source
Git blob hashes are verified in native CI and before execution. These are
test-only fixtures, not new deployed caller sources. Use the platform's
locked real Supabase SDK, original owner-bound adapters, Web Locks, localStorage
and actual IndexedDB. The browser is loopback-only, has no service key,
and sends real signed requests to the same disposable Supabase instance.
The only synthetic transport controls withhold/drop an actual response or
simulate no network; no invented success, conflict or rejection response.

The review exercises cross-app reads/writes, legacy scalar migration and
exact replay, definitive rejection and correction, cold journal/cache
reload with RPC transport offline, independent-device conflicts, owner
switch during a delayed read, and explicit deletion. It checks the
previous successful/rejected request ledgers and actual server collections.
The earlier real Sukkiri DC runtime and original Calendar rendered
interaction suites remain independent synthetic transport qualifications:
this combined page directly exercises the unchanged actual controller
and adapter APIs, not the full two rendered UIs against the backend.
Cold offline Auth boot, installed physical devices, production runtime
cutover and hosted enrollment are not certified here.

## Corrections to phase before N6

These are deliberately reproduced defect witnesses, not claims that the
invariants passed. The review suite must fail if a planned witness does
not reproduce until the finding is investigated/reclassified. After a
correction, invert its witness to assert the safety invariant.

| ID | Finding / planned bounded correction |
| --- | --- |
| R1R-A | Held garbage deletion replacement is only validated by the caller. The target-only CAS server can save the deletion after another real signed connection deletes the replacement. Prepare a separate server candidate that enforces the cross-row invariant under the existing owner/legacy locks, with exact outcome/rollback semantics. |
| R1R-A2 | Adapt Sukkiri's held deletion wire/recovery and immutable retry protocol to the reviewed server contract, preserving all original attempted markers and old receipts. Do not auto-rewrite an already prepared UUID. |
| R1R-B | Sukkiri writer and candidate 29 accept a home interval of 36501 while Calendar's safe projection rejects values above 36500, retaining the previous whole collection. Align the producer/consumer renderability and server value limits explicitly; retain legacy invalid rows for reconciliation rather than silently pruning them. |
| Review 1R-R | Rerun combined actual callers, server candidate/containment and all old regression suites; assess new findings before N6. |

Other retained limitations: complete loss of all browser storage evidence
requires reconciliation; physical-device acceptance, full two-app rendered
UI/real-backend acceptance, G2 photo-style integration at eventual caller
cutover, legacy direct DML and old-writer closure (N8/N9), and C4-R remain
outstanding. A replacement may also be changed by legacy DML until the
separate closure phases. None of these are a license to change production
or require PC restoration for ordinary development.

No server candidate, deployed app, production database, hosted installation,
activation, enrollment or protected reference PR is changed by this review.
Exact-head CI and defect-witness evidence belong in the PR.

### R1R-A server preparation

Candidate 30 is documented in [CALENDAR-REPLACEMENT-PROTECTION-READINESS.md](CALENDAR-REPLACEMENT-PROTECTION-READINESS.md). The historical candidate-29 witness remains a baseline; the subsequent candidate-30 real signed groups assert the corrected server invariant. R1R-A2, R1R-B and Review 1R-R remain separate. No hosted activation.

### R1R-B1/B2 — Value contract alignment

Split the existing R1R-B correction by ownership: candidate 31 in Commonplace first, Sukkiri new-review/prepare validation second. See [CALENDAR-CONSUMER-VALIDATION-READINESS.md](CALENDAR-CONSUMER-VALIDATION-READINESS.md). Candidate 31 keeps the historical candidate-29 witness and asserts the corrected server-to-pinned-reader value contract in new groups. Review 1R-R remains required; hosted activation and N6 stay on hold.


### Review 1R-R — corrected caller/backend qualification

See [CALENDAR-SUKKIRI-REVIEW-1R-R.md](CALENDAR-SUKKIRI-REVIEW-1R-R.md).
Keep the original candidate-29 witnesses historical. Candidate 30/31 and
current merged caller acceptance execute after them with separate owners.
N6/N7 **development preparation** may proceed after passing review;
capacity and all hosted/cutover gates remain required before activation.
