# O2 — Visible Excel offline download controls

O2 follows merged O1 PR #218, from main commit
`34ec850acd4acaa514ac9843790cf47615d53761`. It adds the **Study offline** panel
directly below the existing hero in `Office_work/Excel_study/index.html`.
The four Learn / Practice / Workbooks / Roadmap tabs retain their behavior.

## Learner flow

Opening the homepage checks the download inventory and verifies files saved on
this device. This registers the existing scoped worker if needed, but does not
download the lesson pack. The panel shows total size, saved and remaining bytes,
and the number of saved files. **Download for offline** starts an explicit
download of all six available sections: ten lesson pages, browser practice tools,
workbook generators and their local dependencies.

**Pause download** requests a stop. The panel stays in **Pausing…** until the
download operation has settled; the pause acknowledgment alone cannot enable a
competing download. An inventory request already in flight can take up to the
worker's 25-second timeout to settle. **Resume download** rechecks saved files and
fetches only missing or damaged files. Closing and reopening the page recovers
the saved progress from the worker; no UI success flag is stored.

| State | What the panel reports |
| --- | --- |
| First successful check, no saved files | Not downloaded, actual total size, explicit download action. |
| Inventory or saved-file verification | Checking / verifying; never Ready offline. |
| File transfer | Saved / total / remaining bytes and file count, with Pause. |
| Pause requested | Pausing; Check and Resume remain unavailable until the download settles. |
| Paused or interrupted | Completed files retained; Resume or Repair is available. |
| Final recheck after all bytes were saved | 100% transfer may remain visible, but readiness is still withheld. |
| Terminal `ready` and `completeReady` both true | Ready offline. |
| Candidate incomplete, previous complete pack reverified | Update available; the saved version is separately identified as ready. |
| Verified update while this page uses an earlier revision | Explicit Reload to use update; no automatic reload. |
| Missing or damaged saved files | Readiness withdrawn; Resume or Repair offered. |
| Unsupported setup or failed storage operation | An actionable unavailable/error message, without a false ready badge. |

Returning from the back-forward cache or bringing the page back into view
rechecks saved files when no operation is active. Connectivity events only
change the connection hint; they never start a download or decide readiness.
One check/download runs at a time in this page. The worker retains its existing
cross-page download guard.

The panel has native buttons and a progress element, polite status announcements,
keyboard focus recovery when controls change, and touch-sized actions. Per-file
progress does not repeatedly announce file paths. Its help text explains what
is saved and keeps the material download distinct from a learning-record backup.

## Boundaries

This phase adds `excel-offline.js` and `excel-offline.css` to the existing verified
inventory. All lesson HTML, curriculum and workbook generators remain unchanged.
The worker's pack and revision protocol remains unchanged. No cache clearing,
service-worker unregistering, localStorage mutation, new record model, hosted
database operation or authentication change is introduced.

The status establishes that the material files were verified on this device.
[O3](O3-OFFLINE-ACCEPTANCE.md) supplies automated interactive curriculum and
workbook-download acceptance. O4 still owns
physical iPad/Safari, saved sign-in, startup and update acceptance. Native Excel
workbook acceptance and durable learning-record work remain separate. This PR
does not claim those phases are complete.

## Verification

From the repository root:

```sh
python3 Office_work/Excel_study/tools/build-offline.py --check
node --check Office_work/Excel_study/excel-offline.js
node Office_work/Excel_study/tests/offline-browser.cjs
node Office_work/Excel_study/tests/offline-ui.cjs
```

Install the existing `platform` dependencies and Playwright Chromium before the
browser tests. The Excel offline workflow runs the inventory check, JavaScript
syntax checks, O1's full-pack cold-navigation test, and O2's control tests.

`offline-ui.cjs` uses a controllable local server and the actual homepage/worker
for download, pause/resume, interrupted transfers, corrupted cache recovery and
offline reopening after clearing only the HTTP cache. It checks retained study
storage and unrelated caches, narrow/tablet layout, and the four existing tabs.
Small API fixtures separately exercise response-order and partial-payload cases
such as non-final 100%, pause acknowledgment, incomplete updates and reload
guidance. Those fixtures are UI contract coverage, not full O4 update acceptance.

Regenerate `offline-assets.json` after changes to any inventoried asset. The
builder checks all homepage references, so the panel's stylesheet and controller
are included in the complete pack.
