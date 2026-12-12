# EA-5R7 Step 4 — physical-device acceptance checklist

To be run by the owner on real devices. Nothing here is automated, and this
checklist does not authorize any installation or deployment.

## Prerequisite (owner decision)

The review build must be served from a reachable HTTPS origin with the review
flags `originalSync`, `supplementalSync` and `originalRecovery` enabled, using
disposable accounts and data only. Choosing and approving that host is a
separate decision. Production stays untouched.

## Devices

- Windows: current Edge and Chrome.
- Android: current Chrome, in the browser and installed to the home screen.
- iPad: current Safari, in the browser and added to the Home Screen.

## Steps (repeat on each device; record pass/fail and browser version)

1. Sign in with the approved learner account. Open Saved Excel Study and
   download the assigned pack. Status shows "Ready offline".
2. Turn on airplane mode. Close and reopen the browser or Home Screen app.
   Open saved study; the lesson loads with no network.
3. In an original worksheet, save twice with different formulas. The count
   shows 2 pending. Answer an original quiz; the score shows as pending.
4. Add an authored reading or quiz response; the additional count increases.
5. Force-close the app, reopen offline and resume. The latest worksheet comes
   back exactly.
6. Reconnect and sync both sections. Pending counts go to zero; Learner
   Performance online shows the quiz score and the authored event.
7. Conflict: on a second device (or online), save the same worksheet. Back on
   the first device, save offline, reconnect and sync. One conflict appears.
8. Press Get server copy, then Keep device copy and sync: the device formula
   becomes the next revision online. Repeat step 7 and choose Keep server copy
   instead: offline resume shows the server formula.
9. Export retained original learning. The file opens and contains the resolved
   rows and no ticket or proof.
10. Lock saved study, sign in as a second approved learner on the same device.
    None of the first learner's rows or conflicts are visible.
11. Leave the device offline past the permission expiry. Saved study refuses
    to open; reconnecting and checking permission restores access. No pending
    row is lost.
12. Storage: note the pack size and confirm the device did not evict data
    after a day (especially iPad Safari).

Record results in this file under a dated heading per device.
