# O1 — Standalone Excel offline foundation

This is the actual Office_work/Excel_study application, not platform/learn/offline-preview.html.
It has its own installation identity (the distinct manifest start URL) and
narrowly scoped worker. The existing home layout and four tabs are unchanged.
No download starts automatically. [O2](O2-OFFLINE-CONTROLS.md) connects learner
controls to this API on the homepage.

## Pack boundary
All ten lesson pages, home, local curriculum scripts/styles, workbook generators
and the existing shared gate and local Supabase SDK are inventoried by bytes
and SHA-256. VBA, central assigned-lesson modules, G0, external websites, cloud
data and test/developer files are not downloaded. The workbook engines generate
XLSX files locally; their source bytes are unmodified.

The worker is adapted from Web Studio's verified-revision design. Downloads
are explicit, incomplete files are never promoted, existing complete manifests
and content-addressed bytes are preserved, and document revisions are pinned.
Only the Excel scope and listed shared static resources are served. No service
worker unregister, broad cache deletion, authentication change, database write,
record migration or cloud write queue is introduced. Shared gate behavior and
its existing static-site limitations are unchanged. Authentication and account
changes require connectivity; a cached pack is not a server authorization.
Old packs remain until a future explicitly reviewed cleanup policy.

## Foundation API (for O2 and automated tests)
The homepage loads offline-entry.js. window.ExcelOffline.status(progress),
download(progress), and pause() communicate with the exact scoped worker.
Status verifies saved bytes; no localStorage success flag is used. O1 supplied
the mechanism; O2 supplies the visible verified status and download controls.

## Maintenance
From the repository root run:
    python3 Office_work/Excel_study/tools/build-offline.py
    python3 Office_work/Excel_study/tools/build-offline.py --check
Commit the generated inventory whenever any listed app or shared asset changes.
CI checks the manifest and runs actual Chromium cold offline navigation, including
all ten pages, corruption/resume, isolation and local-storage sentinel retention.
This is not physical Safari/iPad acceptance or a complete O3 functional test.
O4 must verify saved sign-in behavior, safe updates and actual iPad startup.
Existing notes/bookmarks are not cleared; full durable learning records remain R4.
