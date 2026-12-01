# O4 — Safe updates and saved sign-in readiness

O4 follows merged O3 PR #223. Its development base is main commit
`635b81207e060373ebba1a4a3d7ea018871db744`. This is the standalone application
at `Office_work/Excel_study/`.

**Physical iPad/Safari/Home Screen acceptance is pending.** Use the separate
[device checklist](O4-DEVICE-ACCEPTANCE.md) after the reviewed release is deployed.
Automated tests establish the browser behavior described below; they do not
establish a completed Google sign-in or a saved workbook on a physical iPad.

## Corrections

### A delayed check could roll the saved pack back

The acceptance test holds an older release A inventory response, downloads and
verifies release B from another page, then releases the old response. Previously,
the late A check could overwrite both the candidate and complete pointers.

Candidate selection and complete-pack promotion now share a serialized metadata
queue. The worker tracks request order so an older response arriving late uses
the newer accepted candidate. Promotion also rechecks the current candidate:
a transfer or check superseded by another release cannot publish its old list.
The previous complete manifest and content-addressed files remain available.

This orders observations made by the running worker; it is not a release-version
ordering scheme. A later request that observes an intentional deployment rollback
can still select that deployment. Old complete releases are retained.

### An online page could claim an unverified document revision

Only a navigation actually served from a complete saved manifest establishes a
document revision pin. The worker no longer infers that an already-open online
page must match whichever pack is currently complete.

After the first successful download, an unpinned page offers **Reload saved
lessons**. A page already using an earlier saved revision offers **Reload to use
update** after the new pack is complete. Readiness describes verified saved
materials; the reload is deliberate. An unpinned online document cannot silently
load later dependencies from a newly saved pack. Existing pinned documents keep
their own exact dependency bytes across pack changes and worker process restarts.

### A worker replacement could take over open study windows

Replacement workers now use the normal waiting lifecycle, instead of calling
`skipWaiting()` during installation. The first worker still activates normally;
activation claims its narrow Excel scope and removes no stored data.

An online saved-file check also discovers worker updates without waiting for that
network request before checking the saved pack. A waiting replacement displays
**An app update is ready**, with instructions to finish practice/downloads, close
all Excel Study windows and reopen. It does not automatically reload a page or
activate the waiting worker. Material-pack reload and worker replacement are
separate transitions. A worker-only change can leave the material pack unchanged.

### A failed sign-in callback could be hidden by an old session

The shared gate cleans an OAuth error from the URL before showing its failure
message. Previously, a subsequent `pageshow` could see the clean URL, reuse an
older saved session and hide that failure. The gate now remembers that the
document started as a callback and keeps it on the callback-completion path.
Successful callbacks still complete through `getSession()` and the existing
allow-list check. Ordinary sign-in pages still respond to a new saved session.

This is a one-guard correction in `_lib/gate.js`. Python, SQL, C/C++, BAT and Web
Studio also inventory that shared file, so their generated inventories are
refreshed together with Excel's. Their application code is unchanged.

The existing static-site gate remains a local saved-session curtain. Its local
email/approval marker is not server authorization, and this phase does not
introduce a new permission, identity or synchronization model.

## Learner guidance

The homepage now includes **Use on iPad / Home Screen**. It directs the learner
to sign in and download inside the same installed icon used for offline study.
It also explains a cold offline reopen and the existing resume/repair actions.
The native help controls retain keyboard access and have 44-pixel touch targets.

Safari and an installed app may have separate saved state. WebKit documents
cookie copying at installation, without copying other local storage or sharing
subsequent website data. That distinction matters because the current gate stores
its session locally. [WebKit: web-app storage](https://webkit.org/blog/14787/webkit-features-in-safari-17-2/#web-apps)

## Automated acceptance

`tests/offline-updates.cjs` uses three complete local releases of the actual pack,
with independent HTML/JavaScript markers and recomputed hashes. It checks:

- First-download reload and rejection of unknown document/dependency mixing.
- Paused downloads and invalid new bytes leaving the old complete pack usable.
- New complete packs retaining the exact dependencies and drafts of open pages.
- A delayed older inventory response not reverting candidate or complete pointers.
- Document pins surviving an actual service-worker process stop/restart.
- A changed worker discovered by **Check saved files** waiting while pages are open.
- Full browser shutdown, cleared HTTP cache, disabled network and stopped source
  server, followed by reopening the previous complete pack under the replacement
  worker while the candidate is incomplete.
- Reconnection, resume and explicit reload of the next complete release, with
  earlier packs, study storage and unrelated cache data retained.

`tests/offline-signin.cjs` exercises the actual gate on a local test hostname
outside its localhost exemption. The test substitutes only a synthetic
allow-list entry in served bytes and rehashes the in-memory pack. Callback SDK
results are explicitly simulated; external requests are blocked. Its coverage
includes cold offline saved-session reopening, missing/mismatched markers,
malformed and disallowed identities, cross-tab session changes, successful and
failed callbacks, offline sign-in messaging, and retained reading/checklist state.
OAuth fixture values must not appear in pack cache keys or metadata.

The Excel workflow runs these checks after O1/O2/O3. Existing shared-gate workflows
also cover Chromium and WebKit. With the existing platform dependencies and
Playwright Chromium installed, run from the repository root:

```sh
python3 Office_work/Excel_study/tools/build-offline.py --check
node Office_work/Excel_study/tests/offline-ui.cjs
node Office_work/Excel_study/tests/offline-updates.cjs
node Office_work/Excel_study/tests/offline-signin.cjs
node Office_work/Excel_study/tests/offline-learning.cjs
```

`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` selects an existing local Chromium for these
scripts; CI uses Playwright's default binary. Tests and developer documents are
excluded from the downloadable pack.

## Remaining acceptance

Complete the [physical device checklist](O4-DEVICE-ACCEPTANCE.md), recording each
step as PASS, FAIL or NOT TESTED. A real update check needs a later release on the
same origin; a different preview URL does not exercise an installed-pack update.

Existing Section 1 reading/checklist persistence is covered. Current worksheet
drafts, grades and attempt histories retain their session-only lifetime; durable
records and synchronization remain R4. Opening/editing workbooks in native Excel
remains separate. Storage availability is rechecked rather than guaranteed
indefinitely, and the phase adds no cache cleanup or record migration.
