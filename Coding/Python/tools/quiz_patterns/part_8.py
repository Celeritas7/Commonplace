"""Part VIII: object-oriented Python (lessons 8.1 to 8.5)."""
from .core import *

KINDS = [("Stock", "amount", "bolts"), ("Box", "weight", "red"), ("Account", "balance", "mine"), ("Tank", "level", "water"), ("Shelf", "count", "top")]


def simple(r):
    """A class with one number that can go up and down."""
    C, attr, name = r.choice(KINDS)
    return C, attr, name, f"class {C}:\n    def __init__(self, {attr}):\n        self.{attr} = {attr}\n\n    def add(self, n):\n        self.{attr} += n\n\n    def take(self, n):\n        self.{attr} -= n\n\n"


# ---------------------------------------------------------------- 8.1 Why objects


@pattern("8_1", "each-has-its-own", 5)
def _(r):
    C, attr, _n, code = simple(r)
    a, b, n = r.randint(20, 60), r.randint(20, 60), r.randint(2, 15)
    op, show = r.choice(["add", "take"]), r.choice(["a", "b", "b"])
    return prints(code + f"a = {C}({a})\nb = {C}({b})\na.{op}({n})\nprint({show}.{attr})", f"Two objects from one class, each with its own <code>{attr}</code>. Only {c('a')} was changed.")


@pattern("8_1", "class-function-or-dict", 6)
def _(r):
    n, w, who = r.randint(3, 40), r.choice(THINGS), r.choice(NAMES)
    kinds = ["A class", "A function", "A dictionary"]
    ask, i, why = r.choice([
        (f"Work out the price of {n} {w}s with tax.", 1, "One job, and nothing to remember afterwards."),
        (f"Turn {n} km into miles.", 1, "One job, and nothing to remember afterwards."),
        (f"A game with {n} enemies, each with its own place and health, that move and get hit.", 0, "Each one has its own values, and things it can do."),
        (f"{n} bank accounts that you pay into and take from, and none may go below zero.", 0, "Values that belong together, with a rule to protect."),
        (f"The settings from a file, read once: a folder, a width and the name {who}.", 2, "Only values to look up, and nothing to do with them."),
        (f"The price of each of {n} parts, to look up by code.", 2, "Only values to look up, and nothing to do with them."),
    ])
    return choose(ask + " What fits best?", "", kinds[i], kinds + [f"{n} separate variables"], why)


@pattern("8_1", "equal-or-same", 5)
def _(r):
    xs = numbers(r, 2, 1, 20)
    b = r.choice(["a", str(xs), f"[{xs[0]}] + [{xs[1]}]", "a.copy()", str(xs[::-1])])
    return choose_output(f"a = {xs}\nb = {b}\nprint(a == b, a is b)", ["True True", "True False", "False False", "False True"], f"<code>==</code> asks for equal values, <code>is</code> asks for the same object. " + ("Here both names are on one list." if b == "a" else "Here there are two lists."))


@pattern("8_1", "class-or-instance", 2)
def _(r):
    C, attr, name, code = simple(r)
    n = r.randint(5, 60)
    what, right, why = r.choice([(C, "A class", "It is the plan."), (name, "An instance", "It is one object, made from the plan."), (attr, "An attribute", "It is a value that the object keeps."), ("take", "A method", "It is something the object can do.")])
    return choose(f"What is {c(what)} here?", code + f"{name} = {C}({n})\n{name}.take({r.randint(1, 4)})\nprint({name}.{attr})", right, ["A class", "An instance", "An attribute", "A method"], why)


@pattern("8_1", "how-many-of-a-kind", 2)
def _(r):
    pool = [f'"{r.choice(THINGS)}"', str(numbers(r, 2)), str(r.randint(1, 50)), f'"{r.randint(1, 50)}"', f'{{"a": {r.randint(1, 9)}}}', "[]", f"{r.randint(1, 9)}.5", "{}"]
    xs = r.sample(pool, 5)
    k = r.choice(["list", "str", "dict", "int"])
    return prints(f"things = [{', '.join(xs)}]\nn = 0\nfor x in things:\n    if isinstance(x, {k}):\n        n += 1\nprint(n)", f"<code>isinstance(x, {k})</code> is true for every object made from the class <code>{k}</code>. In quotes it is a string, also when it looks like a number.")


@pattern("8_1", "from-function-to-method", 3)
def _(r):
    C, attr, name = r.choice(KINDS)
    n, f = r.randint(2, 30), r.choice(["take", "add", "remove", "put_back"])
    return choose(f"With a dictionary you write {c(f'{f}({name}, {n})')}. Now {c(name)} is an object with a method {c(f)}. What do you write?", "", f"{name}.{f}({n})", [f"{f}.{name}({n})", f"{name}.{f}({name}, {n})", f"{f}({n}).{name}", f"{C}.{f}({n})"], "The object stands before the dot, so you do not pass it in the brackets.", mono=True)


@pattern("8_1", "rule-in-one-place", 3)
def _(r):
    C, attr, name = r.choice(KINDS)
    a = r.randint(5, 40)
    xs = [r.randint(2, a), r.randint(2, 25)]
    return happens(f'class {C}:\n    def __init__(self, {attr}):\n        self.{attr} = {attr}\n\n    def take(self, n):\n        if n > self.{attr}:\n            raise ValueError("not enough")\n        self.{attr} -= n\n\n{name} = {C}({a})\n{name}.take({xs[0]})\n{name}.take({xs[1]})\nprint({name}.{attr})', ["It stops with ValueError", f"It prints {a - sum(xs)}", f"It prints {a}", "It prints 0", f"It prints {a - xs[0]}"], f"Every <code>take</code> checks first that there is enough. The first call leaves {a - xs[0]}, and the second one takes {xs[1]}.")


@pattern("8_1", "what-kind-is-it", 2)
def _(r):
    w, n = r.choice(THINGS), r.randint(2, 50)
    x = r.choice([f'"{w}".upper()', f'"{w} {n}".split()', f"[{n}, 3].copy()", f'len("{w}")', f'{{"{w}": {n}}}.get("{w}")', f"{n} / 2", f'"{n}" * 2', f'sorted("{w}")', f'dict(a={n})', f"{n} == {n}"])
    return prints(f"x = {x}\nprint(type(x).__name__)", "Every value in Python is an object, and <code>type</code> names the class it was made from.")


# ---------------------------------------------------------------- 8.2 Classes and __init__


@pattern("8_2", "how-many-to-pass", 2)
def _(r):
    w, n = r.choice(THINGS), r.randint(2, 60)
    d = r.random() < .5
    args = r.choice([f'"{w}"', f'"{w}", {n}', f'"{w}", {n}, 1', f'"{w}", {n}'])
    return happens(f"class Part:\n    def __init__(self, name, weight{'=0' if d else ''}):\n        self.name = name\n        self.weight = weight\n\np = Part({args})\nprint(p.weight)", ["It stops with TypeError", f"It prints {n}", "It prints 0", f"It prints {w}", "It prints 1"], "Python fills in <code>self</code>, so you pass the others: a name and a weight." + (" The weight may be left out, and then it is 0." if d else " Both must be there."))


@pattern("8_2", "tidy-in-init", 3)
def _(r):
    no = f"{r.choice('bnpsw')}-{r.randint(1, 99)}"
    f, why = r.choice([("strip().upper()", "No spaces around it, and in capitals."), ("upper()", "In capitals. Spaces would stay."), ("strip()", "Without the spaces around it."), ('replace("-", "")', "Without the dash.")])
    came = f" {no} " if "strip" in f else no
    return prints(f'class Part:\n    def __init__(self, code):\n        self.code = code.{f}\n\np = Part("{came}")\nprint(p.code)', why + " <code>__init__</code> is the right place to tidy a value, once for all.")


@pattern("8_2", "shared-list", 5)
def _(r):
    a, b = some(r, THINGS, 2)
    own = r.random() < .5
    body = "    def __init__(self):\n        self.items = []\n" if own else "    items = []\n"
    return prints(f'class Box:\n{body}\nred = Box()\nblue = Box()\nred.items.append("{a}")\n' + (f'blue.items.append("{b}")\n' if r.random() < .5 else "") + f"print({r.choice(['blue.items', 'len(red.items)', 'len(blue.items)'])})", "The list is made in <code>__init__</code>, so each box gets its own." if own else "The list is written on the class. There is only one, and both boxes use it.")


@pattern("8_2", "kept-or-lost", 2)
def _(r):
    w, n = r.choice(THINGS), r.randint(2, 60)
    attr = r.choice(["weight", "size", "price", "count"])
    ok = r.random() < .4
    return happens(f'class Part:\n    def __init__(self, name, {attr}):\n        self.name = name\n        {"self." if ok else ""}{attr} = {attr}\n\np = Part("{w}", {n})\nprint(p.{attr})', ["It stops with AttributeError", f"It prints {n}", "It stops with NameError", "It prints None"], "<code>self.</code> puts the value on the object, and it stays there." if ok else f"Without <code>self.</code> the value is gone when <code>__init__</code> ends. The object has no <code>{attr}</code>.")


@pattern("8_2", "on-the-class", 3)
def _(r):
    u, v = some(r, ["g", "kg", "mm", "cm", "pcs"], 2)
    line = r.choice([f'a.unit = "{v}"', f'Part.unit = "{v}"'])
    return prints(f'class Part:\n    unit = "{u}"\n\na = Part()\nb = Part()\n{line}\nprint({r.choice(["a.unit", "b.unit", "b.unit"])})', "The value on the class is shared by all parts." + (" Changing it there changes it for everyone who has none of their own." if line.startswith("Part") else " <code>a.unit = ...</code> gives only <code>a</code> a value of its own."))


@pattern("8_2", "read-the-error", 6)
def _(r):
    w, n = r.choice(THINGS), r.randint(2, 60)
    form = r.choice(["spell", "return", "lower", "good"])
    code = f'class Part:\n    def __init__(self, name, count):\n        self.name = name\n        self.{"conut" if form == "spell" else "count"} = count\n' + ("        return self\n" if form == "return" else "") + f'\np = {"part" if form == "lower" else "Part"}("{w}", {n})\nprint(p.{r.choice(["name", "count"]) if form == "good" else "count"})'
    why = {"spell": "The attribute is misspelt in <code>__init__</code>, so <code>count</code> is not found. Check the spelling first.", "return": "<code>__init__</code> must not return anything. Python hands the object over by itself.", "lower": "There is no name <code>part</code> with a small p. Python sees a difference.", "good": "Nothing is wrong here."}[form]
    return happens(code, r.sample(["It stops with AttributeError", "It stops with TypeError", "It stops with NameError"], 3) + [f"It prints {n}"], why)


@pattern("8_2", "build-the-class", 2)
def _(r):
    C, attr = r.choice([("Part", "code"), ("Book", "title"), ("User", "name"), ("City", "name"), ("Tool", "kind")])
    w = {"Part": f"B-{r.randint(1, 99)}", "Book": r.choice(WORDS), "User": r.choice(NAMES), "City": r.choice(CITIES), "Tool": r.choice(["saw", "drill", "file"])}[C]
    return order(f"Put the lines in order. It makes one {C.lower()} and prints {c(w)}.", f'class {C}:\n    def __init__(self, {attr}):\n        self.{attr} = {attr}\nx = {C}("{w}")\nprint(x.{attr})', "First the plan, then one object made from it. <code>__init__</code> puts the value on the object.")


@pattern("8_2", "starting-values", 3)
def _(r):
    who, k = r.choice(NAMES), r.randint(0, 4)
    start = r.choice([0, 1, 10])
    return prints(f'class User:\n    def __init__(self, name):\n        self.name = name\n        self.points = {start}\n\nu = User("{who}")\n' + f"u.points += {r.choice([1, 2, 5])}\n" * k + f"print(vars(u)[\"points\"])", f"Every new user starts with {start}, and nobody has to pass it. Then add what the program adds. <code>vars</code> shows the attributes as a dictionary.")


# ---------------------------------------------------------------- 8.3 Methods and state


@pattern("8_3", "state-over-time", 2)
def _(r):
    C, attr, name, code = simple(r)
    ops = [(r.choice(["add", "take"]), r.randint(1, 9)) for _ in range(r.randint(2, 4))]
    return prints(code + f"{name} = {C}({r.randint(20, 50)})\n" + "".join(f"{name}.{o}({n})\n" for o, n in ops) + f"print({name}.{attr})", "The object remembers its value between the calls. Work through them one after the other.")


@pattern("8_3", "forgot-self", 6)
def _(r):
    f, w = r.choice(["hello", "result", "show", "start"]), r.choice(WORDS)
    form = r.choice(["none", "none", "good", "extra"])
    sig, call = {"none": ("", ""), "good": ("self", ""), "extra": ("self", str(r.randint(1, 9)))}[form]
    return happens(f'class Quiz:\n    def {f}({sig}):\n        return "{w}"\n\nq = Quiz()\nprint(q.{f}({call}))', ["It stops with TypeError", f"It prints {w}", "It stops with NameError", "It prints None"], "The object before the dot is always passed along. " + {"none": "The method has no name for it: <code>self</code> is missing.", "good": "It lands in <code>self</code>, so all is well.", "extra": "So this call passes two things, and the method takes only one."}[form])


@pattern("8_3", "forgot-the-brackets", 5)
def _(r):
    k, limit = r.randint(0, 5), r.randint(2, 4)
    a, b = r.choice([("full", "room left"), ("yes", "no"), ("stop", "go on")])
    call = r.random() < .45
    return choose_output(f'class Box:\n    def __init__(self, n):\n        self.n = n\n\n    def is_full(self):\n        return self.n >= {limit}\n\nbox = Box({k})\nif box.is_full{"()" if call else ""}:\n    print("{a}")\nelse:\n    print("{b}")', [a, b, "True", "An error"], f"With brackets the method runs and compares {k} with {limit}." if call else "Without brackets the method is never called. The <code>if</code> looks at the method itself, and that always counts as true.")


@pattern("8_3", "self-dot-missing", 6)
def _(r):
    C, attr, name = r.choice(KINDS)
    a, n = r.randint(10, 50), r.randint(1, 9)
    body, why = r.choice([(f"self.{attr} = n", "The value on the object is replaced."), (f"{attr} = n", "This makes a local name that is forgotten at once. The object does not change."), (f"self.{attr} += n", "The value on the object goes up."), (f"{attr} += n", f"There is no local <code>{attr}</code> to add to. It is on the object: <code>self.{attr}</code>."), (f"print({attr})", f"Inside the method there is no name <code>{attr}</code>. It is on the object: <code>self.{attr}</code>.")])
    return happens(f"class {C}:\n    def __init__(self, {attr}):\n        self.{attr} = {attr}\n\n    def change(self, n):\n        {body}\n\n{name} = {C}({a})\n{name}.change({n})\nprint({name}.{attr})", [f"It prints {a}", f"It prints {n}", f"It prints {a + n}", "It stops with NameError", "It stops with UnboundLocalError"], why)


@pattern("8_3", "asks-or-tells", 2)
def _(r):
    C, attr, name = r.choice(KINDS)
    n = r.randint(2, 30)
    asks = [("is_low", f"return self.{attr} < {n}"), ("has", f"return n <= self.{attr}"), ("double", f"return self.{attr} * 2"), ("label", f'return f"{{self.{attr}}} left"')]
    tells = [("add", f"self.{attr} += n"), ("empty", f"self.{attr} = 0"), ("take", f"self.{attr} -= n"), ("refill", f"self.{attr} = {n}")]
    t = r.random() < .5
    one, rest = (r.choice(tells), r.sample(asks, 3)) if t else (r.choice(asks), r.sample(tells, 3))
    show = lambda m: f"def {m[0]}(self{', n' if ' n' in m[1] or 'n <' in m[1] else ''}):\n    {m[1]}"
    return choose(f"These are methods of a class {c(C)}. Which one {'<b>changes</b>' if t else 'does <b>not</b> change'} the object?", "", show(one), [show(m) for m in rest], "A method that asks returns something and changes nothing. A method that tells puts a new value on <code>self</code>.", mono=True)


@pattern("8_3", "how-it-prints", 3)
def _(r):
    C, attr, name = r.choice(KINDS)
    w, n = r.choice(THINGS), r.randint(2, 60)
    rep = r.choice([f'f"{C}({{self.name!r}}, {{self.n}})"', f'f"{{self.name}}: {{self.n}}"', f'f"{C}({{self.name}})"', f'f"{{self.n}} x {{self.name}}"'])
    return prints(f'class {C}:\n    def __init__(self, name, n):\n        self.name = name\n        self.n = n\n\n    def __repr__(self):\n        return {rep}\n\nprint({C}("{w}", {n}))', "<code>print</code> uses the text that <code>__repr__</code> returns. <code>!r</code> shows a string with its quotes.")


@pattern("8_3", "what-python-does", 2)
def _(r):
    C, attr, name = r.choice(KINDS)
    n, f = r.randint(2, 30), r.choice(["take", "add", "fill", "set"])
    return choose(f"{c(name)} is a {c(C)}. What does Python make of {c(f'{name}.{f}({n})')}?", "", f"{C}.{f}({name}, {n})", [f"{C}.{f}({n}, {name})", f"{name}.{f}({C}, {n})", f"{f}({name}.{n})", f"{C}({n}).{f}({name})"], "The object before the dot becomes the first value, and that is <code>self</code>.", mono=True)


@pattern("8_3", "stopped-in-time", 3)
def _(r):
    C, attr, name = r.choice(KINDS)
    a, xs = r.randint(5, 20), numbers(r, 3, 2, 12)
    return prints(f'class {C}:\n    def __init__(self, {attr}):\n        self.{attr} = {attr}\n\n    def take(self, n):\n        if n > self.{attr}:\n            raise ValueError("not enough")\n        self.{attr} -= n\n\n{name} = {C}({a})\nfor n in {xs}:\n    try:\n        {name}.take(n)\n    except ValueError:\n        pass\nprint({name}.{attr})', "If there is not enough, the error comes <b>before</b> the value changes. So that one is left out, and the next one is tried.")


# ---------------------------------------------------------------- 8.4 Inheritance

ANIMALS = [("Dog", "woof"), ("Cat", "meow"), ("Cow", "moo"), ("Duck", "quack")]


@pattern("8_4", "which-one-is-found", 2)
def _(r):
    (A, s), own, who = r.choice(ANIMALS), r.random() < .6, r.choice(["child", "child", "parent"])
    return prints(f'class Animal:\n    def speak(self):\n        return "..."\n\n    def legs(self):\n        return {r.choice([2, 4])}\n\nclass {A}(Animal):\n    ' + (f'def speak(self):\n        return "{s}"' if own else "pass") + f"\n\nprint({A if who == 'child' else 'Animal'}().{r.choice(['speak', 'speak', 'legs'])}())", "Python looks on the object, then in its class, then in the parent, and takes the first one it finds. A parent never uses what a child has.")


@pattern("8_4", "add-with-super", 3)
def _(r):
    w, n, x = r.choice(THINGS), r.randint(1, 99), r.choice(["bought", "new", "used", "spare"])
    body = r.choice([f'super().label() + " {x}"', f'"{x} " + super().label()', f'"{x}"', f'super().label().upper()'])
    return prints(f'class Part:\n    def __init__(self, code):\n        self.code = code\n\n    def label(self):\n        return "[" + self.code + "]"\n\nclass MyPart(Part):\n    def label(self):\n        return {body}\n\nprint(MyPart("{w}-{n}").label())', "<code>super().label()</code> gives the parent's result, and the child adds to it." if "super" in body else "The child replaces the method. Without <code>super()</code> the parent's version is never used.")


@pattern("8_4", "forgot-super-init", 6)
def _(r):
    w, who = r.choice(THINGS), r.choice(NAMES)
    ok = r.random() < .45
    show = r.choice(["name", "name", "supplier"])
    return happens(f'class Part:\n    def __init__(self, name):\n        self.name = name\n\nclass BoughtPart(Part):\n    def __init__(self, name, supplier):\n' + ("        super().__init__(name)\n" if ok else "") + f'        self.supplier = supplier\n\np = BoughtPart("{w}", "{who}")\nprint(p.{show})', ["It stops with AttributeError", f"It prints {w}", f"It prints {who}", "It stops with TypeError"], "The child calls the parent's <code>__init__</code>, so the object has both attributes." if ok else "The child has its own <code>__init__</code>, so the parent's does not run by itself. The object has a supplier but no name.")


@pattern("8_4", "is-a-or-has-a", 3)
def _(r):
    a, b, is_a = r.choice([("Car", "Engine", 0), ("Truck", "Vehicle", 1), ("Order", "Customer", 0), ("Circle", "Shape", 1), ("Quiz", "Question", 0), ("Manager", "Employee", 1), ("House", "Door", 0), ("Cat", "Animal", 1), ("Book", "Author", 0), ("Laptop", "Computer", 1), ("Team", "Player", 0), ("Rose", "Flower", 1), ("Phone", "Battery", 0), ("Piano", "Instrument", 1)])
    low = b.lower()
    inherit, hold = f"class {a}({b}):", f"self.{low} = {low}"
    an = "An" if a[0] in "AEIOU" else "A"
    bn = "an" if b[0] in "AEIOU" else "a"
    return choose(f"You write a class {c(a)}, and there is already a class {c(b)}. What fits?", "", inherit if is_a else hold, [hold if is_a else inherit, f"class {b}({a}):", f"{a} = {b}", f"{b}.{a.lower()} = self"], f"{an} {a.lower()} <b>{'is' if is_a else 'has'}</b> {bn} {low}" + (", so it starts from that class." if is_a else ", so it keeps one in an attribute."), mono=True)


@pattern("8_4", "self-is-the-child", 5)
def _(r):
    (A, s), own = r.choice(ANIMALS), r.random() < .6
    w = r.choice(["says", "goes", "does"])
    return prints(f'class Animal:\n    def sound(self):\n        return "nothing"\n\n    def tell(self):\n        return "it {w} " + self.sound()\n\nclass {A}(Animal):\n    ' + (f'def sound(self):\n        return "{s}"' if own else "pass") + f"\n\nprint({r.choice([A, A, 'Animal'])}().tell())", "<code>tell</code> stands in the parent, but <code>self</code> is the object you made. So <code>self.sound()</code> starts looking in the class of that object.")


@pattern("8_4", "is-it-one", 3)
def _(r):
    (A, _s), (B, _t) = r.sample(ANIMALS, 2)
    x, y = r.choice([(A, A), (A, "Animal"), ("Animal", A), (A, B), (B, "Animal"), (B, A), ("Animal", "Animal")])
    return prints(f"class Animal:\n    pass\n\nclass {A}(Animal):\n    pass\n\nclass {B}(Animal):\n    pass\n\nprint(isinstance({x}(), {y}))", "<code>isinstance</code> is true for the class itself and for its parents. A child is also its parent, but a parent is not its child.")


@pattern("8_4", "one-loop-many-kinds", 3)
def _(r):
    n = [r.randint(2, 20) for _ in range(3)]
    k = r.randint(2, 4)
    cls = [r.choice(["Part", "Pack"]) for _ in n]
    return prints(f"class Part:\n    def __init__(self, price):\n        self.price = price\n\n    def cost(self):\n        return self.price\n\nclass Pack(Part):\n    def cost(self):\n        return self.price * {k}\n\nitems = [{', '.join(f'{x}({p})' for x, p in zip(cls, n))}]\nprint(sum(x.cost() for x in items))", "The loop does not ask what kind each one is. Every object uses its own <code>cost</code>.")


@pattern("8_4", "three-levels", 2)
def _(r):
    a, b, d = some(r, ["red", "blue", "green", "gray", "gold"], 3)
    has = [True, r.random() < .5, r.random() < .5]
    m = lambda on, v: f'    def color(self):\n        return "{v}"' if on else "    pass"
    return prints(f"class A:\n{m(True, a)}\n\nclass B(A):\n{m(has[1], b)}\n\nclass C(B):\n{m(has[2], d)}\n\nprint({r.choice('BCC')}().color())", "Python starts in the class of the object and goes up to its parent, then to the parent of that one. It takes the first <code>color</code> it finds.")


# ---------------------------------------------------------------- 8.5 The Quiz app


@pattern("8_5", "whose-job", 2)
def _(r):
    n, who = r.randint(5, 30), r.choice(NAMES)
    jobs = ["Question", "Quiz", "play()"]
    ask, i, why = r.choice([
        (f"Decide if {c(r.choice([' TRUE ', 'true', 'True ']))} counts as right.", 0, "Only the question knows its answer."),
        ("Keep the text of one question.", 0, "That is the data of one question."),
        (f"Know that this is number {r.randint(1, 5)} of {n}.", 1, "The quiz knows the questions and the place."),
        (f"Keep the score of {who}.", 1, "The score belongs to the whole quiz."),
        (f"Print a line of {n} stars after each answer.", 2, "All printing is in one place, outside the classes."),
        (f"Ask {who} to type an answer.", 2, "All <code>input</code> calls are in one place, outside the classes."),
    ])
    return choose(ask + " Whose job is it?", "", jobs[i], jobs + ["The list of data"], why, mono=True)


QUESTION = "class Question:\n    def __init__(self, text, answer):\n        self.text = text\n        self.answer = answer\n\n    def check(self, given):\n        return given.strip().lower() == self.answer.lower()\n\n"


@pattern("8_5", "does-it-count", 3)
def _(r):
    a = r.choice(["True", "False", *CITIES])
    g = r.choice([a.upper(), f" {a.lower()} ", a[0], a + ".", f"{a}  ", a.lower(), a[:-1], a[0] + " " + a[1:]])
    return prints(QUESTION + f'q = Question("...", "{a}")\nprint(q.check("{g}"))', "<code>strip</code> takes off the spaces at both ends, and <code>lower</code> makes capitals and small letters the same. Everything else must fit exactly.")


@pattern("8_5", "count-the-score", 3)
def _(r):
    n = r.randint(3, 5)
    right = [r.choice(["a", "b", "c"]) for _ in range(n)]
    given = [x if r.random() < .55 else r.choice(["a", "b", "c"]) for x in right]
    s = sum(x == y for x, y in zip(right, given))
    return prints(f"class Quiz:\n    def __init__(self, answers):\n        self.answers = answers\n        self.number = 0\n        self.score = 0\n\n    def give(self, x):\n        self.score += x == self.answers[self.number]\n        self.number += 1\n\nquiz = Quiz({right})\nfor x in {given}:\n    quiz.give(x)\nprint(quiz.score, quiz.number)", f"<code>True</code> counts as 1 and <code>False</code> as 0, so the score is {s}. The number goes up each time, right or wrong.")


@pattern("8_5", "own-copy", 5)
def _(r):
    n = r.randint(3, 6)
    bank = [f"Q{i}" for i in range(1, n + 1)]
    copy = r.random() < .5
    k = r.randint(1, 2)
    return prints(f"class Quiz:\n    def __init__(self, questions):\n        self.questions = {'list(questions)' if copy else 'questions'}\n\nbank = {bank}\na = Quiz(bank)\nb = Quiz(bank)\n" + "a.questions.pop()\n" * k + f"print(len({r.choice(['b.questions', 'b.questions', 'bank', 'a.questions'])}))", "<code>list(questions)</code> makes a copy, so each quiz has its own list." if copy else "No copy is made: both quizzes and <code>bank</code> share one list.")


@pattern("8_5", "is-there-a-next", 3)
def _(r):
    n, k = r.randint(2, 5), r.randint(0, 5)
    k = min(k, n + 1)
    return happens(f"class Quiz:\n    def __init__(self, questions):\n        self.questions = questions\n        self.number = 0\n\n    def has_next(self):\n        return self.number < len(self.questions)\n\nquiz = Quiz({[f'Q{i}' for i in range(1, n + 1)]})\nquiz.number = {k}\nprint({r.choice(['quiz.has_next()', 'quiz.questions[quiz.number]'])})", ["It prints True", "It prints False", "It stops with IndexError", f"It prints Q{k}", f"It prints Q{k + 1}"][:: r.choice([1, -1])], f"There are {n} questions, at the positions 0 to {n - 1}. <code>has_next</code> says if the place is still one of them.")


@pattern("8_5", "import-words", 6)
def _(r):
    m, C = r.choice([("quiz", "Question"), ("quiz", "Quiz"), ("data", "bank"), ("question_model", "Question"), ("quiz_brain", "QuizBrain"), ("stock", "Stock"), ("parts", "Part"), ("tools", "load"), ("report", "Report"), ("users", "User"), ("shapes", "Circle"), ("store", "Order")])
    return choose(f"{c(C)} is in the file {c(m + '.py')}. Which line brings it into your program?", "", f"from {m} import {C}", [f"import {C} from {m}", f"from {m}.py import {C}", f"from {C} import {m}", f"import {m}.{C}.py"], "First the file, without its ending, then what you want from it. The other order is JavaScript.", mono=True)


@pattern("8_5", "only-the-build", 6)
def _(r):
    n, who = r.randint(5, 60), r.choice(NAMES)
    good = r.choice([f"Move the {n} print lines out of the class into play()", f"Cut a function of {n} lines into three short ones", "Give a method a clearer name, everywhere it is used", f"Move the check of an answer from Quiz to Question", f"Put the same {r.randint(3, 9)} lines, written twice, into one function"])
    bad = [f"Add a timer of {n} seconds", "Show the score in percent instead of points", f"Let {who} skip a question", f"Add {n} new questions", "Accept T and F as answers too"]
    return choose("Which of these changes is refactoring?", "", good, r.sample(bad, 3), "Refactoring changes how the program is built. The person who uses it sees no difference.")


@pattern("8_5", "percent", 7)
def _(r):
    s, n = r.choice([(0, 0), (1, 2), (1, 3), (2, 3), (3, 4), (2, 5), (4, 5), (5, 8), (3, 7), (6, 6), (1, 8), (0, 4), (5, 6), (7, 9)])
    guard = r.random() < .6
    return happens(f"class Quiz:\n    def __init__(self, score, number):\n        self.score = score\n        self.number = number\n\n    def percent(self):\n" + ("        if self.number == 0:\n            return 0\n" if guard else "") + f"        return round(self.score / self.number * 100)\n\nprint(Quiz({s}, {n}).percent())", ["It stops with ZeroDivisionError", f"It prints {round(s / n * 100) if n else 0}", f"It prints {s}", f"It prints {round((n - s) / n * 100) + 1 if n else 100}", "It prints 50", "It prints None"], f"{s} of {n} were right." + ("" if n else " Nothing was answered yet: " + ("the <code>if</code> catches that." if guard else "without a check, the program divides by zero.")))
