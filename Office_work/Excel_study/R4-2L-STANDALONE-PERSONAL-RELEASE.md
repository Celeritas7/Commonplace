# R4-2L — Standalone personal-study release candidate

Continues merged #287 on `d6e5b2cddf27d82332e675c35eb6d3628a6030b8`. This phase combines release packaging, the real device installation, a progress/backup page, and actual v6-worker upgrade qualification. It prepares a separate v7 package for publication review. It does not replace or activate the current site.

## Learner experience in the generated package

The existing fourteen lesson pages open with personal study records enabled, without a development query flag. All fifteen supported families, including the query/output pair on one page, use the existing validated journal and worksheet recovery contracts. Submitted assessments, quizzes, guide completions and reading facts receive durable local receipts. Worksheet saves remain explicit; restoring a worksheet does not submit an attempt or grant completion.

The generated pages hide the obsolete session-only counters and histories while retaining all native controller nodes and practice controls. Setup instructions describe explicit worksheet saves and confirmed device receipts. The original published HTML remains unchanged.

The study home links to **Progress, resume and backups**. The new page shows progress across all families and the five professional contexts, recent supported submissions, and the last saved lesson. It links back to the appropriate lesson, where the learner explicitly confirms replacement of current editor inputs before loading saved work.

An asynchronous worksheet load rechecks both consent and the complete editor/selection signature before replacing inputs. Edits made while storage responds are retained. Persisted Back/Forward page lifecycle events keep unfinished editors and frozen pending submissions alive; restoring a page does not reload it or allocate new learning evidence. The progress table has a keyboard-accessible horizontal scroll area and readable lesson labels on mobile.

Backup captures cover learning records, source archives, and saved worksheet/resume checkpoints. Large captures are split into bounded sets; each set has a manifest and part files. Preparing links is not represented as a successful file download. Existing captures can be reopened without recapturing a different point in history. Selected backup files are verified before promotion to a separate recovered-history view. Recovery does not merge another installation's attempts into current totals. A compatible recovered checkpoint can be compared and explicitly copied only into an empty local slot; existing saved work is not replaced.

Records are local to this browser installation and origin. A separate atomic IndexedDB identity keeps simultaneous first-open tabs on the same installation. The synthetic review identity and older checklist are not adopted or reset. Invalid identity data fails without replacing it, and blocked/unresponsive initialization reports an error rather than hanging indefinitely. The runtime admits HTTPS or loopback only under `/Office_work/Excel_study/`; the source dashboard template under `platform/learning-records/` cannot initialize a writer.

The generated dashboard retains the same sign-in gate as the existing study pages. That existing site sign-in does not synchronize or change ownership of the device-only learning records.

Existing limits remain: the complete checkpoint envelope is at most 32 KiB; table/query operation transcripts are bounded; imported local-file previews are not included in sample worksheet recovery; and query export eligibility requires a new explicit export after restoration. Physical/native Excel and iPad acceptance remain deferred.

## Build and review

Run from the repository root:

```sh
node platform/tools/build-excel-personal-release.mjs --check
node platform/tools/build-excel-personal-release.mjs --output /tmp/excel-personal-release
```

The output directory must be new, its parent must already exist, and it must be outside the source repository. The builder refuses to overwrite an existing directory or symlink. It never writes to the published app, installs dependencies, or calls a deployment service.

| Output | Contents |
| --- | --- |
| `public/` | Complete v7 static tree, with the app at its existing `/Office_work/Excel_study/` path and its allowlisted shared modules at their exact paths |
| `rollback-v6/` | Exact original v6 assets and manifest, paired with the same compatible new worker |
| `release-report.json` | Deterministic inventory revisions, file/byte counts, worker hashes, additional dependency paths and supported rollback boundary |

Serve the entire selected tree at its root when reviewing it. Copying only the Excel subdirectory omits shared assets and modules. The report is build evidence; the CLI does not label browser acceptance as completed or publish either tree.

The builder first verifies all 75 original v6 resources, revision `25d30f50b34ead6d64dd5d5bf762cc9eb34d804bd6537375b8bebb3754698ef9`, and original worker SHA-256 `2dc45553aee016ced652c895fcdcc8c11ee0f2b151cc146386a56d668df548c3`. Controller transforms now live in `platform/excel-release/`; existing review tests use compatibility exports of the same implementation. The F1/F2 transformations still verify their reviewed intermediate output hashes, and all remaining transforms check exact source contexts after the complete v6 hash check.

Only the generated controller copies select the real personal-device runtime. The generated dependency graph is collected through an explicit allowlist, includes no test fixtures or administrative/authentication writers, and is fully covered by the v7 manifest. The original Office controllers, curriculum, workbook generators, manifest, service worker and restricted-delivery source pins stay unchanged.

## Actual v6 worker transition and rollback

The qualification server starts with the **original released v6 worker**, not the newer compatible worker used by earlier rehearsals. A replacement worker waits while old controlled windows remain open. The tests request an update, observe that waiting state, and close all old controlled pages before opening the new worker. They do not force activation with `skipWaiting`.

After activation, the new worker can read the retained exact v6 pack. An open page remains pinned to its saved revision while the complete v7 pack downloads. Incomplete inventories, missing resources or corrupt bytes do not promote v7 to the ready pointer. Once every file is verified, newly opened pages use v7, while the older document keeps its original controller bytes. Cold offline tests clear HTTP cache, stop the server, disable browser networking, and reopen the application through its service worker.

Rollback selects the retained exact v6 asset inventory under the compatible new worker. It does not downgrade the service worker, delete caches, migrate IndexedDB or erase learning records. Reopening v7 afterward uses the same installation and saved journal/checkpoints. This candidate qualifies the exact released **v6 → this generated v7** migration. Versions 1–5 remain physically retained but are not admitted by this worker; a later revised v7 needs an explicit previous-v7 revision policy before publication.

## Automated gates

```sh
node --test platform/tests/excel-personal-release.test.mjs platform/tests/excel-release-worker.test.mjs platform/tests/excel-personal-device-runtime.test.mjs
cd platform
npx playwright test tests/browser/excel-personal-release.spec.mjs tests/browser/excel-personal-device-identity.spec.mjs
```

Release tests cover deterministic exports, all exported byte hashes, original-source refusal, complete dependency graph, overwrite refusal, secure origin/path checks, concurrent identity creation, review/checklist separation, corrupt identity retention, persisted page lifecycle, consent/editor changes during delayed F1/F2 reads, actual worker replacement, incomplete updates, old-document pins, all-family offline submission/checkpoint availability, backup verification and isolated recovery, and retained-v6 rollback. Existing controller recovery, standalone offline, platform shell and full CI suites remain required. Final CI evidence belongs to the PR's final commit.

There is no hosted database/configuration change, new account, enrollment, grant, cloud sync, additional service, dependency upgrade or publication in this phase. Manual PR merge and later publication approval are separate actions.
