"""Part I: values and types (lessons 1.1 to 1.7)."""
from .core import *

# ---------------------------------------------------------------- 1.1 Variables and names


@pattern("1_1", "retie", 3)
def _(r):
    a, b, d = r.sample(range(1, 30), 3)
    x, y = r.choice([("x", "y"), ("old", "new"), ("a", "b")])
    steps = [f"{y} = {x}", f"{x} = {b}"]
    if r.random() < .4:
        steps.reverse()
    if r.random() < .4:
        steps.append(f"{x} = {x} + {d}")
    return prints("\n".join([f"{x} = {a}"] + steps + [f"print({x}, {y})"]),
                  f"{c(y + ' = ' + x)} ties {c(y)} to the value that {c(x)} has at that moment. A later {c(x + ' = ...')} does not change {c(y)}.")


@pattern("1_1", "three-names", 3)
def _(r):
    a, b = r.sample(range(1, 30), 2)
    names = ["a", "b", "c"]
    steps = [f"a = {a}", "b = a", f"a = {b}", "c = a", f"b = c + {r.randint(1, 5)}"]
    if r.random() < .5:
        steps[3:3] = ["a = b"]
    return prints("\n".join(steps + [f"print({', '.join(r.sample(names, 3))})"]), "Go line by line and note the value of each name. <code>=</code> changes only the name on its left.")


@pattern("1_1", "same-list", 5)
def _(r):
    n = numbers(r, 3, 1, 9)
    copy = r.random() < .5
    k = r.randint(10, 30)
    who = r.choice(["a", "b"])
    code = f"a = {n}\nb = a{'.copy()' if copy else ''}\nb.append({k})\nprint(len({who}))"
    return prints(code, "<code>.copy()</code> makes a second list, so only <code>b</code> grows." if copy else "<code>b = a</code> does not copy. Both names point to one list, so both see the new item.")


@pattern("1_1", "append-or-new", 5)
def _(r):
    n = numbers(r, 2, 1, 9)
    k, m = r.sample(range(10, 40), 2)
    new = r.random() < .5
    code = f"a = {n}\nb = a\n" + (f"b = [{k}]\nb.append({m})" if new else f"b.append({k})\na.append({m})") + f"\nprint({r.choice('ab')})"
    return prints(code, "<code>b = [...]</code> ties <code>b</code> to a new list, so <code>a</code> is left alone." if new else "There is one list with two names. Every <code>append</code> shows under both.")


@pattern("1_1", "what-type", 3)
def _(r):
    vals = {"int": str(r.randint(1, 99)), "str": f'"{r.choice([str(r.randint(1, 99)), r.choice(NAMES)])}"', "float": f"{r.randint(1, 9)}.{r.choice([0, 5])}", "list": f"[{r.randint(1, 9)}, {r.randint(1, 9)}]"}
    pick = r.sample(list(vals), 3)
    name = r.choice(["value", "data", "item"])
    code = "\n".join(f"{name} = {vals[p]}" for p in pick) + f"\nprint(type({name}))"
    return choose("What does this print?", code, run(code).out, [f"<class '{t}'>" for t in vals], f"The type belongs to the value, not to the name. The last value of {c(name)} is {c(vals[pick[-1]])}.")


@pattern("1_1", "swap-order", 3)
def _(r):
    a, b = r.sample(range(1, 50), 2)
    x, y = r.choice([("a", "b"), ("left", "right"), ("first", "second")])
    return order(f"Put the lines in order, so that the two values are swapped and it prints <code>{b} {a}</code>.",
                 f"{x}, {y} = {a}, {b}\nsaved = {x}\n{x} = {y}\n{y} = saved\nprint({x}, {y})", f"Save one value first. Without that, {c(x + ' = ' + y)} loses the old {c(x)}.")


@pattern("1_1", "maybe-missing", 6)
def _(r):
    a, b = r.sample(range(1, 30), 2)
    msg = r.choice(["big", "high", "yes", "warm"])
    before = r.random() < .3
    code = ('msg = "none"\n' if before else "") + f'n = {a}\nif n > {b}:\n    msg = "{msg}"\nprint(msg)'
    x = run(code)
    return choose("What happens?", code, "It stops with NameError" if x.error else f"It prints {x.out}", ["It stops with NameError", f"It prints {msg}", "It prints none", "It prints nothing"],
                  f"{c(str(a) + ' > ' + str(b))} is {a > b}. " + ("The name has a value from the first line." if before and a <= b else "So the line in the <code>if</code> never ran, and the name <code>msg</code> does not exist." if x.error else "So the line in the <code>if</code> did run."))


# ---------------------------------------------------------------- 1.2 Numbers and arithmetic

@pattern("1_2", "floor-and-rest", 3)
def _(r):
    b = r.randint(3, 9)
    a = r.randint(b + 1, 60)
    return prints(f"print({a} // {b}, {a} % {b})", f"{b} fits {a // b} times into {a} ({b} × {a // b} = {a // b * b}), and {a % b} is left over.")


@pattern("1_2", "always-float", 3)
def _(r):
    b = r.choice([2, 4, 5])
    a = b * r.randint(2, 9) if r.random() < .6 else r.randint(3, 40)
    op = r.choice(["/", "/", "//"])
    return prints(f"print({a} {op} {b})", "<code>/</code> always gives a float, also when it divides evenly." if op == "/" else "<code>//</code> with two ints gives an int, rounded down.")


@pattern("1_2", "below-zero", 6)
def _(r):
    b = r.randint(2, 6)
    a = r.randint(b + 1, 30)
    if a % b == 0:
        return None
    op = r.choice(["//", "%"])
    return prints(f"print(-{a} {op} {b})", f"Python rounds <b>down</b>: -{a} // {b} is {-a // b}, and the rest is then {-a % b}. C would round towards zero.")


@pattern("1_2", "which-first", 3)
def _(r):
    a, b, d = numbers(r, 3, 2, 9)
    e = r.choice([f"{a} + {b} * {d}", f"({a} + {b}) * {d}", f"{a} * {b} - {d}", f"{a} + {b} ** 2", f"({a} + {b}) ** 2", f"2 * {b} ** 2", f"{a} + {b} * {d} % 4"])
    return prints(f"print({e})", "Brackets first, then <code>**</code>, then <code>* / // %</code> from left to right, then <code>+ -</code>.")


@pattern("1_2", "minutes", 7)
def _(r):
    m = r.randint(61, 600)
    what, size = r.choice([("minutes", 60), ("days", 7), ("eggs", 12), ("seconds", 60)])
    big = {"minutes": "hours", "days": "weeks", "eggs": "boxes", "seconds": "minutes"}[what]
    return prints(f"{what} = {m}\n{big} = {what} // {size}\nrest = {what} % {size}\nprint({big}, rest)", f"{m // size} × {size} = {m // size * size}, and {m} - {m // size * size} = {m % size}.")


@pattern("1_2", "make-it-true", 3)
def _(r):
    a, b = r.randint(7, 40), r.randint(2, 6)
    ops = ["//", "%", "**", "*", "-", "+", "/"]
    op = r.choice(["//", "%", "**" if a < 15 and b < 4 else "//", "/"])
    want = eval(f"{a} {op} {b}")
    wrong = [o for o in ops if str(eval(f"{a} {o} {b}")) != str(want)]
    r.shuffle(wrong)
    return choose(f"Which operator goes at the <code>?</code>, so that it prints <code>{want}</code>?", f"print({a} ? {b})", op, wrong,
                  "<code>/</code> divides to a float, <code>//</code> divides and rounds down, <code>%</code> gives the rest, <code>**</code> is the power.", mono=True)


@pattern("1_2", "middle-item", 6)
def _(r):
    n = r.choice([3, 5, 7])
    items = r.sample(THINGS, n)
    bad = r.random() < .5
    code = f"items = {items}\nmid = len(items) {'/' if bad else '//'} 2\nprint(items[mid])"
    return choose("What happens?", code, "It stops with TypeError" if bad else f"It prints {items[n // 2]}", ["It stops with TypeError", f"It prints {items[n // 2]}", f"It prints {items[n // 2 - 1]}", f"It prints {items[n // 2 + 1]}"],
                  f"{c(f'{n} / 2')} is the float {n / 2}, and a position must be an int. Use <code>//</code>." if bad else f"{c(f'{n} // 2')} is {n // 2}, and counting starts at 0.")


@pattern("1_2", "float-compare", 5)
def _(r):
    a, b = r.choice([(.1, .2), (.1, .7), (.2, .4), (.7, .1), (.5, .25), (.5, .5), (.25, .25), (1.5, .5), (.2, .1), (.3, .6), (.4, .2), (.75, .5)])
    s = round(a + b, 2)
    return choose("What does this print?", f"print({a} + {b} == {s})", run(f"print({a} + {b} == {s})").out, ["True", "False", str(s), "TypeError"],
                  f"In the computer {a} + {b} is {c(a + b)}. " + ("Most decimals are not stored exactly, so do not compare floats with <code>==</code>." if a + b != s else "Halves and quarters are stored exactly, so this one works. Most decimals do not."))


# ---------------------------------------------------------------- 1.3 Strings

@pattern("1_3", "one-letter", 3)
def _(r):
    w = r.choice(WORDS)
    i = r.choice([0, 1, 2, 3, 4, -1, -2, -3])
    return prints(f's = "{w}"\nprint(s[{i}])', "Counting starts at 0 from the left." if i >= 0 else "Negative positions count from the end: -1 is the last letter.")


@pattern("1_3", "slice", 3)
def _(r):
    w = r.choice(WORDS)
    a = r.randint(0, 3)
    b = r.randint(a + 1, 6)
    part = r.choice([f"{a}:{b}", f":{b}", f"{a}:", f"-{r.randint(2, 4)}:", f"{a}:-1"])
    return prints(f's = "{w}"\nprint(s[{part}])', "The start is included, the stop is not. Without a start it begins at 0, without a stop it goes to the end.")


@pattern("1_3", "slice-for", 3)
def _(r):
    w = r.choice(WORDS)
    a = r.randint(0, 3)
    b = r.randint(a + 2, 6)
    return choose_code(f"Which slice of <code>s</code> gives <code>{w[a:b]}</code>?", f"print(s[{a}:{b}])", [f"print(s[{a}:{b - 1}])", f"print(s[{a + 1}:{b}])", f"print(s[{a + 1}:{b + 1}])", f"print(s[{a}:{b + 1}])"],
                       f"{c(w[a])} is at position {a}. The stop is one past the last letter, so {b}.", w[a:b], f's = "{w}"\n')


@pattern("1_3", "step", 3)
def _(r):
    w = r.choice(WORDS)
    p = r.choice(["::2", "1::2", "::-1", "::3", ":4:2", "::-2"])
    return prints(f's = "{w}"\nprint(s[{p}])', "The third number is the step. A step of 2 takes every second letter, a negative step walks backwards.")


@pattern("1_3", "too-far", 5)
def _(r):
    w = r.choice(WORDS + ["tea", "milk", "bread"])
    n = len(w)
    i, j = r.randint(0, n + 3), r.randint(1, n - 1)
    sl = r.random() < .5
    code = f's = "{w}"\nprint(s[{j}:{n + r.randint(2, 9)}])' if sl else f's = "{w}"\nprint(s[{i}])'
    x = run(code)
    return choose("What happens?", code, "It stops with IndexError" if x.error else f"It prints {x.out}", ["It stops with IndexError", f"It prints {w[j:]}", f"It prints {w[min(i, n - 1)]}", "It prints an empty line", f"It prints {w[j:-1]}"],
                  f"The word has {n} letters, positions 0 to {n - 1}. " + ("A slice that goes too far simply stops at the end." if sl else "One position outside the word is an error." if x.error else "So this position exists."))


@pattern("1_3", "contains", 8)
def _(r):
    w = r.choice(WORDS)
    a = r.randint(0, 3)
    piece = r.choice([w[a:a + 3], w[a:a + 2], w[a] + w[a + 2], w[a:a + 2].upper(), w[a + 1] + w[a]])
    return choose("What does this print?", f'print("{piece}" in "{w}")', piece in w, ["True", "False", piece, w.find(piece), "TypeError"], f"<code>in</code> looks for the exact text {c(piece)}: same letters, next to each other, same capitals.")


@pattern("1_3", "change-letter", 6)
def _(r):
    w, n = r.choice([("cat", "b"), ("house", "m"), ("light", "r"), ("cold", "g"), ("pen", "t"), ("fine", "w"), ("book", "c"), ("rain", "m"), ("sand", "h"), ("ball", "t"), ("lake", "c")])
    bad = r.random() < .4
    code = f's = "{w}"\n' + (f's[0] = "{n}"' if bad else f's = "{n}" + s[1:]') + "\nprint(s)"
    return choose("What happens?", code, "It stops with TypeError" if bad else f"It prints {n + w[1:]}", ["It stops with TypeError", f"It prints {n + w[1:]}", f"It prints {w}", f"It prints {n + w}"],
                  "You cannot change a letter inside a string. Build a new one: <code>\"x\" + s[1:]</code>." if bad else "This builds a new string from the new letter and everything after the first one.")


@pattern("1_3", "how-long", 3)
def _(r):
    w = r.choice(WORDS)
    a = r.randint(1, 4)
    e = r.choice([f"len(s[{a}:])", f"len(s[:{a}])", f"len(s[{a}:{a + 9}])", f"len(s + s[:{a}])", f"len(s * {a})"])
    return prints(f's = "{w}"\nprint({e})', f"{c(w)} has {len(w)} letters. Work out the part inside the brackets first, then count.")


# ---------------------------------------------------------------- 1.4 String methods

@pattern("1_4", "lost-result", 2)
def _(r):
    w = r.choice(NAMES)
    m, _out = r.choice([("upper()", ""), ("lower()", ""), (f'replace("{w[0]}", "X")', "")])
    keep = r.random() < .5
    return prints(f'name = "{w}"\n{"name = " if keep else ""}name.{m}\nprint(name)', "The result is stored in <code>name</code> again, so it changes." if keep else "The method gives back a new string, but nobody keeps it. <code>name</code> is as before.")


@pattern("1_4", "split-pick", 3)
def _(r):
    row = [r.choice(NAMES), r.choice(CITIES), str(r.randint(18, 70)), r.choice(THINGS)]
    sep = r.choice([",", ";", "-", "/"])
    i = r.choice([0, 1, 2, 3, -1, -2])
    return prints(f'line = "{sep.join(row)}"\nparts = line.split("{sep}")\nprint(parts[{i}])', f"<code>split</code> cuts at every {c(sep)} and gives a list with 4 items, positions 0 to 3.")


@pattern("1_4", "split-count", 3)
def _(r):
    w = r.sample(WORDS, r.randint(2, 5))
    sep = r.choice([" ", ",", ", "])
    cut = r.choice([" ", ","])
    return prints(f'text = "{sep.join(w)}"\nprint(len(text.split("{cut}")))', f"There are {sep.join(w).count(cut)} of {c(repr(cut))} in the text. That many cuts give one piece more.")


@pattern("1_4", "join", 3)
def _(r):
    w = r.sample(THINGS, 3)
    s = r.choice(["-", "+", ", ", " | ", "/", ""])
    return prints(f'parts = {w}\nprint("{s}".join(parts))', "The text before <code>.join</code> goes <b>between</b> the items, not after the last one.")


@pattern("1_4", "strip-set", 5)
def _(r):
    w = r.choice(["hello", "level", "banana", "mississippi", "radar", "noon", "tomato"])
    chars = r.choice([w[0], w[-1], "".join(sorted({w[0], w[-1]})), w[0] + w[1], "xy"])
    a = r.choice(["", "x", "xx", "y"])
    text = a + w + a
    out = text.strip(chars)
    return None if not out else prints(f'print("{text}".strip("{chars}"))', f"<code>strip</code> takes away any of the letters {c(chars)} from both ends, until it meets another letter. The middle stays.")


@pattern("1_4", "replace", 3)
def _(r):
    w = r.choice(["banana", "pepper", "coffee", "letter", "bottle", "success", "balloon"])
    a = r.choice([x for x in w if w.count(x) > 1])
    n = r.choice(["", "", ", 1"])
    return prints(f'print("{w}".replace("{a}", "{r.choice(["o", "-", "x", "_"])}"{n}))', f"<code>replace</code> changes every {c(a)}." if not n else "The 1 at the end says: change only the first one.")


@pattern("1_4", "find", 6)
def _(r):
    w = r.choice(WORDS)
    x = r.choice([r.choice(w), w[2:4], "z", "q", w[0]])
    return prints(f'print("{w}".find("{x}"))', f"<code>find</code> gives the first position, counted from 0. If the text is not there, it gives -1.")


@pattern("1_4", "clean-order", 3)
def _(r):
    a, b = r.choice(NAMES), r.choice(CITIES)
    s = r.choice([" | ", " - ", " in "])
    return order(f"Put the lines in order, so that it prints <code>{a.upper()}{esc(s)}{b.upper()}</code>.",
                 f'line = "  {a},{b} "\nline = line.strip()\nparts = line.split(",")\ntext = "{s}".join(parts)\nprint(text.upper())',
                 "First clean the text, then split it into a list, then join the list into a new text.")


# ---------------------------------------------------------------- 1.5 f-strings

@pattern("1_5", "decimals", 3)
def _(r):
    v = round(r.uniform(1, 99), 4)
    n = r.choice([0, 1, 2, 2, 3])
    if round(v * 10 ** (n + 1), 3) % 10 == 5:       # exactly halfway: rounding depends on how the float is stored
        return None
    return prints(f'value = {v}\nprint(f"{{value:.{n}f}}")', f"<code>.{n}f</code> shows {n} digit{'' if n == 1 else 's'} after the point and rounds.")


@pattern("1_5", "thousands", 3)
def _(r):
    v = r.randint(1000, 9999999)
    d = r.choice(["", ".2f", ".1f"])
    return prints(f'total = {v}\nprint(f"{{total:,{d}}}")', "The comma puts a <code>,</code> between every three digits" + (f", and {c(d)} sets the digits after the point." if d else "."))


@pattern("1_5", "percent", 3)
def _(r):
    v = r.choice([.05, .125, .2, .375, .5, .625, .75, .08, .9, .25, 1.5, .01])
    n = r.choice([0, 1])
    if n == 0 and round(v * 100, 3) % 1:
        return None
    return prints(f'rate = {v}\nprint(f"{{rate:.{n}%}}")', "<code>%</code> multiplies by 100 and adds the sign.")


@pattern("1_5", "missing-f", 5)
def _(r):
    n, w = r.randint(2, 40), r.choice(["count", "total", "items", "score"])
    f = r.random() < .5
    k = r.randint(2, 4)
    return prints(f'{w} = {n}\nprint({"f" if f else ""}"{w}: {{{w}{r.choice(["", f" * {k}"])}}}")', "With the <code>f</code>, Python works out what stands in the curly brackets." if f else "The <code>f</code> is missing, so the curly brackets are printed as they are. There is no error.")


@pattern("1_5", "expression", 2)
def _(r):
    name, a, b = r.choice(NAMES), r.randint(2, 9), r.randint(2, 9)
    e = r.choice([f'{{name.upper()}} has {{a + {b}}}', f'{{name}}: {{a * {b}}}', f'{{name[0]}}{{a}}', f'{{len(name)}} and {{a - {b}}}', f'{{name.lower()}}{{a * 2}}'])
    return prints(f'name = "{name}"\na = {a}\nprint(f"{e}")', "Anything inside the curly brackets is normal Python: first work it out, then put the result in the text.")


@pattern("1_5", "debug-equals", 2)
def _(r):
    n, w = r.randint(2, 60), r.choice(["speed", "width", "price", "hours"])
    e = r.choice([w, f"{w} * 2", f"{w} + {r.randint(1, 9)}"])
    return prints(f'{w} = {n}\nprint(f"{{{e}=}}")', "The <code>=</code> at the end shows the expression itself and then its value.")


@pattern("1_5", "width", 3)
def _(r):
    w = r.choice(THINGS)
    n = r.randint(7, 14)
    al = r.choice("<>^")
    ends = r.choice(["|", "*", ""])
    return prints(f'text = f"{{\'{w}\':{al}{n}}}{ends}"\nprint(len(text))', f"{c(al + str(n))} fills {c(w)} up with spaces to {n} characters." + (f" Then comes {c(ends)}, so one more." if ends else ""), "How long is the text? What does this print?")


@pattern("1_5", "value-stays", 6)
def _(r):
    v = r.choice([2.345, 1.987, 7.126, 3.456, 9.871, 4.512, 6.283, 5.678, 8.249, 1.234, 3.999])
    k = r.choice([2, 10])
    return prints(f'x = {v}\nshown = f"{{x:.1f}}"\nprint({r.choice(["x", "shown", f"shown * {2}"])})', "The format changes only the text that is shown. <code>x</code> keeps all its digits, and <code>shown</code> is a string.")


@pattern("1_5", "pick-format", 7)
def _(r):
    v = round(r.uniform(1000, 9000), 3)
    want, others = r.choice([(",.2f", [".2f", ",.0f", ",.1f"]), (".1f", [".0f", ".2f", ",.1f"]), (",.0f", [".0f", ",.1f", ",.2f"]), (".2f", [",.2f", ".1f", ".3f"])])
    return choose_code(f"Which line prints <code>{v:{want}}</code>?", f'print(f"{{x:{want}}}")', [f'print(f"{{x:{o}}}")' for o in others], "<code>,</code> is the thousands separator; the number before <code>f</code> is how many digits follow the point.", f"{v:{want}}", f"x = {v}\n")


# ---------------------------------------------------------------- 1.6 input() and type conversion

@pattern("1_6", "times-text", 5)
def _(r):
    n, k = r.randint(2, 25), r.randint(2, 4)
    conv = r.random() < .5
    code = f'n = {"int(" if conv else ""}input("Number: "){")" if conv else ""}\nprint(n * {k})'
    return prints(code, f"<code>int(...)</code> makes it a number, so {n} × {k}." if conv else f"<code>input()</code> always gives text. A text times {k} is the text repeated {k} times.", f"The user types <code>{n}</code>. What does this print after that?", [str(n)])


@pattern("1_6", "add-two", 5)
def _(r):
    a, b = numbers(r, 2, 2, 40)
    both = r.random() < .5
    f = "int(input())" if both else "input()"
    return prints(f"a = {f}\nb = {f}\nprint(a + b)", "Both are numbers, so they are added." if both else "Both are text, so <code>+</code> puts them one after the other.", f"The user types <code>{a}</code> and then <code>{b}</code>. What does this print?", [str(a), str(b)])


@pattern("1_6", "mixed", 6)
def _(r):
    a, b = numbers(r, 2, 2, 30)
    conv = r.random() < .5
    code = f"n = input()\nprint({'int(n)' if conv else 'n'} + {b})"
    return choose(f"The user types <code>{a}</code>. What happens?", code, f"It prints {a + b}" if conv else "It stops with TypeError", [f"It prints {a + b}", "It stops with TypeError", f"It prints {a}{b}", "It stops with ValueError"],
                  "After <code>int(n)</code> both are numbers." if conv else "<code>n</code> is text and the other is a number. Python does not add those two.")


@pattern("1_6", "strict-int", 6)
def _(r):
    t = r.choice([f"{r.randint(1, 30)}.0", f"{r.randint(1, 30)}.5", str(r.randint(1, 99)), f" {r.randint(1, 99)} ", f"-{r.randint(1, 30)}", "", f"{r.randint(2, 9)}kg", "ten", f"{r.randint(1, 9)},5"])
    x = run(f'print(int("{t}"))')
    try:
        n = int(float(t))
    except ValueError:
        n = r.randint(2, 9)
    return choose("What happens?", f'print(int("{t}"))', "It stops with ValueError" if x.error else f"It prints {x.out}", ["It stops with ValueError", f"It prints {n}", f"It prints {float(n)}", "It prints 0", "It stops with TypeError"],
                  "<code>int()</code> takes only a whole number as text. Spaces around it and a minus sign are fine; a point, a comma or letters are not.")


@pattern("1_6", "cut-or-round", 6)
def _(r):
    v = r.choice([-1, 1]) * (r.randint(1, 9) + r.choice([.2, .3, .7, .8, .9]))
    f = r.choice(["int", "int", "round"])
    return prints(f"print({f}({v}))", "<code>int()</code> cuts off everything after the point." if f == "int" else "<code>round()</code> goes to the nearest whole number.")


@pattern("1_6", "text-with-point", 6)
def _(r):
    a = r.randint(1, 20)
    t = f"{a}.{r.choice(['0', '5', '25', '9'])}"
    k = r.randint(2, 4)
    e = r.choice([("int(float(s))", "First <code>float()</code> reads the point, then <code>int()</code> cuts the rest off."), ("float(s)", "<code>float()</code> reads a text with a point."), ("s", "Without a conversion it is still text, so it is repeated.")])
    return prints(f's = "{t}"\nprint({e[0]} * {k})', e[1])


@pattern("1_6", "which-type", 2)
def _(r):
    n = r.randint(1, 50)
    conv = r.choice([("input()", "str"), ("int(input())", "int"), ("float(input())", "float"), ("str(int(input()))", "str")])
    return choose(f"The user types <code>{n}</code>. What does this print?", f"x = {conv[0]}\nprint(type(x))", f"<class '{conv[1]}'>", [f"<class '{t}'>" for t in ("int", "str", "float", "number")], "<code>input()</code> gives a <code>str</code>, whatever is typed. The function around it decides the type.")


@pattern("1_6", "ask-order", 3)
def _(r):
    k = r.randint(2, 9)
    what, unit = r.choice([("boxes", "parts"), ("hours", "pages"), ("bags", "apples"), ("teams", "people")])
    lines = [f'raw = input("How many {what}? ")', f"{what} = int(raw)", f"{unit} = {what} * {k}", f'print(f"{{{unit}}} {unit}")']
    return {"type": "order", "ask": f"Put the lines in order: ask for the {what}, turn the answer into a number, work out the {unit}, print them.", "lines": lines,
            "why": "Each line uses a name that the line before it makes."}


# ---------------------------------------------------------------- 1.7 Booleans and operators

FALSY = ["0", '""', "[]", "None", "False"]


def _v(r, truthy):
    return r.choice([str(r.randint(1, 9)), f'"{r.choice(THINGS)}"', f"[{r.randint(1, 9)}]"]) if truthy else r.choice(FALSY)


@pattern("1_7", "and-or-value", 2)
def _(r):
    op = r.choice(["and", "or"])
    a, b = r.random() < .5, r.random() < .5
    code = f"print({_v(r, a)} {op} {_v(r, b)})"
    return prints(code, ("<code>and</code> stops at the first false value and gives it back. If the first is true, you get the second." if op == "and" else "<code>or</code> stops at the first true value and gives it back. If the first is false, you get the second."))


@pattern("1_7", "chain", 3)
def _(r):
    a, b = sorted(r.sample(range(1, 60), 2))
    x = r.choice([a, b, r.randint(1, 60), (a + b) // 2])
    o1, o2 = r.choice(["<", "<="]), r.choice(["<", "<="])
    return choose("What does this print?", f"x = {x}\nprint({a} {o1} x {o2} {b})", eval(f"{a}{o1}{x}{o2}{b}"), ["True", "False", x, "SyntaxError"], f"Both parts must be true: {c(f'{a} {o1} {x}')} and {c(f'{x} {o2} {b}')}. Take care with the exact border: <code>&lt;</code> leaves it out, <code>&lt;=</code> includes it.")


@pattern("1_7", "not-and-or", 3)
def _(r):
    a, b, d = r.randint(1, 20), r.randint(1, 20), r.randint(1, 20)
    e = r.choice([f"a > {b} and not a > {d}", f"not a > {b} or a == {d}", f"not (a > {b} and a > {d})", f"a > {b} or a > {d} and a > 20"])
    return choose("What does this print?", f"a = {a}\nprint({e})", eval(e), ["True", "False", a, "None"], "Work out each comparison first, then <code>not</code>, then <code>and</code>, then <code>or</code>. Brackets come before all of them.")


@pattern("1_7", "default-value", 5)
def _(r):
    v = r.choice([f'"{r.choice(NAMES)}"', '""', "None", "0", str(r.randint(1, 9)), "[]"])
    d = r.choice(['"none"', '"guest"', '"unknown"', "1", "10"])
    return prints(f"value = {v}\nshown = value or {d}\nprint(shown)", "<code>or</code> keeps the first value if it is true. An empty text, 0, None and an empty list count as false, so the second value is used.")


@pattern("1_7", "text-compare", 3)
def _(r):
    a, b = r.sample(["apple", "Apple", "banana", "Zebra", "zebra", "10", "9", "car", "card", "Banana"], 2)
    return choose("What does this print?", f'print("{a}" < "{b}")', a < b, ["True", "False", a, "TypeError"],
                  "Texts are compared letter by letter, as in a dictionary. But digits come before capitals, and all capitals come before small letters.")


@pattern("1_7", "guard", 6)
def _(r):
    first = r.choice(THINGS)
    empty = r.random() < .6
    good = r.random() < .5
    other = r.choice(THINGS)
    test = f'items[0] == "{other}"'
    code = f"items = {[] if empty else [first]}\nprint({'len(items) > 0 and ' + test if good else test + ' and len(items) > 0'})"
    x = run(code)
    return choose("What happens?", code, "It stops with IndexError" if x.error else f"It prints {x.out}", ["It stops with IndexError", "It prints True", "It prints False", "It prints []"],
                  "<code>and</code> looks at the left side first. " + ("The list is empty and <code>items[0]</code> comes first, so it crashes before the check." if x.error else "The check comes first and is false, so <code>items[0]</code> is never tried." if empty else "The list has an item, so both parts can be worked out."))


@pattern("1_7", "same-or-equal", 6)
def _(r):
    n = numbers(r, 2, 1, 9)
    link = r.random() < .5
    op = r.choice(["==", "is"])
    return choose("What does this print?", f"a = {n}\nb = {'a' if link else n}\nprint(a {op} b)", link or op == "==", ["True", "False", n, "TypeError"],
                  "<code>==</code> asks: same value? <code>is</code> asks: the same object? " + ("<code>b = a</code> is one list with two names." if link else "These are two lists that look the same."))


@pattern("1_7", "which-condition", 3)
def _(r):
    lo = r.randint(5, 30)
    hi = lo + r.randint(5, 30)
    what = r.choice(["age", "temp", "score", "speed"])
    inc = r.random() < .5
    right = f"{lo} <= {what} {'<=' if inc else '<'} {hi}"
    return choose(f"Which one is true when <code>{what}</code> is {lo} or more, {'and at most' if inc else 'but less than'} {hi}?", "", right,
                  [f"{lo} < {what} {'<=' if inc else '<'} {hi}", f"{lo} <= {what} {'<' if inc else '<='} {hi}", f"{what} >= {lo} or {what} {'<=' if inc else '<'} {hi}"],
                  f"{lo} itself counts, so <code>&lt;=</code> on the left. {hi} itself {'counts too' if inc else 'does not count'}. With <code>or</code> every number would pass.", mono=True)
