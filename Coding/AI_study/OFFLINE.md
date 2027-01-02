# Machine Learning offline

Open **Study offline** (the button at the top of the Machine Learning home page, `book/offline.html`). It works the
same way as Python's Study offline page and has three downloads:

| Download | What | Size |
|---|---|---|
| Chapters and notes | landing page, reader, 18 notebooks and their data, all notes, Géron reader, quizzes, fonts, MathJax, mermaid, CodeMirror, Pyodide core | about 35 MB |
| Python libraries | NumPy, pandas, scikit-learn, matplotlib, SciPy and the other bundled wheels in `_lib/pyodide`, plus `files/wheels` | about 142 MB |
| Ava's recorded voice (optional) | every clip listed in the live `clips.json` (3,723 clips for 37 pages when this was written) | about 100 MB, estimated |

The Python libraries are the same files as Python's "Data & plotting libraries" download. If that download is
already saved in the same browser, the files count here and are not downloaded a second time.

## How it works

- `study-sw.js` imports `offline-assets.js` (the list) and `book/js/offline-worker.js` (the downloads).
- Every listed file is checked against its SHA-256 before it counts, so a Wi-Fi sign-in page or a half-finished
  deploy is never reported as ready. Downloads resume file by file.
- Downloads are kept in the cache `cp-aiml-downloads-v1`. study-sw.js only deletes caches that start with
  `aistudy-`, and Python's worker only `cp-py-`, so updates of either keep the downloads.
- A saved file is served first while it matches the current list; after an update the page reads
  "Download incomplete" until you download again, and the older copy is used offline meanwhile.
- Ava clips come from Supabase Storage. The clip list is read from the live `clips.json` when the download starts,
  and saved with the clips. A clip counts only if it really is an MP3. Offline, Listen gets the saved `clips.json`
  and the saved clips (byte-range requests are answered with 206, which Safari needs). Clips that are not saved
  still go to the network, and Listen falls back to the device's own voice as before.
- "Check for new files" on a ready voice download fetches clips for newly recorded pages and removes clips that
  are no longer listed.
- JupyterLite (`lab/`, `notebooks/`, `tree/`, `repl/` …) is not part of this. It keeps its own `service-worker.js`.

## Maintenance

After changing AI / ML pages, notes, notebooks, data files or the shared `_lib` files they load, run:

```sh
python3 Coding/AI_study/tools/build-offline.py
node Coding/AI_study/tests/offline-worker.cjs
```

and commit the new `offline-assets.js`. CI (`.github/workflows/ai-study-offline.yml`) fails when the list is out of
date. A change to a shared `_lib` file usually needs Python's `Coding/Python/tools/build-offline.py` as well.
