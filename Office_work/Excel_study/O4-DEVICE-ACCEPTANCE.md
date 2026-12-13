# O4 — Excel Study on iPad and Home Screen

**Physical-device acceptance is pending.** Automated browser tests and a merged
PR do not establish that an iPad has retained the pack, its saved sign-in, or a
downloaded workbook. Record the results below on the device used for study.

## Start here

1. Use the approved HTTPS deployment's
   **`/Office_work/Excel_study/index.html`** page. The homepage must say
   **Excel Study**, show **Study offline**, and have **Learn / Practice /
   Workbooks / Roadmap** tabs. Record the actual origin and this path.
2. Use the same Excel Study Home Screen icon for sign-in, download, and every
   offline reopen. If an existing icon opens this exact application, keep using
   it. If one is needed, open the page in Safari, use **Share → Add to Home
   Screen**, turn on **Open as Web App** if shown, and name it **Excel Study**.
   Some iPadOS versions put the action under More or View More. Keep existing
   Commonplace icons and their data.
3. Open that icon while connected. If the app asks for sign-in, complete it
   inside this app using the already approved account. A signed-in Safari tab
   alone is not the sign-in baseline for the Home Screen app. If it is already
   correctly signed in, continue without signing out.
4. Finish any important session-only practice before closing or reloading it.
   The reading/checklist record below is persistent; worksheet drafts, guided
   practice progress, grades and attempt history retain their current page-session
   lifetime. Downloading materials is not a backup of learning records.
5. The homepage's **Use on iPad / Home Screen** help repeats the installation and
   preparation steps. After the first verified download, **Reload saved lessons**
   may be offered because the current page was opened before the pack was saved.
   Tap it when ready, then let **Check saved files** finish. This opens the saved
   page; it is not a request to download the pack again.

Safari and an installed web app must be checked independently. WebKit documents
that installation can copy cookies, while other local storage is not copied and
subsequent website data is not shared. The existing Commonplace gate keeps its
saved session in localStorage, so prepare and verify inside the actual study
icon. [WebKit: login cookies](https://webkit.org/blog/14787/webkit-features-in-safari-17-2/#web-apps)

Do not clear website data, unregister service workers, remove existing icons,
edit authentication storage, or reset reading progress to create a test case.
If a preparation step fails, record the message and stop that sequence.

## A. Prepare and reopen the actual application

Run in order. Use only the built-in fictional practice data.

| ID | Action | Expected result |
| --- | --- | --- |
| O4-D01 | Open the Excel Study icon online. Confirm the homepage and four tabs above. If sign-in was required, return to the icon after completing it. | The actual Excel Study homepage is usable in this app. A loop back to sign-in, a callback in Safari that leaves the app locked, or a blank screen is a failure to report. |
| O4-D02 | In **Study offline**, tap **Download for offline**, **Resume download**, or **Repair download**, whichever is offered. Keep this page open. During a transfer, attempt D03 before it finishes; then wait for verification. If it already says **Ready offline**, tap **Check saved files** instead. Use **Reload saved lessons** if offered, then wait for the check to finish. | The panel shows size, saved/remaining bytes and file count while checking/downloading, then **Ready offline** after verification. A transfer at 100% alone is not completion. An explicit reload opens the saved page and preserves existing reading/checklist data. |
| O4-D03 | If files are still transferring, tap **Pause download** once. Wait for **Download paused**, then use **Resume download**. | **Pausing…** settles; completed files are retained; resuming finishes at **Ready offline**. If the small pack finishes before Pause can be tapped, record **NOT TESTED — download finished too quickly**. Do not remove the pack to force this step. |
| O4-D04 | Open Section 1. In its **Study** view, read both **Cells and ranges** and **Your first formula: SUM** cards. In **Practice**, locate B3 and tick **Locate cell B3.** if it is not already checked. Record the visible reading progress and checklist state. Return to the Excel homepage. | Reading progress is **100%** and **Locate cell B3.** is checked. Existing checked items remain checked. This is the persistence baseline. |
| O4-D05 | Enable Airplane Mode and explicitly turn Wi-Fi off; ensure any cellular connection is off. Close Excel Study from the app switcher, then reopen the **same icon**. This is cold reopen **1 of 3**. | The homepage opens without a live sign-in or blank page. **Check saved files** reaches **Ready offline** while offline. A connection hint is expected. |
| O4-D06 | Still offline, open Section 1 → **Practice**. Confirm **General office** is the applied work context; if needed, choose it and tap **Apply example (reset worksheet)**. Set B3 to **10**, select B5, enter **`=SUM(B2:B4)`** and tap **Apply formula**. | B2 is **12**, B3 is **10**, B4 is **5**, and B5 is **27**. The controls respond with the on-screen keyboard open. This is a fictional worksheet calculation, not a saved assessment score. |
| O4-D07 | Open Section 1 → **Workbooks** and tap **Download practice workbook (.xlsx)** once. Use the device's download/share interface to save the file in **Files**, preferably **On My iPad** for this test. | A non-empty `.xlsx` file is available locally while still offline. Record the filename and destination. An app message saying the workbook was prepared is insufficient without the actual file. Native Excel opening/editing validation remains separate. |
| O4-D08 | Return through **Back to Excel workbooks**. Check the homepage's four tabs in portrait and landscape. Open another lesson, then return to Excel Study. | Controls and content remain readable, the on-screen keyboard does not prevent completing D06, and return links reach the correct homepage tab. Use Excel's internal links for this check. |
| O4-D09 | Still offline, close the app from the switcher and reopen the same icon. This is cold reopen **2 of 3**. Revisit Section 1 → **Study** and **Practice**. | Reading progress remains **100%** and **Locate cell B3.** is still checked. New session-only worksheet values or grades may have reset; that is the current documented behavior. |
| O4-D10 | Close and reopen the same icon once more while offline: cold reopen **3 of 3**. Open a lesson, return home, then reconnect and tap **Check saved files**. | The third offline launch works. Reconnection does not force a reload or remove the recorded reading/checklist state. The saved pack remains verified, or an actual newer release is reported separately as an available update. |

### Download or sign-in failure

If the app cannot create or save the `.xlsx` file, record whether it opened a
preview, a browser tab, a share sheet, a download prompt, or nothing. Keep any
error text. A browser download event in CI cannot decide this iPad result.

If offline startup shows sign-in, reconnect and return to the same icon. Report
the exact point at which it became locked. Do not delete the installation or
copy session values between Safari and the installed app. Signing out is not a
routine step in this checklist.

## B. Safe update on the same installation

U01–U03 require an already verified older pack and a genuinely newer pack
on the **same origin and application path**. U04 requires a waiting app-worker
update and can be exercised even if the material pack is unchanged. A different preview deployment
address creates a different storage context and does not test an update of the
saved installation. If no later release is available, record **NOT TESTED — no
newer release available**. Do not invent an update by modifying files or clearing
storage.

Before beginning, finish session-only work and record the D04 reading/checklist
baseline. Keep any still-open older lesson available until U03 if the device's
window setup permits it.

The page can report two separate updates. **Update available** concerns the
downloaded lessons; **Reload to use update** opens an already verified pack.
The notice **An app update is ready** concerns the background app worker. Follow
that notice only after finishing practice and any download: close all Excel
Study windows in this installation, then reopen the same icon. Reloading one
page while another Excel window remains open need not apply that worker update.
Neither notice asks you to delete the icon or clear its data.

| ID | Action | Expected result |
| --- | --- | --- |
| O4-U01 | While connected, open the same installed homepage and tap **Check saved files** after a later release is deployed. | **Update available** distinguishes the new download from the saved version that remains ready offline. No automatic reload or full-pack download starts merely because connectivity returned. |
| O4-U02 | Start the offered **Download update** or **Resume update**. If the transfer is still in progress, pause it or disconnect. After it settles, go offline, close/reopen the app and open a previously saved lesson. Reconnect and resume. | The prior verified pack remains usable during an incomplete update. The app does not claim the new pack is ready before verification. Resuming completes without clearing existing study data. If completion was too fast to interrupt, report that part **NOT TESTED**. |
| O4-U03 | Once the updated pack is verified, inspect any older lesson still open. Then use **Reload to use update** when offered, or open a fresh homepage if that page is already current. Recheck D04 and cold-reopen once offline. | The open lesson was not forcibly reloaded. Explicit reload or a fresh navigation uses the verified pack. Reading/checklist state remains intact, and offline startup still works. Record a known visible change or the release/revision evidence supplied for this update. |
| O4-U04 | If **An app update is ready** is shown, finish practice and any download. Close all Excel Study windows in this installation and reopen the same icon. Check saved files, verify D04, then repeat one offline cold reopen. | The waiting update is applied after the old windows close. Saved lessons and reading/checklist data remain available. The notice for that waiting update clears, and offline startup works. If no app-worker update was offered, record **NOT TESTED — no app update offered**. A worker-only update may leave the material pack unchanged. |

An older lesson's precise dependency revision is checked by the automated update
tests. A physical check should report its observed behavior, not infer hidden
revision equality from appearance alone. An update check remains pending if no
real transition was exercised.

## Result record

Copy this small record when reporting results. Record **PASS**, **FAIL**, or
**NOT TESTED** for each ID; do not count an unexercised step as passed.

```text
Device / iPadOS:
Test date and time (JST):
Origin + /Office_work/Excel_study/index.html:
Deployment/commit or supplied release identifier:
Entry: existing Excel Study Home Screen icon / new icon / Safari tab
Sign-in: already saved / completed in this icon / failed
Ready offline before network off:
O4-D01:
O4-D02:
O4-D03:
O4-D04:
O4-D05 (cold reopen 1):
O4-D06 (B5 = 27):
O4-D07 (filename + Files destination):
O4-D08:
O4-D09 (cold reopen 2 + saved checklist):
O4-D10 (cold reopen 3 + reconnect):
O4-U01:
O4-U02:
O4-U03:
O4-U04:
Failure message or cropped screenshot:
```

Omit email addresses, session values, OAuth query/hash parameters, and unrelated
personal data from the report. The result establishes behavior on this tested
device and installation. It does not establish indefinite storage retention:
WebKit documents storage pressure and eviction conditions, which is why the app
rechecks saved bytes before reporting readiness. [WebKit: storage policy](https://webkit.org/blog/14403/updates-to-storage-policy/)

## Platform references

- [Apple: turn a website into an app in Safari on iPad](https://support.apple.com/guide/ipad/ipad8f1f7a29/ipados)
- [WebKit: Safari 17.2 web-app storage and copied login cookies](https://webkit.org/blog/14787/webkit-features-in-safari-17-2/#web-apps)
- [WebKit: storage quotas, eviction and persistent mode](https://webkit.org/blog/14403/updates-to-storage-policy/)

These references explain platform behavior. The checklist's UI labels and
expected worksheet values come from the current standalone application and
its O3 acceptance coverage.
