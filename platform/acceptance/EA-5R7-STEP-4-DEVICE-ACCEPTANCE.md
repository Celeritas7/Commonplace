# EA-5R7 Step 4 — physical-device acceptance checklist

To be run by the owner on real devices. Nothing here is automated, and this
checklist does not authorize any installation or deployment.

## Review host: GitHub Pages static test page

Chosen by the owner on 12 December 2026. After an approved merge to main,
Pages serves a static copy of the reviewed saved-study page at
`https://celeritas7.github.io/Commonplace/step4-device-review/`, with a
controls page at `…/step4-device-review/controls.html`.

- **Synthetic only.** A small test server inside the browser's service worker
  stands in for the gateway. It uses a published synthetic signing key, two
  fictional learners and a fixture lesson. It never contacts Commonplace
  accounts, the database, Supabase or Vercel.
- **What it covers:** download, offline open after restart, worksheet saves,
  resume, sync, conflicts (the controls page can simulate a save from another
  device), Get server copy, Keep device/server copy, export, learner switch and
  storage persistence on each device and browser.
- **What it does not cover:** real sign-in, real permission expiry, and real
  database synchronization. Those are qualified by the disposable database
  and browser suites in CI, and again in Phase 5 final acceptance.
- Regenerate with `node platform/tools/build-step4-device-review.mjs`; a test
  fails if the committed files are stale.

## Devices

- Windows: current Edge and Chrome.
- Android: current Chrome, in the browser and installed to the home screen.
- iPad: current Safari, in the browser and added to the Home Screen.

## Steps (repeat on each device; record pass/fail and browser version)

1. Open the review page online. Press Study offline and download the
   assigned pack. Status shows "Ready offline".
2. Turn on airplane mode. Close and reopen the browser or Home Screen app.
   Open saved study; the lesson loads with no network.
3. In an original worksheet, save twice with different formulas. The count
   shows 2 pending. Answer an original quiz; the score shows as pending.
4. Add an authored reading or quiz response; the additional count increases.
5. Force-close the app, reopen offline and resume. The latest worksheet comes
   back exactly.
6. Reconnect and sync both sections. Pending counts go to zero.
7. Conflict: after one synced save, open the controls page and press
   Simulate an online save from another device. Back in saved study, save
   offline, reconnect and sync. One conflict appears.
8. Press Get server copy, then Keep device copy and sync: the device formula
   becomes the next revision online. Repeat step 7 and choose Keep server copy
   instead: offline resume shows the server formula.
9. Export retained original learning. The file opens and contains the resolved
   rows and no ticket or proof.
10. On the controls page press Switch test learner, then Check permission and
    updates. None of the first learner's rows or conflicts are visible.
11. (Real permission expiry is out of scope for the static page; covered in
    Phase 5.) Instead, lock saved study and confirm it refuses to open until
    Check permission and updates succeeds online. No pending row is lost.
12. Storage: note the pack size and confirm the device did not evict data
    after a day (especially iPad Safari).

Record results in this file under a dated heading per device.
