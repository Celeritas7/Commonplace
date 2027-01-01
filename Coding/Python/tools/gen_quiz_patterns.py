#!/usr/bin/env python3
"""The quiz questions that change each time. Write patterns in tools/quiz_patterns/part_*.py, then run:
   python3 Coding/Python/tools/gen_quiz_patterns.py
Makes lessons/quiz/vary/Py_Lesson_<id>.js: for each pattern about 20 versions with other numbers, words and code. Python works the
answers out here, so the quiz needs no Python and works offline. The same draw every time (fixed seed): no change, no diff."""
import importlib, json, random, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from quiz_patterns import core  # noqa: E402

LESSONS = HERE.parent / "lessons" / "quiz"
WANT, LEAST = 20, 10


def versions(lesson, id, f):
    r, out, seen = random.Random(f"{lesson}/{id}"), [], set()
    for _ in range(600):
        q = f(r)
        if q is None:
            continue
        key = json.dumps({k: q.get(k) for k in ("ask", "code", "codeText", "options", "lines", "text")})
        if key not in seen:
            seen.add(key)
            out.append(q)
        if len(out) == WANT:
            break
    return out


def main():
    for f in sorted((HERE / "quiz_patterns").glob("part_*.py")):
        importlib.import_module("quiz_patterns." + f.stem)
    books, total, short = {}, 0, []
    for lesson, id, sec, f in core.PATTERNS:
        made = versions(lesson, id, f)
        if len(made) < LEAST:
            short.append(f"{lesson} {id}: only {len(made)} versions")
            continue
        answers = {json.dumps(q.get("blanks") or (q["options"][q["answer"]] if "options" in q else q["lines"])) for q in made}
        assert len(answers) > 1 or "ALWAYS" in (f.__doc__ or ""), f"{lesson} {id}: the answer is always the same"
        same = {k: v for k, v in made[0].items() if all(k in q and q[k] == v for q in made)}
        books.setdefault(lesson, []).append({"id": id, "sec": sec, "html": False} | same | {"v": [{k: v for k, v in q.items() if k not in same} for q in made]})
        total += len(made)
    assert not short, "\n".join(short)
    (LESSONS / "vary").mkdir(exist_ok=True)
    for lesson, rows in books.items():
        assert len({p["id"] for p in rows}) == len(rows), lesson
        name = f"Py_Lesson_{lesson}.js"
        (LESSONS / "vary" / name).write_text("/* made by Coding/Python/tools/gen_quiz_patterns.py: change the patterns there */\nwindow.CP_QUIZ_VARY = [\n"
                                             + ",\n".join(json.dumps(p, ensure_ascii=False, separators=(",", ":")) for p in rows) + "\n];\n", encoding="utf-8", newline="\n")
        bank = LESSONS / name
        text = bank.read_text(encoding="utf-8")
        line = f"window.CP_QUIZ_BANK.vary = 'vary/{name}';   // questions that change each time\n"
        if line not in text:
            bank.write_text(text.rstrip("\n") + "\n" + line, encoding="utf-8", newline="\n")
        print(lesson, len(rows), "patterns", sum(len(p["v"]) for p in rows), "versions")
    print(len(books), "lessons", sum(map(len, books.values())), "patterns", total, "versions")


if __name__ == "__main__":
    main()
