"""Part IV: functions (lessons 4.1 to 4.6)."""
from .core import *

VERBS = ["double", "scale", "change", "adjust", "convert"]

# ---------------------------------------------------------------- 4.1 Defining functions


@pattern("4_1", "runs-when-called", 3)
def _(r):
    k = r.randint(0, 3)
    extra = r.random() < .5
    f = r.choice(["hello", "report", "check"])
    code = f'def {f}():\n    print("in the function")\n' + ('    print("still in it")\n' if extra else "") + '\nprint("start")\n' + f"{f}()\n" * k + 'print("end")'
    return count(code, f"<code>def</code> only stores the function. The {2 if extra else 1} line{'s' if extra else ''} in it print{'' if extra else 's'} once for each call, and there {'is 1 call' if k == 1 else f'are {k} calls'}.")


@pattern("4_1", "call-too-early", 5)
def _(r):
    n, k = r.randint(2, 15), r.randint(2, 5)
    f = r.choice(VERBS)
    d = f"def {f}(n):\n    return n * {k}"
    early = r.random() < .5
    code = f"print({f}({n}))\n\n{d}" if early else f"{d}\n\nprint({f}({n}))"
    return happens(code, ["It stops with NameError", f"It prints {n * k}", "It stops with SyntaxError", "It prints None"], "Python reads the file from top to bottom. " + ("When line 1 runs, the function does not exist yet." if early else "The <code>def</code> comes first, so the name exists when it is called."))


@pattern("4_1", "forgot-return", 6)
def _(r):
    a, b = numbers(r, 2, 2, 20)
    ret = r.random() < .45
    code = f"def add(a, b):\n    total = a + b\n" + ("    return total\n" if ret else "") + f"\nx = add({a}, {b})\nprint(x)"
    return choose("What does this print?", code, run(code).out, [a + b, None, 0, "total"], "<code>return</code> gives the value back." if ret else "The function works the sum out but never gives it back. Without <code>return</code> you get <code>None</code>.")


@pattern("4_1", "forgot-brackets", 6)
def _(r):
    n, f = r.randint(2, 30), r.choice(["area", "price", "total", "size"])
    call = r.random() < .5
    code = f"def {f}():\n    return {n}\n\nresult = {f}{'()' if call else ''}\nprint(result)"
    return choose("What does this print?", code, n if call else f"<function {f} at 0x...>", [n, f"<function {f} at 0x...>", None, "An error"], "With <code>()</code> the function runs and gives its value." if call else f"Without <code>()</code> nothing runs: <code>result</code> is the function itself. Output that looks like this means that a call lost its <code>()</code>.")


@pattern("4_1", "call-in-a-call", 3)
def _(r):
    a, k, m = r.randint(1, 9), r.randint(2, 4), r.randint(1, 9)
    e = r.choice(["f(f(x))", "f(g(x))", "g(f(x))", "g(g(x))", "f(x) + g(x)", "f(x) - g(x)"])
    return prints(f"def f(n):\n    return n * {k}\n\ndef g(n):\n    return n + {m}\n\nx = {a}\nprint({e})", "Work from the inside out: the inner call gives a value, and the outer function gets that value.")


@pattern("4_1", "print-order", 3)
def _(r):
    a, b, d = r.sample(["red", "blue", "green", "gray", "pink", "gold"], 3)
    code = f'def show():\n    print("{a}")\n\nprint("{b}")\nshow()\nprint("{d}")'
    if r.random() < .5:
        code = f'def show():\n    print("{a}")\n    return "{b}"\n\nx = show()\nprint("{d}")\nprint(x)'
    lines = run(code).lines
    return choose("In which order does it print?", code, " / ".join(lines), [" / ".join(p) for p in ([a, b, d], [b, a, d], [b, d, a], [a, d, b], [d, a, b])], "The lines in the function print at the moment of the <b>call</b>, not where the <code>def</code> stands.")


@pattern("4_1", "second-name", 2)
def _(r):
    n, k, m = r.randint(2, 12), r.randint(2, 5), r.randint(2, 9)
    f = r.choice(VERBS)
    return prints(f"def {f}(n):\n    return n * {k}\n\nother = {f}\nprint(other({n}) + {m})", f"<code>other = {f}</code>, without brackets, is a second name for the same function. So <code>other({n})</code> is {n * k}.")


@pattern("4_1", "build-a-function", 7)
def _(r):
    w, h, what = r.randint(2, 12), r.randint(2, 12), r.choice([("area", "w * h"), ("edge", "2 * (w + h)"), ("half", "w * h / 2")])
    return order(f"Put the lines in order, so that it prints <code>{eval(what[1], {'w': w, 'h': h})}</code>.", f"def {what[0]}(w, h):\n    result = {what[1]}\n    return result\nanswer = {what[0]}({w}, {h})\nprint(answer)", "First the function with its two indented lines, then the call, then the print.")


# ---------------------------------------------------------------- 4.2 Parameters

@pattern("4_2", "by-name-or-place", 2)
def _(r):
    a, b = r.sample(range(2, 30), 2)
    call = r.choice([f"f({a}, {b})", f"f(b={b}, a={a})", f"f(b={a}, a={b})", f"f({a}, b={b})", f"f(a={a}, b={b})"])
    op = r.choice(["a - b", "a * 2 - b", "a - 2 * b"])
    return prints(f"def f(a, b):\n    return {op}\n\nprint({call})", "With names, the order does not matter: each value goes to its name. Without names, the first value goes to <code>a</code> and the second to <code>b</code>.")


@pattern("4_2", "default-or-given", 3)
def _(r):
    n, k, d = r.randint(2, 12), r.randint(2, 9), r.randint(2, 5)
    call = r.choice([f"f({n})", f"f({n}, {k})", f"f({n}, times={k})", f"f({n}) + f({n}, {k})"])
    return prints(f"def f(n, times={d}):\n    return n * times\n\nprint({call})", f"If the call gives no <code>times</code>, it is {d}. If it does, the given value is used.")


@pattern("4_2", "list-as-default", 5)
def _(r):
    w = r.sample(THINGS, 3)
    safe = r.random() < .4
    head = "def add(name, basket=None):\n    if basket is None:\n        basket = []\n" if safe else "def add(name, basket=[]):\n"
    calls = [f'add("{x}")' for x in w[:r.randint(2, 3)]]
    if r.random() < .4:
        calls[0] = calls[0][:-1] + ", [])"
    return prints(head + "    basket.append(name)\n    return basket\n\n" + "\n".join(calls[:-1]) + f"\nprint(len({calls[-1]}))", "Each call without a basket makes a new, empty list." if safe else "The list in the <code>def</code> line is made only once. Every call without its own basket adds to that same list. A call that brings its own <code>[]</code> does not touch it.")


@pattern("4_2", "two-defaults", 3)
def _(r):
    a, b, d = r.randint(1, 9), r.randint(1, 9), r.randint(1, 9)
    x = r.randint(10, 20)
    call = r.choice([f"f({a})", f"f({a}, {x})", f"f({a}, c={x})", f"f({a}, {x}, {x + 1})", f"f({a}, c={x}, b={x + 2})"])
    return prints(f"def f(a, b={b}, c={d}):\n    return f\"{{a}} {{b}} {{c}}\"\n\nprint({call})", "Values without a name fill the places from left to right. A value with a name goes to that name. What is missing keeps its default.")


@pattern("4_2", "not-allowed", 6)
def _(r):
    n, k = numbers(r, 2, 1, 30)
    w = r.choice(THINGS)
    i = r.randint(0, 2)
    rows = [f"def order(part, qty={k}):", "    return part, qty", f'a = order("{w}", {n})', f'b = order("{w}", qty={n})', f'c = order(qty={n}, part="{w}")', "print(a, b, c)"]
    at, bad, why = [(0, f"def order(part={w!r}, qty):", "A parameter with a default cannot stand before one without."), (3, f'b = order(part="{w}", {n})', "After a named value, all others must have a name too."), (4, f'c = order(qty={n}, "{w}")', "After a named value, all others must have a name too.")][i]
    rows[at] = bad
    return error_line("This does not start at all. Which line has the mistake?", "\n".join(rows), why, "SyntaxError")


@pattern("4_2", "names-only", 3)
def _(r):
    a, b, d = r.randint(2, 20), r.randint(2, 9), r.randint(2, 9)
    call = r.choice([f"f({a}, {b})", f"f({a}, times={b})", f"f({a})"])
    return happens(f"def f(n, *, times={d}):\n    return n * times\n\nprint({call})", ["It stops with TypeError", f"It prints {a * b}", f"It prints {a * d}", "It stops with SyntaxError", "It prints None"], "After the bare <code>*</code>, a value must be given by name. Without a name it is a <code>TypeError</code>; leaving it out uses the default.")


@pattern("4_2", "clear-call", 4)
def _(r):
    w, n = r.choice(THINGS), r.randint(2, 60)
    fn, p = r.choice([("save", "overwrite"), ("order", "urgent"), ("load", "header"), ("send", "test"), ("show", "details")])
    v = r.choice(["True", "False"])
    return choose("Which call tells the reader best what the last value means?", f"def {fn}(name, qty, {p}=False):\n    ...", f'{fn}("{w}", {n}, {p}={v})', [f'{fn}("{w}", {n}, {v})', f'{fn}("{w}", {n}, {1 if v == "True" else 0})', f'{fn}("{w}", {v}, {n})'],
                  f"{c(v)} alone is a riddle. With {c(p + '=')} in front, the call explains itself.", mono=True)


# ---------------------------------------------------------------- 4.3 *args and **kwargs

@pattern("4_3", "star-in-the-call", 5)
def _(r):
    n = tuple(numbers(r, r.randint(2, 5), 1, 9))
    call = r.choice(["show(data)", "show(*data)", "show(*data, 0)", "show(data, 0)", "show(data, data)", "show(*data, *data)"])
    return prints(f"def show(*args):\n    print(len(args))\n\ndata = {n}\n{call}", f"Without a star, <code>data</code> is one value. With a star it is spread out into {len(n)} values.")


@pattern("4_3", "any-number", 2)
def _(r):
    n = numbers(r, r.randint(0, 5), 1, 20)
    fn = r.choice(["sum(args)", "len(args)", "sum(args) + len(args)"])
    return prints(f"def f(*args):\n    return {fn}\n\nprint(f({', '.join(map(str, n))}))", "<code>*args</code> collects all the values in one tuple." + (" With no values the tuple is empty, and its sum is 0." if not n else ""))


@pattern("4_3", "first-and-rest", 2)
def _(r):
    n = numbers(r, r.randint(2, 5), 1, 30)
    w = r.choice(THINGS)
    e = r.choice(["len(values)", "sum(values)", "values[0]", "values[-1]"])
    return prints(f'def record(name, *values):\n    return {e}\n\nprint(record("{w}", {", ".join(map(str, n))}))', f"{c(w)} goes to <code>name</code>. Only the rest goes into <code>values</code>.")


@pattern("4_3", "named-extras", 2)
def _(r):
    k = r.sample(["color", "size", "weight", "price", "batch"], r.randint(2, 4))
    v = numbers(r, len(k), 1, 40)
    e = r.choice(["len(kwargs)", f'kwargs["{r.choice(k)}"]', "sum(kwargs.values())", "type(kwargs).__name__", 'kwargs.get("depth", 0)'])
    return prints(f"def tag(**kwargs):\n    return {e}\n\nprint(tag({', '.join(f'{a}={b}' for a, b in zip(k, v))}))", "<code>**kwargs</code> collects the named values in a dictionary: the names are the keys.")


@pattern("4_3", "spread-a-tuple", 3)
def _(r):
    a, b = r.sample(range(2, 20), 2)
    call, arg = r.choice([("f(data)", f"({a}, {b})"), ("f(*data)", f"({a}, {b})"), ("f(*data)", f"({a}, {b}, {a + 1})"), ("f(**data)", f'{{"w": {a}, "h": {b}}}'), ("f(**data)", f'{{"w": {a}, "x": {b}}}')])
    return happens(f"def f(w, h):\n    return w - h\n\ndata = {arg}\nprint({call})", ["It stops with TypeError", f"It prints {a - b}", f"It prints {b - a}", "It stops with ValueError", "It prints None"],
                   "The function wants exactly <code>w</code> and <code>h</code>. One star spreads a tuple by place, two stars spread a dictionary by name, and then the number and the names must fit.")


@pattern("4_3", "where-does-it-go", 2)
def _(r):
    a, b, d = r.sample(range(1, 30), 3)
    k = r.choice(["batch", "color", "note"])
    w = r.choice(THINGS)
    t, ans, why = r.choice([(str(b), "values", "It has no name and comes after the first one, so it goes into <code>*values</code>."), (f'"{w}"', "name", "The first value without a name goes to the first parameter."), (f'"cm"', "unit", "<code>unit=</code> names a parameter that exists."), (str(d), "meta", f"There is no parameter called <code>{k}</code>, so it goes into <code>**meta</code>.")])
    return choose(f"Where does <code>{esc(t)}</code> go?", f'def record(name, *values, unit="mm", **meta):\n    ...\n\nrecord("{w}", {a}, {b}, unit="cm", {k}={d})', ans, ["name", "values", "unit", "meta"], why, mono=True)


@pattern("4_3", "pass-it-on", 3)
def _(r):
    a, b, m = r.randint(2, 15), r.randint(2, 15), r.randint(2, 4)
    call = r.choice([f"again(area, {a}, {b})", f"again(area, w={a}, h={b})", f"again(area, {a}, h={b})"])
    inner = r.choice(["fn(*args, **kwargs)", "fn(*args, **kwargs)", "fn(args, kwargs)"])
    code = f"def area(w, h):\n    return w * h\n\ndef again(fn, *args, **kwargs):\n    return {inner} * {m}\n\nprint({call})"
    return happens(code, [f"It prints {a * b * m}", "It stops with TypeError", f"It prints {a * b}", "It prints None", "It stops with NameError"], "The stars spread the values out again, so <code>fn</code> is called just as you wrote it." if "*args" in inner else "Without the stars, <code>fn</code> gets a whole tuple and a whole dictionary in place of two numbers.")


@pattern("4_3", "which-call", 4)
def _(r):
    a, b = r.sample(range(2, 20), 2)
    tup = r.random() < .5
    data = f"({a}, {b})" if tup else f'{{"w": {a}, "h": {b}}}'
    right = "print(area(*data))" if tup else "print(area(**data))"
    before = f"def area(w, h):\n    return w * h\n\ndata = {data}\n"
    wrong = ["print(area(data))", "print(area(**data))" if tup else "print(area(*data))", "print(area(data[0]))" if tup else 'print(area(data["w"]))']
    return choose_code(f"Which line prints <code>{a * b}</code>?", right, wrong, "One star for a tuple or list, two stars for a dictionary.", str(a * b), before)


# ---------------------------------------------------------------- 4.4 Return values

@pattern("4_4", "print-or-return", 2)
def _(r):
    a, b = numbers(r, 2, 2, 20)
    k = r.choice(["print", "return"])
    code = f"def add(a, b):\n    {'print(a + b)' if k == 'print' else 'return a + b'}\n\nx = add({a}, {b})\nprint(x)"
    return choose("What does this print?", code, " / ".join(run(code).lines), [f"{a + b} / None", a + b, "None", f"{a + b} / {a + b}"], "<code>return</code> gives the sum to <code>x</code>." if k == "return" else "The function shows the sum itself, but gives nothing back. So <code>x</code> is <code>None</code>.")


@pattern("4_4", "early-return", 3)
def _(r):
    lim, lo = r.randint(50, 100), r.randint(5, 20)
    x = r.choice([-r.randint(1, 20), r.randint(0, lo), r.randint(lo, lim), r.randint(lim, 120)])
    a, b, d, e = r.choice([("error", "low", "high", "ok"), ("bad", "cold", "hot", "fine"), ("wrong", "small", "large", "normal")])
    return prints(f'def check(x):\n    if x < 0:\n        return "{a}"\n    if x < {lo}:\n        return "{b}"\n    if x > {lim}:\n        return "{d}"\n    return "{e}"\n\nprint(check({x}))', "The first <code>return</code> that is reached ends the function. Nothing below it runs.")


@pattern("4_4", "after-the-return", 6)
def _(r):
    k = r.randint(0, 3)
    rows = ['    print("one")', '    print("two")', '    print("three")']
    rows.insert(k, f"    return {r.randint(1, 9)}")
    show = r.random() < .5
    return count("def work():\n" + "\n".join(rows) + "\n\n" + ("print(work())" if show else "work()") + '\nprint("end")', f"<code>return</code> ends the function at once, so {k} of its prints run." + (" The outer <code>print</code> shows the value that comes back." if show else ""))


@pattern("4_4", "take-apart", 2)
def _(r):
    n = r.sample(range(1, 30), 3)
    pair = r.choice([("min(v), max(v), sum(v)", "lo, hi, total"), ("len(v), sum(v)", "size, total"), ("max(v), min(v)", "hi, lo")])
    show = r.choice(pair[1].split(", "))
    return prints(f"def stats(v):\n    return {pair[0]}\n\n{pair[1]} = stats({n})\nprint({show})", "The values come back in the order of the <code>return</code> line, and the names take them in that order.")


@pattern("4_4", "what-comes-back", 5)
def _(r):
    n, w = r.randint(1, 40), r.choice(THINGS)
    line, v = r.choice([(f"return {n}", str(n)), ("return", "None"), (f'print("{w}")', "None"), (f"x = {n}", "None"), (f"return {n}, {n + 1}", f"({n}, {n + 1})"), (f'return "{w}"', w), (f"return {n} > 20", str(n > 20))])
    return choose("Which value does <code>f()</code> give back?", f"def f():\n    {line}", v, ["None", n, f"({n}, {n + 1})", w, "0"], "A function gives back what stands after <code>return</code>. With nothing after it, or with no <code>return</code> at all, it gives back <code>None</code>. Two values come back as one tuple.")


@pattern("4_4", "one-branch-missing", 6)
def _(r):
    lim, x = r.randint(5, 20), r.randint(1, 25)
    w = r.choice(["big", "high", "yes"])
    code = f'def check(x):\n    if x > {lim}:\n        return "{w}"\n\nprint(check({x}))'
    return choose("What does this print?", code, run(code).out, [w, "None", "False", "nothing", "An error"], f"{c(f'{x} > {lim}')} is {x > lim}. " + ("So the <code>return</code> is reached." if x > lim else "So no <code>return</code> is reached, and the function gives back <code>None</code>."))


@pattern("4_4", "empty-list", 3)
def _(r):
    n = r.choice([[], [], numbers(r, 2, 2, 20), numbers(r, 4, 2, 20)])
    d = r.choice([0, -1, None])
    guard = r.random() < .6
    code = "def average(v):\n" + (f"    if not v:\n        return {d}\n" if guard else "") + f"    return sum(v) / len(v)\n\nprint(average({n}))"
    wrong = [f"It prints {d}", "It stops with ZeroDivisionError", "It prints 0.0", "It prints 0", "It prints []", "It prints None"]
    if n:
        wrong = [f"It prints {d}", f"It prints {sum(n)}", "It stops with ZeroDivisionError", f"It prints {sum(n) // len(n)}"]
    return happens(code, wrong, ("The list has numbers in it, so the last line is used. <code>/</code> gives a float." if n else "The list is empty. " + ("The first test catches that." if guard else "Nothing catches that, so it divides by 0.")))


@pattern("4_4", "guard-first", 7)
def _(r):
    n = numbers(r, 3, 2, 20)
    d = r.choice([0, -1])
    what, e = r.choice([("largest", "max(v)"), ("total", "sum(v) + 0"), ("first", "v[0]")])
    return order(f"Put the lines in order. The function gives back {d} for an empty list, and the last line prints both results.", f"def {what}(v):\n    if not v:\n        return {d}\n    return {e}\nprint({what}([]), {what}({n}))" if what != "total" else f"def total(v):\n    if not v:\n        return {d or -1}\n    return sum(v)\nprint(total([]), total({n}))",
                 "Handle the odd case at the top and return. The normal case then stands below it, not inside an <code>else</code>.") if what != "total" or d == -1 else None


# ---------------------------------------------------------------- 4.5 Scope

@pattern("4_5", "same-name-inside", 2)
def _(r):
    a, b = r.sample(range(1, 50), 2)
    glob = r.random() < .5
    n = r.choice(["x", "count", "rate", "level"])
    return prints(f"{n} = {a}\n\ndef change():\n" + (f"    global {n}\n" if glob else "") + f"    {n} = {b}\n\nchange()\nprint({n})", "<code>global</code> says: I mean the name outside. So that one changes." if glob else f"Inside the function, <code>{n} = ...</code> makes a new local name. The one outside stays {a}.")


@pattern("4_5", "read-or-assign", 5)
def _(r):
    a, k = r.randint(1, 30), r.randint(1, 9)
    form = r.choice(["read", "bump", "local", "late", "global"])
    body = {"read": f"    print(count + {k})", "bump": f"    count = count + {k}\n    print(count)", "local": f"    total = count + {k}\n    print(total)", "late": f"    print(count)\n    count = {k}", "global": f"    global count\n    count = count + {k}\n    print(count)"}[form]
    return happens(f"count = {a}\n\ndef f():\n{body}\n\nf()", ["It stops with UnboundLocalError", f"It prints {a + k}", f"It prints {a}", "It stops with NameError", f"It prints {a}, then stops with UnboundLocalError", f"It prints {k}"],
                   {"read": "Reading a global name in a function is fine.", "local": "<code>count</code> is only read, and <code>total</code> is a new local name.", "global": "<code>global</code> allows the function to change the outer name."}.get(form, "There is a <code>count = ...</code> in the function, so <code>count</code> is local in the <b>whole</b> function. It is read before it has a value."))


@pattern("4_5", "gone-after-the-call", 2)
def _(r):
    a, k = r.randint(2, 30), r.randint(2, 9)
    n, show = r.choice([("total", "total"), ("result", "result"), ("tax", "tax")]), None
    name = n[0]
    outer = r.random() < .4
    code = (f"{name} = {k}\n\n" if outer else "") + f"def f(x):\n    {name} = x * {k}\n    return {name}\n\nf({a})\nprint({name})"
    return happens(code, ["It stops with NameError", f"It prints {a * k}", f"It prints {k}", "It prints None", "It stops with UnboundLocalError"], f"The <code>{name}</code> in the function is local and disappears when the function ends. " + (f"Line 1 made another <code>{name}</code> outside, and that is the one you see." if outer else "Outside there is no such name."))


@pattern("4_5", "loop-name-stays", 6)
def _(r):
    a, b = r.randint(0, 4), r.randint(6, 12)
    it = r.choice([f"range({b})", f"range({a}, {b})", str(numbers(r, 4, 1, 30)), "[]"])
    return happens(f"for i in {it}:\n    pass\nprint(i)", ["It stops with NameError", f"It prints {b - 1}", f"It prints {b}", "It prints None", "It prints 0", (f"for i in {it}:\n    break\nprint(i)",)], "In Python the loop name stays after the loop, with its last value. Only if the loop never ran does the name not exist.")


@pattern("4_5", "built-in-hidden", 2)
def _(r):
    n = numbers(r, 3, 1, 20)
    f = r.choice(["sum", "max", "min", "len"])
    k = r.randint(1, 9)
    hide = r.random() < .6
    v = {"sum": sum, "max": max, "min": min, "len": len}[f](n)
    return happens(f"{f if hide else 'my_' + f} = {k}\nprint({f}({n}))", ["It stops with TypeError", f"It prints {v}", f"It prints {k}", "It stops with NameError"], (f"Line 1 makes <code>{f}</code> a number. Python finds that one before the built-in function, and a number cannot be called." if hide else f"<code>my_{f}</code> is another name, so the built-in <code>{f}</code> still works."))


@pattern("4_5", "new-copy-each-call", 2)
def _(r):
    k = r.randint(2, 4)
    a = r.randint(1, 9)
    s = r.randint(0, 5)
    glob = r.random() < .5
    code = f"total = {s}\n\ndef add(n):\n" + ("    global total\n" if glob else "    total = 0\n") + "    total = total + n\n    return total\n\n" + f"add({a})\n" * (k - 1) + f"print(add({a}))"
    return prints(code, f"With <code>global</code>, all calls change the same <code>total</code>: {s} + {k} × {a}." if glob else "Each call starts its own <code>total</code> at 0. Nothing is left from the call before.")


@pattern("4_5", "parameter-wins", 2)
def _(r):
    a, b, k = r.sample(range(1, 30), 3)
    call = r.choice([f"f({b})", "f(x)", f"f(x + {k})"])
    show = r.choice(["both", "ret"])
    return prints(f"x = {a}\n\ndef f(x):\n    x = x + {k}\n    return x\n\n" + (f"y = {call}\nprint(x, y)" if show == "both" else f"print({call})"), "The <code>x</code> of the function is its own name. It starts with the value from the call, and the <code>x</code> outside never changes.")


@pattern("4_5", "without-global", 7)
def _(r):
    a, k = r.randint(1, 30), r.randint(2, 9)
    n = r.choice(["count", "score", "stock"])
    return order(f"Put the lines in order, so that it adds {k} two times, without <code>global</code>, and prints <code>{a + 2 * k}</code>.", f"def add(value):\n    value = value + {k}\n    return value\n{n} = add({a})\n{n} = add({n})\nprint({n})", "Give the value in, get the new value back, and store it under the same name.")


# ---------------------------------------------------------------- 4.6 Lambdas

@pattern("4_6", "small-function", 2)
def _(r):
    a, b, k = numbers(r, 3, 2, 12)
    f, call = r.choice([(f"lambda n: n * {k}", f"f({a})"), (f"lambda n: n + {k}", f"f(f({a}))"), ("lambda a, b: a - b", f"f({a}, {b})"), (f'lambda n: "big" if n > {k} else "small"', f"f({a})"), (f"lambda n: n % {k}", f"f({a + b})")])
    return prints(f"f = {f}\nprint({call})", "Before the colon stand the parameters, after it the value that comes back.")


@pattern("4_6", "sort-by-second", 3)
def _(r):
    w, q = r.sample(THINGS, 3), r.sample(range(1, 60), 3)
    rows = list(zip(w, q))
    how = r.choice(["sorted(parts)[0]", "sorted(parts, key=lambda p: p[1])[0]", "max(parts, key=lambda p: p[1])", "sorted(parts, key=lambda p: p[1], reverse=True)[1]", "min(parts, key=lambda p: len(p[0]))"])
    if "len" in how and len({len(x) for x in w}) < 3:
        return None
    return prints(f"parts = {rows}\nprint({how}[0])", ("Without a <code>key</code> it sorts by the first part of each tuple, the name." if "key" not in how else "The <code>key</code> function gives the value to compare: " + ("the length of the name." if "len" in how else "the number in each tuple.")) + " The last <code>[0]</code> takes the name.")


@pattern("4_6", "capitals-first", 3)
def _(r):
    w = r.sample(["apple", "Banana", "cherry", "Date", "fig", "Grape", "kiwi", "Lemon", "Mango", "pear"], 3)
    if not (any(x[0].isupper() for x in w) and any(x[0].islower() for x in w)):
        return None
    k = r.choice(["", ", key=str.lower", ", key=len"])
    if k == ", key=len" and len({len(x) for x in w}) < 3:
        return None
    return prints(f"names = {w}\nprint(sorted(names{k})[0])", {"": "Without a <code>key</code>, all capitals come before small letters.", ", key=str.lower": "<code>key=str.lower</code> compares the names in small letters, so capitals do not matter.", ", key=len": "<code>key=len</code> sorts by length, so the shortest comes first."}[k])


@pattern("4_6", "which-key", 4)
def _(r):
    w, q = r.sample(THINGS, 3), r.sample(range(1, 60), 3)
    s = [{"name": a, "qty": b} for a, b in zip(w, q)]
    ask, right = r.choice([("the largest quantity first", 'key=lambda d: d["qty"], reverse=True'), ("the smallest quantity first", 'key=lambda d: d["qty"]'), ("the names from a to z", 'key=lambda d: d["name"]'), ("the names from z to a", 'key=lambda d: d["name"], reverse=True')])
    alln = ['key=lambda d: d["qty"], reverse=True', 'key=lambda d: d["qty"]', 'key=lambda d: d["name"]', 'key=lambda d: d["name"], reverse=True']
    line = lambda k: f'print([d["name"] for d in sorted(stock, {k})])'
    return choose_code(f"Which line puts {ask}?", line(right), [line(k) for k in alln if k != right], "The <code>key</code> says what to sort by. Sorting goes upwards, and <code>reverse=True</code> turns it round.", before=f"stock = {s}\n")


@pattern("4_6", "pass-a-function", 2)
def _(r):
    a, k, m = r.randint(2, 9), r.randint(2, 4), r.randint(1, 9)
    f = r.choice([f"lambda n: n * {k}", f"lambda n: n + {m}", f"lambda n: n - {m}"])
    return prints(f"def twice(f, x):\n    return f(f(x))\n\nprint(twice({f}, {a}))", f"<code>twice</code> gets a function and calls it two times: first with {a}, then with the result.")


@pattern("4_6", "sort-by-two", 3)
def _(r):
    w = r.sample(THINGS, 3)
    a, b = r.sample(range(1, 30), 2)
    q = r.choice([[a, b, a], [a, a, b], [b, a, a]])
    rows = list(zip(w, q))
    sign = r.choice(["-", ""])
    return prints(f"parts = {rows}\nparts = sorted(parts, key=lambda p: ({sign}p[1], p[0]))\nprint(parts[0][0], parts[1][0])", ("The minus puts the largest number first. " if sign else "The smallest number comes first. ") + "If two numbers are the same, the name decides, from a to z.")


@pattern("4_6", "what-the-key-gets", 5)
def _(r):
    w, q = r.sample(THINGS, 2), r.sample(range(1, 60), 2)
    rows = list(zip(w, q))
    i = r.choice([0, 1])
    f, v = r.choice([("p[1]", rows[i][1]), ("p[0]", rows[i][0]), ("len(p[0])", len(rows[i][0])), ("-p[1]", -rows[i][1])])
    return typed(f"The lambda is called once for each item. What does it give back for the <b>{'first' if i == 0 else 'second'}</b> item?", f"parts = {rows}\nsorted(parts, key=lambda p: {f})", v, f"<code>p</code> is one whole item: {c(rows[i])}. So {c(f)} is {c(v)}.", "It gives back {{1}}")


@pattern("4_6", "lambdas-in-a-loop", 6)
def _(r):
    n, i = r.randint(3, 6), r.randint(0, 2)
    k = r.randint(2, 9)
    fix = r.random() < .5
    return prints(f"funcs = [lambda{' i=i' if fix else ''}: i * {k} for i in range({n})]\nprint(funcs[{i}]())", "<code>i=i</code> stores the value of <code>i</code> in each function when it is made." if fix else f"The functions look at <code>i</code> only when they are called. By then the loop is over and <code>i</code> is {n - 1} for all of them.")
