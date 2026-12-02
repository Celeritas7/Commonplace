# RM-A3B — R019 audio compatibility and legacy mirror write fence

**Bounded preparation only. No hosted SQL, permission change, installation,
activation, duplicate cleanup or pair admission. Hosted WF A1 remains NO-GO.**

Roadmap #47 merged at `a91a819b6650a0588f716df781d0d68eb21d4bc8`, both
exact-head checks passed. Commonplace #233 merged at `06f22a536f8c4e24c260c88054b7fb19d9758dcc`, eight
exact-head checks passed. The authorized General_apps catalog preflight
reported all six request/link/cursor fingerprints matched candidate 21, the
checked infrastructure was absent, and the extra audio enqueue trigger and
legacy DML were present. No further hosted query was run.

## Exact compatibility alternative

[21B](../operations/general-apps/21b_roadmap_mirror_audio_compatibility.sql)
is a review-only **alternative to**, not a follow-on to, candidate 21.
Do not install both. Preserve original candidate 21 (Git blob
`bf55b37caa914928981e80ad927397743f032012`), the historical no-trigger
fixture and all other G0 candidates.
[Akatsuki R019](https://github.com/Celeritas7/Akatsuki/blob/fc1e57bbf6d29b8f09909710b27ecbe15ddf677b/sql/akatsuki_card_scriptura_R019.sql)
(blob `d38a3fbf8e0971df54428cff2744b6de709fb1bb`) supplies the exact
enqueue definition and binding: enabled row-level AFTER INSERT, WHEN
audio.wanted, postgres-owned security definer with the source settings and
body. It writes audio queue rows and marks the audio request delivered.
Require that exact function body, binding, WHEN, enabled state, owner and
settings, and reject any other unexpected trigger. This is source-derived;
the actual live function body fingerprint/settings were not supplied to
this review. Any difference requires later separately authorized catalog
reconciliation, not a relaxed guard. Preserve the trigger OID, ACL, source,
existing audio queue and ready-clip reuse. No actual TTS invocation.

## Fence and exact link protection

The alternative locks tasks, requests, links and cursors exclusively in its
single transaction and retains the existing six fingerprints, candidate-19
receiver hash and task catalog/trigger/policy checks. The checked owner
capability remains empty; no existing rows are adopted or deleted.

- Invoker row triggers block direct legacy insert/update/delete of reserved
  mirror-tag rows (`wf`, `orphaned`, `wf-orphan`). The actual Roadmap
  onTask insertion always includes wf, including stale clients already
  holding a pending event. The ordinary untagged task path remains available.
  Existing direct local mirror edits are held. A legacy callback may create
  an ordinary project folder before the fenced task insert; this is not
  a guarantee against unrelated or deliberately disguised untagged rows.
- Fence direct mutation of WF→RM link keys on both old/new rows and direct
  legacy status/ack/defer/reply/delete of WF→RM task.upsert requests.
  Pristine pending publication, unrelated request/ack paths and R019 audio
  remain available. Existing R017 ack/orphan cannot overwrite the protected
  link. Statement triggers deny whole-table TRUNCATE on the four relations
  without retiring existing table grants. Cursor row writes for other
  Roadmap consumers remain untouched.
- Checked definer DML executes as postgres, not on the authority of editable
  app headers. Require any existing exact WF→RM link to match an
  already-reviewed private pair, including target, kind and sequence, before
  RECEIVE creates a task. An absent or conflicting pair holds before DML,
  not only at acknowledgement. Neither observed duplicate is modified or
  auto-adopted.
- The fence is route-wide at future installation, not an individual enrollment
  switch; it remains in force after checked access is revoked. This holds
  legacy WF→RM consumption and direct mirror edits for all affected owners
  until reviewed admission and checked deployment. A transaction committed
  before the installation lock is historical; preexisting tagged rows and
  links must still be reviewed before admission. Trusted postgres/definer
  paths, indirect cascades, deliberately disguised untagged rows and other
  writers are not comprehensively closed. No current production changes.

Akatsuki coordination: use the existing R017 invoker publication/ack and
R019 audio trigger unchanged. The alternative protects the relevant hub
relations rather than introducing an Akatsuki RPC or payload. Legacy generic
orphan for WF→RM explicitly refuses; checked acknowledgement owns that effect.
No Akatsuki repository change is required for this bounded preparation.
Later candidate 37/41/42 trigger guards and broader cutover dependencies
are not relaxed here; reconcile the alternative with them separately
before any integrated installation. No G0 closure.

## Disposable qualification

The native suite uses the original chain and exact R019 section B excerpt
(no real owner seeds, Storage, cron or network). Retain the historical
defect witnesses, refuse audio trigger drift, exercise real audio queue
writes and unchanged ready clips, exact receive/ack/replay, legacy insert,
ack, link update/delete/orphan denial, owner isolation, existing link holds,
ordinary tasks and another legacy route.

A separate CI job uses the existing guarded disposable Supabase runner
with `--rm-a3b-fixture`, real verified signed synthetic users and only the
reviewed 01/03/09/15/18/19 + 21B path. Concurrent checked receives race an
old direct task insert; concurrent acknowledgements must produce one
receipt. Preserve rows and table ACLs, verify audio and other routes,
reject pre-ack inserts, test whole-table denial when a legacy grant exists,
and retain the fence after capability revocation. Normal historical
full-stack and native/browser CI are unchanged. Cleanup and exact-head
CI success are mandatory before manual merge.

**Stop for manual merge.** Further authorized catalog reconciliation,
exact owner/pair admission, existing duplicate dependency review,
coordinated deployment and physical two-device acceptance remain separate.

### Initial CI syntax correction

At `082aafee02bd47e0fd0f9a8677e6a085702c6484`, 831 existing native tests passed and the four RM-A3B tests failed with SQLSTATE 42601. The dedicated real disposable job reported the same malformed dollar quote on the private existing-pair helper; stack cleanup passed. The JavaScript replacement-string expansion converted the intended double-dollar delimiters into single dollars. Use the named `$existing_pair$` delimiter at both boundaries, and assert the generated SQL contains matching delimiters and no lone-dollar function boundary. Preserve the exact R019 source/trigger check, legacy fences, existing-pair guard, original candidate 21, and every database acceptance assertion. No production operation; corrected-head CI is required.

### RM-A3C evidence preparation

[RM-A3C exact pair evidence](RM-A3C-PAIR-EVIDENCE.md) prepares a separate
read-only report and disposable regressions. Both original records, 21B,
all grants and production remain unchanged. No execution or admission is
implied; manual review and approval remain required.
