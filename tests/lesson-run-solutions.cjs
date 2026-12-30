/* One worked solution for each "Your turn" exercise of Parts VII and VIII, run in the lesson's own Run boxes by
   lesson-run-browser.cjs. [code, what it must print (text or pattern)] */
const r = String.raw;

const QUIZ = r`class Question:
    def __init__(self, text, answer): self.text, self.answer = text, answer
    def check(self, given): return given.strip().lower() == self.answer.lower()
    def prompt(self): return self.text
class Quiz:
    def __init__(self, questions): self.questions, self.number, self.score, self.missed = list(questions), 0, 0, []
    def has_next(self): return self.number < len(self.questions)
    def current(self): return self.questions[self.number]
    def give(self, answer):
        right = self.current().check(answer)
        if not right: self.missed.append(self.current())
        self.score += right; self.number += 1
        return right
    def percent(self): return round(100 * self.score / self.number) if self.number else 0
    def retry(self): return Quiz(self.missed)
`;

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
print(main(["nope"]), main(["in7", "--dry-run"]), main(["in7"]), Path("in7/pdf/a.pdf").exists())`, 'ERROR nope does not exist\nINFO in7/a.pdf -> in7/pdf/a.pdf\nINFO in7/a.pdf -> in7/pdf/a.pdf\n1 0 0 True\n']],
  '8_1': [[r`from datetime import date
from collections import Counter
things = ["a", [1], {"k": 1}, date(2026, 3, 5), Counter("aab")]
for t in things: print(type(t).__name__)
print(sum(isinstance(t, list) for t in things))`, 'str\nlist\ndict\ndate\nCounter\n1\n'],
  [r`def make_account(owner): return {"owner": owner, "balance": 0}
def pay_in(a, n): a["balance"] += n
def pay_out(a, n):
    if n > a["balance"]: raise ValueError("not enough")
    a["balance"] -= n
x, y = make_account("Aya"), make_account("Ben"); pay_in(x, 50); pay_out(x, 20)
try: pay_out(y, 1)
except ValueError as e: print(x["balance"], y["balance"], e)`, '30 0 not enough\n'],
  [r`class Stock:
    def __init__(self, name, amount): self.name, self.amount = name, amount
    def take(self, n):
        if n > self.amount: raise ValueError("not enough " + self.name)
        self.amount -= n
    def put_back(self, n): self.amount += n
    def is_low(self): return self.amount < 10
a, b = Stock("bolts", 12), Stock("nuts", 50); a.take(5); print(a.is_low(), b.is_low()); a.put_back(3); print(a.amount, a.is_low(), b.amount)`, 'True False\n10 False 50\n']],
  '8_2': [[r`class Book:
    def __init__(self, title, author, pages): self.title, self.author, self.pages, self.current_page = title, author, pages, 0
a, b = Book("Dune", "Herbert", 600), Book("Emma", "Austen", 400); a.current_page = 42
for x in (a, b): print(x.title, x.current_page, x.pages)`, 'Dune 42 600\nEmma 0 400\n'],
  [r`class Contact:
    def __init__(self, name, email):
        self.name = name.strip(); self.email = email.strip().lower()
        if "@" not in self.email: raise ValueError("bad address: " + email)
for n, e in [(" Aya ", " AYA@x.org "), ("Ben", "ben.x.org"), ("Dev", "dev@x.org")]:
    try: c = Contact(n, e); print(c.name, c.email)
    except ValueError as err: print(err)`, 'Aya aya@x.org\nbad address: ben.x.org\nDev dev@x.org\n'],
  [r`from dataclasses import dataclass
@dataclass
class Part:
    code: str
    weight: float = 0.0
class Plain:
    def __init__(self, code): self.code = code
print(Part("B-1"), Part("B-1") == Part("B-1"), Plain("B-1") == Plain("B-1"))`, "Part(code='B-1', weight=0.0) True False\n"]],
  '8_3': [[r`class Quiz:
    def __init__(self, question, answer): self.question, self.answer = question, answer
    def result(self, given): return given == self.answer
for q in [Quiz("1+3", 4), Quiz("5+6", 11), Quiz("11+13", 24)]: print(q.question, q.result(q.answer), q.result(0))`, '1+3 True False\n5+6 True False\n11+13 True False\n'],
  [r`class Thermostat:
    def __init__(self): self.target = 20
    def warmer(self): self.target = min(30, self.target + 0.5)
    def cooler(self): self.target = max(5, self.target - 0.5)
    def is_heating(self, room): return room < self.target
    def __repr__(self): return f"Thermostat({self.target})"
t = Thermostat(); print(t, t.is_heating(18))
for _ in range(50): t.warmer()
print(t)
for _ in range(60): t.cooler()
print(t)`, 'Thermostat(20) True\nThermostat(30)\nThermostat(5)\n'],
  [r`from collections import Counter
class Tally:
    def __init__(self): self.added = []
    def add(self, item): self.added.append(item)
    def top(self, n): return Counter(self.added).most_common(n)
    def undo(self):
        if not self.added: raise ValueError("nothing to undo")
        self.added.pop()
t = Tally(); t.add("a"); t.add("b"); t.add("b"); print(t.top(1)); t.undo(); t.undo(); print(t.top(5)); t.undo()
try: t.undo()
except ValueError as e: print(e)`, "[('b', 2)]\n[('a', 1)]\nnothing to undo\n"]],
  '8_4': [[r`class Animal:
    def __init__(self, name): self.name = name
    def speak(self): return "..."
class Dog(Animal):
    def speak(self): return "woof"
class Cat(Animal):
    def speak(self): return "miaow"
for a in [Animal("Bo"), Dog("Rex"), Cat("Tom")]: print(a.name, a.speak())`, 'Bo ...\nRex woof\nTom miaow\n'],
  [r`class Question:
    def __init__(self, text, answer): self.text, self.answer = text, answer
    def check(self, given): return given.strip().lower() == self.answer.lower()
class NumberQuestion(Question):
    def check(self, given):
        try: return float(given) == float(self.answer)
        except ValueError: return False
q = NumberQuestion("3+4", 7); print([q.check(g) for g in ["7", "7.0", " 7 ", "seven", "8"]], Question("Sky?", "Blue").check(" blue "))`, '[True, True, True, False, False] True\n'],
  [r`class Report:
    def header(self): return "== report =="
    def body(self): return ""
    def footer(self): return "== end =="
    def build(self): return "\n".join([self.header(), self.body(), self.footer()])
class Stock(Report):
    def body(self): return "40 bolts"
class Report2:
    def __init__(self, body): self.body = body
    def build(self): return "\n".join(["== report ==", self.body(), "== end =="])
print(Stock().build()); print(Report2(lambda: "40 bolts").build() == Stock().build())`, '== report ==\n40 bolts\n== end ==\nTrue\n']],
  '8_5': [[QUIZ + r`q = Quiz([Question("a", "True"), Question("b", "False"), Question("c", "True")]); print(q.percent())
for a in ("True", "True", " true "): q.give(a)
print(q.percent(), q.has_next())`, '0\n67 False\n'],
  [QUIZ + r`q = Quiz(Question(t, "True") for t in "abcd")
for a in ("True", "False", "no", "true"): q.give(a)
r = q.retry(); print([x.text for x in q.missed], len(r.questions), r.score, r.has_next())`, "['b', 'c'] 2 0 True\n"],
  [QUIZ + r`class ChoiceQuestion(Question):
    def __init__(self, text, answer, options): super().__init__(text, answer); self.options = options
    def prompt(self): return "\n".join([self.text] + [f"  {l}) {o}" for l, o in zip("abcd", self.options)])
    def check(self, given):
        letter = "abcd"[self.options.index(self.answer)]
        return given.strip().lower() == letter or super().check(given)
q = Quiz([Question("Is 7 odd?", "True"), ChoiceQuestion("Loudest?", "Whale", ["Lion", "Whale"]), ChoiceQuestion("Loudest?", "Whale", ["Lion", "Whale"])])
for a in ("true", "B", "whale"): print(q.current().prompt()); print(q.give(a))
print(q.score)`, 'Is 7 odd?\nTrue\nLoudest?\n  a) Lion\n  b) Whale\nTrue\nLoudest?\n  a) Lion\n  b) Whale\nTrue\n3\n']]
};
