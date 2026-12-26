"""What ▶ Listen reads in a Python lesson, worked out from the lesson HTML without a browser.

Must give the same items, in the same order, as lib/lesson-audio.js buildQueue() + spoken() on top of
lib/lesson-reader.js's sentence wrapping. tests/lesson-audio-browser.cjs checks that for every lesson.
The clip for an item is <fnv1a8(item)>.mp3, the same hash as KG Chart's audio (FNV-1a 32-bit over the UTF-8 of
the NFC, whitespace-collapsed text), computed the same way in lib/lesson-audio.js.

    python Coding/Python/tools/lesson_sentences.py 1.2           # print lesson 1.2's items with their hashes
    python Coding/Python/tools/lesson_sentences.py --json        # every lesson -> {file: [[hash, text], ...]}
Standard library only.
"""
import json
import re
import sys
import unicodedata
from html.parser import HTMLParser
from pathlib import Path

LESSONS = Path(__file__).resolve().parent.parent / "lessons"
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}
# lesson-audio.js SKIP, as (tag, class, id, attribute) tests; the toolbar/panel ones are added by scripts, not in the HTML
SKIP_TAGS = {"nav", "header", "footer", "pre"}
SKIP_CLASSES = {"lr-ui", "lr-sheet", "lsd", "la-bar", "topbar", "crumb", "code", "toast", "eol", "opts", "quiz-opts"}
SKIP_IDS = {"cpq-root", "cpx-panel", "cpx-rsmenu"}
# lesson-reader.js leaves blocks inside these unwrapped
BLOCK_SKIP_TAGS = {"pre", "code", "nav", "header", "footer"}
BLOCK_SKIP_CLASSES = {"lr-ui", "lr-sheet", "lsd"}
NOT_RENDERED = {"script", "style", "template", "noscript", "head", "title"}
INITIAL = re.compile(r"\s*[A-Z]\.\s*")                          # a "sentence" that is only an initial
ENDS_INITIAL = re.compile(r"(^|[^A-Za-z0-9])[A-Z]\.\s*$")
END = re.compile(r'([.!?…]["”’)]?)(\s+)')


class Node:
    __slots__ = ("tag", "attrs", "kids", "parent", "text")

    def __init__(self, tag, attrs=None, parent=None, text=None):
        self.tag, self.attrs, self.kids, self.parent, self.text = tag, dict(attrs or {}), [], parent, text

    @property
    def classes(self):
        return set((self.attrs.get("class") or "").split())

    def ancestors(self):  # self first, like Element.closest()
        n = self
        while n is not None:
            if n.tag != "#text":
                yield n
            n = n.parent

    def walk(self):
        yield self
        for k in self.kids:
            yield from k.walk()

    def content(self):
        return "".join(n.text for n in self.walk() if n.tag == "#text")


class Tree(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = self.cur = Node("#root")

    def handle_starttag(self, tag, attrs):
        n = Node(tag, attrs, self.cur)
        self.cur.kids.append(n)
        if tag not in VOID:
            self.cur = n

    def handle_startendtag(self, tag, attrs):
        self.cur.kids.append(Node(tag, attrs, self.cur))

    def handle_endtag(self, tag):
        n = self.cur
        while n is not None and n.tag != tag:
            n = n.parent
        if n is not None and n.parent is not None:
            self.cur = n.parent

    def handle_data(self, data):
        if self.cur.tag not in NOT_RENDERED:
            self.cur.kids.append(Node("#text", parent=self.cur, text=data))


def skipped(n):
    for a in n.ancestors():
        if (a.tag in SKIP_TAGS or a.classes & SKIP_CLASSES or a.attrs.get("id") in SKIP_IDS
                or "hidden" in a.attrs or a.attrs.get("aria-hidden") == "true"):
            return True
    return False


def gap(a, b, texts):
    """What lesson-audio.js gap() puts between two pieces (text nodes) of one sentence."""
    if a is b:
        return ""
    return " " if any(re.search(r"\s", n.text) for n in texts[texts.index(a) + 1:texts.index(b)]) else ""


def join_initials(rows):
    """lesson-audio.js joinInitials(): [(block or None for a heading, text), ...] -> [text, ...]"""
    out, open_ = [], False
    for block, text in rows:
        one = block is not None and bool(INITIAL.fullmatch(text))
        if out and block is not None and out[-1][0] == block and (open_ or (one and ENDS_INITIAL.search(out[-1][1]))):
            out[-1][1] += " " + text
        else:
            out.append([block, text])
        open_ = one
    return [t for _, t in out]


def items(html):
    """[text, ...] in reading order, before spoken()."""
    t = Tree()
    t.feed(html)
    body = next((n for n in t.root.walk() if n.tag == "body"), t.root)
    # lesson-reader.js: blocks = p, li, blockquote with > 30 characters, no p/li inside, not in code/nav/...
    blocks = [n for n in body.walk() if n.tag in ("p", "li", "blockquote")
              and not any(a.tag in BLOCK_SKIP_TAGS or a.classes & BLOCK_SKIP_CLASSES for a in n.ancestors())
              and len(n.content().strip()) > 30
              and not any(d.tag in ("p", "li") for d in n.walk() if d is not n)]
    span_of = {}   # text node -> [(sentence id, text)], the .lr-s spans it becomes
    for bi, b in enumerate(blocks):
        sid = 0
        for tn in [d for d in b.walk() if d.tag == "#text"]:
            if not tn.text.strip() or id(tn) in span_of:
                continue
            parts, last, txt = [], 0, tn.text
            for m in END.finditer(txt):
                parts.append((txt[last:m.start() + len(m.group(1))], True))
                last = m.end()
            if last < len(txt):
                parts.append((txt[last:], False))
            spans = []
            for p, ends in parts:
                if not p.strip():
                    continue
                spans.append((f"{bi}:{sid}", p))
                if ends:
                    sid += 1
            span_of[id(tn)] = (tn, spans)
    # lesson-audio.js buildQueue(): h1-h3 and sentences in page order
    order, seen = [], set()
    by_id = {}
    for tn, spans in span_of.values():
        for sid, p in spans:
            by_id.setdefault(sid, []).append((tn, p))
    for n in body.walk():
        if n.tag in ("h1", "h2", "h3"):
            if skipped(n) or any(id(d) in span_of for d in n.walk()):
                continue
            h = n.content().strip()
            if h:
                order.append((None, h))
        elif n.tag == "#text" and id(n) in span_of:
            if skipped(n.parent):
                continue
            for sid, _ in span_of[id(n)][1]:
                if sid in seen:
                    continue
                seen.add(sid)
                parts = [(tn, p) for tn, p in by_id[sid] if not skipped(tn.parent)]
                bi = int(sid.split(":")[0])
                texts = [d for d in blocks[bi].walk() if d.tag == "#text"]
                text = "".join((gap(parts[i - 1][0], tn, texts) if i else "") + p for i, (tn, p) in enumerate(parts))
                if text.strip():
                    order.append((bi, text))
    return join_initials(order)


def spoken(t):
    t = re.sub(r"""(^|[^A-Za-z0-9_.)\]"'’”])\.([A-Za-z_][A-Za-z0-9_]*)(\(\))?""", r"\1dot \2", t)   # .append() -> dot append
    t = t.replace("→", " gives ")
    t = re.sub(r"[—–]", ", ", t)
    t = re.sub(r"\s*·\s*", ", ", t)
    return re.sub(r"\s+", " ", t).strip()


def norm(t):
    return " ".join(unicodedata.normalize("NFC", t or "").split())


def fnv1a8(t):
    h = 0x811C9DC5
    for b in norm(t).encode("utf-8"):
        h = ((h ^ b) * 0x01000193) & 0xFFFFFFFF
    return f"{h:08x}"


def lesson_file(lesson):
    """'1.2', '1_2', 'Py_Lesson_1_2' or a path -> Path to the lesson HTML."""
    p = Path(lesson)
    if p.suffix == ".html" and p.exists():
        return p
    lid = re.sub(r"^Py_Lesson_|\.html$", "", lesson).replace(".", "_")
    f = LESSONS / f"Py_Lesson_{lid}.html"
    if not f.exists():
        raise SystemExit(f"No lesson {lesson!r} (looked for {f.name})")
    return f


def lesson_items(lesson):
    """[(hash, spoken text), ...] for one lesson, duplicates kept (same text = same clip)."""
    return [(fnv1a8(s), s) for s in (spoken(t) for t in items(lesson_file(lesson).read_text(encoding="utf-8"))) if s]


def lesson_id(lesson):
    return lesson_file(lesson).stem.replace("Py_Lesson_", "")


def all_lessons():
    return sorted(f.stem.replace("Py_Lesson_", "") for f in LESSONS.glob("Py_Lesson_*.html"))


if __name__ == "__main__":
    if sys.argv[1:] == ["--json"]:
        print(json.dumps({f"Py_Lesson_{l}.html": lesson_items(l) for l in all_lessons()}, ensure_ascii=False))
    elif len(sys.argv) == 2:
        rows = lesson_items(sys.argv[1])
        for h, s in rows:
            print(h, s)
        print(f"{len(rows)} items, {sum(len(s) for _, s in rows):,} characters")
    else:
        sys.exit(__doc__)
