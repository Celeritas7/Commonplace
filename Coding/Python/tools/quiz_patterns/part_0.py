"""Part 0: getting started (lessons 0.1 to 0.4)."""
from .core import *

# ---------------------------------------------------------------- 0.1 What Python is


@pattern("0_1", "typo-last", 5)
def _(r):
    a, b = r.sample(range(2, 13), 2)
    word = r.choice(["start", "hello", "ready", "begin"])
    name, bad = r.choice([("width", "widht"), ("price", "prise"), ("total", "totl"), ("speed", "sped")])
    lines = [f"{name} = {a}", f'print("{word}")', f"print({name} * {b})", f"print({bad})"]
    if r.random() < .5:
        lines = [lines[0], lines[2], lines[1], lines[3]]
    code = "\n".join(lines)
    x = run(code)
    return typed("This stops with a <code>NameError</code>. What is the last thing it prints <b>before</b> that?", code, x.lines[-1],
                 f"Python runs line by line. It only finds the wrong name {c(bad)} when it gets to line {x.line}; the lines above have already printed.", "{{1}}")


@pattern("0_1", "typo-line", 5)
def _(r):
    name, bad = r.choice([("width", "widht"), ("price", "prise"), ("count", "cuont"), ("speed", "sped")])
    a, b = numbers(r, 2, 2, 30)
    lines = [f"{name} = {a}", 'print("start")', f"print({name} + {b})", f"print({name} * 2)", 'print("end")']
    k = r.choice([2, 3])
    lines[k] = lines[k].replace(name, bad)
    return error_line("At which line does this program stop?", "\n".join(lines),
                      f"{c(bad)} is not a name Python knows. The lines before it run normally; the lines after it never run.", "NameError")


@pattern("0_1", "inside-or-outside", 6)
def _(r):
    n = r.randint(3, 7)
    items = ", ".join(map(str, numbers(r, n, 1, 9)))
    inside = r.random() < .5
    code = f"count = 0\nfor n in [{items}]:\n    count += 1\n{'    ' if inside else ''}print(count)"
    return count(code, f"The <code>print</code> is {'indented, so it is inside the loop and runs once for each item' if inside else 'not indented, so it is after the loop and runs once'}. The list has {n} items.")


@pattern("0_1", "two-prints", 6)
def _(r):
    n = r.randint(2, 6)
    items = ", ".join(map(str, numbers(r, n, 1, 9)))
    a, b = r.choice([(1, 0), (1, 1), (0, 0)])
    code = f'for n in [{items}]:\n    x = n + 1\n{"    " * a}print("one")\n{"    " * b}print("two")'
    return count(code, f"The list has {n} items. A line with four spaces runs {n} times, a line without them runs once: {n if a else 1} + {n if b else 1}.")


@pattern("0_1", "hidden-bug", 2)
def _(r):
    today, other = r.sample(["Mon", "Tue", "Wed", "Fri", "Sun"], 2)
    hit = r.random() < .5
    n = r.randint(2, 9)
    code = f'day = "{today}"\nif day == "{today if hit else other}":\n    print("total: " + {n})\nprint("done")'
    right = "It stops with TypeError, and prints nothing" if hit else "It prints done"
    return choose(f'What happens? <code>"total: " + {n}</code> is a type mistake.', code, right,
                  ["It prints done", "It stops with TypeError, and prints nothing", "It prints done, then stops with TypeError", f"It prints total: {n}, then done"],
                  "Types are checked when a line runs. " + (f"The day is {today}, so the line with the mistake does run." if hit else f"The day is {today}, so the line with the mistake never runs and nobody notices it."))


@pattern("0_1", "loop-result", 3)
def _(r):
    words = r.sample(["ok", "error", "slow", "error 5", "ready", "no error", "done"], 5)
    code = "count = 0\nfor line in [" + ", ".join(f'"{w}"' for w in words) + ']:\n    if "error" in line:\n        count += 1\nprint(count)'
    return prints(code, "It adds 1 for each text that has <code>error</code> somewhere in it.")


@pattern("0_1", "line-order", 3)
def _(r):
    name = r.choice(["price", "score", "hour", "weight"])
    items = ", ".join(map(str, numbers(r, 3, 2, 40)))
    return order(f"Put the lines in order, so that the program adds up every {name} and prints the total once.",
                 f'total = 0\nfor {name} in [{items}]:\n    total += {name}\nprint(total)',
                 "Set up first, then the loop with its indented line, and the <code>print</code> last, without indentation.")


# ---------------------------------------------------------------- 0.2 Installing Python

def _paths(r):
    u = r.choice(["mia", "ken", "me", "ravi", "sara"])
    return [f"C:\\Users\\{u}\\anaconda3\\python.exe", f"C:\\Users\\{u}\\AppData\\Local\\Microsoft\\WindowsApps\\python.exe",
            f"C:\\Python3{r.randint(9, 13)}\\python.exe", f"C:\\Users\\{u}\\anaconda3\\envs\\{r.choice(['work', 'test', 'plots'])}\\python.exe"]


PACKAGES = ["requests", "pandas", "flask", "openpyxl", "seaborn", "pillow", "rich", "tqdm"]


@pattern("0_2", "first-path", 3)
def _(r):
    p = r.sample(_paths(r), 3)
    q = choose("<code>where python</code> shows this. Which one starts when you type <code>python</code>?", "\n".join(p), p[0], p[1:] + ["The newest one"],
               "<code>where python</code> lists them in the order Windows searches. The first line wins.")
    return q


@pattern("0_2", "where-installed", 5)
def _(r):
    p, k = r.sample(_paths(r), 2), r.choice(PACKAGES)
    same = r.random() < .5
    code = f"installed with:  {p[0]} -m pip install {k}\nrunning in:      {p[0] if same else p[1]}"
    return choose(f"You run <code>import {k}</code>. What happens?", code, "It works" if same else f"ModuleNotFoundError: No module named '{k}'",
                  ["It works", f"ModuleNotFoundError: No module named '{k}'", "SyntaxError", "Python downloads it first"],
                  "A package is installed for one Python, not for the whole computer. " + ("Here both lines name the same python.exe." if same else "Here another python.exe runs your code, and it has its own packages."))


@pattern("0_2", "conda-or-pip", 6)
def _(r):
    k = r.choice(PACKAGES)
    has = r.random() < .5
    return choose(f"You use Anaconda and need <code>{k}</code>. " + ("Conda has it." if has else "<code>conda install</code> says it cannot find it.") + " What do you type?", "",
                  f"conda install {k}" if has else f"pip install {k}", [f"conda install {k}", f"pip install {k}", f"python install {k}", f"import {k}"],
                  "Use conda first. Use pip only when conda does not have the package.", mono=True)


@pattern("0_2", "missing-module", 2)
def _(r):
    k = r.sample(PACKAGES, 3)
    have = k[:2]
    use = r.choice(k)
    code = f"$ conda list\n{have[0]}\n{have[1]}\n\n$ python report.py\n# first line of report.py: import {use}"
    return choose("This Python has only these two extra packages. What happens?", code, "It works" if use in have else f"ModuleNotFoundError: No module named '{use}'",
                  ["It works", f"ModuleNotFoundError: No module named '{use}'", f"It installs {use} and goes on", "NameError"],
                  f"{c('import ' + use)} looks in the packages of the Python that is running. {c(use)} is {'in the list' if use in have else 'not in the list, and Python never installs it by itself'}.")


@pattern("0_2", "which-command", 3)
def _(r):
    jobs = {"show the version of Python": "python --version", "list every python.exe that Windows finds": "where python", "list the installed packages": "conda list",
            "show which python.exe is really running": 'python -c "import sys; print(sys.executable)"'}
    k = r.choice(PACKAGES)
    jobs[f"install {k} with conda"] = f"conda install {k}"
    jobs[f"run the file {k}_test.py"] = f"python {k}_test.py"
    job = r.choice(list(jobs))
    wrong = [v for v in jobs.values() if v != jobs[job]]
    r.shuffle(wrong)
    return choose(f"Which command do you use to {job}?", "", jobs[job], wrong, f"{c(jobs[job])} does that. Type it in Anaconda Prompt.", mono=True)


@pattern("0_2", "no-install-needed", 2)
def _(r):
    own = r.choice(["math", "json", "pathlib", "random", "csv", "datetime"])
    other = r.sample(PACKAGES, 3)
    return choose("Which of these comes with Python itself, so you never install it?", "", own, other,
                  f"{c(own)} is in the standard library. The other three are extra packages.", mono=True)


# ---------------------------------------------------------------- 0.3 Script, REPL, notebook

def _cells(cells, runs):
    """Run notebook cells in the given order; what the last one prints."""
    return run("\n".join(cells[i - 1] for i in runs)).lines[-1]


@pattern("0_3", "stale-cell", 5)
def _(r):
    a, b = r.sample(range(10, 90, 10), 2)
    n = r.randint(2, 5)
    name = r.choice(["price", "width", "speed", "hours"])
    shown = f"[1]  {name} = {b}        # was {a}, changed now, not run again\n[2]  double = {name} * {n}\n[3]  print(double)     # run again now"
    ans = _cells([f"{name} = {a}", f"double = {name} * {n}", "print(double)"], [1, 2, 3])
    return typed("You ran all three cells. Then you changed cell 1 but ran only cell 3 again. What does cell 3 print?", shown, ans,
                 f"Python still remembers the old {c(name + ' = ' + str(a))}. Changing the text of a cell does nothing until you run it.", "It prints {{1}}")


@pattern("0_3", "run-again", 2)
def _(r):
    a, b = r.randint(1, 9), r.randint(2, 6)
    op = r.choice(["+", "*"])
    k = r.randint(2, 4)
    cells = [f"x = {a}", f"x = x {op} {b}", "print(x)"]
    shown = "\n".join(f"cell {i}:  {s}" for i, s in enumerate(cells, 1))
    ans = _cells(cells, [1] + [2] * k + [3])
    return typed(f"In a notebook you run cell 1 once, cell 2 <b>{k} times</b>, and then cell 3. What does it print?", shown, ans,
                 f"A notebook keeps its variables between runs, so each run of cell 2 works on the last {c('x')}.", "It prints {{1}}")


@pattern("0_3", "script-twice", 3)
def _(r):
    a, b = r.randint(1, 9), r.randint(2, 9)
    script = r.random() < .5
    body = f"total = total + {b}"
    code = f"total = {a}\n{body}\nprint(total)"
    if script:
        return typed("You run this <b>script</b> two times. What does the second run print?", code, a + b, "A script starts fresh each time. Nothing is left from the first run.", "It prints {{1}}")
    shown = f">>> total = {a}\n>>> {body}\n>>> {body}\n>>> total"
    return typed("You type this in the <b>REPL</b>. What does the last line show?", shown, _cells([f"total = {a}", body, "print(total)"], [1, 2, 2, 3]),
                 "The REPL remembers every line until you close it.", "It shows {{1}}")


@pattern("0_3", "lost-output", 6)
def _(r):
    a, b, d = numbers(r, 3, 2, 20)
    lines = [f"x = {a}", f"x + {b}", f"print(x * {d})", "x"]
    r_ = r.choice([lines, lines[:3], [lines[0], lines[2], f"print(x - {b})", "x"], [lines[0], lines[1], "x"]])
    code = "\n".join(r_)
    n = sum(s.startswith("print") for s in r_)
    return typed("You save this as a <b>script</b> and run it. How many lines does it print?", code, n,
                 "A script shows only what you <code>print()</code>. A line with just a value shows something in a notebook or the REPL, but not in a script.", "{{1}} lines")


@pattern("0_3", "restart-all", 6)
def _(r):
    a, b = r.randint(2, 9), r.randint(2, 9)
    n = r.randint(3, 8)
    shown = f"[{n + 2}]  x = {a}\n[{n + 5}]  x = x + {b}\n[{n + 6}]  print(x)      →  {a + b * r.randint(2, 4)}"
    return typed("The number under this notebook looks odd. You choose <b>Restart &amp; Run All</b>. What does it print now?", shown, _cells([f"x = {a}", f"x = x + {b}", "print(x)"], [1, 2, 3]),
                 "Restart clears every variable, and Run All runs each cell once, from the top. Before, the middle cell had run more than once.", "It prints {{1}}")


@pattern("0_3", "last-run", 6)
def _(r):
    n = r.sample(range(1, 20), 4)
    names = r.sample(["load", "clean", "plot", "sum", "save", "check"], 4)
    shown = "\n".join(f"[{k}]  {name}_data()" for k, name in zip(n, names))
    first = r.random() < .5
    k = n.index(min(n) if first else max(n))
    return choose(f"Which of these cells ran <b>{'first' if first else 'last'}</b>?", shown, f"{names[k]}_data()", [f"{x}_data()" for x in names],
                  f"The number in brackets is the order in which the cells ran. The {'lowest' if first else 'highest'} is [{n[k]}]. Their place on the page says nothing.", mono=True)


@pattern("0_3", "which-tool", 8)
def _(r):
    use = {"A script (.py file)": ["rename files every night at 2 o'clock", "send a colleague a program they can start", "do the same report every Monday", "run a job with nobody watching"],
           "The REPL": ["check what 17 % 5 gives", "see quickly what type() says about a value", "try one line before you put it in your file", "find out what len('hello') is"],
           "A notebook": ["explore new data step by step, with plots", "explain a calculation with text between the steps", "try five ways to draw the same chart", "show a colleague how you got to a result"]}
    tool = r.choice(list(use))
    return choose(f"You want to {r.choice(use[tool])}. What fits best?", "", tool, list(use) + ["A compiler"],
                  "Script: for work you repeat or hand over. REPL: for one quick question. Notebook: for exploring and explaining.")


# ---------------------------------------------------------------- 0.4 Reading a traceback

def _trace(r):
    file = r.choice(["report", "stats", "prices", "sensor"]) + ".py"
    inner, outer = r.choice([("average", "summary"), ("share", "show"), ("rate", "main"), ("mean", "report")])
    top = [f"# {w}" for w in r.sample(["settings", "readings", "version 2", "by Mia", "test data"], r.randint(0, 4))]
    kind = r.choice(["zero", "key", "type", "name"])
    bad = {"zero": ("return sum(values) / len(values)", "[]"), "key": ('return values["total"]', '{"sum": 4}'),
           "type": ("return values + 1", '"12"'), "name": ("return valeus[0]", "[3, 4]")}[kind]
    code = "\n".join(top + [f"def {inner}(values):", f"    {bad[0]}", "", f"def {outer}(data):", f"    print({inner}(data))", "", f"{outer}({bad[1]})"])
    return run(code, name=file), inner, outer, file, code


@pattern("0_4", "where-it-broke", 2)
def _(r):
    x, inner, outer, file, code = _trace(r)
    return typed("On which line did Python stop?", x.text, x.line, "Read from the bottom. The frame just above the error message is the place where it broke.", "Line {{1}}")


@pattern("0_4", "which-function", 3)
def _(r):
    x, inner, outer, file, code = _trace(r)
    if r.random() < .5:
        return typed("In which function did it break?", x.text, inner, f"The lowest frame says {c('in ' + inner)}. That is where the error happened.", "In {{1}}", [inner + "()"])
    return typed(f"Which function called {c(inner)}?", x.text, outer, f"The frame above {c('in ' + inner)} is the caller: {c('in ' + outer)}.", "{{1}}", [outer + "()"])


@pattern("0_4", "error-type", 4)
def _(r):
    a, b = r.randint(2, 9), r.choice(THINGS)
    cases = [(f"print({b})", "NameError", f"There is no name {c(b)}: without quotes it is a name, not text."), (f'print("{b}" + {a})', "TypeError", "You cannot add a number to a text."),
             (f"print({a} / 0)", "ZeroDivisionError", "Nothing can be divided by 0."), (f'print(int("{b}"))', "ValueError", "The type is right, a text, but this text is not a number."),
             (f'print({{"{b}": {a}}}["{b}s"])', "KeyError", f"The dictionary has the key {c(b)}, not {c(b + 's')}."), (f'print("{b}"', "SyntaxError", "The bracket is never closed, so nothing runs at all.")]
    code, err, why = r.choice(cases)
    assert run(code).error == err, code
    wrong = [e for _, e, _ in cases if e != err]
    r.shuffle(wrong)
    return choose("Which error does this give?", code, err, wrong, why, mono=True)


@pattern("0_4", "misspelled", 6)
def _(r):
    a, b = r.choice([("customer_id", "custmer_id"), ("quantity", "quantty"), ("temperature", "temprature"), ("address", "adress"), ("received", "recieved"), ("length", "lenght")])
    n = r.randint(2, 40)
    if r.random() < .5:
        x = run("\n" * n + f'row = {{"{a}": {n}}}\nprint(row["{b}"])', name="orders.py")
    else:
        x = run("\n" * n + f"{a} = {n}\nprint({b})", name="orders.py")
    return typed("Which word in the code is spelled wrong? Type it as it stands there.", x.text.split(". Did you")[0], b, "The text after the colon names the exact word. Read that before you read your code.", "{{1}}")


@pattern("0_4", "open-bracket", 5)
def _(r):
    a, b, d = r.sample(["a", "b", "x", "y", "m", "n"], 2) + [r.randint(1, 9)]
    lines = [f"{a} = {d}", f"{b} = {d + 2}", f"total = max({a}, {b})", "print(total)", f"print(min({a}, {b}))"]
    k = r.choice([2, 3, 4])
    lines[k] = lines[k][:-1]
    lines += ['print("end")'] if r.random() < .5 else [f"print({a})"]
    return error_line("One bracket is never closed. Which line has the mistake?", "\n".join(lines),
                      "Count the brackets in each line. The message says <code>'(' was never closed</code> and names the line where it was opened. Nothing runs, not even line 1.", "SyntaxError")


@pattern("0_4", "what-to-read", 8)
def _(r):
    x, inner, outer, file, code = _trace(r)
    rows = x.text.split("\n")
    return choose("Which line of this traceback do you read <b>first</b>?", x.text, rows[-1], [rows[0], rows[1].strip(), rows[-2].strip()],
                  "The last line says what broke: the type of the error, then the detail. After that, read upwards to see where.", mono=True)


@pattern("0_4", "how-far", 8)
def _(r):
    a, b = r.randint(2, 9), r.randint(1, 9)
    lines = ['print("one")', f"x = {a}", 'print("two")', f"print(x + {b})"]
    bad = r.choice(['print("3" + 4)', "print(y)", "print(x / 0)"])
    at = r.randint(1, 4)
    lines.insert(at, bad if at > 1 or "x /" not in bad else "print(y)")
    code = "\n".join(lines)
    x = run(code)
    return typed("How many lines does this print before it stops with an error?", code, len(x.lines), f"Line {x.line} gives a {c(x.error)}. Only the prints above it have run.", "{{1}} lines")
