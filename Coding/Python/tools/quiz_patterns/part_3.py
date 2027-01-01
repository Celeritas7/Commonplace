"""Part III: collections (lessons 3.1 to 3.6)."""
from .core import *


def _q(items):
    return repr(list(items))


# ---------------------------------------------------------------- 3.1 Lists

@pattern("3_1", "append-or-extend", 3)
def _(r):
    a, b = r.sample(THINGS, r.randint(1, 4)), r.sample(THINGS, r.randint(2, 4))
    m = r.choice(["append", "extend"])
    return prints(f"parts = {a}\nparts.{m}({b})\nprint(len(parts))", "<code>append</code> adds the whole list as <b>one</b> item, so the length grows by 1." if m == "append" else f"<code>extend</code> adds each item on its own, so the length grows by {len(b)}.")


@pattern("3_1", "pop-gives-back", 3)
def _(r):
    n = numbers(r, r.randint(3, 5), 1, 40)
    i = r.choice(["", "0", "1"])
    what = r.choice(["x", "nums", "len(nums) + x"])
    return prints(f"nums = {n}\nx = nums.pop({i})\nprint({what})", ("<code>pop()</code> takes the last item" if not i else f"<code>pop({i})</code> takes the item at position {i}") + " out of the list and gives it back.")


@pattern("3_1", "sort-gives-none", 5)
def _(r):
    n = r.sample(range(1, 30), 3)
    line = r.choice(["nums = nums.sort()", "nums = nums.sort()", "nums.sort()", "nums = sorted(nums)", "sorted(nums)", "x = nums.sort()"])
    return choose("What does this print?", f"nums = {n}\n{line}\nprint(nums)", run(f"nums = {n}\n{line}\nprint(nums)").out, [None, sorted(n), n, sorted(n, reverse=True)],
                  "<code>.sort()</code> changes the list itself and gives back <code>None</code>. <code>sorted()</code> gives a new list and leaves the old one alone.")


@pattern("3_1", "plus-or-plus-equals", 3)
def _(r):
    n, k = numbers(r, r.randint(2, 4), 1, 20), numbers(r, r.randint(1, 3), 1, 20)
    line = r.choice([f"b += {k}", f"b = b + {k}"])
    return prints(f"a = {n}\nb = a\n{line}\nprint(len(a))", "<code>b += ...</code> makes the same list longer, and <code>a</code> is another name for that list." if "+=" in line else "<code>b + ...</code> builds a new list and <code>b</code> now points to that one. <code>a</code> keeps the old list.")


@pattern("3_1", "grid-trap", 6)
def _(r):
    w, h, v = r.randint(2, 3), r.randint(2, 4), r.randint(1, 9)
    trap = r.random() < .5
    made = f"[[0] * {w}] * {h}" if trap else f"[[0] * {w} for _ in range({h})]"
    col, row = r.randrange(w), r.randint(0, h - 1)
    return prints(f"grid = {made}\ngrid[0][{col}] = {v}\nprint(grid[{row}])", f"<code>* {h}</code> puts the <b>same</b> row in the list {h} times, so a change shows in all of them." if trap else "Each round makes a new row, so only row 0 changes.")


@pattern("3_1", "steps", 3)
def _(r):
    n = r.sample(range(1, 10), 3)
    k, m = r.sample(range(10, 30), 2)
    gone = r.choice(n)
    steps = r.sample([f"nums.append({k})", f"nums.insert(0, {m})", f"nums.remove({gone})", "nums.pop()", "nums.reverse()"], 3)
    return prints("\n".join([f"nums = {n}"] + steps + ["print(nums)"]), "Go line by line: <code>append</code> adds at the end, <code>insert(0, ...)</code> at the front, <code>remove</code> takes a value away, <code>pop()</code> the last item, <code>reverse</code> turns the list round.")


@pattern("3_1", "remove-or-pop", 3)
def _(r):
    n = r.sample([1, 2, 3, 5, 7, 8, 9], 4)
    k = r.choice([1, 2, 3, 5])
    m = r.choice(["remove", "pop"])
    code = f"nums = {n}\nnums.{m}({k})\nprint(nums)"
    other = f"nums = {n}\nnums.{'pop' if m == 'remove' else 'remove'}({k})\nprint(nums)"
    return happens(code, [(other,), f"It prints {n}", "It prints None", "It stops with ValueError", "It stops with IndexError"],
                   f"<code>remove({k})</code> looks for the <b>value</b> {k}" + (" and takes it out." if k in n else ", and it is not in the list.") if m == "remove" else f"<code>pop({k})</code> takes the item at <b>position</b> {k}" + ("." if k < 4 else ", and the last position here is 3."))


@pattern("3_1", "which-method", 4)
def _(r):
    a, b = r.sample(THINGS, 4)[:2], r.sample(THINGS, 2)
    if set(a) & set(b):
        return None
    return choose_code(f"Which code adds the two parts, so that it prints <code>{esc(a + b)}</code>?", f"parts.extend({b})\nprint(parts)", [f"parts.append({b})\nprint(parts)", f"parts = parts.extend({b})\nprint(parts)", f"parts.insert(0, {b})\nprint(parts)"],
                       "<code>extend</code> adds each one and changes the list itself. Do not write <code>parts = parts.extend(...)</code>: that puts <code>None</code> in <code>parts</code>.", str(a + b), f"parts = {a}\n")


@pattern("3_1", "move-last-first", 7)
def _(r):
    n = r.sample(range(1, 30), 4)
    return order("Put the lines in order, so that the last number moves to the front and the new list is printed.", f"nums = {n}\nlast = nums.pop()\nnums.insert(0, last)\nprint(nums)", "First take the last one out and keep it, then put it in at position 0.")


# ---------------------------------------------------------------- 3.2 Indexing and slicing

@pattern("3_2", "cut-a-piece", 3)
def _(r):
    n = r.sample(range(1, 40), 6)
    a = r.randint(0, 3)
    s = r.choice([f"{a}:{r.randint(a + 1, 6)}", f":{r.randint(1, 4)}", f"{a + 1}:", f"-{r.randint(1, 3)}:", f":-{r.randint(1, 3)}"])
    return prints(f"a = {n}\nprint(a[{s}])", "The start is in, the stop is not. A minus counts from the end. Nothing before the colon means from the start, nothing after it means to the end.")


@pattern("3_2", "how-long", 2)
def _(r):
    size = r.randint(6, 20)
    i = r.randint(0, 6)
    j = r.randint(i, size + 5)
    real = max(0, min(j, size) - i)
    return prints(f"a = list(range({size}))\nprint(len(a[{i}:{j}]))", f"Stop minus start is {j - i}." if j <= size else f"The list ends at {size}, and a slice simply stops there: {size} - {i} = {real}.")


@pattern("3_2", "copy-or-alias", 2)
def _(r):
    n = numbers(r, 3, 1, 20)
    k = r.randint(30, 60)
    made = r.choice(["a[:]", "a", "a.copy()", "a[0:3]"])
    i = r.randint(0, 2)
    return prints(f"a = {n}\nb = {made}\nb[{i}] = {k}\nprint(a[{i}])", "<code>b = a</code> is only a second name for the same list." if made == "a" else f"{c(made)} makes a new list, so <code>a</code> keeps its {n[i]}.")


@pattern("3_2", "drop-the-last", 5)
def _(r):
    n = r.sample(range(1, 40), r.randint(4, 5))
    s = r.choice([":-1", "0:len(a)", "0:len(a) - 1", ":len(a)", "1:-1", "1:len(a)"])
    return prints(f"a = {n}\nprint(a[{s}])", "The stop is already left out. So <code>len(a)</code> reaches the end exactly, and <code>-1</code> or <code>len(a) - 1</code> drops the last item.")


@pattern("3_2", "put-in-a-slice", 3)
def _(r):
    size = r.randint(4, 7)
    n = numbers(r, size, 1, 9)
    i = r.randint(0, 2)
    j = r.randint(i, size)
    new = numbers(r, r.randint(0, 4), 10, 40)
    if len(new) == j - i:
        return None
    if r.random() < .25 and j > i:
        return prints(f"a = {n}\ndel a[{i}:{j}]\nprint(len(a))", f"The slice covers {j - i} items, and they are gone: {size} - {j - i}.")
    return prints(f"a = {n}\na[{i}:{j}] = {new}\nprint(len(a))", f"The slice covers {j - i} of the {size} items. They go out, and {len(new)} new ones come in: {size} - {j - i} + {len(new)}. The list changes its length by itself.")


@pattern("3_2", "past-the-end", 4)
def _(r):
    n = numbers(r, 3, 1, 30)
    k = r.randint(3, 8)
    e = r.choice([f"a[{k}]", f"a[{k}:]", f"a[1:{k + 1}]", "a[2:1]", f"a[-{k}]", f"a[-{k}:]"])
    return happens(f"a = {n}\nprint({e})", ["It stops with IndexError", "It prints []", f"It prints {n}", f"It prints {n[1:]}", f"It prints {n[-1]}", "It prints None"], "One position that does not exist is an error. A slice never is: it gives what is there, or an empty list.")


@pattern("3_2", "every-second", 3)
def _(r):
    n = r.sample(range(1, 30), 5)
    s = r.choice(["::2", "1::2", "::-1", "::-2", ":3:2", "::3", "3::-1"])
    return prints(f"a = {n}\nprint(a[{s}])", "The third number is the step. With a minus it walks backwards.")


@pattern("3_2", "which-slice", 4)
def _(r):
    n = r.sample(range(1, 50), 6)
    k = r.randint(2, 4)
    ask, right, wrong = r.choice([(f"the last {k} items", f"a[-{k}:]", [f"a[-{k}]", f"a[:-{k}]", f"a[{k}:]" if k != 3 else "a[4:]", f"a[-{k}:-1]"]),
                                  (f"the first {k} items", f"a[:{k}]", [f"a[:{k - 1}]", f"a[1:{k}]", f"a[{k}:]" if k != 3 else "a[4:]", f"a[:{k + 1}]"]),
                                  (f"everything except the first {k}", f"a[{k}:]", [f"a[{k + 1}:]", f"a[{k - 1}:]", f"a[:-{k}]", f"a[{k}:-1]"]),
                                  (f"everything except the last {k}", f"a[:-{k}]", [f"a[:{k}]" if k != 3 else "a[:4]", f"a[-{k}:]", f"a[:-{k - 1}]", f"a[:-{k + 1}]"])])
    return choose_code(f"Which line prints {ask}?", f"print({right})", [f"print({w})" for w in wrong], "Before the colon: where it starts. After it: where it stops, and that one is left out. A minus counts from the end.", before=f"a = {n}\n")


# ---------------------------------------------------------------- 3.3 Tuples and unpacking

@pattern("3_3", "comma-makes-it", 5)
def _(r):
    n, w = r.randint(1, 50), r.choice(THINGS)
    v = r.choice([f"({n})", f"({n},)", f'("{w}")', f'("{w}",)', f"{n},", f"({n}, {n + 1})", f"{n}, {n + 2}", "()", f'("{w}", {n})'])
    x = eval(v)
    return choose("What does this print?", f"x = {v}\nprint(type(x).__name__)", type(x).__name__, ["tuple", "int", "str", "list"], "The comma makes a tuple. Brackets alone only group, as in <code>(a + b) * c</code>. Only <code>()</code>, the empty one, needs no comma.")


@pattern("3_3", "length-trap", 5)
def _(r):
    w = r.choice(WORDS + THINGS)
    comma = r.random() < .5
    return prints(f'parts = ("{w}"{"," if comma else ""})\nprint(len(parts))', "With the comma it is a tuple with one item." if comma else f"Without a comma it is just the text {c(w)}, so <code>len</code> counts its letters.")


@pattern("3_3", "star-takes-rest", 3)
def _(r):
    n = r.sample(range(1, 30), r.randint(3, 5))
    left = r.choice(["first, *rest", "*rest, last", "first, *rest, last", "a, b, *rest"])
    return prints(f"{left} = {n}\nprint(rest)", "Each plain name takes one item. The name with the star gets everything else, as a list.")


@pattern("3_3", "swap-twice", 3)
def _(r):
    a, b, d = r.sample(range(1, 30), 3)
    line = r.choice(["a, b, c = b, c, a", "a, b, c = c, a, b", "a, b = b, a", "b, c = c, b", "a, c = c, a", "a, b = b, a + b", "a, b, c = c, b, a"])
    return prints(f"a, b, c = {a}, {b}, {d}\n{line}\nprint(a, b, c)", "The right side is worked out first, with the old values. Then all names on the left get their new value at once.")


@pattern("3_3", "right-number", 6)
def _(r):
    n = tuple(numbers(r, r.randint(2, 4), 1, 20))
    left = r.choice(["x, y", "x, y", "x, y, z", "x, *y"])
    code = f"{left} = {n}\nprint(x)"
    return happens(code, ["It stops with ValueError", f"It prints {n[0]}", f"It prints {n}", "It stops with TypeError", f"It prints {n[1]}"], f"The tuple has {len(n)} items. " + ("The star takes as many as are left, so it always fits." if "*" in left else f"There are {left.count(',') + 1} names, and the two numbers must be the same."))


@pattern("3_3", "what-may-change", 6)
def _(r):
    a, b, k = numbers(r, 3, 1, 20)
    line = r.choice([f"t[1] = {k}", f"t[0].append({k})", f"t[0][0] = {k}", f"t.append({k})", f"t[0] = [{k}]"])
    code = f"t = ([{a}], {b})\n{line}\nprint(t)"
    return happens(code, ["It stops with TypeError", "It stops with AttributeError", f"It prints ([{a}, {k}], {b})", f"It prints ([{k}], {b})", f"It prints ([{a}], {k})", f"It prints ([{a}], {b})"],
                   "You cannot change the places of a tuple, and it has no <code>append</code>. But a list <b>inside</b> it is a normal list and can change.")


@pattern("3_3", "two-results", 3)
def _(r):
    n = r.sample(range(1, 40), r.randint(3, 4))
    pair = r.choice(["min(v), max(v)", "max(v), min(v)", "len(v), max(v)", "min(v), len(v)"])
    line = r.choice(["print(b - a)", "print(b)", "print(a)", "print(a, b)"])
    return prints(f"def both(v):\n    return {pair}\n\na, b = both({n})\n{line}", f"The function gives back one tuple, {c(pair)}. <code>a</code> takes its first part and <code>b</code> its second.")


@pattern("3_3", "loop-over-pairs", 7)
def _(r):
    w, q = r.sample(THINGS, 3), r.sample(range(1, 50), 3)
    rows = list(zip(w, q))
    k = r.randint(5, 40)
    if r.random() < .5:
        return last(f"records = {rows}\nfor name, qty in records:\n    print(f\"{{name}}: {{qty}}\")", "Each round takes one tuple apart: the first part goes to <code>name</code>, the second to <code>qty</code>.")
    return prints(f"records = {rows}\ntotal = 0\nfor name, qty in records:\n    if qty > {k}:\n        total += qty\nprint(total)", f"<code>qty</code> is the second part of each tuple. Only the ones above {k} are added.")


# ---------------------------------------------------------------- 3.4 Dictionaries

@pattern("3_4", "get-or-brackets", 5)
def _(r):
    a, b, d = r.sample(THINGS, 3)
    n, m = numbers(r, 2, 1, 50)
    key = r.choice([a, d, d])
    dflt = r.choice([0, 5, -1])
    e = r.choice([f'stock["{key}"]', f'stock.get("{key}")', f'stock.get("{key}", {dflt})'])
    return happens(f'stock = {{"{a}": {n}, "{b}": {m}}}\nprint({e})', ["It stops with KeyError", "It prints None", f"It prints {n}", f"It prints {dflt}", "It stops with IndexError"],
                   f"{c(key)} is {'in the dictionary' if key == a else 'not in the dictionary'}. For a missing key, <code>[]</code> stops with an error, <code>.get(k)</code> gives None, and <code>.get(k, x)</code> gives x.")


@pattern("3_4", "key-or-value", 6)
def _(r):
    a, b = r.sample(THINGS, 2)
    n, m = r.sample(range(1, 50), 2)
    e, v = r.choice([(f'"{a}" in stock', True), (f"{n} in stock", False), (f"{m} in stock.values()", True), (f'"{b}" in stock.values()', False), (f'"{a}" not in stock', False), (f"{n} not in stock", True)])
    return choose("What does this print?", f'stock = {{"{a}": {n}, "{b}": {m}}}\nprint({e})', v, ["True", "False", "KeyError", "None"], "<code>in</code> looks only at the keys. To look at the values, write <code>.values()</code>.")


@pattern("3_4", "add-or-update", 2)
def _(r):
    w = r.sample(THINGS, 4)
    steps = []
    for _i in range(3):
        k = r.choice(w)
        steps.append(f'stock["{k}"] = {r.randint(1, 50)}')
    return prints(f'stock = {{"{w[0]}": {r.randint(1, 50)}, "{w[1]}": {r.randint(1, 50)}}}\n' + "\n".join(steps) + "\nprint(len(stock))", "A new key adds an entry. A key that is already there only gets a new value, so the length stays the same.")


@pattern("3_4", "walk-items", 3)
def _(r):
    w, q = r.sample(THINGS, 3), r.sample(range(1, 50), 3)
    d = dict(zip(w, q))
    form = r.choice(["items", "keys", "values"])
    loop = {"items": "for name, qty in stock.items():\n    print(name, qty)", "keys": "for x in stock:\n    print(x)", "values": "for x in stock.values():\n    print(x)"}[form]
    return last(f"stock = {d}\n{loop}", {"items": "<code>.items()</code> gives the key and the value together.", "keys": "A loop over the dictionary itself gives only the keys.", "values": "<code>.values()</code> gives only the values."}[form] + " They come in the order in which they were put in.")


@pattern("3_4", "count-with-get", 7)
def _(r):
    w = [r.choice("abc") for _ in range(r.randint(5, 8))]
    k = r.choice("abcd")
    return prints(f'text = "{" ".join(w)}"\ncount = {{}}\nfor word in text.split():\n    count[word] = count.get(word, 0) + 1\nprint({r.choice([f"count.get({k!r}, 0)", "len(count)"])})',
                  "<code>count.get(word, 0)</code> is the number so far, or 0 the first time. So <code>count</code> holds how often each word comes, and its length is the number of different words.")


@pattern("3_4", "inside-a-dict", 2)
def _(r):
    a, b = r.sample(THINGS, 2)
    n, m = r.sample(range(1, 40), 2)
    x, y = r.sample(CITIES, 2)
    e = r.choice([f'parts["{a}"]["qty"]', f'parts["{b}"]["city"]', f'parts["{a}"]["qty"] + parts["{b}"]["qty"]', f'len(parts["{b}"])', f'parts["{b}"]["qty"]'])
    return prints(f'parts = {{\n    "{a}": {{"qty": {n}, "city": "{x}"}},\n    "{b}": {{"qty": {m}, "city": "{y}"}},\n}}\nprint({e})', "Read from left to right: the first brackets pick the inner dictionary, the second pick a value from it.")


@pattern("3_4", "allowed-key", 6)
def _(r):
    n, w = numbers(r, 2, 1, 20), r.choice(THINGS)
    k = r.choice([f"[{n[0]}, {n[1]}]", f"({n[0]}, {n[1]})", str(n[0]), f'"{w}"', f"{n[0]}.5", f'["{w}"]'])
    code = f'd = {{{k}: "ok"}}\nprint(d[{k}])'
    return happens(code, ["It stops with TypeError", "It prints ok", "It stops with KeyError", "It prints None"], "A key must be something that cannot change: a text, a number or a tuple. A list can change, so it is not allowed.")


@pattern("3_4", "counter-order", 7)
def _(r):
    w = [r.choice("xyz") for _ in range(5)]
    if len(set(w)) < 2:
        return None
    return order("Put the lines in order, so that it counts each letter and prints the result once at the end.", f"count = {{}}\nfor x in {w}:\n    old = count.get(x, 0)\n    count[x] = old + 1\nprint(count)", "Start with an empty dictionary. In the loop, first read the old number (0 if there is none), then store one more.")


# ---------------------------------------------------------------- 3.5 Sets

@pattern("3_5", "no-doubles", 2)
def _(r):
    n = numbers(r, r.randint(5, 8), 1, 6)
    k = r.randint(1, 7)
    add = r.random() < .5
    return prints(f"s = set({n})\n" + (f"s.add({k})\n" if add else "") + "print(len(s))", "A set keeps each value once. " + ((f"{k} is already in it, so adding it changes nothing." if k in n else f"{k} is new, so it counts too.") if add else "So count only the different numbers."))


@pattern("3_5", "set-math", 3)
def _(r):
    a, b = sorted(r.sample(range(1, 9), 4)), sorted(r.sample(range(1, 9), 4))
    op = r.choice(["&", "|", "-", "^"])
    return prints(f"a = {{{str(a)[1:-1]}}}\nb = {{{str(b)[1:-1]}}}\nprint(sorted(a {op} b))", {"&": "<code>&amp;</code> keeps what is in both.", "|": "<code>|</code> takes everything that is in one or the other.", "-": "<code>a - b</code> keeps what is in a but not in b.", "^": "<code>^</code> keeps what is in only one of the two."}[op])


@pattern("3_5", "what-is-missing", 3)
def _(r):
    w = r.sample(THINGS, 5)
    have, need = w[:3], [w[1], w[2], w[3]] + ([w[4]] if r.random() < .4 else [])
    ask, right = r.choice([("the parts you still have to order", "needed - have"), ("the parts you have and also need", "have & needed"), ("the parts you have but do not need", "have - needed"), ("every part that is in one of the two sets", "have | needed")])
    alln = ["needed - have", "have & needed", "have - needed", "have | needed"]
    return choose(f"Which one gives {ask}?", "have = {" + _q(have)[1:-1] + "}\nneeded = {" + _q(need)[1:-1] + "}", right, [x for x in alln if x != right], "<code>-</code> takes away, <code>&amp;</code> means in both, <code>|</code> means in either. Read <code>needed - have</code> as: needed, without what I have.", mono=True)


@pattern("3_5", "which-braces", 5)
def _(r):
    n, w = r.randint(1, 20), r.choice(THINGS)
    v = r.choice(["{}", "set()", f'{{"{w}"}}', f'{{"{w}": {n}}}', f"{{{n}, {n + 1}}}", f"{{{n}: {n + 1}}}", "set([])", f"[{n}]", f'set("{w}")', "dict()"])
    return choose("What does this print?", f"x = {v}\nprint(type(x).__name__)", type(eval(v)).__name__, ["set", "dict", "list", "tuple"], "With a colon it is a dict, without one it is a set. Empty braces <code>{}</code> are a dict; an empty set is <code>set()</code>.")


@pattern("3_5", "remove-or-discard", 2)
def _(r):
    a = sorted(r.sample(range(1, 9), 3))
    k = r.randint(1, 9)
    m = r.choice(["remove", "discard"])
    code = f"s = {{{str(a)[1:-1]}}}\ns.{m}({k})\nprint(len(s))"
    return happens(code, ["It stops with KeyError", "It prints 2", "It prints 3", "It stops with ValueError", "It prints None"], f"{k} is {'in the set, so both would take it out' if k in a else 'not in the set'}. " + ("" if k in a else "<code>discard</code> does not mind that, <code>remove</code> stops with an error."))


@pattern("3_5", "no-first-item", 6)
def _(r):
    a = sorted(r.sample(range(1, 30), 3))
    s = f"{{{str(a)[1:-1]}}}"
    e, _w = r.choice([("s[0]", 0), ("sorted(s)[0]", 1), ("len(s)", 2), ("sorted(s)[-1]", 3), (f"{a[1]} in s", 4), ("s[-1]", 5), ("max(s)", 6)])
    return happens(f"s = {s}\nprint({e})", ["It stops with TypeError", f"It prints {a[0]}", f"It prints {a[-1]}", "It stops with IndexError", "It prints True"], "A set has no order, so <code>s[0]</code> does not work. <code>sorted(s)</code> makes a list, and a list has positions.")


@pattern("3_5", "sorted-without-doubles", 4)
def _(r):
    n = numbers(r, 5, 1, 9)
    if len(set(n)) == 5:
        return None
    return prints(f"nums = {n}\nprint(sorted(set(nums)))", "<code>set</code> takes the doubles out, and <code>sorted</code> makes an ordered list of the rest.")


@pattern("3_5", "how-many-different", 7)
def _(r):
    w = [r.choice(["red", "blue", "green", "pink"]) for _ in range(r.randint(5, 7))]
    return prints(f'words = "{" ".join(w)}".split()\nprint(len(words) - len(set(words)))', f"There are {len(w)} words, and {len(set(w))} of them are different. The rest are repeats.")


# ---------------------------------------------------------------- 3.6 Comprehensions

@pattern("3_6", "filter-and-change", 2)
def _(r):
    n = r.sample(range(1, 15), 5)
    k = r.randint(4, 10)
    e = r.choice(["n * 2", "n + 1", "n", "n * 10"])
    t = r.choice([f"n > {k}", "n % 2 == 0", f"n < {k}", "n % 2"])
    return prints(f"nums = {n}\nprint([{e} for n in nums if {t}])", f"Read it as: for each <code>n</code> in the list, if {c(t)}, keep {c(e)}. The test looks at the old <code>n</code>.")


@pattern("3_6", "two-places-for-if", 5)
def _(r):
    n = r.sample(range(1, 15), 4)
    k = r.randint(3, 11)
    front = f"[n if n > {k} else 0 for n in nums]"
    end = f"[n for n in nums if n > {k}]"
    pre = f"nums = {n}\n"
    x = r.choice([front, end])
    y = front if x == end else end
    return choose_output(f"{pre}print({x})", [(f"{pre}print({y})",), (f"{pre}print([n > {k} for n in nums])",), (f"{pre}print([0 if n > {k} else n for n in nums])",), "SyntaxError"],
                         "An <code>if</code> at the end is a filter: fewer items come out. <code>if ... else</code> at the front chooses a value, and every item stays.")


@pattern("3_6", "how-many-stay", 3)
def _(r):
    a, k = r.randint(6, 30), r.choice([2, 3, 4, 5])
    return prints(f"print(len([n for n in range({a}) if n % {k} == 0]))", f"The numbers from 0 to {a - 1} that divide by {k}: {', '.join(str(x) for x in range(0, a, k))}. 0 counts too.")


@pattern("3_6", "make-a-dict", 3)
def _(r):
    w = r.sample(THINGS, 3)
    q = [r.randint(0, 9) for _ in w]
    d = dict(zip(w, q))
    k = r.randint(0, 5)
    form = r.choice(["keep", "len"])
    if form == "len":
        return prints(f"words = {w}\nsizes = {{w: len(w) for w in words}}\nprint(sizes[{r.choice(w)!r}])", "Each word becomes a key, and its length is the value.")
    return prints(f"stock = {d}\nkept = {{k: v for k, v in stock.items() if v > {k}}}\nprint(len(kept))", f"Only the pairs with a value above {k} go into the new dictionary.")


@pattern("3_6", "set-of-remainders", 2)
def _(r):
    n, k = numbers(r, r.randint(4, 6), 1, 20), r.randint(2, 5)
    return prints(f"nums = {n}\nprint(len({{n % {k} for n in nums}}))", f"The remainders are {', '.join(str(x % k) for x in n)}. Braces without a colon make a set, so each one counts once.")


@pattern("3_6", "loop-to-comprehension", 1)
def _(r):
    n = r.sample(range(-9, 20), 5)
    k, m = r.randint(0, 8), r.randint(2, 4)
    code = f"nums = {n}\nout = []\nfor n in nums:\n    if n > {k}:\n        out.append(n * {m})\nprint(out)"
    want = run(code).out
    return choose_code("Which line prints the same as this loop?", f"print([n * {m} for n in nums if n > {k}])", [f"print([n for n in nums if n * {m} > {k}])", f"print([n > {k} for n in nums])", f"print([n * {m} if n > {k} else n for n in nums])", f"print([n * {m} for n in nums])"],
                       "First what you keep, then the loop, then the filter at the end.", None if not want else f"{want}\n{want}", code + "\n")


@pattern("3_6", "sum-of-some", 6)
def _(r):
    a = r.randint(4, 7)
    e = r.choice(["n * n", "n * 2", "n + 1", "n"])
    f = r.choice(["", " if n % 2", " if n % 2 == 0", " if n > 2"])
    return prints(f"print(sum({e} for n in range({a}){f}))", f"<code>n</code> goes from 0 to {a - 1}" + (f", but only the ones with {c(f[4:])}" if f else "") + ". Work out each value, then add them.")


@pattern("3_6", "clean-the-lines", 3)
def _(r):
    w = [x if r.random() < .6 else r.choice(["", "  "]) for x in r.sample(THINGS, 5)]
    rows = [r.choice(["", " "]) + x + r.choice(["", " "]) if x.strip() else x for x in w]
    e = r.choice(["[x.strip() for x in lines if x.strip()]", "[x for x in lines if x]", "[x.strip() for x in lines]", "[x for x in lines if x.strip()]"])
    return prints(f"lines = {rows}\nprint(len({e}))", "An empty text counts as false, but a text with only spaces counts as true. <code>.strip()</code> in the filter makes both count as empty.")
