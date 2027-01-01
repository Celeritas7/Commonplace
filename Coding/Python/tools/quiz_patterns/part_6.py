"""Part VI: files, formats and the OS (lessons 6.1 to 6.4)."""
import json

from .core import *

FILES = ["parts", "log", "notes", "stock", "orders", "report", "names", "jobs"]
ENC = 'encoding="utf-8"'


def save(name, text, mode="w"):
    return f'with open("{name}", "{mode}", {ENC}) as f:\n    f.write({json.dumps(text, ensure_ascii=False)})\n'


# ---------------------------------------------------------------- 6.1 Reading and writing text files


@pattern("6_1", "what-is-in-it", 2)
def _(r):
    f, (a, b) = r.choice(FILES) + ".txt", some(r, THINGS, 2)
    mode = r.choice(["w", "a"])
    code = save(f, a + "\n") + save(f, b + "\n", mode) + f'with open("{f}", {ENC}) as f:\n    print(f.read().split())'
    return choose_output(code, [f"['{a}', '{b}']", f"['{b}']", f"['{a}']", "[]"], "<code>\"w\"</code> empties the file when it opens, so only the last text is left." if mode == "w" else "<code>\"a\"</code> keeps what is there and adds to the end.")


@pattern("6_1", "which-mode", 2)
def _(r):
    f, n = r.choice(FILES) + ".txt", r.randint(2, 9)
    ask, mode, why = r.choice([
        (f"Add one line to {c(f)} and keep the {n * 10} lines that are in it.", "a", "<code>\"a\"</code> adds to the end and keeps the rest."),
        (f"Make {c(f)} fresh on every run. The old text may go.", "w", "<code>\"w\"</code> empties the file and starts again."),
        (f"Make {c(f)}, but stop with an error if it is already there.", "x", "<code>\"x\"</code> creates a file and refuses to touch one that exists."),
        (f"Count the lines of {c(f)} and change nothing.", "r", "<code>\"r\"</code> only reads. It is also what you get when you give no mode."),
    ])
    return choose(ask + " Which mode?", "", f'"{mode}"', [f'"{m}"' for m in "rwax"], why, mono=True)


@pattern("6_1", "there-or-not", 2)
def _(r):
    f, w = r.choice(FILES) + ".txt", r.choice(THINGS)
    there, mode = r.random() < .5, r.choice("rwax")
    code = (save(f, w) if there else f"# there is no {f} yet\n") + f'with open("{f}", "{mode}", {ENC}) as f:\n    print("open")'
    return happens(code, ["It prints open", "It stops with FileNotFoundError", "It stops with FileExistsError", "It prints nothing"], "<code>\"r\"</code> needs a file that exists. <code>\"x\"</code> needs a name that is still free. <code>\"w\"</code> and <code>\"a\"</code> make the file if it is missing.")


@pattern("6_1", "no-newline", 3)
def _(r):
    f, ws = r.choice(FILES) + ".txt", some(r, THINGS, r.randint(2, 5))
    nl = r.random() < .5
    code = f'with open("{f}", "w", {ENC}) as f:\n    for w in {ws}:\n        f.write(w{" + " + chr(34) + chr(92) + "n" + chr(34) if nl else ""})\n\nwith open("{f}", {ENC}) as f:\n    print(len(f.readlines()))'
    return prints(code, f"The program writes a newline after each of the {len(ws)} words, so each one is a line." if nl else "<code>write</code> adds no newline, as <code>print</code> does. All the words stand on one line.")


@pattern("6_1", "newline-at-the-end", 6)
def _(r):
    f, w = r.choice(FILES) + ".txt", r.choice(THINGS)
    test = r.choice([f'line == "{w}"', f'line.strip() == "{w}"', "len(line)", "len(line.strip())", f'line == "{w}\\n"', f'line.startswith("{w}")'])
    return prints(save(f, w + "\n") + f'with open("{f}", {ENC}) as f:\n    for line in f:\n        print({test})', "A line from a file still ends with its newline, which counts as one character. <code>strip()</code> takes it off.")


@pattern("6_1", "read-twice", 5)
def _(r):
    f, ws = r.choice(FILES) + ".txt", some(r, THINGS, r.randint(2, 5))
    back = r.random() < .5
    code = save(f, "".join(w + "\n" for w in ws)) + f'with open("{f}", {ENC}) as f:\n    first = f.readlines()\n' + ("    f.seek(0)\n" if back else "") + "    second = f.readlines()\nprint(len(first), len(second))"
    n = len(ws)
    return choose_output(code, [f"{n} {n}", f"{n} 0", f"0 {n}", f"{n} {2 * n}"], "The first read moves the bookmark to the end. " + ("<code>f.seek(0)</code> puts it back at the top." if back else "The second read starts there and finds nothing."))


@pattern("6_1", "emptied-by-open", 2)
def _(r):
    f, w, n = r.choice(FILES) + ".txt", r.choice(THINGS), r.randint(2, 20)
    mode = r.choice(["w", "w", "a", "r"])
    code = save(f, w) + f'try:\n    with open("{f}", "{mode}", {ENC}) as f:\n        x = {n} / 0\nexcept ZeroDivisionError:\n    print("error")\nwith open("{f}", {ENC}) as f:\n    print(len(f.read()))'
    return last(code, f"The file had {len(w)} characters. " + ("Opening it with <code>\"w\"</code> emptied it, before the error came." if mode == "w" else f"<code>\"{mode}\"</code> does not empty a file, so they are still there."))


@pattern("6_1", "only-strings", 3)
def _(r):
    f, n, k = r.choice(FILES) + ".txt", r.randint(2, 40), r.randint(2, 5)
    arg = r.choice([f"{n}", f"str({n})", f'f"{{{n} * {k}}}"', f'"{n}" * {k}', f"{n} * {k}", f"[{n}]"])
    return happens(f'with open("{f}", "w", {ENC}) as f:\n    f.write({arg})\nwith open("{f}", {ENC}) as f:\n    print(f.read())', ["It stops with TypeError", f"It prints {n}", f"It prints {n * k}", f"It prints {str(n) * k}", "It prints nothing"], "<code>write</code> takes only a string. A number needs <code>str()</code> or an f-string first.")


@pattern("6_1", "write-then-read", 3)
def _(r):
    f, w = r.choice(FILES) + ".txt", r.choice(THINGS)
    what, show = r.choice([("the text", "f.read()"), ("the text in capitals", "f.read().upper()"), ("how long the text is", "len(f.read())")])
    return order(f"Put the lines in order. It saves {c(w)} in a file, reads it back and prints {what}.", f'with open("{f}", "w", {ENC}) as f:\n    f.write("{w}")\nwith open("{f}", {ENC}) as f:\n    print({show})', "First write, then read. Each <code>with</code> closes its file before the next one starts.")


# ---------------------------------------------------------------- 6.2 os and pathlib


def a_file(r):
    return r.choice(FILES + ["scan_01", "plan.v2", "photo", "list.old"]) + r.choice([".txt", ".pdf", ".csv", ".jpg", ".json"])


@pattern("6_2", "parts-of-a-path", 2)
def _(r):
    a, b, f = r.choice(["reports", "photos", "data", "work"]), r.choice(["2025", "2026", "old", "new"]), a_file(r)
    return prints(f'from pathlib import Path\n\np = Path("{a}") / "{b}" / "{f}"\nprint(p.{r.choice(["name", "stem", "suffix", "parent.name"])})', "<code>name</code> is the last piece, <code>stem</code> is the name without its ending, <code>suffix</code> is the ending with its dot, and <code>parent</code> is the folder.")


@pattern("6_2", "which-part", 2)
def _(r):
    a, f = r.choice(["reports", "photos", "data", "work"]), a_file(r)
    parts = ["p.name", "p.stem", "p.suffix", "p.parent"]
    want = r.choice(parts)
    before = f'from pathlib import Path\n\np = Path("{a}") / "{f}"\n'
    out = run(before + f"print({want})").out
    return choose(f"Which one gives {c(out)}?", before.rstrip(), want, [x for x in parts if x != want], "<code>name</code> is the whole file name, <code>stem</code> has no ending, <code>suffix</code> is only the ending, and <code>parent</code> is the folder.", mono=True)


@pattern("6_2", "only-an-address", 2)
def _(r):
    a, f = r.choice(["reports", "photos", "data", "archive", "inbox"]), r.choice(FILES) + ".txt"
    step = r.choice(["", "p.parent.mkdir()\n", f'p.parent.mkdir()\np.write_text("{r.choice(THINGS)}", {ENC})\n', "p.parent.mkdir()\np.touch()\n"])
    show = r.choice(["p.exists()", "p.exists()", "p.parent.exists()"])
    return prints(f'from pathlib import Path\n\np = Path("{a}") / "{f}"\n{step}print({show})', "A <code>Path</code> is only an address. <code>mkdir</code> makes a folder, and <code>write_text</code> or <code>touch</code> makes the file.", "The folder is empty at the start. What does this print?")


@pattern("6_2", "missing-folder", 6)
def _(r):
    a, f, w = r.choice(["reports", "photos", "data", "archive", "inbox"]), r.choice(FILES) + ".txt", r.choice(THINGS)
    made = r.choice([True, False, False])
    code = f'from pathlib import Path\n\np = Path("{a}") / "{f}"\n' + ("p.parent.mkdir(exist_ok=True)\n" if made else "") + f'p.write_text("{w}", {ENC})\nprint(p.read_text({ENC}))'
    return happens(code, ["It stops with FileNotFoundError", f"It prints {w}", "It prints nothing", "It stops with FileExistsError"], "Writing makes a missing file, but never a missing folder. " + ("Here <code>mkdir</code> made it first." if made else f"The folder {c(a)} is not there. Call <code>p.parent.mkdir()</code> first."), "The folder is empty at the start. What happens?")


@pattern("6_2", "broken-backslash", 6)
def _(r):
    a = r.choice(["new", "temp", "notes", "tools", "backup", "files", "reports", "tests", "names"])
    f = r.choice(FILES) + ".txt"
    bad = r.random() < .6
    if bad:
        return choose("One of these paths is broken before Python opens anything. Which one?", "", f'"C:\\{a}\\{f}"', [f'r"C:\\{a}\\{f}"', f'"C:/{a}/{f}"', f'"C:\\\\{a}\\\\{f}"'], f"In a plain string, <code>\\{a[0]}</code> is one special character and not a backslash and a letter. Use forward slashes or put an <code>r</code> in front.", mono=True)
    return prints(f'print(len({r.choice(["", "r"])}"\\{a}"))', f"In a plain string, <code>\\{a[0]}</code> is one character. With an <code>r</code> in front, the backslash and the letter count as two.")


@pattern("6_2", "count-the-endings", 3)
def _(r):
    names = [f"{x}{r.choice(['.jpg', '.JPG', '.txt', '.Jpg', '.pdf'])}" for x in "abcdef"[:r.randint(4, 6)]]
    low = r.random() < .5
    return prints(f'from pathlib import Path\n\nn = 0\nfor name in {names}:\n    if Path(name).suffix{".lower()" if low else ""} == ".jpg":\n        n += 1\nprint(n)', "<code>lower()</code> makes <code>.JPG</code> and <code>.jpg</code> the same." if low else "<code>.JPG</code> is not equal to <code>.jpg</code>. Without <code>lower()</code> those files are missed.")


@pattern("6_2", "glob-or-rglob", 4)
def _(r):
    end = r.choice(["jpg", "pdf", "txt"])
    files = [f"in/{x}.{r.choice([end, end, 'csv'])}" for x in "abc"[:r.randint(1, 3)]] + [f"in/old/{x}.{r.choice([end, end, 'csv'])}" for x in "de"[:r.randint(1, 2)]]
    call = r.choice([f'glob("*.{end}")', f'rglob("*.{end}")', "iterdir()"])
    return prints(f'from pathlib import Path\n\nfor name in {files}:\n    p = Path(name)\n    p.parent.mkdir(parents=True, exist_ok=True)\n    p.touch()\n\nprint(len(list(Path("in").{call})))', "<code>glob</code> looks in this folder only. <code>rglob</code> also looks in the folders inside it. <code>iterdir</code> gives everything in this folder, and the folder <code>old</code> counts as one.")


@pattern("6_2", "where-does-it-look", 1)
def _(r):
    who, a, f = r.choice(NAMES).lower(), r.choice(["tools", "scripts", "work"]), r.choice(FILES) + ".txt"
    own = r.random() < .5
    home = f"/home/{who}"
    line = f'Path(__file__).parent / "{f}"' if own else f'Path("{f}")'
    right = f"{home}/{a}/{f}" if own else f"{home}/{f}"
    return choose(f"The script is {c(f'{home}/{a}/sort.py')}. You are in {c(home)} and run {c(f'python {a}/sort.py')}. Where does this look?", f"p = {line}", right, [f"{home}/{f}", f"{home}/{a}/{f}", f"/{f}", f"{home}/{a}/sort.py/{f}"], "<code>Path(__file__).parent</code> is the folder that the script is saved in." if own else "A short path starts at the folder you run from, not at the folder of the script.", mono=True)


# ---------------------------------------------------------------- 6.3 CSV


def code_no(r):
    return f"{r.choice('BNPSW')}-{r.randint(1, 99):02d}"


@pattern("6_3", "how-many-cells", 2)
def _(r):
    name = f"{r.choice(THINGS).capitalize()}, {r.choice(['M6', 'M8', 'long', 'steel', 'small, red'])}"
    line = f'{code_no(r)},"{name}",{r.randint(2, 90)}'
    mod = r.random() < .5
    return prints(f"import csv\n\nline = '{line}'\nprint(len({'next(csv.reader([line]))' if mod else 'line.split(chr(44))'}))".replace("chr(44)", '","'), "The <code>csv</code> module knows that a comma in quotes belongs to the cell." if mod else "<code>split</code> cuts at every comma, also at the one in quotes. So the name falls apart.")


@pattern("6_3", "cells-are-text", 5)
def _(r):
    w, n, k = r.choice(THINGS), r.randint(2, 60), r.randint(2, 4)
    e = r.choice([f'row["qty"] * {k}', f'int(row["qty"]) * {k}', f'row["qty"] + "{k}"', f'int(row["qty"]) + {k}'])
    return prints(f'import csv\n\nlines = ["name,qty", "{w},{n}"]\nfor row in csv.DictReader(lines):\n    print({e})', "Every cell of a CSV file is text. Only <code>int()</code> makes it a number.")


@pattern("6_3", "add-the-column", 3)
def _(r):
    ws = some(r, THINGS, 3)
    lines = ["name,qty,shelf"] + [f"{w},{r.randint(1, 30)},{r.randint(1, 9)}" for w in ws]
    col = r.choice(["qty", "shelf"])
    return prints(f'import csv\n\nlines = {lines}\ntotal = 0\nfor row in csv.DictReader(lines):\n    total += int(row["{col}"])\nprint(total)', f"<code>DictReader</code> uses the first line as the names, so <code>row[\"{col}\"]</code> is always that column.")


@pattern("6_3", "which-encoding", 3)
def _(r):
    f = r.choice(FILES) + ".csv"
    who = r.choice(NAMES)
    ask, right, why = r.choice([
        (f"You write {c(f)} with Japanese names, and {who} opens it in Excel with a double click.", "utf-8-sig", "The invisible mark at the front tells Excel which encoding it is."),
        (f"{who} saved {c(f)} in Excel as “CSV UTF-8”. You read it.", "utf-8-sig", "Excel puts its mark at the front, and <code>utf-8-sig</code> takes it off when you read."),
        (f"Excel on a Japanese PC saved {c(f)} as plain CSV, not as CSV UTF-8. {who} sends it to you.", "cp932", "Plain CSV from Excel on a Japanese PC is in the older encoding <code>cp932</code>."),
        (f"You read {c(f)} and get a <code>KeyError</code> for the first column, but you can see its name.", "utf-8-sig", "Excel's mark sticks to the first name. <code>utf-8-sig</code> removes it."),
    ])
    return choose(ask + " Which encoding fits?", "", right, ["utf-8-sig", "cp932", "ascii", "latin-1"], why, mono=True)


@pattern("6_3", "header-or-row", 3)
def _(r):
    ws = some(r, THINGS, r.randint(2, 5))
    lines = ["name,qty"] + [f"{w},{r.randint(1, 30)}" for w in ws]
    tool = r.choice(["reader", "DictReader"])
    return prints(f"import csv\n\nlines = {lines}\nrows = list(csv.{tool}(lines))\nprint(len(rows))", "<code>DictReader</code> uses the first line as the keys, so it is not a row." if tool == "DictReader" else "<code>csv.reader</code> gives every line as a list, the first one with the names too.")


@pattern("6_3", "zeros-at-the-front", 6)
def _(r):
    code = f"00{r.randint(10, 999)}"
    e = r.choice(['row["code"]', 'int(row["code"])', 'len(row["code"])', 'str(int(row["code"]))'])
    return prints(f'import csv\n\nlines = ["code,qty", "{code},{r.randint(2, 40)}"]\nfor row in csv.DictReader(lines):\n    print({e})', "As text, a code keeps its zeros. <code>int()</code> drops them for good, so never convert a code.")


@pattern("6_3", "symptom-and-cause", 6)
def _(r):
    f, w = r.choice(FILES) + ".csv", r.choice(THINGS)
    causes = {
        "newline": 'open(..., newline="") is missing', "enc": "The wrong encoding was used", "split": "The line was cut with split(\",\")", "int": "The cell was not converted with int()",
    }
    ask, k, why = r.choice([
        (f"On Windows, {c(f)} has an empty row after every real one.", "newline", "The <code>csv</code> module writes its own line endings, and Windows adds a second one."),
        (f"The Japanese names in {c(f)} look like <code>繝懊Ν</code>.", "enc", "Garbage on the screen means a wrong guess. The bytes in the file are still good."),
        (f"The part “{w}, long” fills two columns, and the quantity moved one to the right.", "split", "<code>split</code> does not know that a comma in quotes belongs to the cell."),
        (f"You double {(n := r.randint(11, 60))} {w}s and the report says {n}{n}.", "int", "The cell is text, and a text times two is that text twice."),
    ])
    return choose(ask + " What is the cause?", "", causes[k], [v for x, v in causes.items() if x != k], why)


@pattern("6_3", "what-gets-written", 2)
def _(r):
    no, w, n, size = code_no(r), r.choice(THINGS).capitalize(), r.randint(2, 90), r.choice(["M6", "M8", "long", "steel"])
    name = f"{w}, {size}" if r.random() < .7 else f"{w} {size}"
    code = f'import csv\n\nwith open("p.csv", "w", newline="", {ENC}) as f:\n    csv.writer(f).writerow(["{no}", "{name}", {n}])\nwith open("p.csv", {ENC}) as f:\n    print(f.read().strip())'
    return choose_output(code, [f"{no},{name},{n}", f'{no},"{name}",{n}', f'"{no}","{name}","{n}"', f"['{no}', '{name}', {n}]"], "The writer puts quotes only around a cell that needs them, such as one with a comma in it.")


@pattern("6_3", "bad-cell", 3)
def _(r):
    n, k = r.randint(2, 40), r.randint(2, 40)
    bad = r.choice(["n/a", "", "ten", str(r.randint(2, 9)), "4.5"])
    rows = [f"{r.choice(THINGS)},{v}" for v in (n, bad, k)]
    return happens(f'import csv\n\ntotal = 0\nfor row in csv.DictReader({["name,qty"] + rows}):\n    total += int(row["qty"])\nprint(total)', [f"It prints {n + k}", "It stops with ValueError", "It stops with KeyError", f"It prints {n}", "It stops with TypeError"], "<code>int()</code> takes only whole numbers. An empty cell, a word or 4.5 stops the program with <code>ValueError</code>.")


# ---------------------------------------------------------------- 6.4 JSON


@pattern("6_4", "which-function", 2)
def _(r):
    f, w = r.choice(FILES) + ".json", r.choice(THINGS)
    ask, right, why = r.choice([
        (f"A website sent you text about a {w}, and you want a dictionary.", "json.loads", "With an <b>s</b> it reads a string."),
        (f"{c(f)} is open as {c('f')}, and you want the data in it.", "json.load", "Without the s it reads an open file."),
        (f"{c(f)} is open for writing, and you want to save a dictionary in it.", "json.dump", "Without the s it writes into an open file."),
        (f"You have a dictionary about a {w}, and you want it as text to print it.", "json.dumps", "With an <b>s</b> it gives you a string."),
    ])
    return choose(ask + " Which function?", "", right, [x for x in ("json.load", "json.loads", "json.dump", "json.dumps") if x != right], why, mono=True)


@pattern("6_4", "python-to-json", 2)
def _(r):
    w, n = r.choice(THINGS), r.randint(2, 40)
    k, v, t = r.choice([("ok", True, "true"), ("ok", False, "false"), ("note", None, "null")])
    d = {"name": w, k: v} if r.random() < .5 else {k: v, "qty": n}
    good = json.dumps(d)
    return choose_output(f"import json\n\nprint(json.dumps({d}))", [str(d), good.replace('"', "'"), good.replace(t, str(v)), good.replace(t, f'"{v}"')], f"JSON writes {c(v)} as {c(t)}, and its strings always have double quotes.")


@pattern("6_4", "there-and-back", 5)
def _(r):
    a, b, w = r.randint(1, 20), r.randint(1, 20), r.choice(THINGS)
    v, why = r.choice([(f"({a}, {b})", "JSON has no tuples. They come back as lists."), (f'{{{a}: "{w}"}}', "A key in JSON is always a string, so the number comes back as text."), (f"[{a}, {b}.5]", "Numbers and lists come back just as they were."), (f'{{"{w}": ({a}, {b})}}', "JSON has no tuples. They come back as lists."), (f'["{w}", None]', "<code>None</code> goes out as <code>null</code> and comes back as <code>None</code>.")])
    return prints(f"import json\n\nx = {v}\nprint(json.loads(json.dumps(x)))", why)


@pattern("6_4", "reach-inside", 3)
def _(r):
    (a, b), sizes = some(r, THINGS, 2), [numbers(r, r.randint(2, 4), 2, 40) for _ in range(2)]
    i, j = r.randint(0, 1), r.randint(0, 1)
    e = r.choice([f'data["parts"][{i}]["name"]', f'data["parts"][{i}]["sizes"][{j}]', f'len(data["parts"])', f'len(data["parts"][{i}]["sizes"])', f'data["parts"][{i}]["sizes"][-1]'])
    return prints(f'data = {{\n    "parts": [\n        {{"name": "{a}", "sizes": {sizes[0]}}},\n        {{"name": "{b}", "sizes": {sizes[1]}}},\n    ]\n}}\nprint({e})', "One step for each layer, from left to right. Position 0 is the first item.")


@pattern("6_4", "key-may-be-missing", 3)
def _(r):
    n, d = r.randint(2, 40), r.choice([0, 1, 85, 100])
    key = r.choice(["width", "quality"])
    how = r.choice(["get", "brackets"])
    e = f'data.get("quality", {d})' if how == "get" else 'data["quality"]'
    return happens(f"import json\n\ndata = json.loads('{{\"{key}\": {n}}}')\nprint({e})", [f"It prints {n}", f"It prints {d}", "It stops with KeyError", "It prints None"], "The key is there, so you get its value." if key == "quality" else "The key is missing. <code>get</code> gives the second value instead, and square brackets stop with <code>KeyError</code>.")


@pattern("6_4", "valid-json", 6)
def _(r):
    w, n = r.choice(THINGS), r.randint(2, 40)
    b = r.choice(["true", "false", "null"])
    good = f'{{"{w}": {n}, "ok": {b}}}'
    bad = [good.replace('"', "'"), good.replace("}", ",}"), good.replace(b, {"true": "True", "false": "False", "null": "None"}[b]), good.replace("}", "}  # done"), good.replace(f'"{w}"', w)]
    for x in bad:
        assert run(f"import json\njson.loads({x!r})").error == "JSONDecodeError", x
    return choose("Which one is correct JSON?", "", good, r.sample(bad, 3), "JSON wants double quotes, <code>true</code>, <code>false</code> and <code>null</code> in small letters, no comma after the last item, and no comments.", mono=True)


@pattern("6_4", "does-it-load", 6)
def _(r):
    w, n = r.choice(THINGS), r.randint(2, 40)
    t, why = r.choice([
        (f'{{"{w}": {n}}}', "The text is correct JSON."), (f"{{'{w}': {n}}}", "JSON does not accept single quotes."), (f'{{"{w}": {n},}}', "JSON does not accept a comma after the last item."),
        (r.choice(FILES) + ".json", "<code>loads</code> wants the JSON text itself, not the name of a file."),
    ])
    q = '"""' if "'" in t else "'"
    return happens(f'import json\n\ntext = {q}{t}{q}\ndata = json.loads(text)\nprint(data["{w}"])', ["It stops with JSONDecodeError", f"It prints {n}", "It stops with KeyError", "It stops with FileNotFoundError"], why)


@pattern("6_4", "number-as-key", 5)
def _(r):
    n, w = r.randint(1, 30), r.choice(THINGS)
    look = r.choice([str(n), f'"{n}"'])
    src = r.choice(["back", "back", "stock"])
    return prints(f'import json\n\nstock = {{{n}: "{w}"}}\nback = json.loads(json.dumps(stock))\nprint({src}.get({look}))', f"In {c('stock')} the key is the number {n}. JSON made it a string, so in {c('back')} the key is {c(chr(34) + str(n) + chr(34))}.")


@pattern("6_4", "table-or-nested", 1)
def _(r):
    w, n = r.choice(THINGS), r.randint(20, 300)
    ask, right, why = r.choice([
        (f"{n} rows, each with a code, a name and a quantity. A colleague opens them in Excel.", "CSV", "The same columns in every row: that is a table."),
        (f"Each {w} has a code and a list of sizes. Some have two sizes and some have nine.", "JSON", "A list inside a record does not fit in columns."),
        (f"The settings of your program: a folder, three widths, and the owner with a name and a team.", "JSON", "Lists and records inside a record: that is the shape of JSON."),
        (f"One line for each of {n} measurements: the time and the value.", "CSV", "Two columns and many rows: that is a table."),
    ])
    return choose(ask + " Which format fits best?", "", right, ["CSV", "JSON", "A .py file", "A Word file"], why)
