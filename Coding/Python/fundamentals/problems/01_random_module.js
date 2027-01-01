/* made by tools/gen_topic_problems.py: change the problems there */
window.NB_PROBLEMS = [
 {
  "id": "two-dice",
  "level": "Easy",
  "title": "Roll two dice",
  "ask": "Roll two dice, 1 to 6 each. Print both and their sum on one line, like `3 + 5 = 8`.",
  "start": "import random",
  "hint": "`random.randint(1, 6)` can give 1, 6 and everything between. Keep each roll in a variable, because you need it twice.",
  "answer": "import random\n\na = random.randint(1, 6)\nb = random.randint(1, 6)\nprint(f\"{a} + {b} = {a + b}\")",
  "why": "If you call `randint` again for the sum, you get new rolls and the sum is wrong.",
  "tests": [
   {
    "set": {}
   }
  ],
  "judge": "import ast, contextlib, io, random, re\ndef no(reason, out=\"\"):\n    print(reason + \"\\x1e\" + out)\n    raise SystemExit\ndef go(times, **values):\n    src = SRC\n    for name, value in values.items():\n        src, n = re.subn(rf\"(?m)^{name}[ \\t]*=(?!=).*$\", lambda m: f\"{name} = {value!r}\", src, count=1)\n        if not n: no(\"Keep the given line that sets \" + name + \". The check puts other values there.\")\n    code = compile(src, \"your_code.py\", \"exec\")\n    for seed in range(times):\n        random.seed(seed)\n        out = io.StringIO()\n        with contextlib.redirect_stdout(out): exec(code, {\"__name__\": \"__main__\"})\n        yield \"\\n\".join(line.rstrip() for line in out.getvalue().rstrip().split(\"\\n\"))\n\nseen = set()\nfor out in go(300):\n    m = re.fullmatch(r\"(-?\\d+) \\+ (-?\\d+) = (-?\\d+)\", out)\n    if not m: no(\"The line should look like 3 + 5 = 8.\", out)\n    a, b, total = map(int, m.groups())\n    if not (1 <= a <= 6 and 1 <= b <= 6): no(\"A die shows 1 to 6.\", out)\n    if a + b != total: no(\"The sum does not fit the two dice.\", out)\n    seen |= {(\"first\", a), (\"second\", b)}\nif len(seen) < 12: no(\"In 300 runs, some of the numbers 1 to 6 never came up on a die.\", out)\n"
 },
 {
  "id": "winner",
  "level": "Easy",
  "title": "Pick a winner",
  "ask": "Pick one name at random and print it like this: `Winner: Ken`. Every name must have a chance.",
  "start": "import random\nnames = [\"Mia\", \"Ken\", \"Ravi\", \"Sara\"]",
  "hint": "`random.choice()` takes a list and gives back one item.",
  "answer": "import random\nnames = [\"Mia\", \"Ken\", \"Ravi\", \"Sara\"]\n\nprint(\"Winner:\", random.choice(names))",
  "why": "`names[random.randint(0, 4)]` looks right, but it sometimes asks for position 4, which does not exist.",
  "tests": [
   {
    "set": {}
   }
  ],
  "judge": "import ast, contextlib, io, random, re\ndef no(reason, out=\"\"):\n    print(reason + \"\\x1e\" + out)\n    raise SystemExit\ndef go(times, **values):\n    src = SRC\n    for name, value in values.items():\n        src, n = re.subn(rf\"(?m)^{name}[ \\t]*=(?!=).*$\", lambda m: f\"{name} = {value!r}\", src, count=1)\n        if not n: no(\"Keep the given line that sets \" + name + \". The check puts other values there.\")\n    code = compile(src, \"your_code.py\", \"exec\")\n    for seed in range(times):\n        random.seed(seed)\n        out = io.StringIO()\n        with contextlib.redirect_stdout(out): exec(code, {\"__name__\": \"__main__\"})\n        yield \"\\n\".join(line.rstrip() for line in out.getvalue().rstrip().split(\"\\n\"))\n\nfor names in ([\"Mia\", \"Ken\", \"Ravi\", \"Sara\"], [\"Ana\", \"Bo\"]):\n    seen = set()\n    for out in go(200, names=names):\n        if out not in [\"Winner: \" + n for n in names]: no(\"It should print Winner: and one name from the list. The list was \" + str(names) + \".\", out)\n        seen.add(out)\n    if len(seen) < len(names): no(\"In 200 runs, not every name in \" + str(names) + \" was picked.\", out)\n"
 },
 {
  "id": "lottery",
  "level": "Medium",
  "title": "Lottery numbers",
  "ask": "Print a list with 5 different numbers from 1 to 30, from small to large.",
  "start": "import random",
  "hint": "`random.sample(range(1, 31), 5)` picks 5 items and never the same one twice. `sorted()` puts them in order.",
  "answer": "import random\n\nprint(sorted(random.sample(range(1, 31), 5)))",
  "why": "`random.choices` can pick the same number twice. `sample` cannot.",
  "tests": [
   {
    "set": {}
   }
  ],
  "judge": "import ast, contextlib, io, random, re\ndef no(reason, out=\"\"):\n    print(reason + \"\\x1e\" + out)\n    raise SystemExit\ndef go(times, **values):\n    src = SRC\n    for name, value in values.items():\n        src, n = re.subn(rf\"(?m)^{name}[ \\t]*=(?!=).*$\", lambda m: f\"{name} = {value!r}\", src, count=1)\n        if not n: no(\"Keep the given line that sets \" + name + \". The check puts other values there.\")\n    code = compile(src, \"your_code.py\", \"exec\")\n    for seed in range(times):\n        random.seed(seed)\n        out = io.StringIO()\n        with contextlib.redirect_stdout(out): exec(code, {\"__name__\": \"__main__\"})\n        yield \"\\n\".join(line.rstrip() for line in out.getvalue().rstrip().split(\"\\n\"))\n\nseen = set()\nfor out in go(300):\n    try: numbers = ast.literal_eval(out)\n    except Exception: no(\"It should print one list of numbers, like [2, 9, 14, 20, 27].\", out)\n    if not isinstance(numbers, list) or len(numbers) != 5: no(\"It should be a list with 5 numbers.\", out)\n    if len(set(numbers)) < 5: no(\"The same number came up twice.\", out)\n    if not set(numbers) <= set(range(1, 31)): no(\"The numbers should be 1 to 30.\", out)\n    if numbers != sorted(numbers): no(\"The numbers should go from small to large.\", out)\n    seen |= set(numbers)\nif len(seen) < 30: no(\"In 300 runs, some of the numbers 1 to 30 never came up.\", out)\n"
 },
 {
  "id": "shuffled-copy",
  "level": "Medium",
  "title": "Shuffle a copy",
  "ask": "Print the cards in a random order, as a list. On the next line print `cards`, still in the first order.",
  "start": "import random\ncards = [\"A\", \"K\", \"Q\", \"J\", \"10\"]",
  "hint": "`random.shuffle()` changes the list itself. Make a copy first with `cards.copy()`.",
  "answer": "import random\ncards = [\"A\", \"K\", \"Q\", \"J\", \"10\"]\n\nmixed = cards.copy()\nrandom.shuffle(mixed)\nprint(mixed)\nprint(cards)",
  "why": "`mixed = cards` is not a copy. Both names would point to the same list, and both would be shuffled.",
  "tests": [
   {
    "set": {}
   }
  ],
  "judge": "import ast, contextlib, io, random, re\ndef no(reason, out=\"\"):\n    print(reason + \"\\x1e\" + out)\n    raise SystemExit\ndef go(times, **values):\n    src = SRC\n    for name, value in values.items():\n        src, n = re.subn(rf\"(?m)^{name}[ \\t]*=(?!=).*$\", lambda m: f\"{name} = {value!r}\", src, count=1)\n        if not n: no(\"Keep the given line that sets \" + name + \". The check puts other values there.\")\n    code = compile(src, \"your_code.py\", \"exec\")\n    for seed in range(times):\n        random.seed(seed)\n        out = io.StringIO()\n        with contextlib.redirect_stdout(out): exec(code, {\"__name__\": \"__main__\"})\n        yield \"\\n\".join(line.rstrip() for line in out.getvalue().rstrip().split(\"\\n\"))\n\nfor cards in ([\"A\", \"K\", \"Q\", \"J\", \"10\"], [1, 2, 3, 4, 5, 6]):\n    seen = set()\n    for out in go(60, cards=cards):\n        lines = out.split(\"\\n\")\n        if len(lines) != 2: no(\"It should print two lines.\", out)\n        try: mixed = ast.literal_eval(lines[0])\n        except Exception: no(\"The first line should be a list.\", out)\n        if lines[1] != str(cards): no(\"The second line should be the cards in their first order: \" + str(cards), out)\n        if not isinstance(mixed, list) or sorted(map(str, mixed)) != sorted(map(str, cards)): no(\"The first line should have every card once.\", out)\n        seen.add(lines[0])\n    if len(seen) < 10: no(\"The order is the same in too many runs.\", out)\n"
 },
 {
  "id": "password",
  "level": "Hard",
  "title": "Password with a digit",
  "ask": "Print a random password with `length` characters. Use only `letters` and `digits`, with at least one digit. The digit must not always be in the same place.",
  "start": "import random\nletters = \"abcdefghijklmnopqrstuvwxyz\"\ndigits = \"0123456789\"\nlength = 8",
  "hint": "Pick one digit first and fill up the rest from `letters + digits`. Then shuffle the list and join it.",
  "answer": "import random\nletters = \"abcdefghijklmnopqrstuvwxyz\"\ndigits = \"0123456789\"\nlength = 8\n\nchars = [random.choice(digits)]\nchars += random.choices(letters + digits, k=length - 1)\nrandom.shuffle(chars)\nprint(\"\".join(chars))",
  "why": "Picking everything from `letters + digits` gives a digit most of the time, but not always. For real passwords use the `secrets` module: `random` can be predicted.",
  "tests": [
   {
    "set": {}
   }
  ],
  "judge": "import ast, contextlib, io, random, re\ndef no(reason, out=\"\"):\n    print(reason + \"\\x1e\" + out)\n    raise SystemExit\ndef go(times, **values):\n    src = SRC\n    for name, value in values.items():\n        src, n = re.subn(rf\"(?m)^{name}[ \\t]*=(?!=).*$\", lambda m: f\"{name} = {value!r}\", src, count=1)\n        if not n: no(\"Keep the given line that sets \" + name + \". The check puts other values there.\")\n    code = compile(src, \"your_code.py\", \"exec\")\n    for seed in range(times):\n        random.seed(seed)\n        out = io.StringIO()\n        with contextlib.redirect_stdout(out): exec(code, {\"__name__\": \"__main__\"})\n        yield \"\\n\".join(line.rstrip() for line in out.getvalue().rstrip().split(\"\\n\"))\n\nfor length in (8, 5, 12):\n    seen, places = set(), set()\n    for out in go(200, length=length):\n        if len(out) != length: no(\"With length = \" + str(length) + \" it should have \" + str(length) + \" characters.\", out)\n        if not re.fullmatch(\"[a-z0-9]+\", out): no(\"Use only the letters and digits given.\", out)\n        places |= {i for i, c in enumerate(out) if c.isdigit() and sum(map(str.isdigit, out)) == 1}\n        if not re.search(\"[0-9]\", out): no(\"This one has no digit.\", out)\n        if not re.search(\"[a-z]\", \"\".join(seen) + out) and len(seen) > 20: no(\"There are no letters.\", out)\n        seen.add(out)\n    if len(seen) < 100: no(\"The password is the same in too many runs.\", out)\n    if len(places) < 3: no(\"The digit is always in the same place.\", out)\n"
 }
];
