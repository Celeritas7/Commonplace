# Classical Machine Learning — Interactive Book

18 course notebooks as a runnable, annotated study book. Python runs in the browser
via JupyterLite/Pyodide — no install, no server account.

## Run it

Pages must be served over HTTP; double-clicking `index.html` will not work. Serve the
**Commonplace root** (two folders up), not this folder, so the shared `_lib/` is reachable.

- **Windows:** double-click `START_HERE.bat`. It serves the root and opens
  <http://localhost:8000/Coding/AI_study/index.html>. The root `run-commonplace-study.bat` works too.
- **Anything else:** `python -m http.server 8000` in the Commonplace root, then open the same URL.

### Offline

Everything the pages need is loaded from `Commonplace/_lib/` (fonts, CodeMirror,
marked, MathJax, mermaid, Pyodide), so the landing page, reader, notes, maths and flowcharts
all work without internet. In the reader and the notes' Python boxes, **numpy, pandas,
scipy, scikit-learn, matplotlib, seaborn and imbalanced-learn run offline**: their wheels
are in `_lib/pyodide/` (≈ 120 MB, loaded only when a cell imports them). So do nltk, sqlite3
and openpyxl in the chapters (`files/wheels/`). Anything else
(scikit-image …) still downloads from the Pyodide CDN and needs internet.
The raw JupyterLite apps (`lab/`, `notebooks/` …) still load their own Python kernel from the CDN.

To bundle another Pyodide package, copy its wheel (and its dependencies') from the
Pyodide 0.26.4 release into `_lib/pyodide/` and run `python relink_lock.py` there.
Packages only this section uses go in `files/wheels/` instead; list them in `EXTRA` in
`book/js/py-worker.js`.

After one visit the section also works when the server can't be reached (phone or iPad away
from home): `study-sw.js`, registered by `book/js/sw-register.js`, keeps an offline copy.
- **Study offline** (`book/offline.html`, the button at the top of the home page) saves everything at once: chapters and
  notes (21 MB), Python (156 MB) and the recorded voice (about 100 MB). It reads what is saved from the cache, so a stopped
  download goes on where it was. The file list is `book/data/offline-files.js`: after adding a page, notebook, data file or
  package run `python Coding/AI_study/tools/build_offline.py` (`--check` only tests it). The voice is kept in its own cache
  (`aivoice-v1`), and `listen.js` plays from it. Without the button:
- **Saved on the first visit:** every page in the book and notes, plus the libraries they need.
- **Saved when first opened:** each notebook chapter, Pyodide and each package wheel, and font files.
  So run one cell that imports pandas / scikit-learn / matplotlib while online, and those work offline after.
- A chapter never opened while online says so instead of failing.
- The worker covers only `index.html`, `book/` and `notes/`, so it never takes over from
  JupyterLite's own `service-worker.js` (`lab/`, `notebooks/` …).
- A new page goes in the `CORE` list of `study-sw.js`. Leave `VERSION` alone for that: missing files are added by
  themselves, and a new version throws away the saved Python packages.

### The home page

- **Learn** (`#learn`): the Today card, search, the 18 chapters in three folders, the book. **Notes** (`#notes`) and
  **Mistakes** (`#mistakes`): the Mistake Bank, below. **Practice** (`#practice`): chapters to read again, questions by chapter, demos, Python tools.
  The ⓘ next to a chapter opens a page about it (`#/chapter/04`), with **Done** and **Read again**.
- The Today card shows only what is saved on the device: the chapter opened last and its section, the first matching
  note not yet reviewed, questions answered wrong, chapters marked to read again, the page in the Géron reader.
  A row with nothing behind it is left out. The keys it reads are listed at the top of `book/js/home.js`.
- A new note needs one line in `AI_NOTES` (`book/data/home-data.js`) as well as its link in `notes/index.html`.
- Keep the `jupyter-config-data` tag in `index.html`: the JupyterLite apps read it from there.

### Moving through a chapter

- The bar names the section you are in. On a phone or iPad, tap it for the full list, with ticks on
  finished sections (every question right, or every cell run where there are no questions).
  A chapter that is one long section lists its headings instead.
- A section always opens at its own start. The chapter intro shows only with the first section.
- After the last section comes **Finish the chapter**: questions still to get right, the matching notes,
  **Mark chapter done** (the same mark as on the landing page), and the previous / next chapter.

### Light, dark or auto

One setting for the whole section (`book/js/theme.js`, saved as `aistudy.theme.v1`). It is in the bar's **Text** sheet,
behind the gear in a chapter, and as a light/dark button on the home page and the notes. **Auto** follows the device and is
the default; a dark choice made with the older separate buttons is kept. Every page loads `theme.js` first in `<head>` and
gets `<html data-theme="light|dark">`. Colours: `book/css/colors.css` (home, chapters) and the top of `notes/_touch.css`
(notes; it wins over the `:root` lines in the older notes). A page that draws on a canvas redraws in `AITheme.on(fn)`.
The JupyterLite apps keep their own theme.

### Progress backup

Chapter progress, "Mark reviewed" dates, checkboxes, margin notes and recall answers live in
this browser's storage. The **⇅** button (bottom-left, from `_lib/progress-backup.js`) exports
them to a file and imports them on another device, the same as in the Python and SQL sections.

## Where things live

```
AI_study/
├─ index.html            home page: Learn, Notes, Practice                 ← START HERE
├─ book/                 everything that is *ours*
│  ├─ reader.html        the study reader (skins, focus/page view, margin notes, labs)
│  ├─ css/
│  │  ├─ home.css        the home page
│  │  ├─ colors.css      THE palette, light and dark, for the home page and the reader
│  │  └─ observatory-jupyter.css   the section's colours on the JupyterLite pages, light and dark
│  ├─ js/
│  │  ├─ reader.js       renders a notebook into sections, runs cells, words the short errors
│  │  ├─ py-worker.js    runs the chapter's Python (Pyodide) in a worker, so Stop can end it
│  │  ├─ lab.js          interactive lab plates (draggable least-squares etc.)
│  │  ├─ motifs.js       chapter motifs / accents
│  │  ├─ theme.js        the light / dark / auto setting, loaded first on every page
│  │  └─ home.js         draws the home page (plain JavaScript, no React)
│  └─ data/
│     ├─ data.js         chapter list (id, file, title, tag, lead)
│     ├─ home-data.js    what the home page lists besides the chapters: notes and demos
│     └─ study-data.js   per-chapter study layer: asides, recall, exercises, lab config
├─ notes/                study notes: hub, Géron hub + PDF reader, chapter notes, flowcharts
│  ├─ index.html         notes hub (linked from the landing page)
│  ├─ _template.html     copy into a tag folder to start a note
│  ├─ math/              vectors, slopes, probability: groundwork for the neural-network chapters
│  ├─ deep-learning/     Géron ch 10 on; Keras / TensorFlow code is shown to read, Run boxes use NumPy / scikit-learn
│  ├─ _run.js            Run boxes inside a note (see Notes); _run-worker.js runs their Python
│  ├─ _end.js            "Finish the note" at the end of every note: practise, mark reviewed, previous / next
│  ├─ _cards.js          "Knew it" / "Didn't know" under the Test yourself cards
│  ├─ _map.js            a revision map as a list to open branch by branch, next to its drawing
│  ├─ _sections.js       section list, progress line and "back where you stopped" on every note
│  ├─ _note.css, _note.js   look and behaviour shared by the newer notes (math/ and later)
│  └─ _touch.css         shared by every note: colours and lettering, 44px controls, ≥12px labels
├─ files/                the 18 source notebooks (.ipynb) — the reader loads these
│  ├─ data/              copies of the data files the notebooks read (see Data files)
│  └─ wheels/            Python packages that _lib/pyodide does not have: nltk, sqlite3, openpyxl …
├─ study-sw.js           offline copy of the book + notes (see Offline)
├─ START_HERE.bat        local server launcher
└─ (everything else)     JupyterLite runtime — api/ build/ extensions/ lab/ notebooks/
                         repl/ tree/ static/ *.json service-worker.js bootstrap.js
                         config-utils.js. Must stay flat at the root. Don't move it.
```

## Entry points

- `index.html` → `book/reader.html?nb=<file>` is the canonical way to read.
- `book/js/jupyter.js` (in the `<head>` of each JupyterLite page, after `theme.js`) gives those pages the section's
  light / dark setting and a strip with the way back. After a JupyterLite update, put its two lines back.
- The home page's search also looks inside the chapters and notes. **After changing or adding one, run
  `python3 Coding/AI_study/book/build_search.py`**: it writes `book/data/search-data.js` and nothing else
  (`--check` says whether it is up to date). `book/js/find.js` does the matching and marks the words on the opened page.
- `notebooks/`, `lab/`, `tree/`, `repl/` are the raw JupyterLite apps — reachable from
  the home page's Practice tab when you want the full notebook UI.

## Notes

- The notebooks were written for Jupyter. Before running a cell the reader rewrites
  IPython-only lines: `%matplotlib` is dropped, `%timeit` times one run, `!pip install`
  loads the package if the browser can, other `!` / `%` lines print a note. seaborn and
  imbalanced-learn come from `_lib/pyodide/`; nltk, sqlite3 and openpyxl from `files/wheels/`
  (`EXTRA` in `py-worker.js`); scikit-image (chapter 5) needs internet the first time.
- **Running cells:** ▶ Run turns into ■ Stop. A cell started while another runs waits its turn. The cells of a
  chapter share one Python session; Stop ends the session, so the cells above have to run again. An exercise
  gets a copy of the variables, so it can't change them for the chapter. Errors are one plain sentence
  (`plain()` in `reader.js`) with the full message one tap away. Warnings about future versions are hidden.
- **Data files:** the browser can't download from the notebooks' own addresses, so `AI_DATA` in
  `book/data/data.js` points each address to a copy in `files/data/`. Sources: HR, Titanic, films, sales and
  adult (census) data from the course's repo (zekelabs/data-science-complete-tutorial); California housing as
  scikit-learn builds it; `reviews.csv` and `reviews.sqlite` are 500 and 100 of the 568,454 Amazon food
  reviews, without the reviewers' names; `photo.png` stands in for the course's `dog.png` (scikit-learn's flower).
- **Cells that can't run** (`AI_NO_RUN`, same file): the face photos in chapters 11 and 14b are not included. Those
  cells have no Run button and show their saved output.
- The notebooks' code was updated where newer library versions broke it (`DataFrame.append`, `load_boston`, …), and
  the longest searches in chapters 9 and 12 were made shorter so that they finish in a browser.
- **Bottom bar** (`book/js/bar.js`, on every chapter, note and hub page, and the PDF reader): Text, Saved, Quiz,
  Scroll and More, in place of the site's floating buttons. Those buttons stay in the page, hidden, and the bar
  presses them, so `_lib/` and `extras.js` are unchanged. `data-text` on its `<script>` adds the Text button
  (size kept in `aistudy.text.v1`). It is drawn in a shadow root so saved highlights keep their place.
- **The end of a note** (`notes/_end.js`, on every note and in `_template.html`): the chapters to practise in, Mark
  reviewed (the same date as the button at the top) and the previous and next note. It reads `AI_NOTES`
  (`home-data.js`) for the order, so a new note needs no links of its own. Drawn in a shadow root, like the bar.
- **Sections and progress in a note** (`notes/_sections.js`, after `_end.js`): a bar at the top names the section
  and opens the list, built from the page's `h2` and `h3`. The place is kept under `aistudy.note.<mark name>`; the
  note reopens there and the home page offers "Continue the note". Marking the note reviewed clears it.
- **Revision maps** (`notes/_map.js`): the list is made from the same Mermaid text (`SRC`) as the drawing. Phones start
  with the list; the choice is kept under `aistudy.map.v1`. Don't name a Mermaid class `root`: Mermaid uses that name
  itself, and the class's colours then spread to every box.
- **Listen** (`book/js/listen.js`, loaded by `bar.js`) reads the open note or step with the device's own voice. It never changes
  the page: sentences are Ranges, because saved highlights are found by counting the page's text. What it skips is the `SKIP`
  list at the top of the file.
- **Recorded voice** for Listen, made as in the Python lessons. On the PC, from the Commonplace folder:
  `python Coding/AI_study/tools/gen_audio.py vectors` (one page) or `--all` (every note and chapter); `--help` lists the
  rest. After a note or chapter changes, run `node Coding/AI_study/tools/list_sentences.cjs` (needs Playwright), then
  record that page again. Until then the changed sentences use the device's voice.
- **Steps**: long chapters are cut into steps in `book/data/steps.js` (cell number and name). Answers, notes and exercises keep
  the numbers of the notebook's `#` and `##` headings, so `study-data.js` does not change when a cut moves. Run
  `book/build_search.py` after a change.
- **Long outputs** in the chapters show about 10 lines and a button (`preHTML` in `reader.js`). The rest stays in the page,
  hidden, and opens when a saved highlight inside it is opened. Tables scroll sideways instead of breaking their rows.
- **Quiz button** (`book/js/quiz.js`) hands the shared quiz its questions: recall questions, note cards, map parts, and the
  names used in the page's code. Meanings of names are in `book/data/quiz-names.js`, one line per name. A new chapter or note
  needs the two script lines that the others have.
- **Mistake Bank** (`book/js/bank.js` keeps it under `aistudy.bank.v1`; `book/js/mistakes.js` draws the tab):
  questions missed in the chapters, exercises that failed their check (with your code) and cards marked "Didn't know"
  in the notes (`notes/_cards.js`). Each stays until it is answered right, in the bank or where it came from.
  Running an exercise's starter code unchanged, or before the cells it needs, does not count.
- **Run boxes in the study notes** (`notes/_run.js`, in every Géron chapter note, the gradient descent note
  and `_template.html`): a small program next to
  the idea it shows, with Stop, plots and short error messages. Each box runs on its own. The markup is
  explained at the top of the file. Changes are kept on the device (`aistudy.run.v1:<note file>`). The boxes sit
  in a shadow root so saved highlights, which are found by the page's text, stay where they were.
- In the notebooks, edits live in the browser session only. Use File ▸ Download in JupyterLab to save.
- `RESTORE_README.md` is the one-time recovery procedure from an earlier reorg — kept for reference.
