# Exercises and feedback

Every lesson has one checked exercise. The tasks, code, hints and feedback are original Commonplace material using the topics documented in [sample sources and scope](SAMPLE_LESSONS.md). They are not copied paid-course exercises, and they are separate from the five-question lesson checks and Commonplace’s shared generated quizzes.

| Exercise | Stable ID | Browser checks |
| --- | --- | --- |
| Build a reading card | `html-reading-card` | A `main.card` containing a nonempty `h1`, a nonempty `p`, and a real `button#counter` labelled `Start reading`. |
| Give the card room | `css-card-spacing` | An existing `main.card`, computed padding of 32px on all four sides, and computed corner radii of 12px. |
| Count in twos | `js-count-twos` | An enabled `button#counter`, starting label `Clicks: 0`, then labels `Clicks: 2`, `Clicks: 4` and `Clicks: 6` after three real programmatic clicks. |
| Finish the reading log | `html-reading-log` | Two scoped column headings, two filled book rows of two cells, and a form with a label tied to a required, named email field and a button. |
| Lay out the reader card | `css-reader-card` | Computed width of 260px, equal room on both sides, `inline-block` tags, and a badge placed 12px from the card's top right corner. |
| Plan in whole days | `js-reading-plan` | The page waits, then shows the right full days and pages left for three different pairs of numbers. |
| Three columns, one phone | `bootstrap-club-page` | A Bootstrap button link, a row inside a container, and three sections that stack at 360px and share a line at 900px. |
| Finish the bookshelf | `css-bookshelf` | The ribbon is in front of the cover, the heading is 24px at 360px and 40px at 900px, and only the picked title has its own colour. |
| Reach the goal | `js-weekly-goal` | The page waits, then reports the right total below 300, exactly at 300, and for an empty list. |
| One page, one clear action | `css-night-walk` | Text and links have a contrast of at least 4.5 to 1, 27px lines, a 560px limit, a 40px heading and one filled link. |
| Every button, every key | `js-night-sounds` | Every button and the keys o and r show their sound; a key without a sound changes nothing. |
| A list you can tick off | `jquery-packing-list` | New items join the list, the box empties, the count is right, and items added later can be packed and unpacked. |
| Set up a project folder | `shell-garden-folder` | In the pretend terminal: two files made, one moved, one removed, and the right folder at the end. |
| Two commits and a branch | `git-night-branch` | In the pretend Git: a secret stays out, two commits, a branch, and its change merged into main. |
| Read, count and write | `node-seed-report` | With stand-ins for `require` and `fs`: a missing file gets a message and no report; a real one gets the right report. |
| Open the tea shop | `express-tea-shop` | With a stand-in for Express: a route with a parameter, a 404, and a form that gives 201. |
| Three endings | `api-weather-desk` | With a stand-in for `fetch`: a known city, a name with `&` in it, an unknown city, no connection, and working again afterwards. |
| A list for every season | `ejs-reading-list` | With a stand-in for EJS: a title, one item for each book, HTML signs shown as text, an include, and an empty list. |
| A day at the shop | `sql-plant-shop` | With a stand-in for a database: add, change one row and leave the others, delete, a sorted choice, and a join. |
| The same day, another database | `mongodb-plant-shop` | With a stand-in for the Node driver: insert, `$set` that keeps other fields, delete, and a sorted `find`. |
| A desk with manners | `mongoose-plant-desk` | With a stand-in for Mongoose: a schema with two rules and a default, friendly messages, nothing bad saved, and removing one. |
| Finish the lists | `full-stack-lists` | With stand-ins for Express, Mongoose, the template and a browser: show one list, add without repeating on reload, ignore an empty item, and remove by id. |
| Make it ready | `deploy-plant-shop` | With two pretend machines: port and database address from the settings, a start script, and `.env` kept out of the repository. |
| Finish the API | `rest-book-api` | With a stand-in for Express: one book or 404, 201 or 400 for a new one, a PATCH that keeps other fields, and 204 for a removal. |

These later ones are written as data in `lessons/<id>.js` and run by the same checks as the practice sets, plus `centred` (equal room on both sides), `across` (how many share the first line) `front` (nothing covers it) and `contrast` (the lowest WCAG 2 ratio found; solid backgrounds only). A `['width', 360]` step sets the page width first, and `['key', 'o']` presses a key.

The 18 **practice sets** and **My Pages** are separate from these; see [More practice](../README.md#more-practice).

## Learning flow

Open practice from a lesson, inspect the exercise goal, edit the relevant file, and run the automatic check. The result reports each requirement with expected and observed values. Three progressive hints and a complete possible solution are available. Hints and solution viewing are recorded so an assisted attempt remains distinguishable from an unassisted one.

Opening an exercise or a retry keeps the current shared project. Loading starter or saved-attempt files requires an explicit user action and confirmation because it replaces the three project files. It does not reset notes, bookmarks, lesson reading marks, quiz answers or previous attempts.

A fresh exercise run combines HTML, CSS and JavaScript in the existing opaque sandbox. The grading code inspects the rendered elements and computed styles; it tests the counter by clicking it rather than searching the source text for an expected answer. Syntax/runtime errors, blocked resources and timeouts produce a visible error, never a passing result. Stop and newer runs cancel an unfinished check.

A passing result means that the published rubric passed for the submitted files. It is not a general proof of correctness, accessibility, good design or resistance to deliberate cheating. The synchronous click-handler sample does not promise support for delayed counters or external services. The separate visual-review checkbox records the learner’s own inspection and is never set automatically by passing a check.

## Attempts and Mistake Bank

Exercise records are additive fields inside `commonplace_web_studio_v1`; the storage version and existing lesson IDs stay unchanged. They save locally first and participate in [account sync](CLOUD_SYNC.md), including attempts, hints and Mistake Bank state. Reconnect with the app open and signed in to upload queued changes; use the sync status to check the result.

Each attempt records its timestamp, exercise version, submitted files, per-check feedback, outcome and whether hints or the solution had been viewed. The latest 20 attempts per exercise are retained, along with a total attempt count. Submitted exercise projects are limited to 30,000 characters across the three files to keep the local history manageable. The ordinary preview retains its own existing limits.

Failed checks and execution errors appear in the Mistake Bank for another attempt. A later passing check resolves that exercise’s outstanding mistake; its retained attempt history remains available. Merely opening a retry, viewing a solution, or ticking the visual-review checkbox does not resolve a mistake. Edits made after a check are identified as changes to the checked submission rather than silently inheriting a pass.

The section’s study backup includes the retained exercise records and the current draft, using the existing scoped export. Authentication records and other Commonplace sections are excluded. Save errors, full/blocked storage and conflicting tabs remain visible; a failed save must not be described as successfully saved.

## Delivery boundaries

Exercise definitions and grading code are bundled app assets and require no remote execution service. They are included in the verified [offline study pack](OFFLINE_STUDY.md). Prepare that pack in the browser/app where you will study and wait for **Ready offline** before disconnecting. Physical iPad Safari and Home Screen acceptance remain separate from automated Chromium/WebKit results; see [Phase 7 validation](PHASE7_VALIDATION.md).
