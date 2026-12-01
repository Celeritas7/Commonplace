# Review 3 — scheduled visit-sweep compatibility

**1 December 2026 JST. Prepared N9 correction only. No hosted installation,
job execution, scheduler edit, recovery, enrollment or activation.**

## Verified starting checkpoint

Commonplace #225 merged at `635b81207e060373ebba1a4a3d7ea018871db744`. Its final head
`7ff0f39f8af405c20b87e511e383cacb5430dc5b` passed 801 native, 346 browser
and 199 real disposable groups, including cleanup. Roadmap #44 is now also
confirmed merged at `e73c63960628d93c70631fed314e47a3e3fb50fb`; the earlier
paired exact-study source pin is unchanged.

## Source finding and bounded correction

Akatsuki main `fc1e57bbf6d29b8f09909710b27ecbe15ddf677b` retains the following exact source files:

| File | Git blob |
| --- | --- |
| [sql/akatsuki_location_R018_B2_sweep.sql](https://github.com/Celeritas7/Akatsuki/blob/fc1e57bbf6d29b8f09909710b27ecbe15ddf677b/sql/akatsuki_location_R018_B2_sweep.sql) | `f2122dc975eddf4570d866de548b732e526e9f46` |
| [sql/akatsuki_location_R018_B.sql](https://github.com/Celeritas7/Akatsuki/blob/fc1e57bbf6d29b8f09909710b27ecbe15ddf677b/sql/akatsuki_location_R018_B.sql) | `6d3a1cea4b3bfeaff01dd387013d0d2b28ef7828` |
| [sql/akatsuki_location_R018_A.sql](https://github.com/Celeritas7/Akatsuki/blob/fc1e57bbf6d29b8f09909710b27ecbe15ddf677b/sql/akatsuki_location_R018_A.sql) | `f69aef72227cdc99ecbf4122582f50f52a30177d` |

R018 B2 defines a global privileged visit sweep and a ten-minute cron job.
The October source snapshot also lists that scheduled command. It closes
abandoned visits at last seen and merges overlapping devices only for the
same owner. It is not the interactive place assignment RPC. Original N9
would hold the installation on its unclassified direct visit writes. The
original sweep selects stale candidates through a self-join; its target update
does not repeat the current open/stale predicate. A heartbeat or close that
commits while the job waits therefore needs an explicit recheck boundary.

Revise the **uninstalled review candidate 36** in its existing transaction.
The optional sweep is allowed only when its exact original body, owner,
settings, result type, effective/raw ACL, source stop-settings catalog and
distance helper match. Reject overloads, unexpected grants and definitions;
do not simply allowlist a name. Preserve the no-sweep branch, prior N9
acceptance and the original source excerpt. Keep the exact routine identity
and existing privileged ACL, including any existing service-role grant; no
new grant or cron change. Replacing its definition before the atomic closure
is the only job mutation in the candidate. Use qualified names, an empty
search path, a bounded lock wait and the original privileged database-role
boundary. A browser-role owner-powered wrapper must not invoke the global
job. Lock visits against competing writes and settings against changes,
then select current open stale rows and keep the original close/merge rule.
The same lock order is compatible with the prepared place/visit writers.
A timeout aborts; it is not a success or permission to close old state.

## Verification and limitations

Native acceptance uses the exact R018 source bodies and synthetic settings.
Check drift, browser/owner-wrapper denial, unchanged rows and clock at
installation, preserved function identity and ACL, valid stale closure,
untouched fresh row, same-owner merge (never a foreign overlap) and no-op repeat
through each retained privileged role. The real disposable stack installs
the reviewed optional source fixture before candidate 36 while the native
no-sweep witnesses remain. Verify the real job after N9: one transaction
uses the source-derived heartbeat with synthetic SQL role/JWT claims to renew
a stale visit while the sweep waits, the renewed visit stays open,
the other stale visit closes, unrelated visits and other ledger fingerprints
remain intact, and repeat consumes no new clock. Earlier fixture owners use
synthetic long readopt thresholds to isolate this global-job test. No pg_cron
extension, scheduler or hosted job is invoked by the fixture.

Final exact-head CI and cleanup are required. The new lock may cause
short contention; measure and reconcile the actual cron owner, execution
role, current definitions/grants, stop-settings/helper, job duration and
deployed detector behavior in the later approved catalog/device window.
A source pin is not live catalog evidence. An absent or unexpected hosted
job/dependency is a HOLD, never authorization to install a new job or relax
the guard. Other privileged backup, health, push and provider jobs, dynamic
writers and uncoordinated app callers are not certified by this change.
No independent app attestation is implied. Preserve existing receipts,
source pins, offline data and deferred restoration.

Review 3 remains open. N10 follows its closure; G0 and G1–G6 remain on hold.

## Disposable acceptance output correction

The initial exact-head run at `559439ec9848156998ba244bcb4c6f756c9988ac` passed isolated security,
N9 installation and the real sweep's browser/definer-wrapper denial, committed
heartbeat recheck, stale closure and unrelated-visit/ledger checks. The repeat
under the retained service role returned the expected zero, but psql also
printed its `SET` and `RESET` command tags. The assertion compared the whole
multi-statement output to a bare scalar and failed. Stack cleanup passed.
Require all three lines (`SET`, `0`, `RESET`) exactly; retain the subsequent
no-mutation and unchanged-settings checks. No sweep SQL, privilege guard,
source pin, or prior assertion is removed. The full exact-head CI and cleanup
must pass before manual merge; the initial run did not complete all groups.
