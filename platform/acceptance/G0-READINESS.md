# G0 — Recovery and shared-access readiness

**2026-11-25 (Japan). Read-only review complete; G0 is not cleared.**
Reviewed Commonplace `main` at `fca5040a467ea928b1f8b5e4c5cae6622c42af97`
(merged PR #103). General_apps remains the selected backend. Hosted changes,
learner enrollment and advancement to G1 remain on hold.

**Preparation update — 2026-11-26:** the
[signup compatibility change](SIGNUP-COMPATIBILITY.md) reconciles the candidate
with the hardened baseline described below; it has not been installed. The user
has deferred remaining restoration work while code development continues, and a
private resume note preserves the latest local checkpoint. G0 remains uncleared;
the observations below retain their original review date.

**Code preparation update — 2026-11-26:** the
[Code_sensei candidate](CODE-SENSEI-ISOLATION.md) covers all 23 observed tables
with a companion opt-in client staging build and synthetic tests. It is unapplied.
Verified ownership, old offline queues, client/device acceptance and the remaining
shared-app gates still need closure. This does not clear G0.

**HealthLog preparation update — 2026-11-26:** the
[archive candidate](HEALTHLOG-ARCHIVE-READINESS.md) covers all four old tables,
including parent/child ownership, clinic-only keys, read-only browser access and
current-client compatibility tests. It requires revised 01/02 and remains
unapplied. Real mappings, external-consumer acceptance, recovery and the
remaining shared-app gates still prevent G0 clearance.

**Eagle preparation update — 2026-11-26:** the
[workspace candidate](EAGLE-WORKSPACE-READINESS.md) covers verified membership,
linked Logi mutations and atomic deletion/archival, with a companion synthetic
staging client. The earlier Eagle Advanced consumer association is corrected
there. Deployed legacy writer/team and real client cutover remain unverified.
This is another prepared work group within G0, not G0 clearance.

**Roadmap session preparation update — 2026-11-26:**
[Candidate 08 and client staging](ROADMAP-SESSION-READINESS.md) prepare atomic
daily task/session changes, durable retries and explicit failure recovery. The
existing session RPC signatures remain intact. Broader Roadmap table/relationship
and caller checks remain open; no hosted action or G0 advancement is authorized.

This checkpoint updates the earlier [General_apps review](GENERAL-APPS-REVIEW.md)
without replacing its historical evidence. The
[Roadmap related-record candidate](ROADMAP-RECORD-READINESS.md) now prepares
owner-qualified parent links and bounded browser grants for the other eleven
Roadmap tables. Existing historical conflicts stop installation without changing
rows. The original invoker comparison API stays compatible; owning-client/hub,
provider and recovery gates remain open. This is G0 preparation only.

The subsequent [comparison-edit preparation](ROADMAP-COMPARISON-READINESS.md)
adds acknowledged preference edits, stale-version rejection and original-account
retry recovery in an opt-in Roadmap preview. Legacy import replacement/retry,
other caller and shared-project gates remain open; it does not activate sharing.

The next [comparison-import preparation](ROADMAP-IMPORT-READINESS.md) adds explicit
import targets, parent/product revision checks, retained replacement history and
account-owned staging retries. It leaves the original importer available until
its separate caller cutover; remaining editor, hub, provider and recovery gates
still prevent G0 clearance.

The [daily-reset preparation](ROADMAP-RESET-READINESS.md) now adds an atomic,
version-checked reset with account-owned retry recovery, preserving streaks and
study-session history. General editor/caller, provider and recovery gates remain
open. This is another bounded G0 work group, not permission to activate sharing.

The [task metadata preparation](ROADMAP-TASK-EDIT-READINESS.md) adds atomic
name/tag/expansion saves, retained drafts and version-checked account-owned
retries. Daily-log and creation recovery are recorded below; structural changes and
hub/caller acceptance remain separate. Hosted work and enrollment stay on hold,
and restoration remains deferred.

The [daily-log preparation](ROADMAP-LOG-READINESS.md) now adds acknowledged
entry creation with original-day/idempotent retries and retained failed drafts.
Task creation/capture preparation is recorded below; structural/hub/admission and other G0 gates remain
open. This does not activate sharing or resume deferred restoration.

The [task creation/capture preparation](ROADMAP-CREATION-READINESS.md) adds atomic
batches, retained drafts and request-owned retry slots. Structural task changes
and deletion recovery are recorded below. Hosted changes/enrollment stay on hold, and
restoration remains deferred; no G0 gate is cleared by this preparation.

The [structural-change preparation](ROADMAP-STRUCTURE-READINESS.md) adds atomic
moves/reordering/new-folder moves, explicit deletion review and retained study
history. Commonplace #131 and Roadmap #24 are confirmed merged. Suggestion/hub
delivery, actual callers and account-scoped local-state acceptance remain next.
Hosted changes/enrollment remain on hold; restoration remains deferred.

Follow the
[rollout order](SIGNUP-ROLLOUT.md) after the gates below are closed. A merged
preparation PR or passing synthetic tests do not clear those gates.

**Suggestion delivery preparation — 2026-11-27:**
[Candidate 17 and the isolated owning-client changes](ROADMAP-SUGGESTION-READINESS.md)
prepare atomic answer/session receipts, exact skip delivery retries, visible
recovery, publication retries and adapter acknowledgement checks. Commonplace
#134 and Roadmap #25 are confirmed merged. Remaining mirror/done/session callers,
hub contract/ordering and account-scoped state acceptance stay explicit gates.
No hosted work or restoration was resumed; this is not G0 clearance.

## What this review established

Read current project health, migration history, public/Storage catalog,
effective browser privileges, selected helper and Auth-trigger definitions,
deployed Edge metadata and the two previously identified legacy compute
handlers. Reconciled existing private recovery reports, the current backup
sidecar, Solitro's closed recovery assessment and the latest reported Akatsuki
recovery progress. No production application/Auth rows or secret values were
read. Hosted SQL used read-only transactions with local timeouts and rollback;
no signup, RPC mutation, provider call, migration or deployment was performed.

Raw catalogs, shared-app object details, function bodies, backup hashes and
private evidence locations stay in the separate operator report. No raw backup
was downloaded or restore repeated in this checkpoint.

| Area | Current result | Limit / next evidence |
| --- | --- | --- |
| Target | General_apps is healthy; existing personal study stays in place | Health does not establish recoverability or authorization |
| Existing Commonplace | Seven legacy tables retain owner policies and RLS | Six still have excess database privileges; review consumers before a scoped correction |
| Public catalog | 302/302 tables have RLS; 37/37 views use security invoker | Broad policies on other apps still exist; these counts are not an access-control pass |
| Shared registry | Effective browser TRUNCATE is now denied; current role lookup uses verified UUID linkage rather than email fallback | Other privileges/helpers and actual caller regressions still require review; this review did not make the changes |
| Shared Auth linking | Current definitions reject conflicting UUID links and stop automatic default-role creation | Live provider/signup behavior was not exercised |
| Signup candidate 04 | **BLOCKED: three of four trigger body fingerprints differ** | Reconcile the candidate with current hardening before any installation; do not merely replace hashes |
| Shared personal data / RPCs | Previously identified permissive-policy and ownership gaps remain | Owning-app fixes, verified mappings, client cutovers and allowed/denied regression evidence are required |
| Legacy compute routes | Source still shows shared-client-secret or generic-user authentication without the proposed explicit route entitlements | Candidate handlers are preparation only; other deployed routes also need entitlement closure |
| Platform activation | Six CP migrations absent from history and no CP relations/functions/private schema, material bucket or platform routes observed; both source activation configs are null | The visible live personal app cannot yet provide the prepared Admin Studio controls |
| Gateway / provider configuration | **UNVERIFIED** | Actual exposed schemas, Google/callback configuration, mailbox verification and configuration/secret recovery need separate evidence |

All 15 deployed Edge routes currently have gateway JWT verification disabled.
That flag alone is not a vulnerability finding: handler authentication and app
entitlement must be assessed separately. Only the two previously flagged compute
handler sources were re-read here; this is not a fresh full review of all 15.
No endpoint was invoked. Policy metadata does not establish actual gateway
exposure, and absence from migration history alone is not installation proof;
the current catalog was checked as well.

## Preserve the completed recovery work

| Evidence | Retain as completed | What it does not establish |
| --- | --- | --- |
| Earlier private backup audit | Saved database/roles archive integrity and 409 Storage objects matching their saved size/hash manifest | A usable restored Supabase service or an atomic database/Storage recovery point |
| Solitro's bounded R2 rehearsal | Four checkpoints closed; reported 302 matching public COPY blocks and 20,889 rows; selected index/publication repairs | Its assessment explicitly leaves 117 Auth-dependent FKs unrestored, zero local Auth users and effective Auth/RLS/Storage/Realtime recovery unproven |
| Current backup identity | The current saved sidecar agrees with the archive identity in the earlier private audit | It does not link the older Solitro CP3 result to this different snapshot; no new archive hash was computed here |
| Akatsuki A1E | Latest reported work continues in its separate isolated recovery environment | A final Auth/FK/runtime recovery report is not yet available; reported progress is not independently verified restoration |

Do not reopen Solitro's four completed checkpoints or rerun its successful public
comparison simply to obtain a different status. Its older input and the later
Akatsuki backup remain separate evidence sets. Different sizes/dates do not imply
corruption. Resolve any missing input association from retained evidence without
editing the original report, inventing a hash or treating an operator assertion
as cryptographic proof. The existing
[local identity collector](../operations/general-apps/README.md#r1-connect-the-existing-restore-result-to-its-input)
may record that limited association; it cannot certify runtime recovery.

Continue the already active Akatsuki recovery at its recorded stopping point.
Its final private handoff should identify the exact archive, local target, Auth
table coverage and original FK/index/trigger reconciliation. Keep restored
triggers contained until their dependencies and effects have been reviewed.
Record any remaining recovery limitations explicitly; do not fabricate Auth
users or remap owners to make constraints pass. A stock PostgreSQL data restore
alone does not demonstrate Supabase sign-in or real JWT authorization.

## Signup compatibility is a new stopping point

Candidate [04_commonplace_signup.sql](../operations/general-apps/04_commonplace_signup.sql)
was prepared against earlier shared Auth definitions. Three current definitions
now differ under the candidate's exact CRLF-normalized body-hash comparison.
The fourth matches, and the four expected trigger bindings remain present.
The six-migration prerequisite is also unmet. This checkpoint compared metadata;
it did not execute candidate 04 against the hosted project.

The changed definitions include new identity checks and a requirement that the
legacy account is already correctly linked before creating default settings.
Changing only accepted fingerprints would not preserve every new invariant in
the candidate's replacement bodies. Prepare a separate compatibility change:

1. Pin the current shared definitions and their owning change record privately.
2. Reconcile the complete replacement behavior, including non-anonymous identity
   validation, unique preapproval, non-transferable UUID links, retained approved
   roles and the legacy linked-account postcondition.
3. Preserve the Commonplace-only path: paused by default, atomic reservation,
   verified completion, suspended membership and no unrelated app records.
4. Test the current hardened baseline and proposed replacement with synthetic
   identities, wrong/duplicate/conflicting links, old sessions, legacy users,
   concurrent signup and both permitted and denied Commonplace admissions.
5. Retain failure on unexpected source/binding drift. After review, install only
   in the G2 window, following all six CP migrations and verified owner setup.

No trigger fingerprint, SQL candidate, immutable migration or application code
was changed during this read-only G0 checkpoint.

## Remaining work and exit criteria

These are work groups within G0, not new platform phases. Preparation may run
alongside recovery; each hosted repair still needs its concrete approved scope.

| Order / owner | Next action | Acceptance before G0 can close |
| --- | --- | --- |
| A — Existing recovery operator / Akatsuki | Finish the ongoing Auth/FK reconciliation and attach the private final report; preserve Solitro's closed assessment | Exact snapshot and recoverable cutoff recorded; remaining Auth, effective grants/ownership, real A/B RLS, private Storage bytes/download and service/configuration recovery evidence reconciled. Any unresolved required result keeps NO-GO |
| B — Commonplace + shared Auth owner | Prepare the candidate 04 compatibility correction above | Reviewed semantics and synthetic/disposable-stack regression pass; no blind fingerprint update or rollback of shared hardening |
| C — Owning shared applications | Resolve remaining private-data policies, privileged RPC paths, role helpers, excess grants and compute entitlements; coordinate client cutovers | New Commonplace-only JWT has no unintended shared-app access; current users, jobs and saved work retain their intended behavior. Candidate 02's six tables and two Edge candidates are not complete coverage |
| D — Shared project operator | Record actual API/Auth/provider settings and recovery/configuration custody; reconcile the final current catalog and source versions | Private schemas excluded from exposure; intended signup/mailbox/callback behavior established; no unknown required dependency or unreviewed drift |
| E — Release reviewer | Review the consolidated evidence and exact next change scope | Explicit G0 decision recorded. Only then prepare the G1 installation window; do not advance automatically after merging documentation |

The immediate PC work belongs to the existing Akatsuki recovery, not a second
Commonplace restore. Candidate compatibility preparation can proceed separately
without hosted writes. Do not repeat already observed registry repairs; first
reconcile their current definitions and acceptance evidence with the owning work.

Admin Studio's user/section controls are already implemented in the platform.
They become usable after the protected foundation and staged app are activated;
learner registration and access testing follow the controlled signup checkpoint.
The personal main page is not evidence that those server controls are installed.

Existing progress, notes, bookmarks, downloaded packs and offline manifests are
unchanged. Keep the current study origins and data. Public static curriculum
remains public; already downloaded material cannot be remotely recalled.

## Verification boundary

This change contains documentation only. Validate repository links, whitespace
and unchanged offline-shell integrity, and record CI on the resulting PR head.
CI validates repository behavior, not hosted recovery or G0 clearance. Physical
iPad/Android acceptance, restored private downloads and hosted A/B tests were
not run in this checkpoint.

Provider references: [grants and RLS](https://supabase.com/docs/guides/api/securing-your-api),
[database versus Storage backups](https://supabase.com/docs/guides/platform/backups).

**Consumer acknowledgement preparation — 2026-11-28:**
[Candidate 22 and its paired client](ROADMAP-CONSUMER-READINESS.md) prepare
exact-request suggestion/study acknowledgements, private sender confirmation and
retained recovery through lost replies. Commonplace #148 / Roadmap #31 are
confirmed merged. Shared-document/place writers, sender policy, real caller
cutovers and the other G0 gates remain open. This phase authorizes no hosted
installation or learner sharing; restoration remains deferred.

**Shared writer version preparation — 2026-11-28:**
[Candidate 23 and its paired recovery client](ROADMAP-SHARED-WRITER-READINESS.md)
add explicit document/place versions, atomic receipts and retained conflict
drafts after merged Commonplace #151 / Roadmap #33. Legacy implicit writers and
automatic suggestion/tag generation remain gated in staging. Sender policy,
live writer inventory/cutover and the other G0 requirements remain open. No
hosted installation, learner sharing or restoration is authorized by this work.

**Shared writer inventory and authority — 2026-11-29:**
[The seven-repository inventory and account-owner policy](shared-writers/AUTHORITY-AND-CUTOVER.md)
follow merged Commonplace #155 / Roadmap #34. A read-only catalog snapshot records
effective grants, routine fingerprints and trigger bindings without application
rows. It confirms excess whole-table privileges and distinguishes source callers,
copied SDKs, indirect triggers and privileged recovery paths. The next bounded
preparation is shared-table privilege containment; explicit Roadmap UI callers
and the coordinated legacy cutovers follow. G0/activation/enrollment remain on
hold; no hosted permissions, runtime callers or restoration changed here.

**Shared table privilege preparation — 2026-11-29:**
[Candidate 25 and its evidence](SHARED-TABLE-PRIVILEGE-READINESS.md) follow merged
Commonplace #157 / Roadmap #35. The bounded candidate removes excess whole-table
browser privileges on three shared tables while preserving legacy DML/RPCs,
triggers and data. It rejects ACL/role/catalog drift and has synthetic plus
disposable real-Auth acceptance. Hosted installation, G0/activation/enrollment
remain on hold; restoration stays deferred. Next: copied Roadmap place-settings
and manual-tag caller cutover, with automatic generation still separate.


### Calendar/Sukkiri corrected review checkpoint

[Review 1R-R](CALENDAR-SUKKIRI-REVIEW-1R-R.md) rechecks the merged current
Calendar/Sukkiri controllers against candidates 27–31 in disposable
Supabase. Original candidate-29 witnesses remain historical. The
collection capacity gap is an explicit pre-cutover gate; it need not
block independent Weekly Focus purchase-plan/place development.
G0 hosted activation, enrollment and legacy writer closure remain NO-GO.

**N7A place/visit preparation — 2026-11-30:** [Candidate 33](PLACE-VISIT-READINESS.md) separates Akatsuki's interactive visit naming from the detector and Roadmap metadata. N7B caller integration and combined Review 2 remain next. Hosted activation, enrollment and restoration remain NO-GO.

**Review 2 preparation — 2026-11-30:** [Combined rendered shared-functionality acceptance](SHARED-FUNCTIONALITY-REVIEW-2.md) retains Review 1R-R and adds exact N6B/N7B rendered caller evidence using the disposable real backend. Hosted cutover/enrollment, R1R-CAP, privileged recovery compatibility and legacy writer closure remain held.

**N8 privileged recovery compatibility preparation:** [Candidate 34](STATE-RECOVERY-READINESS.md) explicitly holds legacy R025 blind restore, allows an operator-only exact review and approved missing-row recovery outside coordinated documents, and closes recovery approvals during incident containment. Existing backup evidence, all original rows and guarded receipts stay intact. No hosted change, backup run, restoration, enrollment or activation is authorized. R1R-CAP and N9 remain separate.

**C4-R-B caller reconciliation — 2026-12-01 (Japan):** following merged
Commonplace #217, [paired caller acceptance](C4-R-PAIRED-CALLERS-READINESS.md)
reconciles the actual prepared Roadmap consumer and Japanese-study sender with
candidate 37. Exact source pins, real disposable publication and preserved
owner/journal/immutable-outcome checks complement Roadmap's rendered recovery
tests. Calendar/Sukkiri reference-specific review, Review 3 and N10 remain;
this preparation does not clear G0 or authorize hosted installation or activation.

**C4-R-C reference reconciliation — 2026-12-01 (Japan):** the
[Calendar/Sukkiri reference review](C4-R-REFERENCE-RECONCILIATION.md) identifies
two bounded corrections: preserve other apps' caches during Calendar worker
activation, and clear previous-visit feedback in Sukkiri's prepared runtime while
retaining exact saved work. Existing shared contracts, source pins, acceptance
groups and the four protected reference PRs are preserved. Broader notification,
theme and installable-PWA proposals remain separately tracked. Final-head CI and
manual merge precede Review 3 and N10; G0 and hosted activation remain held.

**Review 3 preparation — 2026-12-01:** [Original study-event status binding](REVIEW-3-STUDY-STATUS.md) prepares a separate evidence-bound status candidate and paired sender. Review 3 remains open; N10 follows its closure. No hosted SQL, caller cutover, enrollment, restoration or G0 clearance is authorized.

**Review 3 recovery/containment preparation — 2026-12-01:** [Recovery-safe incident containment](REVIEW-3-CONTAINMENT-RECOVERY.md) closes a failure path in candidate 90 without changing candidate 34 or restarting restoration. Review 3 remains open; paired Roadmap #44 merge and all existing hosted/device gates remain required. No hosted execution or activation is authorized.

**Review 3 offline owner transition preparation — 2026-12-01:** [Saved-owner transition boundary](REVIEW-3-OFFLINE-OWNER-BOUNDARY.md) retains original study data and binds local tickets to selector generations. Hosted/device acceptance and the paired Roadmap #44 merge remain required.

**Review 3 scheduled visit-sweep preparation — 2026-12-01:** Commonplace #225 and Roadmap #44 are confirmed merged. [Scheduled visit-sweep compatibility](REVIEW-3-VISIT-SWEEP-COMPATIBILITY.md) prepares the exact optional R018 job within candidate 36 without a hosted install or scheduler change. Review 3 remains open and G0 remains NO-GO.

**Review 3 health registry preparation — 2026-12-01:** Commonplace #227 is merged; 802 native tests, 346 browser tests and 200 disposable integration groups passed with cleanup. [R025 health registry integrity](REVIEW-3-HEALTH-REGISTRY.md) prepares guarded browser mutation closure for two monitoring tables without changing existing job definitions or deferred restoration. Hosted reconciliation and Review 3 closure remain on hold.

**Review 3 health report preparation — 2026-12-01:** Commonplace #228 is merged and passed 805 native, 346 browser and 201 disposable groups with cleanup. [Locked R025 report processing](REVIEW-3-HEALTH-REPORT-PROCESSING.md) prepares a separate guarded candidate after 39. No hosted execution, schedule change, receipt conversion or activation. Remaining legacy-hub and hosted/device gates remain held.

**Review 3 hub stream authority preparation — 2026-12-01:** Commonplace #229 merged with 808 native, 346 browser and 202 disposable groups passing and cleanup. [Shared hub stream privilege boundary](REVIEW-3-HUB-STREAM-PRIVILEGES.md) prepares candidate 41, preserving existing row-level callers and closing unnecessary whole-table/sequence-reset privileges. Remaining legacy direct row authority, hosted/deployed and device acceptance stay held.

**Review 3 Cost legacy caller preparation — 2026-12-01:** [Cost source reconciliation](REVIEW-3-COST-LEGACY-CALLERS.md) constrains dormant generic document methods in a pinned review-only SDK preparation and retains the actual active address-reply defect witness. Exact Cost purchase/order/publication, deployed and hosted caller acceptance remain explicit holds; no runtime change or G0 clearance.

**Review 3 Cost exact purchase replies:** [Candidate 42](REVIEW-3-COST-PURCHASE-REPLY.md) prepares owner-gated exact purchase reply and immutable receipt without expense creation or legacy cutover. Actual Cost caller/expense logging and hosted catalog/adoption remain held. G0 NO-GO.

**Priority update — 2026-12-02 JST (EA-1):** The immediate objective is a limited online-only Excel learner release. See [EA-1 architecture review](EA-1-RESTRICTED-EXCEL-RELEASE.md) for the proposed isolated learner project, existing Admin Studio reuse, and the separate EA-2–EA-5 gates. RM-A3D #238 is merged; RM-A3E and subsequent Roadmap work, remaining Review 3, N10 and the General_apps G1–G6 rollout are paused, not canceled. This proposal does not change the selected backend for the existing personal application, waive G0, authorize provisioning, or approve any hosted access, signup or learner release.
