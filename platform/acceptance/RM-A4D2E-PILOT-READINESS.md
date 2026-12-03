# RM-A4D2E — exact-ID preservation planning and pilot readiness

**Production remains NO-GO.** This phase prepares an offline private manifest
and rehearses preservation on disposable data for the **one original A1 Sync
Test candidate**. It does not authorize a hosted read, install, hold, release,
pair admission, permission change, cleanup, folder change or activation.
`executionAuthorized`, `productionQualified`, `projectionQualified` and
`pilotReady` remain false, including after a successful manifest review.

The reviewed baselines are Roadmap
`99f2464347106028f64924a24d7c18aa07f7eea3` and Commonplace
`c7e755a7b76e22ff98422b690afcd591a1b411f7`. They are inputs to the manifest
contract, not an assertion about a later hosted database. This change belongs
to Commonplace; it does not modify Roadmap's deployed or staged application.
The implementation commit and its actual CI results are recorded in the PR.

## What the offline tools establish

[The manifest module](rm-a4d2e-pilot-manifest.mjs) validates an exact selection,
action, evidence envelope and checksum seal. It preserves the supplied
PostgreSQL evidence text as bytes rather than recreating it with JavaScript
serialization. Its review is an **internal consistency check of supplied
evidence**. A checksum does not authenticate its author, prove that collection
was complete or current, establish source ownership, or approve a disposition.

[The offline command](../operations/general-apps/prepare-roadmap-preservation-pilot.mjs)
creates an incomplete private template or reviews an existing local manifest.
It has no database client, connection setting, credential reader, network
operation, SQL renderer or execution path. It never fills a missing identity
by title, folder, timestamp, slash key or nearest match.

The historical preservation requirements remain **69 unresolved candidates,
241 authoritative links and four production folders**, with the other 68
candidates untouched by any proposed one-record pilot. These are expected
drift gates for a future separately approved read. They are not fresh
measurements obtained by this phase. The earlier rehearsal's 612 task/group
rows were synthetic and are not a production count.

## Using the command

Run from `platform`, using an existing private directory outside any source
repository. The paths below are placeholders, not directories created by the
tool:

```sh
node operations/general-apps/prepare-roadmap-preservation-pilot.mjs --template /absolute/private-review/pilot-template.json
node operations/general-apps/prepare-roadmap-preservation-pilot.mjs --review /absolute/private-review/pilot-manifest.json
node operations/general-apps/prepare-roadmap-preservation-pilot.mjs --review /absolute/private-review/pilot-manifest.json --output /absolute/private-review/pilot-summary.json
```

`--template` writes null placeholders for the owner, candidate, anchor, link,
sequence, complete source address, decision, review reference, collection time
and evidence. The template is deliberately invalid as a completed manifest.
The command does not collect evidence, complete or seal a partial manifest,
or turn the template into an executable operation. Keep the exact identifiers
and all evidence in private files; do not place them in shell arguments, Git,
issues, PR bodies, screenshots or CI artifacts.

Output files are created exclusively with mode `0600`. Existing destinations,
including symlinks, are refused. Parent directories must already exist and
must not use symlink components. Output within this repository, any ancestor
Git working tree, or a source tree identified by a supported project manifest
is refused. The CLI does not provision directories or change an existing
file's permissions. Use a controlled private location; mode `0600` is access
control, not encryption or a backup policy.

Review input must be a stable regular UTF-8 file with one hard link, at most 32 MiB. Embedded
evidence is limited to 16 MiB. The parser rejects duplicate keys, including
escaped duplicates, invalid Unicode, unsafe integer values, excessive nesting
and malformed JSON. Oversized or changing input is refused; the tool does not
truncate it or increase limits automatically.

Standard output contains only the phase, consistency result, recognized
scope/action, evidence status, fixed blockers and the four false authority
flags. It contains no owner/task/link IDs, titles, source addresses, review
references, hashes, raw before-images, input paths or parser error text.
`--output` saves that same redacted summary; it does not export the manifest.
Failures print one fixed error code without private values or paths.

| Exit status | Meaning |
| --- | --- |
| `0` | A template was created, or supplied evidence was internally consistent. Production execution is still unauthorized and `pilotReady=false`. |
| `2` | The supplied JSON was readable but the manifest was incomplete or inconsistent. No repair, inference or operation was attempted. |
| `1` | Arguments, JSON, size, file safety or I/O were refused. No private exception details are printed. |

## Exact private manifest contract

The public template and tests contain no actual identities or private data.
A completed private manifest must keep the following distinctions:

| Part | Required meaning |
| --- | --- |
| Selection | Exact owner UUID, original unlinked candidate UUID, distinct linked anchor task UUID, exact authoritative link UUID, decimal-string source event sequence and the complete opaque source JSON. The supported sequence range is `1` through `9007199254740991`; it must never be rounded through a JavaScript number. |
| Provenance | The original A1 observation supports review of a preservation disposition. The candidate's source identity remains unresolved and its immutable creation receipt remains unavailable. The anchor's authoritative source is not assigned to the candidate. |
| Action | `preserve` names one exact decision UUID and private review reference. `release` names that exact prior decision, a different release UUID and a separate review reference. Neither action is an authorization token. |
| Evidence | Explicit coverage, collection time, full supplied PostgreSQL JSONB text and its SHA-256. The selection, task images, link, event, current projection, retained rows, sequence state and catalog evidence must agree. Collection time alone does not establish freshness. |
| Before-images | Complete approved row images, including original IDs, owners, parents, tags, timestamps and retained history. A row digest, UI projection or compact inventory report cannot replace them. Unknown columns or uncovered references require review; they must not be silently omitted. |
| Device evidence | Pending queues, rejected requests and offline work remain explicitly unknown. A database snapshot cannot establish that every device has no retained work. |
| Qualification | All production and execution flags remain false. A syntactically complete private manifest is still unverified evidence for review. |

The source address includes every opaque field, not only `board_id`,
`item_key` and `sub_id`. An equal three-field tuple, matching title or nearby
creation time cannot substitute for equality of the complete authoritative
address and exact source clock. A candidate's full before-image is retained
even when it has no provable original address.

The disposable coverage value `complete-disposable-reviewed-schemas` means
all base-table rows in `public` and `ga_private`, their captured sequence and
catalog metadata, and only the selected Auth owner's minimal confirmed and
non-anonymous facts. It excludes `cp_private`, storage, other schemas and
other Auth data. It is not a complete database backup. The separate
`approved-private-scope` value is an unverified description of supplied
private evidence; it neither establishes approval nor widens that read scope.

There are different hashes with different purposes. Existing database row
digests hash UTF-8 PostgreSQL `to_jsonb(row)::text`. The evidence digest hashes
the supplied PostgreSQL canonical text without changing it. The manifest seal
uses the module's deterministic manifest serialization. These hashes are not
interchangeable; `JSON.stringify` must not be used to reconstruct a PostgreSQL
row digest. None is a backup, a write lock, an approval signature or a grant.

## Reuse of the earlier private review

[The Commonplace owner inventory](RM-A3D-OWNER-INVENTORY.md) and Roadmap's
`access/acceptance/RM-A4D1-IDENTITY-REVIEW.md`,
`rm-a4d1-correlation.sql`, `rm-a4-reconciliation-inventory.sql` and
`RM-A4D2-RECOVERY-REHEARSAL.md` retain the historical evidence and its limits.
They already require exact original owner/anchor/candidate/link/event/source
inputs, conservative bounds and read-only collection. They do not supply a
complete current before-image set or qualify all current writers.

The earlier A4B aggregate labels and later A4D1 correlations must stay separate.
The original per-ID A4B ledger was not available in the handoff. Do not recreate
its individual classifications from aggregate totals or temporal/title
similarity. The original candidate remains unproven as to source identity.
The older two folder destinations were approved for planning only; all four
roots and their descendant identities remain preserved.

The earlier standalone hold fixture is useful evidence for exact-owner,
anchor, dependency, drift and rollback failure cases. Its broad synthetic
snapshot and simplified marker deletion are not a production collection or
release design. The current rehearsal must use the complete reviewed C3C
installation and its retained decision/release audit.

## Specification for a separately approved fresh read

**No hosted collection is authorized or executed here.** Before any later
request, the original private owner, candidate, linked anchor, link, source
sequence and full source JSON must be supplied independently. Missing values
are a blocker; do not discover a replacement by searching titles or choosing
another candidate. The approval must identify the exact project, read-only
scope, output bounds and private retention destination.

The minimum proposed collection is one bounded repeatable-read, read-only
transaction using UTC, statement/lock timeouts and a final rollback. Reuse the
reviewed 30-second statement and 2-second lock bounds unless a changed scope
has itself been reviewed. A timeout, missing relation, unknown catalog entry,
incomplete output, ambiguous result or count mismatch is a refusal, not a
reason to expand the query automatically.

| Evidence requested | Exact scope and stop conditions |
| --- | --- |
| Owner identity | Only the exact ID and facts that the owner is confirmed and non-anonymous. Do not capture whole `auth.users` rows, credentials, emails, tokens or unrelated account data. |
| Candidate and anchor | Full rows for the two supplied task IDs, exact ownership/kind/reserved tags and their known parent IDs. Preserve full rows for the exact reviewed parents or bounded ancestor references needed to rule out cascades. Unexpected parentage or ownership stops review; it does not authorize reparenting. |
| Authoritative link/event | Full exact link and delivered source request rows, including route, kind, sequence, complete source address, exact target JSON, clock, delivery state and reply/deletion fields. Verify the anchor binding, absence of conflicting links and the candidate's lack of any authoritative admission. |
| Source history and ambiguity | Bounded retained events and link evidence for that exact source, including pending/newer/deletion events and opaque variants sharing the visible tuple. Do not infer a live Weekly Focus record or source ownership from historical events. |
| Retained dependencies | Explicit coverage of known task children, logs, sessions, resources, comparisons/items, suggestions/answers, completion requests/receipts, native/shared/publication and stream receipts, native/source reminders, rules, occurrences, conditions and histories. Match exact IDs and reviewed reference schemas. Record zero buckets explicitly. Unknown JSON references and ambiguous source-only/non-native references remain blockers. |
| Foreign references | Detect references to the exact target across owners where the reviewed guard requires it. Return foreign counts or a refusal, without exporting another owner's IDs or row images under this approval. A foreign dependency is not permission to widen the read. |
| Current authority and catalog | Relevant control/access facts, exact hold/audit state, constraints, incoming FK definitions, trigger bindings, routine identities/body fingerprints, owners, execution settings, ACLs and RLS facts for the reviewed writer graph. Compare to exact reviewed source pins. Absence or drift is evidence to stop; no installation, grant or allowlist change is implied. |
| Preservation totals | Aggregate checks against 69 unresolved candidates, 241 authoritative links and four roots. These gates do not authorize exporting every owner's task/event payload or modifying unrelated records. Preserve the other 68 candidate rows and existing folders. |
| Completeness and fingerprints | Collector/source versions, explicit approved coverage, relation shapes, captured counts versus returned rows, full scoped before-images and unchanged canonical bytes. A limit sentinel, truncated output or unresolved coverage is not a successful snapshot. |

Known dependency hashes from the older reports remain useful drift witnesses.
They do not replace the full before-images required by an individually reviewed
preservation plan. The broad all-table capture used in a disposable fixture is
not a hosted collection template. Private production scope must be approved
separately and minimized to the exact case.

Local device pending queues, rejected-history records and offline edits require
separate, private user-controlled retention/export. Preserve their exact bytes,
request identities and account association. Do not clear or replay them, and do
not infer their absence from a clean database result. Their contents must not
be uploaded to Git or CI as part of this phase.

## Guarded hold and inverse rehearsal

The disposable continuation uses the already reviewed operator-only
`ga_private.rm_hold_preserve` and `ga_private.rm_hold_release` behavior. It
retains the C3C source pins, native/shared/reminder/replay guards and exact
catalog assertions. Any broader fixture locks protect synthetic evidence;
they are not a proposed production lock plan.

A preservation decision records the full exact candidate before-image and its
digest in the private ledger. It changes no task, tag, parent, authoritative
link, private pair, event, clock, capability or folder. Current owner/control
locks, target identity, row digest, active-decision and dependency checks must
succeed under the existing guards. An aborted operation must leave no partial
decision or application write.

The inverse is a separately reviewed **release of the exact hold**, not a data
restore. It requires the original owner/task/decision, a distinct release ID,
current matching row evidence and a separate reference. The existing ledger
row, original before-image and preservation review remain; release adds its
own audit fields. It does not delete the ledger or restore a stale task image.
A changed row, dependency, owner, request identity or evidence fingerprint
must retain the hold and refuse. A released unpaired tagged row returns to
`unresolved`; native writing, pair admission and activation remain closed.

Meaningful rehearsal evidence includes committed preservation, rollback,
exact inverse with retained audit, stale/foreign/duplicate refusal, late
failure atomicity, unchanged protected before-images and authoritative state,
and denial of protected native/shared/reminder or retained replay paths.
Existing ordinary controls must remain usable under their current guards.
Sequence checks apply to the exercised paths; PostgreSQL sequences are not
generally transactional, so do not claim arbitrary sequence rollback.

## Verification and remaining blockers

The disposable entry point is:

```sh
node acceptance/full-stack.mjs --rm-a4d2e-fixture
```

It uses a fresh local Supabase stack with the existing PostgreSQL 17, Node 22
and Supabase CLI 3.3.0 pins. The `rm-a4d2e-disposable-exact-id-pilot` CI job
runs the complete D/C3C acceptance chain, then the E rehearsal, then C3C's
final catalog and identity assertions. The E groups cover preservation and
release with rollback and commit, late source/identity/row/catalog changes,
retained audit, stale manifest replay refusal, and signed native refusal both
during the hold and after release. Every pre-E row and the four original
synthetic roots must remain unchanged. Actual synthetic counts are reported
separately from the unmeasured production requirements.

The supplemental local PostgreSQL and pure manifest checks are:

```sh
node --test tests/rm-a4d2e-pilot-manifest.test.mjs tests/rm-a4d2e-pilot.test.mjs
```

The PGlite test executes the real private operators and the complete fixture
chain. It explicitly does not establish signed Auth/PostgREST transport,
independent-session concurrency or browser persistence. The saved request
evidence in the E rehearsal is exact in-memory bytes and identity; it is not
a capture of any user's browser queues. Signed and concurrent evidence must
come from the actual local Supabase CI job on the final commit.

Run the offline command checks from `platform`:

```sh
node --test tests/rm-a4d2e-pilot-cli.test.mjs
```

They check private exclusive creation, no overwrite or directory creation,
repository/source-tree, symlink and hard-linked input refusal, bounded input, duplicate JSON and
unsafe-number refusal, malformed encoding, fixed redacted reports and generic
errors. Synthetic private-value witnesses must never appear in stdout or
stderr. They complement the manifest and actual-SQL disposable rehearsal;
file-safety checks alone do not prove database behavior. Exact final-commit
results, including any local environment limitation and real CI result, belong
in the PR evidence.

No actual private manifest or fresh hosted evidence has been supplied or
collected in this phase. The missing exact inputs, controlled full before-image
retention, local device exports, individual preservation disposition and
separate operator/inverse review remain explicit blockers to a real pilot.
Completing this tooling or its disposable tests does not remove those blockers.
The 69 unresolved records, 241 authoritative links, four folders and all
production gates remain preserved.
