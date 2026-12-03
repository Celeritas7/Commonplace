# RM-A4D2D — exact staging client / server rehearsal

The D interface belongs to `Celeritas7/Roadmap_advanced`. This companion change
checks its exact pure recovery controller against the complete C3C server
installation. It does not modify production candidates or approve a hosted
installation, recovery, pair admission, folder change or activation.
Production remains **NO-GO**, with `qualified=false` throughout.

## What runs together

`rm-a4d2d-staging-ui-local.mjs` invokes all of C3C, including the original source
pins, confirmed-identity correction, admission controls, retained history,
concurrency, rollback and catalog assertions. Its added `afterIntegrated`
callback runs before C3C's final exact catalog/identity checks, so the client
rehearsal cannot leave an unobserved catalog change behind.

The copied `rm-a4d2d-client/recovery-hold-contract.mjs` has the same bytes as the
reviewed Roadmap staging controller. A source manifest records its repository,
commit, original path, Git blob and SHA-256. The rehearsal verifies the copy
before creating its disposable fixtures. There is no new production RPC or
writer parameter, no relaxed expected catalog and no widened server allowlist.

Six added acceptance groups establish:

1. Fresh synthetic task and indirect-reference fixtures retain the original
   access/control rows, links and four original folders.
2. The exact current owner's public projection and counted task/reference
   reads form a validated client view; other-owner rows cannot appear.
3. An ordinary native metadata edit goes through the existing checked RPC and
   produces its actual server receipt.
4. Seven protected, mixed-batch, ancestor and indirect-reference cases stop
   before any RPC transport. Their saved request bytes and database evidence
   remain unchanged.
5. A disposable hold committed after the client read causes the existing native
   endpoint to refuse the stale client's original request with the exact
   `42501 / RM_HOLD_REPLAY_TARGET_PROTECTED`. The task, receipt count, retained
   history and request identity remain unchanged. Refresh then denies the same
   intent at the client before transport.
6. Account epochs retire old proofs, the final authority evidence is unchanged,
   and qualification remains false.

These fixtures are new disposable rows. Their operator decisions are not
production dispositions. The 241 authoritative production links, 69 unresolved
records and four production folders are neither queried nor changed.

## Evidence boundaries

Run from `platform`:

```sh
node --test tests/rm-a4d2d-staging-ui.test.mjs
node acceptance/full-stack.mjs --rm-a4d2d-fixture
```

The first command uses actual PostgreSQL 17 through PGlite. RPCs execute under
database roles with local claims, while fixture view reads are explicitly
owner-filtered operator SQL. It cannot prove Auth signatures, PostgREST RLS
reads or independent connections and reports `disposableAccepted=false`.

The dedicated `rm-a4d2d-disposable-staging-client` CI job uses a fresh runner-local
Supabase stack, CLI 3.3.0, Node 22 and PostgreSQL 17. The D controller uses real
signed actor clients for the projection, ordinary write and owner-scoped table
reads. Exact counts reject incomplete table snapshots. The inherited C3C races
use independent PostgreSQL workers and must clean up before the final catalog
check. The job emits a `D RESULT`, counted `PASS` summary and separate successful
cleanup. It never accepts hosted credentials or a remote Supabase target.

Roadmap separately tests the real React panel, actual generated App, local
storage/IndexedDB retention, pre-queue and transport guards, account A→B→A,
out-of-order replies, offline/stale status, hostile text, export and responsive
presentation. Those browser routes use synthetic responses. This signed bridge
is combined client/server contract evidence; it does not relabel a mocked DOM
test as a real browser-to-database session.

The bridge's in-memory request-byte witnesses supplement the Roadmap browser
queue tests; they do not substitute for browser persistence. Exact final commit
CI results for both repositories belong in their PR descriptions. Vercel preview
status is separate from disposable database and staging UI acceptance.

## Retained completion boundary

C3C's deletion-before-first-reconciliation case remains a refusal:
`42501 / RM_HOLD_INDIRECT_TARGET_UNAVAILABLE`. The open request survives without
a new receipt or recreated task. Roadmap now renders **Review required**, keeps
its exact saved request and exposes a manual check of the original reply without
publication. An already recorded historical terminal receipt remains a distinct
valid replay. D does not turn the refused recovery case into success.

## Following D

Only the owner merges these changes. RM-A4D3 remains the separately authorized
review of actual authoritative legacy pairs and individual dispositions; D does
not perform it. All established production holds and later roadmap gates remain
in place.
