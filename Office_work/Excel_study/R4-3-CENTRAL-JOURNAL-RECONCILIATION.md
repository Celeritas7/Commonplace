# R4-3 — Central assigned journal, reconciliation and worksheet choices

**Status: repository candidate, 2026-12-05 (Japan).** This package combines the
central journal/reconciliation and conflict-comparison work in the
[learning-records plan](LEARNING-RECORDS-PLAN.md#10-delivery-order-and-implementation-gates).
It follows [R4-2L personal study](R4-2L-STANDALONE-PERSONAL-RELEASE.md).
The assigned controller is exercised through an explicit loopback fixture;
the public learner workspace and pinned offline shell do not mount this writer.

The local candidate saves each deliberate assigned Excel submission in a
companion journal, retains every imported legacy attempt and collision variant,
and separates the submitted evidence from the worksheet chosen for continued
editing. There is no new cloud append endpoint, migration, deployment, account,
grant, enrollment or service dependency in this package.

## Verified account and exact assignment

[The assigned host](../../platform/learning-records/central-assigned-host.mjs)
requires an existing verified learning session, its account ticket, project
namespace, the owned U8 database and a material ID. The host reads that material
through the existing authorized material API, resolves its supported Excel
bundle, and derives the original `studyIdentity()` / `progressIdentity()`.
Material/version, assignment, lesson, concept, scenario, dataset and activity
references are preserved. A title or a generic `sum@1` does not replace them.

Each operation checks the session, ticket, owner and section, with further checks
after asynchronous work and inside draft transactions. Reads and writes
revalidate material access. Offline access uses the existing saved-pack client
and its signed lease; the host also compares the expiry directly with the clock
so a suspended timer cannot prolong access. Owner or material invalidation
aborts the host and clears the private candidate views. The original records
remain in their original scope.

Journal history is filtered to the exact authorized target before display.
Internal owner-journal pagination cursors are not assignment totals. The view
does not display another material's variants or raw unsupported records.
Collision flags can require review without revealing the competing target.
Personal device IDs remain separate and are never adopted into an account.

## Durable submission and recoverable worksheet update

The generated controller overlay preserves the actual worksheet, formula,
practice modes and Ribbon handlers. It captures one evaluator entry and one
immutable submission at a deliberate click. A retry reuses the same identity,
time, raw cells, formula, tools and recorded results; an intentional new
submission gets a new identity. Changes made after the click belong to a later
draft. New journal entries do not enter the legacy 40-item attempt array.

The companion operation commits the verified attempt and its frozen draft
intent in **one IndexedDB transaction**. The intent contains the original U8
source key, complete expected source snapshot, source digest, candidate draft
and candidate digest. A quota failure or abort cannot leave half of that pair.
Only transaction completion permits a durable receipt.

The [draft adapter](../../platform/learning-records/central-draft-store.mjs)
then works independently in the unchanged U8 version-1 database:

| Observation | Result |
| --- | --- |
| The complete source still matches the frozen comparison | Save the candidate worksheet and advance its local revision. |
| The current worksheet already equals the candidate | Recognize the earlier committed update; do not apply it twice. |
| A newer draft or a conflict exists | Keep the current draft and retain the submitted worksheet as a separately selectable alternative. |
| U8 update or bridge acknowledgement fails | Keep the committed attempt and pending intent; show that the worksheet update needs attention. |
| The journal save cannot be confirmed | Keep the same frozen submission available for retry and an explicitly unsaved download. |

Existing pending v1 operation UUID, value and base revision are preserved by
autosave, bridge updates and worksheet choice. This package does not drain or
replace those operations. A separate central bridge index locates pending
updates for this exact assigned source, so completed or other-material intents
cannot hide a pending update behind an unrelated first page.

The candidate provides bounded retry/continuation for pending worksheet updates.
It does not automatically replace a live editor when a later recovery finishes.
An explicit choice to resume a retained worksheet uses the same comparison and
source-preservation checks as other conflicts.

Ordinary autosaves serialize within one editor generation. If an old editor
queues a change while a worksheet choice is in progress, that edit keeps its
original baseline and is retained as a conflict; it cannot silently overwrite
the chosen worksheet. The view protects a pending frozen submission from being
implicitly discarded by a worksheet remount.

## Additive legacy reconciliation

[The reconciler](../../platform/learning-records/central-reconciliation.mjs)
captures the complete original source before importing any of its attempts.
It covers current, pending, base, conflict, history and nested history/conflict
values, with the original revision and operation metadata intact. Import
checkpoints commit with the corresponding variant/source links. Interruption
can resume without replaying successful work as new attempts.

Identical ID and evidence deduplicate; distinct IDs remain distinct submissions;
the same ID with different evidence retains every variant. Unsupported evidence
is quarantined with its raw source and is not turned into a failed assessment or
invented historical score. Even if an unsupported current attempt prevents the
strict editor from opening, the host first archives the original and imports
its supported siblings.

The first page of a refreshed history reconciles the latest U8 source. Later
writes by an old client therefore become new source captures. Reconciliation
uses bounded chunks and reports a continuation when the source needs more work.
Neither a partially imported source nor a changing old client is reported as a
complete migration.

## Meaningful comparison and stale-choice protection

The [comparison reader](../../platform/learning-records/central-comparison.mjs)
and [candidate view](../../platform/learning-records/central-assigned-view.mjs)
show raw cells and formula text, practice mode, heading bold/fill/borders,
observed Ribbon copy/paste, studied state and responses. Attempts are classified
as shared, unique to either side, collided or unsupported. Details are paged.
Recorded calculation outcomes and historical rubric availability remain
separate from a current evaluator/rubric review. An old recorded acceptance is
not rewritten merely because today's evaluator rejects that formula.

Before a choice, the host archives and reconciles the displayed source. A
source-sized comparison token covers the **entire** U8 row, not just its local
revision. Hashing happens before the write transaction. Within that transaction,
the adapter compares the exact canonical source bytes and revisions again.
Changes to pending operations, base values, conflicts or history also invalidate
the choice, including changes that do not increment `local_version`.

A successful choice changes the editable worksheet, preserves the old current
value and every conflict in U8 history, and retains all journal variants. Stale
choices require a refreshed comparison. The narrow layout stacks evidence and
uses ordinary keyboard-operable controls and text nodes.

## Storage and complete recovery compatibility

| Store or package | R4-3 behavior |
| --- | --- |
| Owned U8 database | Remains version 1; old readers, packs and pending records remain usable. |
| Central companion database | Additive version 4, including `centralBridges` and its source/status index. |
| Personal and sample companion databases | Remain version 3. No central bridge store or central ownership adoption. |
| Current platform learner shell | Exact public source hashes and manifest remain unchanged. |
| Original standalone Excel v6 | All 75 original assets and the original worker remain unchanged. |
| Generated personal-study candidate | Includes the two pure bridge/token validators needed by shared recovery code. No central host, draft adapter, comparison view or reconciler is included. |

Complete central captures now include a `delivery-metadata` stream for bridge
intents, in the same transaction as the journal and its mutable metadata. A
captured bridge count binds that stream to the journal checkpoint. Recovery
validates each intent against its retained native event and preserves it as an
**inert alternative**. Importing a backup does not resume a bridge, confer
account authority or replace a live worksheet.

The existing bounded U8 inventory capture still includes progress, notes,
bookmarks and every pending/base/conflict/history alternative. Its before/after
inventory checks detect an old client changing the source between the two
databases. There is no claim of cross-database atomicity. Older central captures
without the new delivery stream remain readable; a new capture whose declared
bridge stream is missing or incomplete is rejected.

An old shell's v1 backup still cannot export new companion-journal history.
Current recovery tools and the complete capture format are required for that
history. Central v4 companion readers are required for the new central store;
this does not prevent the old U8 v1 shell from opening its own database.

## Verification and remaining boundaries

The targeted unit and real Chromium suites exercise atomic event/intent abort
and retry; concurrent identities; source import rollback/reopen; same-ID
variants; original evaluation provenance; quota and lost-acknowledgement
recovery; unchanged pending operations; strict owner/material/expiry boundaries;
meaningful conflicts; and exact stale-choice checks.

Actual-controller browser qualification starts with 40 legacy attempts and
submits further attempts through the real form and Ribbon. It includes failed
and successful formatting, observed copy/paste, bounded history, mobile and
keyboard choices, frozen retry after later edits, and a saved-pack session
reopen while offline. That offline test reuses an already loaded document; it
does not claim a new cold-offline central shell release.

The pre-existing 1,001/10,001-variant capture/recovery checks continue to exercise
large retained inventories. Those are storage/recovery fixtures, not a claim of
10,001 UI submissions through this new adapter. Browser quota and explicit
per-record, per-page and per-capture bounds still apply; there is no application
lifetime attempt cap and no history eviction to make space.

Run the focused units with:

```sh
cd platform
node --test tests/excel-central-*.test.mjs
```

Run the candidate and affected recovery browser suites with the repository's
pinned Playwright browser:

```sh
npx playwright test tests/browser/excel-central-assigned.spec.mjs \
  tests/browser/excel-central-bridge.spec.mjs \
  tests/browser/excel-central-reconciliation.spec.mjs \
  tests/browser/excel-learning-companion.spec.mjs \
  tests/browser/excel-learning-typed.spec.mjs \
  tests/browser/excel-learning-recovery.spec.mjs
```

The next planned package is central append transport with exact owner grants,
bounded cursors/receipts and local isolated-stack qualification. Cloud history,
cross-device convergence, hosted installation and reporting are not implemented
by this candidate. G0, physical iPad/native workbook qualification and any
publication/activation decision remain separate.
