#!/usr/bin/env python3
"""The problems at the end of the topic notebooks. Write them here, then run:  python3 Coding/Python/tools/gen_topic_problems.py
It runs every answer with every set of values and writes fundamentals/problems/<notebook>.js with the expected output.

A problem: id (never change it: what you solved is saved under it), level, title, ask, start (the lines given, one value per line),
hint, answer (must start with the given lines), why, also (other values the check tries, so a typed-in result does not pass).
"""
import contextlib, io, json, re
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "fundamentals" / "problems"


def P(id, level, title, ask, start, hint, body, why, also):
    return dict(id=id, level=level, title=title, ask=ask, start=start, hint=hint, body=body, why=why, also=also)


BANK = {
"02_for_loops": [
 P("times-table", "Easy", "Times table",
   "Print the first five multiples of `n`, one per line. For 7 that is 7, 14, 21, 28, 35.",
   "n = 7",
   "`range(1, 6)` gives 1, 2, 3, 4, 5. What do you do with each one to get a multiple of `n`?",
   "for i in range(1, 6):\n    print(n * i)",
   "`range(1, 6)` stops before 6, so the loop runs five times.",
   [{"n": "3"}]),
 P("count-letter", "Easy", "Count a letter",
   "Count how many times `letter` appears in `word`. Print the number. Use a loop.",
   'word = "banana"\nletter = "a"',
   "Start a counter at 0 before the loop. Add 1 each time the character matches.",
   "count = 0\nfor ch in word:\n    if ch == letter:\n        count += 1\nprint(count)",
   "The `print` is outside the loop, so it shows only the final count.",
   [{"word": '"committee"', "letter": '"t"'}, {"word": '"sky"', "letter": '"a"'}]),
 P("over-100", "Medium", "Prices over 100",
   "Print each price that is more than 100, with its position. Positions start at 1. The first line here is `1: 120`.",
   "prices = [120, 80, 45, 200]",
   "`enumerate(prices, 1)` gives the position and the price together, and starts counting at 1.",
   'for i, price in enumerate(prices, 1):\n    if price > 100:\n        print(f"{i}: {price}")',
   "The position counts every price, also the ones you skip. That is why 200 is number 4.",
   [{"prices": "[100, 101, 300]"}]),
 P("number-triangle", "Hard", "Number triangle",
   "Print a triangle with `rows` lines. Line 1 is `1`, line 2 is `1 2`, line 3 is `1 2 3`, and so on.",
   "rows = 4",
   "Use one loop for the lines and one inside it for the numbers on that line. Build the line as text, then print it.",
   'for row in range(1, rows + 1):\n    line = ""\n    for n in range(1, row + 1):\n        line += str(n) + " "\n    print(line)',
   "`line` is emptied at the start of every row. If you empty it before the outer loop, each row also keeps the rows before it.",
   [{"rows": "2"}, {"rows": "6"}]),
 P("first-by-3", "Hard", "The first one that fits",
   "Print the first number in the list that divides by 3, then stop. If there is none, print `none`.",
   "numbers = [14, 25, 9, 33, 40]",
   "Keep the result in a variable that starts as `\"none\"`. Change it when you find a match, and use `break`.",
   'found = "none"\nfor number in numbers:\n    if number % 3 == 0:\n        found = number\n        break\nprint(found)',
   "Without `break` the loop goes on and you get the last match, 33, in place of the first.",
   [{"numbers": "[4, 5, 7]"}, {"numbers": "[6, 9]"}]),
],
"03_while_loops": [
 P("down-by-two", "Easy", "Down by two",
   "Print `start`, then keep taking away 2. Stop before the number goes below 0.",
   "start = 10",
   "The loop should go on while the number is 0 or more: `>= 0`.",
   "while start >= 0:\n    print(start)\n    start -= 2",
   "With an odd start the numbers never land on 0. `>= 0` still stops in time, `!= 0` would run forever.",
   [{"start": "7"}, {"start": "0"}]),
 P("weeks-to-save", "Medium", "Weeks to save",
   "You save `weekly` every week. Print how many weeks it takes until you have at least `goal`.",
   "goal = 500\nweekly = 120",
   "You need two variables: the money so far and the weeks so far. Both start at 0.",
   "saved = 0\nweeks = 0\nwhile saved < goal:\n    saved += weekly\n    weeks += 1\nprint(weeks)",
   "The condition is `<`, not `<=`. When you have exactly the goal, you are done.",
   [{"goal": "360", "weekly": "120"}, {"goal": "100", "weekly": "250"}]),
 P("add-digits", "Medium", "Add up the digits",
   "Add up the digits of `n` and print the sum. For 4729 that is 4 + 7 + 2 + 9 = 22.",
   "n = 4729",
   "`n % 10` is the last digit. `n // 10` is the number without its last digit.",
   "total = 0\nwhile n > 0:\n    total += n % 10\n    n = n // 10\nprint(total)",
   "Each round removes one digit, so `n` gets to 0 and the loop ends.",
   [{"n": "90"}, {"n": "100001"}]),
 P("three-tries", "Hard", "Three tries",
   "Go through `guesses` from the start. Print `wrong` for each wrong guess. At the right guess print `correct` and stop. After three wrong guesses print `out of tries` and stop. There are always at least three guesses.",
   "guesses = [3, 8, 5, 9]\nsecret = 5",
   "Count the tries, and use the count as the position in the list. A variable like `found = False` tells you after the loop how it ended.",
   'tries = 0\nfound = False\nwhile tries < 3 and not found:\n    if guesses[tries] == secret:\n        print("correct")\n        found = True\n    else:\n        print("wrong")\n    tries += 1\nif not found:\n    print("out of tries")',
   "The third guess can still be right. So you can only say `out of tries` after the loop, not at try number three.",
   [{"guesses": "[1, 2, 4, 5]"}, {"guesses": "[5, 1, 2]"}]),
],
"04_if_else": [
 P("odd-even", "Easy", "Odd or even",
   "Print `even` if `n` is even. Print `odd` if it is not.",
   "n = 14",
   "An even number has no remainder when you divide it by 2. `%` gives the remainder.",
   'if n % 2 == 0:\n    print("even")\nelse:\n    print("odd")',
   "0 is even too: `0 % 2` is 0.",
   [{"n": "9"}, {"n": "0"}]),
 P("ticket-price", "Easy", "Ticket price",
   "Print the price of a ticket. Under 6 years: `free`. From 6 to 17: `500`. From 18: `1000`.",
   "age = 15",
   "Check the youngest group first, then `elif` for the next one. Take care with exactly 6 and exactly 18.",
   'if age < 6:\n    print("free")\nelif age < 18:\n    print(500)\nelse:\n    print(1000)',
   "The second test does not need `age >= 6`. Python gets there only when the first test was false.",
   [{"age": "5"}, {"age": "6"}, {"age": "17"}, {"age": "18"}]),
 P("leap-year", "Medium", "Leap year",
   "Print `leap` or `not leap`. A leap year divides by 4. But a year that divides by 100 is not a leap year, unless it also divides by 400.",
   "year = 2024",
   "Put the strictest rule first: 400, then 100, then 4.",
   'if year % 400 == 0:\n    print("leap")\nelif year % 100 == 0:\n    print("not leap")\nelif year % 4 == 0:\n    print("leap")\nelse:\n    print("not leap")',
   "The order matters. If you test 4 first, 1900 is called a leap year, and it was not one.",
   [{"year": "1900"}, {"year": "2000"}, {"year": "2023"}]),
 P("login", "Hard", "Login check",
   "The right user is `mia` and the right password is `cobra7`. If `attempts` is 3 or more, print `locked`, whatever else is true. If both are right, print `welcome`. If only the user is right, print `wrong password`. If not, print `unknown user`.",
   'user = "mia"\npassword = "cobra"\nattempts = 1',
   "There are four results, so four branches. Which one must win over all the others? Test that one first.",
   'if attempts >= 3:\n    print("locked")\nelif user == "mia" and password == "cobra7":\n    print("welcome")\nelif user == "mia":\n    print("wrong password")\nelse:\n    print("unknown user")',
   "Each `elif` can rely on the tests above it. At `elif user == \"mia\"` you already know the password was wrong.",
   [{"password": '"cobra7"'}, {"password": '"cobra7"', "attempts": "3"}, {"user": '"ken"', "password": '"cobra7"'}]),
],
"05_lists_tuples_dicts": [
 P("last-three", "Easy", "The last three",
   "Print a list with the last three scores.",
   "scores = [7, 3, 9, 8, 4, 10]",
   "A slice can count from the end: position -1 is the last item.",
   "print(scores[-3:])",
   "`[-3:]` starts three from the end and has no stop, so it goes to the end of the list.",
   [{"scores": "[1, 2, 3, 4]"}]),
 P("no-repeats", "Medium", "No repeats",
   "Print a list with each name once, in the order the names first appear.",
   'names = ["Mia", "Ken", "Mia", "Ravi", "Ken"]',
   "Start an empty list. Add a name only if it is not in that list yet.",
   "seen = []\nfor name in names:\n    if name not in seen:\n        seen.append(name)\nprint(seen)",
   "`set(names)` also removes repeats, but a set does not keep the order.",
   [{"names": '["b", "a", "b", "a", "c"]'}]),
 P("pairs-to-dict", "Medium", "Pairs to a dictionary",
   "`pairs` is a list of tuples: a city and its temperature. Build a dictionary with the city as key and the temperature as value. Print it.",
   'pairs = [("Tokyo", 21), ("Pune", 33), ("Oslo", 9)]',
   "You can unpack a tuple in the loop: `for city, temp in pairs:`",
   "temps = {}\nfor city, temp in pairs:\n    temps[city] = temp\nprint(temps)",
   "`dict(pairs)` does the same in one step. The loop shows what happens inside.",
   [{"pairs": '[("Lima", 18), ("Cairo", 30)]'}]),
 P("basket-total", "Medium", "Basket total",
   "`prices` has the price of each item. Add up the price of everything in `basket` and print the total.",
   'prices = {"rice": 450, "milk": 210, "eggs": 280}\nbasket = ["milk", "rice", "milk"]',
   "Loop over the basket, not over the prices. `prices[item]` looks up one price.",
   "total = 0\nfor item in basket:\n    total += prices[item]\nprint(total)",
   "Milk is in the basket twice, so its price is added twice.",
   [{"basket": '["eggs"]'}, {"basket": "[]"}]),
 P("word-count", "Hard", "Count the words",
   "Count how many times each word appears. Print one line per word, in the order the words first appear. The first line here is `red 2`.",
   'words = ["red", "blue", "red", "green", "blue", "blue"]',
   "Use a dictionary: the word is the key, the count is the value. `counts.get(word, 0)` gives 0 for a new word.",
   "counts = {}\nfor word in words:\n    counts[word] = counts.get(word, 0) + 1\nfor word, count in counts.items():\n    print(word, count)",
   "`counts[word] += 1` alone raises a KeyError for a new word, because it has no value yet. A dictionary keeps the order in which you added the keys.",
   [{"words": '["a", "a", "b"]'}]),
],
}


def run(src):
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        exec(compile(src, "answer", "exec"), {"__name__": "__main__"})
    return out.getvalue()


def main():
    OUT.mkdir(exist_ok=True)
    for book, items in BANK.items():
        assert len({p["id"] for p in items}) == len(items)
        rows = []
        for p in items:
            code = p["start"] + "\n\n" + p["body"]
            tests = []
            for values in [{}] + p["also"]:
                src = code
                for name, value in values.items():
                    src, n = re.subn(rf"(?m)^{name} = .*$", lambda m: f"{name} = {value}", src, count=1)
                    assert n == 1, (p["id"], name)
                tests.append({"set": values, "out": run(src)})
            assert len({t["out"] for t in tests}) > 1, p["id"]
            rows.append({k: p[k] for k in ("id", "level", "title", "ask", "start", "hint")} | {"answer": code, "why": p["why"], "tests": tests})
        (OUT / f"{book}.js").write_text("/* made by tools/gen_topic_problems.py: change the problems there */\nwindow.NB_PROBLEMS = "
                                        + json.dumps(rows, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8", newline="\n")
        print(book, len(rows), "problems", sum(len(r["tests"]) for r in rows), "checks")


if __name__ == "__main__":
    main()
