# RM-A5B1 — Ordinary completion with exact suggestion choice

## Purpose and boundary

Roadmap's merged [A5B prerequisite review](https://github.com/Celeritas7/Roadmap_advanced/blob/74a12e59f47e3784efdda41bd8fd441d029dd9af/access/acceptance/RM-A5B-NATIVE-CONTRACTS.md)
identified five missing native contracts. This phase implements and qualifies the
first server contract: setting one ordinary owned task's completion state, with
an explicit decision about one exact suggestion. It does not enable the current
Roadmap checkbox or install anything in General_apps.

The base is Commonplace `61fd9d0b3aff64ea250487d738dca2333d0f14e6`.
The existing Roadmap server/acceptance sources agree with the historical
`335f347f43e8e9760ef5bd9bd6528b612a9bbb14` reference. All 687 original platform
files are hashed and remain unchanged. Every implementation, test and workflow
added here is separate from the historical runners and installation candidates.

The SQL files are **disposable prototypes**, requiring PostgreSQL 17, postgres
operator identity and explicit synthetic fixture markers. The runner creates a
fresh local stack through the unchanged guarded setup. Passing tests never
authorizes a hosted operation, production installation, recovery, pair adoption,
receipt synthesis, admission or activation. Production and Weekly Focus handoff
remain **NO_GO**.

## Two APIs

| API | Contract |
| --- | --- |
| `ga_roadmap_native_completion_snapshot(p_task_id uuid, p_suggestion_id text)` | Reads one exact current ordinary task and, when explicitly specified, one exact owned suggestion. Returns the task, opaque suggestion revision and full PostgreSQL suggestion row text. No latest-row inference or data write. |
| `ga_roadmap_set_native_completion(p_task_id uuid, p_expected_updated_at timestamptz, p_done boolean, p_suggestion jsonb, p_request_id uuid)` | Sets the requested Boolean state after validating current identity, control, protection, task version and optional suggestion revision. Retains full immutable before/after evidence and the original request. |

Both return protocol `rm-a5b1-native-completion-v1`. The writer also returns
`request_id`, `replayed`, `original_task_changed`, `original_suggestion_changed`
and `suggestion_mode`. Its task/suggestion values describe **current** owned
state, including on retry; original-change flags describe the retained request.

The required suggestion choice has exactly one of these forms:

```json
{"mode":"none"}
```

```json
{"mode":"exact","id":"exact-owned-suggestion-id","expected_revision":"64-lowercase-hex-characters-from-the-snapshot"}
```

`none` records an explicit task-only operation. It never discovers or updates a
suggestion. `exact` is permitted only when marking done and binds a text ID and
SHA-256 of the complete PostgreSQL JSONB row. It requires the same current owned
task, native source address, reviewed revision and live suggestion. The operation
changes only `done_at` on that suggestion. It does not answer, dismiss, reopen,
reset or synthesize suggestion history. Nullable and opaque JSON fields survive
unchanged, including numbers that JavaScript cannot represent exactly.

Unticking requires `none` and leaves all suggestion history intact. A first
request already at the desired task state retains one no-op receipt without
changing the task timestamp. An exact suggestion may still be completed in that
case when its independently reviewed conditions hold.

## Current identity, versions and replay

Both APIs acquire current verified, nonanonymous Auth identity and global-control
row locks before any owner/request contention. The original C3C nonwaiting owner
lock is retained. A busy owner produces a retryable refusal; the server does not
invent a replacement request or silently retry a changed payload.

The target must be an ordinary task with safe current fields and a complete,
bounded valid ancestor chain. Daily tasks, groups, source-owned mirror evidence,
legacy links, authoritative pairs, protected/unresolved/conflicting identities,
foreign or missing references and unsafe ancestry refuse. Removing a `wf` tag
does not turn a paired or linked record into an ordinary native task.

First application requires the exact current task timestamp. An exact suggestion
also requires its original full-row revision and a live state checked with real
current time after lock waits. Streaks, sessions, mirror clocks, source events,
shared state and acknowledgement records are not completion side effects.

Request identity is scoped to the current Auth owner. Changing the saved request
payload under the same request ID refuses. A replay rechecks current identity,
pause, ownership, target/protection and retained reference identities before
returning current state. It never overwrites a newer edit, reopens a suggestion,
recreates a deleted task or treats an old receipt as current authority.

The new private receipt has no task/suggestion foreign key, so later deletion
cannot erase its original evidence. Full task and optional suggestion before/
after images are retained atomically with the effect. Suppressed or corrupted
task, suggestion or receipt writes refuse and roll back. Post-write readback
also checks changes made by AFTER triggers. Client/service access and receipt
rewrites, deletion and truncation are denied.

## Additive protection and containment

The complete original C3C qualification must return successfully before any new
DDL is installed. Its final exact catalog check remains in place; the new phase
does not add objects inside its `afterIntegrated` callback or widen its lists.

The successor authenticates the original catalog digest, retains the original
42 helpers, 88 hold triggers, 24 wrapped routines, ten-history inventory and
exact inbound-FK predicate, then validates the explicit added table, routines
and triggers. A separate rules snapshot covers `pg_rewrite` without altering
the historical catalog query. Unexpected definitions, ACLs, policies, columns,
overloads, triggers, rules or dependencies refuse the reviewed delta.

New columns may carry PostgreSQL's documented internal
[`pg_attver` option](https://www.postgresql.org/docs/17/catalog-pg-attribute.html).
Only one well-formed internal version is admitted; user options remain denied.
The complete raw options stay in the exact catalog snapshots and final comparison.
Malformed, duplicate and additional options are regression-tested, including a
real rolled-back user-option change.

The new receipt is explicitly checked during native replay. Its row/truncate
guards protect retained identities. New hold-ledger guards reject preserve or
release attempts that overlap these new receipts, including UUID values and
keys in their full images. The historical `rm_hold_direct_evidence_clear` helper
continues to describe its original inventory; it is not relabeled as knowing
about the new relation. Actual hold mutation is additionally guarded.

The separate native containment prototype revokes both new APIs and attempts the
global pause. Revocations remain committed even when pause cannot complete;
partial containment is reported as a failure. Original candidate 90 remains
unchanged. These prototypes are not an approved production installation or
rollback recipe.

## Qualification

With the repository's locked platform dependencies installed:

```sh
cd platform
npm ci --ignore-scripts
RM_A5B1_SERVER_REQUIRED=1 node --test tests/rm-a5b1-*.test.mjs
node acceptance/rm-a5b1-native-server.mjs --signed --fixture
```

The required SQL run executes the complete original C3C continuation before the
new catalog and functional cases. Denials/replays are compared against full
PostgreSQL application, private, Auth and sequence snapshots. The focused cases
cover exact suggestion selection, stale/missing/foreign/protected state,
retained original requests, newer state on replay, immutable history,
suppressed/corrupted writes and containment failures.

PGlite provides supplemental PostgreSQL assertions only. The signed workflow
uses a fresh local Supabase stack and independent PostgreSQL connections. It
observes exact blocker PIDs for identity/control and row waits, verifies busy
owner refusals and deliberate duplicate retries after commit/rollback, checks
another owner's independence, and tests expiry after a real row wait. It retains
the unchanged local-target, Auth and cleanup code. No hosted connection option,
stored credential or production ref is accepted.

The expensive SQL test is deliberately skipped in the general platform suite
unless `RM_A5B1_SERVER_REQUIRED=1`. The dedicated A5B1 workflow sets this flag;
missing inputs must fail there. A skip is never counted as qualification.

## Remaining work

This completes a disposable **server contract**, not client or production
acceptance. Before wiring Roadmap, review how the UI makes the explicit
suggestion choice, preserve the original durable request across uncertainty,
apply current-state replies safely, enforce account-generation fencing and
interlock competing task operations. The old cached/latest `markDone` helper
must not be re-enabled as a fallback or silently replaced by `none`.

The other native gaps remain resources, log deletion, settings and explicit
folder capture. Current hosted catalog evidence, actual legacy-writer closure,
private D2E/D3 evidence, a compatible approved installation, A6 device acceptance
and A7 roundtrip checks retain their separate gates. The four original roots and
all prior identity, historical evidence and admission requirements remain intact.

Commonplace Excel/EA-5/G0 feature work and Roadmap #32 are outside this phase.
