# OL-3C Mechanisms compatibility preparation

This branch prepares the existing Mechanisms page for the consolidated Technical
shared-access correction. It is not approval to deploy, install policies, admit
accounts, change bucket visibility, or enable restricted KG access. Keep this
branch unmerged until the coordinated client/server rollout is approved. The
branch-specific Vercel setting suppresses Git deployments of this preparation
branch; a main-branch merge would still be a separate deployment decision.

## What changes

`Mechanical/Brown_507_Movements/index.html` now uses `technical-state.mjs` for its
four collection reads and state upsert. The controller uses the vendored canonical
KG `verified-rest.mjs`: one verified Technical identity lease for the initial
load, the user JWT for REST, and session checks before dispatch and before results
reach the page. It never uses the Commonplace/General_apps session or retries an
anonymous request. Sign-out, sign-in, account replacement, token refresh, and
closure clear the rendered collection, modal, contents list, and queued timers.

The Technical connection uses the existing public browser key and the existing
vendored Supabase JS 2.111.0. `technical-connect.html` is a dedicated PKCE callback
and intentionally does not import `_lib/gate.js`: that gate belongs to a different
project and must not consume Technical authorization codes. The normal Mechanisms
page keeps the existing Commonplace gate and progress/backup integration. No
General_apps files or configuration are changed. The callback returns only to
the Mechanisms page and strips codes/errors without logging them. Before a later
deployment, the exact callback URL and existing approved-account sign-in must be
verified under the separately approved hosted acceptance; no redirect registration
or provider/account operation is performed by these tests.

## Preservation and recovery

Notes, bookmark changes, and archive changes are retained immediately before the
old debounce window, as separate revisions in
`mb:technical-drafts:v2:<verified UID>:<revision ID>`. Each tab writes a new unique
key, so a stale owner snapshot cannot overwrite another tab's pending movement.
Edits of the same movement from separate tabs remain distinct variants, are
shown under **Retained local versions**, and are held for review without a write.
Acknowledgements retire only their exact revision. Compact lineage markers keep
an acknowledged or superseded revision from resurfacing without retaining every
keystroke's full note. Existing v1 recovery blobs remain readable and unchanged.
This is local recovery storage, not a server permission check. Other localStorage keys and
offline packs are untouched. A newly signed-in account cannot display or submit
another account's pending changes through this controller. Browser storage
failure visibly blocks the save and retains the in-memory draft; the user must
keep the tab open and copy the text if durable storage is unavailable.

Each save retains its exact dispatched body before HTTP dispatch. Only a checked
successful response with a matching returned row removes the matching draft
revision; a newer edit remains pending. Server-generated row metadata is retained
from that response so a later drift check does not compare against an old timestamp. A lost response, a reload during dispatch, or a session change leaves
the operation unconfirmed. **Check pending saves** reads current state without
replaying the write. Matching readback confirms the retained value; unchanged
pre-save state makes the change eligible for an explicit **Save pending changes**.
Conflicting remote state is held with both the local draft and observed remote
value retained. No automatic conflict overwrite or replay occurs.

The existing upsert key and legacy row owner fields are preserved; there is no
new `user_id` mapping. The read-before-write conflict check is not an atomic
compare-and-swap. Concurrent edits between that read and POST remain a limitation
of the current database contract and need exact server review if stronger
concurrency guarantees are required. Matching readback confirms the retained
value, not an original server receipt.

## Scope still requiring private review

The consumed sources remain `mechanisms_book_movements`,
`mechanisms_book_categories`, `mechanisms_book_movement_categories`, and
`mechanisms_book_user_state`; exact catalog fingerprints, policy predicates,
per-object classification, trusted membership, and underlying dependencies remain
private owner decisions. This client is authentication compatibility preparation;
the server must enforce the separately reviewed trust boundary.

The existing `mechanisms-book-diagrams` public byte URL and existing animation
links are unchanged. No image confidentiality is claimed. Owner public-content
classification or a separately reviewed private-delivery transition is still
required before claiming the shared-access boundary complete.

## Automated verification

Run `node --test Mechanical/Brown_507_Movements/tests/technical-state.test.mjs`.
The tests execute the real controller and callback helper with fictional Auth,
HTTP, and browser-storage implementations. They cover verified initial reads,
sign-out and wrong-account denial, stale-body suppression, draft ownership,
reload recovery, confirmed/rejected/uncertain saves, edits during dispatch,
remote conflicts, storage failure, independent-tab drafts, competing same-movement
variants, exact-revision retirement, and Technical-only PKCE/local sign-out. The
actual page's save, readback, and bookmark continuations are also exercised after
an account boundary to ensure they cannot republish a stale snapshot. No
hosted request, production row, provider, credential, or account is used.

`node Mechanical/Brown_507_Movements/tests/browser.cjs` exercises the actual page
in isolated Chromium with all external requests intercepted. It covers notes
retention before the debounce timer, clearing the page on an account change,
draft recovery under the original account, rejected/confirmed saves, and lost
acknowledgement readback without a duplicate POST, and competing drafts in two
actual pages without an overwrite. The pull-request-only workflow
installs pinned Playwright 1.56.1; no deployment job or hosted secrets are used.

The canonical transport is copied without modification from
`KG_chart_new/tools/ol3c-client/verified-rest.mjs`; keep the copies byte-identical
when preparing the consolidated release.
