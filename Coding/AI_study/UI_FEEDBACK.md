# AI / Machine Learning — UI review

Reviewed 1 Nov 2026, on a phone (390 px wide) and an iPad (820 px wide).

**Pages looked at:**
- the landing page (`index.html`)
- the notebook reader (`book/reader.html`)
- the notes hub (`notes/index.html`)
- the Géron hub (`notes/geron/index.html`)
- a Géron chapter note (ch 4)
- the gradient-descent note
- the two flowchart notes (`foundations/ch1`, `projects/ch2`)

**How:** each page was opened in a headless browser. I measured overflow, button sizes and text sizes, ran a code cell, and took screenshots.

**Overall:**
- **What works:**
  - The landing page and the reader look striking.
  - The notes pages are clean and easy to read.
  - The reader's study features are good ideas: recall questions, margin notes, the hands-on "lab", and the section tabs.
- **What's wrong:** the problems are mostly not about looks.
  - The first cell of most notebooks fails.
  - Half the section can't be reached from its own front page.
  - Nothing works offline.
  - Many controls are too small for a finger.

Items are ordered by how much they hurt studying, worst first.


> ## Status — 3 Nov 2026
> Fixed across pull requests #23–#39, from Claude sessions. Each item below has its own status line.
>
> | | Items |
> |---|---|
> | ✅ Done | 1, 2, 3, 5, 6, 7, 8, 9, 10, 12, 13, 14, 15 |
> | ✅ Mostly done | 4 (packages work offline; 15 cells read data from a URL or a missing file), 16 (Babel still runs in the browser) |
> | 🟡 Partly done | 11 (shared breadcrumb on notes; dark vs light look is a design choice) |
>
> **30 Dec 2026:** new home page with a Today card, folders and Learn / Notes / Practice tabs, like the Python section.
> It no longer uses React or in-browser Babel, which closes item 16.
> Then one light / dark / auto setting for the whole section, with the notes in the chapters' colours and lettering, which
> closes item 11.
>
> Then the notebooks: Stop, short errors, the missing data files, and code that newer library versions had broken. All 18
> chapters now run from top to bottom (218 cells or more failed before). See README, "Running cells" and "Data files".
>
> **Still open:** the face photos in ch 11 and 14b (27 cells, marked as not runnable), scikit-image offline (ch 05), written quiz banks, and cross-device sync.

> ## Second review — 25 Dec 2026
> Compared with the Python section, which already solves most of this. Planned as five phases, one pull request each. Running code was moved up on 27 Dec, to come before the landing page:
> 1. ✅ **Reader** — compact bar with a section list, sections open at their own start, "Finish the chapter" step
> 2. ✅ **Landing page** — continue card, chapter folders, working progress bar on phones
> 3. ✅ **Running code** — small Run boxes inside the lessons, readable errors, a Stop button, missing data files
>    - ✅ Géron ch 4 note: eight Run boxes, plus the all-in-one cell. ✅ Notebook 04 runs from top to bottom
>    - ✅ The other Géron notes (1–3, 5–9) and the gradient descent note: 62 more boxes, and the note template
>    - ✅ The notebooks: Stop, readable errors, data files; every chapter runs to the end
> 4. ✅ **Shared controls** — labelled bottom bar instead of floating buttons, one light / dark / system setting
>    - ✅ Bottom bar: Text, Saved, Quiz, Scroll, More on every chapter, note and hub page
>    - ✅ One light / dark / auto setting
> 5. **Clean-up** — search, flowcharts on phones, dark-on-dark code on the Coding page
>
> **Agreed on 31 Dec 2026** (UI before new lessons), one pull request each:
> 1. ✅ Same ending on every note: practise, mark reviewed, previous and next
> 2. ✅ Section list and progress in the notes, as in the chapters; notes reopen where you stopped
> 3. ✅ Mistake Bank: missed questions, failed exercises and "didn't know" cards in one place
> 4. ✅ Jupyter pages follow the light / dark setting
> 5. ✅ Search looks inside the chapters and notes, and opens the right place with the words marked
> 6. ✅ Revision maps on phones: a list to open branch by branch; readable boxes in the light look

> ## Third review — 1 Jan 2027: the plan in phases
> Compared with the Python section as it is now (topic notebooks with folded outputs, one bar everywhere, Listen in the
> lessons). **UI and UX first; lessons are low priority.** One pull request per phase, in this order:
>
> | Phase | What | Why |
> |---|---|---|
> | 1 ✅ | **Long outputs fold**; tables keep their columns | Chapter 09 was 144 phone screens, one output alone 77. Now 46 |
> | 2 ✅ | **Better quizzes**: the whole chapter, no links, headings or printed results; the 99 recall questions are in | Chapters 01, 04, 05 and 07 started with 0–3 questions. Now every chapter gives 20 |
> | 3 ✅ | **Every chapter in steps**, with a "Check yourself" step at the end | 13 of the 18 chapters were one long page, up to 46 phone screens. Steps are about 1 to 6 |
> | 4 ✅ | **A shorter top on the notes**: one line with the way back | Path, tag and two buttons take about 230 px before the title |
> | 5 ✅ | **Listen** in the notes and chapters, with the device's own voice; skips code and formulas | Python, SQL and Web Studio have it |
> | 6 ✅ | **Reviewed dates in the Notes tab** ("Reviewed 3 weeks ago") | Shows what is already saved; no schedule |
> | 7 ✅ | **Last check** of every page against Python, on phone and iPad, in both looks | Catches what the phases left uneven |
>
> - Phase 2 came before 3: the quiz saw only the open section, so steps would have emptied more quizzes. The shared quiz
>   (`_lib/quiz`) did not have to change.
> - Phase 7 checked 81 screens at 390 and 820 px, light and dark. Fixed: "‹ Notes" opens the Notes tab, the PDF reader has the
>   bottom bar, Previous / Next stand out at the end of a step, no key hints on touch screens, long chapter names fit.
>   Still open: 17 pictures in chapters 01, 04, 06 and 07 (`book/img/`) are not in the repo; they are hidden.
> - Phase 3: saved places, bookmarks, answers and search results must still lead to the right spot.
>
> - After phase 7: a **Study offline** page, as Python has, with the recorded voice as well (see `OFFLINE.md`), opened from the top of the home page.
>
> **Low priority, only when asked:** lessons (ch 14–19 of the book, the short chapters 01b, 03, 08, 15), written quiz
> banks, review reminders, the same progress on every device (needs sign-in).

---

## P1 — Broken or blocking

### 1. The first code cell fails in 11 of the 18 notebooks

> **Status, 2 Nov 2026:** ✅ **Done** (#23, #24). The reader rewrites Jupyter-only lines before running a cell: `%matplotlib` is dropped, `%timeit` times one run, `!pip install` goes through micropip. Packages Pyodide doesn't bundle (seaborn, imbalanced-learn, nltk) install on first import.

**What happens:**
- Pressing **▶ Run** on the first cell of *04 Linear Models* gives:
  ```
  File "<exec>", line 4
      %matplotlib inline
  SyntaxError: invalid syntax
  ```
- The same happens in 11 notebooks, and 26 cells across 16 notebooks start with a `%` or `!` line.
- Those lines are Jupyter commands, not Python.
- Because the whole cell fails to compile, its imports (`numpy`, `pandas`, `matplotlib`) never run, and every later cell fails with `NameError`.

**Why it matters:** the very first thing a learner does in a chapter is broken.

**Fix:**
- In `book/js/reader.js`, inside `exec()` at about line 398, remove lines starting with `%` or `!` before running the code. Better still, show them greyed out as "Jupyter-only line, skipped here".
- The Python app's notebook player already does exactly this (`Coding/Python/lib/notebook-player.js`).
- It's about a 3-line change.

### 2. The notes and the Géron hub can't be reached from the AI page

> **Status, 2 Nov 2026:** ✅ **Done** (#23, #24, #28). The landing page has Géron hub and All notes cards plus a Study notes chip. Each notebook chapter links to its matching Géron note ("Read alongside"), and the notes link back ("Practise it in the notebooks").

**What happens:**
- The landing page links only to the 18 notebook chapters, plus JupyterLab, File browser and REPL.
- Nothing on the site links to `notes/index.html`, `notes/geron/index.html`, or any of the 12 note pages.
- You can only get there by typing the address.

**Fix:**
- Add a "Notes & book" block to the landing page (`book/js/app.jsx`), with a card for the **Géron hub** and one for **All notes**.
- Each notebook chapter could also link to its matching Géron note. For example, *04 Linear Models* ↔ *Géron ch 4 Training Models*.

### 3. The two flowchart notes show an empty box without internet

> **Status, 2 Nov 2026:** ✅ **Done** (#24). Mermaid loads from `_lib/mermaid/`. On phones the chart draws at full size and scrolls sideways. *Not done:* a text fallback for when it can't draw. With a local copy, that's now unlikely.

**What happens:**
- `notes/foundations/ch1-ml-landscape.html` and `notes/projects/ch2-end-to-end-project.html` draw their flowchart with **Mermaid**, loaded from `cdn.jsdelivr.net`.
- When that doesn't load (offline, a slow connection, or a blocked CDN), the page shows a large empty white card, and the console says `mermaid is not defined`.

**Fix:**
- Keep a local copy of `mermaid.min.js` in `_lib/`, the same way React, CodeMirror, KaTeX and Pyodide already are.
- Show the flowchart's source text as a fallback if it still can't draw.

### 4. Nothing in this section works offline, even though local copies exist

> **Status, 2 Nov 2026:** ✅ **Mostly done** (#24, #25). Every library loads from `_lib/`, and `study-sw.js` keeps an offline copy after one visit. Numpy cells run offline. *3 Nov:* the tennis cells (ch 06, 10) now read `files/data/`, which the reader loads into Python at boot, and the adult-income cell reads the course's GitHub copy (online). *3 Nov, #39:* pandas, scipy, scikit-learn, matplotlib, seaborn and imbalanced-learn are bundled in `_lib/pyodide/` (≈ 120 MB), so those cells run offline. Tested: ▶ Run all on all 18 chapters with the network blocked; 01, 01b, 12, 13, 14 and 15 run to the end. **Correction:** the adult-income cell does *not* work online. Python in the browser can't open URLs, so the 10 `pd.read_csv('https://…')` cells and 5 sklearn `fetch_*` cells fail with or without internet. *Still open:* those 15 cells; ch 07's three `reviews.csv` cells and ch 02's two SQLite cells still fail because those files (~300 MB Amazon reviews) aren't available.

| Page | Loads from the internet | Local copy already in the repo |
|---|---|---|
| Landing | React + ReactDOM (**development** builds) and Babel, from unpkg | `_lib/react/` |
| Reader | `marked`, from jsdelivr | `_lib/marked.min.js` |
| Reader | CodeMirror + Python mode, from cdnjs | `_lib/codemirror/` |
| Reader | Pyodide 0.26.4, from jsdelivr | `_lib/pyodide/` (same version, 0.26.4) |
| Notes | KaTeX, from cdnjs | `_lib/katex/` |
| Flowcharts | Mermaid, from jsdelivr | none yet (see item 3) |

Also:
- None of these pages registers the site's service worker, so even after one visit, nothing is cached for offline use.
- JupyterLite's own `service-worker.js` covers only the JupyterLab views.

**Fix:**
- Point every `<script src>` above at `_lib/`.
- Add a small service worker for `Coding/AI_study/` that caches the book, notes and notebooks, following the pattern in `Coding/Python/sw.js`.
- Two caveats:
  - Packages like scikit-learn (used in 169 cells) still need the internet the first time, unless their wheels are copied into `_lib/pyodide/`.
  - 7 cells read local CSV files that aren't in the repo, so those cells will always fail. Either add the files or note this beside those cells.

**Where ▶ Run all stopped on 3 Nov (all fixed since; ch 05 needs internet the first time):**

| Ch | Stops at | Why |
|---|---|---|
| 02, 03 | first `read_csv('https://…')` | URL data, fails online too |
| 04 | cell 12 | the notebook uses `Ridge` before importing it |
| 05 | cell 65 | scikit-image isn't bundled (online it downloads) |
| 06 | cell 57 | a Google Colab file-upload cell |
| 07 | cell 9 (§ IV) | `reviews.csv` isn't available |
| 08 | cell 20 | the notebook uses `CountVectorizer` before importing it |
| 09 | cell 44 | a "dummy code" cell using an undefined `xVal` |
| 10, 11, 16 | sklearn `fetch_*` | URL data, fails online too |
| 14b | cell 11 | `ipywidgets` has no Pyodide build |

### 5. The landing page is wider than a phone screen

> **Status, 2 Nov 2026:** ✅ **Done** (#23, #24, #25). The title, kicker, section headings and info seal wrap, and no page scrolls sideways at 390 or 820 px.

- On a phone, the page is 447 px wide on a 390 px screen. On an iPad it's 870 px on 820.
- The title's "Learning" is cut off at the right edge, and the intro sentence runs off the screen.
- The cause is the large serif title and the decorative "seal" element.

**Fix:** use a `clamp()` font size for the `h1` (about `clamp(40px, 11vw, 76px)`), and stop the seal and kicker from setting a width.

---

## P2 — Comfort on phone and iPad

### 6. Buttons and links are too small to tap

> **Status, 2 Nov 2026:** ✅ **Done** (#24, #26, #28). Controls are 44 px on touch screens, including the site-wide ⇅ / Quiz / Scroll buttons. *Left on purpose:* checkboxes (their 44 px label is the tap target) and the reader's 18-dot chapter map (its tap area is enlarged invisibly).

The target is 44 × 44 px.

| Where | Measured |
|---|---|
| Reader top bar: FOCUS/PAGE, PAPER/DARK, ALIVE/STILL toggles | 46–54 × **21** px |
| Reader "AI_Study" breadcrumb | 64 × **11** px |
| Reader section ← → buttons | about 24 × **20** px |
| Landing filter chips (All / Foundations / Core / Advanced / Done / Revisit) | about 70–118 × **27** px |
| Landing ✓ / ↻ buttons on each card | about 22 × 22 px |
| Landing breadcrumb "Commonplace / Coding" | 18 px tall |
| Notes: "hide skip items" checkbox | **13 × 13** px |
| Notes: "Next: Chapter 2 →" and "all notes" links | 16 px tall |
| Gradient-descent slider | 16 px tall |

**Fix:**
- Set a shared rule of `min-height: 44px` on buttons and toggles.
- Make checkboxes 22 px, wrapped in a label you can tap.
- On a phone, put the three reader toggles behind one "Aa" or "⚙" button, which also fixes item 7.

### 7. The reader's sticky header takes up a fifth of the phone screen

> **Status, 2 Nov 2026:** ✅ **Done** (#26; iPad on 3 Nov). Settings sit behind one ⚙ button and the bar hides while you scroll down; the header went from 230 px to 116 px on phones and from 182 px to 118 px on the iPad.

- It's about 165 px on a 844 px phone screen, and 134 px on an iPad.
- It holds the breadcrumb, three toggle pairs, the progress percentage, the Python status, the Jupyter link, and the section tabs.
- On a phone, each code cell scrolls under all of that.

**Fix:**
- On a phone, keep only the section tabs and a small Python status dot in the sticky bar.
- Move the skin toggles into a settings menu.
- Hide the bar while scrolling down, and show it again on scroll up.

### 8. Text is too small in many places

> **Status, 2 Nov 2026:** ✅ **Done** (#24, #26). Nothing is under 12 px, and the grey labels reach at least 4.5:1 contrast on every background (they were as low as 2.2:1). Only maths subscripts are smaller.

- **Measured sizes:**
  - Landing labels: 8.5 px, 9 px, 10 px, 10.5 px and 11 px. These include "4D · PROJECTED", "~40 min" and "PREVIEW CHAPTER →".
  - Reader labels: 9.5–11 px. These include "CELL_1.PY", "OUTPUT", the "0% of chapter" counter, and the button text.
- **Also hard to read:** the letter-spaced uppercase mono labels, in light grey on light grey (PAPER skin).
- **Fix:**
  - Use 12 px as the smallest size, and 13 px for anything you need to read (button labels, counters).
  - Darken the grey labels so they meet 4.5:1 contrast.

### 9. The "◐ theme" icon draws as half a shape

> **Status, 2 Nov 2026:** ✅ **Done** (#26). The button shows a drawn half-circle icon with a "Theme" label, on the same row as "Mark reviewed".

- On the notes pages, the theme button's `◐` falls back to a font that draws only half of it.
- In Géron ch 4 the button shows the glyph alone on its own row.

**Fix:** use an inline SVG sun/moon, or a text label "Dark", and keep the button on the same row as "Mark reviewed".

### 10. The phone layout of the reader's code cells

> **Status, 2 Nov 2026:** ✅ **Done** (#26). On phones, ▶ Run comes first and run-above / reset are icon buttons on one row. A new **▶ Run all** button runs the chapter top to bottom and stops at the first error.

- **Problem:** the toolbar (`⇤ RUN ABOVE`, `RESET`, `▶ RUN`) wraps onto two rows on a phone, and **Run** drops to the second row under the file name.
- **Fix:** put **▶ Run** first and full height, and put the other two behind a "⋯" menu, or make them icon-only.
- **Suggestion:** add a **Run all** button at the top of the chapter. "Run above" only helps once you're partway down.

---

## P3 — Consistency and polish

### 11. Two visual styles that don't link to each other

> **Status, 2 Nov 2026:** 🟡 **Partly done** (#29). Every notes page starts with the same breadcrumb (Commonplace / Coding / Classical ML / Notes / …), and the reader's crumb matches the landing page. *Open:* the dark landing page and reader still look different from the light notes. That's a design choice, not a bug.

- **The landing page and reader** use a dark "observatory" theme: serif headlines, neon gradients and animated point clouds.
- **The notes** use a light Inter theme with tag pills.
- Both are fine, but they feel like two different sites, and there's no way to get from one to the other (item 2).

**Fix:** choose one shared header and footer, with the Commonplace / Coding / AI breadcrumb, the same theme button and the same back link, and use it on all three areas. Colours can stay different per area.

### 12. Developer text shown to the learner

> **Status, 2 Nov 2026:** ✅ **Done** (#23, #28). The hub subtitle is rewritten, and the add-a-note footer and the gradient-descent "Template" link are gone.

The notes hub says *"Click a note to open it. Built from `_template.html`."*. Replace it with something like *"Chapter notes, flowcharts and interactive demos."*

### 13. Two notes for the same chapter

> **Status, 2 Nov 2026:** ✅ **Done by linking, not merging** (#28, #29, #33). Each flowchart and its full notes link to each other once, and the hub lists each pair together.

- *Ch 1 — ML Landscape* (`foundations/`) and *Géron ch 1 — ML Landscape* (`classical-ml/`) cover the same chapter.
- So do *Ch 2 — End-to-End Project* (`projects/`) and *Géron ch 2*.

**Fix:** merge them, or link each pair together ("Flowchart version ↔ Full notes") and list them together on the hub.

### 14. The study layer exists for only 1 of 18 chapters

> **Status, 2 Nov 2026:** ✅ **Done** (#27, #30, #32). Every chapter has asides and recall questions (99 in total) and 2–3 checked exercises (44 in total). The site's Quiz button (#25) generates questions from the page. *Open, optional:* written quiz banks (`book/quiz/…`).

- `book/data/study-data.js` (the recall questions, asides, exercises and lab) has content only for chapter **04**.
- The other 17 chapters show plain notebook content, with no recall checks.

**Fix:** fill it in chapter by chapter, starting with 01–03 so the first study sessions have it. Or reuse the site's `_lib/quiz/` banks, the way Python and SQL do, so each chapter gets the same "Check yourself · 5 questions" end-of-chapter check.

### 15. Progress isn't backed up or shared between devices

> **Status, 2 Nov 2026:** ✅ **Done** (#25). Every page in the section loads `_lib/progress-backup.js`, so ⇅ exports and imports all progress. *Open:* automatic sync across devices, which needs the Supabase sign-in that `reading-sync.js` uses elsewhere.

- Progress is kept in this browser only:
  - chapter progress in `aistudy.progress.v1`
  - "Mark reviewed" dates in `reviewed-<note>`
  - checkboxes in `chk-…`
- Unlike the Python and SQL apps, these pages don't load `_lib/progress-backup.js`.
- So progress made on the iPad doesn't show on the phone, and it's lost if the browser data is cleared.

**Fix:** load `_lib/progress-backup.js` on the landing page, the reader and the note template, and list these keys in it.

### 16. Smaller items

> **Status, 2 Nov 2026:** ✅ **Mostly done** (#24, #26). The first section tab shows only its numeral on phones, the NOW badges appear once, and the gradient-descent slider has a visible track and thumb. *3 Nov:* the landing page now loads React's production builds (1.2 MB → 140 KB). *Open:* it still compiles `app.jsx` in the browser with Babel (3 MB, local).

- **Landing:** the React development builds and in-browser Babel make the first load on a phone noticeably slow. Use the production React builds and a pre-compiled `app.js` (no Babel), or the local copies.
- **Reader:** the first section tab is shortened to "Linear Models for Reg…". On a phone, show only the Roman numeral and put the full title in the page heading.
- **Géron hub:** every Part I chapter has a green **NOW** badge. If it means "current track", say that once on the Part heading instead of on every row.
- **Gradient-descent note:** the η slider is a bare 16 px line. Give it a visible track, a 28 px thumb, and its value beside it.

---

## Suggested order

> **Status, 2 Nov 2026:** steps 1–4 are done. Step 5 is partly done: the notes share one breadcrumb, and the duplicate notes are linked instead of merged (see items 11 and 13).

1. **One small PR:** items 1 (skip `%` lines), 2 (link the notes from the landing page), 5 (title overflow) and 12 (developer text). This gives the biggest gain for the least work.
2. **Offline:** items 3 and 4 (local libraries and a service worker for the AI section), plus 15 (progress backup).
3. **Phone comfort:** items 6, 7, 8, 9 and 10. This is a good job for Claude Design: send it the screenshots and this list.
4. **Content:** item 14, the study layer and quiz checks for the other 17 chapters.
5. **Unify:** items 11 and 13, the shared header and merged notes.
