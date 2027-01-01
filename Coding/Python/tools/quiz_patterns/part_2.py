"""Part II: decisions and loops (lessons 2.1 to 2.5)."""
from .core import *

# ---------------------------------------------------------------- 2.1 if / elif / else


@pattern("2_1", "first-true", 5)
def _(r):
    hi, lo = sorted(r.sample(range(20, 96, 5), 2), reverse=True)
    x = r.choice([hi, lo, r.randint(1, 100), hi + 1, lo - 1])
    a, b, d = r.choice([("gold", "silver", "none"), ("high", "middle", "low"), ("A", "B", "C")])
    swap = r.random() < .4
    first, second = ((lo, b), (hi, a)) if swap else ((hi, a), (lo, b))
    code = f'x = {x}\nif x >= {first[0]}:\n    print("{first[1]}")\nelif x >= {second[0]}:\n    print("{second[1]}")\nelse:\n    print("{d}")'
    return prints(code, "Python takes the <b>first</b> branch that is true and skips the rest, even if a later one is true too.")


@pattern("2_1", "two-ifs", 3)
def _(r):
    x = r.randint(1, 40)
    a, b = r.sample(range(1, 40), 2)
    k = r.choice(["if", "elif"])
    code = f'x = {x}\nif x > {a}:\n    print("one")\n{k} x > {b}:\n    print("two")\nprint("end")'
    return count(code, ("Two separate <code>if</code> lines are both tested. " if k == "if" else "With <code>elif</code> at most one of the two branches runs. ") + f"{c(f'{x} > {a}')} is {x > a} and {c(f'{x} > {b}')} is {x > b}. The last line always runs.")


@pattern("2_1", "nested", 3)
def _(r):
    age, lim = r.randint(10, 30), r.choice([16, 18, 20, 21])
    ticket = r.choice(["True", "False"])
    code = f'age = {age}\nticket = {ticket}\nif age >= {lim}:\n    if ticket:\n        print("come in")\n    else:\n        print("buy a ticket")\nelse:\n    print("too young")'
    return prints(code, f"First the outer test: {c(f'{age} >= {lim}')} is {age >= lim}. " + ("Only then does it look at <code>ticket</code>." if age >= lim else "So the inner <code>if</code> is never looked at."))


@pattern("2_1", "find-x", 7)
def _(r):
    lo, hi = sorted(r.sample(range(5, 90, 5), 2))
    if hi - lo < 10:
        return None
    code = f'if x < {lo}:\n    print("small")\nelif x < {hi}:\n    print("medium")\nelse:\n    print("large")'
    want = r.choice(["small", "medium", "large"])
    of = lambda v: run(f"x = {v}\n" + code).out
    pool = [lo - 1, lo, lo + 1, hi - 1, hi, hi + 1, lo - 4]
    right = [v for v in pool if of(v) == want]
    wrong = [v for v in pool if of(v) != want]
    r.shuffle(wrong)
    return choose(f"For which <code>x</code> does this print <code>{want}</code>?", code, r.choice(right), wrong, f"{lo} itself is not below {lo}, so it goes on to the next test. The same with {hi}.")


@pattern("2_1", "always-runs", 3)
def _(r):
    x, k = r.randint(1, 30), r.randint(1, 30)
    a, b, d = r.sample(["red", "blue", "green", "pink", "gray"], 3)
    ind = r.random() < .5
    code = f'x = {x}\nif x > {k}:\n    print("{a}")\n{"    " if ind else ""}print("{b}")\nprint("{d}")'
    return count(code, f"{c(f'{x} > {k}')} is {x > k}. Indented lines belong to the <code>if</code>; the others always run.")


@pattern("2_1", "broken-line", 6)
def _(r):
    n, k = r.randint(1, 30), r.randint(1, 30)
    good = [f"n = {n}", f"if n > {k}:", '    print("yes")', "else:", '    print("no")']
    i, bad = r.choice([(1, f"if n > {k}"), (3, "else"), (1, f"if n = {k}:"), (4, 'print("no")'), (2, 'print("yes")')])
    good[i] = bad
    why = {f"if n > {k}": "The line that opens a block needs a colon at the end.", "else": "<code>else</code> needs a colon too.", f"if n = {k}:": "One <code>=</code> gives a name a value. To compare, write <code>==</code>."}.get(bad, "The line after the colon must be indented.")
    return error_line("This does not start at all. Which line has the mistake?", "\n".join(good), why)


@pattern("2_1", "build-it", 3)
def _(r):
    k, x = r.randint(10, 60), r.randint(1, 80)
    a, b = r.choice([("hot", "cold"), ("fast", "slow"), ("full", "free")])
    return order(f"Put the lines in order, so that it prints <code>{a if x > k else b}</code>: <code>{a}</code> is for more than {k}.", f'x = {x}\nif x > {k}:\n    print("{a}")\nelse:\n    print("{b}")',
                 "The test, its indented line, <code>else</code>, and the other indented line. <code>x</code> needs its value before the test.")


# ---------------------------------------------------------------- 2.2 Truthiness and the ternary

@pattern("2_2", "true-or-false", 3)
def _(r):
    v = r.choice(['""', '" "', '"0"', "0", "0.0", "[]", "[0]", "{}", "None", '"False"', "-1", "[[]]", "()", str(r.randint(1, 9)), f'"{r.choice(NAMES)}"', '{"a": 0}', "False", '"None"', "0.1"])
    return choose("What does this print?", f'value = {v}\nif value:\n    print("yes")\nelse:\n    print("no")', run(f"print('yes' if {v} else 'no')").out, ["yes", "no", v if v != '""' else "nothing", "TypeError"],
                  "Empty things, 0 and None count as false. Everything else is true" + (", also a text with a space, a zero or the word False in it." if v.startswith('"') else "; a list with one item is not empty, whatever the item is." if v.startswith("[") else "."))


@pattern("2_2", "ternary", 3)
def _(r):
    n, k = r.randint(0, 20), r.randint(0, 20)
    a, b = r.choice([("big", "small"), ("open", "closed"), ("pass", "fail")])
    t = r.choice([f"n > {k}", f"n >= {n}", "n % 2 == 0", "n", f"n == {k}"])
    return prints(f'n = {n}\nprint("{a}" if {t} else "{b}")', f"The test {c(t)} is {'true' if eval(t) else 'false'}. True takes the value before <code>if</code>, false the value after <code>else</code>.")


@pattern("2_2", "keys-only", 3)
def _(r):
    n, t, a = r.choice(NAMES), r.choice(CITIES), r.randint(20, 60)
    x = r.choice(['"name"', '"city"', '"age"', f'"{n}"', f'"{t}"', str(a), '"Name"', '"street"'])
    return choose("What does this print?", f'person = {{"name": "{n}", "city": "{t}", "age": {a}}}\nprint({x} in person)', x in ('"name"', '"city"', '"age"'), ["True", "False", "KeyError", x.strip('"')], "<code>in</code> looks only at the keys of a dictionary, never at the values, and capitals count.")


@pattern("2_2", "zero-trap", 5)
def _(r):
    v = r.choice(["0", "0", "None", str(r.randint(1, 30)), "0.0", f"{r.randint(1, 9)}.5"])
    test = r.choice(["reading", "reading is not None"])
    code = f'reading = {v}\nif {test}:\n    print(f"got {{reading}}")\nelse:\n    print("nothing")'
    return prints(code, f"<code>if reading</code> asks if the value counts as true, and {c(v)} {'does' if eval(v) else 'does not'}. A real 0 is treated as if nothing was there." if test == "reading" else "<code>is not None</code> asks only if there is a value. A 0 is one, <code>None</code> is not.")


@pattern("2_2", "count-true", 7)
def _(r):
    pool = ["0", "1", '""', '"a"', "None", "[]", "[0]", '"0"', "-2", "False", "True", "0.0", '" "']
    vals = r.sample(pool, 5)
    return prints(f"count = 0\nfor v in [{', '.join(vals)}]:\n    if v:\n        count += 1\nprint(count)", "True ones here: " + ", ".join(c(v) for v in vals if eval(v)) + ".")


@pattern("2_2", "equals-true", 6)
def _(r):
    v = r.choice(["1", "2", "5", "0", "True", "1.0", '"yes"', "3", "[1]", "False"])
    t = r.choice(["x == True", "x"])
    return choose("What does this print?", f'x = {v}\nprint("on" if {t} else "off")', run(f'x = {v}\nprint("on" if {t} else "off")').out, ["on", "off", "True", "TypeError"],
                  "<code>x == True</code> is right only for True, 1 and 1.0. Any other value is not equal to True, even if it counts as true." if t != "x" else "<code>if x</code> accepts everything that is not empty, 0, None or False.")


@pattern("2_2", "short-form", 8)
def _(r):
    a, b = r.choice([("full", "empty"), ("yes", "no"), ("busy", "free")])
    items = r.choice([[], r.sample(THINGS, 2)])
    w = a if items else b
    return choose_code(f"Which line prints <code>{a}</code> when the list has something in it, and <code>{b}</code> when it is empty? Here it must print <code>{w}</code>.", f'print("{a}" if items else "{b}")',
                       [f'print("{b}" if items else "{a}")', f'print("{a}" if not items else "{b}")', f'print("{a}" if items == True else "{b}")' if items else f'print("{a}" if items is not None else "{b}")', f'print("{b}" if len(items) > 0 else "{a}")'],
                       "A list with items counts as true, an empty one as false. In reading order: this value, if the test is true, else that value.", w, f"items = {items}\n")


# ---------------------------------------------------------------- 2.3 for loops and range

def _range(r):
    a, s = r.randint(0, 9), r.choice([1, 2, 3, 4])
    b = a + r.randint(4, 15)
    return r.choice([(f"range({b})", range(b)), (f"range({a}, {b})", range(a, b)), (f"range({a}, {b}, {s})", range(a, b, s)), (f"range({b}, {a}, -{s})", range(b, a, -s))])


@pattern("2_3", "last-number", 4)
def _(r):
    t, v = _range(r)
    return last(f"for i in {t}:\n    print(i)", "The stop number itself is never used. With a step, count on until the next number would reach or pass the stop.")


@pattern("2_3", "how-many", 4)
def _(r):
    t, v = _range(r)
    return count(f"for i in {t}:\n    print(i)", f"The numbers are {', '.join(map(str, v))}. The stop is not one of them.")


@pattern("2_3", "sum-up", 3)
def _(r):
    a = r.randint(0, 4)
    b = a + r.randint(3, 5)
    s = r.choice([1, 1, 2])
    t = f"range({a}, {b}{'' if s == 1 else ', 2'})"
    return prints(f"total = 0\nfor i in {t}:\n    total += i\nprint(total)", f"It adds {' + '.join(map(str, range(a, b, s)))}.")


@pattern("2_3", "enumerate", 3)
def _(r):
    w = r.sample(THINGS, r.randint(3, 4))
    st = r.choice([0, 0, 1, 10])
    return last(f"for i, item in enumerate({w}{f', start={st}' if st else ''}):\n    print(i, item)", f"<code>enumerate</code> gives the position and the item. Counting starts at {st}.")


@pattern("2_3", "zip-short", 3)
def _(r):
    w, q = r.sample(THINGS, r.randint(2, 5)), numbers(r, r.randint(2, 5), 1, 50)
    f = r.choice([count, last])
    return f(f"names = {w}\namounts = {q}\nfor n, a in zip(names, amounts):\n    print(n, a)", "<code>zip</code> takes one from each list and stops when the shorter one is finished.")


@pattern("2_3", "which-range", 6)
def _(r):
    a, s = r.randint(0, 6), r.choice([1, 2, 3, 5])
    n = r.randint(3, 5)
    v = [a + s * i for i in range(n)]
    e = v[-1] + 1
    f = lambda x, y: f"print(list(range({x}, {y}{'' if s == 1 else f', {s}'})))"
    return choose_code(f"Which one gives <code>{v}</code>?", f(a, e), [f(a, v[-1]), f(a + 1, e), f(a, e + s), f"print(list(range({e})))"], f"Start at {a}, and stop after {v[-1]}, so the stop must be bigger than {v[-1]}.", str(v))


@pattern("2_3", "after-the-loop", 6)
def _(r):
    n = numbers(r, r.randint(3, 5), 1, 30)
    k = r.randint(1, 9)
    return prints(f"for n in {n}:\n    x = n + {k}\nprint({r.choice(['n', 'x', 'n + x'])})", f"After the loop the names keep their last values: <code>n</code> is {n[-1]} and <code>x</code> is {n[-1] + k}.")


@pattern("2_3", "total-order", 3)
def _(r):
    w, q = r.sample(THINGS, 2), numbers(r, 2, 2, 30)
    return order("Put the lines in order, so that it adds up the amounts and prints each name on the way, then the total.",
                 f'total = 0\nfor name, amount in zip({w}, {q}):\n    total += amount\n    print(name, total)\nprint("total", total)', "The total starts at 0 before the loop. In the loop it grows first and is printed with the name after that. The last line is not indented.")


# ---------------------------------------------------------------- 2.4 while loops

@pattern("2_4", "how-often", 2)
def _(r):
    a, s = r.randint(0, 5), r.randint(1, 4)
    b = a + r.randint(4, 14)
    op = r.choice(["<", "<="])
    return count(f"n = {a}\nwhile n {op} {b}:\n    print(n)\n    n += {s}", f"It starts at {a} and goes up by {s} as long as {c(f'n {op} {b}')}.")


@pattern("2_4", "before-or-after", 5)
def _(r):
    a, b = r.randint(0, 4), r.randint(6, 12)
    s = r.randint(1, 3)
    body = [f"    n += {s}", "    print(n)"]
    if r.random() < .4:
        body.reverse()
    return last(f"n = {a}\nwhile n < {b}:\n" + "\n".join(body), "The test is made only at the top. " + ("Here <code>n</code> grows before it is printed, so the last value can reach the limit or pass it." if "+=" in body[0] else "Here <code>n</code> is printed before it grows, so the last value is below the limit."))


@pattern("2_4", "value-after", 3)
def _(r):
    a, b, s = r.randint(0, 5), r.randint(8, 25), r.randint(2, 5)
    return prints(f"n = {a}\nwhile n < {b}:\n    n += {s}\nprint(n)", f"The loop ends when <code>n &lt; {b}</code> is false, so <code>n</code> is the first value that is {b} or more.")


@pattern("2_4", "add-until", 3)
def _(r):
    lim = r.randint(8, 30)
    return prints(f"total = 0\nn = 1\nwhile total < {lim}:\n    total += n\n    n += 1\nprint({r.choice(['total', 'n', 'total, n'])})", f"The totals are 1, 3, 6, 10, 15, 21, 28, 36. It stops at the first one that is {lim} or more, and <code>n</code> has gone up once more.")


@pattern("2_4", "halving", 3)
def _(r):
    n, k = r.randint(20, 200), r.choice([2, 2, 3])
    return prints(f"n = {n}\nsteps = 0\nwhile n > 1:\n    n = n // {k}\n    steps += 1\nprint(steps)", "Follow <code>n</code>: " + _path(n, k) + ".")


def _path(n, k):
    v = [n]
    while n > 1:
        n //= k
        v.append(n)
    return ", ".join(map(str, v))


@pattern("2_4", "ends-or-not", 6)
def _(r):
    a, b = r.randint(0, 5), r.randint(6, 12)
    body, test = r.choice([("    n += 1", f"n < {b}"), ("    m += 1", f"n < {b}"), ("    n -= 1", f"n < {b}"), ("    n -= 1", "n > 0"), ("    n = 1", f"n < {b}"), ("    n += 2", f"n <= {b}"), ("    m = n + 1", f"n < {b}"), ("    n = n * 2 + 1", f"n < {b}"), ("    n += 2", f"n != {b}")])
    code = f"n = {a}\nm = 0\nwhile {test}:\n{body}\nprint(\"done\")"
    x = run(code)
    never = x.error == "TooLong"
    return choose("Does this loop end?", code, "No, it runs for ever" if never else "Yes, and it prints done", ["No, it runs for ever", "Yes, and it prints done", "It stops with an error", "It prints done many times"],
                  f"The test is {c(test)}. " + ("The loop never makes it false." if never else "It is false from the start, so the loop is skipped." if not eval(test, {"n": a}) else f"{c(body.strip())} brings <code>n</code> to a value where it is false."))


@pattern("2_4", "until-word", 3)
def _(r):
    w = r.sample(THINGS, 4)
    k = r.randint(1, 3)
    w.insert(k, "quit")
    return count(f'words = {w}\ni = 0\nwhile words[i] != "quit":\n    print(words[i])\n    i += 1', f"<code>quit</code> is at position {k}. The loop stops there and does not print it.")


@pattern("2_4", "set-test-update", 2)
def _(r):
    a = r.randint(2, 9)
    down = r.random() < .5
    b = r.randint(1, 4)
    return order("Put the lines in order, so that it " + (f"counts down from {a * b} in steps of {b} and then prints go." if down else f"counts from {b} up to {a + b} and then prints go."),
                 f'n = {a * b}\nwhile n > 0:\n    print(n)\n    n -= {b}\nprint("go")' if down else f'n = {b}\nwhile n <= {a + b}:\n    print(n)\n    n += 1\nprint("go")', "Set up, test, work, update. The line without indentation runs when the loop is over.")


# ---------------------------------------------------------------- 2.5 break, continue, patterns

@pattern("2_5", "break-at", 3)
def _(r):
    n, k = numbers(r, 6, 1, 20), r.randint(8, 18)
    first = r.random() < .5
    lines = [f"    if n > {k}:\n        break", "    print(n)"]
    if first:
        lines.reverse()
    return count(f"for n in {n}:\n" + "\n".join(lines), f"<code>break</code> ends the whole loop at the first number above {k}. " + ("No number here is, so the loop runs to the end." if max(n) <= k else "The number is printed before the test, so it still shows." if first else "That number is not printed."))


@pattern("2_5", "skip", 3)
def _(r):
    a, k = r.randint(5, 12), r.randint(2, 4)
    eq = r.choice(["==", "!="])
    return count(f"for n in range({a}):\n    if n % {k} {eq} 0:\n        continue\n    print(n)", f"<code>continue</code> skips the rest of this round. So it prints only the numbers from 0 to {a - 1} that {'do not divide' if eq == '==' else 'divide'} by {k}.")


@pattern("2_5", "break-or-continue", 3)
def _(r):
    n, k = numbers(r, 5, 1, 9), None
    k = r.choice(n)
    w = r.choice(["break", "continue"])
    return prints(f"total = 0\nfor n in {n}:\n    if n == {k}:\n        {w}\n    total += n\nprint(total)", f"<code>break</code> stops at the first {k}; only the numbers before it are added." if w == "break" else f"<code>continue</code> leaves out every {k} and goes on with the next number.")


@pattern("2_5", "loop-else", 5)
def _(r):
    n, k = numbers(r, 4, 1, 15), r.randint(5, 15)
    return choose_output(f'for n in {n}:\n    if n > {k}:\n        print("found", n)\n        break\nelse:\n    print("none")',
                         [("print('none')",), (f'for n in {n}:\n    if n > {k}:\n        print("found", n)\n        break\nprint("none")',), (f'for n in {n}:\n    if n > {k}:\n        print("found", n)',), f"found {n[0]}", f"found {max(n)}", f"found {n[-1]}", f"found {n[1]} / none", "It prints nothing"],
                         f"The <code>else</code> of a loop runs only if there was no <code>break</code>. " + ("No number here is above " + str(k) + "." if max(n) <= k else "Here a number above " + str(k) + " is found, so <code>else</code> is skipped."))


@pattern("2_5", "nested-count", 8)
def _(r):
    a, b = r.randint(2, 5), r.randint(2, 5)
    form = r.choice(["all", "tri", "brk"])
    inner = {"all": f"range({b})", "tri": "range(i)", "brk": f"range({b + 2})"}[form]
    code = f"count = 0\nfor i in range({a}):\n    for j in {inner}:\n" + (f"        if j == {b}:\n            break\n" if form == "brk" else "") + "        count += 1\nprint(count)"
    return prints(code, {"all": f"The inner loop runs fully for each round of the outer one: {a} × {b}.", "tri": f"The inner loop gets longer each time: {' + '.join(map(str, range(a)))}.", "brk": f"<code>break</code> leaves only the inner loop. It counts {b} each time, and the outer loop goes on: {a} × {b}."}[form])


@pattern("2_5", "star-row", 8)
def _(r):
    n, ch = r.randint(3, 6), r.choice("*#x+")
    e = r.choice([f'"{ch}" * i', f'"{ch}" * (i * 2)', f'"{ch}" * (i + 1)'])
    down = r.random() < .5
    rng = f"range({n}, 0, -1)" if down else f"range(1, {n})"
    return last(f"for i in {rng}:\n    print({e})", f"The last <code>i</code> is {1 if down else n - 1}. A text times a number repeats the text.")


@pattern("2_5", "same-line", 8)
def _(r):
    n, s = r.randint(3, 6), r.choice([" ", "-", ","])
    a = r.randint(1, 5)
    return choose_output(f'for i in range({a}, {a + n}):\n    print(i, end="{s}")\nprint("end")', [(f'for i in range({a}, {a + n}):\n    print(i)\nprint("end")',), (f'for i in range({a}, {a + n + 1}):\n    print(i, end="{s}")\nprint("end")',), (f'for i in range({a}, {a + n}):\n    print(i, end="{s}")\nprint()\nprint("end")',), (f'for i in range({a + 1}, {a + n}):\n    print(i, end="{s}")\nprint("end")',)],
                         f"<code>end=\"{s}\"</code> prints {c(s)} in place of a new line, also after the last number. So everything stands on one line.", "What does this print? (<code>/</code> means a new line.)")


@pattern("2_5", "while-skip", 6)
def _(r):
    b = r.randint(4, 8)
    k = r.randint(1, b - 1)
    good = r.random() < .5
    body = ["    n += 1", f"    if n == {k}:", "        continue", "    print(n)"] if good else [f"    if n == {k}:", "        continue", "    print(n)", "    n += 1"]
    code = f"n = 0\nwhile n < {b}:\n" + "\n".join(body)
    x = run(code)
    shown = lambda v: "It prints " + " ".join(map(str, v))
    return choose("What happens?", code, f"It prints {' '.join(x.lines)} and ends" if good else f"It prints {' '.join(map(str, range(k)))} and then hangs",
                  [f"It prints {' '.join(str(v) for v in range(1, b + 1) if v != k)} and ends", f"It prints {' '.join(map(str, range(k)))} and then hangs", f"It prints {' '.join(str(v) for v in range(b) if v != k)} and ends", f"It prints {' '.join(map(str, range(b)))} and ends", "It stops with an error"],
                  f"<code>continue</code> jumps back to the test. " + ("<code>n</code> has already grown, so only the print is skipped." if good else f"The line <code>n += 1</code> is skipped too, so <code>n</code> stays {k} for ever."))


@pattern("2_5", "find-first", 3)
def _(r):
    n, k = numbers(r, 4, 1, 30), r.randint(5, 20)
    if max(n) <= k or len(set(n)) < 4:
        return None
    return order(f"Put the lines in order, so that it prints only the first number above {k}, then done.", f'for n in {n}:\n    if n > {k}:\n        print(n)\n        break\nprint("done")', "The <code>if</code> is in the loop, the print and the <code>break</code> are in the <code>if</code>, and the last line is outside.")
