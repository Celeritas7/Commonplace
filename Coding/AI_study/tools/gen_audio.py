#!/usr/bin/env python3
"""AI / ML notes and chapters - recorded voice. Run on the PC; the browser never calls Azure.

The same method as Coding/Python/tools/gen_lesson_audio.py: one MP3 per sentence that ▶ Listen reads (Azure neural
voice, standard Ava), uploaded to Supabase Storage, then the page is listed in clips.json. Listed pages play these
clips; anything else keeps the device's built-in voice. The sentences are in audio-sentences.json (list_sentences.cjs).
Uses the same environment variables, set once on the PC and never in the repo:
    AZURE_SPEECH_KEY, AZURE_SPEECH_REGION, SUPABASE_SERVICE_KEY

Run from the Commonplace folder:
    python Coding/AI_study/tools/gen_audio.py vectors --dry-run   # sentences and characters, no calls, no keys needed
    python Coding/AI_study/tools/gen_audio.py vectors             # one note gets the recorded voice
    python Coding/AI_study/tools/gen_audio.py ch04 09_Model       # any part of a file name; all matches are recorded
    python Coding/AI_study/tools/gen_audio.py --all               # every note and chapter (about 250,000 characters)
    python Coding/AI_study/tools/gen_audio.py --status            # which pages are recorded, which need an update
    python Coding/AI_study/tools/gen_audio.py --remove vectors    # back to the built-in voice

Running it again only makes clips that are missing. clips.json is saved after every page, so it is safe to stop with
Ctrl+C and start again. Run one copy at a time. Clips are also kept in tools/audio-cache/ (git-ignored).
Azure's free tier allows 20 requests a minute (--all takes about 3.5 hours); the script waits when told to.
Standard library only. Python 3.8+.
"""
import argparse
import json
import os
import sys
import time
import unicodedata
import urllib.error
import urllib.request
from datetime import datetime, timezone
from http.client import HTTPException
from pathlib import Path
from xml.sax.saxutils import escape

SUPABASE_URL = "https://ulgrfumbwjovbjzjiems.supabase.co"   # KG Chart's project, same service key
BUCKET = "vocabulary-assets"
PREFIX = "commonplace/ai_study"
VOICE, VOICE_DIR, VOICE_NAME = "en-US-AvaMultilingualNeural", "ava", "Ava (recorded)"
FORMAT = "audio-24khz-48kbitrate-mono-mp3"
HERE = Path(__file__).resolve().parent
SENTENCES = HERE / "audio-sentences.json"
CACHE = HERE / "audio-cache" / VOICE_DIR


def fnv1a8(text):
    """The clip's name, the same hash as in book/js/listen.js."""
    h = 0x811C9DC5
    for b in " ".join(unicodedata.normalize("NFC", text).split()).encode("utf-8"):
        h = ((h ^ b) * 0x01000193) & 0xFFFFFFFF
    return f"{h:08x}"


def http(url, method="GET", data=None, headers=None, tries=8):
    for n in range(tries):
        req = urllib.request.Request(url, data=data, headers=dict(headers or {}, **{"User-Agent": "commonplace-lesson-audio"}), method=method)
        try:
            with urllib.request.urlopen(req, timeout=90) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 504) and n < tries - 1:
                wait = float(e.headers.get("Retry-After") or 0) or min(60, 5 * 2 ** n)
                print(f"      (busy: {e.code}, waiting {wait:.0f}s)")
                time.sleep(wait)
                continue
            raise
        except (OSError, HTTPException) as e:   # no connection, or a reply cut off partway
            if n < tries - 1:
                print(f"      (network: {type(e).__name__}, trying again)")
                time.sleep(min(60, 5 * 2 ** n))
                continue
            raise


class Store:
    def __init__(self, base, key):
        self.base, self.h = base, {"apikey": key, "Authorization": f"Bearer {key}"}

    def list(self, folder):
        names, offset = set(), 0
        while True:
            body = json.dumps({"prefix": folder, "limit": 1000, "offset": offset, "sortBy": {"column": "name", "order": "asc"}}).encode()
            page = json.loads(http(f"{self.base}/storage/v1/object/list/{BUCKET}", "POST", body, dict(self.h, **{"Content-Type": "application/json"})))
            names.update(o["name"] for o in page if o.get("name"))
            if len(page) < 1000:
                return names
            offset += 1000

    def put(self, path, data, ctype, cache):
        http(f"{self.base}/storage/v1/object/{BUCKET}/{path}", "POST", data,
             dict(self.h, **{"Content-Type": ctype, "x-upsert": "true", "cache-control": cache}))

    def manifest(self):
        try:
            return json.loads(http(f"{self.base}/storage/v1/object/{BUCKET}/{PREFIX}/clips.json", headers=self.h, tries=1))
        except urllib.error.HTTPError as e:
            if e.code in (400, 404):
                return {}
            raise


def synth(base, key, text):
    ssml = f"<speak version='1.0' xml:lang='en-US'><voice name='{VOICE}'>{escape(text)}</voice></speak>".encode("utf-8")
    return http(f"{base}/cognitiveservices/v1", "POST", ssml,
                {"Ocp-Apim-Subscription-Key": key, "Content-Type": "application/ssml+xml", "X-Microsoft-OutputFormat": FORMAT})


def match(pages, words):
    out = []
    for w in words:
        hits = [k for k in pages if w.lower() in k.lower()]
        if not hits:
            sys.exit(f"No note or chapter has {w!r} in its file name.")
        out += [k for k in hits if k not in out]
    return out


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(errors="replace")   # a Windows console that cannot show θ must not stop the run
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("pages", nargs="*", help="part of a file name, e.g. vectors ch04 09_Model")
    ap.add_argument("--all", action="store_true", help="every note and chapter")
    ap.add_argument("--dry-run", action="store_true", help="count sentences and characters; no calls, no keys needed")
    ap.add_argument("--status", action="store_true", help="show which pages are recorded and complete")
    ap.add_argument("--remove", nargs="+", metavar="PAGE", help="put these pages back on the built-in voice")
    ap.add_argument("--azure-base", help=argparse.SUPPRESS)      # testing only
    ap.add_argument("--supabase-base", help=argparse.SUPPRESS)   # testing only
    a = ap.parse_args()

    pages = json.loads(SENTENCES.read_text(encoding="utf-8"))
    names = list(pages) if a.all else match(pages, a.pages)
    if not names and not a.status and not a.remove:
        ap.error("name at least one page (e.g. vectors), or use --all, --status or --remove")
    items = {k: [(fnv1a8(s), s) for s in pages[k]] for k in names}
    texts = {}
    for rows in items.values():
        for h, s in rows:
            texts.setdefault(h, s)

    if a.dry_run:
        for k, rows in items.items():
            print(f"{k}: {len(rows)} sentences, {sum(len(s) for _, s in rows):,} characters")
        print(f"\nAt most {sum(len(s) for s in texts.values()):,} characters for {len(texts)} clips "
              f"(Azure free tier: 500,000 a month; clips that already exist are not made again).")
        return

    az_key, region, sb_key = (os.environ.get(k) for k in ("AZURE_SPEECH_KEY", "AZURE_SPEECH_REGION", "SUPABASE_SERVICE_KEY"))
    if not sb_key or (names and not (az_key and region)):
        sys.exit("Set AZURE_SPEECH_KEY, AZURE_SPEECH_REGION and SUPABASE_SERVICE_KEY first (the same ones KG Chart uses).")
    store = Store(a.supabase_base or SUPABASE_URL, sb_key)
    folder = f"{PREFIX}/{VOICE_DIR}"
    try:
        have = {n[:-4] for n in store.list(folder) if n.endswith(".mp3")}
    except urllib.error.HTTPError as e:
        sys.exit(f"Supabase refused the request ({e.code}). Check SUPABASE_SERVICE_KEY is KG Chart's service key.")
    man = store.manifest()
    on = dict(man.get("pages") or {})

    def save():
        m = {"name": VOICE_NAME, "voice": VOICE, "dir": VOICE_DIR, "pages": dict(sorted(on.items())),
             "clips": sorted(have), "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds")}
        store.put(f"{PREFIX}/clips.json", json.dumps(m).encode("utf-8"), "application/json", "max-age=60")

    for k in match(on, a.remove) if a.remove else []:
        on.pop(k, None)
        print(f"{k}: back to the built-in voice")

    if names:
        todo = [h for h in texts if h not in have]
        print(f"{len(texts)} clips needed, {len(texts) - len(todo)} already uploaded, {len(todo)} to make "
              f"({sum(len(texts[h]) for h in todo):,} characters).")
        base = a.azure_base or f"https://{region}.tts.speech.microsoft.com"
        CACHE.mkdir(parents=True, exist_ok=True)
        done = 0
        for p, (k, rows) in enumerate(items.items(), 1):
            print(f"Page {p} of {len(items)}: {k}")
            for h, s in rows:
                if h in have:
                    continue
                f = CACHE / f"{h}.mp3"
                try:
                    if not f.exists():
                        f.write_bytes(synth(base, az_key, s))
                    store.put(f"{folder}/{h}.mp3", f.read_bytes(), "audio/mpeg", "max-age=31536000, immutable")
                    have.add(h)
                    done += 1
                    print(f"  [{done}/{len(todo)}] {s[:80]}")
                except urllib.error.HTTPError as e:
                    print(f"  FAILED {e.code} {e.read()[:160]!r}: {s[:60]}")
                    if e.code in (401, 403):
                        sys.exit("Key refused. Check the key matches the region / the Supabase project, then run again.")
                except (OSError, HTTPException) as e:   # still failing after the retries: leave it for the next run
                    print(f"  FAILED {type(e).__name__}: {s[:60]}")
            missing = sum(1 for h, _ in rows if h not in have)
            if missing:
                print(f"  {missing} clips missing - NOT switched on yet. Run again to finish it.")
            else:
                on[k] = datetime.now(timezone.utc).isoformat(timespec="seconds")
                print("  recorded voice ON")
            save()
    elif a.remove:
        save()

    if names or a.remove:
        print(f"clips.json: {len(on)} of {len(pages)} pages on the recorded voice, {len(have)} clips. "
              "Open a page and press Listen (it can take a minute to show).")

    if a.status:
        print(f"{len(on)} of {len(pages)} pages on the recorded voice.")
        for k in pages:
            if k in on:
                miss = sum(1 for s in pages[k] if fnv1a8(s) not in have)
                print(f"  ON  {k}" + (f", {miss} sentences changed since (built-in voice for those) - run it again" if miss else ""))


if __name__ == "__main__":
    main()
