/* One worked solution for each "Your turn" exercise of Part VII, run in the lesson's own Run boxes by
   lesson-run-browser.cjs. [code, what it must print (text or pattern)] */
const r = String.raw;
module.exports = {
  '7_1': [[r`import random
random.seed(1)
def rolls(): return [(random.randint(1, 6), random.randint(1, 6)) for _ in range(5)]
a = rolls(); random.seed(1)
for x, y in a: print(x, y, x + y)
print(a == rolls())`, /^(\d \d \d+\n){5}True\n$/],
  [r`import random
random.seed(1); count = {}
for _ in range(6000):
    n = random.randint(1, 6); count[n] = count.get(n, 0) + 1
print(sorted(count), sum(count.values()), all(850 < v < 1150 for v in count.values()))`, '[1, 2, 3, 4, 5, 6] 6000 True\n'],
  [r`import random
def split_teams(names, k, seed=None):
    mixed = random.Random(seed).sample(names, len(names))
    return [mixed[i::k] for i in range(k)]
names = list("ABCDEFGHIJ"); t = split_teams(names, 3, 5)
print([len(x) for x in t], t == split_teams(names, 3, 5), names == list("ABCDEFGHIJ"), sorted(sum(t, [])) == names)`, '[4, 3, 3] True True True\n']],
  '7_2': [[r`import math
for size in (6, 12, 36):
    n = math.ceil(250 / size); print(size, n, n * size - 250)`, '6 42 2\n12 21 2\n36 7 2\n'],
  [r`import math
def bolt_circle(n, radius):
    return [(round(radius * math.cos(math.radians(i * 360 / n)), 2), round(radius * math.sin(math.radians(i * 360 / n)), 2)) for i in range(n)]
p = bolt_circle(8, 40); print(p[1], all(math.isclose(math.hypot(x, y), 40, abs_tol=0.01) for x, y in p))`, '(28.28, 28.28) True\n'],
  [r`from decimal import Decimal, ROUND_HALF_UP
for s in ("0.125", "2.675", "1.005"): print(s, round(float(s), 2), Decimal(s).quantize(Decimal("0.01"), ROUND_HALF_UP))`, '0.125 0.12 0.13\n2.675 2.67 2.68\n1.005 1.0 1.01\n']],
  '7_3': [[r`from datetime import date, timedelta
b = date(1990, 5, 17); print(b.strftime("%A"), (date.today() - b).days > 13000, b + timedelta(days=20000))`, 'Thursday True 2045-02-17\n'],
  [r`from datetime import datetime
raw = ["2026-03-05 14:10", "2026-03-05 09:40", "2026-03-06 08:00", "2026-03-05 10:00", "2026-03-05 23:59"]
t = sorted(datetime.strptime(s, "%Y-%m-%d %H:%M") for s in raw)
gaps = [int((b - a).total_seconds() // 60) for a, b in zip(t, t[1:])]; print(gaps, max(gaps))`, '[20, 250, 589, 481] 589\n'],
  [r`from datetime import date, timedelta
def working_days(start, end, holidays=()):
    n = 0
    while start <= end:
        n += start.weekday() < 5 and start not in holidays; start += timedelta(days=1)
    return n
print(working_days(date(2026, 3, 2), date(2026, 3, 8)), working_days(date(2026, 3, 2), date(2026, 3, 8), {date(2026, 3, 4)}))`, '5 4\n']],
  '7_4': [[r`from collections import Counter
c = Counter("The bolt and the nut and the pin".lower().split()); print(c.most_common(2), c["gear"])`, "[('the', 3), ('and', 2)] 0\n"],
  [r`from collections import defaultdict
parts = [("B", "nut", 5), ("A", "bolt", 4), ("B", "pin", 2), ("C", "cap", 1), ("A", "clip", 6)]
names, total = defaultdict(list), defaultdict(int)
for s, n, q in parts: names[s].append(n); total[s] += q
for s in sorted(names): print(s, names[s], total[s])`, "A ['bolt', 'clip'] 10\nB ['nut', 'pin'] 7\nC ['cap'] 1\n"],
  [r`from collections import deque
def moving_average(values, size):
    w, out = deque(maxlen=size), []
    for v in values:
        w.append(v)
        if len(w) == size: out.append(sum(w) / size)
    return out
print(moving_average([2, 4, 6, 8, 10], 3))`, '[4.0, 6.0, 8.0]\n']],
  '7_5': [[r`import math
from itertools import combinations
p = list(combinations(["Aya", "Ben", "Chika", "Dev"], 2)); print(p[0], len(p), math.comb(4, 2))`, "('Aya', 'Ben') 6 6\n"],
  [r`from itertools import product
plan = list(product(["steel", "brass", "nylon"], [1, 3], [10, 50, 90]))
keep = [t for t in plan if not (t[1] == 1 and t[2] == 90)]
for n, t in enumerate(keep, 1): print(n, *t)
print(len(plan), len(keep))`, /^1 steel 1 10\n[\s\S]*15 nylon 3 90\n18 15\n$/],
  [r`from datetime import date
from itertools import groupby, pairwise
log = ["2026-03-07 b", "2026-03-05 a", "2026-03-05 c", "2026-03-10 d", "2026-03-07 e", "2026-03-05 f", "2026-03-10 g", "2026-03-10 h"]
key = lambda s: s[:10]; days = [(d, len(list(g))) for d, g in groupby(sorted(log), key)]
print(days); print([(date.fromisoformat(b[0]) - date.fromisoformat(a[0])).days for a, b in pairwise(days)])`, "[('2026-03-05', 3), ('2026-03-07', 2), ('2026-03-10', 3)]\n[2, 3]\n"]],
  '7_6': [[r`import re
print(sorted(set(re.findall(r"[A-Z]-\d+", "B-104 and N-22\nthen A-7, B-104\nand C-300"))))`, "['A-7', 'B-104', 'C-300', 'N-22']\n"],
  [r`import re
for n in ["scan_2026-03-05.pdf", "notes.txt"]:
    m = re.search(r"\d{4}-\d{2}-\d{2}", n)
    print(f"{m.group()}_{n.replace(m.group(), '').replace('_', '')}" if m else "no date")`, '2026-03-05_scan.pdf\nno date\n'],
  [r`import re
def natural_key(name): return [int(p) if p.isdigit() else p for p in re.split(r"(\d+)", name.lower())]
f = ["Notes (10).pdf", "Notes (2).pdf", "Notes (1).pdf"]; print(sorted(f)); print(sorted(f, key=natural_key))`, "['Notes (1).pdf', 'Notes (10).pdf', 'Notes (2).pdf']\n['Notes (1).pdf', 'Notes (2).pdf', 'Notes (10).pdf']\n"]],
  '7_7': [[r`import argparse
p = argparse.ArgumentParser(prog="greet"); p.add_argument("name"); p.add_argument("--times", type=int, default=1); p.add_argument("--shout", action="store_true")
for argv in (["Aya"], ["Ben", "--times", "2"], ["Dev", "--shout"], ["--help"]):
    a = p.parse_args(argv); s = f"Hello {a.name}"
    for _ in range(a.times): print(s.upper() if a.shout else s)`, /^Hello Aya\nHello Ben\nHello Ben\nHELLO DEV\nusage: greet/],
  [r`import logging
for level in (logging.INFO, logging.DEBUG):
    logging.basicConfig(level=level, format="%(levelname)s %(message)s", force=True); total = 0
    for n, row in enumerate(["bolt,40", "nut,x", "pin,2", "cap"], 1):
        try: total += int(row.split(",")[1]); logging.debug("row %d fine", n)
        except (ValueError, IndexError): logging.warning("row %d is bad", n)
    print(total)`, 'WARNING row 2 is bad\nWARNING row 4 is bad\n42\nDEBUG row 1 fine\nWARNING row 2 is bad\nDEBUG row 3 fine\nWARNING row 4 is bad\n42\n'],
  [r`import argparse, logging
from pathlib import Path
def main(argv=None):
    p = argparse.ArgumentParser(); p.add_argument("folder"); p.add_argument("--dry-run", action="store_true"); a = p.parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s", force=True)
    box = Path(a.folder)
    if not box.is_dir(): logging.error("%s does not exist", box); return 1
    for f in sorted(x for x in box.iterdir() if x.is_file()):
        to = box / f.suffix[1:] / f.name; logging.info("%s -> %s", f, to)
        if not a.dry_run: to.parent.mkdir(exist_ok=True); f.replace(to)
    return 0
Path("in7").mkdir(exist_ok=True); (Path("in7") / "a.pdf").touch()
print(main(["nope"]), main(["in7", "--dry-run"]), main(["in7"]), Path("in7/pdf/a.pdf").exists())`, 'ERROR nope does not exist\nINFO in7/a.pdf -> in7/pdf/a.pdf\nINFO in7/a.pdf -> in7/pdf/a.pdf\n1 0 0 True\n']]
};
