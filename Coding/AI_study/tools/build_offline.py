"""List the files the Study offline page (book/offline.html) saves.

    python Coding/AI_study/tools/build_offline.py           write book/data/offline-files.js
    python Coding/AI_study/tools/build_offline.py --check   fail if that file is out of date

Run it after adding a page, a notebook, a data file or a package. Two lists, paths from AI_study/:
  pages   everything in CORE (study-sw.js), the notebooks and their data, fonts, MathJax
  python  Pyodide, its packages and files/wheels/
Sizes are only for the progress bar, so a list with an old size still works.
The recorded voice is not here: the page reads its own list (clips.json).
"""
import json
import os
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LIB = ROOT / "../../_lib"
OUT = ROOT / "book/data/offline-files.js"


def rel(p):
    return Path(os.path.relpath(p, ROOT)).as_posix()


def under(folder, *ends):
    return [rel(p) for p in (ROOT / folder).rglob("*") if p.is_file() and (not ends or p.name.endswith(ends)) and not p.name.startswith(("LICENSE", "README"))]


core = re.search(r"var CORE = \[(.*?)\];", (ROOT / "study-sw.js").read_text(encoding="utf-8"), re.S).group(1)
pages = re.findall(r'"([^"]+)"', core)
css = LIB / "fonts/gf-1e9c8d7d.css"
pages += [rel(css.parent / u.strip("'\"")) for u in re.findall(r"url\(([^)]+)\)", css.read_text(encoding="utf-8"))]
pages += ["../../_lib/gate.js", "../../_lib/study-sync.js", "../../_lib/supabase.js"]
pages += [rel(p) for p in (ROOT / "files").glob("*.ipynb")] + under("files/data") + under("../../_lib/mathjax", ".js", ".woff")
python = under("../../_lib/pyodide", ".js", ".json", ".wasm", ".whl", ".zip") + under("files/wheels")

if not OUT.is_file():
    OUT.write_text("", encoding="utf-8")   # it is in its own list

lists = {}
for name, files in (("pages", pages), ("python", python)):
    files = sorted(set(files))
    missing = [f for f in files if not (ROOT / f).is_file()]
    if missing:
        sys.exit("Not found: " + ", ".join(missing))
    # text files count the same with Windows and Unix line ends
    lists[name] = [[f, len((ROOT / f).read_bytes().replace(b"\r\n", b"\n")) if f.endswith((".html", ".js", ".css", ".ipynb", ".json", ".csv", ".txt")) else (ROOT / f).stat().st_size] for f in files]

text = "/* written by tools/build_offline.py: [file, bytes] */\nwindow.AI_OFFLINE = " + json.dumps(lists, indent=0, ensure_ascii=False).replace("[\n", "[").replace("\n]", "]").replace(",\n", ",").replace("],[", "],\n[") + ";\n"
for name in lists:
    print(f"{name}: {len(lists[name])} files, {sum(b for _, b in lists[name]) / 1e6:.1f} MB")
if "--check" in sys.argv:
    # names only: sizes change with every edit and only steer the progress bar
    was = re.findall(r'\["([^"]+)",', OUT.read_text(encoding="utf-8")) if OUT.is_file() else []
    now = [f for name in lists for f, _ in lists[name]]
    if was != now:
        sys.exit("book/data/offline-files.js is out of date. Run: python Coding/AI_study/tools/build_offline.py")
    print("offline-files.js is up to date")
else:
    OUT.write_text(text, encoding="utf-8", newline="\n")
