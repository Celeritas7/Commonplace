"""Part VII: standard library toolbox (lessons 7.1 to 7.7)."""
import math, random, re
from datetime import date, datetime, timedelta

from .core import *

# ---------------------------------------------------------------- 7.1 random


@pattern("7_1", "which-function", 2)
def _(r):
    a, k = r.randint(1, 9), r.randint(2, 5)
    b = a + r.randint(5, 30)
    ask, right, wrong, why = r.choice([
        (f"Draw {k} winners from {c('names')}. Nobody wins twice.", f"random.sample(names, {k})", [f"random.choices(names, k={k})", "random.choice(names)", "random.shuffle(names)"], "<code>sample</code> never takes the same item twice."),
        (f"Roll {k} dice. The same number may come again.", f"random.choices(faces, k={k})", [f"random.sample(faces, {k})", "random.choice(faces)", "random.shuffle(faces)"], "<code>choices</code> may repeat an item, as dice do."),
        (f"A decimal between {a} and {b}.", f"random.uniform({a}, {b})", [f"random.random({a}, {b})", f"random.randint({a}, {b})", f"random.choice({a}, {b})"], "<code>uniform</code> gives a decimal between two numbers. <code>random()</code> takes no numbers at all."),
        (f"A whole number from {a} to {b}, both included.", f"random.randint({a}, {b})", [f"random.randrange({a}, {b})", f"random.uniform({a}, {b})", f"random.random({a}, {b})"], "<code>randint</code> counts both ends. <code>randrange</code> stops before the end."),
        ("One name from a list.", "random.choice(names)", ["random.choices(names)", "random.sample(names, 1)", "random.shuffle(names)"], "<code>choice</code> gives one item. The others give a list, or nothing."),
    ])
    return choose(ask + " Which call?", "", right, wrong, why, mono=True)


@pattern("7_1", "never-comes", 2)
def _(r):
    a = r.randint(0, 9)
    b = a + r.randint(4, 12)
    f = r.choice(["randint", "randrange"])
    never = a - 1 if f == "randint" and r.random() < .5 else b + 1 if f == "randint" else b
    can = [a, b - 1, r.randint(a + 1, b - 2)] if f == "randrange" else [a, b, r.randint(a + 1, b - 1)]
    return choose(f"Which number can {c(f'random.{f}({a}, {b})')} <b>never</b> give?", "", never, can, "<code>randint</code> counts both ends." if f == "randint" else "<code>randrange</code> stops before the end, like <code>range</code>.")


@pattern("7_1", "same-seed", 3)
def _(r):
    s, a = r.randint(1, 99), r.randint(20, 90)
    second = r.choice([f"random.seed({s})\n", f"random.seed({s})\n", f"random.seed({s + 1})\n", ""])
    why = "The same seed starts at the same place, so the numbers are the same." if str(s) + ")" in second else "The second time it starts at another place in the long list of numbers." if second else "The seed is set only once. The second list goes on where the first one stopped."
    return prints(f"import random\n\nrandom.seed({s})\nfirst = [random.randint(1, {a}) for _ in range(5)]\n{second}second = [random.randint(1, {a}) for _ in range(5)]\nprint(first == second)", why)


@pattern("7_1", "shuffle-gives-none", 5)
def _(r):
    ws = some(r, THINGS, r.randint(3, 5))
    kept = r.random() < .5
    show = r.choice(["sorted(items)", "len(items)"]) if kept else "items"
    other = not kept and r.random() < .5
    code = f"import random\n\nitems = {ws}\n{'' if kept else 'new = ' if other else 'items = '}random.shuffle(items)\nprint({'new' if other else show})"
    return choose("What does this print?", code, run(code).out, [None, len(ws), str(sorted(ws)), str(ws), "[]"], "<code>shuffle</code> mixes the list that you gave it" + (". All the items are still there." if kept else " and returns <code>None</code>."))


@pattern("7_1", "too-many", 2)
def _(r):
    ws = some(r, NAMES, r.randint(2, 5))
    k = len(ws) + r.choice([-1, 0, 1, 2, 4])
    f = r.choice([f"random.sample(names, {k})", f"random.sample(names, {k})", f"random.choices(names, k={k})"])
    return happens(f"import random\n\nnames = {ws}\ngot = {f}\nprint(len(got))", ["It stops with ValueError", f"It prints {len(ws)}", f"It prints {k}", "It stops with IndexError", "It prints 1"], f"<code>choices</code> may repeat, so it can take as many as you want." if "choices" in f else f"<code>sample</code> never repeats, so it cannot take more than the {len(ws)} names in the list.")


@pattern("7_1", "last-position", 6)
def _(r):
    ws = some(r, THINGS, r.randint(3, 6))
    e, v, why = r.choice([("random.randint(0, len(items))", len(ws), "Both ends count, and there is no item at that position. Sometimes this gives an <code>IndexError</code>."), ("random.randrange(len(items))", len(ws) - 1, "It stops before the end, so it is always a real position."), ("random.randint(0, len(items) - 1)", len(ws) - 1, "Both ends count, and the last position is the length minus one."), ("random.randint(1, len(items))", len(ws), "Both ends count. There is no item at that position, and the first item never comes.")])
    return typed("What is the <b>largest</b> position this can pick?", f"import random\n\nitems = {ws}\ni = {e}", v, why, "Largest: {{1}}")


@pattern("7_1", "right-tool", 6)
def _(r):
    who, n = r.choice(NAMES), r.randint(8, 24)
    ask, right, why = r.choice([
        (f"{who} needs a password of {n} characters that nobody can guess.", "The secrets module", "The numbers of <code>random</code> can be worked out. <code>secrets</code> is made for passwords."),
        (f"The program crashes about once in {n} runs, and {who} wants to see that run again.", "random.seed with a fixed number", "With a fixed seed every run is the same, so the crash comes back."),
        (f"{who} finished testing the lottery. Now it must be different every time.", "No seed at all", "Without a seed, Python starts at another place on each run."),
        (f"{who} wrote a function that uses chance, and no other code may disturb its numbers.", "A generator of its own: random.Random(seed)", "A private generator has its own place in the list of numbers."),
        (f"Every visitor of {who}'s site gets a secret code with {n} signs.", "The secrets module", "A code that protects something must not come from <code>random</code>."),
    ])
    return choose(ask + " What fits?", "", right, ["The secrets module", "random.seed with a fixed number", "No seed at all", "A generator of its own: random.Random(seed)"], why)


@pattern("7_1", "no-repeats", 2)
def _(r):
    n, k = r.randint(8, 60), r.randint(3, 8)
    e = r.choice([f"len(set(random.sample(range({n}), {k})))", f"len(random.choices(range({n}), k={k}))", f"len(random.sample(range({n}), {k}))"])
    return prints(f"import random\n\nprint({e})", f"You ask for {k} numbers and get {k}. " + ("<code>sample</code> never repeats, so the set has the same size." if "set" in e else "Which ones you get is different each time, how many is not."), "There is no seed, but the answer is always the same. What does this print?")


# ---------------------------------------------------------------- 7.2 math


@pattern("7_2", "four-ways", 2)
def _(r):
    x = r.choice([-1, 1, 1]) * (r.randint(1, 30) + r.choice([.1, .2, .3, .7, .8, .9]))
    x = round(x, 1)
    f = r.choice(["math.floor", "math.ceil", "int", "round"])
    return prints(f"import math\n\nprint({f}({x}))", "<code>floor</code> goes down, <code>ceil</code> goes up, <code>int</code> cuts the decimals off, and <code>round</code> goes to the nearest. Below zero, down means away from zero.")


@pattern("7_2", "how-many-boxes", 1)
def _(r):
    k, n = r.randint(5, 24), r.randint(40, 300)
    if n % k == 0:
        return None
    w = r.choice(THINGS)
    ask, right, why = r.choice([
        (f"You have {n} {w}s and boxes for {k}. How many boxes do you need for <b>all</b> of them?", f"math.ceil({n} / {k})", "The rest needs a box too, so round up."),
        (f"You have {n} {w}s and boxes for {k}. How many boxes get <b>full</b>?", f"math.floor({n} / {k})", "A box that is not full does not count, so round down."),
    ])
    return choose(ask, "", right, [f"math.ceil({n} / {k})", f"math.floor({n} / {k})", f"{n} % {k}", f"math.sqrt({n} / {k})"], why, mono=True)


@pattern("7_2", "exact-half", 5)
def _(r):
    n = r.randint(0, 40)
    if r.random() < .5:
        return prints(f"print(round({n}.5))", "An exact half goes to the <b>even</b> neighbour, not always up.")
    a = r.sample(range(0, 20), 3)
    return choose_output(f"print({', '.join(f'round({x}.5)' for x in a)})", [" ".join(str(x + 1) for x in a), " ".join(map(str, a)), " ".join(str(x + (1 - x % 2)) for x in a), " ".join(str(x + x % 2 + (1 if i == 0 else 0)) for i, x in enumerate(a))], "An exact half goes to the <b>even</b> neighbour. So some go up and some go down.")


@pattern("7_2", "cut-or-round", 6)
def _(r):
    """Often a hair under the whole number."""
    for _ in range(50):
        n = r.randint(1, 199)
        x = n / 100
        if int(x * 100) != n:
            break
    else:
        return None
    f = r.choice(["int", "round"])
    return choose(f"What does this print?", f"print({f}({x} * 100))", run(f"print({f}({x} * 100))").out, [n, n - 1, n + 1, f"{n}.0", "0"], f"The multiplication gives {x * 100}, a hair under {n}. " + ("<code>int</code> cuts everything after the point." if f == "int" else "<code>round</code> goes to the nearest whole number."))


@pattern("7_2", "degrees", 6)
def _(r):
    d, f = r.choice([15, 30, 45, 60, 75, 90, 120, 135, 150]), r.choice(["sin", "cos", "tan"])
    if d == 90 and f == "tan":
        return None
    name = {"sin": "sine", "cos": "cosine", "tan": "tangent"}[f]
    return choose(f"Which one gives the {name} of {d} degrees?", "", f"math.{f}(math.radians({d}))", [f"math.{f}({d})", f"math.degrees(math.{f}({d}))", f"math.radians(math.{f}({d}))", f"math.{f}({d}, \"degrees\")"], f"<code>math.{f}</code> expects radians, so convert the angle first. With plain {d} you get no error, only a wrong number.", mono=True)


@pattern("7_2", "close-to-zero", 4)
def _(r):
    a, b, t = r.choice([(.1, .2, .3), (.1, .7, .8), (.2, .4, .6), (.3, .6, .9), (.1, 1.1, 1.2), (.25, .5, .75), (.5, .25, .75)])
    e = r.choice(["h == 0", "math.isclose(h, 0)", "math.isclose(h, 0, abs_tol=1e-9)"])
    return prints(f"import math\n\nh = {a} + {b} - {t}\nprint({e})", f"{c('h')} is {a + b - t}. " + ("It is exactly zero here, because these numbers fit exactly." if a + b - t == 0 else "For a number so near zero you must say how close is close enough, with <code>abs_tol</code>."))


@pattern("7_2", "not-a-number", 6)
def _(r):
    a, b = numbers(r, 2, 2, 40)
    e = r.choice(["x == x", "math.isnan(x)", f"sum([{a}, x, {b}])", f"x + {a}", f"math.isnan({a})", f"{a} == {a}", f"math.isnan(x * {b})", "x != x"])
    return prints(f'import math\n\nx = float("nan")\nprint({e})', "<code>nan</code> is not equal to anything, not even to itself. Every sum with it is <code>nan</code> too. Test with <code>math.isnan</code>.")


@pattern("7_2", "straight-distance", 3)
def _(r):
    (a, b), k = r.choice([(3, 4), (5, 12), (8, 15), (7, 24)]), r.randint(1, 4)
    a, b = a * k, b * k
    return prints(f"import math\n\nprint({r.choice([f'math.hypot({a}, {b})', f'math.sqrt({a * a + b * b})', f'math.sqrt({a * a})', f'math.sqrt({b * b})', f'math.hypot({b}, {a})'])})", "<code>hypot(x, y)</code> is the straight distance, the same as the square root of x² + y². Both give a decimal number, so there is a <code>.0</code>.")


@pattern("7_2", "decimal-money", 3)
def _(r):
    a, b = r.choice([("0.1", "0.2"), ("0.1", "0.7"), ("0.2", "0.4"), ("1.1", "2.2"), ("0.3", "0.6")])
    s = f"{float(a) + float(b):.1f}"
    dec = r.random() < .5
    e = f'Decimal("{a}") + Decimal("{b}") == Decimal("{s}")' if dec else f"{a} + {b} == {s}"
    if dec and r.random() < .5:
        e = f'Decimal("{a}") + Decimal("{b}")'
    return prints(f"from decimal import Decimal\n\nprint({e})", "A <code>Decimal</code> made from a string is exact." if dec else "Floats are only nearly right, so the sum is a tiny bit off. Money uses <code>Decimal</code>.")


# ---------------------------------------------------------------- 7.3 datetime


def day(r):
    return date(r.choice([2024, 2025, 2026, 2027, 2028]), r.randint(1, 12), r.randint(1, 28))


def d3(d):
    return f"date({d.year}, {d.month}, {d.day})"


@pattern("7_3", "add-days", 2)
def _(r):
    d = r.choice([date(r.choice([2024, 2026, 2027, 2028]), 2, r.randint(24, 28)), date(2026, r.choice([4, 6, 9, 11]), r.randint(26, 30)), date(2026, r.choice([1, 3, 5, 12]), r.randint(27, 31))])
    k = r.choice(["days=" + str(r.randint(2, 9)), "weeks=1", "weeks=2"])
    return prints(f"from datetime import date, timedelta\n\nd = {d3(d)}\nprint(d + timedelta({k}))", "A day plus a length gives a new day. Python knows how long each month is, and when February has 29 days: 2024 and 2028 are leap years.")


@pattern("7_3", "days-between", 5)
def _(r):
    y = r.choice([2024, 2026, 2027, 2028])
    a = date(y, r.choice([1, 2, 2, 4, 6]), r.randint(1, 28))
    b = a + timedelta(days=r.randint(5, 40))
    return prints(f"from datetime import date\n\ngap = {d3(b)} - {d3(a)}\nprint(gap.days)", ("Both days are in the same month, so subtract the day numbers." if a.month == b.month else "Count to the end of the first month, then add the days of the next one.") + (f" {y} {'is' if y % 4 == 0 else 'is not'} a leap year." if a.month <= 2 and b.month > 2 else ""))


@pattern("7_3", "which-format", 3)
def _(r):
    d = datetime(2026, r.randint(1, 12), r.randint(13, 28), r.randint(0, 23), r.randint(0, 59))
    fmt = r.choice(["%d.%m.%Y", "%Y/%m/%d", "%Y-%m-%d %H:%M", "%d/%m/%Y %H:%M", "%H:%M %d-%m-%Y", "%Y%m%d"])
    text = d.strftime(fmt)
    swaps = [fmt.replace("%m", "%M") if "%M" not in fmt else fmt.replace("%m", "%_").replace("%M", "%m").replace("%_", "%M"), fmt.replace("%d", "%_").replace("%m", "%d").replace("%_", "%m"), fmt.replace("%Y", "%y"), re.sub(r"[./-]", " ", fmt)]
    for w in swaps:
        try:
            if w != fmt and datetime.strptime(text, w) == datetime.strptime(text, fmt):
                return None
        except ValueError:
            pass
    return choose(f"You read the text {c(text)}. Which format turns it into the right date?", "", fmt, swaps, "<code>%m</code> is the month and <code>%M</code> the minute, <code>%d</code> is the day, and <code>%Y</code> is the year with four digits. Dots, slashes and spaces must match too.", mono=True)


@pattern("7_3", "month-or-minute", 6)
def _(r):
    d = datetime(2026, r.randint(1, 12), r.randint(1, 28), r.randint(0, 23), r.randint(0, 59))
    fmt = r.choice(["%Y-%m-%d", "%Y-%M-%d", "%H:%M", "%H:%m", "%d.%m.%Y", "%d.%M.%Y"])
    return prints(f'from datetime import datetime\n\nt = datetime({d.year}, {d.month}, {d.day}, {d.hour}, {d.minute})\nprint(t.strftime("{fmt}"))', "The five numbers are year, month, day, hour, minute. Small <code>%m</code> is the month, capital <code>%M</code> is the minute. Each has two digits.")


@pattern("7_3", "point-and-length", 2)
def _(r):
    a = day(r)
    b = a + timedelta(days=r.randint(3, 25))
    n = (b - a).days
    e = r.choice(["b - a", "a + b", "b > a", "a == b", "a + timedelta(days=1) > b", f"(b - a).days > {n - 1}", f"b - a > {n}", "a + 1"])
    return happens(f"from datetime import date, timedelta\n\na = {d3(a)}\nb = {d3(b)}\nprint({e})", ["It stops with TypeError", f"It prints {n}", "It prints True", "It prints False", f"It prints {n} days, 0:00:00"][:: r.choice([1, -1])], "Day minus day gives a length of time. Day plus day makes no sense, and a length is not a plain number: both give <code>TypeError</code>. Use <code>.days</code> or a <code>timedelta</code>.")


@pattern("7_3", "how-many-hours", 3)
def _(r):
    h, m = r.randint(6, 14), r.choice([0, 15, 30, 45])
    k = r.choice([30, 60, 90, 120, 150, 180, 270])
    a = datetime(2026, 3, 5, h, m)
    b = a + timedelta(minutes=k)
    div = r.choice([60, 3600])
    return prints(f'from datetime import datetime\n\na = datetime.strptime("{a:%H:%M}", "%H:%M")\nb = datetime.strptime("{b:%H:%M}", "%H:%M")\nprint((b - a).total_seconds() / {div})', f"<code>total_seconds()</code> is the whole length. Divided by {div} it is in {'hours' if div == 3600 else 'minutes'}.")


@pattern("7_3", "what-a-gap-looks-like", 5)
def _(r):
    n = r.randint(2, 60)
    a = day(r)
    b = a + timedelta(days=n)
    show = r.choice(["gap", "gap.days", "type(gap).__name__"])
    return choose_output(f"from datetime import date\n\ngap = {d3(b)} - {d3(a)}\nprint({show})", [f"{n} days, 0:00:00", str(n), "timedelta", f"{n} days", str(b)], "Date minus date is a <code>timedelta</code>, and it prints with its clock time. The plain number is in <code>.days</code>.")


@pattern("7_3", "which-weekday", 2)
def _(r):
    a = date(2026, r.randint(1, 12), r.randint(1, 20))
    k = r.choice([7, 14, 21, 28]) + r.choice([-1, 0, 1, 2])
    return prints(f'from datetime import date, timedelta\n\nd = {d3(a)}      # a {a:%A}\nlater = d + timedelta(days={k})\nprint(later.strftime("%A"))', "After 7, 14, 21 or 28 days it is the same weekday again. Count from there.")


@pattern("7_3", "right-time-tool", 3)
def _(r):
    n, who = r.randint(2, 9), r.choice(NAMES)
    f = r.choice(["report", "log", "scan", "plan"])
    ask, right, why = r.choice([
        (f"{who} wants to know how long a loop of {n} million rounds takes.", "time.perf_counter()", "It is a stopwatch, and it does not care if the PC corrects its clock."),
        (f"You need the date {n} weeks from today.", f"date.today() + timedelta(weeks={n})", "A day plus a length of time is a new day."),
        (f"The text {c(f'{f}_05.03.2026')} ends with a date, and you want to sort by it.", 'datetime.strptime(s, "%d.%m.%Y")', "The <b>p</b> is for parse: text in, date out."),
        (f"The name of a new {f} file must carry today's date, so that the names sort by date.", 'date.today().strftime("%Y-%m-%d")', "The <b>f</b> is for format: date in, text out. Year first, and the names sort by date."),
    ])
    return choose(ask + " What do you use?", "", right, ["time.perf_counter()", 'datetime.strptime(s, "%d.%m.%Y")', 'date.today().strftime("%Y-%m-%d")', f"date.today() + timedelta(weeks={n})"], why, mono=True)


# ---------------------------------------------------------------- 7.4 collections


@pattern("7_4", "count-of-one", 2)
def _(r):
    pool = some(r, THINGS, 4)
    ws = [r.choice(pool[:3]) for _ in range(r.randint(5, 7))]
    look = r.choice(pool)
    return prints(f'from collections import Counter\n\ncount = Counter({ws})\nprint(count["{look}"])', "A <code>Counter</code> says how many of each. For a missing key it answers 0 and gives no error.")


@pattern("7_4", "most-common", 2)
def _(r):
    pool = some(r, THINGS, 3)
    ws = [r.choice(pool) for _ in range(r.randint(6, 8))]
    n = sorted((ws.count(x) for x in pool), reverse=True)
    if n[0] == n[1]:
        return None
    return prints(f"from collections import Counter\n\nwords = {ws}\nprint(Counter(words).most_common(1))", f"<code>most_common(1)</code> gives a list with one pair: the word and how often it came, {n[0]} times.")


@pattern("7_4", "groups", 3)
def _(r):
    files = [f"{x}.{r.choice(['pdf', 'jpg', 'txt'])}" for x in "abcde"[:r.randint(4, 5)]]
    end = r.choice([f.split(".")[1] for f in files])
    e = r.choice([f'groups["{end}"]', f'len(groups["{end}"])', "len(groups)"])
    return prints(f'from collections import defaultdict\n\ngroups = defaultdict(list)\nfor name in {files}:\n    groups[name.split(".")[-1]].append(name)\nprint({e})', "There is one key for each ending, and its value is the list of names with that ending.")


@pattern("7_4", "looking-creates", 5)
def _(r):
    a, b = some(r, ["pdf", "jpg", "txt", "csv", "png"], 2)
    start = r.random() < .5
    look = r.choice([f'if groups["{b}"]:', f'if "{b}" in groups:', f'if groups.get("{b}"):', f'if groups["{b}"]:'])
    return prints("from collections import defaultdict\n\ngroups = defaultdict(list)\n" + (f'groups["{a}"].append("x")\n' if start else "") + f'{look}\n    print("found")\nprint(len(groups))', "Square brackets on a <code>defaultdict</code> make the missing key." if "[" in look else "<code>in</code> and <code>get</code> only look. They make no new key.")


@pattern("7_4", "only-the-last", 3)
def _(r):
    k, n = r.randint(2, 4), r.randint(5, 9)
    xs = numbers(r, n, 1, 30)
    return prints(f"from collections import deque\n\nlast = deque(maxlen={k})\nfor x in {xs}:\n    last.append(x)\nprint({r.choice(['list(last)', 'sum(last)', 'last[0]'])})", f"It holds {k} items and never more. When a new one comes in on the right, the oldest falls off on the left.")


@pattern("7_4", "both-ends", 3)
def _(r):
    xs = some(r, THINGS, 3)
    new = r.choice([w for w in THINGS if w not in xs])
    ops = r.sample([f'd.append("{new}")', "d.popleft()", "d.pop()", f'd.appendleft("{new}")'], 2)
    return prints(f"from collections import deque\n\nd = deque({xs})\n" + "\n".join(ops) + f"\nprint({r.choice(['d[0]', 'd[-1]', 'len(d)'])})", "<code>append</code> and <code>pop</code> work on the right end, <code>appendleft</code> and <code>popleft</code> on the left end.")


@pattern("7_4", "which-container", 2)
def _(r):
    n, w, who = r.randint(3, 20), r.choice(THINGS), r.choice(NAMES)
    boxes = ["Counter", "defaultdict(list)", f"deque(maxlen={n})", "set"]
    ask, i, why = r.choice([
        (f"Which {n} words come most often in a text?", 0, "Counting is the job of <code>Counter</code>, and <code>most_common</code> gives the top ones."),
        (f"How many orders are there for each {w}?", 0, "How many of each: that is a <code>Counter</code>."),
        ("All the parts of each supplier, as lists.", 1, "A new supplier starts with an empty list."),
        (f"{who} wants all file names, grouped by ending.", 1, "Putting things in groups is the job of <code>defaultdict(list)</code>."),
        (f"The last {n} lines of a log, and nothing older.", 2, "<code>maxlen</code> lets the oldest fall off by itself."),
        (f"The average of the newest {n} measurements.", 2, "The window holds the newest values and forgets the rest."),
    ])
    return choose(ask + " Which container fits?", "", boxes[i], boxes, why, mono=True)


@pattern("7_4", "what-is-missing", 3)
def _(r):
    a, b = some(r, THINGS, 2)
    need, have = numbers(r, 2, 4, 20), numbers(r, 2, 2, 20)
    e = r.choice([f'missing["{a}"]', f'missing["{b}"]', "len(missing)"])
    return prints(f"from collections import Counter\n\nneeded = Counter({a}={need[0]}, {b}={need[1]})\non_hand = Counter({a}={have[0]}, {b}={have[1]})\nmissing = needed - on_hand\nprint({e})", "Subtracting keeps only what is above zero. If there is enough, the key is gone and the count is 0.")


@pattern("7_4", "letters-or-words", 6)
def _(r):
    ws = [r.choice(["nut", "pin", "bolt", "gear"]) for _ in range(r.randint(3, 5))]
    look = r.choice([(f'Counter(text.split())["{ws[0]}"]'), f'Counter(text)["{ws[0]}"]', f'Counter(text)["{ws[0][0]}"]', f'Counter(text.split())["{ws[0][0]}"]'])
    return prints(f'from collections import Counter\n\ntext = "{" ".join(ws)}"\nprint({look})', "<code>Counter(text)</code> counts letters, because a loop over a string gives letters. <code>text.split()</code> gives words.")


# ---------------------------------------------------------------- 7.5 itertools


@pattern("7_5", "how-many", 2)
def _(r):
    n, m = r.randint(3, 5), r.randint(2, 4)
    L = "ABCDE"[:n]
    e, why = r.choice([
        (f'product("{L}", {list(range(1, m + 1))})', f"Every letter with every number: {n} times {m}."),
        (f'combinations("{L}", 2)', f"Each of {n} with each other, and every pair only once: {n} × {n - 1} / 2."),
        (f'permutations("{L}", 2)', f"AB and BA both count: {n} × {n - 1}."),
        (f'product("{L}", "{L}")', f"Every letter with every letter, also with itself: {n} × {n}."),
    ])
    return prints(f"from itertools import product, combinations, permutations\n\nprint(len(list({e})))", why)


@pattern("7_5", "which-tool", 2)
def _(r):
    n, w = r.randint(4, 12), r.choice(THINGS)
    ask, right, why = r.choice([
        (f"Every match between {n} teams, and each pair plays once.", "combinations(teams, 2)", "The order does not matter: A against B is the same match as B against A."),
        (f"All ways to give gold, silver and bronze to {n} runners.", "permutations(runners, 3)", "The order matters: who gets gold makes a difference."),
        (f"Every {w} size in every colour.", "product(sizes, colours)", "One from each list, in every way."),
        (f"First the {n} old orders, then the new ones, in one loop.", "chain(old, new)", "<code>chain</code> puts one list after the other."),
        (f"All groups of 3 from {n} people.", "combinations(people, 3)", "In a group, the order does not matter."),
    ])
    kind = right.split("(")[0]
    args = right[right.index("("):]
    first = args.strip("()").split(",")[0]
    other = {"combinations": [f"permutations{args}", f"product({first}, {first})", f"chain({first}, {first})"], "permutations": [f"combinations{args}", f"product({first}, {first})", f"chain({first}, {first})"], "product": [f"chain{args}", f"combinations({first}, 2)", f"permutations({first}, 2)"], "chain": [f"product{args}", f"combinations({first}, 2)", f"permutations({first}, 2)"]}[kind]
    return choose(ask + " Which one?", "", right, other, why, mono=True)


@pattern("7_5", "only-once", 5)
def _(r):
    L = "ABCDE"[:r.randint(3, 4)]
    kept = r.random() < .4
    n = len(L) * (len(L) - 1) // 2
    code = f'from itertools import combinations\n\npairs = {"list(" if kept else ""}combinations("{L}", 2){")" if kept else ""}\na = len(list(pairs))\nb = len(list(pairs))\nprint({r.choice(["a, b", "b", "a + b"])})'
    return prints(code, f"There are {n} pairs. " + ("They are kept in a list, so you can use them again." if kept else "The first <code>list()</code> takes them all, and the second one gets nothing."))


@pattern("7_5", "neighbours", 3)
def _(r):
    xs = numbers(r, r.randint(3, 5), 5, 30)
    e = r.choice(["b - a for a, b in pairwise(xs)", "a + b for a, b in pairwise(xs)", "b > a for a, b in pairwise(xs)"])
    return prints(f"from itertools import pairwise\n\nxs = {xs}\nprint([{e}])", f"<code>pairwise</code> gives each item with the next one, so {len(xs)} items make {len(xs) - 1} pairs.")


@pattern("7_5", "take-a-few", 3)
def _(r):
    a, s, k = r.randint(1, 100), r.randint(2, 25), r.randint(2, 5)
    return prints(f"from itertools import count, islice\n\nprint(list(islice(count({a}, {s}), {k})))", f"<code>count({a}, {s})</code> goes on for ever in steps of {s}. <code>islice</code> takes only the first {k}.")


@pattern("7_5", "groups-of-neighbours", 6)
def _(r):
    days = [r.choice(["Mon", "Tue", "Wed"]) for _ in range(r.randint(5, 7))]
    s = r.random() < .4
    return prints(f"from itertools import groupby\n\ndays = {days}\n{'days.sort()' + chr(10) if s else ''}n = 0\nfor day, group in groupby(days):\n    n += 1\nprint(n)", "The list is sorted first, so each day makes one group." if s else "<code>groupby</code> starts a new group each time the day changes. Only neighbours go together.")


@pattern("7_5", "last-one-fastest", 3)
def _(r):
    a, b = some(r, ["AB", "XY", "PQ", "MN"], 2)
    k = r.randint(1, 3)
    if r.random() < .5:
        b = b + "Z"
    return choose_output(f'from itertools import product\n\nrows = ["".join(p) for p in product("{a}", "{b}")]\nprint(rows[{k}])', [a[i] + b[j] for i, j in r.sample([(i, j) for i in range(2) for j in range(len(b))], 4)], "The <b>last</b> list changes fastest, like the inner loop of two loops. Position 0 is the first one.")


@pattern("7_5", "lazy-or-list", 6)
def _(r):
    L, a = "ABC"[:r.randint(2, 3)], r.randint(1, 9)
    lz, f = r.random() < .5, r.choice([f'combinations("{L}", 2)', f'permutations("{L}", 2)', f'product("{L}", [{a}])', f'chain("{L}", [{a}])'])
    name = f.split("(")[0]
    code = f"from itertools import {name}\n\nx = {f}\nprint({'x' if lz else 'list(x)'})"
    full = run(f"from itertools import {name}\nprint(list({f}))").out
    lazy = f"<itertools.{name} object at 0x...>"
    return choose("What does this print?", code, lazy if lz else full, [full, lazy, "[]", "None"], "You see the maker, not the results. It waits until something asks for them." if lz else "<code>list()</code> asks for all the results.", mono=True)


# ---------------------------------------------------------------- 7.6 re


def part(r):
    return f"{r.choice('ABCKNXZ')}-{r.randint(1, 999)}"


@pattern("7_6", "find-all", 2)
def _(r):
    a, b, low = part(r), part(r), part(r).lower()
    text = r.choice([f"Send {a} and {b}, not {low}.", f"{low} is old, use {a}.", f"{a}, {low}, {b}"])
    pat = r.choice([r"[A-Z]-\d+", r"[A-Z]-\d{2}", r"\d+", r"[a-z]-\d+"])
    got = re.findall(pat, text)
    if len(str(got)) > 32 or not got:
        return None
    return prints(f'import re\n\ntext = "{text}"\nprint(re.findall(r"{pat}", text))', "<code>[A-Z]</code> is one capital letter, <code>\\d+</code> is one or more digits, and <code>\\d{2}</code> is exactly two. <code>findall</code> gives a list with every place that fits.")


@pattern("7_6", "which-pattern", 2)
def _(r):
    kind = r.choice(["code", "time", "date", "phone", "size"])
    pats = {"code": r"[A-Z]-\d+", "time": r"\d{2}:\d{2}", "date": r"\d{4}-\d{2}-\d{2}", "phone": r"\d{3}\s\d{4}", "size": r"M\d+"}
    text = {"code": part(r), "time": f"{r.randint(10, 23)}:{r.randint(10, 59)}", "date": f"2026-{r.randint(1, 12):02}-{r.randint(1, 28):02}", "phone": f"{r.randint(100, 999)} {r.randint(1000, 9999)}", "size": f"M{r.randint(3, 30)}"}[kind]
    assert [k for k, p in pats.items() if re.fullmatch(p, text)] == [kind]
    return choose(f"Which pattern fits the whole text {c(text)}?", "", pats[kind], r.sample([p for k, p in pats.items() if k != kind], 3), "Read a pattern one piece at a time: <code>\\d{2}</code> is two digits, <code>\\s</code> is a space, <code>[A-Z]</code> is one capital letter, and other signs mean themselves.", mono=True)


@pattern("7_6", "greedy", 5)
def _(r):
    a, b = some(r, THINGS, 2)
    o, cl = r.choice([('"', '"'), ("(", ")"), ("[", "]")])
    text = f"use {o}{a}{cl} or {o}{b}{cl}"
    e = "\\" if o != '"' else ""
    lazy = r.random() < .5
    pat = f"{e}{o}.+{'?' if lazy else ''}{e}{cl}"
    code = f"import re\n\ntext = '{text}'\nprint(re.findall(r'{pat}', text))"
    return choose_output(code, [str([f"{o}{a}{cl}", f"{o}{b}{cl}"]), str([f"{o}{a}{cl} or {o}{b}{cl}"]), str([a, b]), str([f"{o}{a}{cl}"])], "<code>.+?</code> takes as little as it can, so it stops at the first closing sign." if lazy else "<code>.+</code> takes as much as it can, up to the last closing sign. <code>.+?</code> would stop early.")


@pattern("7_6", "three-ways-to-check", 6)
def _(r):
    p = part(r)
    text = r.choice([p, p + " or more", "use " + p, p + "x", p])
    f = r.choice(["search", "match", "fullmatch"])
    return prints(f'import re\n\ntext = "{text}"\nprint(bool(re.{f}(r"[A-Z]-\\d+", text)))', "<code>search</code> looks anywhere, <code>match</code> looks only at the start, and for <code>fullmatch</code> the whole text must fit.")


@pattern("7_6", "what-the-brackets-keep", 3)
def _(r):
    y, m, d = r.randint(2020, 2029), r.randint(1, 12), r.randint(1, 28)
    w, k = r.choice(["scan", "report", "photo", "log"]), r.choice([0, 1, 2, 3])
    return prints(f'import re\n\nname = "{w}_{y}-{m:02}-{d:02}.pdf"\nm = re.search(r"(\\d{{4}})-(\\d{{2}})-(\\d{{2}})", name)\nprint(m.group({k or ""}))', "<code>group()</code> is the whole match. <code>group(1)</code> is what the first pair of brackets kept, <code>group(2)</code> the second, and so on.")


@pattern("7_6", "replace", 3)
def _(r):
    a, b, n, k = *some(r, THINGS, 2), r.randint(2, 99), r.randint(100, 999)
    pat, new, text, why = r.choice([
        (r"\d+", "#", f"{a} {n} and {k}", "<code>\\d+</code> is a whole run of digits, so each number becomes one sign."),
        (r"\d", "#", f"{a} {n} {b} {k}", "<code>\\d</code> is a single digit, so each digit becomes one sign."),
        (r"\s+", " ", f"{a}   {b}    {n}", "<code>\\s+</code> is a whole run of spaces, and it becomes one space."),
        (r"\s", "", f"{n} {k} {n}", "Every space is replaced with nothing."),
        (r"^\d+", "", f"{n}{a}{k}", "<code>^</code> means the start of the text, so the digits at the end stay."),
    ])
    return prints(f'import re\n\ntext = "{text}"\nprint(re.sub(r"{pat}", "{new}", text))', why)


@pattern("7_6", "none-or-match", 6)
def _(r):
    w, n = r.choice(THINGS), r.randint(2, 99)
    text = r.choice([f"{w} {n}", w, f"{w} x", f"{n} {w}s"])
    chk = r.random() < .3
    code = f'import re\n\nm = re.search(r"\\d+", "{text}")\n' + (f'print(m.group() if m else "missing")' if chk else "print(m.group())")
    return happens(code, ["It stops with AttributeError", f"It prints {n}", "It prints None", "It prints missing", "It prints nothing"], "There is a number in the text, so there is a match." if re.search(r"\d", text) else "Nothing fits, so <code>search</code> gives <code>None</code>. " + ("The <code>if</code> checks that." if chk else "<code>None</code> has no <code>group</code>. Ask <code>if m:</code> first."))


@pattern("7_6", "which-text-fits", 4)
def _(r):
    a, n = r.choice("ABCDEFG"), r.randint(10, 99)
    p, good, bad, why = r.choice([
        (r"[A-C]\d{2}", f"{r.choice('ABC')}{n}", [f"{r.choice('DEFG')}{n}", f"{r.choice('ABC')}{n}{n}", f"{r.choice('abc')}{n}", f"{n}A"], "One letter from A to C, then exactly two digits."),
        (r"\w+\.pdf", f"scan_{n}.pdf", [f"scan_{n}pdf", ".pdf", f"scan_{n}.txt", f"scan {n}.pdf"], "<code>\\w+</code> is letters, digits and underscores, and <code>\\.</code> is a real dot."),
        (r"\d+\s?mm", f"{n}{r.choice(['', ' '])}mm", ["mm", f"{n}  mm", f"{n}.5 mm", f"{n} cm"], "<code>\\s?</code> is no space or one space, and <code>\\d+</code> needs at least one digit."),
        (r"colou?r\d*", f"colo{r.choice(['', 'u'])}r{r.choice(['', n])}", [f"colouur{n}", f"colou{n}", f"color {n}", "colur"], "<code>u?</code> is no u or one u, and <code>\\d*</code> is none or more digits."),
    ])
    assert re.fullmatch(p, good) and not any(re.fullmatch(p, b) for b in bad)
    return choose(f"Which text fits the whole pattern {c(p)}?", "", good, r.sample(bad, 3), why, mono=True)


# ---------------------------------------------------------------- 7.7 argparse, logging, sys

LEVELS = ["debug", "info", "warning", "error"]


@pattern("7_7", "how-many-shown", 5)
def _(r):
    lv = r.choice(LEVELS)
    calls = [r.choice(LEVELS) for _ in range(r.randint(4, 6))]
    code = f'import logging\n\nlogging.basicConfig(level=logging.{lv.upper()},\n                    format="%(message)s", force=True)\n' + "\n".join(f'logging.{x}("{w}")' for x, w in zip(calls, ["one", "two", "three", "four", "five", "six"]))
    return count(code, f"The order is debug, info, warning, error. {c(lv.upper())} shows itself and everything more serious.", "How many messages do you see?") | {"text": "{{1}} messages"}


PARSER = "import argparse\n\nparser = argparse.ArgumentParser()\n"


@pattern("7_7", "default-or-given", 2)
def _(r):
    d, g, f = r.choice([100, 800, 640, 50]), r.randint(10, 99) * 10, r.choice(["photos", "scans", "inbox"])
    given = r.choice([[f], [f, "--width", str(g)], ["--width", str(g), f]])
    return prints(PARSER + f'parser.add_argument("folder")\nparser.add_argument("--width", type=int, default={d})\nargs = parser.parse_args({given})\nprint({r.choice(["args.width", "args.width", "args.folder"])})', "An option with dashes may be left out, and then you get its default. What has no dashes goes to <code>folder</code>, wherever it stands.")


@pattern("7_7", "a-switch", 2)
def _(r):
    name = r.choice(["dry-run", "keep-old", "no-color", "show-all"])
    f = r.choice(["photos", "scans", "inbox", "parts"])
    on = r.random() < .5
    attr = name.replace("-", "_")
    e = r.choice([f"args.{attr}", f"not args.{attr}", f'"yes" if args.{attr} else "no"'])
    return prints(PARSER + f'parser.add_argument("folder")\nparser.add_argument("--{name}", action="store_true")\nargs = parser.parse_args({[f, "--" + name] if on else [f]})\nprint({e})', "A switch is <code>True</code> if it is there and <code>False</code> if it is not. The dash in its name becomes an underscore.")


@pattern("7_7", "text-or-number", 3)
def _(r):
    n, k = r.randint(2, 30), r.randint(2, 4)
    t = r.random() < .5
    e = r.choice([f"args.n * {k}", f"args.n * {k}", "type(args.n).__name__"])
    return prints(PARSER + f'parser.add_argument("--n"{", type=int" if t else ""})\nargs = parser.parse_args(["--n", "{n}"])\nprint({e})', "<code>type=int</code> turns the typed text into a number." if t else "Everything that is typed arrives as text. Without <code>type=int</code> it stays text.")


@pattern("7_7", "bool-trap", 6)
def _(r):
    v = r.choice(["False", "no", "0", "True", "off", ""])
    name = r.choice(["move", "delete", "save", "dry", "force"])
    return prints(PARSER + f'parser.add_argument("--{name}", type=bool)\nargs = parser.parse_args(["--{name}", "{v}"])\nprint(args.{name})', "<code>bool</code> of a text is <code>True</code> unless the text is empty, so even <code>False</code> and <code>0</code> count as true. Use <code>action=\"store_true\"</code>.")


@pattern("7_7", "exit-code", 3)
def _(r):
    files = [f"{x}.{r.choice(['jpg', 'jpg', 'txt'])}" for x in "abcd"[:r.randint(2, 4)]]
    bad = sum(f.endswith("txt") for f in files)
    form = r.choice(["1 if failed else 0", "failed"])
    return prints(f'def main(files):\n    failed = 0\n    for name in files:\n        if not name.endswith(".jpg"):\n            failed += 1\n    return {form}\n\nprint(main({files}))', f"{bad} of the files failed{'. Zero means that it all worked' if not bad else ', and a number that is not zero means that something went wrong'}.", "Which exit code does <code>main</code> give back?")


@pattern("7_7", "which-level", 3)
def _(r):
    n, f = r.randint(2, 40), r.choice(["scan", "photo", "list", "plan"]) + f"_{r.randint(1, 99)}"
    ask, right, why = r.choice([
        (f"The value of a variable in round {n}. You only need it when you look for a bug.", "log.debug", "Details for finding a bug are debug. Normally nobody sees them."),
        (f"{c(f)} was shrunk to {n * 10}, as planned.", "log.info", "Normal progress is info."),
        (f"{c(f)} is not a picture and was skipped. The other {n} go on.", "log.warning", "Something is odd, but the work can go on."),
        (f"The output folder cannot be written, so none of the {n} files was saved.", "log.error", "The job itself failed."),
    ])
    return choose(ask + " Which call fits?", "", right, [f"log.{x}" for x in LEVELS if f"log.{x}" != right], why, mono=True)


@pattern("7_7", "which-argument", 4)
def _(r):
    n, w = r.randint(2, 12) * 100, r.choice(["width", "height", "limit", "size"])
    opts = {
        "num": f'add_argument("--{w}", type=int, default={n})', "switch": 'add_argument("--dry-run", action="store_true")',
        "many": 'add_argument("files", nargs="+")', "one": 'add_argument("folder")',
    }
    ask, k, why = r.choice([
        (f"A number that is {n} if nobody gives it.", "num", "Dashes make it an option, <code>type=int</code> makes it a number, and <code>default</code> fills it in."),
        ("Something that is either there or not.", "switch", "That is a switch: <code>action=\"store_true\"</code>."),
        (f"One file or more, such as {c(f'a_{n}.jpg b_{n}.jpg')}.", "many", "<code>nargs=\"+\"</code> means one or more."),
        (f"One folder that must be given, such as {c(f'photos_{n}')}.", "one", "Without dashes it is required."),
    ])
    return choose(ask + " Which line fits?", "", opts[k], [v for x, v in opts.items() if x != k], why, mono=True)


@pattern("7_7", "how-it-ends", 6)
def _(r):
    n = r.randint(2, 30)
    call, code, why = r.choice([("sys.exit(0)", "0", "Zero means that it worked."), ("sys.exit(1)", "1", "You gave the number yourself. Anything but 0 means that it failed."), ('sys.exit("no files")', "1", "A text is printed, and the exit code is then 1."), ("", "0", "The script simply ends, so the exit code is 0, although it printed an error."), (f"sys.exit({n})", str(n), "You gave the number yourself. Anything but 0 means that it failed.")])
    return typed("What is the exit code of this script?", f'import sys\n\nprint("{r.choice(["failed", "error", "could not read"])}: {n} files")' + ("\n" + call if call else ""), code, why, "Exit code: {{1}}")
