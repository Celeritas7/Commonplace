#!/usr/bin/env python3
"""Python lessons - voice preview. Hear one lesson passage in your device's built-in voice and in several
Azure neural voices, side by side, before generating audio for all 32 lessons.

Uses the same environment variables as KG Chart's gen_kg_audio.py (set once on the PC, never in the repo):
    AZURE_SPEECH_KEY, AZURE_SPEECH_REGION

    python Coding/Python/tools/voice_preview.py              # make the clips, open the comparison page
    python Coding/Python/tools/voice_preview.py --dry-run    # show what it would do and how many characters

Output: voice-preview/ next to this script (preview.html + one MP3 per voice). Nothing is uploaded anywhere.
Cost: about 600 characters per voice, roughly 5,000 in total - under 1% of Azure's free monthly 500,000.
Running it again only makes clips that are missing (add --force to remake them).
Standard library only. Python 3.8+.
"""
import argparse
import html
import json
import os
import sys
import urllib.error
import urllib.request
import webbrowser
from pathlib import Path
from xml.sax.saxutils import escape

OUT = Path(__file__).resolve().parent / "voice-preview"
FORMAT = "audio-24khz-48kbitrate-mono-mp3"

# Lesson 1.2, "The mental model" - plain prose plus the kind of code bits every lesson has
TEXT = (
    "Three numeric types, and you will use two of them. "
    "And two divisions, which is the thing to fix in your fingers. "
    "True division always returns a float. 6 / 3 is 2.0, not 2, even when it divides evenly. "
    "Floor division divides and rounds down. 7 // 2 is 3. "
    "This is closest to C's integer division, but not identical. "
    "And for money, use Decimal from the decimal module, which is exact because it works in base 10. "
    "Slower, but a rounding error in a total is not a trade you want."
)

# (voice, label). Voices your region doesn't offer are skipped automatically.
VOICES = [
    ("en-US-AvaMultilingualNeural", "Ava · US · female"),
    ("en-US-AndrewMultilingualNeural", "Andrew · US · male"),
    ("en-US-EmmaMultilingualNeural", "Emma · US · female"),
    ("en-US-BrianMultilingualNeural", "Brian · US · male"),
    ("en-IN-NeerjaNeural", "Neerja · India · female"),
    ("en-IN-PrabhatNeural", "Prabhat · India · male"),
    ("en-GB-SoniaNeural", "Sonia · UK · female"),
    ("en-GB-RyanNeural", "Ryan · UK · male"),
    ("en-US-Ava:DragonHDLatestNeural", "Ava HD · US · female (HD voice, costs more)"),
    ("en-US-Andrew:DragonHDLatestNeural", "Andrew HD · US · male (HD voice, costs more)"),
]


def api(base, key, path, data=None, headers=None):
    h = {"Ocp-Apim-Subscription-Key": key, "User-Agent": "commonplace-voice-preview"}
    h.update(headers or {})
    req = urllib.request.Request(base + path, data=data, headers=h, method="POST" if data else "GET")
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def synth(base, key, voice, locale):
    ssml = (f"<speak version='1.0' xml:lang='{locale}'><voice name='{voice}'>"
            f"{escape(TEXT)}</voice></speak>").encode("utf-8")
    return api(base, key, "/cognitiveservices/v1", ssml,
               {"Content-Type": "application/ssml+xml", "X-Microsoft-OutputFormat": FORMAT})


def page(rows):
    cards = "".join(
        f'<div class="v"><div class="n">{html.escape(label)}</div>'
        f'<audio controls preload="none" src="{html.escape(f)}"></audio></div>' for label, f in rows)
    return f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Voice preview</title>
<style>
body{{margin:0;font:16px/1.55 system-ui,sans-serif;background:#f6f7f4;color:#17201a}}
main{{max-width:760px;margin:0 auto;padding:24px 16px 48px}}
h1{{font-size:30px;line-height:1.1;margin:0 0 6px}} p{{margin:0 0 14px}}
.t{{background:#fff;border:1px solid #d9ded6;border-radius:10px;padding:14px;font-size:15px}}
.v{{background:#fff;border:1px solid #d9ded6;border-radius:10px;padding:12px 14px;margin:10px 0}}
.n{{font-weight:600;margin-bottom:6px}} audio{{width:100%}}
.sp{{display:flex;gap:8px;flex-wrap:wrap;margin:14px 0}} button{{font:inherit;padding:10px 14px;border-radius:8px;border:1px solid #9aa79c;background:#fff;cursor:pointer}}
button.on{{background:#1f5136;color:#fff;border-color:#1f5136}} .dev{{border-color:#c9a227}}
</style></head><body><main>
<h1>Which voice should read the lessons?</h1>
<p>The same Lesson 1.2 passage in each voice. Try them at 0.85× and 1×. The first one is your device's built-in voice, the robotic one.</p>
<div class="t">{html.escape(TEXT)}</div>
<div class="sp" id="sp"><b style="align-self:center">Speed:</b>
<button data-r="0.85">0.85×</button><button data-r="1" class="on">1×</button><button data-r="1.15">1.15×</button></div>
<div class="v dev"><div class="n">Built-in device voice (free, offline, robotic)</div>
<select id="dv" style="width:100%;font:inherit;padding:8px;margin-bottom:8px"></select>
<button id="say">▶ Play</button> <button id="stop">■ Stop</button></div>
{cards}
<p style="margin-top:20px;font-size:14px;color:#56635a">Tell Claude the one you like, e.g. "Andrew at 0.85×". Then all 32 lessons get that voice.</p>
</main><script>
{{
let rate=1;const T={json.dumps(TEXT)};
document.querySelectorAll('#sp button').forEach(b=>b.onclick=()=>{{rate=+b.dataset.r;
 document.querySelectorAll('#sp button').forEach(x=>x.classList.toggle('on',x===b));
 document.querySelectorAll('audio').forEach(a=>a.playbackRate=rate);}});
document.querySelectorAll('audio').forEach(a=>{{a.onplay=()=>{{a.playbackRate=rate;speechSynthesis.cancel();
 document.querySelectorAll('audio').forEach(o=>{{if(o!==a)o.pause();}});}};}});
const dv=document.getElementById('dv');
function fill(){{const vs=speechSynthesis.getVoices().filter(v=>/^en/i.test(v.lang));
 dv.innerHTML=vs.map((v,i)=>'<option value="'+i+'">'+v.name.replace(/[<>&]/g,'')+' ('+v.lang+')</option>').join('')||'<option>No English voice on this device</option>';dv._v=vs;}}
fill();speechSynthesis.onvoiceschanged=fill;
document.getElementById('say').onclick=()=>{{speechSynthesis.cancel();document.querySelectorAll('audio').forEach(o=>o.pause());
 const u=new SpeechSynthesisUtterance(T);u.rate=rate;const v=(dv._v||[])[+dv.value];if(v)u.voice=v;speechSynthesis.speak(u);}};
document.getElementById('stop').onclick=()=>speechSynthesis.cancel();
}}
</script></body></html>"""


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--dry-run", action="store_true", help="no Azure calls; show the plan and character count")
    ap.add_argument("--force", action="store_true", help="remake clips that already exist")
    ap.add_argument("--no-open", action="store_true", help="do not open the page in the browser")
    ap.add_argument("--base", help=argparse.SUPPRESS)  # testing only
    a = ap.parse_args()

    key, region = os.environ.get("AZURE_SPEECH_KEY"), os.environ.get("AZURE_SPEECH_REGION")
    print(f"Passage: {len(TEXT)} characters per voice, up to {len(VOICES)} voices "
          f"= at most {len(TEXT) * len(VOICES):,} characters (free tier: 500,000 a month)")
    if a.dry_run:
        print("Region:", region or "(AZURE_SPEECH_REGION not set)", "| key:", "set" if key else "NOT SET")
        for v, label in VOICES:
            print("  ", v, "-", label)
        return
    if not key or not region:
        sys.exit("Set AZURE_SPEECH_KEY and AZURE_SPEECH_REGION first (the same ones KG Chart uses).")
    base = a.base or f"https://{region}.tts.speech.microsoft.com"
    OUT.mkdir(exist_ok=True)

    try:  # the voice list call is free; it tells us which voices this region has
        available = {v["ShortName"]: v["Locale"] for v in json.loads(api(base, key, "/cognitiveservices/voices/list"))}
    except urllib.error.HTTPError as e:
        sys.exit(f"Azure refused the key ({e.code}). Check AZURE_SPEECH_KEY matches region '{region}'.")

    rows, used = [], 0
    for voice, label in VOICES:
        if voice not in available:
            print(f"skip  {voice} (not offered in {region})")
            continue
        f = OUT / (voice.replace(":", "_") + ".mp3")
        if f.exists() and not a.force:
            print(f"have  {voice}")
        else:
            try:
                f.write_bytes(synth(base, key, voice, available[voice]))
                used += len(TEXT)
                print(f"made  {voice}")
            except urllib.error.HTTPError as e:
                print(f"fail  {voice}: {e.code} {e.read()[:150]!r}")
                continue
        rows.append((label, f.name))

    (OUT / "preview.html").write_text(page(rows), encoding="utf-8")
    print(f"\n{len(rows)} voices ready. Used {used:,} characters this run.")
    print("Page:", OUT / "preview.html")
    if not a.no_open:
        webbrowser.open((OUT / "preview.html").as_uri())


if __name__ == "__main__":
    main()
