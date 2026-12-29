# iPad checklist

**Status:** NOT TESTED on a physical iPad. **Version to test:** 1.26.0 or newer. **Time:** about 15 minutes.

Tests in Chromium and WebKit cover every screen at iPad sizes, but they are not an iPad. This list covers only what needs the real device: the on-screen keyboard, the Home Screen app, storage, sign-in and Files. Mark an item PASS only after doing it on the iPad.

**Keep your data safe.** Use the Web Studio icon you already have. Do not clear website data, reinstall the icon or switch to another address: each can hold its own separate copy of your work. Use a new project named `iPad test` for the steps that change code.

## 1. Get the new version (online)

1. Open Web Studio from its Home Screen icon and sign in if asked. You should land back in the app, not on the sign-in page.
2. Scroll to the bottom. The footer should say **Version 1.26.0** or newer. If not, open **Study offline → Updates and repair → Check for app updates**, download the pack, then choose **Reload app**.
3. In **Study offline**, wait for **Ready offline**. The two file numbers should match (122 / 122 for 1.26.0).

## 2. Keyboard and touch (online)

4. In **Projects & backup**, create a project named `iPad test`. Open **Practice**, tap in the editor and check that the page does not zoom in.
5. With the on-screen keyboard open, tap `<p>` in the key palette and type a word. The keyboard should stay up and the word should land between the tags. Try **close tag** and the ← → keys too.
6. Open **Practice sets → CSS → Colour the heading**. Tap **Check** before changing anything, read the feedback, fix it, then check again. It should pass.
7. Open **My Pages**, pick `index.html` and finish the **Order** step.
8. In a lesson, scroll from part 1 to part 3. The number at the top should follow you. Close and reopen the app: **Continue reading** should bring you back to the same part. In part 3, tap **Run and change it here** under the example. Change a word and tap **Run**: the result should appear in the box. Then select some text and highlight it. Then try **Scroll**, **Quiz** and the **Theme** switch. Tap **Listen**: you should hear the lesson from where you are, and tapping a sentence should read on from there.
9. Turn the iPad sideways, then try Split View. Nothing should be cut off or overlap.

## 3. Offline

10. Add a lesson note such as `iPad test`. Close Web Studio completely (swipe it away). Turn on Airplane Mode and check that Wi-Fi is off too.
11. Open it from the same icon. The lesson, note, project and practice results should be there, with no sign-in page.
12. In **Practice**, tap **Run preview**. In a practice set, tap **Check**. Both should work. Close and open the app once more, still offline.

## 4. Sync and backup (online again)

13. Turn Wi-Fi on and open **Account sync**. Wait for **Account · synced**.
14. Open Web Studio on a second device with the same account, choose **Load synced work** if offered, and look for the note, project and practice results.
15. In **Projects & backup**, export a study backup and find the file in the Files app.

If you also study in Safari, repeat steps 1 to 3 and 10 to 12 there. Safari and the Home Screen app keep separate downloads and sign-ins.

## Results

| Steps | Home Screen app | Safari | Notes |
| --- | --- | --- | --- |
| 1–3 New version, sign-in, Ready offline | NOT TESTED | NOT TESTED | |
| 4–5 No zoom; key palette keeps the keyboard up | NOT TESTED | NOT TESTED | |
| 6–7 Practice set and My Pages | NOT TESTED | NOT TESTED | |
| 8 Highlight, Listen, Scroll, Quiz, Theme | NOT TESTED | NOT TESTED | |
| 9 Sideways and Split View | NOT TESTED | NOT TESTED | |
| 10–12 Opens and works offline, twice | NOT TESTED | NOT TESTED | |
| 13–14 Sync to a second device | NOT TESTED | NOT TESTED | |
| 15 Backup saved to Files | NOT TESTED | NOT TESTED | |

Record the iPad model, iPadOS version and app version with the results. This repository is public: leave out account details, private notes and backup contents.

## Earlier records

This list was first written for v1.7.4 (Phase 5, November 2026) and was never completed on a device. The [Phase 7 report](PHASE7_VALIDATION.md) covers v1.7.1. How the sign-in page and the offline worker are tested together is in [Phase 4](PHASE4_HTTPS_GATE_WORKER.md).
