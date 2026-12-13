# N9 — legacy writer and permission closure

**Preparation only. No hosted installation, permission change, enrollment,
activation, backup, restore or PC work.** Commonplace #211 merged;
767 native, 307 browser and 177 disposable integration tests passed at
its final head. Candidate 36 follows the reviewed 25/26/27/31/32/33/34/35
sequence, not an automatic migration.

## Scope and decisions

The dated November 29 catalog records direct generic state writes,
the Calendar/Sukkiri whole-payload table and R026 shred trigger, and
blind place add/edit/retire/here/restore RPCs. Candidate 25 removed
whole-table powers but intentionally retained DML. An ALL owner policy
or app-identifying header is not an exact revision contract. Visit
assignment also needs protection from direct writes; R018 declares
owner-policy rows and uses separate detector RPCs. Its actual hosted ACL
was not included in the three-table catalog and must be verified separately.

Candidate 36 atomically retires direct browser INSERT/UPDATE/DELETE and
other mutation privileges on the four tables akatsuki_state,
akatsuki_places, calendar_app_sukkiri and akatsuki_visits. This includes
generic uncoordinated SDK document writes: there is no wildcard bypass,
and **any still-required such caller must be reconciled before rollout**.
Existing SELECT grants, owner policies, trigger bodies, retained data,
tombstones, sequences, defaults, unrelated grants and privileged table
custody remain unchanged. No new grants or row mutations. The old place
signatures are replaced with explicit denial, even for calls through
owner-powered wrappers; execution is revoked from PUBLIC, anon,
authenticated and service_role. Candidate 34's retired restore is not
reopened. The separate reviewed owner-gated versioned contracts remain
the supported publication paths. The detector's reviewed observation
functions are not retired or advertised as independently attested apps.

The one-shot candidate requires the complete candidate-25 contained
ACL, qualified state trigger, exact source-derived legacy signatures,
reviewed successor body/ACL pins, visit shape/policy and an exclusive
administrator change window. Unexpected role membership, table or
column grants, old overloads, directly referenced unclassified writer
bodies or writable dependent views abort before any authority change.
The lexical/catalog check does not prove the absence of dynamic SQL,
indirect unreviewed routines, foreign systems or external jobs. A
changed or incomplete hosted catalog is a HOLD, not a reason to relax
the guard. Full service-role/postgres credentials remain privileged,
not browser authority. Verify their custody and job compatibility.
The original five legacy writer signatures are source-derived from
R023 and the October snapshot; source-derived R018 heartbeat serves
as a real positive control. No claim that the entire live detector,
every service path or a newer source version has been qualified.

## Acceptance

Preserve all earlier test suites including historical direct-write
positive controls, R1R-CAP and Review 2. Native drift checks use the
complete disposable candidate sequence. Real signed-owner integration
installs 36 after earlier reviews without resetting data. Compare full
row and ledger fingerprints/counts and clocks; prove pre-closure
legacy positive controls, post-closure explicit CRUD/upsert refusal,
forged headers, old place RPC and owner-wrapper denial, owner reads,
Roadmap metadata/tag and coupled suggestion, Calendar/Sukkiri
collection publication, Weekly Focus purchase board, exact place/visit
assignment, source-derived heartbeat, immutable receipt replay and
capability revocation. Containment and recovery remain separately
tested. The candidate refuses reinstallation/partial state; it is not
a general grant-management utility.

## Activation and rollback

No hosted DDL is authorized by this PR. Calendar/Sukkiri/Roadmap
staging preparations and repository main commits are not evidence
of installed offline/deployed caller adoption. Before a coordinated
cutover, refresh the read-only catalog, resolve every active legacy
writer/privileged wrapper/job and uncoordinated document consumer,
verify actual Cost shop/visit/backup dependencies, and confirm
pending local work and installed devices. Do not re-grant blind writes,
disable guards or erase receipts to recover an old caller. On failure,
hold publication, retain drafts, use existing scoped containment and
review the exact failed operation; forward-correct the caller or
candidate with separate approval. Physical-device and hosted
qualification remain NO-GO. Next development: C4-R, then Review 3 and N10.

### N9 acceptance correction

The initial combined post-closure positive-control run reached N9 and passed installation, stale-writer denial and the Roadmap/Calendar/Sukkiri controls. The purchase-plan positive control supplied a timestamp without the mandatory three millisecond digits. Candidate 32 correctly refuses that format. Use the canonical millisecond UTC fixture, explicitly assert that the source purchase is open, and include only bounded RPC/status/rejection diagnostics on a failed positive control. No production SQL, validation, permission checks or previous assertions are relaxed.

### Review 3 optional scheduled visit-sweep correction

[The bounded visit-sweep review](REVIEW-3-VISIT-SWEEP-COMPATIBILITY.md) reconciles the R018 B2 privileged job with candidate 36's existing strict writer guard. The exact source, settings and privilege checks are mandatory when present; no new grant, scheduler change, live execution or blind writer reopening. Preserve the original no-job test path and prior N9 evidence.

### Review 3 hub-wide privilege containment

[Candidate 41 review](REVIEW-3-HUB-STREAM-PRIVILEGES.md) addresses the separate request/link/cursor whole-table and direct shared-clock reset boundary without retiring legacy row-level callers. Source-specific exact acknowledgements and their paired callers remain tested; same-owner legacy mutation and current hosted dependencies remain holds.

### Review 3 Cost caller reconciliation

[Cost legacy caller preparation](REVIEW-3-COST-LEGACY-CALLERS.md) constrains the reviewed dormant generic SDK document writers only in a pinned test preparation. Active address replies and legacy acknowledgements/publication are explicit release holds; no production caller cutover, new SQL candidate, broader row grant retirement or activation.
