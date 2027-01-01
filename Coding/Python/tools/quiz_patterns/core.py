"""Helpers for the changing quiz questions. A pattern is a function that gets a random generator and returns one question, or None
to skip that draw. Every answer comes from running the code in run(), never from a typed-in value."""
import contextlib, io, itertools, os, sys, tempfile, traceback

PATTERNS = []          # (lesson, id, section, function)
NAMES = ["Mia", "Ken", "Ravi", "Sara", "Yuki", "Omar", "Lena", "Tom"]
THINGS = ["bolt", "nut", "washer", "screw", "gear", "spring", "valve", "pipe", "cable", "clamp"]
CITIES = ["Tokyo", "Pune", "Oslo", "Lima", "Cairo", "Berlin", "Madrid", "Osaka"]
WORDS = ["python", "window", "planet", "bridge", "garden", "silver", "market", "orange", "copper", "harbor"]


def pattern(lesson, id, sec):
    def add(f):
        PATTERNS.append((lesson, id, sec, f))
        return f
    return add


class Ran:
    def __init__(self, out, error, line, message, text):
        self.out, self.error, self.line, self.message, self.text = out, error, line, message, text
        self.lines = out.split("\n") if out else []


class TooLong(BaseException):
    pass


def run(code, typed=(), name="code.py"):
    """Run a program: what it prints, and the error it stops with, if any. typed: the answers to input().
    Each run gets an empty folder of its own, so that a program may make files."""
    out, typed, steps = io.StringIO(), list(typed), [0]

    def ask(prompt=""):
        return typed.pop(0)

    def watch(frame, event, arg):
        if frame.f_code.co_filename != name:        # the standard library: not counted
            return None
        steps[0] += 1
        if steps[0] > 20000:
            raise TooLong
        return watch
    error = line = message = None
    text, home = "", os.getcwd()
    folder = tempfile.TemporaryDirectory()
    os.chdir(folder.name)
    try:
        compiled = compile(code, name, "exec")
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
            sys.settrace(watch)
            try:
                exec(compiled, {"__name__": "__main__", "input": ask})
            finally:
                sys.settrace(None)
    except TooLong:
        error, message = "TooLong", ""
    except SystemExit as e:
        error, message = "SystemExit", str(e.code)
    except SyntaxError as e:
        error, line, message = type(e).__name__, e.lineno, e.msg
    except Exception as e:
        frames = [f for f in traceback.extract_tb(e.__traceback__) if f.filename == name]
        error, line, message = type(e).__name__, frames[-1].lineno, str(e)
        src = code.split("\n")
        text = "Traceback (most recent call last):\n" + "".join(
            f'  File "{name}", line {f.lineno}, in {f.name}\n    {src[f.lineno - 1].strip()}\n' for f in frames) + f"{error}: {message}"
    finally:
        os.chdir(home)
        folder.cleanup()
    return Ran(out.getvalue().rstrip("\n"), error, line, message, text)


def esc(s):
    return str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def c(s):
    return f"<code>{esc(s)}</code>"


def typed(ask, code, answer, why, text="Answer: {{1}}", alt=()):
    answer = str(answer)
    if not answer or answer != answer.strip() or "\n" in answer or len(answer) > 34:
        return None
    return {"type": "fill", "ask": ask, "codeText": code, "text": text, "blanks": [{"a": answer, "alt": list(alt)} if alt else answer], "ci": False, "why": why}


def prints(code, why, ask="What does this print?", given=()):
    """One printed line, typed in."""
    r = run(code, given)
    return None if r.error or len(r.lines) != 1 else typed(ask, code, r.out, why, "It prints {{1}}")


def last(code, why, ask="What is the <b>last</b> line this prints?", given=()):
    r = run(code, given)
    return None if r.error or len(r.lines) < 2 else typed(ask, code, r.lines[-1], why, "Last line: {{1}}")


def count(code, why, ask="How many lines does this print?"):
    r = run(code)
    return None if r.error else typed(ask, code, len(r.lines), why, "{{1}} lines")


def choose(ask, code, right, wrong, why, mono=False):
    """Four options: the right one and the first three different ones of `wrong`."""
    right, opts = str(right), []
    for w in map(str, wrong):
        if w != right and w not in opts:
            opts.append(w)
    if len(opts) < 3:
        return None
    q = {"type": "mcq", "ask": ask, "options": [right] + opts[:3], "answer": 0, "why": why}
    if code:
        q["code"] = code
    if mono:
        q["mono"] = True
    return q


def choose_output(code, others, why, ask="What does this print?", given=()):
    """The options are what this code and the slightly different programs in `others` print."""
    r = run(code, given)
    if r.error:
        return None
    wrong = [o if isinstance(o, str) else run(o[0], given).out for o in others]
    return choose(ask, code, " / ".join(r.lines), [w.replace("\n", " / ") for w in wrong if w], why)


def told(x):
    """A run in words: what it prints and how it ends."""
    shown = " / ".join(x.lines)
    if x.error:
        return f"It prints {shown}, then stops with {x.error}" if shown else f"It stops with {x.error}"
    return f"It prints {shown}" if shown else "It prints nothing"


def happens(code, others, why, ask="What happens?", given=()):
    """The same as choose_output, for programs that may stop with an error."""
    return choose(ask, code, told(run(code, given)), [o if isinstance(o, str) else told(run(o[0], given)) for o in others], why)


def choose_code(ask, right, wrong, why, target=None, before=""):
    """Which code does it? Only the right one may print the target."""
    want = run(before + right)
    if want.error or (target is not None and want.out != target):
        raise AssertionError((right, want.out, want.error, target))
    wrong = [w for w in wrong if run(before + w).out != want.out]
    return choose(ask, before.rstrip("\n"), right, wrong, why, mono=True)


def error_line(ask, code, why, error=None):
    """Which line stops the program?"""
    r = run(code)
    assert r.error and (error is None or r.error == error), (code, r.error)
    rows = code.split("\n")
    return {"type": "mcq", "ask": ask, "options": [f"{i}: {row}" for i, row in enumerate(rows, 1)], "answer": r.line - 1, "keep": True, "mono": True, "why": why}


def order(ask, code, why):
    """Put the lines in order. Skipped if another order prints the same."""
    rows = code.split("\n")
    want = run(code)
    assert not want.error, (code, want.error)
    if len(set(rows)) < len(rows) or len(rows) > 6:
        return None
    for p in itertools.permutations(rows):
        if list(p) != rows:
            r = run("\n".join(p))
            if not r.error and r.out == want.out:
                return None
    return {"type": "order", "ask": ask, "lines": rows, "why": why}


def numbers(r, n, low=1, high=20):
    return [r.randint(low, high) for _ in range(n)]


def some(r, pool, n):
    return r.sample(pool, n)
