# RM-A3D — Owner-wide unlinked mirror inventory preparation

**Preparation only. HOLD_REVIEW_ONLY. No hosted database access, installation,
pair admission, permission changes, duplicate cleanup, deployment or activation.**

## Checkpoint and source pins

- Commonplace main `ddc7a34da5729ae4b7eaf9b3e8a16b81c5318f6a`; #235 merged at
  `b1c1ddd7f4aebad149db14ea7e7c7cd68b197672`; #236 merged at
  `74a68a9d0a412044579c64f62f7492ec8af37f09`.
- RM-A3C report blob `674a4fd6d65d61ef512b9f8ccc74a258e1e5996b`; reuse its
  exact tag predicate, owned dependency and FK evidence shape, and original
  pair input contract. See [RM-A3C](RM-A3C-PAIR-EVIDENCE.md) and
  [its source manifest](../tests/rm-a3c-source.json).
- Candidate 18 `18_roadmap_mirror_delivery.sql` blob
  `ec834d1ced81136630c3f268ccde63b9c870ce3b` checks every owned row with
  any of wf/orphaned/wf-orphan for a private pair. Candidate 21B blob
  `7db520fbf97629ae2981243d2924e752517d8ab2` is an alternative to 21.
  **Legacy WF→RM links do not equal installed private pairs.** This phase
  inventories the narrower set of tagged rows without an exact legacy link;
  even full classification of them cannot qualify the candidate-18 gate.
- Roadmap main `f416a286a238f5c70cfe6327cc768ffc751c0a74` includes the
  owning repository's exact-pair RM-A4 inventory (blob
  `eb26d2bf35ed450a7dbb4f2e2419a0c3ce975ab8`). This is the complementary
  Commonplace owner-wide evidence preparation; do not replace that report.
  [Legacy rmHub.ts](https://github.com/Celeritas7/Roadmap_advanced/blob/f416a286a238f5c70cfe6327cc768ffc751c0a74/src/lib/rmHub.ts)
  blob `e36a8fe253aa14c62741949ae171a780c1e520b5` inserts a task with
  title/parent/tags, but no original address. The process-local map is not
  durable evidence. [suggester.ts](https://github.com/Celeritas7/Roadmap_advanced/blob/f416a286a238f5c70cfe6327cc768ffc751c0a74/src/lib/suggester.ts)
  blob `9469f389589769f01cbd1d9d9df024011459f6d9` writes `task: t.addr,
  rm_task_id: t.rmId`, excludes native board `rm` from WF addresses,
  and prefers the mapped exact address where available. This is historical
  association evidence, not an immutable receipt or proof of source ownership.
- Akatsuki main `fc1e57bbf6d29b8f09909710b27ecbe15ddf677b`; preserve
  pinned R019 and reminder dependencies in the RM-A3C source manifest.

The earlier authorized private report counted 69 review candidates, not
69 verified duplicates. No real owner, task, link, address, or sequence
is embedded in these files. The synthetic 69-row fixture checks capacity
only; it makes no assertion about live classifications.

## Exact input and private report

[Offline renderer](render-rm-a3d-owner-inventory.mjs) takes the six original
RM-A3C inputs plus a positive integer `expected_count` (1–200). It
validates the full original address, exact owner/link/two task IDs and source
sequence. After separate authorization only, pass the approved private
input over stdin, never a repository file or shell command-line argument.

```sh
node platform/acceptance/render-rm-a3d-owner-inventory.mjs < private-input.json > private-inventory.sql
```

The renderer generates SQL only. It has no DB client, connection settings,
remote execution or browser RPC. The query requires postgres and a repeatable
read/serializable read-only transaction; the generated script uses UTC/ISO,
standard string semantics, 30s statement timeout, 2s lock timeout and rollback.
It matches the original confirmed nonanonymous owner, both tagged task IDs,
the exact nonorphaned link and delivered/no-reply source event, clock, sequence
and full address. Any anchor mismatch, different expected inventory count,
missing original unlinked candidate or invalid context returns an explicit
hold without candidate details. A changed count is not permission to enlarge
the scope. Missing relations/columns or query failures abort.

Candidate selection is the exact RM-A3C unlinked predicate, not merely
matching a partial target UUID: all three reserved tags, no owned WF→RM
link whose full target JSON equals `{"id": task_uuid}`. Malformed or
reverse/other-route links are counted separately and flag ambiguity.
Only the approved owner's task IDs, bounded source address evidence,
owned link IDs/owned target IDs, status metadata and dependency counts/hashes
enter the report. **The full source addresses and report are private.** No
foreign IDs or row images, task titles, notes, event payloads, URLs, tokens
or email addresses are selected into the output. Opaque address fields are
preserved verbatim and may themselves contain sensitive information.

Bounds: 200 candidates (201 sentinel), 5,000 owner route links (5,001
sentinel), 20,000 owner WF→RM upsert events (20,001 sentinel), 1,000 rows
per known dependency bucket, 20 valid distinct source addresses per candidate,
400 in total, 20 exact link records per source. The latter limits reject
the complete report rather than truncate history. The timeout is the
execution bound for scans, counts and fingerprints, not a promise that
every relevant table has a matching index. Output parser refuses over 8 MiB,
multiple results, unknown statuses, incomplete reports or mismatched counts.
Do not retry with larger limits without reviewed scope.

## Classification contract

| Review label | Evidence |
| --- | --- |
| POSSIBLE_DUPLICATE_EXACT_HISTORY_REVIEW | One exact historical suggestion address; one coherent other owned tagged task link with exact matching current delivered event; no conflicting variants, pending/newer events or extra target links detected by the report. |
| SOURCE_HISTORY_WITHOUT_LINK_REVIEW | Exact historical association and delivered event evidence; no exact route link. |
| MISSING_OR_INVALID_LINK_TARGET_REVIEW | Associated address has a link whose exact target is missing, foreign or unexpected. Foreign target IDs are not returned. |
| HISTORICAL_OR_ORPHAN_MARKER_REVIEW | Orphan marker or associated orphaned link/deletion event. Not verified current source deletion. |
| AMBIGUOUS_REVIEW | Multiple/invalid/native historical addresses, malformed/other route target link, foreign known reference, same-tuple opaque variant, pending event or malformed payload. |
| SOURCE_HISTORY_UNRESOLVED_REVIEW | Historical source association without enough corroborating event/link evidence. |
| ORIGINAL_REVIEW_CANDIDATE_UNPROVEN | Original supplied unlinked task, with no exact historical association discovered. The known original source is not assigned to it by inference. |
| UNRESOLVED_NO_EXACT_SOURCE | No exact historical association found. |

The primary label uses conservative precedence; inspect all underlying flags.
No title or folder matching is used, even as a candidate selector. Dependency
history is independent of the primary label. A nonempty bucket requires
preservation/review; an empty bucket is never permission to remove a row.
Existing direct children, study sessions, daily logs, resources, comparisons
and items, suggestions and answers, study events, native reminders,
occurrences/rules/conditions/history and other links retain count and sorted
row-image hash evidence. Foreign-reference counts, unknown/unvalidated
reviewed FK shapes, private ledger presence and the audio trigger fingerprint
are report-level holds. Shared tags, WF reminder identities, completion
requests and current shared suggestions are kept in source-level evidence,
not attributed to a duplicate candidate. The slash key is lookup only.
Source-level reminder dependent history, recursive descendants, arbitrary
JSON references, local device queues and external records require separate
review where indicated. No live Weekly Focus record is read. Fingerprints
are neither backup nor write lock.

## Testing and next gate

Synthetic native tests and a separately selected, fresh runner-local Supabase
CI mode cover exact historical association vs equal title, missing link/target,
orphan marker, malformed target, multiple source addresses, foreign
dependency, variants, inventory drift, missing table and exact anchor refusal.
The 69-candidate and 201-sentinel cases check complete output vs refusal.
RM-A3C and RM-A3B fixtures and prior jobs are retained. Test results are
reported for the actual final PR head, not assumed from this document.

**Stop after manual merge.** RM-A3E requires new explicit authorization for
the exact merged report, original owner/pair/source inputs and expected
count against the verified General_apps project. Do not execute it here.
Then RM-A3F can review the private evidence; coordinate label numbering with
Roadmap's owning RM-A4B classification work. Candidate 18/21B, pair
admission, duplicate recovery and activation remain separately gated.
G0 and Weekly Focus A1 remain NO-GO.
