#!/usr/bin/env python3
"""Writes book/data/search-data.js: the text of every chapter and note, cut at its headings, for the home page's search.

Run it after changing or adding a chapter or a note:      python3 Coding/AI_study/book/build_search.py
Only that one file is written. `--check` writes nothing and fails if the file is out of date.

  window.AI_SEARCH = [[doc, place, heading, text], ...]
    doc    chapter id ("04") or the note's mark name ("geron-ch04"), as in data.js and home-data.js
    place  chapter: section number (reader.html?sec=), or "c40" in a chapter cut into steps: the step starts at cell 40; note: number of the heading among its h1, h2, h3 (#at-)
"""
import html, json, re, sys
from html.parser import HTMLParser
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
OUT = HERE / "data" / "search-data.js"


def squeeze(t):
    t = re.sub(r"\$\$.*?\$\$|\$[^$\n]{1,200}\$|\\\(.*?\\\)", " … ", t, flags=re.S)   # formulas read badly as plain text
    return re.sub(r"(\s*…\s*)+", " … ", re.sub(r"\s+", " ", t)).strip()


def chapters():
    src = (HERE / "data" / "data.js").read_text(encoding="utf-8")
    steps = (HERE / "data" / "steps.js").read_text(encoding="utf-8")
    steps = json.loads(steps[steps.index("window.AI_STEPS =") + 17:].strip().rstrip(";"))
    for cid, title, file in re.findall(r'id:\s*"([^"]+)"[^{}]*?title:\s*"([^"]+)"[^{}]*?file:\s*"([^"]+\.ipynb)"', src) or \
            [(a, c, b) for a, b, c in re.findall(r'id:\s*"([^"]+)"[^{}]*?file:\s*"([^"]+\.ipynb)"[^{}]*?title:\s*"([^"]+)"', src)]:
        cells = json.loads((ROOT / "files" / file).read_text(encoding="utf-8"))["cells"]
        secs, num, cuts = [], 0, {x[0]: x[1:] for x in steps.get(cid, [])}
        for c in cells:                                                       # the same cut as init() in reader.js
            t = "".join(c["source"]).strip()
            if not t:
                continue
            num += 1
            if num in cuts or c["cell_type"] == "markdown" and re.match(r"#{1,2}[^#]", t):
                head, rest = "", t
                if c["cell_type"] == "markdown" and t.startswith("#"):
                    head, _, rest = t.partition("\n")
                named = cuts.get(num) or [re.sub(r"[*`]", "", re.sub(r"^#+\s*", "", head))]
                if cuts.get(num) and head:
                    rest = head + "\n" + rest                                  # its own heading can still be found
                t = rest
                secs.append([named[0], [], "c%d" % num if cuts else len(secs)])
            if not secs:
                secs.append([title, [], 0])
            if c["cell_type"] == "markdown":
                t = re.sub(r"!\[[^\]]*\]\([^)]*\)|<[^>]+>", " ", t)
                t = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", t)
                t = html.unescape(re.sub(r"(?m)^\s*(#+|[*\-+]|>|\|?[\s|:-]+\|)\s*|[*`]", " ", t))
            secs[-1][1].append(t)
        for h, body, place in secs:
            h = re.sub(r"<[^>]+>|!?\[([^\]]*)\]\([^)]*\)", r"\1", h).strip()
            yield [cid, place, re.sub(r"^\d+(\.\d+)*\.?\s+", "", h) or title, squeeze(" ".join(body))]


class Note(HTMLParser):
    SKIP = {"script", "style", "svg", "nav", "footer", "button", "canvas", "select", "output"}
    VOID = {"br", "hr", "img", "input", "meta", "link", "source", "wbr", "col"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack, self.out, self.head = [], [], False

    def handle_starttag(self, tag, attrs):
        if tag in self.VOID:
            return self.text(" ")
        cls = (dict(attrs).get("class") or "").split()
        inside = (self.stack[-1][2] if self.stack else False) or "wrap" in cls
        skip = bool(self.stack and self.stack[-1][1]) or tag in self.SKIP or "topbar" in cls or "book" in cls and tag == "a" or "nrun" in cls
        self.stack.append((tag, skip, inside))
        if inside and tag in ("h1", "h2", "h3"):
            self.out.append(["", ""])
            self.head = True
        elif tag not in ("b", "i", "em", "strong", "code", "a", "span", "sub", "sup"):
            self.text(" ")

    def handle_endtag(self, tag):
        while self.stack:
            if self.stack.pop()[0] == tag:
                break
        if tag in ("h1", "h2", "h3"):
            self.head = False
        elif tag not in ("b", "i", "em", "strong", "code", "a", "span", "sub", "sup"):
            self.text(" ")

    def handle_data(self, d):
        if self.stack and self.stack[-1][2] and not self.stack[-1][1]:
            self.text(d)

    def text(self, d):
        if self.out:
            self.out[-1][0 if self.head else 1] += d


def notes():
    src = (HERE / "data" / "home-data.js").read_text(encoding="utf-8")
    src = src[: src.index("window.AI_DEMOS")]
    for name, path, title, _ in re.findall(r'\["([^"]+)", "([^"]+\.html)", "([^"]+)", "([^"]+)"\]', src):
        page = (ROOT / "notes" / path).read_text(encoding="utf-8")
        if "_sections.js" not in page:                                        # the revision maps are one drawing
            continue
        p = Note()
        p.feed(page)
        for i, (h, body) in enumerate(p.out):
            body = squeeze(body)
            if body:
                yield [name, i, re.sub(r"^\d+\s*·\s*", "", squeeze(h)).replace("…", "").strip(), body]


rows = list(chapters()) + list(notes())
text = "/* Written by book/build_search.py. Do not edit: run that script again. */\nwindow.AI_SEARCH = [\n" + \
    ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in rows) + "\n];\n"
if "--check" in sys.argv:
    if not OUT.exists() or OUT.read_text(encoding="utf-8") != text:
        sys.exit("search-data.js is out of date: run  python3 Coding/AI_study/book/build_search.py")
    print("search-data.js is up to date")
else:
    OUT.write_text(text, encoding="utf-8", newline="\n")
    print(len(rows), "sections of", len({r[0] for r in rows}), "chapters and notes,", len(text) // 1024, "KB")
