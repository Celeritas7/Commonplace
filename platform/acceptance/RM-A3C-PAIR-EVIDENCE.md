# RM-A3C — Exact mirror-pair evidence and dependency review

**Preparation only. No General_apps query, installation, admission, grants,
data repair, duplicate cleanup, deployment or activation.** WF A1 remains NO-GO.

RM-A3B Commonplace #235 is merged at `b1c1ddd7f4aebad149db14ea7e7c7cd68b197672`. Final tested head
`9c347ad91e88734e985c5c5055d52d56c7a8c8bf`: all nine checks passed;
850 native tests, 358 browser tests, 206 full-stack groups and four
RM-A3B groups, with disposable cleanup. Roadmap #47 remains merged
at `a91a819b6650a0588f716df781d0d68eb21d4bc8`. Preserve 21B and
every earlier candidate, fixture and original duplicate record.

The previously authorized catalog report established the absent checked
mirror infrastructure, matching six hub fingerprints, additional R019
audio enqueue and legacy write privileges. Those facts do not identify
which task has the original authoritative link or establish that the
unlinked task is safe to delete. No additional hosted inspection was made.

## Exact evidence input

The prepared [offline renderer](render-rm-a3c-pair-evidence.mjs) accepts
one private JSON object with exactly these fields:

| Field | Required evidence |
|---|---|
| owner_id | Verified original Auth UUID, not email or displayed account |
| link_id | Existing authoritative WF→RM link UUID |
| linked_task_id | Exact Roadmap task UUID named by that link |
| other_task_id | Distinct original unlinked/review-candidate task UUID |
| source_seq | Exact safe positive hub sequence stored on the reviewed link |
| address | Complete original source JSON, including opaque fields; board_id/item_key/sub_id must be nonblank strings |

No real IDs are embedded in the repository. Do not reconstruct the
address from a title, slash-joined tag key, or assumed three-field shape.
Validate the full JSON supplied by the original event/link and compare
the original source evidence. The renderer only generates SQL; it has
no database connection, credentials, remote project option or execution
path. If needed after separate approval, generate a private script from
a privately supplied exact JSON file:

```sh
node platform/acceptance/render-rm-a3c-pair-evidence.mjs < private-input.json > private-evidence.sql
```

The generated script begins a REPEATABLE READ READ ONLY transaction,
sets bounded lock and statement timeouts, UTC/ISO dates and standard
string semantics, performs the SELECT, then ROLLBACK. **Do not execute
it against General_apps without a new explicit authorization for that
exact input, script and project.** Keep the input, SQL and returned
evidence outside commits, public logs and shared screenshots. Use a
verified operator connection, not a browser RPC.

## Report contract

[The parameterized evidence query](rm-a3c-pair-evidence-query.sql)
requires the verified nonanonymous Auth owner and postgres read-only
snapshot context. It returns only HOLD_REVIEW_ONLY (even when the
identity checks match) or HOLD_INVALID_INPUT_OWNER_OR_CONTEXT.
It does not install a helper, enable a gate, adopt a pair or propose
which task to retain/delete.

- Match the original owned link UUID, full source address, exact source
  sequence, target UUID, clock, delivered/no-reply event and original
  row kinds. Detect newer/pending events, same-tuple variants with
  different opaque addresses, other links to either target, owner
  mismatches, unlinked tagged tasks and overlapping study days.
  Different titles are not evidence for or against source identity.
- Keep separate linked/other counts and SHA-256 fingerprints of
  complete sorted row images for the task, parent, direct children,
  study sessions, daily logs, resources, comparisons and items,
  suggestions and answers, links, incoming study events and native
  reminder tasks/occurrences/rules/conditions/history. No titles,
  notes, payload contents, URLs or foreign row images are returned.
- Keep shared source-address evidence separately: exact hub events
  and links, address variants, completion requests, shared tags and
  suggestion, WF reminder task and its dependent records. The current
  Roadmap reminder origin is the exact compact JSON tuple for app wf;
  native reminders use app rm and task:<UUID>. Never attribute a shared
  WF reminder to the unlinked row merely because its title matches.
  The legacy slash tag key is a lookup only, not an identity proof.
- List direct FK catalog definitions into the reviewed task and
  dependency tables and flag unknown/unvalidated shapes. Count foreign
  references to known selected task relationships without exposing their
  contents. No dynamic traversal of unknown relations. Capture R019
  trigger binding/function settings and body MD5 for comparison with
  the pinned 21B source; do not infer live equivalence from the name.
- Report presence of private checked mirror/completion objects; do not
  read private ledgers. This is a **pre-install** report. Their presence
  requires a separate ledger-aware review. Missing required public
  tables/columns or failed reads abort rather than yield zero evidence.

The fingerprints cover the exact reviewed SELECT result at one snapshot;
they are not backups, proof of identity, or a future write lock. Direct
children are recorded, not the full recursive descendant tree; any child
requires further descendant review before recovery. Local device queues,
arbitrary JSON/URL references, external jobs, and the live WF source
record are not exhaustively discovered. Neither a matching hash nor
an empty bucket clears these limits. No unknown FK is assumed harmless.
No private content is returned as a substitute for a separately approved
dependency inspection if nonempty evidence requires one.

## Evidence sources and next gate

The query uses the reviewed Roadmap task and record fixtures, including
legacy single-column and candidate-03/09 owner-composite FK shapes.
Akatsuki R068/R069/R070 supply reminder identities/history/conditions;
occurrence/rule fixture tables are deliberately minimal reference shapes,
not a hosted catalog dump. The exact R019 fixture is unchanged.
Source provenance is pinned in the accompanying test manifest.

The dedicated runner-local job uses fresh legacy fixtures before 21B,
with verified synthetic Auth identities, and checks the actual rendered
report, all original rows/clock retained, read-only mutation denial,
owner mismatch, later events, unknown FK, exact link drift, and missing
dependency failure. Native tests additionally cover the hardened
dependency shape and private-ledger presence. Existing RM-A3B and full
G0 acceptance jobs remain unchanged. Full exact-head CI is mandatory.

**Stop at manual merge.** Next separately approved gate: private
read-only evidence collection against the correct General_apps
project, followed by review of the exact original pair, all owner-wide
unpaired mirrors, both records' dependencies and the R019 catalog.
Only after evidence review prepare a separately bounded, exact
pair-admission and duplicate-recovery proposal. No installation,
repair or activation follows from this PR.
