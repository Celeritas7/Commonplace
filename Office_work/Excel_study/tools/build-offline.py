#!/usr/bin/env python3
"""Generate/check the standalone Excel pack. No network or package dependencies."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote
import hashlib
import json
import os
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
REPO = ROOT.parents[1]
OUT = ROOT / "offline-assets.json"
LESSONS = {
    "Section_1_Study.html", "Section_2_Study.html", "Section_3_Study.html",
    "Section_4_Study.html", "Section_5_Study.html", "Section_5_Conditional_Formatting.html",
    "Section_5_Lookups.html", "Section_6_Study.html", "Section_6_PivotTables.html",
    "Section_6_Charts.html", "Section_7_Study.html", "Section_7_Transform.html", "Section_7_Combine.html", "Section_7_Refresh.html",
}
IMPORT_DEPENDENCIES = {
    "excel-curriculum.js", "excel-scenarios.js", "formula-syntax.js", "excel-curriculum.css",
    "excel-import-foundations.js", "excel-import-page.js", "excel-import.css",
}
TRANSFORM_DEPENDENCIES = {
    "excel-transform-foundations.js", "excel-transform-page.js", "excel-transform.css",
}
COMBINE_DEPENDENCIES = {
    "excel-combine-foundations.js", "excel-combine-page.js", "excel-combine.css",
}
QUERY_DEPENDENCIES = {
    "excel-query-foundations.js", "excel-query-page.js", "excel-query.css",
}
OUTPUT_DEPENDENCIES = {
    "excel-query-export.js", "excel-tutorial-workbooks.js",
}
SHARED = {REPO / "_lib/gate.js", REPO / "_lib/supabase.js"}
# gate.js derives supabase.js from its own URL; the SDK is not an external CDN.
LOCAL = re.compile(r"(?:index\.html|Section_[1-7]_[A-Za-z_]+\.html|excel-[a-z0-9-]+\.(?:js|css)|formula-syntax\.js|offline-entry\.js|pwa/(?:manifest\.json|icon-(?:192|512)\.png))\Z")
CSS_URL = re.compile(r"""url\(\s*['"]?([^'")\s]+)['"]?\s*\)|@import\s+['"]([^'"]+)['"]""", re.I)

class Resources(HTMLParser):
    def __init__(self):
        super().__init__()
        self.refs = []
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in {"script", "img", "source", "audio", "video", "iframe", "embed"} and a.get("src"):
            self.refs.append(a["src"])
        if tag == "object" and a.get("data"):
            self.refs.append(a["data"])
        if tag == "link" and a.get("href") and set(a.get("rel", "").lower().split()) & {"stylesheet","manifest","icon","apple-touch-icon","preload","modulepreload"}:
            self.refs.append(a["href"])
        if tag == "a" and a.get("href", "").startswith("Section_"):
            self.refs.append(a["href"])

def build():
    paths = {p for p in ROOT.rglob("*") if p.is_file() and LOCAL.fullmatch(p.relative_to(ROOT).as_posix())} | SHARED
    expected = {ROOT / x for x in LESSONS | IMPORT_DEPENDENCIES | TRANSFORM_DEPENDENCIES | COMBINE_DEPENDENCIES | QUERY_DEPENDENCIES | OUTPUT_DEPENDENCIES | {"index.html", "formula-syntax.js", "offline-entry.js", "pwa/manifest.json", "pwa/icon-192.png", "pwa/icon-512.png"}} | SHARED
    if not expected <= paths or not all(p.is_file() for p in expected):
        raise ValueError("Required Excel lesson or dependency is missing")
    actual = {p.name for p in paths if p.parent == ROOT and p.name.startswith("Section_")}
    if actual != LESSONS:
        raise ValueError("Update the required lesson list and worker together: " + repr(actual ^ LESSONS))
    for p in paths:
        if p.resolve() != p or not p.is_relative_to(REPO):
            raise ValueError("Unexpected symlink or path: " + str(p))
        refs = []
        if p.suffix in {".html", ".css"}:
            content = p.read_text(encoding="utf-8")
            if p.suffix == ".html":
                parser = Resources()
                parser.feed(content)
                refs.extend(parser.refs)
            refs.extend(a or b for a, b in CSS_URL.findall(content))
        if p == ROOT / "pwa/manifest.json":
            manifest = json.loads(p.read_text(encoding="utf-8"))
            if manifest["scope"] != "../":
                raise ValueError("Excel installation scope changed")
            refs.append(manifest["start_url"])
            refs.extend(icon["src"] for icon in manifest["icons"])
        for ref in refs:
            u = urlsplit(ref)
            if u.scheme == "data" or not u.path:
                continue
            if u.scheme or u.netloc or u.path.startswith("/"):
                raise ValueError(f"External or absolute offline resource: {p.name} -> {ref}")
            target = (p.parent / unquote(u.path)).resolve()
            if target not in paths:
                raise ValueError(f"Offline resource not inventoried: {p.name} -> {ref}")
    files = []
    for p in paths:
        data = p.read_bytes()
        files.append({"url": os.path.relpath(p, ROOT).replace(os.sep, "/"), "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()})
    files.sort(key=lambda f: f["url"])
    canonical = json.dumps(files, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    # Versions 1 (O4), 2 (F6A) and 3 (F6B) stay readable under the replacement worker.
    # Version 4 adds combine, version 5 repeatable queries, version 6 typed output.
    return {"version": 6, "revision": hashlib.sha256(canonical).hexdigest(), "bytes": sum(f["bytes"] for f in files), "files": files}

def main():
    pack = build()
    rendered = json.dumps(pack, ensure_ascii=False, indent=2) + "\n"
    if "--check" in sys.argv:
        if not OUT.exists() or OUT.read_text(encoding="utf-8") != rendered:
            raise SystemExit("Excel offline inventory is stale. Run python3 Office_work/Excel_study/tools/build-offline.py and commit the result.")
    else:
        OUT.write_text(rendered, encoding="utf-8")
    print(f"Excel offline revision {pack['revision']}: {len(pack['files'])} files / {pack['bytes']:,} bytes")

if __name__ == "__main__":
    main()
