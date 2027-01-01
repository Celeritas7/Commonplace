"""Part V: errors and debugging (lessons 5.1 to 5.4)."""
from .core import *

# ---------------------------------------------------------------- 5.1 try / except / else / finally


@pattern("5_1", "which-blocks-run", 2)
def _(r):
    v = r.choice([str(r.randint(1, 99)), "abc", "4.5", "", "12kg", " 7 ", "-3"])
    clauses = ['try:\n    n = int(text)\n    print("read")', 'except ValueError:\n    print("wrong")']
    if r.random() < .6:
        clauses.append('else:\n    print("good")')
    if r.random() < .6:
        clauses.append('finally:\n    print("done")')
    if len(clauses) < 3:
        return None
    x = f'text = "{v}"\n' + "\n".join(clauses)
    return choose_output(x, ["read / good / done", "wrong / done", "read / wrong", "wrong", "read / good", "read / done", "read / wrong / done"], "If the line with <code>int</code> fails, the rest of <code>try</code> is skipped and <code>except</code> runs. If it works, <code>else</code> runs. <code>finally</code> runs in both cases.")


@pattern("5_1", "name-the-error", 4)
def _(r):
    n, w, k = r.randint(1, 20), r.choice(THINGS), r.randint(5, 12)
    e = r.choice([f'int("{w}")', f'int("{n}.5")', f'{{"{w}": {n}}}["{r.choice(NAMES)}"]', f"[{n}, {n + 1}][{k}]", f"{n} / 0", f'"{w}" + {n}', f"{n} + None", f"{n} % 0", f'"{w}"[{k + 5}]', f'float("{w}")', f"len({n})"])
    err = run(e).error
    return choose("Which name must stand after <code>except</code> to catch this?", e, err, ["ValueError", "TypeError", "KeyError", "IndexError", "ZeroDivisionError"] if r.random() < .5 else ["IndexError", "KeyError", "ValueError", "TypeError"], "ValueError: the right type, but a value that does not fit. TypeError: the wrong type. KeyError: a missing key. IndexError: a position that does not exist.", mono=True)


@pattern("5_1", "finally-and-return", 5)
def _(r):
    a, b = r.choice([("value", "cleanup"), ("result", "closed"), ("answer", "tidy"), ("data", "finished")])
    form = r.choice(["ret", "err", "after"])
    x = r.randint(1, 20)
    body = {"ret": f'        return "{a} {x}"', "err": f'        return {x} / 0', "after": f'        x = {x}'}[form]
    code = f"def f():\n    try:\n{body}\n" + (f'    except ZeroDivisionError:\n        return "zero"\n' if form == "err" else "") + f'    finally:\n        print("{b}")\n' + ("    return x\n" if form == "after" else "") + "\nprint(f())"
    out = run(code).lines
    return choose("What does this print?", code, " / ".join(out), [" / ".join(reversed(out)), out[-1], b, f"{b} / None"], "<code>finally</code> runs on the way out, before the value really comes back. So its print is always first.")


@pattern("5_1", "right-net", 3)
def _(r):
    n = r.randint(1, 30)
    line, err = r.choice([(f"{n} / 0", "ZeroDivisionError"), ('int("x")', "ValueError"), ('{"a": 1}["b"]', "KeyError"), ("[1, 2][5]", "IndexError")])
    catch = r.choice([err, "ValueError", "KeyError", f"({err}, TypeError)", "Exception"])
    return happens(f'try:\n    print({line})\nexcept {catch}:\n    print("caught")\nprint("end {n}")', [f"It prints caught / end {n}", f"It stops with {err}", "It prints caught", f"It prints end {n}"], f"The line raises <code>{err}</code>. " + ("This <code>except</code> catches it, and the program goes on." if catch in (err, "Exception") or err in catch else f"The <code>except</code> waits for <code>{catch}</code>, so it does not catch this one."))


@pattern("5_1", "count-the-good", 7)
def _(r):
    rows = [r.choice([str(r.randint(1, 50)), "x", "", "3.5", str(r.randint(1, 50)), "n/a"]) for _ in range(r.randint(4, 6))]
    good = [x for x in rows if x.isdigit()]
    show = r.choice(["good", "bad"])
    return prints(f"good = 0\nbad = 0\nfor text in {rows}:\n    try:\n        int(text)\n        good += 1\n    except ValueError:\n        bad += 1\nprint({show})", f"<code>int()</code> accepts only whole numbers: {len(good)} of the {len(rows)} texts. After an error the loop goes on with the next one.")


@pattern("5_1", "the-message", 3)
def _(r):
    w, n = r.choice(THINGS), r.randint(2, 30)
    line = r.choice([f'int("{w}")', f"{n} / 0", f'{{"a": {n}}}["{w}"]', f"[{n}][{n + 1}]"])
    code = f"try:\n    {line}\nexcept Exception as e:\n    print(type(e).__name__)"
    return prints(code, "<code>as e</code> gives the error a name. <code>type(e).__name__</code> is the word before the colon in a traceback, and <code>str(e)</code> is the text after it.")


@pattern("5_1", "skips-the-rest", 5)
def _(r):
    k = r.randint(0, 3)
    rows = [f'    print("{w}")' for w in ("one", "two", "three")]
    rows.insert(k, f'    int("{r.choice(["x", "ten", "4.0", "abc"])}")')
    fin = r.random() < .5
    return count("try:\n" + "\n".join(rows) + '\nexcept ValueError:\n    print("error")\n' + ('finally:\n    print("done")\n' if fin else "") + 'print("end")', f"{k} prints run before the mistake, and the rest of <code>try</code> is skipped. Then <code>except</code>" + (", <code>finally</code>" if fin else "") + " and the last line print one line each.")


@pattern("5_1", "build-the-net", 7)
def _(r):
    rows = r.sample([r.choice(["x", "ten", "3.5", "n/a"]), str(r.randint(1, 60))], 2)
    word = r.choice(["wrong", "skip", "no number"])
    return order(f"Put the lines in order. Each number is printed, and for a wrong text it prints <code>{word}</code>.", f'for text in {rows}:\n    try:\n        print(int(text))\n    except ValueError:\n        print("{word}")', "Only the risky line stands in <code>try</code>. The line under <code>except</code> is for the case that it fails.")


# ---------------------------------------------------------------- 5.2 Raising

@pattern("5_2", "first-that-fits", 5)
def _(r):
    line, err, par = r.choice([('{"a": 1}["b"]', "KeyError", "LookupError"), ("[1, 2][7]", "IndexError", "LookupError"), ("5 / 0", "ZeroDivisionError", "ArithmeticError"), ('int("x")', "ValueError", "Exception"), ("len(3)", "TypeError", "Exception")])
    names = r.sample([err, par, r.choice(["TypeError", "KeyError", "ValueError", "IndexError"])], 3)
    if len(set(names)) < 3:
        return None
    code = f"try:\n    {line}\n" + "\n".join(f'except {n}:\n    print("{w}")' for n, w in zip(names, ("first", "second", "third")))
    return choose("What does this print?", code, run(code).out, ["first", "second", "third", "first / second"], f"The line raises <code>{err}</code>, which is also a kind of <code>{par}</code>. Python goes from top to bottom and takes the first <code>except</code> that fits, as with <code>elif</code>.")


@pattern("5_2", "value-or-type", 4)
def _(r):
    n = r.randint(1, 60)
    what, good = r.choice([("quantity", "int"), ("age", "int"), ("number of boxes", "int"), ("year", "int")])
    v, err, why = r.choice([(f"-{n}", "ValueError", "It is a number, as expected, but the value makes no sense."), (f'"{n}"', "TypeError", "It is a text, not a number. The type is wrong."), (f"[{n}]", "TypeError", "It is a list, not a number. The type is wrong."), (f"-{n * 10}", "ValueError", "The type is right, the value is not."), ("None", "TypeError", "<code>None</code> is not a number. The type is wrong.")])
    return choose(f"A function needs a {what}: an <code>int</code>, 0 or more. It gets {c(v)}. Which error fits best?", "", err, ["ValueError", "TypeError", "KeyError", "IndexError"], why, mono=True)


@pattern("5_2", "raise-stops", 3)
def _(r):
    lim, x = r.randint(5, 30), r.randint(-10, 40)
    code = f'def check(x):\n    if x < 0:\n        raise ValueError("negative")\n    if x > {lim}:\n        raise ValueError("too big")\n    return "ok"\n\ntry:\n    print(check({x}))\nexcept ValueError as e:\n    print(e)'
    return prints(code, "<code>raise</code> leaves the function at once. The <code>except</code> catches the error, and printing <code>e</code> shows its message.")


@pattern("5_2", "your-own-error", 3)
def _(r):
    have, want = r.randint(1, 20), r.randint(1, 25)
    catch = r.choice(["StockError", "StockError", "ValueError", "Exception"])
    code = f'class StockError(Exception):\n    """More ordered than there is."""\n\ndef ship(n):\n    if n > {have}:\n        raise StockError("not enough")\n    return "sent"\n\ntry:\n    print(ship({want}))\nexcept {catch}:\n    print("sorry")'
    return happens(code, ["It prints sent", "It prints sorry", "It stops with StockError", "It prints not enough", "It prints sent / sorry"], f"{want} is {'more than' if want > have else 'not more than'} {have}, so " + ("there is no error." if want <= have else "it raises <code>StockError</code>. " + ("<code>StockError</code> is not a kind of <code>ValueError</code>, so nothing catches it." if catch == "ValueError" else "The <code>except</code> catches it.")))


@pattern("5_2", "how-far-it-gets", 3)
def _(r):
    n = numbers(r, 4, 1, 20)
    i = r.randint(0, 3)
    n[i] = -n[i]
    inside = r.random() < .5
    if inside:
        code = f'def check(n):\n    if n < 0:\n        raise ValueError(n)\n\nfor n in {n}:\n    try:\n        check(n)\n        print(n)\n    except ValueError:\n        print("bad")'
    else:
        code = f'def check(n):\n    if n < 0:\n        raise ValueError(n)\n\ntry:\n    for n in {n}:\n        check(n)\n        print(n)\nexcept ValueError:\n    print("bad")'
    return count(code, "The <code>try</code> is inside the loop, so the loop goes on after the bad number. One line for each number." if inside else f"The <code>try</code> is around the whole loop. At the bad number the loop ends: {i} good ones before it, then <code>bad</code>.")


@pattern("5_2", "parent-catches-child", 2)
def _(r):
    line, err = r.choice([('{"a": 1}["b"]', "KeyError"), ("[1, 2][9]", "IndexError"), ('int("x")', "ValueError"), ("4 / 0", "ZeroDivisionError")])
    catch = r.choice(["LookupError", "LookupError", "Exception", "KeyError", "ArithmeticError"])
    tag = r.choice(["caught", "handled", "saved"])
    return happens(f'try:\n    {line}\nexcept {catch}:\n    print("{tag}")', [f"It prints {tag}", f"It stops with {err}", f"It stops with {catch}", "It prints nothing"], f"The error is <code>{err}</code>. <code>LookupError</code> covers KeyError and IndexError, <code>ArithmeticError</code> covers ZeroDivisionError, and <code>Exception</code> covers almost everything.")


@pattern("5_2", "best-message", 6)
def _(r):
    n, what = r.randint(2, 90), r.choice(["qty", "age", "price", "weight", "length"])
    return choose(f"The value of <code>{what}</code> is -{n}. Which line helps most when you look for the cause later?", "", f'raise ValueError(f"{what} cannot be negative, got {{{what}}}")', ['raise ValueError("invalid input")', 'raise Exception("something went wrong")', "return -1"], "A fitting error type, and a message with the name and the bad value in it. <code>return -1</code> is worst: nobody checks it.", mono=True)


@pattern("5_2", "check-then-work", 7)
def _(r):
    n = numbers(r, r.randint(2, 4), 1, 30)
    i = r.randrange(len(n))
    n[i] = -n[i]
    f = r.choice(["price", "pay", "cost"])
    early = r.random() < .5
    check = '    if n < 0:\n        raise ValueError("negative")\n'
    work = '    print("working on", n)\n'
    code = f"def {f}(n):\n" + (check + work if early else work + check) + "\n" + "\n".join(f"{f}({x})" for x in n)
    return typed("This stops with an error. How many lines does it print <b>before</b> that?", code, len(run(code).lines), f"The call with {n[i]} stops the program. " + ("The check comes first, so nothing is printed for that one." if early else "The check comes too late: the line for that one is already printed."), "{{1}} lines")


# ---------------------------------------------------------------- 5.3 The debugging routine

@pattern("5_3", "play-computer", 3)
def _(r):
    n = r.randint(3, 7)
    start, op = r.choice([(0, "total += i"), (1, "total += i"), (0, "total += i * 2"), (1, "total = total * 2"), (0, "total = i")])
    rng = r.choice([f"range({n})", f"range(1, {n})", f"range(1, {n} + 1)"])
    return prints(f"total = {start}\nfor i in {rng}:\n    {op}\nprint(total)", f"Write down <code>total</code> after every round. <code>i</code> goes through {', '.join(map(str, eval(rng)))}.", "Trace it by hand. What does this print?")


@pattern("5_3", "value-after-rounds", 3)
def _(r):
    n = numbers(r, 5, 1, 12)
    k = r.randint(2, 4)
    f = r.choice(["best = n if n > best else best", "best = best + n", "best = n - best"])
    val = 0
    for x in n[:k]:
        val = {"best = n if n > best else best": max(x, val), "best = best + n": val + x, "best = n - best": x - val}[f]
    return typed(f"Trace it by hand. What is <code>best</code> after <b>{k}</b> rounds?", f"best = 0\nfor n in {n}:\n    {f}", val, f"After {k} rounds only {', '.join(map(str, n[:k]))} have been used.", "best is {{1}}")


@pattern("5_3", "off-by-one-fix", 3)
def _(r):
    n = r.randint(2, 5) * 2
    what, bug, right, opts, why = r.choice([
        ("add all the numbers from 1 to n", r.choice(["range(n)", "range(1, n)"]), "range(1, n + 1)", ["range(1, n - 1)", "range(2, n)", "range(n + 2)"], f"The trace shows that {n} is never added, because the stop is left out."),
        ("add the even numbers up to n", "range(2, n, 2)", "range(2, n + 1, 2)", ["range(0, n, 2)", "range(2, n - 1, 2)", "range(1, n + 1, 2)", "range(2, n + 1)"], f"The trace shows that {n} is never added, because the stop is left out."),
        ("count down from n to 1 and add the numbers", "range(n, 1, -1)", "range(n, 0, -1)", ["range(n, 1)", "range(n - 1, 0, -1)", "range(n, 2, -1)"], "The trace shows that 1 is never added. Going down, the stop is left out too.")])
    fn = lambda x: f"def total_to(n):\n    total = 0\n    for i in {x}:\n        total += i\n    return total\n\nprint(total_to({n}))"
    want, got = run(fn(right)).out, run(fn(bug)).out
    return choose(f"This should {what}. Expected {want}, got {got}. What must stand in place of {c(bug)}?", fn(bug), right, [o for o in opts if run(fn(o)).out != want], why, mono=True)


@pattern("5_3", "show-value-and-type", 3)
def _(r):
    n = r.randint(1, 60)
    v = r.choice([f'"{n}"', str(n), f"{n}.0", f'" {n}"', f"[{n}]"])
    name = r.choice(["qty", "raw", "value", "size"])
    spec = r.choice([f"{{{name} = }}", f"{{type({name}).__name__}}", f"{{{name}!r}}", f"{{{name}}}"])
    if v.startswith('" ') and spec == f"{{{name}}}":
        return None
    return prints(f"{name} = {v}\nprint(f\"{spec}\")", "<code>{x = }</code> shows the name and the exact value, with quotes if it is a text. <code>{x}</code> alone looks the same for 5 and \"5\", so it hides the mistake." if "type" not in spec else "The type tells you if it is a number or a text. Both can look the same on the screen.")


@pattern("5_3", "which-step-now", 4)
def _(r):
    n, w = r.randint(3, 90), r.choice(THINGS)
    steps = {"Read the last line of the traceback": [f"The program stops with a traceback at line {n}.", f"Red text appears after you load {w}s.txt. You have not looked at it yet.", "The program crashed, and there are 12 lines of error text."],
             "Find a small input that fails every time": [f"It fails only sometimes, about once in {n} runs.", "It fails with a file of 10,000 rows, and you do not know which row.", "A friend says it crashed, but for you it works."],
             "Trace it by hand with a small input": [f"It runs without an error, but prints {n} where {n + 1} is right.", "No error, but the average is a little too low. You have a list of 3 numbers that shows it.", f"The loop gives one {w} too few, every time, also with 2 items."],
             "Say what you expected and what happened": [f"You only know: \"the {w} report is somehow wrong\".", "You have stared at the code for ten minutes and cannot say what is wrong with the result.", "Somebody writes: \"it does not work\"."]}
    right = r.choice(list(steps))
    return choose(r.choice(steps[right]) + " What do you do first?", "", right, r.sample([s for s in steps if s != right], 3), "Say what is wrong, make it happen every time, trace it by hand, read the error. If there is an error text, it usually names the cause, so read it first.")


@pattern("5_3", "where-it-goes-wrong", 3)
def _(r):
    a, b = numbers(r, 2, 2, 30)
    k = r.randint(2, 5)
    good = [f'raw = "{a}, {b}"', 'parts = raw.split(",")', "nums = [int(p) for p in parts]", "total = sum(nums)", f"print(total * {k})"]
    i, bad, shows, why = r.choice([(1, 'parts = raw.split(";")', f"parts = ['{a}, {b}']", "There is no <code>;</code> in the text, so it is not cut."), (3, "total = max(nums)", f"total = {max(a, b)}", "It takes the largest one in place of the sum."), (2, "nums = [int(p) for p in parts[1:]]", f"nums = [{b}]", "The slice drops the first number.")])
    good[i] = bad
    return {"type": "mcq", "ask": f"It should print {(a + b) * k}. You print the values on the way and see {c(shows)}. Which line has the mistake?", "options": [f"{j}: {x}" for j, x in enumerate(good, 1)], "answer": i, "keep": True, "mono": True, "why": why + " The first value that is wrong shows you the line."}


@pattern("5_3", "input-that-shows-it", 2)
def _(r):
    bug, test, right, wrong, why = r.choice([
        ("best = 0\n    for n in nums:\n        if n > best:\n            best = n\n    return best", "max", "neg", "pos", "It starts at 0. Only a list where every number is below 0 shows that."),
        ("best = 100\n    for n in nums:\n        if n < best:\n            best = n\n    return best", "min", "big", "pos", "It starts at 100. Only a list where every number is above 100 shows that.")])
    pos = [sorted(r.sample(range(1, 90), 2), reverse=r.random() < .5) for _ in range(3)]
    if r.random() < .5:
        pos[0] = [r.randint(1, 50)]
    bad = [-x for x in numbers(r, 2, 1, 40)] if right == "neg" else numbers(r, 2, 101, 300)
    fn = f"def find(nums):\n    {bug}"
    for x in pos:
        assert run(f"{fn}\n\nprint(find({x}))").out == str({"max": max, "min": min}[test](x))
    assert run(f"{fn}\n\nprint(find({bad}))").out != str({"max": max, "min": min}[test](bad))
    return choose(f"This should give the {'largest' if test == 'max' else 'smallest'} number, but it has a mistake. Which input shows it?", fn, bad, pos, why, mono=True)


@pattern("5_3", "print-before-the-line", 5)
def _(r):
    f, w = r.choice(["qty", "price", "size", "weight"]), r.choice(["row", "item", "part"])
    i = r.choice([1, 2])
    return choose(f"The line <code>n = int({w}[\"{f}\"])</code> fails for one {w}. Which print helps most, just before that line?", "", f'print(f"{{{w}[\'{f}\'] = }}")', [f'print("here")', f"print(len({w}))", f'print("{f}")', "print(n)"][:3] if i == 1 else ['print("test")', "print(n)", f'print("{f} ok")'], "Show the exact value that goes into the line that fails. With <code>=</code> you also see quotes and spaces.", mono=True)


# ---------------------------------------------------------------- 5.4 The Mistake Bank

CATS = ["type confusion", "off by one", "aliasing", "truthiness", "scope", "return"]


def _trigger(r, cat):
    a, b = r.sample(range(2, 30), 2)
    k = r.randint(2, 4)
    if cat == "type confusion":
        return r.choice([(f'qty = "{a}"\nprint(qty * {k})', str(a * k)), (f'a = "{a}"\nb = "{b}"\nprint(a + b)', str(a + b))]), "A text is used where a number is needed."
    if cat == "off by one":
        n = r.randint(3, 7)
        return r.choice([(f"total = 0\nfor i in range({n}):\n    total += i\nprint(total)", str(sum(range(n + 1)))), (f"nums = {numbers(r, 3, 1, 9) + [a]}\nprint(nums[0:len(nums) - 1][-1])", str(a))]), "The stop is left out, so the last one is missing."
    if cat == "aliasing":
        return (f"a = [{a}, {b}]\nb = a\nb.append({k})\nprint(a)", f"[{a}, {b}]"), "<code>b = a</code> is a second name, not a copy."
    if cat == "truthiness":
        return r.choice([('reading = 0\nif reading:\n    print("reading:", reading)\nelse:\n    print("no data")', "reading: 0"), (f"discount = 0\nprint(discount or {a})", "0")]), "A real 0 counts as false, so it looks like a missing value."
    if cat == "scope":
        return (f"count = {a}\ndef add():\n    count = {a + k}\nadd()\nprint(count)", str(a + k)), "The <code>count</code> in the function is another, local name."
    return (f"def add(a, b):\n    c = a + b\nprint(add({a}, {b}))", str(a + b)), "The function works the value out but never returns it."


@pattern("5_4", "which-category", 4)
def _(r):
    cat = r.choice(CATS)
    (code, want), why = _trigger(r, cat)
    got = run(code)
    if got.error or got.out == want:
        return None
    return choose(f"Expected: {c(want)}. Actual: {c(got.out)}. Which category is it?", code, cat, r.sample([x for x in CATS if x != cat], 3), why)


@pattern("5_4", "what-happens-really", 3)
def _(r):
    (code, want), why = _trigger(r, r.choice(CATS))
    got = run(code)
    if got.error or got.out == want:
        return None
    return prints(code, f"{why} You would expect {c(want)}, but you get {c(got.out)}.", f"Somebody expected {c(want)} and was wrong. What does this <b>really</b> print?")


@pattern("5_4", "the-fix", 7)
def _(r):
    a, b, k = r.randint(2, 30), r.randint(2, 30), r.randint(2, 5)
    before, right, wrong, why = r.choice([
        (f'qty = "{a}"\n', f"print(int(qty) * {k})", [f"print(qty * {k})", f"print(str(qty) * {k})", f"print(qty + qty)", f"print([qty] * {k})"], "Turn the text into a number first."),
        (f"a = [{a}, {b}]\n", f"b = a.copy()\nb.append({k})\nprint(a)", [f"b = a\nb.append({k})\nprint(a)", f"b = a\nb += [{k}]\nprint(a)", f"a.append({k})\nb = a.copy()\nprint(a)"], "Make a real copy before you change it."),
        (f"n = {k + 2}\n", "print(sum(range(1, n + 1)))", ["print(sum(range(n)))", "print(sum(range(1, n)))", "print(sum(range(n - 1)))"], "The stop is left out, so it must be one more than the last number you want."),
        ("reading = 0\n", 'print("no data" if reading is None else reading)', ['print(reading or "no data")', 'print("no data" if not reading else reading)', 'print(reading if reading else "no data")'], "Ask for <code>None</code>, not for true or false. Then 0 is a normal value.")])
    want = run(before + right).out
    return choose_code(f"It should print <code>{esc(want)}</code>. Which one does?", right, wrong, why, want, before)


@pattern("5_4", "worth-keeping", 6)
def _(r):
    n, w = r.randint(2, 30), r.choice(THINGS)
    good = [f"I thought <code>range({n})</code> includes {n}.", "I thought <code>b = a</code> makes a copy of a list.", f"I thought <code>input()</code> gives a number when I type {n}.", "I thought <code>.sort()</code> gives the sorted list back.", "I thought a function returns the last value it worked out.", "I thought <code>in</code> also looks at the values of a dictionary."]
    bad = [f"I typed <code>pritn({n})</code>.", "I thought I had saved the file, but I had not.", f"I wrote <code>{w}s</code> and meant <code>{w}</code>.", "I thought I had closed the bracket, but I hit the wrong key.", f"I typed {n}0 and meant {n}.", "I thought I was in the other folder."]
    t = lambda s: s.replace("<code>", "").replace("</code>", "")
    return choose("Which of these belongs in your Mistake Bank?", "", t(r.choice(good)), [t(x) for x in r.sample(bad, 3)], "Keep a mistake if you can say: I thought X, but really Y. Typing mistakes teach you nothing when you solve them again.")


@pattern("5_4", "which-field", 2)
def _(r):
    cat = r.choice(CATS)
    (code, want), _w = _trigger(r, cat)
    got = run(code)
    if got.error or got.out == want:
        return None
    line, field, why = r.choice([(f"It should print {want}.", "What you expected", "It says what you wanted to see, in one sentence."), (f"It printed {got.out}.", "What actually happened", "It is the real output, word for word."), (cat, "The category", "It names the kind of mistake. Later this shows you which kind you make most."), (code.split("\n")[0] + " ...", "The trigger", "It is the small piece of code that shows the mistake.")])
    return choose(f"An entry has four fields. Where does this line go: {c(line)}", "", field, [x for x in ("The trigger", "What you expected", "What actually happened", "The category") if x != field], why)


@pattern("5_4", "most-common", 7)
def _(r):
    bank = [r.choice(CATS[:4]) for _ in range(r.randint(6, 8))]
    top = max(set(bank), key=bank.count)
    if sorted(bank.count(x) for x in set(bank))[-2:][0] == bank.count(top) or len(set(bank)) < 2:
        return None
    return prints(f"bank = {bank}\ncount = {{}}\nfor kind in bank:\n    count[kind] = count.get(kind, 0) + 1\nprint(max(count.values()))", f"<code>{top}</code> comes most often. That is the habit to work on first.", "This counts the kinds in a Mistake Bank. What does it print?")
