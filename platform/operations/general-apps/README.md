# General_apps access-repair preparation

**Review candidates only — no hosted change or learner activation.** Prepared
against merged PR #96 (`41feea4e3d6ff1fb8dc7e87f6cbd4af5f609fdbb`) on
2026-11-25 (Japan). These files are deliberately outside
`platform/supabase/migrations/` and are not copied into the normal staging package.
Do not run a directory glob, database reset or automated deployment against the
shared project. The six existing platform migrations remain unchanged.

Use the [current migration and signup rollout order](../../acceptance/SIGNUP-ROLLOUT.md)
before execution. Candidate 04 depends on all six CP migrations and follows owner
verification/bootstrap; it is not an early shared repair to apply before that
foundation. Installing it leaves new Commonplace signup paused.

Candidate 04's [2026-11-26 compatibility update](../../acceptance/SIGNUP-COMPATIBILITY.md)
requires the current hardened Auth baseline and preserves its identity, link and
settings checks. It is still unapplied and is not a replayable upgrade. Remaining
restoration verification is deferred while code work continues; it remains a
live-rollout prerequisite, with the resume details retained privately.

This is the first concrete repair package from the
[General_apps review](../../acceptance/GENERAL-APPS-REVIEW.md). It does not close
every shared-app finding or prove recovery. The existing personal study system,
Supabase configuration, downloaded packs and live records have not changed.

## Prepared candidates

| File | Effect when explicitly applied | Deployment prerequisite |
| --- | --- | --- |
| `01_access_foundation.sql` | Protected legacy-to-Auth identity mappings, expiring Edge grants and caller-only identity/entitlement RPCs; no automatic backfill | Confirm target, backup and compatible schemas; keep `ga_private` outside exposed API schemas |
| `02_legacy_policy_guards.sql` | Restrictive guards on six legacy tables, including Eagle units and progress | Candidate 01, verified mappings, Eagle members including a confirmed writer, reviewed policy and grant baselines, and all three client cutovers |
| `03_roadmap_session_owner.sql` | Enforce matching owners for tasks, child tasks and sessions. Start and complete retain their signatures and return a saved session ID | Candidate 01, both reviewed RPC fingerprints, consistent historical ownership, caller regression and recovery checkpoint |
| `04_commonplace_signup.sql` | Administrator-managed admission, revision-checked recovery, atomic UUID reservation and verified completion | Six CP migrations, verified CP administrator, reviewed foundation fingerprints and four ordinary nondeferred legacy triggers; installed **disabled** |
| `05_code_sensei_isolation.sql` | Full Code_sensei ownership graph, member-only curriculum, retry receipts and atomic project saves | Candidates 01 and 02, verified mappings, owning-client cutover and old saved-work reconciliation; see [preparation evidence](../../acceptance/CODE-SENSEI-ISOLATION.md) |
| `06_healthlog_archive.sql` | Read-only verified-owner access across all four HealthLog archive tables; preserves original keys and relationships | Revised 01 then 02, verified mappings including clinic/dose-only keys, reviewed archive consumers and recovery; see [readiness evidence](../../acceptance/HEALTHLOG-ARCHIVE-READINESS.md) |
| `07_eagle_workspace.sql` | Verified Eagle membership, linked Logi graph guards and atomic deletion/archival RPCs | Revised 01/02, reviewed registry and exact graph baseline, plus `eagle-graph-v1:` client evidence; see [Eagle readiness](../../acceptance/EAGLE-WORKSPACE-READINESS.md) |
| `08_roadmap_daily_actions.sql` | Atomic daily task/session actions with owner-scoped retry receipts | 01/03, exact source/owner baseline and coordinated client/recovery acceptance; see [Roadmap session readiness](../../acceptance/ROADMAP-SESSION-READINESS.md) |
| `09_roadmap_record_ownership.sql` | Owner-qualified links, comparison pick membership and bounded browser grants across the other eleven Roadmap tables | 01/03, reviewed exact catalog, consistent historical links/picks and owning-caller/recovery acceptance; see [record readiness](../../acceptance/ROADMAP-RECORD-READINESS.md) |
| `10_roadmap_comparison_edits.sql` | Acknowledged, version-checked comparison weights/picks and private before/after retry receipts | 01/03/09, exact comparison contract and coordinated client/recovery acceptance; see [comparison readiness](../../acceptance/ROADMAP-COMPARISON-READINESS.md) |
| `11_roadmap_comparison_imports.sql` | Explicit-target, revision-checked comparison imports, retained before/after history and original-request replay | 01/03/09/10, matching import preview/caller contract and retention/recovery review; see [import readiness](../../acceptance/ROADMAP-IMPORT-READINESS.md) |
| `12_roadmap_daily_reset.sql` | Atomic, version-checked daily reset with retained history and original-account retries | 01/03/08, exact timer/day contract and owning-client/retention/recovery acceptance; see [reset readiness](../../acceptance/ROADMAP-RESET-READINESS.md) |
| `13_roadmap_task_edits.sql` | Atomic, versioned task name/tag/expansion edits with private history and saved retries | 01/03, coordinated metadata client and retention/recovery acceptance; see [task edit readiness](../../acceptance/ROADMAP-TASK-EDIT-READINESS.md) |
| `14_roadmap_log_entries.sql` | Acknowledged daily-log creation, stable retry identities and private creation receipts | 01/03/09, coordinated log client and retention/recovery acceptance; see [log readiness](../../acceptance/ROADMAP-LOG-READINESS.md) |
| `15_roadmap_task_creation.sql` | Acknowledged task creation and atomic capture batches with private UUID reservations | 01/03, coordinated creation client and retention/recovery acceptance; see [creation readiness](../../acceptance/ROADMAP-CREATION-READINESS.md) |
| `edge/` | Candidate `claude-proxy` and `code-exec` handlers require a verified non-anonymous user and a current explicit function grant | JWT-capable clients, per-user grants, source drift review and each owning app's deployment review |
| `17_roadmap_suggestion_delivery.sql` | Atomic suggestion answers/session starts and durable skip delivery receipts | 01/03/09, exact catalog and routine review, legacy answer reconciliation and owning hub/caller acceptance; see [suggestion readiness](../../acceptance/ROADMAP-SUGGESTION-READINESS.md) |
| `90_containment.sql` | Close new admission, pause both Edge routes, pause Roadmap routines and revoke their browser execution permissions | Full shared incident only. Review the per-component results and retain individual entitlements |

The SQL runs in transactions. Session/trigger definition drift aborts the relevant
candidate before replacement. Normalized definition hashes ignore line-ending
differences, not code changes. The new private tables have RLS and no frontend or
service-role table grants; trusted operators manage mappings and Edge grants.
No real user ID, email, token, key or ownership assignment is embedded here.

## Compatibility findings and owning-app work

| Consumer | Observed contract | Required client/owner review before enforcement |
| --- | --- | --- |
| [Code_sensei](https://github.com/Celeritas7/Code_sensei) | Its `user_id` references a separate app user table. The production entry point still uses anonymous headers and a display-name lookup | [Companion PR #4](https://github.com/Celeritas7/Code_sensei/pull/4) prepares verified JWT access and account-scoped work in an opt-in staging build. It requires 01/02/05, real verified mappings and original saved-work/queue reconciliation before cutover. It is not a deployed client or a real cutover attestation |
| [HealthLog](https://github.com/Celeritas7/HealthLog) | The legacy archive stores textual user keys; current sync has a separate authenticated implementation | [Archive readiness](../../acceptance/HEALTHLOG-ARCHIVE-READINESS.md) covers all four old tables. Inspected current desktop/mobile clients use the separate UUID tables. Candidate 06 prepares read-only archive access after revised 01/02; real mapping and external-client acceptance remain required. Never cast a textual key or assign history to the first admin |
| [Eagle/Logi legacy workspace](https://github.com/Celeritas7/Logi_assy_advanced) | Shared units/progress depend on Logi projects, assemblies, versions and nodes. Eagle Advanced uses a different table family | Candidate 07 and an opt-in Logi staging client prepare verified membership and atomic parent operations. Deployed legacy writer/team/cutover remain unverified; see [corrected inventory](../../acceptance/EAGLE-WORKSPACE-READINESS.md) |
| [Roadmap_advanced](https://github.com/Celeritas7/Roadmap_advanced/blob/main/src/store/studySessions.ts) | Uses start and complete RPCs, session reads and direct undo | Candidate 08 and an opt-in staging client prepare atomic daily changes and persistent retries. Existing RPCs stay compatible; actual callers, ownership history and the broader Roadmap graph still need acceptance. See [session readiness](../../acceptance/ROADMAP-SESSION-READINESS.md) |
| Existing shared Auth clients | Four triggers enforce admission/link the shared registry/create other app settings | Legacy-approved signup keeps its current path and approved role. CP-only signup creates no legacy role/profile/settings and no CP membership; verified registration and section grants remain separate |

The candidate foundation creates no second editable browser role registry. The
legacy identity map only connects an existing app record ID to a verified Auth
UUID. It does not change that legacy record ID or infer a link from email/name.
One Code_sensei account must resolve to exactly one mapped app identity; zero or
ambiguous matches deny access. Existing unmapped/null-owned data is preserved,
and enforcement stops until it is reviewed.

Candidate 01 accepts a Code_sensei mapping only for an existing source UUID and a
confirmed Auth account. A confirmed account can own multiple reviewed HealthLog
keys. An archive key must exist in visits, clinics or dose logs when mapped; clinic-only
keys are valid. Records keep their original keys. Both mapping and lookup require
a verified non-anonymous Auth account.
Retire an unused key before reusing it. Mapping corrections record the old and
new UUIDs, time, database login and active role in protected history. Associate
each correction with its operator ticket when using a shared database login.

Candidate 02 locks the mapping and cutover evidence while checking the source
tables, effective browser privileges and each existing permissive policy. Allow a
maintenance window for these locks. Changed policies, inherited privileges that
survive revocation, or browser column grants stop installation for review.
Populate the Eagle membership list from the owning team's approved UUIDs.
Deleting an upstream project or assembly, or changing a version, may modify
Eagle units through a foreign key. These writes require an Eagle writer, including
indirect writes from background jobs. Confirm those callers before enforcement.
A denied cascade rolls back the original operation.

Candidate 03 validates the owner relationships against existing rows in the same
transaction as the RPC replacements. An inconsistent historical link aborts the
installation. Preserve the affected records and obtain the owner's reconciliation
decision. Successful start and complete calls return the session UUID, including
on retry. A suppressed write produces an API error. Both RPCs also check a private pause flag. Containment retains the session ledger.

`ga_can_call_edge(name)` accepts no user ID and checks the current JWT subject.
The verified caller's client checks that grant before input processing. After
validation, the service client calls `ga_reserve_edge` with the UUID returned
by Auth. Its committed transaction authorizes one outbound attempt. It locks
the route and grant, checks expiry against the clock, and reserves quota.
Withdrawal stops subsequent reservations. A provider failure after reservation
still counts. Neither the browser nor a shared client secret can reserve a call.

The AI route retains the existing shared limit of 200 attempts per Tokyo day.
Execution starts with both limits unset and refuses all submissions until the
service owner approves positive shared and per-user daily caps. Confirm the
existing global budget function, both owning clients and their intended user
rosters first. Coordinate both release handlers with the canonical Akatsuki
repository. This review does not release a provider function. Use mocked
providers throughout acceptance. Commonplace's prompt generator needs no paid call.

## Signup behavior and containment

After the six migrations, candidate 04 checks a reviewed function fingerprint
from each migration, including U9 registration, and the four shared triggers'
bodies, bindings and firing schedule. The private signup control starts disabled.
Enabling it requires separate rollout approval and the existing shared-project
and recovery checks. Verify the hosted provider's mailbox-ownership guarantee.

In an enabled Admin Studio, open **Signup requests**. Preparing a normalized
email creates a 24-hour request. Existing verified accounts without a reservation
still use **Register a learner**. The new controls require the candidate RPCs.

The read-only `cp_admin_signup_status()` RPC reports the private control as
enabled or paused; a missing row reports unavailable. Only a verified active
Commonplace administrator may read it. **Signup requests** displays that status
on entry, after request actions and on manual reload. An older installation
without the RPC, a failed read or an invalid response displays unavailable;
an administrator permission denial clears the workspace. Preparing a request
never opens signup, and this interface supplies no enable switch. The status
describes this admission gate only, not provider readiness. These changes update
the unapplied candidate; they do not apply it or authorize rerunning it against
an existing installation.

| Action | Effect |
| --- | --- |
| Prepare | Creates the first request for the address. A duplicate cannot renew or reopen an earlier decision. |
| Signup | Reserves the Auth UUID in the same transaction as the Auth insert. A failed insert releases the reservation. A missing or disabled control, expired or withdrawn request, or conflicting legacy approval denies signup. |
| Confirm and register | The learner confirms the original account. Reload requests, check the reserved Auth ID and select **Register suspended learner**. The server checks the verified address and reserved UUID. Membership starts suspended with zero section grants. |
| Withdraw | Stops completion even after later confirmation. The Auth identity and saved work are retained. Manage completed learners through membership controls. |
| Renew or resume | After withdrawal or expiry, extends the request. A reserved account keeps its UUID and resumes confirmation through its original Auth method. An identity mismatch requires review. |
| Release for legacy approval | Releases only an unused, withdrawn or expired reservation. The history remains and the owning app must approve the address independently. Bound identities cannot be transferred. |

The completion RPC accepts an admission ID, expected revision and display name.
Other review actions also require the displayed revision. Reload after a conflict.
The signup trigger locks the control row through commit, then uses wall-clock time
for the expiry decision. Completion checks expiry again. Closing the control
stops new reservations. Withdraw an outstanding request to cancel its completion.

Legacy signup requires one preapproved role. It binds an empty UUID or accepts
the same UUID. Conflicting or ambiguous identities abort the Auth insert.
Existing legacy role helpers and other shared policies remain deployment dependencies.

For an incident affecting one component, record the approved scope and time.
Close new admission by setting the singleton signup control to disabled. Pause
a single Edge route by setting `ga_private.edge_routes.paused` for its exact
function name. Check that one row changed, that its previously entitled fixture
is denied, and that the unaffected route still works with a mock provider.
Pause Roadmap through its singleton and review all installed prepared routine ACLs.
If candidate 34 is present, first close recovery approvals and use the recovery/pause
lock ordering and postconditions in candidate 90; never set the maintenance pause
while a recovery approval may remain enabled. Treat a failed stop or partial
installation as incomplete and retain the existing pause state.
Candidate 90 also revokes the optional daily/comparison APIs (08/10/11/12/13/14/15); it does not
freeze legacy direct writes or the unchanged comparison importer. Preserve the
underlying grants, identities, saved work, queues and packs. Existing admissions
and memberships can be withdrawn or suspended individually through Admin Studio.

For a full incident, execute candidate 90 standalone in one database session
with no outer transaction. Each component reports its outcome. If a control,
routine or privilege has drifted, the runner reports incomplete containment
after committing successful stops. The [Review 3 recovery guard](../../acceptance/REVIEW-3-CONTAINMENT-RECOVERY.md)
holds the pause if approvals were not stopped or have changed between transactions;
independent RPC revocations still proceed. Capture the component results and final error
in the private incident record. Verify effective access with representative
roles. Inherited routine privileges need review even when the runtime pause
blocks the caller. For a pre-candidate function still serving traffic, use the
owning application's approved stop procedure and verify that endpoint separately.

Before resuming, check the repair and the current roster, expirations and prior
withdrawals. Unpause only the approved Edge route. For Roadmap, verify both
routine definitions and ACLs, restore the intended authenticated EXECUTE grants,
then release its pause. Verify retained sessions and allowed and denied fixtures.
Keep the same study origin and namespace. Never bulk regrant user entitlements.

## R1: connect the existing restore result to its input

The prior private audit verified archive integrity. The earlier Windows CP3
report still has no established link to the exact archived dump verified there.
No live restore is claimed. Reuse the existing Solitro recovery work.

On the computer holding the **exact dump used for CP3**, run the local Node 22+
collector with explicit paths:

```powershell
node platform/operations/general-apps/capture-recovery-identity.mjs --archive "PATH-TO-EXACT-CP3-INPUT.dump" --report "PATH-TO-solitro_cp3_utc_integrity_report.txt" --out "NEW-PRIVATE-EVIDENCE.json"
```

The collector streams SHA-256, records byte sizes, parses only the six CP3 count
fields and never connects to a database. It rejects changed inputs and refuses
to overwrite output. It stores no absolute input paths, raw rows or report text.
The PGDMP header check is not a full archive validation. `--expected-sha256 HASH`
can compare the input with the hash in the private audit. A different hash means
a different input, not corruption. `--confirm-restore-input` records an operator
assertion only; it never upgrades it to a cryptographically established link.
Only a source hash already embedded in the report establishes that limited
hash association, and even that does not prove the report's authenticity or
Auth/RLS/Storage recovery. Every output keeps `deployment_ready: false`.

The collector accepts UTF-8 and BOM-marked UTF-16LE Windows reports. Preserve
the original report bytes. After writing private evidence, exit 0 means the
reference hash, embedded source hash and reported counts agree. Exit 2 flags a
mismatch, and exit 3 flags incomplete linkage. Exit 1 means the input or capture
failed. An operator assertion alone still yields incomplete linkage. None of
these results establishes service recovery.

For an initial Windows check without Node, `Get-FileHash -LiteralPath` with
`-Algorithm SHA256` is sufficient to identify the candidate dump. The operator
must still confirm it is the one actually used for CP3. Do not upload the raw
database, role export or user records to the public repository.

After identifying the input, finish the existing isolated restore checks:
Auth identities/FKs, effective grants/function ownership, A/B RLS execution,
private Storage bytes/download authorization and server-secret/config recovery.
Keep the completed 302-table, 20,889-row Windows comparison. Associate the exact input SHA-256 when available. Auth, RLS, private Storage and server configuration each require independent restore evidence.

## Coverage and remaining gates

Candidate 02 covers six legacy tables. Candidate 03 covers the Roadmap task
hierarchy, session ledger and two RPCs. Other candidates cover the four Auth
signup triggers and two Edge routes. It is **not a complete shared-project
authorization repair**. Remaining broad tables/functions, email-fallback role
helpers, other Edge routes, actual exposed-schema settings, affected client
cutovers and the owner identity mappings still require closure. No unverified
mapping or client-readiness attestation is supplied for live use. The additional
Code_sensei paths are covered by the unapplied
[candidate 05 preparation](../../acceptance/CODE-SENSEI-ISOLATION.md), including
exercise, attempt and game-progress tables beyond the six originally noted.
Candidate 06 adds the [complete HealthLog archive](../../acceptance/HEALTHLOG-ARCHIVE-READINESS.md)
read-only contract after revised 01/02. It does not certify current HealthLog
cache isolation or unrelated app/compute access.

The Code_sensei companion client is opt-in staging only. Real verified mappings, saved-work
reconciliation and owning-app acceptance remain required before enforcement.

Candidate 09 prepares the remaining Roadmap table grants and actual parent links.
It preserves unknown suggestion replies and retired hub-place addresses instead
of treating them as mandatory parent rows. Existing comparison import remains
an invoker function with unchanged semantics. It does not close comparison
retry/stale-edit, hub/caller, local-state or app-admission acceptance gaps.
Candidate 10 subsequently prepares versioned preference editing and matching
staging recovery. Candidate 11 adds explicit-target replacement/retry and staged import review.
Legacy importer cutover, other editors and actual caller/device acceptance remain
separate; no live client cutover is implied.

Tests execute the actual candidate SQL in isolated PostgreSQL and the actual
candidate Edge handlers with fake provider I/O. The local Supabase runner also
installs them only in its disposable loopback stack, exercises real Auth signup
and concurrent request claims, and then contains the rollout. Its local config
requires confirmation through the isolated Mailpit inbox. Hosted provider acceptance remains separate.
The normal staging builder does not copy these candidates or fixtures.

Merge records preparation. It does not enable admission, run SQL, deploy either
legacy Edge function or qualify the backend for a learner pilot. Both Commonplace
activation configurations remain `null`. Hosted Google return, real private-file
recovery and iPad/Android offline/account-switch acceptance remain open.

Candidate 12 prepares [daily-reset recovery](../../acceptance/ROADMAP-RESET-READINESS.md)
after 01/03/08. It only clears eligible old checkboxes and preserves streaks and
session evidence. General editor failures, actual caller acceptance and every
remaining G0 gate still require closure before hosted use.

Candidate 13 prepares [task metadata recovery](../../acceptance/ROADMAP-TASK-EDIT-READINESS.md)
after 01/03. Daily-log and creation recovery are recorded below;
structural task changes and hub/caller acceptance remain separate. This changes
no hosted gate or deferred recovery decision.

Candidate 14 prepares [daily-log entry recovery](../../acceptance/ROADMAP-LOG-READINESS.md)
after 01/03/09. Task creation/capture preparation is recorded below. Hosted
changes/enrollment remain on hold and restoration remains deferred.

Candidate 15 prepares [task creation/capture recovery](../../acceptance/ROADMAP-CREATION-READINESS.md)
after 01/03. Structural task changes and deletion
recovery are recorded below. G0 stays open; hosted work and enrollment remain on hold, and restoration
remains deferred. Existing direct writers are not an application admission gate.

Candidate 16 prepares [structural changes and deletion recovery](../../acceptance/ROADMAP-STRUCTURE-READINESS.md)
after 01/03/08/09/15. It preserves study sessions and linked history while changing
only reviewed task subtrees, with atomic moves and durable original-request
retries in the isolated owning client. Suggestion/hub delivery and actual caller/
account-state acceptance remain next. It adds no Commonplace migration and does
not authorize hosted changes, enrollment or resuming deferred restoration.

Candidate 17 prepares bounded suggestion answer recovery and publication retry in
the isolated owning client. It does not enable the hub; remaining mirror/reply/
session callers, multi-device ordering, account state and admission require the
[suggestion readiness gates](../../acceptance/ROADMAP-SUGGESTION-READINESS.md).

Candidate 18 prepares [durable task mirror pairing and recovery](../../acceptance/ROADMAP-MIRROR-READINESS.md)
after 01/03/15. Its private per-owner gate starts empty and requires original-link
reconciliation, including local deletions, before any separately approved use.
The isolated owning client retains retries and applies current rows; hub startup
and deletion acknowledgement remain gated pending shared-contract acceptance.
Next: task.done/reply recovery. G0 remains open; hosted changes/enrollment remain
on hold, and restoration remains deferred.

Candidate 19 prepares [task completion requests and reply recovery](../../acceptance/ROADMAP-COMPLETION-READINESS.md)
after 01/03/09/15/18 plus the reviewed hub read catalog. Requests and their aliases
are durable before publication; reply application is atomic and ordered against
mirror updates. Private per-request receipts replace the old shared cursor in the
isolated client. The completion review gate starts empty. Hub sender/key contract
acceptance and automatic startup remain gated. Next: session.completed and actual
study callers. Hosted changes/enrollment remain on hold; restoration stays deferred.

Candidate 20 prepares [owner-scoped study completion reports](../../acceptance/ROADMAP-STUDY-REPORT-READINESS.md)
after 01/03/09/19 and their dependencies. It reads actual stored hub events, retains
original task/day/source, applies replay-safe session writes and preserves existing
history. Its source review registry starts empty. The paired loopback client tests
the real receiving handler and a pinned JLPT caller replacement; production sources
and offline packs stay unchanged. App-reported completion is not independent proof.
Next: shared hub protocol and account-scoped outbox/check-in/leader lifecycle.
Hosted activation/enrollment remain on hold; restoration remains deferred.

The next bounded client-only work group prepares
[account-safe hub queues, check-ins and background leadership](../../acceptance/ROADMAP-HUB-ACCOUNT-READINESS.md).
It adds no SQL candidate: root Roadmap runtime and automatic hub startup remain
unchanged. New account-scoped records retain legacy/offline bytes and stop stale
account callbacks. Next: shared hub protocol acceptance, including link/orphan
acknowledgements, sender authority and remaining document writers. Actual caller
cutovers and the remaining G0 gates still precede hosted activation or enrollment.

Candidate 21 prepares [checked mirror acknowledgement and shared protocol review](../../acceptance/ROADMAP-HUB-PROTOCOL-READINESS.md)
after 01/03/09/15/18/19 and their dependencies. Sequence-only receive/ack APIs
read actual owned hub events, retain private evidence and commit monotonic
link/orphan/status/cursor receipts together. Its protocol gate starts empty; it
revokes the old browser-supplied mirror receive interface. Coordinate SQL/client
installation only in a later approved window. Legacy shared hub grants, sender
attestation and shared-document conflicts are not cleared by this route.
The paired loopback client retains pending work until rendered application and
server ack, and gates all other generic acknowledgement/document/place writers.
Next: exact-request acknowledgement/reply contracts for the remaining prepared
suggestion/study consumers. G0, hosted activation and enrollment remain on hold;
restoration stays deferred at its existing checkpoint.

Candidate 22 prepares [exact suggestion/study acknowledgements](../../acceptance/ROADMAP-CONSUMER-READINESS.md)
after 17/20/21 and their dependencies. It derives application from original owned
requests, confirms outgoing skip publications, commits exact terminal replies
and provides checked sender status. Its per-source gate starts empty. The old
candidate 17/20 browser APIs are revoked together with the new route grants;
coordinate the prepared client and SQL in a later approved installation window.
Legacy shared writers, sender authority and G0 activation are still unresolved.
Next: shared-document/place versions and conflict recovery. Restoration stays deferred.

Candidate 23 prepares [shared document/place versions and conflict recovery](../../acceptance/ROADMAP-SHARED-WRITER-READINESS.md)
after 01/03 and the pinned Akatsuki catalog. Its empty per-owner/path gates expose
explicit reads and version-checked mutations with immutable receipts. Retried
writes return current data without restoring old values. Place metadata keeps
coordinates and old names; retire/restore are explicit. The copied Roadmap client
retains conflicts and saved history. Legacy global writers are not cut over or
revoked. Review all live writers and sender policy next; hosted activation,
enrollment and restoration remain held.

`24_shared_writer_catalog.sql` is a **read-only collector**, not an installation
candidate. It reads catalog metadata for the shared document/place tables,
effective table/column/function privileges, referenced routines, trigger bindings
and views. It reads no application rows and authorizes no changes. Its dated
result, seven-repository source pins, account-owner policy and ordered follow-up
are in [the shared writer inventory](../../acceptance/shared-writers/AUTHORITY-AND-CUTOVER.md).
The next preparation addresses unnecessary whole-table privileges while preserving
needed legacy operations; actual caller cutovers and final G0 acceptance follow.

Candidate 25 prepares [shared-table privilege containment](../../acceptance/SHARED-TABLE-PRIVILEGE-READINESS.md)
on `akatsuki_state`, `akatsuki_places` and `calendar_app_sukkiri`. It atomically
removes only browser TRUNCATE/TRIGGER/REFERENCES/MAINTAIN after strict catalog,
ACL and role checks. Existing DML, RPCs, triggers, rows, clocks, service/owner
authority and global defaults are preserved. It accepts either reviewed state
guard version and is repeatable. Read-only evidence and disposable owner A/B
tests accompany it. Installation requires a separately reviewed administrator
window; merging does not execute it. Next: copied Roadmap place-settings and
manual-tag callers. G0/activation/enrollment remain on hold; restoration is deferred.


Candidate 26 prepares [coupled suggestion publication (N4A)](../../acceptance/ROADMAP-PUBLICATION-READINESS.md). The exact private suggestion and shared banner version, checked task identity and immutable request receipt protect atomic publication/clear. The public generic writer rejects the coupled banner path; other candidate 23 writes remain intact. The new gate is empty. N4B copied caller/recovery and C4 contract reconciliation precede activation. No hosted changes or enrollment are authorized.


Candidate 27 prepares [Calendar and Sukkiri shared server contracts (N5A)](../../acceptance/CALENDAR-SHARED-WRITER-READINESS.md) with separate empty owner/path capabilities, exact revisions, immutable receipts and explicit historical scalar reconciliation. N5B/N5C caller work, C4-R and all later cutover/acceptance remain separate. No hosted installation is authorized.

Candidate 28 prepares [explicit Calendar/Sukkiri collection reads (N5R-B)](../../acceptance/CALENDAR-COLLECTION-READ-READINESS.md). A separate empty owner/consumer/path read registry, exact snapshots and explicit absent/deleted/scalar/items/mixed/unreviewed states preserve tombstone and legacy evidence without changing candidate 27 writes or existing views. N5R-C/D1 caller cache preparation and remaining Review 1 corrections precede integration/activation. Hosted installation/enrollment remain on hold; restoration deferred.

Candidate 29 prepares [exact definitive Calendar/Sukkiri rejection evidence (N5R-E)](../../acceptance/CALENDAR-REJECTION-EVIDENCE-READINESS.md). The existing write RPC adds a durable owner-bound rejection outcome only for explicit pre-mutation validation of bounded exact requests; successful receipts, conflict, authorization, input bounds and uncertainty behavior are preserved. Fresh removal of a tombstone is refused. Candidate 90 already contains the unchanged signature. N5R-F1/F2 caller recovery and remaining Review 1 corrections precede activation. Hosted installation/enrollment remain on hold; restoration deferred.

Candidate 30 prepares [atomic garbage replacement protection (R1R-A)](../../acceptance/CALENDAR-REPLACEMENT-PROTECTION-READINESS.md). The unchanged write RPC binds every fresh garbage-item removal to a distinct exact live configured replacement, while preserving candidate-29 receipts and rejections. The caller cutover (R1R-A2), validation alignment and combined re-review remain required. No hosted installation, enrollment or activation.

Candidate 31 prepares [Calendar consumer value alignment (R1R-B1)](../../acceptance/CALENDAR-CONSUMER-VALIDATION-READINESS.md). Extend only the candidate-30 private validator for Sukkiri shared home-cycle and garbage per-item renderability, using the existing exact invalid_value evidence. Preserve all historical data, receipts, locks and ACLs. R1R-B2 and Review 1R-R remain separate; no hosted installation or activation.

Candidate 32 prepares [Weekly Focus exact purchase-plan revisions (N6A)](../../acceptance/WF-PURCHASE-PLAN-READINESS.md), with a separate empty owner gate and immutable saved/rejected outcomes. Only the existing R016 planned-shop document is writable; Cost source closure and owned shop selection are checked under locks. N6B caller integration and hosted catalog review remain separate. Candidate 90 contains both new RPCs. No hosted activation.

Candidate 33 prepares [exact reviewed place and visit naming](../../acceptance/PLACE-VISIT-READINESS.md). It adds an empty owner gate and durable exact outcomes, preserving the detector and prior metadata, state and visit data. N7B caller integration, actual hosted catalog verification and shared writer closure remain separate. No hosted installation or activation.

Candidate 34 prepares [R025 privileged state recovery compatibility](../../acceptance/STATE-RECOVERY-READINESS.md). The legacy signature fails closed after separately approved installation; exact private operator review and explicitly approved missing-only recovery are limited to independently reconciled uncoordinated owner/path scopes. The four coordinated document families remain read-only in recovery. Candidate 34 is optional and outside automatic migration discovery; do not run it or any recovery on the hosted project without separate approval.

Candidate 35 prepares [bounded atomic Calendar/Sukkiri collection admission (R1R-CAP-A)](../../acceptance/CALENDAR-COLLECTION-CAPACITY-READINESS.md). Preserve all historical records, tombstones and exact outcomes; use the existing row and raw byte bounds plus a bounded snapshot-envelope budget in the reader and pre-DML writer projection. Caller capacity-evidence and device cache qualification remain separate. No hosted installation, enrollment or activation.

R1R-CAP combined caller qualification: the exact merged Sukkiri #15 and Calendar #9 callers are pinned separately from the historical review fixtures and exercised against candidate 35 in the disposable real Supabase suite. See [collection capacity readiness](../../acceptance/CALENDAR-COLLECTION-CAPACITY-READINESS.md). Device/hosted activation remains NO-GO pending the separate gates.

Candidate 36 prepares [N9 legacy writer and permission closure](../../acceptance/LEGACY-WRITER-CLOSURE-READINESS.md). Atomic retirement of reviewed browser direct mutations and blind place RPCs; preserve existing reads, privileged custody, exact receipts and versioned successor contracts. One-shot guarded preparation; deployed caller, hosted catalog and operator/job reconciliation remain separate activation gates. No hosted changes.

Candidate 37 prepares [C4-R-A exact no-reply acknowledgements](../../acceptance/C4-R-EXACT-ACKNOWLEDGEMENT-READINESS.md) after candidate 22, restoring the R022/R020 no-reply contract and immutable first-application evidence without rewriting historical replies. [C4-R-B paired caller acceptance](../../acceptance/C4-R-PAIRED-CALLERS-READINESS.md) pins Roadmap #43's actual prepared consumers and study sender, exercises the reviewed publisher on disposable Supabase, and preserves stronger outcome/journal checks. [C4-R-C reference reconciliation](../../acceptance/C4-R-REFERENCE-RECONCILIATION.md) records bounded Calendar cache-isolation and Sukkiri transient-feedback corrections, retaining all current contracts and protected references. Notification/theme/PWA proposals, Review 3, N10 and release gates remain separate. No hosted changes or activation.

## Review 3 original study-event status

[Candidate 38](38_roadmap_study_status.sql) is a separately reviewed additive step after 37; see [its review record](../../acceptance/REVIEW-3-STUDY-STATUS.md). The prepared Japanese-study sender requires the full original-effect status check; no production cutover or hosted execution is authorized. Candidate 90 includes the new optional signature. Existing candidate-37 receipts, status and historical acceptance remain intact. This does not alter the six Commonplace migrations or the deferred restoration checkpoint.

## Review 3 optional visit sweep

[The scheduled visit-sweep review](../../acceptance/REVIEW-3-VISIT-SWEEP-COMPATIBILITY.md) revises candidate 36's optional exact R018 B2 dependency in its existing transaction. No new migration order, cron installation or hosted authorization. Unknown definitions, grants or scheduler custody remain a hold; the no-job branch does not create a routine.

## Review 3 R025 health registry integrity

[Candidate 39](39_health_registry_integrity.sql) prepares the read-only browser boundary of the monitoring registry and counts. See [review record](../../acceptance/REVIEW-3-HEALTH-REGISTRY.md). This separate reviewed operation is outside the six migrations. It does not install or run a job, backup or restore. Current hosted dependencies and authorization remain separate prerequisites.

## Review 3 R025 pending report processing

[Candidate 40](40_health_report_processing.sql) follows the exact reviewed candidate 39 and requires the original R025 routines. See [review record](../../acceptance/REVIEW-3-HEALTH-REPORT-PROCESSING.md). Do not rerun candidate 39's original-body guard after 40. No scheduled job, installation, backup, recovery or hosted cutover is authorized by preparation.

## Review 3 shared hub stream privilege boundary

[Candidate 41](41_hub_stream_privileges.sql) is a separately reviewed operation using the original candidate-21/37/38 catalog pins, not an automatic migration. See [review record](../../acceptance/REVIEW-3-HUB-STREAM-PRIVILEGES.md). It preserves legacy row-level grants, shared clock allocation, receipts and privileged custody; it is not the global legacy caller cutover and does not reset the clock or authorize hosted execution.
