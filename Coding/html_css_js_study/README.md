# Web Studio · Commonplace (v1.27.0)

Web Studio adds an integrated learning book and real HTML/CSS/JavaScript practice to the existing course tracker. Open the [hosted app](https://celeritas7.github.io/Commonplace/Coding/html_css_js_study/index.html) through HTTPS; localhost is for development.

**1.27.0** opens each visit on **Home**: continue at your saved place, see what is due for review, and see how much you have read. **All lessons** is now a short list with search and parts that fold, and its bar counts the lessons you have read. Reloading keeps the screen you are on. Saved study data is unchanged. See [Home and the lesson list](#home-and-the-lesson-list).

**1.26.0** adds **Putting it together**, **Going online** and **Your own REST API**: 24 of 30 chapters. The practice pages use small stand-ins for the server, the database and the host. The model answers were also run with the real Express 5.3.0, EJS 7.0.2 and Mongoose 9.13.7, with the same results. Nothing was put online. On a phone, the answers of **Match it** now sit below a long phrase instead of being squeezed beside it. Parts read on a slow phone in Safari now count from the moment you jump to them; before, some were missed.

**1.25.0** adds **Listen**, which reads a lesson aloud, and shows bookmarks made by selecting text in **Saved**, as in the Python lessons. See [Listen](#listen) and [Reading tools](#reading-tools).

**1.24.0** puts the **whole lesson on one page**, like the Python lessons: eight numbered sections and the final check, progress in the top bar, and one labelled toolbar on every screen size. Bookmarks, saved sentences, parts read and saved places from earlier versions are kept. See [Reading a lesson](#reading-a-lesson).

**1.23.0** adds **Run boxes**: under the worked examples in part 3 of all 21 lessons, **Run and change it here** opens the example in a small editor and shows its result in the lesson. See [Run boxes](#run-boxes).

**1.22.0** adds **SQL**, **MongoDB** and **Mongoose**: 21 of 30 chapters. The practice pages use small stand-ins for the databases. The model answers were also run with the real SQLite 3.53.1, MongoDB 8.0.40 and Mongoose 9.13.6, with the same results.

**1.21.0** adds **Express**, **APIs** and **EJS templates**: 18 of 30 chapters. The practice pages use small stand-ins for Express, `fetch` and EJS. The model answers were also run with the real Express 5.3.0, Node's `fetch` and EJS 7.0.2, with the same results.

**1.20.0** adds **Command line**, **Git and GitHub** and **Node.js**: 15 of 30 chapters. A fourth lesson tab, **Back end**, holds them (`track: 'server'` on the lesson). A web page cannot run these tools, so each practice page has a small pretend one, and the lesson says so. The model answers were also run in a real shell, Git and Node, with the same result.

**1.19.0** adds **Web design**, **Keys and callbacks** and **jQuery**: 12 of 30 chapters. The HTML, CSS and JavaScript parts of the book are complete. The preview runs the real jQuery 3.8.0 (`vendor/jquery.min.js`, from the npm package, MIT licence in `vendor/JQUERY-LICENSE`) for any code that uses `$( )`, online or offline.

**1.18.0** adds **Bootstrap grid**, **Cards and priority** and **Decisions and loops**: 9 of 30 chapters. Lessons about screen size (`widths`) show the result at Phone (360px) or Laptop (900px) width, scaled to fit, and their checks run at both. The preview has no network, so the Bootstrap lessons use a short, labelled practice copy of the class names in `style.css`.

**1.17.0** adds the first three later lessons: **Tables and forms**, **Boxes and position** and **Variables and functions**. That made 6 of the 30 chapters. A language can hold several lessons, listed under the language buttons. Each later lesson has its own practice page: opening it keeps the code you had and brings it back with its lesson (`work` in the study record). Tested by `tests/lessons-browser.cjs`.

**1.16.1** is the iPad check: full-size tap targets and 16px editor text on every screen, tested by `tests/ipad-browser.cjs`, plus corrected documents.

**1.16.0** adds **practice sets** (six graded exercises per section), a **key palette** for touch keyboards, and **My Pages**, which rebuilds a page you made yourself.

**1.15.0** fixes the phone layout: lesson text starts on the first screen, one **bottom toolbar** replaces the floating buttons, **Check exercise** sits beside **Run preview** with its result above the editor, and **My learning** opens the Mistake Bank. See [On phones](#on-phones).

**1.14.0** added the **book shelf** to See all lessons: all 30 planned chapters by part, marked planned, not started, started or read. New lessons follow the [lesson template](docs/LESSON_TEMPLATE.md), checked by `tools/check-lessons.cjs`. The plan is in `studio-book-plan.js`; three chapters are written so far.

**1.13.0** added review: a **Today** card under Continue learning, and a **Mistake Bank** that now collects missed check questions and drills as well as exercises, with **spaced review** sessions. See [Review and the Mistake Bank](#review-and-the-mistake-bank).

**1.12.0** added practice inside lessons: a **Match it** exercise in part 2, **Drills** in Quick recap (fill the blank, then spot the bug, for three ideas per lesson), and a gentle reminder to take the check before moving to the next lesson. See [Practice inside lessons](#practice-inside-lessons).

**1.11.0** added the Python lessons' reading tools: **⚑ saved sentences** with a Saved list, **parts read** in the sidebar, a **Theme** switch (Auto, Light, Dark) with a full dark palette, and **Reader** mode. Lesson text now keeps a comfortable line length. See [Reading tools](#reading-tools).

**1.10.0** turned on the shared Commonplace reading layers inside lessons, as on the Python lessons: **🧠 Quiz**, **▶ Scroll** and the study layer's **highlights, bookmarks and reading position**. See [Quiz, auto-scroll and highlights](#quiz-auto-scroll-and-highlights).

**1.9.0** is a visual redesign: a branded header, one segmented Learn / Practice / Projects / My learning bar with a quiet save pill, language cards for HTML/CSS/JavaScript, larger type (no labels under 12px), dark code blocks and editor, and a browser-window preview. Behaviour and saved data are unchanged.

The three-lesson sample app includes checked exercises, projects and backups, account sync, and verified offline downloads. **UX-1** introduces one primary Learn / Practice / Projects / My learning navigation bar, a Continue learning card reflecting the saved chapter/part, and the contextual HTML/CSS/JavaScript selector inside Learn. **More** separates the original 453-entry linked course index from the three integrated offline lessons. **Phase 5 physical iPad acceptance is pending**: follow the [15-minute iPad checklist](docs/PHASE5_IPAD_ACCEPTANCE.md). The older [Phase 7 validation report](docs/PHASE7_VALIDATION.md) preserves the historical v1.7.1 checkpoint. The full learning book remains deferred.

## Start learning

1. Read the HTML chapter's eight parts, including prediction, common mistakes and a practice challenge.
2. Select **Open practice**. The relevant file opens with its key expression selected. All three files belong to the active project; your edits carry across chapters.
3. Use **Check exercise** for expected/observed feedback, or **Run preview** to inspect the page yourself. Hints and a possible solution are available. Select **Return to lesson** to continue reading.
4. Finish the single five-question check (4/5 to pass), test your practice change and mark the lesson read. The reading mark is independent of quiz/practice results.

Select **See all lessons** on Home or in the lesson header for every lesson with its saved place, check and exercise result. Source notes are collapsed inside each chapter.

The integrated curriculum currently has **three source-aligned sample chapters with original explanations and exercises**: HTML elements, CSS spacing and JavaScript events. Selected HTML/CSS material has been reviewed against the Drive study books; the JavaScript bridge follows the course outline with browser APIs checked against MDN. See [sample sources and scope](docs/SAMPLE_LESSONS.md). The full learning book is deferred. It does not reproduce the full paid course. **Course index** retains all 35 sections and 453 original entries, their existing Drive/Udemy links, notes and stars. IDs are frozen in `tests/legacy-id-map.json`.

## Home and the lesson list

**Home** (`studio-home.js`) is the first screen of a visit. **Continue** opens the current lesson at its saved place; once that lesson is marked read, it offers the next one you have not read. **Today** shows what is due for review. **Your progress** counts lessons read, parts read and checks passed, with one row per part of the book; a row opens the list at that part.

**All lessons** (`studio-shelf.js`) has one row per lesson. Search looks at lesson names first, then at the lesson text, and says which part mentions the word. Planned lessons appear after **Show planned lessons**.

Reloading stays on the same screen for as long as the browser tab lives; a link into the course index opens the course index. Home is never written into the study record. Tested by `tests/shelf-browser.cjs`.

## Reading tools

The toolbar under each lesson title holds the reading tools. All of them save with your study: on this device, in account sync and in the scoped study backup.

- **⚑ Saved sentences:** tap any sentence in a lesson part and choose **⚑ Bookmark sentence**. Tap it again to remove it. **⚑ Saved** lists saved sentences from every lesson: select one to return to its part, ✕ to remove it, or **Copy all**. While ▶ Scroll is running, a tap pauses it instead. Or select any text and pick a 🔖 colour, as in the Python lessons; **🔖 Colour** beside the tapped sentence does the same for all of it. **Saved** lists these too, with their lesson and part. The shared study layer keeps them (`cpx.resume`), so they are not in the Web Studio backup; tap the coloured line to recolour or remove one. **Bookmark** next to it still bookmarks the whole part.
- **Parts read:** a part counts as read once about 55% of it has been on screen, for at least two seconds. The line in the top bar and the sidebar show how many of the 8 parts you have read and ticks them in the contents. This is separate from **Mark lesson read**.
- **Theme:** Auto follows the device; Light and Dark override it. The shared Quiz, Scroll and highlight controls keep their own light style, and the browser result in Practice stays a white page, as a browser would show it.
- **Reader:** hides the sidebar, lesson picker and sources, and centres one narrower column.
- **A−/A+** change the reading text size, as before.

`studio-reader.js` holds these tools; `tests/reader-browser.cjs` checks them in a real browser.

## On phones

Below 820px wide (phones, and an iPad held upright up to that width) and on phones held sideways:

- **Toolbar** at the bottom while a lesson is open: **Bookmark** (this part), **Saved**, **Quiz**, **Scroll** and **More**. More adds text size, theme, Reader and reading pace, and brings back the 🔖 ★ ☰ study buttons above the bar.
- **Shorter header:** choosing a lesson happens on Home and All lessons, so a lesson starts with one line and its title.
- **Lesson sources** are at the end of the lesson, at every size.

`studio-phone.js` builds the toolbar. Its buttons press the existing controls, so nothing is saved twice; `tests/phone-browser.cjs` checks it in a real browser.

## Run boxes

Part 3 of every lesson has a **Run and change it here** button under its examples (42 in all). It opens the example in a small editor inside the lesson; **Run** shows the page, or what `console.log` says.

- The code runs in the same closed-off preview as Practice: no network, and endless loops are stopped. Terminal, Git, Node, Express, database and template examples use the lesson's own stand-ins.
- Changed code is kept **on this device only** (`commonplace_web_studio_runs`). It is not part of the study record, the practice project, sync or backups. **Reset** brings the example back, and can be undone.
- Only one box runs at a time. Leaving the lesson part stops it.

`studio-run.js` holds the list of boxes and runs them; `tests/run-browser.cjs` runs every box. A new lesson needs an entry in both: the test fails without one.

## Practice inside lessons

- **Match it** (part 2, The mental model): pair each piece of code with what it is. Wrong picks are crossed out; it is practice only and saves nothing.
- **Drills** (part 8, Quick recap): three ideas per lesson, two drills each. **Fill the blank** — tap a blank, then tap a chip to fill it, and **Check**. **Spot the bug** — pick the one right explanation. Drill 2 opens once drill 1 is answered, and the next idea once both are. **Skip ahead** opens them all. Each drill saves 1 if you got it right first time, ½ if it took another try, and a count of wrong answers. Drill results are part of your study: saved on this device, in account sync (each drill keeps its better result) and in the scoped study backup.
- **Before the next lesson:** **Next lesson** first offers the 5-question check if you have not passed it (4/5). **Go on anyway** always works.

The predict-the-output part, the 5-question check and the lesson quiz banks (1.10.0) already cover recall questions, so there are no separate recall cards. `studio-drills-data.js` holds the drills; `studio-drills.js` runs them; `tests/drills-browser.cjs` checks them in a real browser.

## Review and the Mistake Bank

- **Today** (on Home): how many items are due for review and how many exercises wait for a retry, with **Review now** and **Mistake Bank**. When nothing is due it says when the next review is; with nothing to review it stays hidden.
- **Mistake Bank** (from Today, **My learning**, or **Mistake Bank** in Practice) lists everything that went wrong: **check questions you missed** (wrong answers in a submitted 5-question check), **drills that needed another try**, and, as before, **exercises to retry**. Each item shows when it is next due; **Practise** reviews one item now.
- **Spaced review:** **Start review** goes through the items due today, one card at a time, using the same question or drill. Only the first answer to a card counts. A right answer moves the item up a box, so it comes back after 1, 3, 7, 14, then 30 days; after five right answers in a row it is **learned**. A wrong answer brings it back tomorrow. **Stop review** leaves the rest for later.

The schedule (`review` in the study record) saves on this device, in account sync and in the scoped study backup; when copies differ, each item keeps its most recent review. Exercise mistakes keep their own rule: a passing check resolves them. `studio-review.js` runs this; `tests/review-browser.cjs` checks it in a real browser.

## Reading a lesson

All eight parts are on one page as numbered sections, followed by **Before you go**. The top bar shows how much of the lesson you have read and the part on screen (`3 / 8`); tap it to open the contents.

Your saved place moves after about a second on a part. It does not move when you only look at the top of the lesson, the tabs or the sources, so **Continue reading** still goes to where you left off. **Bookmark** marks the part on screen. The saved record is the same as before (`part` 0–8), so older copies of the app can read it.

The toolbar has the same buttons everywhere: a bar at the bottom of a phone, with the less used ones under **More**, and a pill at the bottom right of a wide screen (`studio-phone.js`). Tested by `tests/reader-browser.cjs` and `tests/phone-browser.cjs`.

## Listen

**🔊 Listen** in the toolbar reads the open lesson aloud with the device's own voice, from the part on screen. It works offline once the device has an English voice. The sentence being read is highlighted. ⏮ and ⏭ move by a sentence, `1×` changes the speed, and tapping a sentence reads on from there. Speed and voice are kept on this device and shared with the Python and SQL lessons.

Code examples, Run boxes, drills and questions are skipped, and tags in the text are said as words (`</p>` is "closing p tag"). Listen and Scroll both move the page, so starting one stops the other. Opening another lesson or leaving it stops Listen. A device with no speech support has no Listen button. The code is `studio-listen.js`, tested by `tests/listen-browser.cjs` with a stand-in voice.

## Quiz, auto-scroll and highlights

While you read a lesson, three shared Commonplace tools sit at the bottom of the screen. They are hidden in Practice, Projects, My learning and the offline panel. Course index keeps the shared marks it always had, without the quiz or auto-scroll.

- **🧠 Quiz** asks about the open lesson: multiple choice, fill in the blanks and match the pairs, with an optional Stress mode. Questions written for each lesson come first (`quiz/web-html.js`, `quiz/web-css.js`, `quiz/web-js.js`); the rest are generated from the lesson on screen. Switching lesson switches the questions. Each lesson keeps its own best score. Results and misses stay in the quiz layer's own storage (`cpq:best:…`, `cpq:bank`). They are not Web Studio records: they never change the 5-question check, the reading mark or the Mistake Bank, and they are not in account sync or the scoped study backup.
- **▶ Scroll** scrolls at a steady reading pace and runs through the whole lesson and stops at Before you go. Opening another lesson, or leaving the lesson, ends the run. Tap the page to pause.
- **Highlights, bookmarks and reading position** (🔖 and ☰) work on the lesson text. A highlight shows whenever its lesson is open. They are stored in the shared `cpx.*` records. When you are signed in, highlights, notes and reading bookmarks are also copied to your account by the shared study layer (`_lib/study-sync.js`), separately from Web Studio's own account sync.

`studio-layers.js` connects the app to these layers. Check new questions with `node tests/quiz-bank-lint.cjs` and refresh the review list with `node scripts/quiz-banks-index.cjs` (both from the repository root). `tests/layers-browser.cjs` checks the layers in a real browser.

## Exercises and feedback

Each sample has one checked exercise: build an HTML reading card, set CSS spacing and corners, or make a JavaScript counter increase by two. Checks inspect the rendered DOM, computed styles and real button clicks. Run preview alone and the visual-review checkbox do not award automatic passes.

Failed checks enter **Mistake Bank**; a later passing check resolves them. **Attempt history** keeps the latest 20 submissions per exercise with code and feedback. Loading starter code or restoring an attempt asks before replacing the shared project. Hints and solution viewing are recorded as help. See [exercise scope and limits](docs/EXERCISES.md).

## More practice

**Practice** has three modes: Study project, Practice sets and My Pages. The last two keep their own code and never change a project.

- **Practice sets** (`studio-sets.js`, `studio-sets-data.js`): 18 exercises, six each for HTML, CSS and JavaScript, in three levels. Checks are written as data and run on the real page by `studio-preview.js`, so a different correct answer passes too. A pass is kept even if a later check fails. Using a hint or the solution makes it "passed with help". An exercise that failed and has never passed is listed in the Mistake Bank.
- **Key palette** (`studio-keys.js`): keys for the open file's language above every code editor except Projects. On by default on touch screens; the **Keys** button's choice is remembered on that device only (`commonplace_web_studio_keys`) and is not synced or backed up.
- **My Pages** (`studio-pages.js`): pick a file from one of your projects, then put its lines in order, fill the gaps, and write it from blank. Comparing ignores spaces and blank lines. Results belong to one version of the file: editing it starts the steps again and keeps your draft.

To add an exercise, add an entry to `studio-sets-data.js` with a new id, then run `tests/sets-browser.cjs`: it proves that the solution passes and the starting code does not. Results are saved as `sets` and `pages` in the Web Studio record, with backup and account sync. If two devices change the same code before syncing, the most recent version is kept and sync says so.

## Projects and portable websites

Open **Projects & backup** from Practice or My notes. Your existing working page becomes **Study project**. Create from the Study card, Blank page or Personal card template, duplicate, rename and switch between up to 20 local projects. Switching keeps the previous code; lesson and exercise records stay with the learning book.

**Add local image** embeds a PNG/JPEG/GIF/WebP of at most 64 KiB into `index.html`. Each code file remains limited to 150,000 characters. **Export website** downloads one standalone HTML file containing the three source files and embedded images, without learning records or credentials. External and relative dependencies are not fetched. See [projects, backups and recovery](docs/PROJECTS_AND_BACKUP.md).

## Saving and backups

- Code, lesson notes, bookmarks, quiz answers, reading marks and exercise history save locally under `commonplace_web_studio_v1`. These records, named projects and the original course tracker also participate in [account sync](docs/CLOUD_SYNC.md) through the existing Commonplace sign-in. Offline edits stay local until this app is open, connected and signed in; check **Account sync** for success or errors. Incoming work waits for **Load synced work** before replacing the open workspace.
- The original tracker keeps `commonplace_wdb_v1`. Shared annotation keys and the page URL remain intact. The original tracker DOM precedes the new book to retain text-occurrence anchor ordering.
- Save errors and conflicting edits from another tab appear visibly. Corrupt/unsupported data is never replaced automatically. Keep the tab open and export a backup when saving fails.
- **My notes → Export study backup** includes only this section's new and old raw records plus the current unsaved drafts. It excludes authentication/session data and other sections. A scoped export is also available beneath Course index. The shared all-storage backup menu is hidden here.
- **Projects & backup → Choose a study backup** validates a scoped JSON file and previews **Merge** or **Replace**. Merge keeps local code and retains conflicting imported projects as separate copies; it appends distinct notes and combines bookmarks. Replace asks for confirmation. Missing records remain unchanged.
- Import retains the previous saved records before writing, checks both writes, and rolls back a failed import. **Download before-import backup** retains the most recent pre-import copy. If rollback cannot finish, **Recover previous data** or explicitly **Keep current saved data** resolves it. Do not clear website data.
- Shared highlights/annotations remain untouched on this device, but are outside this scoped backup; use their existing Commonplace controls in Course index to transfer them.
- Restoring starter code asks first and affects only the three project files. Lesson notes and study progress remain.

The folder bar links directly to **Commonplace** and **Coding**, including when this section is opened from an installed app without browser history. **Course** has a top **Back to Web Studio** button. Parent links save the current study state before leaving; a failed save lets you cancel departure.

On phones, the primary navigation has Home, four study destinations and a More menu. Lessons are chosen on Home and All lessons. Continue learning uses the existing saved chapter and part without creating or resetting progress. The contents summary shows the part on screen, and choosing a part brings its heading into view. Opening Practice does not automatically open the on-screen keyboard. Portrait layouts use Code/Browser result switching. Landscape iPad and desktop place the editor beside the result. Wide desktop adds **All three editors**.

## Execution limits

The workspace executes real HTML/CSS/DOM JavaScript in an iframe with `allow-scripts` and without `allow-same-origin`. The preview cannot read parent study or login storage. Put JavaScript in `script.js`; embedded HTML scripts/handlers, external assets/services, imports and dynamic eval/Function execution are blocked. Console messages and errors appear in the workspace.

The bundled Acorn parser adds checks to loops/functions. Ordinary infinite loops and recursion stop with an execution error. Stop/re-run replaces the result. Extremely expensive native browser operations cannot be guaranteed preemptible: this is a learning workspace, not a hostile-code execution service.

## Startup recovery (v1.7.3)

The main lesson/editor startup now has a separate watchdog from **Study offline** download verification. A healthy initialization explicitly acknowledges rendered learning content and editor/preview controls. If a required script is missing, the app throws before initialization, or the startup stalls, a self-contained recovery panel provides Retry, Repair offline setup and the offline launcher even when `studio.js` is unavailable. It keeps the existing Commonplace sign-in gate in front of recovery and never displays raw exceptions, tokens, URLs or local study contents. No local records or caches are cleared.

The recovery panel does not prove offline iPad acceptance. It only appears after the HTML shell itself has loaded. See [offline startup recovery](docs/OFFLINE_STUDY.md#if-the-study-interface-does-not-start) and run `tests/startup.cjs` plus `tests/startup-browser.cjs` alongside the existing workflow.

## Safe offline updates (v1.7.4)

**Study offline** now distinguishes the verified previous complete pack from an incomplete newer download. It shows the saved revision and the pending update revision rather than calling both "not ready." A previously saved pack is offered only after its bytes pass verification again; missing or corrupted files are never described as available. Existing code, notes, bookmarks, session and sync records are untouched.

The **Check for app updates** action refreshes the worker and verifies the pack. **Reload app** is blocked if the replacement pack is missing or incomplete; after the new pack verifies, it saves current work and checks again before reloading. Already-open pages continue using their earlier complete revision until a deliberate reload. See [safe update procedure](docs/OFFLINE_STUDY.md#updates-and-repair). A verified download still does not prove a physical iPad cold reopen; that remains a device acceptance step.

## Offline and updates

**Study offline** explicitly downloads the lessons, exercises, editor/preview, fonts, icons and supporting scripts. The panel shows total bytes, remaining bytes, progress and useful errors. Completed, unchanged files are reused after an interrupted download or update. **Ready offline** appears only after required saved files pass byte-length and SHA-256 checks. Worker installation does not download the larger study pack.

Choose **Back to study** at the panel heading or **Start studying** after verification to reveal the selected lesson/workspace. Learning tabs also dismiss the panel. Hiding the controls keeps an active download running while the app remains open.

Use **Study offline → Updates and repair → Check for app updates → Reload app** while connected. Reload is blocked if the current study draft cannot be saved. Then check/download the updated pack; the previous complete pack stays available during an incomplete update. Section-only repair preserves saved study records, downloaded packs and other Commonplace sections. See [offline preparation, repair and limitations](docs/OFFLINE_STUDY.md).

On iPad, open the [offline launcher](offline.html) in regular Safari and choose **Share → Add to Home Screen** if desired. Sign in and prepare downloads inside the browser or installed app where you will study; their storage may differ. Drive books, Udemy, external links, parent Commonplace folders, new sign-in and account sync require internet. Downloaded packs stay on the device. Highlights and notes on the text sync separately, through the shared study layer.

## Validation

[The Web Studio workflow](../../.github/workflows/web-studio.yml) runs the generated-manifest check, Node/Python contracts and Chromium/WebKit learning, projects/backup, sync and real service-worker suites. Coverage includes fresh preparation, interrupted resume, corrupted files, old-cache updates, offline cold reopening, code execution and preservation of saved records. The learning suite uses a stubbed login gate; the offline suite uses localhost, where the shared gate bypasses sign-in. Sync uses fixture accounts, not production account writes. Those results do not establish physical Google sign-in or cross-device acceptance.

See [Phase 7 validation](docs/PHASE7_VALIDATION.md) for the exact evidence, additional authentication checks and the device checklist. Physical iPad Safari and Home Screen acceptance remain pending and must be recorded separately; desktop WebKit and simulated phone widths are not physical-device tests.

## Files

- `index.html`, `studio.css`, `studio.js`: interface and study interactions.
- `studio-lessons.js`: the first three lessons and the lesson registry. `lessons/`: later lessons, one file each (chapter, drills and checked exercise).
- `studio-exercises.js`, `studio-practice.js`: exercise definitions, feedback, hints and local attempt/Mistake Bank UI.
- `studio-reader.js`: saved sentences, parts read, theme and reader mode.
- `studio-layers.js`, `quiz/`: shared quiz, auto-scroll and highlight layers, and the per-lesson question banks.
- `studio-listen.js`: reads a lesson aloud.
- `studio-run.js`: the Run boxes in part 3 of the lessons.
- `studio-sets.js`, `studio-sets-data.js`, `studio-pages.js`: practice sets and My Pages; `studio-bench.js` is their editor, `studio-keys.js` the key palette.
- `studio-store.js`: scoped local records, reviewed import and recovery journal.
- `studio-projects.js`, `studio-project-ui.js`: named projects, embedded images, website export and backup controls.
- `studio-preview.js`, `vendor/acorn.js`: execution and loop guards; license included.
- `legacy-tracker.js`, `data/course-index.js`: original course tracker.
- `offline.js`, `sw.js`, `offline-assets.json`, `tools/build-offline.py`: explicit pack preparation, verification and updates.
- `offline-repair.html`, `pwa/`: scoped repair and Home Screen metadata.
- `studio-sync.js`, `studio-sync-merge.js`, `studio-cloud.js`, `sql/`: account sync, conflict handling and database setup.

Do not reorder legacy course entries: their numeric IDs are order-derived. New teaching content uses explicit stable IDs.
