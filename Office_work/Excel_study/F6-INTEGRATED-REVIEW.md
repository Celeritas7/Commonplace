# Integrated Power Query review — F6A–F6E

**Scope:** standalone Section 7 development review and regression closure. No native Excel, physical iPad, account, hosted or production activation claim.

## Merged baseline

Reviewed main `e6d7e2695770586c5117ce2bb7bdd29b29dd9759`. F6E [PR #245](https://github.com/Celeritas7/Commonplace/pull/245) merged at `8f428cf00a3b532b9cb2d333a2c24c9ffe78ff12`. Final PR head `4c5329dcb79539aea4e91c3cc22ef3a20cc668b8` had 14 successful GitHub check runs. Direct log evidence:

- [Foundation](https://github.com/Celeritas7/Commonplace/actions/runs/46906051263/job/143548395923): 896/896 Node/PGlite tests; 374 browser tests; 15 guided, 27 independent assessment, 90 scenario and 121 workbook checks; 9 Deno tests.
- [Standalone offline](https://github.com/Celeritas7/Commonplace/actions/runs/46906051330/job/143548396559): F6A–F6E practice, CSV/XLSX, exact historical v1–v5 upgrades; 94 online and 94 cold-offline workbook downloads covering 90 pinned releases.
- [EA-4 disposable TLS](https://github.com/Celeritas7/Commonplace/actions/runs/46906051460/job/143548397265): protected actual 14-lesson practice and quiz, canonical downloads and F6E output. This is synthetic local authorization, not hosted Google/device acceptance.

## Review findings and bounded changes

1. The launcher Roadmap description, F6A Study and F6B Study still described released refresh/export as future work. Correct those three pages, link to the existing F6D/F6E workspace and make session boundaries explicit. The five learning units are not an arbitrary multi-source query editor. F6C teaches independent append/merge samples; F6D reuses the F6B shaped-register sample. No silent transfer of a draft or result across pages is promised. F6E works in the current F6D page session.
2. Add the integrated version-1 contract matrix for five contexts × two modes: 10 F6A, 30 F6B, 30 F6C, 10 F6D and 10 F6E canonical exercise grades (90 exercises). Compare the same imported bytes across the shared adapters, verify source preservation, row/column shape, text-code identity, null/zero handling and exact duplicate-key relationships. Verify the F6B shaped result equals the F6D original and independently check the revised fourth record and its amount. Invalid source/number and stale evidence cannot be graded as current; successful recovery preserves the original F6D grade. F6E export evidence is separate.
3. Freeze exact SHA-256 and byte lengths of ten canonical revised-sample XLSX snapshots in `platform/tests/fixtures/excel-query-output-release-v1.json`. This pins the reproducible samples, not arbitrary learner-created files. The existing 90 workbook release pins remain unchanged. The same browser download helper verifies the guided General office output byte pin in cold-offline and protected EA-4 TLS runs. The new matrix exercises all ten outputs. Existing package XML/ZIP regression tests remain required.
4. Preserve the exact original F6E v6 pack as a historical delta fixture from v5; add a distinct same-version/content-revision upgrade test, with an unchanged service worker, paused/corrupted transfer, last complete pack retention, old pinned open draft, unrelated cache/data preservation and cold reopen. Keep historical v1–v5 transition cases and existing synthetic update/restart cases.
5. New protected source review: update only the three changed asset descriptors and exact source/manifest pin; all other 64 included descriptors and eight exclusions remain unchanged. The existing compiler accepted the three corrected pages. No modification to the gateway, auth, roles, access guard, deployment configuration or shared curriculum core. Re-run existing EA-4 acceptance against the candidate.

No engine or rubric changes were necessary for this bounded review. The source smoke matrix executed all ten context/mode combinations against the released JS and generated the ten canonical SHA-256 pins. Node/Playwright/service-worker/disposable TLS tests authored or extended here still require fresh exact-head GitHub CI. No full new CI pass is asserted yet.

## Release contract

| Item | Prior F6E | Review candidate |
| --- | --- | --- |
| Sections / lesson pages | 7 / 14 | 7 / 14 |
| Manifest schema | 6 | 6 |
| Inventory | 75 | 75 |
| Bytes | 1,341,962 | 1,342,535 |
| Revision | `f7d205ba90c6026176e22ded905f1a293c3565b7465892f8be6caafaab7a4b34` | `25d30f50b34ead6d64dd5d5bf762cc9eb34d804bd6537375b8bebb3754698ef9` |
| Protected assets / excluded | 67 / 8 | 67 / 8 |
| Existing workbook releases | 90 | 90 (unchanged) |

Protected source pin: `de5d7c7cea78e0595846318d21a08550a91d37e5` (exact corrected guidance and manifest). New historical fixture reconstructs all original v6 assets against their exact hashes. No change to service-worker source, dependency closure, local storage, caches, notes or bookmarks. All learning records remain session-only where previously specified. R4 durability is still pending.

## Start A1–A4 / O4 only with actual device evidence

Use [F5D acceptance](F5D-ACCEPTANCE.md) for existing native workbook checks and [O4 device acceptance](O4-DEVICE-ACCEPTANCE.md) for the personal standalone Home Screen app. The protected online learner route is a separate online-only experience; do not expect it to install an offline pack. Reuse prior recorded evidence instead of repeating checks that passed on the same revision/device. All rows below are initially **NOT TESTED**. A supported desktop Excel version and a physical iPad are required to claim their respective results.

| ID | Actual task | Expected evidence | Result |
| --- | --- | --- | --- |
| PQ-N1 (A1) | General office guided F6A CSV: save/open using Data → From Text/CSV; inspect delimiter, first-row headers and explicitly preserve Code as text | 6 rows / 4 columns; 00101…00106, quoted description retained; document Excel version and import choices | NOT TESTED |
| PQ-N2 (A1) | General office guided F6B shaped-table CSV: trim Description/Group; remove wholly blank row; set types, filter first group, choose Code/Description/Amount | 6 real rows before filter; 3 rows after filter; missing amount distinct from numeric zero in the unfiltered result; capture native steps and any difference | NOT TESTED |
| PQ-N3 (A1/A2) | Download both F6C samples; reproduce append and left/inner merge with appropriate source pairs and text keys | Append 6 rows incl. repeated records and absent-field nulls; left 8 / inner 6 rows with duplicate matches. Capture actual native result; feature gaps/semantic differences reported separately | NOT TESTED |
| PQ-N4 (A1) | In browser F6D guided General office: create, replace with revised source and refresh; test missing-column and invalid-number samples; restore revised | 3→4 rows, failed refresh retains 4-row last success but blocks export; restored current result enables export. Native PQ refresh behavior, if reproduced, recorded separately | NOT TESTED |
| PQ-N5 (A1) | Open actual F6E guided General office XLSX in desktop Excel, inspect both sheets, create a table on Query result A1:C5, sum Amount, save a copy and reopen | Opens without repair; text codes 00101,00103,00105,00191; Amount 12.5, blank, 16.75,125.5; SUM=154.75; two worksheets; no live query connection. Re-export after a browser refresh, not workbook auto-refresh | NOT TESTED |
| PQ-N6 (A2) | Repeat relevant imports, combinations and exported file checks across trading, quotation, mechanical engineering and finance; independent semicolon mode | Exact context/delimiter, no inferred code conversion; report any feature or locale differences; keep original sample files unchanged | NOT TESTED |
| PQ-I1 (A3) | iPad native Excel: open the downloaded static F6E XLSX from Files, inspect codes and blanks, create table/sum if supported, save/reopen copy | Actual supported features and values; no assumption of desktop Power Query availability | NOT TESTED |
| PQ-I2 (A4/O4) | Actual personal Excel Study Home Screen icon: download/verify current full pack, reload saved lessons, turn network off, close/reopen same icon and follow Section 7; generate F6E output offline and open from Files | Record revision, Ready offline, cold reopen, controls/touch, source/error/recovery and local XLSX download; preserve existing icon, data and prior workbook files | NOT TESTED |
| PQ-I3 (O4) | Same-installation update from earlier verified pack if still offered, or reuse real O4 prior update evidence | No data clearing or reinstallation to force an update; if unavailable, record NOT TESTED | NOT TESTED |

Capture date/JST, device/OS/browser or Excel build, URL/launch context, actual pack revision, check ID, file name/hash where available, actual values and PASS/FAIL/NOT TESTED. A browser grade, automated ZIP validation or local TLS test cannot substitute for native open/save or physical offline evidence. No hosted learner enrollment/EA-5 acceptance here. A1–A4, O4, R4-1–R4-6 and G/H remain distinct next work.

**Manual merge gate:** all applicable checks on the exact final review head must pass before accepting integrated development closure.

## First review CI correction

On head `2a5973f7614594d28bcf7ce818ec806fb126f883`, the integrated Node matrix, offline inventory/browser/UI tests and all fourteen interactive lesson pages and 94 offline workbook downloads passed. The offline-learning suite then failed its strict request-failure assertion: `offline-entry.js` and `excel-offline.js` returned `net::ERR_ABORTED`. Five reused lesson helpers selected the returned homepage tab and immediately navigated away without waiting for the homepage document's load event. The tab controller can finish before these scripts. The correction waits for the returned homepage to load and, in the standalone offline run, for the actual offline API and Ready offline state before continuing. The protected online-only run waits for load without requiring a service worker. No failed-request exclusions or application changes; preserve all original assertions. Historical upgrade and sign-in steps were skipped by the first failing job and must run on the corrected candidate. Vercel separately reported a deployment rate limit; no subscription changes or bypass attempted.
