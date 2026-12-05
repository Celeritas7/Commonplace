# R4-4 — Central append transport, durable receipts and bounded history

**Status: repository candidate, 2026-12-05 (Japan).** This package follows
[R4-3 central journal and reconciliation](R4-3-CENTRAL-JOURNAL-RECONCILIATION.md)
and implements the isolated append/read transport described in
[section 6 of the learning-records plan](LEARNING-RECORDS-PLAN.md#6-future-central-append-and-read-protocol).
It combines the trusted gateway, additive SQL candidate, local delivery intents,
download checkpoints and assigned-controller qualification in one reviewable
package.

The candidate can retain a deliberate assigned submission locally, upload its
exact immutable evidence, recover the original receipt after a lost response,
and download another device's accepted history without changing the current
worksheet. This behavior is exercised through explicit local fixtures. The SQL
file remains outside the migration directory, and the server handler has no
packaged or deployed function entry point. The public learner workspace and
its pinned offline shell do not activate this transport.

## Supported evidence and exact target

| Accepted event | Preserved evidence and interpretation |
| --- | --- |
| `attempt` / `native-formula` | The existing central assigned SUM contract: stable event UUID, exact assignment/content/material references, original cells/formula/tool flags, submitted time and recorded client assessment. |
| `attempt` / `legacy-assigned-calculation` | The original supported U8 attempt, including absent evaluation markers and raw whitespace, validated with its frozen evaluator. Original practice grade remains `not_recorded`. |

Central reading, completion and resolution facts, other curriculum events,
personal scopes and reporting are outside this transport version. An unsupported
item receives an explicit rejection while unrelated valid items can continue.
Neither a native calculation result nor a durable server receipt turns a
client-reported outcome into a trusted examination score.

The server independently reconstructs the target from the currently authorized,
published material. It requires the supported single SUM activity and preserves
the material version, logical assignment, lesson, concept, scenario, dataset,
activity and original `progress_identity`. A title or current default lesson
cannot substitute for these references. Reads compare the supplied complete
target even when the stream contains no events.

Published content IDs must be bounded ASCII IDs and versions must be positive
JavaScript-safe integers. PostgreSQL can retain an integral numeric lexeme such
as `1.0`; target construction normalizes these validated versions to integral
values before reconstructing the exact JS identity tuple or its SHA-256 form.
Fixtures cover published `1.0`, `1e0` and `9007199254740991.0` versions, including
a long identity that requires hashing.

## Authority and the trusted validation boundary

The [HTTP handler](../../platform/learning-records/central-transport-handler.mjs)
requires the configured HTTPS application origin, a bounded JSON request and
the server-configured namespace. It verifies the supplied bearer credential
through `auth.getUser()`, derives the actor from that verified result, and
compares it with the expected owner. Decoding a JWT or trusting a request's
owner, profile, saved lease or `verified` marker is insufficient.

The gateway invokes the shared exact event validators and canonical codec before
constructing service arguments. A service client is supplied only to the server
handler; the browser receives neither that client nor an execute grant on the
service functions. An entirely invalid but well-formed batch still performs a
private, empty-entry authorization handshake before its rejections are returned.
External empty batches are rejected.

| Layer | Required checks and responsibility |
| --- | --- |
| Assigned host and coordinator | Existing online owner/material authorization before and after requests; frozen local identities; account-abort handling; complete response verification. |
| Trusted JS gateway | Auth verification, pinned origin/namespace, request bounds, exact supported JS event schema, original legacy evaluator, canonical bytes and event digest; derive all service metadata. |
| Service-only SQL | Compare authenticated and expected owner, recheck current effective access under the mutation lock, reconstruct the exact published target, verify UTF-8 size and SHA-256, atomically retain events/receipts/cursors and bound reads. |

The [SQL candidate](../../platform/learning-records/server/central-journal-candidate.sql)
is intentionally **not a standalone browser RPC**. Its `authenticated_owner`
argument is populated by the trusted server after Auth verification. Supplying
that argument directly from a browser would violate the reviewed architecture.
Both public service functions deny `anon` and `authenticated` execution. Their
private helpers and all direct journal table operations also deny the service
role. RLS is enabled on the private tables, with no browser read or write policy.
The default broad grants in the test fixture are explicitly removed.

### Exact canonical bytes across JS and PostgreSQL

`canonicalRecordJSON` v1 uses JS JSON number/string serialization and sorted
UTF-16 object keys; it is not `jsonb::text` or a declaration of RFC 8785 support.
The service persists the **verified canonical JSON text**, without parsing and
reserializing the event body as JSONB. PostgreSQL independently hashes those
UTF-8 bytes. SQL target metadata contains only the separately checked bounded
reference fields.

This preserves exponent thresholds, shortest-number representations, subnormal
values, combining characters, non-BMP text, escaped NUL and escaped lone
surrogates. The tests round-trip these values through actual SQL text storage,
then parse and reverify them with the same JS event codec. A supplied hash alone
does not establish schema validity or authority; the gateway validation remains
mandatory. On download, both the gateway and the local contract verify that the
text is canonical and the receipt matches the decoded event.

## Durable append and collision behavior

The internal service signatures are:

```sql
cp_service_learning_append(
  authenticated_owner uuid, expected_owner uuid,
  namespace text, target uuid, entries jsonb
) returns jsonb

cp_service_learning_read(
  authenticated_owner uuid, expected_owner uuid,
  namespace text, target uuid, expected_target jsonb,
  expected_authorization jsonb, after_cursor bigint,
  captured_upper bigint, row_limit integer, byte_limit integer
) returns jsonb
```

An append request contains at most **16 events** and the outer HTTP request is
limited to **512 KiB**. Each canonical event remains within the existing
**32 KiB** event bound. One event identity is `(owner_id, event_id)` across all
that owner's materials and namespaces. The private tables retain:

| Table | Durable identity and purpose |
| --- | --- |
| `cp_private.learning_record_events` | Primary key `(owner_id, event_id)`; immutable canonical text, digest, exact target and assigned stream cursor. |
| `cp_private.learning_record_receipts` | The same primary key, referencing its event; the original accepted receipt remains available after unrelated writes. |
| `cp_private.learning_record_streams` | Primary key `(owner_id, material_id)`; configured namespace and transactional last cursor. |

Every processed item returns an explicit `accepted`, `replay`, `collision` or
`rejected` result bound to its event UUID and request digest. Accepted receipts
include owner, namespace, material, full target, kind/source, persisted digest,
decimal cursor and original `accepted_at` time. An exact retry returns that
original receipt, including its original cursor and timestamp.

Reuse of an owner's UUID with different evidence, target or kind preserves the
original event. The collision result contains only the original UUID and digest;
it does not disclose another material's target or evidence. The local rejected
variant remains available for review and recovery. A collision does not stop
unrelated supported submissions.

Each item runs inside a SQL exception/savepoint block. A validation failure
rolls back that item's event, receipt and counter increment. Before returning
`accepted`, the function checks the affected counter/event writes and reads back
the complete persisted stream/event/receipt postcondition. A trigger that
silently suppresses or alters one of those writes cannot produce an accepted
receipt. The response instead reports `journal_integrity_failure`, with the
failed item rolled back. Valid siblings can still commit.

The enclosing RPC transaction commits the processed batch. An unexpected
transaction failure yields no confirmed acceptance. A lost HTTP response after
commit is also ambiguous to the client: it retains the same frozen intents and
retries them. It never infers success for an omitted response item or creates
new UUIDs merely to retry.

## Commit-visible cursors and authorization changes

Append and read first acquire the existing U9 mutation lock using an explicit
singleton predicate. They then recheck active membership, section access,
publication, effective individual/group assignment, explicit learner denies
and answer-release requirements. The private access helper uses a fresh command
snapshot after a lock wait. Authorization precedes even an old receipt lookup.
Group-only access, deny precedence, answer release and administrator behavior
are tested against the unchanged `cp_read_material` path.

The initial correctness boundary serializes these short transactions globally,
as the existing access/material mutations do. A transactional counter is also
locked per owner/material stream. Its increment, event and receipt commit
together; the lock is held through commit. A rolled-back item or transaction
does not consume a cursor. No sequence value or client submission timestamp is
used as a history checkpoint. This global boundary favors correctness; it is
not a throughput claim or a proposal to hold database transactions across HTTP
requests.

The returned non-secret authorization context binds owner, configured namespace
and material. Its revision hashes membership `access_revision`, learning-profile
revision and material revision. The profile revision is necessary because group
membership changes can occur without changing the other two revisions. The
context is a checkpoint identity, never an access grant.

A supplied stale context returns `authorization_changed` with no rows, no upper
checkpoint, `next` equal to the requested `after`, and `complete: false`. The
previous local checkpoint remains intact. A newly authorized context begins at
cursor zero after exact target revalidation. While access is revoked, read and
append are denied rather than returning a replacement checkpoint or replaying
an old receipt.

Reads cover one authorized owner/material stream. The first page captures its
committed upper cursor; later pages stay within that upper bound. New or late
offline submissions receive later server cursors while retaining their original
client times. Another material's stream cannot advance this checkpoint.

Each page allows **1–64 rows** and a requested encoded-byte limit of
**64–512 KiB**. SQL checks the full encoded response conservatively, including
its byte-count field. The gateway recalculates the exact compact JSON UTF-8 byte
count before returning the browser payload. The client verifies the whole
response, contiguous cursors, target, receipts and explicit completion. A
non-final empty page or missing/reordered event does not advance a checkpoint.
The `(owner_id, material_id, cursor)` index matches the actual read predicate.

## Local delivery, history download and recovery

The central companion database advances additively to **version 5**. It retains
the version-4 draft bridges and adds `centralAppends` and `centralStreams`.
The existing owned U8 database remains version 1; personal and sample companion
databases remain version 3.

A new native submission commits its immutable event, draft bridge and frozen
append intent together. The draft bridge still updates the worksheet separately
under R4-3's source comparison rules. Cloud synchronization never chooses a
worksheet alternative or alters an existing v1 pending operation.

Live U8 reconciliation queues supported legacy attempts with their source links
in the same local transaction. Bounded discovery can recover eligible work
retained by an older central companion version. Eligibility requires the exact
native bridge or an inspected live U8 source and matching original attempt.
Backup-only legacy evidence and restored delivery metadata do not automatically
become upload authority. Discovery retains continuation state for both event
pages and large source-link inventories.

The [coordinator](../../platform/learning-records/central-transport-client.mjs)
validates the entire append response before settling individual frozen intents.
Later draft edits and new attempts are independent. A denial retains the local
event and reason; explicit retry rechecks online access. A switched account
aborts the old operation instead of acknowledging or reassigning its work.
Denied retries retain a target-specific position across reopen, and wrap only
after the rest of the bounded inventory has been inspected. A repeatedly denied
prefix cannot starve later attempts. Requeue and retry-cursor changes commit
together, preserving the previous denial evidence.
The candidate controls offer bounded sync and paused-attempt retry with visible
continuation when more work remains.

Failed online authorization during sync closes the private view and blocks that
owner's saved pack using the existing session path. Before doing so, the host
independently rechecks the original owner and ticket; a late response cannot
lock a newly selected account. Ordinary same-owner view cancellation leaves a
valid saved pack available. Offline sessions retain their history but cannot
start an online drain.

Downloaded variants, their exact accepted receipts and the read checkpoint
commit in **one IndexedDB transaction**. A quota failure, account invalidation or
checkpoint conflict leaves the prior complete page intact. Repeated downloads
deduplicate the same evidence. A downloaded legacy event retains exact receipt
provenance; no fictional U8 source is invented to make it readable.

Complete captures include bridge, append, discovery, retry and read-checkpoint rows in
their bounded delivery-metadata stream, with coverage counts. Recovery validates
the linkage and preserves that metadata as **inert alternatives**. Restoring a
backup does not run an append, resume a draft bridge, adopt another owner or
replace an active checkpoint. An imported receipt also confers no current
material-access permission.

The public assigned writer, existing v1 sync functions, personal release and
pinned offline shells retain their established entry points and identities.
The generated central controller overlay and transport route exist only in the
explicit loopback review fixture. There is no automatic background drain or
automatic merge/activation step.

## Qualification and reproduction

The [database suite](../../platform/tests/excel-central-transport-database.test.mjs)
passes **14 tests**, covering service/browser ACL separation, permanent replay,
same-ID collisions, mixed-item validation, injected failures and suppressed
writes, transaction rollback, exact canonical bytes and target identities,
owner/material separation, revocation, profile/group context changes and bounded
history traversal. Its 512-event history exercises real UTF-8 page limits and
`EXPLAIN ANALYZE` selection of the actual stream index without forced planner
settings.

The [native PostgreSQL runner](../../platform/acceptance/excel-central-transport-native.mjs)
uses independent PostgreSQL 17 connections and observed blocker PIDs. It checks
overlapping appends/readers, commit visibility, rollback cursor reuse,
revocation-before-append, append-before-revocation, revoked durable replay,
stream separation and per-item failure atomicity. Its index qualification places
9,998 unrelated events beside the selected stream; the actual event scan uses
the owner/material/cursor index, reads one selected row and filters out no
unrelated rows. This is a database traversal fixture, not a claim of 10,000 UI
submissions.

Gateway tests run the actual handler and role-restricted SQL with fictional Auth
responses. Browser fixtures exercise the actual assigned form/Ribbon, local
journal, coordinator, HTTP handler and PGlite service boundary, including
cross-device history, lost acknowledgement, account changes, collisions, quota
failure, revocation and offline refusal to drain. Native tests provide the
independent-transaction evidence that an in-process PGlite fixture cannot supply.
These checks do not claim a hosted Supabase/Auth integration rehearsal.

Focused local qualification passed **30 transport unit tests**, **25 assigned
controller browser cases** (10 new transport cases and 15 R4-3 regressions),
and **19 storage/recovery browser cases** (9 new transport cases, 6 bridge
regressions and 4 recovery regressions). Four existing promotion cases also
passed, including the 1,001-variant capture/reopen fixture. The native runner
passed all eight qualification groups and cleanup. The candidate Edge entry
passed Deno 2.9.6 checking; existing release and pin checks also passed.

The broad local unit run recorded 1,138 passes, one documented skip and one
worker exit in the unchanged shared-table-privileges file. All 30 cases in that
file passed in an unchanged isolated rerun. The final commit's complete CI
results are recorded in the pull request rather than inferred from that local
worker failure. No test timeout or regression gate was weakened.

Run the focused unit suites from the repository checkout:

```sh
cd platform
node --test tests/excel-central-transport-*.test.mjs
```

Run the new browser suites with the repository's pinned Playwright browser:

```sh
npx playwright test tests/browser/excel-central-transport.spec.mjs \
  tests/browser/excel-central-transport-store.spec.mjs
```

Run native transaction qualification with an installed PostgreSQL 17 binary
directory:

```sh
CP_R4_POSTGRES_BIN=/path/to/postgresql-17/bin \
  node acceptance/excel-central-transport-native.mjs --local-fixture
```

The native runner creates a fresh owned cluster and database, listens only on
loopback, and removes its database/process after the run. It rejects configured
database URLs and cannot select an existing application database. Its separate
`--postgres-service` mode is restricted to the fresh PostgreSQL service in the
repository's CI job. No hosted URL or account credentials are inputs.

## Remaining release boundaries

This review package does not install a hosted schema, package/deploy an Edge
entry point, alter grants on an existing project, enroll users, activate the
public assigned writer or add Admin Studio reporting. It does not add central
progress facts, new assessment trust, automatic collision resolution, a new
cold-offline shell release or physical iPad/native workbook qualification.

The [G0 readiness gate](../../platform/acceptance/G0-READINESS.md), reviewed
function packaging, hosted rehearsal, operational rollout/rollback and explicit
activation remain separate release work. Existing immutable migrations and
EA/shared-writer source pins are unchanged. A local save, an accepted server
receipt and a complete exported backup continue to represent three different
durability claims.
