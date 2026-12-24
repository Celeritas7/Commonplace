#!/usr/bin/env python3
"""Python lessons - recorded voice, lesson by lesson. Run on the PC; the browser never calls Azure.

For each lesson you name, makes one MP3 per sentence that ▶ Listen reads (Azure neural voice, standard Ava),
uploads them to Supabase Storage next to KG Chart's audio, and adds the lesson to clips.json. Lessons in clips.json
play these clips; every other lesson keeps the device's built-in voice. Uses the same environment variables as KG
Chart's gen_kg_audio.py, set once on the PC and never in the repo:
    AZURE_SPEECH_KEY, AZURE_SPEECH_REGION, SUPABASE_SERVICE_KEY

    python Coding/Python/tools/gen_lesson_audio.py 1.2 --dry-run   # sentences and characters, no calls, no keys needed
    python Coding/Python/tools/gen_lesson_audio.py 1.2             # lesson 1.2 gets the recorded voice
    python Coding/Python/tools/gen_lesson_audio.py 1.2 1.3 2.1     # several lessons
    python Coding/Python/tools/gen_lesson_audio.py --all           # every lesson (~106,000 characters)
    python Coding/Python/tools/gen_lesson_audio.py --status        # which lessons are recorded, which need an update
    python Coding/Python/tools/gen_lesson_audio.py --remove 1.2    # lesson 1.2 back to the built-in voice

Running it again only makes clips that are missing, so after a lesson is edited, run it for that lesson again.
Clips are also kept in tools/audio-cache/ (git-ignored), so a failed upload never costs characters twice.
Azure's free tier allows 20 requests a minute: about 3 minutes per lesson, the script waits when told to.
Standard library only. Python 3.8+.
"""
import argparse
import json
import os
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from xml.sax.saxutils import escape

sys.path.insert(0, str(Path(__file__).resolve().parent))
from lesson_sentences import all_lessons, lesson_id, lesson_items  # noqa: E402

SUPABASE_URL = "https://ulgrfumbwjovbjzjiems.supabase.co"   # KG Chart's project, same service key
BUCKET = "vocabulary-assets"
PREFIX = "commonplace/python"
VOICE, VOICE_DIR, VOICE_NAME = "en-US-AvaMultilingualNeural", "ava", "Ava (recorded)"
FORMAT = "audio-24khz-48kbitrate-mono-mp3"
CACHE = Path(__file__).resolve().parent / "audio-cache" / VOICE_DIR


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
        except urllib.error.URLError:
            if n < tries - 1:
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


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("lessons", nargs="*", help="lesson numbers, e.g. 1.2 3.4")
    ap.add_argument("--all", action="store_true", help="every lesson")
    ap.add_argument("--dry-run", action="store_true", help="list sentences and characters; no calls, no keys needed")
    ap.add_argument("--status", action="store_true", help="show which lessons are recorded and complete")
    ap.add_argument("--remove", nargs="+", metavar="LESSON", help="put these lessons back on the built-in voice")
    ap.add_argument("--azure-base", help=argparse.SUPPRESS)      # testing only
    ap.add_argument("--supabase-base", help=argparse.SUPPRESS)   # testing only
    a = ap.parse_args()

    names = all_lessons() if a.all else [lesson_id(x) for x in a.lessons]
    if not names and not a.status and not a.remove:
        ap.error("name at least one lesson (e.g. 1.2), or use --all, --status or --remove")
    items = {lid: lesson_items(lid) for lid in names}
    texts = {}
    for rows in items.values():
        for h, s in rows:
            texts.setdefault(h, s)

    if a.dry_run:
        for lid, rows in items.items():
            print(f"Lesson {lid.replace('_', '.')}: {len(rows)} sentences, {sum(len(s) for _, s in rows):,} characters")
        if len(items) == 1:
            for h, s in next(iter(items.values())):
                print(f"   {h}  {s[:110]}")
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
    lessons = dict(man.get("lessons") or {})

    if names:
        todo = [h for h in texts if h not in have]
        chars = sum(len(texts[h]) for h in todo)
        print(f"{len(texts)} clips needed, {len(texts) - len(todo)} already uploaded, {len(todo)} to make ({chars:,} characters).")
        base = a.azure_base or f"https://{region}.tts.speech.microsoft.com"
        CACHE.mkdir(parents=True, exist_ok=True)
        failed = 0
        for n, h in enumerate(todo, 1):
            f = CACHE / f"{h}.mp3"
            try:
                if not f.exists():
                    f.write_bytes(synth(base, az_key, texts[h]))
                store.put(f"{folder}/{h}.mp3", f.read_bytes(), "audio/mpeg", "max-age=31536000, immutable")
                have.add(h)
                print(f"  [{n}/{len(todo)}] {texts[h][:80]}")
            except urllib.error.HTTPError as e:
                failed += 1
                print(f"  [{n}/{len(todo)}] FAILED {e.code} {e.read()[:160]!r}: {texts[h][:60]}")
                if e.code in (401, 403):
                    sys.exit("Key refused. Check the key matches the region / the Supabase project, then run again.")
        stamp = datetime.now(timezone.utc).isoformat(timespec="seconds")
        for lid, rows in items.items():
            missing = sum(1 for h, _ in rows if h not in have)
            if missing:
                print(f"Lesson {lid.replace('_', '.')}: {missing} clips missing - NOT switched on yet. Run again to finish it.")
            else:
                lessons[lid] = stamp
                print(f"Lesson {lid.replace('_', '.')}: recorded voice ON")
    for x in a.remove or []:
        lid = lesson_id(x)
        if lessons.pop(lid, None):
            print(f"Lesson {lid.replace('_', '.')}: back to the built-in voice")

    if names or a.remove:
        man = {"name": VOICE_NAME, "voice": VOICE, "dir": VOICE_DIR, "lessons": dict(sorted(lessons.items())),
               "clips": sorted(have), "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds")}
        store.put(f"{PREFIX}/clips.json", json.dumps(man).encode("utf-8"), "application/json", "max-age=60")
        print(f"clips.json: {len(lessons)} lessons on the recorded voice, {len(have)} clips. "
              "Open a lesson and press Listen (it can take a minute to show).")

    if a.status:
        print(f"Recorded voice: {man.get('name', VOICE_NAME)}. {len(lessons)} of {len(all_lessons())} lessons on it.")
        for lid in all_lessons():
            if lid in lessons:
                miss = sum(1 for h, _ in lesson_items(lid) if h not in have)
                print(f"  {lid.replace('_', '.'):>5}  ON" + (f", {miss} sentences changed since (built-in voice for those) - run it again" if miss else ""))


if __name__ == "__main__":
    main()
